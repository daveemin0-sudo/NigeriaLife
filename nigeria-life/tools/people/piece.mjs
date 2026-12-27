import * as THREE from 'three';import fs from 'fs';import sharp from 'sharp';
import { MeshoptSimplifier } from 'meshoptimizer';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { Document, NodeIO } from '@gltf-transform/core';import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions';
import { reorder, quantize, meshopt } from '@gltf-transform/functions';import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import { load } from './fbx.mjs';import { jointOf, farOf, INDEX, REST, JOINTS } from './rig.mjs';
await MeshoptSimplifier.ready;await MeshoptEncoder.ready;MeshoptSimplifier.useExperimentalFeatures=true;
const lin=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4, srgb=v=>v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055;
const LIN=Float32Array.from({length:256},(_,i)=>lin(i/255));
export const BAKED=[0x7a,0x4b,0x33].map(v=>LIN[v]);
const TGA=async(f)=>{const b=fs.readFileSync(f);const w=b.readUInt16LE(12),h=b.readUInt16LE(14),bpp=b[16]/8,top=(b[17]&32)!==0,rle=b[2]===10;let src=b.subarray(18+b[0]);
  if(rle){const out=Buffer.alloc(w*h*bpp);let i=0,o=0;while(o<out.length){const c=src[i++],n=(c&127)+1;if(c&128){for(let k=0;k<n;k++)src.copy(out,o+k*bpp,i,i+bpp);i+=bpp}else{src.copy(out,o,i,i+n*bpp);i+=n*bpp}o+=n*bpp}src=out}
  const px=Buffer.alloc(w*h*4);for(let y=0;y<h;y++){const sy=top?y:h-1-y;for(let x=0;x<w;x++){const s=(sy*w+x)*bpp,d=(y*w+x)*4;px[d]=src[s+2];px[d+1]=src[s+1];px[d+2]=src[s];px[d+3]=bpp===4?src[s+3]:255}}
  return {w,h,px}};
/** A library picture at this size, raw RGBA (rows from the top) */
const tex=async(mat,W,H)=>{const f=`${process.env.PEOPLE_SRC||"src"}/${mat}_color.tga`;if(!fs.existsSync(f))return null;const t=await TGA(f);const {data}=await sharp(t.px,{raw:{width:t.w,height:t.h,channels:4}}).resize(W,H,{kernel:'lanczos3',fit:'fill'}).raw().toBuffer({resolveWithObject:true});return data};
const isSkin=(r,g,b)=>{const mx=Math.max(r,g,b),mn=Math.min(r,g,b);if(mx<60||r!==mx)return false;const s=(mx-mn)/mx;const h=(g-b)/(mx-mn+1e-6);return s>.2&&s<.72&&h>.12&&h<.75&&g>=b};
const CAPUV=[0,0,1,1];
const crop=async(mat,[a,b,c,d],W,H)=>{const t=await TGA(`${process.env.PEOPLE_SRC||"src"}/${mat}_color.tga`);return sharp(t.px,{raw:{width:t.w,height:t.h,channels:4}}).extract({left:Math.round(a*t.w),top:Math.round(b*t.h),width:Math.round((c-a)*t.w),height:Math.round((d-b)*t.h)}).resize(W,H,{fit:'fill'}).raw().toBuffer()};
/** A gele: cloth wound round the head in overlapping pleated folds, standing up and out, one side higher */
function gele(g,kind){const H=new THREE.Vector3().setFromMatrixPosition(REST[g][INDEX.get('Head')]);const hj=INDEX.get('Head');const out=[];const cx=0,cy=H.y+.115,cz=H.z+.012;
  const layers=kind==='tall'?[[0,.030,.005,.02],[.018,.085,.05,.6],[.03,.115,.07,1.5],[.045,.14,.09,2.7],[.05,.135,.10,4.0]]:[[0,.030,.005,.02],[.016,.07,.045,.5],[.028,.095,.075,1.9],[.04,.105,.095,3.3]];
  const NA=44,NV=5;layers.forEach(([y0,h,flare,ph],li)=>{const P=(i,j)=>{const a=i/NA*Math.PI*2,t=j/NV;const side=.5+.5*Math.cos(a-ph);const front=Math.cos(a);const lift=.55+.45*side+.12*Math.sin(a*2+ph);const pleat=Math.sin(a*(li?17:6)+ph*3)*.0035*(li?1:.4)*(.3+t);const rx=.088+li*.004,rz=.108+li*.003;const curl=flare*lift*(t*t*(3-2*t))*(li?1:.3);const r=pleat+curl;
      const hh=h*(li?lift:1)*(1-.12*t*t);const base=y0+.012*front-(front<0?.035*-front:0);return [cx+Math.sin(a)*(rx+r)*(1+.0*t),cy+base+hh*Math.sin(t*1.45)+(li?Math.sin(a*17+ph*3)*.002*t:0),cz+Math.cos(a)*(rz+r*.75)-.02*t*(li?1:0)]};
    const Nn=(i,j)=>{const a=P(i+1,j),b=P(i-1,j),c=P(i,Math.min(NV,j+1)),d=P(i,Math.max(0,j-1));const u=new THREE.Vector3(a[0]-b[0],a[1]-b[1],a[2]-b[2]),w=new THREE.Vector3(c[0]-d[0],c[1]-d[1],c[2]-d[2]);return u.cross(w).normalize().toArray()};
    const tri=(...q)=>out.push({p:q.map(([i,j])=>P(i,j)),n:q.map(([i,j])=>Nn(i,j)),u:q.map(([i,j])=>[.935+.06*((i%8)/8),.875+.05*(j/NV)]),j:q.map(()=>[hj,0,0,0]),w:q.map(()=>[1,0,0,0]),op:false,part:2});
    for(let i=0;i<NA;i++)for(let j=0;j<NV;j++){tri([i,j],[i+1,j],[i+1,j+1]);tri([i,j],[i+1,j+1],[i,j+1])}});
  // the crown under the folds
  const R=(i,j)=>{const a=i/20*Math.PI*2,t=j/4*Math.PI/2;return [Math.sin(a)*.092*Math.cos(t),cy+.02+.085*Math.sin(t),cz+Math.cos(a)*.11*Math.cos(t)]};for(let i=0;i<20;i++)for(let j=0;j<4;j++)for(const q of [[[i,j],[i+1,j],[i+1,j+1]],[[i,j],[i+1,j+1],[i,j+1]]])out.push({p:q.map(([i,j])=>R(i,j)),n:q.map(([i,j])=>{const p=R(i,j);return new THREE.Vector3(p[0],p[1]-cy,p[2]-cz).normalize().toArray()}),u:q.map(()=>[.95,.9]),j:q.map(()=>[hj,0,0,0]),w:q.map(()=>[1,0,0,0]),op:false,part:2});
  return out}
