import * as THREE from 'three';

// ===== contexto inyectado por runtime.js =====
const CONFIG = window.CONFIG, TIMELINE = window.TIMELINE;
const DATA = CONFIG.data || {};
const LINES = TIMELINE.lines;
const OUT = CONFIG.output || { width:1080, height:1920, fps:30 };
const W = OUT.width, H = OUT.height;
const OUTRO_START = LINES.length ? LINES[LINES.length-1].start + LINES[LINES.length-1].dur : TIMELINE.total;
const TOTAL = TIMELINE.total;

// ===== helpers =====
const smooth = x => x*x*(3-2*x);
let _s = 0x9e3779b9;
function rng(){ _s|=0; _s=_s+0x6D2B79F5|0; let t=Math.imul(_s^_s>>>15,1|_s); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }
const accents = (CONFIG.brand.accents||['#e85d75','#d94a63','#9a6cff']).map(c=>new THREE.Color(c));
const bg = new THREE.Color(CONFIG.brand.bg||'#0a0a0f');

const SEQ = ['intro','logo','graph','flythrough','ripple','order','cameo','alive'];
const modeOf = i => CONFIG.script[i] && CONFIG.script[i].mode ? CONFIG.script[i].mode : SEQ[Math.min(i,SEQ.length-1)];
function beatAt(t){
  let idx=-1; for(let i=0;i<LINES.length;i++) if(t>=LINES[i].start) idx=i;
  const line = idx>=0?LINES[idx]:null;
  const start = line?line.start:0, dur = line?line.dur:1;
  const morphDur = Math.min(1.5, dur*0.5);
  return { idx, line, start, dur,
    mode: idx>=0?modeOf(idx):'intro',
    prevMode: idx>0?modeOf(idx-1):'intro',
    p: line?Math.min(1,(t-start)/dur):0,
    morph: line?smooth(Math.min(1,(t-start)/morphDur)):1,
    outro: t>=OUTRO_START };
}

// ===== render base (canvas opaco; clave para captura bajo Xvfb) =====
const canvas = document.getElementById('bg');
const renderer = new THREE.WebGLRenderer({ canvas, antialias:true });
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
renderer.setClearColor(bg, 1);
const scene = new THREE.Scene(); scene.background = bg.clone();
const camera = new THREE.PerspectiveCamera(50, W/H, 0.1, 400);
camera.position.set(0,0,42);

// sprite glow
function makeSprite(){
  const c=document.createElement('canvas'); c.width=c.height=64; const g=c.getContext('2d');
  const grd=g.createRadialGradient(32,32,0,32,32,32);
  grd.addColorStop(0,'rgba(255,255,255,1)'); grd.addColorStop(0.25,'rgba(255,255,255,0.62)');
  grd.addColorStop(0.5,'rgba(255,255,255,0.17)'); grd.addColorStop(0.78,'rgba(255,255,255,0.03)');
  grd.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle=grd; g.fillRect(0,0,64,64);
  const t=new THREE.CanvasTexture(c); t.needsUpdate=true; return t;
}
const sprite = makeSprite();
function makeGlow(color,x,y,s){
  const m=new THREE.Sprite(new THREE.SpriteMaterial({map:sprite,color,transparent:true,opacity:0.55,blending:THREE.AdditiveBlending,depthWrite:false,depthTest:false}));
  m.position.set(x,y,-24); m.scale.set(s,s,1); scene.add(m); return m;
}

