import { underStreetSun } from '../../../world/street/real/StreetSun';
import * as THREE from 'three';
import { PRINTS, type CastMember } from './Cast';
import type { Piece } from './PeopleLibrary';
import { CONDITION_LOOK, type GarmentStyle } from '../../../player/ClothingStyle';
import { graphicPrint, logoPrint, noPrint } from '../GarmentPrints';

/**
 * How the lifelike people are drawn: their own picture, with the skin and the cloth that takes a colour
 * tinted for each person, and Ankara, stripes or check laid over the cloth. One shader for a person on a
 * skeleton of their own, and one for the crowd, posed on the graphics card from the picture of poses.
 */
const PX = 128;
let prints: THREE.DataArrayTexture | null = null;

/** Our own print designs: how much of the cloth's first, second and third colour is at each point */
export function printPictures(): THREE.DataArrayTexture {
  if (prints) return prints;
  const data = new Uint8Array(PX * PX * 4 * PRINTS.length);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = PX;
  const c = canvas.getContext('2d', { willReadFrequently: true })!;
  const A = '#f00', B = '#0f0', C = '#00f', INK = '#000';
  const disc = (x: number, y: number, r: number, fill: string) => {
    for (const ox of [-PX, 0, PX]) for (const oy of [-PX, 0, PX]) {
      c.beginPath();
      c.arc(x + ox, y + oy, r, 0, Math.PI * 2);
      c.fillStyle = fill;
      c.fill();
    }
  };
  const petal = (x: number, y: number, a: number, len: number, wide: number, fill: string) => {
    c.save();
    c.translate(x, y);
    c.rotate(a);
    c.beginPath();
    c.ellipse(len * 0.55, 0, len * 0.5, wide, 0, 0, Math.PI * 2);
    c.fillStyle = fill;
    c.fill();
    c.restore();
  };
  const draw: Record<(typeof PRINTS)[number], () => void> = {
    rings: () => {
      for (const [x, y] of [[32, 32], [96, 96]]) [[31, INK], [29, B], [23, INK], [21, A], [15, C], [9, INK], [7, B]].forEach(([r, f]) => disc(x, y, r as number, f as string));
      for (const [x, y] of [[96, 32], [32, 96]]) [[14, C], [9, A], [5, INK]].forEach(([r, f]) => disc(x, y, r as number, f as string));
    },
    diamonds: () => {
      const d = (x: number, y: number, r: number, f: string) => { c.beginPath(); c.moveTo(x, y - r * 1.4); c.lineTo(x + r, y); c.lineTo(x, y + r * 1.4); c.lineTo(x - r, y); c.closePath(); c.fillStyle = f; c.fill(); };
      for (const [x, y] of [[32, 32], [96, 32], [0, 80], [64, 80], [128, 80], [32, 128], [96, 128], [32, 0], [96, 0]]) { d(x, y, 27, INK); d(x, y, 24, B); d(x, y, 16, C); d(x, y, 9, A); disc(x, y, 3, INK); }
    },
    petals: () => {
      for (const [x, y] of [[36, 40], [100, 104]]) { for (let i = 0; i < 8; i++) petal(x, y, i * Math.PI / 4, 36, 9, INK); for (let i = 0; i < 8; i++) petal(x, y, i * Math.PI / 4, 33, 7, i % 2 ? B : C); disc(x, y, 9, INK); disc(x, y, 7, A); }
      for (const [x, y] of [[100, 40], [36, 104]]) { for (let i = 0; i < 5; i++) petal(x, y, i * Math.PI * 0.4 + 0.3, 18, 5, B); disc(x, y, 4, C); }
    },
    zigzag: () => {
      const z = (y: number, w: number, f: string) => { c.beginPath(); for (let x = -16; x <= PX + 16; x += 16) c.lineTo(x, y + ((x / 16) % 2 ? 9 : -9)); c.lineWidth = w; c.strokeStyle = f; c.stroke(); };
      for (const y of [16, 80, 144, -48]) { z(y, 20, INK); z(y, 16, B); z(y + 32, 12, C); z(y + 32, 4, INK); }
    },
    fans: () => {
      for (const [x, y] of [[32, 64], [96, 128], [96, 0], [32, 192], [160, 64], [-32, 128], [-32, 0]]) { [[42, INK], [39, C], [31, INK], [29, B], [20, A], [11, INK], [8, C]].forEach(([r, f]) => { c.beginPath(); c.moveTo(x, y); c.arc(x, y, r as number, Math.PI * 1.08, Math.PI * 1.92); c.closePath(); c.fillStyle = f as string; c.fill(); }); }
    },
    asooke: () => {
      for (const [x, w, f] of [[8, 5, B], [16, 3, C], [22, 9, B], [34, 3, C], [60, 2, INK], [66, 2, INK], [90, 12, C], [94, 4, B], [112, 3, B]] as Array<[number, number, string]>) { c.fillStyle = f; c.fillRect(x, 0, w, PX); }
      c.globalAlpha = 0.16;
      c.fillStyle = INK;
      for (let y = 0; y < PX; y += 4) c.fillRect(0, y, PX, 1.5);
      c.globalAlpha = 1;
    },
    check: () => {
      c.globalAlpha = 0.55;
      c.fillStyle = B;
      for (const x of [0, 64]) { c.fillRect(x, 0, 26, PX); c.fillRect(0, x, PX, 26); }
      c.globalAlpha = 0.8;
      c.fillStyle = C;
      for (const x of [44, 108]) { c.fillRect(x, 0, 4, PX); c.fillRect(0, x, PX, 4); }
      c.globalAlpha = 1;
    },
    camo: () => {
      let s = 7;
      const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 34; i++) disc(r() * PX, r() * PX, 7 + r() * 12, [B, C, INK, A][i % 4]);
    },
    stripes: () => {
      c.fillStyle = B;
      for (let x = 0; x < PX; x += 32) c.fillRect(x, 0, 11, PX);
    },
  };
  PRINTS.forEach((name, layer) => {
    c.globalAlpha = 1;
    c.fillStyle = A;
    c.fillRect(0, 0, PX, PX);
    draw[name]();
    data.set(c.getImageData(0, 0, PX, PX).data, layer * PX * PX * 4);
  });
  prints = new THREE.DataArrayTexture(data, PX, PX, PRINTS.length);
  prints.format = THREE.RGBAFormat;
  prints.wrapS = prints.wrapT = THREE.RepeatWrapping;
  prints.minFilter = THREE.LinearMipmapLinearFilter;
  prints.magFilter = THREE.LinearFilter;
  prints.generateMipmaps = true;
  prints.needsUpdate = true;
  return prints;
}

