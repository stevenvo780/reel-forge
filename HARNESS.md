# reel-forge — guía para una IA (o un humano) que quiere crear un reel

Objetivo: producir un reel vertical (9:16) **pasando un solo archivo de contexto** (`config.json`).
No tenés que tocar código: describís la marca y el guion, corrés un comando, y sale el video.

## El flujo, en 3 pasos

1. **Reuní el contexto** del producto a promocionar:
   - Marca: color de fondo, 2–3 colores de acento, logo (una letra para el tile), nombre (wordmark), tagline.
   - Mensaje: el guion de la voz en off (idealmente 6–9 frases cortas) y un subtítulo corto por frase.
   - (Opcional) datos para el grafo (`data.clusters`) y un cameo (captura del producto real).
2. **Escribí el config** siguiendo el esquema de abajo y guardalo en `configs/<algo>.json`.
3. **Corré:** `node bin/make-reel.mjs configs/<algo>.json`
   (la primera vez: `bash scripts/install.sh`). Salidas en `out/`:
   `<name>.mp4`, `<name>-music.mp4` (solo música), `<name>-poster.png`, `<name>-guion.md`.

## Esquema del config

```jsonc
{
  "name": "miapp",                       // id; nombra las salidas
  "output": { "width":1080, "height":1920, "fps":30 },
  "theme": "constellation",              // "constellation" | "waves"
  "brand": {
    "bg": "#0a0a0f",
    "accents": ["#e85d75", "#d94a63", "#9a6cff"],   // [primario, secundario, terciario]
    "logoText": "A",                     // 1 letra (tile del logo)
    "wordmark": "Agora",
    "tagline": "por Elenxos",
    "fontHead": "SpaceGrotesk.ttf",      // archivo en src/scene/fonts/
    "fontMono": "JetBrainsMono.ttf"
  },
  "voice": { "engine":"piper", "voice":"en_US-amy-medium", "lengthScale":1.06 },
  "music": { "engine":"musicgen", "prompt":"cinematic ambient ... 90 bpm", "volume":0.22 },
  // …o música propia:  "music": { "file":"assets/track.mp3" }
  "script": [
    { "vo":"What if philosophy was easier to understand?",
      "caption":"What if philosophy was easier to <kw>understand</kw>?", "mode":"intro" },
    { "vo":"Agora makes learning interactive.", "caption":"", "mode":"logo" }
    // …una entrada por frase
  ],
  "data": { "clusters": [ { "name":"Logic", "weight":145 } ] },   // opcional (tema constellation)
  "cameo": { "capture": { "url":"https://app/login", "emailEnv":"APP_EMAIL", "passEnv":"APP_PASS" } },
  // …o imagen fija:  "cameo": { "image":"assets/shot.png" }   // …o omitir el campo
  "outro": { "cta":"miapp.com", "metrics":"14 spaces · 4,300+ docs" }
}
```

## `mode` por línea → beat visual

| mode | qué pasa |
|------|----------|
| `intro` | nube/campo en reposo, chispa central; gancho |
| `logo` | aparece el logo + wordmark (no muestra caption esa línea) |
| `graph` | las partículas forman el grafo de conocimiento (usa `data.clusters`) |
| `flythrough` | vuelo de cámara por el grafo |
| `ripple` | onda de energía recorre el grafo |
| `order` | el caos se reordena en una estructura radial limpia |
| `cameo` | se revela el cameo (captura del producto real) en el centro |
| `alive` | todo pulsa y colapsa hacia el cierre |

El **outro** (logo grande + CTA + métricas) aparece automáticamente tras la última línea.
Si una línea no trae `mode`, se asigna uno por orden. Los temas que no usan un mode lo ignoran con gracia.

## Consejos para que quede bien

- **Voz:** frases cortas y habladas; ~6–9 líneas → reel de ~30–45 s. `lengthScale` ~1.05–1.1 = cálido/pausado.
- **Captions:** muy cortos, una idea; resaltá UNA palabra con `<kw>…</kw>` (toma el gradiente de marca).
- **Colores:** `accents[0]` domina (logo, glow, CTA); `accents[2]` es el contraste (usalo para grafo/keyword).
- **Tema:** `constellation` para "conocimiento/datos/red"; `waves` para algo más calmo/limpio. Agregá temas en `src/scene/themes/<x>.js` exportando `{ name, build(ctx), frame(t,ctx) }`.
- **Cameo:** si pasás `capture`, exportá las credenciales como variables de entorno **con los nombres** que indicaste en `emailEnv`/`passEnv` antes de correr. La imagen capturada queda local (no se commitea).
- **Música:** describí género, instrumentos, energía y bpm en `prompt`. O pasá `music.file` con un track propio.

## Notas técnicas

- El render corre headless bajo **Xvfb** con Google Chrome (`npm run demo` ya lo envuelve; si corrés `make-reel` directo, hacelo bajo `xvfb-run`). La captura usa `--disable-gpu-compositing` (necesario para capturar el canvas WebGL).
- Render determinista frame-by-frame → audio (voz en offsets + cama musical) → `ffmpeg` (H.264/AAC).
- Voz: Piper (CPU). Música: MusicGen (CPU, ~30s y se loopea). Sin dependencia de GPU.
- Variables para apuntar a binarios ya instalados: `PIPER_BIN`, `REELFORGE_PY`.