// ===== DOM marca / texto =====
function applyBrand(){
  const b=CONFIG.brand, r=document.documentElement.style;
  r.setProperty('--bg', b.bg||'#0a0a0f');
  r.setProperty('--a1', accents[0].getStyle());
  r.setProperty('--a2', (accents[1]||accents[0]).getStyle());
  r.setProperty('--a3', (accents[2]||accents[0]).getStyle());
  // gradiente .kw con colores reales (robusto, gana en cascada)
  const st=document.createElement('style');
  st.textContent=`kw{background:linear-gradient(95deg,${accents[0].getStyle()},${(accents[1]||accents[0]).getStyle()} 55%,${(accents[2]||accents[0]).getStyle()});`+
    `-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;color:transparent;}`;
  document.head.appendChild(st);
  document.documentElement.style.width=W+'px'; document.documentElement.style.height=H+'px';
  document.body.style.width=W+'px'; document.body.style.height=H+'px';
  const cap=document.getElementById('caption');
  cap.style.fontSize=(W*0.076)+'px'; cap.style.top=(H*0.615)+'px';
  const brand=document.getElementById('brand'); brand.style.top=(H*0.40)+'px';
  brand.querySelector('.tile').style.width=(W*0.14)+'px'; brand.querySelector('.tile').style.height=(W*0.14)+'px';
  brand.querySelector('.tile span').style.fontSize=(W*0.096)+'px';
  brand.querySelector('.tile span').textContent=b.logoText||'';
  brand.querySelector('.name').style.fontSize=(W*0.111)+'px'; brand.querySelector('.name').style.marginTop=(W*0.03)+'px';
  brand.querySelector('.name').textContent=b.wordmark||'';
  brand.querySelector('.by').style.fontSize=(W*0.037)+'px'; brand.querySelector('.by').textContent=b.tagline||'';
  const o=document.getElementById('outro'); o.style.top=(H*0.375)+'px';
  o.querySelector('.tile').style.width=(W*0.157)+'px'; o.querySelector('.tile').style.height=(W*0.157)+'px';
  o.querySelector('.tile span').style.fontSize=(W*0.109)+'px'; o.querySelector('.tile span').textContent=b.logoText||'';
  o.querySelector('.name').style.fontSize=(W*0.139)+'px'; o.querySelector('.name').style.marginTop=(W*0.037)+'px';
  o.querySelector('.name').textContent=b.wordmark||'';
  o.querySelector('.cta').style.fontSize=(W*0.048)+'px'; o.querySelector('.cta').style.marginTop=(W*0.028)+'px';
  o.querySelector('.cta').textContent=(CONFIG.outro&&CONFIG.outro.cta)||'';
  o.querySelector('.metrics').style.fontSize=(W*0.037)+'px'; o.querySelector('.metrics').style.marginTop=(W*0.024)+'px';
  o.querySelector('.metrics').textContent=(CONFIG.outro&&CONFIG.outro.metrics)||'';
}
const fade=(s,e,fin,fout,t)=> (t<s||t>e)?0:Math.min(Math.min(1,(t-s)/fin),Math.min(1,(e-t)/fout));
const elCap=document.getElementById('caption'), elBrand=document.getElementById('brand'), elOutro=document.getElementById('outro');
let lastCap=-99;
function updateDOM(t,b){
  // caption (excepto en la línea 'logo', que muestra el wordmark)
  if(!b.outro && b.idx>=0 && b.mode!=='logo' && CONFIG.script[b.idx].caption){
    if(lastCap!==b.idx){ elCap.innerHTML=CONFIG.script[b.idx].caption; lastCap=b.idx; }
    const e=fade(b.start,b.start+b.dur,Math.min(0.5,b.dur*0.22),0.45,t);
    elCap.style.opacity=e; elCap.style.transform=`translateY(${(1-e)*26}px)`; elCap.style.filter=`blur(${(1-e)*6}px)`;
  } else { elCap.style.opacity=0; }
  if(!b.outro && b.mode==='logo' && b.line){ const e=fade(b.start,b.start+b.dur,0.6,0.5,t);
    elBrand.style.opacity=e; elBrand.style.transform=`translateY(${(1-e)*20}px) scale(${0.96+0.04*e})`;
  } else elBrand.style.opacity=0;
  if(b.outro){ const e=smooth(Math.min(1,(t-OUTRO_START)/0.9));
    elOutro.style.opacity=e; elOutro.style.transform=`translateY(${(1-e)*18}px)`;
  } else elOutro.style.opacity=0;
}

// ===== contexto para el tema =====
const ctx = { THREE, scene, camera, renderer, config:CONFIG, data:DATA,
  accents, bg, sprite, makeGlow, rng, smooth, beatAt, lines:LINES, modeOf, W, H, OUTRO_START, TOTAL,
  cameoTex:null, state:null,
  colorLerp:(a,b,t)=>a.clone().lerp(b,t) };

let theme=null;
function renderAt(t){
  if(theme && theme.frame) theme.frame(t, ctx);
  updateDOM(t, beatAt(t));
  renderer.render(scene, camera);
}
window.renderAt = renderAt;

async function init(){
  // fuentes desde config (FontFace API)
  try{
    const fh=new FontFace('Head', `url(./fonts/${CONFIG.brand.fontHead||'SpaceGrotesk.ttf'})`);
    const fm=new FontFace('Mono', `url(./fonts/${CONFIG.brand.fontMono||'JetBrainsMono.ttf'})`);
    await Promise.all([fh.load(),fm.load()]); document.fonts.add(fh); document.fonts.add(fm);
    await document.fonts.ready;
  }catch(e){ console.log('font err', e.message); }
  applyBrand();
  // glows de marca
  makeGlow(accents[0].getHex(), -W*0.011, H*0.0125, W*0.041);
  makeGlow((accents[2]||accents[0]).getHex(), W*0.012, -H*0.0135, W*0.046);
  // cameo opcional
  if(CONFIG.cameo && CONFIG.cameo.image){
    await new Promise(res=>new THREE.TextureLoader().load(CONFIG.cameo.image,
      tex=>{ tex.colorSpace=THREE.SRGBColorSpace; ctx.cameoTex=tex; res(); }, undefined, ()=>res()));
  }
  // tema
  const mod = await import(`./themes/${CONFIG.theme||'constellation'}.js`);
  theme = mod.default;
  ctx.state = theme.build ? theme.build(ctx) : null;
  renderAt(0);
  window.READY = true;
}
init();