const VARYINGS = `
varying vec3 vTint;
varying vec3 vSecond;
varying vec3 vThird;
varying vec3 vCloth;
flat varying float vPrint;
flat varying float vUnderHat;
varying float vFront;`;

const PICK = `
vTint = part < 0.5 ? vec3(1.0) : part < 1.5 ? P_SKIN : part < 2.5 ? P_TOP : P_BOTTOM;
vPrint = part > 1.5 && part < 2.5 ? P_PRINT : 0.0;
vUnderHat = part < 0.5 && P_PRINT < -0.5 && position.y > -P_PRINT ? 1.0 : 0.0;
vSecond = P_SECOND;
vThird = P_THIRD;
vCloth = vec3(abs(normal.x) > abs(normal.z) * 1.6 ? position.z + 0.31 : position.x, position.y, 0.0) * 5.2;
vCloth.z = part;
vFront = normal.z;`;

const FRAGMENT = (shader: { fragmentShader: string; uniforms: Record<string, THREE.IUniform> }) => {
  shader.uniforms.uPrints = { value: printPictures() };
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\nuniform mediump sampler2DArray uPrints;${VARYINGS}
#ifdef OWN_CLOTHES
uniform sampler2D uChest; uniform vec4 uChestAt; uniform vec3 uWorn; uniform vec4 uWeave;
#endif`)
    .replace('#include <map_fragment>', `#include <map_fragment>
vec3 worn = vTint;
if (vPrint > 0.5) {
  vec2 at = vCloth.xy;
#ifdef OWN_CLOTHES
  at = mat2(uWeave.x, uWeave.y, -uWeave.y, uWeave.x) * at * uWeave.z;
#endif
  vec3 w = texture(uPrints, vec3(at, vPrint - 1.0)).rgb;
  worn = vTint * w.r + vSecond * w.g + vThird * w.b + 0.012;
}
#ifdef OWN_CLOTHES
// A print of their own on the chest, and clothes that have seen wear and dust
if (uChestAt.z > 0.0 && vCloth.z > 1.5 && vCloth.z < 2.5) {
  vec2 c = (vec2(vCloth.x / 5.2, vCloth.y / 5.2) - uChestAt.xy) / uChestAt.z;
  if (vFront > 0.25 && abs(c.x) < 1.0 && abs(c.y) < 1.0) { vec4 ink = texture2D(uChest, c * 0.5 + 0.5); worn = mix(worn, ink.rgb, ink.a); }
}
if (vCloth.z > 1.5) {
  float spot = 0.5 + 0.5 * sin(vCloth.x * 5.1 + sin(vCloth.y * 3.3) * 2.0) * sin(vCloth.y * 4.3 + sin(vCloth.x * 2.9) * 1.7);
  worn = mix(worn, vec3(dot(worn, vec3(0.3, 0.55, 0.15))) * 1.15 + 0.03, uWorn.x * 0.55 * spot);
  worn = mix(worn, vec3(0.23, 0.16, 0.1), uWorn.y * 0.62 * smoothstep(0.35, 0.9, spot + (0.9 - vCloth.y / 5.2) * 0.25));
}
#endif
diffuseColor.rgb *= worn;
// (hair standing where a hat is worn: cut away with the rest of the picture's clear parts)
if (vUnderHat > 0.5) diffuseColor.a = 0.0;`);
};

