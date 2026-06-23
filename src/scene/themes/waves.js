// Tema "waves": campo de partículas tipo aurora que fluye y reacciona a los beats.
let THREE, scene, camera, smooth;
let N, base, positions, posAttr, mat;
let energy=0.6;

const ENERGY={ intro:0.55, logo:0.5, graph:1.0, flythrough:1.1, ripple:1.15, order:0.9, cameo:0.8, alive:1.3, outro:0.7 };

function build(ctx){
  ({THREE,scene,camera,smooth}=ctx);
  const A0=ctx.accents[0], A1=ctx.accents[1]||A0, A2=ctx.accents[2]||A0;
  const GW=96, GH=70; N=GW*GH;
  base=new Float32Array(N*2); positions=new Float32Array(N*3);
  const colors=new Float32Array(N*3), sizes=new Float32Array(N);
  let i=0;
  for(let gy=0;gy<GH;gy++)for(let gx=0;gx<GW;gx++){
    const x=(gx/(GW-1)-0.5)*34, y=(gy/(GH-1)-0.5)*56;
    base[i*2]=x; base[i*2+1]=y;
    positions[i*3]=x; positions[i*3+1]=y; positions[i*3+2]=0;
    const ty=gy/(GH-1); const col=ty<0.5?A2.clone().lerp(A1,ty*2):A1.clone().lerp(A0,(ty-0.5)*2);
    colors[i*3]=col.r; colors[i*3+1]=col.g; colors[i*3+2]=col.b;
    sizes[i]=0.7+ctx.rng()*1.3; i++;
  }
  const geo=new THREE.BufferGeometry();
  posAttr=new THREE.BufferAttribute(positions,3); posAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position',posAttr);
  geo.setAttribute('aColor',new THREE.BufferAttribute(colors,3));
  geo.setAttribute('aSize',new THREE.BufferAttribute(sizes,1));
  mat=new THREE.ShaderMaterial({
    uniforms:{uTex:{value:ctx.sprite},uOpacity:{value:0}},
    vertexShader:`attribute float aSize;attribute vec3 aColor;varying vec3 vC;
      void main(){vec4 mv=modelViewMatrix*vec4(position,1.);vC=aColor;gl_PointSize=aSize*(150./-mv.z);gl_Position=projectionMatrix*mv;}`,
    fragmentShader:`uniform sampler2D uTex;uniform float uOpacity;varying vec3 vC;
      void main(){float a=texture2D(uTex,gl_PointCoord).a;gl_FragColor=vec4(vC*a*uOpacity*0.95,1.);}`,
    transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,depthTest:false});
  scene.add(new THREE.Points(geo,mat));
  camera.position.set(0,-1,27);
  return {};
}

function frame(t, ctx){
  const b=ctx.beatAt(t);
  const target=ENERGY[b.mode]!==undefined?ENERGY[b.mode]:0.9;
  energy+=(target-energy)*0.06;
  const P=positions;
  for(let i=0;i<N;i++){ const x=base[i*2],y=base[i*2+1];
    const z=(Math.sin(x*0.28+t*1.5)*1.2 + Math.sin(y*0.2-t*1.1)*1.5 + Math.sin((x+y)*0.14+t*0.8)*0.9)*energy;
    P[i*3+2]=z; P[i*3]=x+Math.sin(y*0.15+t*0.6)*0.5*energy;
  }
  posAttr.needsUpdate=true;
  let op=1; if(t<1.6)op=smooth(Math.min(1,t/1.6));
  if(b.outro)op*=(1-0.4*smooth(Math.min(1,(t-ctx.OUTRO_START)/1.2)));
  mat.uniforms.uOpacity.value=op;
  camera.position.x=Math.sin(t*0.18)*1.5; camera.position.y=-1+Math.cos(t*0.15)*1.0;
  camera.lookAt(0,1,0);
}

export default { name:'waves', build, frame };
