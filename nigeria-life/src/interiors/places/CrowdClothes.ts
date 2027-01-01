import * as THREE from 'three';

/**
 * A congregation is a few figures drawn many times. What each wears is their own all the same: its colour, its print (wax print,
 * lace, the stripes of aso oke), and a skin a little lighter or darker than the next one's. It adds nothing to what is drawn.
 */
export interface Wear { main: number; second: number; /** 0 plain, 1 wax print, 2 lace, 3 stripes */ print: 0 | 1 | 2 | 3; skin: number }
export type Crowds = 'church' | 'arena' | 'mosque';

const CLOTHS = {
  church: [0xe9e4d8, 0x1f2b4d, 0x6d1a2a, 0x1d5a45, 0xe6ddc8, 0x4a2a6a, 0xb98a2e, 0x2c6f77, 0xefece6, 0x8a3a2a, 0x7f9fc0, 0x24252b, 0xc97f8a, 0x5a3b26, 0xd8cdb2, 0x31553a],
  arena: [0x22242c, 0xefece6, 0x1f2f5e, 0x8b1f2f, 0xc08a2c, 0x2a6a5a, 0x9c5f8a, 0xd9d2c2, 0x3b6ea0, 0x5d2c6e, 0xb5532a, 0x6a7078, 0xe3c9a2, 0x1c4a3a, 0xa3303f, 0x7c8fb5],
  mosque: [0xf0ede4, 0xf0ede4, 0xdfe6ec, 0xe7dcc4, 0x9fb4c8, 0xf0ede4, 0xb9c2b4, 0xd6cdbd, 0x6f86a0, 0xe9e2d2, 0xa89a86, 0xf0ede4, 0x54606e, 0xc9b38e, 0xe3e8e4, 0x7b6a58],
} as const;
const SECOND = [0xf0c44a, 0xefe6d0, 0x17181b, 0xd4562a, 0x2f8a6a, 0xe9a0b0, 0x2b4fa0, 0x8a1a22];

const spin = (n: number) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
/** What the person in this seat has on */
export function wearOf(kind: Crowds, seat: number, female: boolean): Wear {
  const all = CLOTHS[kind], a = spin(seat + 1), b = spin(seat * 3 + 7), c = spin(seat * 5 + 13);
  const main = all[(seat * 7 + Math.floor(a * all.length)) % all.length];
  const print = kind === 'mosque' ? (b > 0.9 ? 3 : b > 0.78 ? 2 : 0) : female ? (b > 0.52 ? 1 : b > 0.3 ? 2 : 0) : b > 0.82 ? 1 : b > 0.7 ? 3 : 0;
  return { main, second: print === 2 ? 0xffffff : SECOND[Math.floor(c * SECOND.length)], print, skin: 0.72 + 0.62 * spin(seat * 11 + 3) };
}

const lum = (r: number, g: number, b: number) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
/** Finds what of a figure is the cloth it was made with, so that it can be another */
export function cutCloth(geo: THREE.BufferGeometry, made: number): void {
  const colour = geo.getAttribute('color') as THREE.BufferAttribute, c = new THREE.Color(made), whole = Math.max(0.004, lum(c.r, c.g, c.b));
  const mask = new Float32Array(colour.count), own = new Float32Array(colour.count * 3);
  for (let i = 0; i < colour.count; i++) {
    const [r, g, b] = [colour.getX(i), colour.getY(i), colour.getZ(i)], l = Math.max(1e-4, lum(r, g, b)), part = l / whole;
    const off = Math.abs(r / l - c.r / whole) + Math.abs(g / l - c.g / whole) + Math.abs(b / l - c.b / whole);
    const is = off < 0.55 && part > 0.3 && part < 2.2;
    mask[i] = is ? 1 : 0;
    own.set(is ? [part, part, part] : [r, g, b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(own, 3));
  geo.setAttribute('cloth', new THREE.BufferAttribute(mask, 1));
}

/** Room for what each of `n` people wears */
export function wardrobe(geo: THREE.BufferGeometry, n: number): { set(k: number, w: Wear): void } {
  const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), b = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), c = new THREE.Color();
  geo.setAttribute('wear', a);
  geo.setAttribute('wearToo', b);
  return {
    set(k, w) {
      c.set(w.main); a.setXYZW(k, c.r, c.g, c.b, w.print);
      c.set(w.second); b.setXYZW(k, c.r, c.g, c.b, w.skin);
      a.needsUpdate = b.needsUpdate = true;
    },
  };
}

export const CONGREGATION = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 });
CONGREGATION.onBeforeCompile = (shader) => {
  shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float cloth; attribute vec4 wear; attribute vec4 wearToo; varying float vCloth; varying vec4 vWear; varying vec4 vWearToo; varying vec2 vWeave;')
    .replace('#include <color_vertex>', '#include <color_vertex>\nvCloth = cloth; vWear = wear; vWearToo = wearToo; vWeave = vec2(position.x + position.z * 0.8, position.y + position.z * 0.3);');
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vCloth; varying vec4 vWear; varying vec4 vWearToo; varying vec2 vWeave;')
    .replace('#include <color_fragment>', `#include <color_fragment>
  if (vCloth > 0.5) {
    vec3 dye = vWear.rgb;
    float kind = floor(vWear.a + 0.5);
    if (kind > 0.5) {
      float size = kind < 1.5 ? 7.0 : kind < 2.5 ? 21.0 : 13.0;
      vec2 at = vWeave * size;
      float near = clamp(0.5 / max(0.001, fwidth(at.y)), 0.0, 1.0);
      vec2 cell = fract(at + vec2(step(1.0, mod(at.y, 2.0)) * 0.5, 0.0)) - 0.5;
      float d = length(cell), m;
      if (kind < 1.5) m = smoothstep(0.44, 0.40, d) - smoothstep(0.31, 0.27, d) + smoothstep(0.15, 0.11, d);
      else if (kind < 2.5) m = 0.45 * smoothstep(0.34, 0.24, d);
      else m = 0.7 * step(0.68, fract(at.x));
      dye = mix(dye, vWearToo.rgb, m * mix(0.45, 1.0, near));
    }
    diffuseColor.rgb = vColor.r * dye;
  } else diffuseColor.rgb *= vWearToo.a;`);
};
CONGREGATION.customProgramCacheKey = () => 'congregation';