/** Everyone on a skeleton of their own shares the shader; each person's colours are their own */
export function personMaterial(piece: Piece, who: CastMember, print = who.print): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ map: piece.map, roughness: 0.82, metalness: 0, side: THREE.DoubleSide, alphaTest: piece.cut ? 0.42 : 0 });
  const own: Record<string, THREE.IUniform> = { P_SKIN: { value: who.skin }, P_TOP: { value: who.top }, P_BOTTOM: { value: who.bottom }, P_SECOND: { value: who.second }, P_THIRD: { value: who.third }, P_PRINT: { value: print } };
  // (their clothes as they were made to look: a print on the chest, the size of a stripe, wear and dust)
  const made = { uChest: { value: noPrint() }, uChestAt: { value: new THREE.Vector4() }, uWorn: { value: new THREE.Vector3() }, uWeave: { value: new THREE.Vector4(1, 0, 1, 0) } };
  m.defines = { ...m.defines, OWN_CLOTHES: '' };
  Object.assign(own, made);
  m.userData.own = own;
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, own);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute float part;
uniform vec3 P_SKIN; uniform vec3 P_TOP; uniform vec3 P_BOTTOM; uniform vec3 P_SECOND; uniform vec3 P_THIRD; uniform float P_PRINT;${VARYINGS}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>${PICK}`);
    FRAGMENT(shader);
  };
  m.customProgramCacheKey = () => 'lifelike-person';
  underStreetSun(m);
  return m;
}

/** Changes whose colours a person's material holds */
export function recolour(m: THREE.MeshStandardMaterial, who: CastMember, print = who.print): void {
  const own = m.userData.own as Record<string, THREE.IUniform>;
  own.P_SKIN.value = who.skin;
  own.P_TOP.value = who.top;
  own.P_BOTTOM.value = who.bottom;
  own.P_SECOND.value = who.second;
  own.P_THIRD.value = who.third;
  own.P_PRINT.value = print;
}

/** The player's own customising of what they wear, on their body's material */
export function styleClothes(m: THREE.MeshStandardMaterial, top: GarmentStyle | undefined, bottom: GarmentStyle | undefined, chestY: number): void {
  const own = m.userData.own as Record<string, THREE.IUniform>;
  const p = top?.pattern;
  const print = p && (p.kind === 'graphic' || p.kind === 'logo');
  own.uChest.value = print ? (p.kind === 'graphic' ? graphicPrint(p.design ?? 'eko_sun', p.colour2 ?? '#111827', p.colour3 ?? '#f59e0b') : logoPrint(p.text ?? '', p.shape ?? 'circle', p.colour2 ?? '#111827', p.colour3 ?? '#f59e0b')) : noPrint();
  (own.uChestAt.value as THREE.Vector4).set((p?.x ?? 0) * 0.06, chestY + (p?.y ?? 0) * 0.06, print ? 0.095 * (p.scale ?? 1) : 0, 0);
  const a = ((p?.angle ?? 90) - 90) * (Math.PI / 180);
  (own.uWeave.value as THREE.Vector4).set(Math.cos(a), Math.sin(a), 1 / (p?.scale ?? 1), 0);
  const look = CONDITION_LOOK[top?.condition ?? bottom?.condition ?? 'clean'];
  (own.uWorn.value as THREE.Vector3).set(look.wear, look.dirt, look.damage);
}

/** The crowd in one piece of clothing (or with one face): posed and coloured each by their own numbers */
export function crowdMaterial(piece: Piece, poses: THREE.DataTexture): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ map: piece.map, roughness: 0.85, metalness: 0, side: THREE.DoubleSide, alphaTest: piece.cut ? 0.42 : 0 });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uPoses = { value: poses };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute float part;
attribute vec4 skinIndex;
attribute vec4 skinWeight;
attribute vec3 P_SKIN; attribute vec3 P_TOP; attribute vec3 P_BOTTOM; attribute vec3 P_SECOND; attribute vec3 P_THIRD;
attribute vec4 pose;
uniform highp sampler2D uPoses;${VARYINGS}
#define P_PRINT pose.w
mat4 jointAt(float joint, float row) {
  int x = int(joint) * 3; int y = int(row);
  vec4 a = texelFetch(uPoses, ivec2(x, y), 0), b = texelFetch(uPoses, ivec2(x + 1, y), 0), c = texelFetch(uPoses, ivec2(x + 2, y), 0);
  return mat4(a.x, b.x, c.x, 0.0, a.y, b.y, c.y, 0.0, a.z, b.z, c.z, 0.0, a.w, b.w, c.w, 1.0);
}
mat4 jointOf(float joint) { return jointAt(joint, pose.x) * (1.0 - pose.z) + jointAt(joint, pose.y) * pose.z; }`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
mat4 posed = jointOf(skinIndex.x) * skinWeight.x;
if (skinWeight.y > 0.0) posed += jointOf(skinIndex.y) * skinWeight.y;
if (skinWeight.z > 0.0) posed += jointOf(skinIndex.z) * skinWeight.z;
if (skinWeight.w > 0.0) posed += jointOf(skinIndex.w) * skinWeight.w;
objectNormal = mat3(posed) * objectNormal;`)
      .replace('#include <begin_vertex>', `vec3 transformed = (posed * vec4(position, 1.0)).xyz;${PICK}`);
    FRAGMENT(shader);
  };
  m.customProgramCacheKey = () => 'lifelike-crowd';
  underStreetSun(m);
  return m;
}
