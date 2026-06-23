// Tema "constellation": partículas que morfean caos -> letra -> grafo -> estructura -> cameo -> colapso.
let THREE, scene, camera, rng, accents, smooth, lines, modeOf;
let N=5000, positions, posAttr, mat, T={}, cluster;
let edgePairs=[], eVerts, eAttr, eMat;
let cameoGroup=null, cameoMat=null, cameoLine=-1;
let CAM=[];

const POSE={ intro:[0,0,44], logo:[0,0,30], graph:[0,2.5,40], flythrough:[12,3,30],
  ripple:[0,0,33], order:[0,0,29], cameo:[0,-1,25], alive:[0,0,30], outro:[0,0,34] };
const targetForMode = m => ({intro:'cloud',logo:'letter',graph:'graph',flythrough:'graph',
  ripple:'graph',order:'order',cameo:'swirl',alive:'collapse',outro:'collapse'}[m]||'cloud');

function build(ctx){
  ({THREE,scene,camera,rng,accents,smooth,lines,modeOf}=ctx);
  const rg=()=>rng()*2-1;
  const A0=accents[0], A1=accents[1]||accents[0], A2=accents[2]||accents[0];

  positions=new Float32Array(N*3); const colors=new Float32Array(N*3), sizes=new Float32Array(N);
  for(let i=0;i<N;i++){ const f=rng();
    const col = f<0.5 ? A0.clone().lerp(A1,rng()) : A0.clone().lerp(A2,rng()*0.9+0.1);
    colors[i*3]=col.r; colors[i*3+1]=col.g; colors[i*3+2]=col.b;
    sizes[i]=0.6+Math.pow(rng(),2)*1.5; }
  const geo=new THREE.BufferGeometry();
  posAttr=new THREE.BufferAttribute(positions,3); posAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position',posAttr);
  geo.setAttribute('aColor',new THREE.BufferAttribute(colors,3));
  geo.setAttribute('aSize',new THREE.BufferAttribute(sizes,1));
  mat=new THREE.ShaderMaterial({
    uniforms:{uTex:{value:ctx.sprite},uOpacity:{value:0},uSizeScale:{value:1},uHi:{value:new THREE.Vector3(999,999,999)},uHiStr:{value:0}},
    vertexShader:`attribute float aSize;attribute vec3 aColor;uniform float uSizeScale,uHiStr;uniform vec3 uHi;varying vec3 vColor;varying float vG;
      void main(){vec4 mv=modelViewMatrix*vec4(position,1.);float d=distance(position,uHi);float h=uHiStr*exp(-d*d*0.05);
      vColor=aColor+h*vec3(0.9,0.45,0.55);vG=1.+h*1.6;gl_PointSize=aSize*uSizeScale*(1.+h*1.6)*(150./-mv.z);gl_Position=projectionMatrix*mv;}`,
    fragmentShader:`uniform sampler2D uTex;uniform float uOpacity;varying vec3 vColor;varying float vG;
      void main(){float a=texture2D(uTex,gl_PointCoord).a;gl_FragColor=vec4(vColor*a*vG*uOpacity*0.9,1.);}`,
    transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,depthTest:true});
  scene.add(new THREE.Points(geo,mat));

  const alloc=()=>new Float32Array(N*3);
  T.cloud=alloc(); for(let i=0;i<N;i++){T.cloud[i*3]=rg()*11;T.cloud[i*3+1]=rg()*17;T.cloud[i*3+2]=rg()*9-3;}
  // letra
  T.letter=alloc(); { const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');
    g.fillStyle='#000';g.fillRect(0,0,256,256);g.fillStyle='#fff';g.textAlign='center';g.textBaseline='middle';
    g.font='700 220px Head, sans-serif';g.fillText((ctx.config.brand.logoText||'A').slice(0,1),128,138);
    const px=g.getImageData(0,0,256,256).data,pts=[];
    for(let y=0;y<256;y+=2)for(let x=0;x<256;x+=2)if(px[(y*256+x)*4]>128)pts.push([x,y]);
    for(let i=0;i<N;i++){const p=pts.length?pts[Math.floor(rng()*pts.length)]:[128,128];
      T.letter[i*3]=(p[0]-128)/128*8.5;T.letter[i*3+1]=-(p[1]-128)/128*11;T.letter[i*3+2]=rg()*1.3;} }
  // grafo desde data.clusters
  T.graph=alloc(); const cls=(ctx.data.clusters&&ctx.data.clusters.length)?ctx.data.clusters
        :Array.from({length:10},(_,i)=>({name:'n'+i,weight:1+rng()*100}));
  const maxW=Math.max(...cls.map(c=>c.weight)), R=8.5, centers=[];
  for(let i=0;i<cls.length;i++){const y=cls.length>1?1-(i/(cls.length-1))*2:0;const r=Math.sqrt(Math.max(0,1-y*y));const th=i*2.39996323;
    centers.push(new THREE.Vector3(Math.cos(th)*r*R,y*R*0.9,Math.sin(th)*r*R));}
  cluster=new Int16Array(N); const w=cls.map(c=>0.4+Math.sqrt(c.weight/maxW)),wsum=w.reduce((a,b)=>a+b,0);
  let acc=0; const bnd=w.map(x=>(acc+=x/wsum));
  for(let i=0;i<N;i++){const u=rng();let k=0;while(k<bnd.length-1&&u>bnd[k])k++;cluster[i]=k;
    const cr=0.7+Math.sqrt(cls[k].weight/maxW)*1.7;
    T.graph[i*3]=centers[k].x+rg()*cr;T.graph[i*3+1]=centers[k].y+rg()*cr;T.graph[i*3+2]=centers[k].z+rg()*cr;}
  // estructura radial
  T.order=alloc(); { const per=320; for(let i=0;i<N;i++){const ring=Math.floor(i/per);const a=(i%per)/per*Math.PI*2+ring*0.18;const rad=1.2+ring*0.62;
    T.order[i*3]=Math.cos(a)*rad;T.order[i*3+1]=Math.sin(a)*rad;T.order[i*3+2]=Math.sin(ring*0.6)*1.4+rg()*0.3;} }
  // espiral
  T.swirl=alloc(); for(let i=0;i<N;i++){const tt=i/N,rad=4+Math.sqrt(tt)*11,a=i*2.39996323;
    T.swirl[i*3]=Math.cos(a)*rad;T.swirl[i*3+1]=Math.sin(a)*rad*0.62+rg()*0.5;T.swirl[i*3+2]=Math.sin(a*1.3)*1.4;}
  // colapso
  T.collapse=alloc(); for(let i=0;i<N;i++){const u=rng()*2-1,ph=rng()*Math.PI*2,r=1+rng()*0.8,s=Math.sqrt(1-u*u);
    T.collapse[i*3]=Math.cos(ph)*s*r;T.collapse[i*3+1]=u*r;T.collapse[i*3+2]=Math.sin(ph)*s*r;}
  positions.set(T.cloud);

  // aristas
  const reps=[]; for(let i=0;i<480;i++)reps.push(Math.floor(rng()*N));
  for(let a=0;a<reps.length;a++){const ia=reps[a];let best=[[1e9,-1],[1e9,-1]];
    const ax=T.graph[ia*3],ay=T.graph[ia*3+1],az=T.graph[ia*3+2];
    for(let b=0;b<reps.length;b++){if(a===b)continue;const ib=reps[b];
      const dx=ax-T.graph[ib*3],dy=ay-T.graph[ib*3+1],dz=az-T.graph[ib*3+2],d=dx*dx+dy*dy+dz*dz;
      if(d<best[0][0]){best[1]=best[0];best[0]=[d,ib];}else if(d<best[1][0]){best[1]=[d,ib];}}
    for(const bb of best)if(bb[1]>=0)edgePairs.push([ia,bb[1]]);}
  eVerts=new Float32Array(edgePairs.length*6); const eg=new THREE.BufferGeometry();
  eAttr=new THREE.BufferAttribute(eVerts,3); eAttr.setUsage(THREE.DynamicDrawUsage); eg.setAttribute('position',eAttr);
  eMat=new THREE.LineBasicMaterial({color:(accents[2]||accents[0]).getHex(),transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false});
  scene.add(new THREE.LineSegments(eg,eMat));

  // cameo
  cameoLine=lines.findIndex((_,i)=>modeOf(i)==='cameo');
  if(ctx.cameoTex){ cameoGroup=new THREE.Group(); cameoGroup.visible=false; scene.add(cameoGroup);
    const ar=ctx.cameoTex.image.width/ctx.cameoTex.image.height, h=11, ww=h*ar;
    const halo=new THREE.Mesh(new THREE.PlaneGeometry(ww+5,h+5),new THREE.MeshBasicMaterial({map:ctx.sprite,color:accents[0].getHex(),transparent:true,opacity:0.6,blending:THREE.AdditiveBlending,depthWrite:false}));halo.position.z=-0.6;cameoGroup.add(halo);
    const frame=new THREE.Mesh(new THREE.PlaneGeometry(ww+0.5,h+0.5),new THREE.MeshBasicMaterial({color:0x14141c}));frame.position.z=-0.05;cameoGroup.add(frame);
    cameoMat=new THREE.MeshBasicMaterial({map:ctx.cameoTex,transparent:true,opacity:1});
    cameoGroup.add(new THREE.Mesh(new THREE.PlaneGeometry(ww,h),cameoMat)); }

  // keyframes de cámara (uno por línea según su modo)
  CAM=[{t:0,p:POSE.intro}];
  lines.forEach((l,i)=>CAM.push({t:l.start,p:POSE[modeOf(i)]||POSE.graph}));
  CAM.push({t:ctx.OUTRO_START,p:POSE.outro},{t:ctx.TOTAL,p:[0,0,36]});
  return {};
}

