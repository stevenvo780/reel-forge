# reel-forge

![preview](assets/preview.png)

A context-guided "reel factory". Pass a single JSON configuration file and **reel-forge** produces a 9:16 vertical MP4 reel featuring generative WebGL visuals (Three.js), AI voiceover (Piper TTS), AI-generated music (MusicGen), and kinetic subtitles.

Designed for individuals or AI agents to create promotional reels simply by describing the brand and the script. The render is deterministic, running frame-by-frame using Playwright and Chrome under Xvfb, with mixing and encoding handled by ffmpeg.

## Features

- **Generative WebGL visuals** — theme-based particle and geometry systems built with Three.js.
- **AI voiceover** — local TTS using Piper.
- **AI music** — generative background tracks using MusicGen.
- **Deterministic rendering** — Playwright frame-by-frame capture guarantees smooth output regardless of hardware speed (no GPU required).
- **Headless** — runs completely headless via Xvfb.

### Available visual themes

- **`constellation`** — particles that morph from chaos → logo letter → knowledge graph → radial structure → cameo → collapse. Uses the `data.clusters` array to build the graph.
- **`waves`** — an aurora-like particle field that flows and reacts to the beats of the script.

Themes are pluggable: add `src/scene/themes/<name>.js` exporting `{ name, build(ctx), frame(t, ctx) }`.

## Installation

```bash
bash scripts/install.sh
```

Installs `ffmpeg`, Piper TTS + voices, a Python venv with `torch` (CPU) + `transformers` (MusicGen), and Node deps (`npm install`).

**System requirements:** Google Chrome, Node.js and Python 3. The render runs under Xvfb (installed by the script).

## Usage

```bash
node bin/make-reel.mjs configs/agora.json
# or the built-in demo (wrapped in xvfb):
npm run demo
```

### Outputs

Saved to `out/`, named after the config `name`:

- `out/<name>.mp4` — final video (voiceover + music)
- `out/<name>-music.mp4` — music-only version
- `out/<name>-poster.png` — poster frame
- `out/<name>-guion.md` — script transcript

## How it works

1. **Voice** — Piper renders each script line and measures its duration.
2. **Timeline** — a global timeline is built from the voice durations and pacing.
3. **Music** — MusicGen generates a bed scaled to the timeline.
4. **WebGL render** — Playwright launches Chrome under Xvfb and advances a Three.js scene frame-by-frame deterministically.
5. **Mix & encode** — ffmpeg stitches frames + voiceover + music into the final MP4.

## Create your own reel

Minimal config (see `schema/reel.schema.json` for every field, and `HARNESS.md` for an AI-oriented guide):

```json
{
  "name": "my-first-reel",
  "output": { "width": 1080, "height": 1920, "fps": 30 },
  "theme": "waves",
  "brand": {
    "bg": "#0f172a",
    "accents": ["#38bdf8", "#818cf8", "#c084fc"],
    "logoText": "M",
    "wordmark": "MyBrand",
    "tagline": "the future of reels",
    "fontHead": "SpaceGrotesk.ttf",
    "fontMono": "JetBrainsMono.ttf"
  },
  "voice": { "engine": "piper", "voice": "en_US-amy-medium", "lengthScale": 1.06 },
  "music": { "engine": "musicgen", "prompt": "upbeat electronic synthwave, bright pads, 100 bpm", "volume": 0.22 },
  "script": [
    { "vo": "Welcome to the future of video creation.", "caption": "welcome to the <kw>future</kw>", "mode": "intro" },
    { "vo": "Just write a JSON file, and we do the rest.", "caption": "just write <kw>JSON</kw>", "mode": "logo" },
    { "vo": "It connects everything for you.", "caption": "it <kw>connects</kw> itself", "mode": "alive" }
  ],
  "outro": { "cta": "try.mybrand.com", "metrics": "100% automated · open source" }
}
```

> **Using reel-forge as an AI tool harness?** See [`HARNESS.md`](HARNESS.md).

## Author & license

Created by **Steven Vallejo** ([@stevenvo780](https://github.com/stevenvo780)). MIT License.
