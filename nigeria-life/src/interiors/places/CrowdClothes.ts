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
/** Finds what of a figure is its cloth (the colour most of it is, that is neither skin nor hair), so that it can be another */
export function cutCloth(geo: THREE.BufferGeometry, skin: string | undefined): void {
  const colour = geo.getAttribute('color') as THREE.BufferAttribute, s = new THREE.Color(skin ?? '#6b4226'), sl = lum(s.r, s.g, s.b), n = colour.count;
  const at = (i: number) => { const r = colour.getX(i), g = colour.getY(i), b = colour.getZ(i), l = Math.max(1e-4, lum(r, g, b)); return [r / l, g / l, b / l, l] as const; };
  const bins = new Map<string, [count: number, r: number, g: number, b: number, l: number]>();
  for (let i = 0; i < n; i++) {
    const [r, g, b, l] = at(i);
    if (l < 0.012 || Math.abs(r - s.r / sl) + Math.abs(g - s.g / sl) + Math.abs(b - s.b / sl) < 0.5) continue;
    const key = [r, g, b].map((v) => Math.round(v * 1.6)).join(), bin = bins.get(key) ?? [0, 0, 0, 0, 0];
    bins.set(key, [bin[0] + 1, bin[1] + r, bin[2] + g, bin[3] + b, bin[4] + l]);
  }
  const most = [...bins.values()].sort((x, y) => y[0] - x[0])[0] ?? [1, 1, 1, 1, 1], [cr, cg, cb, whole] = [most[1], most[2], most[3], most[4]].map((v) => v / most[0]);
  const mask = new Float32Array(n), own = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const [r, g, b, l] = at(i), part = l / whole, is = Math.abs(r - cr) + Math.abs(g - cg) + Math.abs(b - cb) < 0.9 && part > 0.16 && part < 3;
    mask[i] = is ? 1 : 0;
    own.set(is ? [Math.min(1.5, part), 0, 0] : [colour.getX(i), colour.getY(i), colour.getZ(i)], i * 3);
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
      float size = kind < 1.5 ? 8.0 + 5.0 * fract(vWear.r * 37.0 + vWearToo.g * 11.0) : kind < 2.5 ? 24.0 : 15.0;
      vec2 at = vWeave * size;
      float near = clamp(0.5 / max(0.001, fwidth(at.y)), 0.0, 1.0);
      vec2 cell = fract(at + vec2(step(1.0, mod(at.y, 2.0)) * 0.5, 0.0)) - 0.5;
      float d = length(cell), m;
      if (kind < 1.5) {
        // Flowers, rings or leaves, with small seeds between them, as on wax prints
        float which = fract(vWear.g * 53.0 + vWearToo.r * 17.0), turn = atan(cell.y, cell.x), seeds = smoothstep(0.10, 0.06, length(abs(cell) - 0.44));
        float petal = d * (1.0 + 0.34 * cos(turn * (which < 0.5 ? 6.0 : 5.0)));
        m = which < 0.36 ? smoothstep(0.38, 0.33, petal) - smoothstep(0.17, 0.13, d) : which < 0.7 ? smoothstep(0.40, 0.36, d) - smoothstep(0.30, 0.26, d) + smoothstep(0.20, 0.15, petal) : smoothstep(0.09, 0.05, abs(cell.x - 0.16 * sin(at.y * 3.14159))) + smoothstep(0.17, 0.13, d);
        m = 0.82 * min(1.0, m + seeds * 0.8);
      }
      else if (kind < 2.5) m = 0.45 * smoothstep(0.34, 0.24, d);
      else m = 0.7 * step(0.68, fract(at.x));
      dye = mix(dye, vWearToo.rgb, m * mix(0.45, 1.0, near));
    }
    diffuseColor.rgb = vColor.r * dye;
  } else diffuseColor.rgb *= vWearToo.a;`);
};
CONGREGATION.customProgramCacheKey = () => 'congregation';
