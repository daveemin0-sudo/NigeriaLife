// portraits.mjs url : the game's own people and cars, photographed on black and on white for the adverts
import fs from 'fs';import {start,wait} from '/home/claude/probes/lib2.mjs';
const {b,page,log}=await start({url:process.argv[2],level:'high',w:900,h:900,hour:13});await wait(3000);
await page.evaluate(()=>{const g=window.game;const r=g.render.bind(g);window.__r=r;g.render=()=>{};g.update=()=>{};
 const find=(k)=>{let q;g.world.scene.traverse(o=>{if(o[k]&&!q)q=o});return q?.constructor};
 const S=g.scene?.constructor||g.world.scene.constructor;const sc=new (g.world.scene.isScene?g.world.scene.constructor:Object.getPrototypeOf(g.world.scene.constructor))();
 const D=find('isDirectionalLight'),H=find('isHemisphereLight');const key=new D(0xfff1dd,3.4);key.position.set(2.5,3.2,3.5);const rim=new D(0xcfe2ff,3);rim.position.set(-3,2.6,-2.4);const fill=new H(0xdfe8ff,0x8a7a68,1.5);sc.add(key,rim,fill);sc.environment=g.world.scene.environment;sc.environmentIntensity=.6;
 window.P={sc,cam:new (g.cameraManager.camera.constructor)(24,1,.05,60)};
 window.shot=(w,h)=>{const R=g.renderer,c=R.domElement;R.setRenderTarget(null);R.setPixelRatio(1);R.setSize(w,h,false);P.cam.aspect=w/h;P.cam.updateProjectionMatrix();const out=[];for(const bg of [0x000000,0xffffff]){R.setClearColor(bg,1);R.clear();const C=R.getClearColor(new (key.color.constructor)());P.sc.background=null;R.autoClear=true;R.render(P.sc,P.cam);out.push(c.toDataURL('image/png'))}return out};
});
const save=(n,o)=>o.forEach((d,i)=>fs.writeFileSync(`/home/claude/adv/people/${n}-${i?'w':'b'}.png`,Buffer.from(d.split(',')[1],'base64')));
const PEOPLE=JSON.parse(fs.readFileSync('/home/claude/adv/people.json'));
for(const p of PEOPLE){const o=await page.evaluate(async p=>{const h=await window.game.modules.SkinnedCharacterApi.loadPerson(p.look.gender,p.look);await h.settled?.();P.sc.add(h.root);h.root.rotation.y=p.yaw??0;h.applyPose({legs:p.legs??'stand',arms:p.arms??'rest'});for(let i=0;i<40;i++)h.update(1/30);h.poseAt?.(p.at??1.2);const y=(p.eye??1.58);P.cam.fov=p.fov??17;P.cam.position.set(0,y+.02,p.far??3.2);P.cam.lookAt(p.dx??0,y-(p.drop??.18),0);P.cam.updateMatrixWorld();await new Promise(r=>setTimeout(r,250));const s=shot(900,900);P.sc.remove(h.root);return s},p);save(p.name,o);console.log(p.name)}

if(process.argv[3]){const names=await page.evaluate(()=>window.game.world.vehicles.group.children.map((c,i)=>i+':'+c.name));console.log(names.join(' '));
for(const [n,i,yaw] of JSON.parse(process.argv[3])){const o=await page.evaluate(async(i,yaw)=>{const src=window.game.world.vehicles.group.children[i];const was=[src.parent,src.position.clone(),src.rotation.clone(),src.visible];P.sc.add(src);src.visible=true;src.position.set(0,0,0);src.rotation.set(0,yaw,0);P.cam.fov=20;P.cam.position.set(0,1.5,14);P.cam.lookAt(0,.8,0);P.cam.updateMatrixWorld();await new Promise(r=>setTimeout(r,100));const s=shot(1200,600);was[0].add(src);src.position.copy(was[1]);src.rotation.copy(was[2]);return s},i,yaw);save('car-'+n,o)}}
console.log(log.errors.slice(0,3));await b.close();
