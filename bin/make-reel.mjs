#!/usr/bin/env node
// reel-forge — fábrica de reels guiada por contexto.
//   node bin/make-reel.mjs configs/agora.json
// Encadena: voz (Piper) -> timeline -> cameo (opcional) -> música (MusicGen) ->
//           render WebGL (Playwright/Xvfb) -> mezcla + encode (ffmpeg).
import { chromium } from 'playwright';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT  = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCENE = path.join(ROOT, 'src/scene');
const PIPER = process.env.PIPER_BIN || path.join(ROOT, 'tools/piper/piper');
const PIPER_DIR = path.dirname(PIPER);
const PY    = process.env.REELFORGE_PY || path.join(ROOT, '.venv/bin/python');

const cfgPath = process.argv[2];
if (!cfgPath) { console.error('uso: make-reel <config.json>'); process.exit(1); }
const cfg  = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
const name = cfg.name || 'reel';
const out  = Object.assign({ width:1080, height:1920, fps:30 }, cfg.output || {});
const FPS  = out.fps;

const WORK = path.join(ROOT, '.work', name);
const FR   = path.join(WORK, 'frames');
const AUD  = path.join(WORK, 'audio');
const OUT  = path.join(ROOT, 'out');
for (const d of [FR, AUD, OUT]) fs.mkdirSync(d, { recursive:true });

const log = (...m) => console.log('•', ...m);
function run(cmd, args, opts={}) {
  const r = spawnSync(cmd, args, { stdio:['pipe','pipe','inherit'], ...opts });
  if (r.status !== 0) throw new Error(`${cmd} ${args.join(' ')} -> exit ${r.status}`);
  return r;
}
const ffprobe = f => parseFloat(spawnSync('ffprobe',
  ['-v','error','-show_entries','format=duration','-of','csv=p=0', f]).stdout.toString().trim());

// ---------- 1) VOZ + TIMELINE ----------
const lead=0.4, tail=2.0, gap=0.5;
const lines=[]; let tcur=lead;
const voice = (cfg.voice && cfg.voice.voice) || 'en_US-amy-medium';
if (!cfg.script || !cfg.script.length) throw new Error('config.script vacío');
log(`voz (${voice}) · ${cfg.script.length} líneas`);
cfg.script.forEach((s,i) => {
  const wav = path.join(AUD, `vo_${i+1}.wav`);
  const r = spawnSync(PIPER,
    ['--model', path.join(PIPER_DIR, voice+'.onnx'),
     '--length_scale', String((cfg.voice&&cfg.voice.lengthScale)||1.06),
     '--sentence_silence','0.25','--output_file', wav],
    { input: s.vo, cwd: PIPER_DIR, env:{...process.env, LD_LIBRARY_PATH:PIPER_DIR} });
  if (r.status !== 0) throw new Error('piper falló: '+(r.stderr||''));
  const dur = ffprobe(wav);
  lines.push({ i:i+1, start:+tcur.toFixed(3), dur:+dur.toFixed(3) });
  tcur = +(tcur + dur + gap).toFixed(3);
});
const total = +(tcur + tail).toFixed(3);
const timeline = { fps:FPS, total, lead, tail, lines };
log(`timeline: ${total}s · ${Math.round(total*FPS)} frames`);

// ---------- 2) CAMEO (opcional) ----------
const runtimeCfg = JSON.parse(JSON.stringify(cfg));
const sceneCameo = path.join(SCENE, '_cameo.png');
if (fs.existsSync(sceneCameo)) fs.rmSync(sceneCameo);
async function captureCameo(cap) {
  const email = process.env[cap.emailEnv], pass = process.env[cap.passEnv];
  if (!email || !pass) { log('cameo: sin credenciales, se omite'); return false; }
  const b = await chromium.launch({ headless:true, channel:'chrome' });
  const p = await (await b.newContext({ viewport:{width:1600,height:1000}, deviceScaleFactor:2 })).newPage();
  try {
    await p.goto(cap.url, { waitUntil:'networkidle', timeout:30000 });
    await p.fill('input[type="email"]', email); await p.fill('input[type="password"]', pass);
    await p.click('button[type="submit"]');
    await p.waitForLoadState('networkidle',{timeout:20000}).catch(()=>{});
    await p.waitForTimeout(6000); await p.keyboard.press('Escape').catch(()=>{}); await p.waitForTimeout(1200);
    const raw = path.join(AUD,'cameo_raw.png'); await p.screenshot({ path: raw });
    run('ffmpeg', ['-y','-loglevel','error','-i',raw,'-vf','scale=1280:-1', sceneCameo]);
    return true;
  } catch(e){ log('cameo error:', e.message.split('\n')[0]); return false; }
  finally { await b.close(); }
}
if (cfg.cameo && cfg.cameo.image) {
  run('ffmpeg', ['-y','-loglevel','error','-i', path.resolve(path.dirname(cfgPath), cfg.cameo.image),'-vf','scale=1280:-1', sceneCameo]);
  runtimeCfg.cameo = { image: './_cameo.png' };
} else if (cfg.cameo && cfg.cameo.capture) {
  log('cameo: capturando dashboard real…');
  runtimeCfg.cameo = (await captureCameo(cfg.cameo.capture)) ? { image:'./_cameo.png' } : null;
} else { runtimeCfg.cameo = null; }

// ---------- runtime.js para la escena ----------
fs.writeFileSync(path.join(SCENE,'runtime.js'),
  `window.CONFIG=${JSON.stringify(runtimeCfg)};\nwindow.TIMELINE=${JSON.stringify(timeline)};\n`);