/** Something worn on the head, on its own, so that anyone can put it on: a cap from one of the people, or a gele */
async function paintHat(spec){const g=spec.g,S=256;const img=new Uint8ClampedArray(S*S*4).fill(255);const hj=INDEX.get('Head');let tris=[];
  if(spec.gele){tris=gele(g,spec.gele);for(let y=0;y<S;y++)for(let x=0;x<S;x++){const q=(y*S+x)*4;const k=212+((x*7+y*3)%17);img[q]=img[q+1]=img[q+2]=k}return {tris,img,S,kind:'hat',extra:[],used:[],sm:[0,0,0]}}
  const o=load(spec.src);let m;o.traverse(x=>{if(x.isSkinnedMesh&&!m)m=x});const mats=[].concat(m.material).map(x=>x.name),G=m.geometry,nm=new THREE.Matrix3().getNormalMatrix(m.matrixWorld);const v=new THREE.Vector3();let u0=9,u1=-9,w0=9,w1=-9,mat='';
  const from=new THREE.Vector3().setFromMatrixPosition(REST.m[hj]),to=new THREE.Vector3().setFromMatrixPosition(REST[g][hj]);
  for(const gr of G.groups){const n=mats[gr.materialIndex];if(!spec.mat.test(n))continue;mat=n;for(let t=gr.start;t<gr.start+gr.count;t+=3){const T={p:[],n:[],u:[],j:[],w:[],op:false,main:true,part:2};let lo=9;for(let k=0;k<3;k++){v.fromBufferAttribute(G.attributes.position,t+k).applyMatrix4(m.matrixWorld).multiplyScalar(.01);lo=Math.min(lo,v.y);T.p.push(v.toArray());v.fromBufferAttribute(G.attributes.normal,t+k).applyMatrix3(nm).normalize();T.n.push(v.toArray());T.u.push([G.attributes.uv.getX(t+k),1-G.attributes.uv.getY(t+k)]);T.j.push([hj,0,0,0]);T.w.push([1,0,0,0])}if(spec.above&&lo<spec.above)continue;tris.push(T)}}
  const t=await TGA(`${process.env.PEOPLE_SRC||"src"}/${mat}_color.tga`);const px=u=>{const x=Math.min(t.w-1,Math.max(0,Math.floor(u[0]*t.w))),y=Math.min(t.h-1,Math.max(0,Math.floor(u[1]*t.h)));const d=(y*t.w+x)*4;return [t.px[d],t.px[d+1],t.px[d+2]]};
  if(spec.keep)tris=tris.filter(T=>spec.keep(px([(T.u[0][0]+T.u[1][0]+T.u[2][0])/3,(T.u[0][1]+T.u[1][1]+T.u[2][1])/3]),T));
  for(const T of tris)for(const u of T.u){u0=Math.min(u0,u[0]);u1=Math.max(u1,u[0]);w0=Math.min(w0,u[1]);w1=Math.max(w1,u[1])}
  const c=await crop(mat,[Math.max(0,u0),Math.max(0,w0),Math.min(1,u1),Math.min(1,w1)],S,S);let Lm=0,n=0;const L=new Float32Array(S*S);for(let i=0;i<S*S;i++){L[i]=.2126*LIN[c[i*4]]+.7152*LIN[c[i*4+1]]+.0722*LIN[c[i*4+2]];if(L[i]>.004){Lm+=L[i];n++}}Lm/=n;for(let i=0;i<S*S;i++){const k=255*srgb(Math.min(1,.78*Math.min(1.8,L[i]/Lm)**.7));img[i*4]=img[i*4+1]=img[i*4+2]=k}
  const top=Math.max(...tris.flatMap(T=>T.p.map(p=>p[1]))),k=spec.size||1.03;
  for(const T of tris){T.u=T.u.map(u=>[(u[0]-u0)/(u1-u0),(u[1]-w0)/(w1-w0)]);T.p=T.p.map(p=>{let [x,y,z]=p;if(spec.lean){const w=Math.max(0,(y-1.76)/.07);x+=.035*w*w;y+=.035*w*(1-.35*(x/.09))}return [to.x+(x-from.x)*k,to.y+(y-from.y)*(g==='f'?.985:1)+(k-1)*.12,to.z+(z-from.z-.01)*k+.01]})}
  return {tris,img,S,kind:'hat',extra:[],used:[],sm:[0,0,0]}}
