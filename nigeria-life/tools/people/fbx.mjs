import * as THREE from 'three';import fs from 'fs';import {FBXLoader} from 'three/addons/loaders/FBXLoader.js';
globalThis.window??=globalThis;globalThis.document??={createElementNS:()=>({addEventListener(){},removeEventListener(){}})};
const man=new THREE.LoadingManager();man.addHandler(/.*/,{load(u){const t=new THREE.Texture();t.name=u.split(/[\\/]/).pop();t.userData.src=t.name;return t},setPath(){return this},setCrossOrigin(){return this}});
const SRC=(process.env.PEOPLE_SRC||'src')+'/';
export const load=(n)=>{const b=fs.readFileSync(SRC+n+'.fbx');const o=new FBXLoader(man).parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'');o.updateMatrixWorld(true);return o};