// ---------- 3) MÚSICA ----------
const musicRaw = path.join(AUD,'music_raw.wav');
if (cfg.music && cfg.music.file) {
  run('ffmpeg', ['-y','-loglevel','error','-i', path.resolve(path.dirname(cfgPath), cfg.music.file), musicRaw]);
} else if (cfg.music && cfg.music.prompt) {
  log('música (MusicGen)…');
  run(PY, [path.join(ROOT,'src/pipeline/music.py'), cfg.music.prompt, String(total+0.5), musicRaw]);
}

// ---------- 4) RENDER FRAMES ----------
log('render WebGL frame-by-frame…');
{
  const b = await chromium.launch({ headless:false, channel:'chrome', args:[
    '--allow-file-access-from-files','--ignore-gpu-blocklist','--enable-gpu',
    '--use-gl=angle','--use-angle=gl-egl','--disable-gpu-compositing','--hide-scrollbars'] });
  const p = await b.newPage({ viewport:{ width:out.width, height:out.height } });
  p.on('pageerror', e=>console.log('  PAGEERR', e.message));
  await p.goto('file://'+path.join(SCENE,'index.html'), { waitUntil:'load' });
  await p.waitForFunction('window.READY===true', { timeout:30000 });
  await p.waitForTimeout(400);
  const NF = Math.round(total*FPS); const t0=Date.now();
  for (let f=0; f<NF; f++) {
    await p.evaluate(t => window.renderAt(t), f/FPS);
    await p.screenshot({ path: path.join(FR, `frame_${String(f).padStart(5,'0')}.png`) });
    if (f%150===0) log(`  ${f}/${NF}`);
  }
  await b.close(); log(`frames ok (${((Date.now()-t0)/1000).toFixed(0)}s)`);
}

// ---------- 5) MEZCLA + ENCODE ----------
log('mezcla de audio + encode…');
const voFull=path.join(AUD,'vo_full.wav'), bed=path.join(AUD,'music_bed.wav'),
      mix=path.join(AUD,'mix.wav'), musOnly=path.join(AUD,'music_only.wav');
// VO en offsets
{
  const ins=[]; const ch=[];
  lines.forEach((l,i)=>{ ins.push('-i', path.join(AUD,`vo_${l.i}.wav`));
    ch.push(`[${i}:a]adelay=${Math.round(l.start*1000)}:all=1,aresample=44100,aformat=sample_fmts=fltp:channel_layouts=stereo[v${i}]`); });
  const fc = ch.join(';')+';'+lines.map((_,i)=>`[v${i}]`).join('')+
    `amix=inputs=${lines.length}:normalize=0:dropout_transition=0[s];[s]apad,atrim=0:${total}[vo]`;
  run('ffmpeg', ['-y','-loglevel','error',...ins,'-filter_complex',fc,'-map','[vo]', voFull]);
}
const haveMusic = fs.existsSync(musicRaw);
if (haveMusic) {
  const vol = (cfg.music && cfg.music.volume) || 0.22;
  run('ffmpeg', ['-y','-loglevel','error','-i',musicRaw,'-filter_complex',
    `[0:a]aresample=44100,aformat=sample_fmts=fltp:channel_layouts=stereo,asplit[a][b];[a][b]acrossfade=d=3:c1=tri:c2=tri[lp];`+
    `[lp]apad,atrim=0:${total},afade=t=in:st=0:d=2,afade=t=out:st=${total-2.5}:d=2.5,volume=${vol}[mus]`,'-map','[mus]', bed]);
  run('ffmpeg', ['-y','-loglevel','error','-i',voFull,'-i',bed,'-filter_complex',
    '[0:a][1:a]amix=inputs=2:normalize=0:dropout_transition=0[m];[m]alimiter=limit=0.95[o]','-map','[o]', mix]);
  // versión solo música (nivelada)
  run('ffmpeg', ['-y','-loglevel','error','-i',musicRaw,'-filter_complex',
    `[0:a]aresample=44100,aformat=sample_fmts=fltp:channel_layouts=stereo,asplit[a][b];[a][b]acrossfade=d=3:c1=tri:c2=tri[lp];`+
    `[lp]apad,atrim=0:${total},afade=t=in:st=0:d=2,afade=t=out:st=${total-2.5}:d=2.5,loudnorm=I=-15:TP=-1.5:LRA=11[o]`,'-map','[o]', musOnly]);
} else { fs.copyFileSync(voFull, mix); }
const enc = (audio, file) => run('ffmpeg', ['-y','-loglevel','error','-framerate',String(FPS),
  '-i', path.join(FR,'frame_%05d.png'),'-i', audio,'-c:v','libx264','-crf','18','-preset','medium',
  '-pix_fmt','yuv420p','-r',String(FPS),'-c:a','aac','-b:a','192k','-shortest','-movflags','+faststart', path.join(OUT,file)]);
enc(mix, `${name}.mp4`);
if (haveMusic) enc(musOnly, `${name}-music.mp4`);
run('ffmpeg', ['-y','-loglevel','error','-i', path.join(FR,`frame_${String(Math.round(total*FPS*0.62)).padStart(5,'0')}.png`), path.join(OUT,`${name}-poster.png`)]);
// GUION.md
fs.writeFileSync(path.join(OUT,`${name}-guion.md`),
  `# Guion de voz — ${cfg.brand?.wordmark||name}\n\nVoz: ${voice}.\n\n`+
  cfg.script.map((s,i)=>`${i+1}. ${s.vo}`).join('\n')+'\n');

console.log(`\n✅ LISTO\n   ${path.join(OUT,name+'.mp4')}`+(haveMusic?`\n   ${path.join(OUT,name+'-music.mp4')}`:'')+
  `\n   ${path.join(OUT,name+'-poster.png')}\n   ${path.join(OUT,name+'-guion.md')}`);