function camAt(t){ let a=CAM[0],b=CAM[CAM.length-1];
  for(let i=0;i<CAM.length-1;i++){if(t>=CAM[i].t&&t<=CAM[i+1].t){a=CAM[i];b=CAM[i+1];break;}}
  if(t>CAM[CAM.length-1].t)a=b=CAM[CAM.length-1];
  const span=Math.max(0.001,b.t-a.t),k=smooth(Math.min(1,Math.max(0,(t-a.t)/span))),dr=t*0.6;
  camera.position.set(a.p[0]+(b.p[0]-a.p[0])*k+Math.sin(dr*0.5)*0.7, a.p[1]+(b.p[1]-a.p[1])*k+Math.cos(dr*0.43)*0.6, a.p[2]+(b.p[2]-a.p[2])*k);
  camera.lookAt(0,0,0);
}

function frame(t, ctx){
  const b=ctx.beatAt(t);
  const curN=targetForMode(b.mode), prevN=targetForMode(b.prevMode);
  const cur=T[curN], prev=T[prevN]||T.cloud;
  let blend=b.idx<0?1:b.morph;
  let burst=0; if(b.mode==='graph'&&b.prevMode==='logo'){ burst=Math.sin(Math.PI*Math.min(1,b.morph))*7; }
  const sa=t*0.55,cs=Math.cos(sa),sn=Math.sin(sa); const rotS=(curN==='swirl'||prevN==='swirl');
  const P=positions;
  for(let i=0;i<N;i++){const j=i*3;
    let fx=prev[j],fy=prev[j+1],fz=prev[j+2],tx=cur[j],ty=cur[j+1],tz=cur[j+2];
    if(rotS){ if(curN==='swirl'){const x=tx,z=tz;tx=x*cs-z*sn;tz=x*sn+z*cs;} if(prevN==='swirl'){const x=fx,z=fz;fx=x*cs-z*sn;fz=x*sn+z*cs;} }
    let x=fx+(tx-fx)*blend,y=fy+(ty-fy)*blend,z=fz+(tz-fz)*blend;
    if(burst>0){const il=1/(Math.hypot(x,y,z)+0.001);x+=x*il*burst;y+=y*il*burst;z+=z*il*burst;}
    P[j]=x;P[j+1]=y;P[j+2]=z;}
  posAttr.needsUpdate=true;

  let op=1; if(t<1.6)op=smooth(Math.min(1,t/1.6));
  if(b.outro)op*=(0.5-0.4*smooth(Math.min(1,(t-ctx.OUTRO_START)/1.2)));
  mat.uniforms.uOpacity.value=Math.min(1,op);
  mat.uniforms.uSizeScale.value=1+(curN==='collapse'?0.6:0);

  const hi=mat.uniforms.uHi.value; let hs=0;
  if(b.idx<=0){hi.set(0,0,0);hs=0.8+0.5*Math.sin(t*5);}
  else if(b.mode==='ripple'){hi.set(-14+28*b.p,Math.sin(b.p*6)*4,0);hs=1;}
  else hi.set(999,999,999);
  mat.uniforms.uHiStr.value=hs;

  let eo=0; if(['graph','flythrough','ripple'].includes(b.mode))eo=0.32*blend; else if(b.mode==='order')eo=0.22;
  eMat.opacity=eo;
  if(eo>0.01){ for(let k=0;k<edgePairs.length;k++){const[a,c]=edgePairs[k];
    eVerts[k*6]=P[a*3];eVerts[k*6+1]=P[a*3+1];eVerts[k*6+2]=P[a*3+2];
    eVerts[k*6+3]=P[c*3];eVerts[k*6+4]=P[c*3+1];eVerts[k*6+5]=P[c*3+2];}
    eAttr.needsUpdate=true; }

  if(cameoMat&&cameoLine>=0){ const cl=lines[cameoLine];
    let camo=0; if(t>=cl.start+0.4)camo=smooth(Math.min(1,(t-(cl.start+0.4))/1.1));
    if(t>=ctx.OUTRO_START-0.8)camo*=(1-smooth(Math.min(1,(t-(ctx.OUTRO_START-0.8))/1)));
    cameoGroup.visible=camo>0.01; cameoMat.opacity=camo;
    cameoGroup.children[0].material.opacity=camo*0.6;
    cameoGroup.scale.setScalar(0.85+0.15*camo); cameoGroup.rotation.y=Math.sin(t*0.5)*0.06; }

  camAt(t);
}

export default { name:'constellation', build, frame };
