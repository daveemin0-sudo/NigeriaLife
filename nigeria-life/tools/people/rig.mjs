// The game's own skeleton for these people: the library's biped, with the bones the game needs and the names the game already uses
import * as THREE from 'three';
import { load } from './fbx.mjs';
const fingers = [['0', 'thumb'], ['1', 'index'], ['2', 'middle'], ['3', 'ring'], ['4', 'pinky']];
export const JOINTS = []; // {name, src, parent}
const J = (name, src, parent) => JOINTS.push({ name, src, parent });
J('pelvis', 'Bip01_Pelvis', null); J('spine_01', 'Bip01_Spine', 'pelvis'); J('spine_02', 'Bip01_Spine1', 'spine_01'); J('spine_03', 'Bip01_Spine2', 'spine_02');
J('neck_01', 'Bip01_Neck', 'spine_03'); J('Head', 'Bip01_Head', 'neck_01');
for (const [s, S] of [['l', 'L'], ['r', 'R']]) {
  J(`thigh_${s}`, `Bip01_${S}_Thigh`, 'pelvis'); J(`calf_${s}`, `Bip01_${S}_Calf`, `thigh_${s}`); J(`foot_${s}`, `Bip01_${S}_Foot`, `calf_${s}`);
  J(`clavicle_${s}`, `Bip01_${S}_Clavicle`, 'spine_03'); J(`upperarm_${s}`, `Bip01_${S}_UpperArm`, `clavicle_${s}`); J(`lowerarm_${s}`, `Bip01_${S}_Forearm`, `upperarm_${s}`); J(`hand_${s}`, `Bip01_${S}_Hand`, `lowerarm_${s}`);
}
export const FAR = JOINTS.length; // far-off people move these only
for (const [s, S] of [['l', 'L'], ['r', 'R']]) {
  J(`ball_${s}`, `Bip01_${S}_Toe0`, `foot_${s}`);
  for (const [n, f] of fingers) { J(`${f}_01_${s}`, `Bip01_${S}_Finger${n}`, `hand_${s}`); J(`${f}_02_${s}`, `Bip01_${S}_Finger${n}1`, `${f}_01_${s}`); J(`${f}_03_${s}`, `Bip01_${S}_Finger${n}2`, `${f}_02_${s}`); }
}
J('jaw', 'Bip01_MJaw', 'Head'); J('lid_l', 'Bip01_LEyeBlinkTop', 'Head'); J('lid_r', 'Bip01_REyeBlinkTop', 'Head'); J('eye_l', 'Bip01_LEye', 'Head'); J('eye_r', 'Bip01_REye', 'Head');
export const INDEX = new Map(JOINTS.map((j, i) => [j.name, i]));
const BY_SRC = new Map(JOINTS.map((j, i) => [j.src, i]));
/** The kept joint a library bone's vertices follow: itself, or the nearest kept bone above it */
export const jointOf = (bone) => { for (let b = bone; b; b = b.parent) { if (BY_SRC.has(b.name)) return BY_SRC.get(b.name); if (b.name === 'Bip01') return 0; } return 0; };
export const farOf = JOINTS.map((j, i) => { while (i >= FAR) i = INDEX.get(JOINTS[i].parent); return i; });
/** World matrices of the joints at rest, in metres */
export const restOf = (o) => { o.updateMatrixWorld(true); const by = {}; o.traverse((b) => { if (b.isBone && !by[b.name]) by[b.name] = b; });
  return JOINTS.map((j) => { const b = by[j.src]; if (!b) throw new Error('no ' + j.src); const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(); b.matrixWorld.decompose(p, q, s); return new THREE.Matrix4().compose(p.multiplyScalar(0.01), q, new THREE.Vector3(1, 1, 1)); }); };
export const REST = { m: restOf(load('Male_Adult_12')), f: restOf(load('Female_Adult_11')) };