async function paintPiece(spec,kind){
  const g=spec.id[0]==='f'?'f':'m';const o=load(spec.src);let m;o.traverse(x=>{if(x.isSkinnedMesh&&!m)m=x});const mats=[].concat(m.material).map(x=>x.name);
  const G=m.geometry,P=G.attributes.position,N=G.attributes.normal,U=G.attributes.uv,SI=G.attributes.skinIndex,SW=G.attributes.skinWeight;
  const J=m.skeleton.bones.map(jointOf);const nm=new THREE.Matrix3().getNormalMatrix(m.matrixWorld);
  const headMat=n=>/_head|_opacity|_helmet/i.test(n);const skip=n=>/pistol|gun|weapon/i.test(n)||(spec.skip&&spec.skip.test(n));
  // Where each picture goes in the piece's own
  const used=[...new Set(G.groups.map(x=>mats[x.materialIndex]))].filter(n=>!skip(n)&&headMat(n)===(kind==='head')&&!(kind==='head'&&/helmet/i.test(n)));
  const main=used.find(n=>/_head|_body/.test(n));if(spec.cap)used.push('m204_head');const extra=used.filter(n=>n!==main);
  const S=1024;const rect=new Map();const mh=extra.length?Math.round(S*(kind==='head'?.66:.75)):S;rect.set(main,[0,0,S,mh]);extra.forEach((n,i)=>rect.set(n,[Math.round(i*S/extra.length),mh,Math.round(S/extra.length),S-mh]));
  const img=new Uint8ClampedArray(S*S*4);for(let i=3;i<img.length;i+=4)img[i]=255;const raws=new Map();
  for(const [n,[x,y,w,h]] of rect){const cap=spec.cap&&n==='m204_head';const t=cap?await crop(n,CAPUV,w,h):await tex(n,w,h);raws.set(n,t);if(!t){console.log('  no picture',n);continue}for(let r=0;r<h;r++)for(let c=0;c<w;c++){const s=(r*w+c)*4,d=((y+r)*S+x+c)*4;for(let k=0;k<4;k++)img[d+k]=t[s+k]}}
  // Everyone's eyes brown: the eye and mouth corner of one face, laid out alike in all, taken from a brown-eyed one
  if(kind==='head'){const t=await tex(g==='m'?'m007_head':'f014_head',S,mh);const X=Math.round(S*(g==='m'?.35:.33)),Y=Math.round(mh*(g==='m'?.62:.84));for(let y=Y;y<mh;y++)for(let x=Math.round(S*.2);x<X;x++){const d=(y*S+x)*4;for(let k=0;k<3;k++)img[d+k]=t[d+k]*.86}}
  // Triangles
  const v=new THREE.Vector3();const tris=[];
  for(const gr of G.groups){const n=mats[gr.materialIndex];if(!rect.has(n))continue;const R=rect.get(n),op=/opacity/i.test(n);
    for(let t=gr.start;t<gr.start+gr.count;t+=3){const T={p:[],n:[],u:[],j:[],w:[],op,main:n===main};
      for(let k=0;k<3;k++){const i=t+k;v.fromBufferAttribute(P,i).applyMatrix4(m.matrixWorld).multiplyScalar(.01);T.p.push(v.toArray());v.fromBufferAttribute(N,i).applyMatrix3(nm).normalize();T.n.push(v.toArray());
        T.u.push([(R[0]+U.getX(i)*R[2])/S,(R[1]+(1-U.getY(i))*R[3])/S]);
        const acc=new Map();for(let c=0;c<4;c++){const w=SW.getComponent(i,c);if(w>0){const j=J[SI.getComponent(i,c)];acc.set(j,(acc.get(j)||0)+w)}}const e=[...acc].sort((a,b)=>b[1]-a[1]).slice(0,4);const s=e.reduce((a,x)=>a+x[1],0)||1;while(e.length<4)e.push([0,0]);T.j.push(e.map(x=>x[0]));T.w.push(e.map(x=>x[1]/s))}
      tris.push(T)}}
  if(spec.cap){const o2=load('Male_Adult_15');let c;o2.traverse(x=>{if(x.isSkinnedMesh&&!c)c=x});const cg=c.geometry,cm=[].concat(c.material).map(x=>x.name);const R=rect.get('m204_head');const top=1.742;const hj=INDEX.get('Head');
    for(const gr of cg.groups){if(!/head/.test(cm[gr.materialIndex]))continue;for(let t=gr.start;t<gr.start+gr.count;t+=3){const T={p:[],n:[],u:[],j:[],w:[],op:false,main:false,cap:1,part:2};let ok=true;for(let k=0;k<3;k++){v.fromBufferAttribute(cg.attributes.position,t+k).applyMatrix4(c.matrixWorld).multiplyScalar(.01);if(v.y<top)ok=false;const h=(v.y-1.76)/.07;if(spec.cap==='fila'){const w=Math.max(0,h);v.x+=.035*w*w;v.y+=.035*w*(1-.35*(v.x/.09))}v.x*=1.03;v.z=(v.z-.01)*1.03+.01;T.p.push(v.toArray());v.fromBufferAttribute(cg.attributes.normal,t+k).applyMatrix3(nm).normalize();T.n.push(v.toArray());
      const uu=cg.attributes.uv.getX(t+k),vv=1-cg.attributes.uv.getY(t+k);if(vv>CAPUV[3])ok=false;T.u.push([(R[0]+uu*R[2])/S,(R[1]+vv/CAPUV[3]*R[3])/S]);T.j.push([hj,0,0,0]);T.w.push([1,0,0,0])}if(ok)tris.push(T)}}
    // (no hair through the cap)
    for(let i=tris.length-1;i>=0;i--)if(tris[i].op&&Math.max(...tris[i].p.map(p=>p[1]))>1.76)tris.splice(i,1)}
  const at=(u)=>{const x=Math.min(S-1,Math.max(0,Math.floor(u[0]*S))),y=Math.min(S-1,Math.max(0,Math.floor(u[1]*S)));const d=(y*S+x)*4;return [img[d],img[d+1],img[d+2]]};
  const mix=(T,a,b)=>{const c=1-a-b;return [T.u[0][0]*a+T.u[1][0]*b+T.u[2][0]*c,T.u[0][1]*a+T.u[1][1]*b+T.u[2][1]*c]};
  // What each triangle is: 0 as it is, 1 skin, 2 top, 3 bottom
  const HANDS=new Set(['hand_l','hand_r'].map(n=>INDEX.get(n)));const FEET=new Set(['foot_l','foot_r','ball_l','ball_r'].map(n=>INDEX.get(n)));const ARMS=new Set(['clavicle_l','clavicle_r','upperarm_l','upperarm_r','lowerarm_l','lowerarm_r','hand_l','hand_r'].map(n=>INDEX.get(n)));
  const NY=new THREE.Vector3().setFromMatrixPosition(REST[g][INDEX.get('neck_01')]).y;
  // This person's own skin, from the backs of their hands: cloth of a like brown is told from it by its colour
  const chr=c=>{const r=LIN[Math.round(c[0])]+.004,q=LIN[Math.round(c[1])]+.004,b=LIN[Math.round(c[2])]+.004;return [Math.log(r/q),Math.log(q/b)]};let hc=[0,0],hn=0;
  if(kind==='body'){const list=[];for(const T of tris)if(HANDS.has(farOf[T.j[0][0]])){const c=at(mix(T,.34,.33));if(isSkin(...c))list.push(chr(c))}for(const k of [0,1]){const a=list.map(x=>x[k]).sort((x,y)=>x-y);hc[k]=a[a.length>>1]??.7}hn=list.length}
  const like=c=>{if(!isSkin(...c))return false;const x=chr(c);return Math.abs(x[0]-hc[0])<.34&&Math.abs(x[1]-hc[1])<.42};
  const lum0=c=>.2126*LIN[c[0]]+.7152*LIN[c[1]]+.0722*LIN[c[2]];const fc=kind==='head'?chr(at([.42,mh*.32/S])):null;const likeFace=c=>{const x=chr(c);return Math.abs(x[0]-fc[0])<.25&&Math.abs(x[1]-fc[1])<.3};
  const leg=[];if(kind==='body')for(const T of tris){const y=(T.p[0][1]+T.p[1][1]+T.p[2][1])/3;if(T.main&&y>.18&&y<.5&&!HANDS.has(farOf[T.j[0][0]])){const c=at(mix(T,.34,.33));leg.push([Math.log(lum0(c)+.01),...chr(c)])}}
  const mid=k=>{const a=leg.map(x=>x[k]).sort((x,y)=>x-y);return a[a.length>>1]??0};const LG=[mid(0),mid(1),mid(2)];const trouser=c=>{const x=chr(c);return Math.abs(Math.log(lum0(c)+.01)-LG[0])<.75&&Math.abs(x[0]-LG[1])<.22&&Math.abs(x[1]-LG[2])<.28};
  for(const T of tris){const y=(T.p[0][1]+T.p[1][1]+T.p[2][1])/3;
    if(T.cap)continue;if(kind==='head'){const uc=mix(T,.34,.33);const inside=T.main&&uc[0]<.36&&uc[1]*S>mh*.6&&Math.min(T.p[0][1],T.p[1][1],T.p[2][1])>NY+.07;
      T.part=T.op&&!spec.scarf?0:1;const lowest=Math.min(T.p[0][1],T.p[1][1],T.p[2][1]);if(inside)T.part=0;else if(spec.hatY&&T.main&&(lowest>spec.hatY||(lowest>spec.hatY-.05&&!likeFace(at(uc))&&lum0(at(uc))>.05)))T.part=0;
      else if(spec.scarf&&(T.main||T.op)){let sk=0;for(const [a,b] of [[.34,.33],[.6,.2],[.2,.6]]){const c=at(mix(T,a,b));const mx=Math.max(...c),mn=Math.min(...c);if((mx-mn)/(mx+1)>.22&&c[0]===mx||mx<70)sk++}if(sk<2)T.part=2}
      continue}
    let sk=0;for(const [a,b] of [[.34,.33],[.6,.2],[.2,.6],[.2,.2]])if(like(at(mix(T,a,b))))sk++;
    const cx=Math.abs(T.p[0][0]+T.p[1][0]+T.p[2][0])/3,cz=(T.p[0][2]+T.p[1][2]+T.p[2][2])/3;
    const j=T.j[0][0],hand=HANDS.has(farOf[j]);const foot=FEET.has(j);
    const arm=ARMS.has(farOf[j])&&cx>.12;const exposed=hand?(sk>0||!spec.long||cx>.5):spec.long?(!spec.closed&&!arm&&y>1.2&&cx<(y>1.3?.09:.045)&&sk>=3):((arm&&sk>=2)||(y>1.15&&sk>=3));const legs=spec.legs&&y<spec.legs&&(sk>=2||(spec.knees&&y>.44&&y<.55));
    T.part=!T.main?0:exposed||legs?1:foot&&y<.13&&!(spec.bottom&&!spec.legs&&y>.035&&trouser(at(mix(T,.34,.33))))?0:spec.boots&&y<spec.boots?0:(ARMS.has(farOf[j])||y>spec.waist)?(spec.top?2:0):(spec.bottom?3:0)}
  // Paint: which part each pixel belongs to
  const mask=new Uint8Array(S*S);const paint=(T,val,grow)=>{const X=T.u.map(u=>u[0]*S),Y=T.u.map(u=>u[1]*S);const x0=Math.max(0,Math.floor(Math.min(...X)-grow)),x1=Math.min(S-1,Math.ceil(Math.max(...X)+grow)),y0=Math.max(0,Math.floor(Math.min(...Y)-grow)),y1=Math.min(S-1,Math.ceil(Math.max(...Y)+grow));const ar=(X[1]-X[0])*(Y[2]-Y[0])-(X[2]-X[0])*(Y[1]-Y[0]);if(Math.abs(ar)<1e-6)return;const E=[[1,2],[2,0],[0,1]].map(([a,b])=>Math.hypot(X[b]-X[a],Y[b]-Y[a])/Math.abs(ar));
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const px=x+.5,py=y+.5;const a=((X[1]-px)*(Y[2]-py)-(X[2]-px)*(Y[1]-py))/ar,b=((X[2]-px)*(Y[0]-py)-(X[0]-px)*(Y[2]-py))/ar,c=1-a-b;if(a>=-grow*E[0]&&b>=-grow*E[1]&&c>=-grow*E[2]){const d=y*S+x;if(grow===0||!mask[d])mask[d]=val}}};
  for(const T of tris)paint(T,T.part+1,0);for(const T of tris)paint(T,T.part+1,3);
  // Skin to the tone the game tints from; cloth that takes a colour to a light neutral with its folds kept
  const mean=(val,ok)=>{let r=0,gg=0,b=0,n=0;for(let i=0;i<S*S;i++)if(mask[i]===val){const d=i*4;if(ok&&!ok(img[d],img[d+1],img[d+2]))continue;r+=LIN[img[d]];gg+=LIN[img[d+1]];b+=LIN[img[d+2]];n++}return [r/n||.2,gg/n||.2,b/n||.2,n]};
  const lum=c=>.2126*c[0]+.7152*c[1]+.0722*c[2];const sm=mean(2,(r,g,b)=>isSkin(r,g,b)&&(kind==='head'||like([r,g,b]))),SL=lum(sm);
  
  for(let y=0;y<S;y++)for(let x=0;x<S;x++){const i=y*S+x,d=i*4;const c=[LIN[img[d]],LIN[img[d+1]],LIN[img[d+2]]];const L=lum(c)+1e-5;
    if(mask[i]===2){const lr=(L/SL)**(kind==='head'?1.05:1);const chroma=q=>((c[q]/L)/(sm[q]/SL))**.55;for(let q=0;q<3;q++)img[d+q]=255*srgb(Math.min(1,BAKED[q]*lr*chroma(q)))}
    else if(kind==='head'&&y>=mh){for(let q=0;q<3;q++)img[d+q]*=spec.dark?.55:.8}}
  for(const val of [3,4]){const c=mean(val);if(!(c[3]>100))continue;const Lm=lum(c);for(let i=0;i<S*S;i++)if(mask[i]===val){const d=i*4;const L=lum([LIN[img[d]],LIN[img[d+1]],LIN[img[d+2]]]);const k=Math.min(1,.78*Math.min(1.9,(L/Lm))**.75);const s=255*srgb(k);img[d]=img[d+1]=img[d+2]=s}}
  // A little more of a Nigerian face: broader nose, fuller lips (measured from the library's own African faces)
  if(kind==='head'&&spec.wide){const nose=g==='m'?[0,1.654,.12]:[0,1.58,.055];void nose}
  // The neck carried down inside the collar, so a low neckline shows a neck and not a gap
  if(kind==='head'){const E=new Map();const key=p=>p.map(x=>x.toFixed(4)).join();for(const T of tris)if(!T.op)for(const [a,b] of [[0,1],[1,2],[2,0]]){const s=[key(T.p[a]),key(T.p[b])].sort().join('|');E.set(s,E.has(s)?null:[T,a,b])}
    const ny=new THREE.Vector3().setFromMatrixPosition(REST[g][INDEX.get('neck_01')]).y;const s3=INDEX.get('spine_03');const add=[];
    for(const e of E.values()){if(!e)continue;const [T,a,b]=e;if(T.p[a][1]>ny+.06||T.p[b][1]>ny+.06||T.part!==1)continue;const dn=p=>[p[0]*1.05,p[1]-.07,p[2]+(p[2]>0?.006:-.004)];
      const mk=(...q)=>add.push({p:q.map(x=>x[0]),n:q.map(x=>x[1]),u:q.map(x=>x[2]),j:q.map(x=>x[3]),w:q.map(x=>x[4]),part:1,op:false});
      const A=[T.p[a],T.n[a],T.u[a],T.j[a],T.w[a]],B=[T.p[b],T.n[b],T.u[b],T.j[b],T.w[b]],lo=X=>[dn(X[0]),X[1],X[2],[s3,0,0,0],[1,0,0,0]];const C=lo(A),D=lo(B);mk(B,A,C);mk(B,C,D)}
    tris.push(...add);spec.neck=add.length}
  if(spec.gown){ // the dress carried down to the ankles as one skirt, following both legs
    const NA=40,L=9,y0=spec.gown;const rad=new Float32Array(NA);let cz=0,n=0;for(const T of tris)if(T.part===2)for(const q of T.p)if(q[1]>y0-.03&&q[1]<y0+.05&&Math.abs(q[0])<.3){cz+=q[2];n++}cz/=n;
    const bin=(x,z)=>((Math.round(Math.atan2(x,z-cz)/(Math.PI*2)*NA)%NA)+NA)%NA;for(const T of tris)if(T.part===2)for(const q of T.p)if(q[1]>y0-.05&&q[1]<y0+.06&&Math.abs(q[0])<.3){const i=bin(q[0],q[2]);rad[i]=Math.max(rad[i],Math.hypot(q[0],q[2]-cz))}
    for(let k=0;k<3;k++)for(let i=0;i<NA;i++){const a=rad[(i+1)%NA],b=rad[(i+NA-1)%NA];rad[i]=Math.max(rad[i],(a+b)/2)}
    const tris0=tris.slice();for(let i=tris.length-1;i>=0;i--){const T=tris[i];if(Math.max(...T.p.map(p=>p[1]))<y0-.02&&Math.min(...T.p.map(p=>p[1]))>.15&&!HANDS.has(farOf[T.j[0][0]]))tris.splice(i,1)}
    const ref=tris0.filter(T=>T.part===(spec.gownPart||2)&&Math.abs(T.p[0][1]-(spec.gownPart?.62:y0))<.08&&T.p[0][2]>cz+(spec.gownPart?0:.05)&&Math.abs(T.p[0][0])<(spec.gownPart?.2:.06))[0];const ru=ref.u[0];
    const P=(i,k)=>{const a=i/NA*Math.PI*2,t=k/L,y=y0+.01+(.075-y0)*t;const fold=1+.045*t*Math.sin(a*8)+.02*t*Math.sin(a*13+1);const r=(rad[((i%NA)+NA)%NA]*(1-t)+(.165+.05*t)*t*1.0+.004)*fold*(1+.1*Math.sin(t*Math.PI));return [Math.sin(a)*r*1.06,y,cz+Math.cos(a)*r]};
    const Nn=(i,k)=>{const a=P(i+1,k),b=P(i-1,k),c=P(i,Math.max(0,k-1)),d=P(i,Math.min(L,k+1));return new THREE.Vector3(a[0]-b[0],a[1]-b[1],a[2]-b[2]).cross(new THREE.Vector3(c[0]-d[0],c[1]-d[1],c[2]-d[2])).normalize().toArray()};
    const wt=(p)=>{const s=Math.min(1,Math.max(0,.5+p[0]/.2));const c=Math.min(1,Math.max(0,(.6-p[1])/.25));const hips=.45*Math.min(1,Math.max(0,(p[1]-.35)/.35));const e=[[INDEX.get('thigh_l'),(1-hips)*s*(1-c)],[INDEX.get('calf_l'),(1-hips)*s*c],[INDEX.get('thigh_r'),(1-hips)*(1-s)*(1-c)],[INDEX.get('calf_r'),(1-hips)*(1-s)*c],[0,hips]].sort((a,b)=>b[1]-a[1]).slice(0,4);const q=e.reduce((a,x)=>a+x[1],0);return [e.map(x=>x[0]),e.map(x=>x[1]/q)]};
    const tri=(...q)=>{const pp=q.map(([i,k])=>P(i,k)),ws=pp.map(wt);tris.push({p:pp,n:q.map(([i,k])=>Nn(i,k)),u:q.map(([i,k])=>[ru[0]+.03*Math.abs(((i/NA*4)%2)-1),ru[1]+.03*Math.abs(((k/L*2)%2)-1)]),j:ws.map(x=>x[0]),w:ws.map(x=>x[1]),part:spec.gownPart||2,op:false})};
    for(let i=0;i<NA;i++)for(let k=0;k<L;k++){tri([i,k+1],[i+1,k+1],[i+1,k]);tri([i,k+1],[i+1,k],[i,k])}}
  if(spec.gele)for(const T of gele(g,spec.gele))tris.push(T);
  if(spec.gele){for(let y=Math.round(S*.87);y<S*.93;y++)for(let x=Math.round(S*.93);x<S;x++){const q=(y*S+x)*4;const k=205+((x*7)%23);img[q]=img[q+1]=img[q+2]=k;img[q+3]=255}}
  return {tris,img,S,kind,extra,used,sm};
}
/** One person's top over another's trousers, shorts or skirt: each keeps its own half of the picture */
async function splice(spec){
  const A=await paintPiece(spec,'body'),B=await paintPiece({...spec.under,id:spec.id},'body');const S=A.S;const hand=T=>/hand|finger|thumb|index|middle|ring|pinky/.test(JOINTS[T.j[0][0]].name)||HAND_FAR.has(farOf[T.j[0][0]]);const hi=T=>Math.max(...T.p.map(p=>p[1])),lo=T=>Math.min(...T.p.map(p=>p[1]));
  const cut=spec.cut;const up=A.tris.filter(T=>hand(T)||T.part===2||(T.part===1&&lo(T)>cut-.02)||(T.part===0&&lo(T)>cut));const down=B.tris.filter(T=>!hand(T)&&T.part!==2&&hi(T)<cut+.12&&(T.part!==1||hi(T)<cut-.05));
  const img=new Uint8ClampedArray(S*S*4);const half=async im=>sharp(Buffer.from(im.buffer),{raw:{width:S,height:S,channels:4}}).resize(S,S/2,{fit:'fill'}).raw().toBuffer();img.set(await half(A.img),0);img.set(await half(B.img),S*S*2);
  for(const T of up)T.u=T.u.map(u=>[u[0],u[1]/2]);for(const T of down)T.u=T.u.map(u=>[u[0],.5+u[1]/2]);
  return {...A,tris:[...up,...down],img,used:[...A.used,...B.used]};
}
const HAND_FAR=new Set(['hand_l','hand_r'].map(n=>INDEX.get(n)));
export async function build(spec,kind){
  const painted=kind==='hat'?await paintHat(spec):spec.under?await splice(spec):await paintPiece(spec,kind);const {tris,img,S,extra,used,sm}=painted;const pos=[],nor=[],uv=[],ji=[],jw=[],part=[];
  const push=(T,k)=>{pos.push(...T.p[k]);nor.push(...T.n[k]);uv.push(...T.u[k]);ji.push(...T.j[k]);jw.push(...T.w[k]);part.push(T.part)};
  for(const T of tris)for(let k=0;k<3;k++)push(T,k);
  let geo=new THREE.BufferGeometry();const set=(n,a,s)=>geo.setAttribute(n,new THREE.BufferAttribute(new Float32Array(a),s));set('position',pos,3);set('normal',nor,3);set('uv',uv,2);set('skinIndex',ji,4);set('skinWeight',jw,4);set('part',part,1);geo=mergeVertices(geo,1e-4);
  const idx=new Uint32Array(geo.index.array),pa=geo.attributes.position.array;
  const attr=new Float32Array(geo.attributes.position.count*6);for(let i=0;i<geo.attributes.position.count;i++){for(let k=0;k<3;k++)attr[i*6+k]=geo.attributes.normal.array[i*3+k];attr[i*6+3]=geo.attributes.uv.array[i*2];attr[i*6+4]=geo.attributes.uv.array[i*2+1];attr[i*6+5]=geo.attributes.part.array[i]}
  const target=(kind==='hat'?Math.min(260,tris.length):kind==='head'?(extra.length?520:340):820)*3;const [far]=MeshoptSimplifier.simplifyWithAttributes(idx,pa,3,attr,6,[.3,.3,.3,1,1,.5],null,target,.2,['Permissive']);
  return {geo,idx,far,img,S,cut:used.some(n=>/opacity/i.test(n)),stat:{tris:idx.length/3,far:far.length/3,skin:sm.map(x=>+x.toFixed(3))}};
}
export async function write(b,id,out,q=80){
  const doc=new Document();doc.createBuffer();const buf=doc.getRoot().listBuffers()[0];doc.createExtension(EXTTextureWebP).setRequired(true);
  const webp=await sharp(Buffer.from(b.img.buffer),{raw:{width:b.S,height:b.S,channels:4}}).webp({quality:q,alphaQuality:70,effort:5}).toBuffer();
  const t=doc.createTexture(id).setImage(webp).setMimeType('image/webp');const mat=doc.createMaterial(id).setAlphaMode(b.cut?'MASK':'OPAQUE').setBaseColorTexture(t).setRoughnessFactor(.8).setMetallicFactor(0);
  const scene=doc.createScene();
  for(const [name,index,remap] of [['near',b.idx,null],['far',b.far,farOf]]){
    const map=new Map(),list=[];const ix=new Uint16Array(index.length);index.forEach((v,i)=>{if(!map.has(v)){map.set(v,list.length);list.push(v)}ix[i]=map.get(v)});
    const pick=(n,s,T=Float32Array,f=x=>x)=>{const a=b.geo.attributes[n].array,o=new T(list.length*s);list.forEach((v,i)=>{for(let k=0;k<s;k++)o[i*s+k]=f(a[v*s+k])});return o};
    const acc=(type,arr,norm=false)=>doc.createAccessor().setType(type).setArray(arr).setNormalized(norm).setBuffer(buf);
    const w=pick('skinWeight',4);if(remap)for(let i=0;i<w.length;i+=4){const s=w[i]+w[i+1]||1;w[i]/=s;w[i+1]/=s;w[i+2]=w[i+3]=0}const w8=new Uint8Array(w.length);for(let i=0;i<w.length;i+=4){let s=0;for(let k=1;k<4;k++){w8[i+k]=Math.round(w[i+k]*255);s+=w8[i+k]}w8[i]=255-s}
    const prim=doc.createPrimitive().setMaterial(mat).setIndices(acc('SCALAR',ix)).setAttribute('POSITION',acc('VEC3',pick('position',3))).setAttribute('NORMAL',acc('VEC3',pick('normal',3))).setAttribute('TEXCOORD_0',acc('VEC2',pick('uv',2)))
      .setAttribute('JOINTS_0',acc('VEC4',pick('skinIndex',4,Uint8Array,remap?x=>remap[x]:x=>x))).setAttribute('WEIGHTS_0',acc('VEC4',w8,true)).setAttribute('_PART',acc('SCALAR',pick('part',1)));
    scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim)))}
  await doc.transform(reorder({encoder:MeshoptEncoder}),quantize({quantizePosition:14,quantizeNormal:10,quantizeTexcoord:12,pattern:/^(POSITION|NORMAL|TEXCOORD_0)$/}),meshopt({encoder:MeshoptEncoder,level:'medium'}));
  const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder});await io.write(out,doc);return fs.statSync(out).size;
}
