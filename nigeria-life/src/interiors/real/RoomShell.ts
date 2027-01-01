import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RENDER_LAYERS } from '../InteriorTypes';
import { SURFACE_METRES, loadDecorSurface } from '../../housing/real/RoomMaterials';
import { assetUrl } from '../../assets/assetUrl';

/**
 * What makes four walls and a floor a room, from inside it: plaster and paint with the lamps' light falling down them,
 * a ceiling of tiles with lit panels (or painted boards with tube lights), the front wall with its windows on the street
 * (left out from above, where it would stand in the way), and a floor that is darker at its edges and round the legs
 * of what stands on it. The light is worked out once and kept in small pictures: nothing is added to each frame's work.
 */
export interface RoomSize { width: number; length: number; height: number }
export type CeilingKind = 'tiles' | 'boards' | 'dark' | 'timber' | 'plaster';

/** Metres between lamps, and how far the first stands from a wall */
const APART = 3.6;
const WALL = 0.2;

function places(span: number): number[] {
  const n = Math.max(1, Math.round(span / APART));
  return Array.from({ length: n }, (_, i) => -span / 2 + (span * (i + 0.5)) / n);
}
/** Where the lamps of a room are, over its floor */
export function lampsOf({ width, length }: RoomSize): Array<[number, number]> {
  return places(width).flatMap((x) => places(length).map((z): [number, number] => [x, z]));
}

/** A small picture of light: `at(u, v)` from 0 (dark) to 1, v up */
function light(w: number, h: number, at: (u: number, v: number) => number): THREE.DataTexture {
  const d = new Uint8Array(w * h * 4);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const k = Math.round(255 * THREE.MathUtils.clamp(at((i + 0.5) / w, (j + 0.5) / h), 0, 1));
    d.set([k, k, k, 255], (j * w + i) * 4);
  }
  const t = new THREE.DataTexture(d, w, h);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}
/** How much a corner shuts out, `d` metres from it */
const corner = (d: number, reach = 0.9) => 1 - 0.42 * Math.exp(-Math.max(0, d) / (reach * 0.45));

function wallLight(span: number, height: number, lamps: number[]): THREE.DataTexture {
  return light(Math.min(96, Math.round(span * 5)), 24, (u, v) => {
    const [x, y] = [(u - 0.5) * span, v * height];
    let fall = 0;
    for (const l of lamps) fall += Math.exp(-(((x - l) / 1.25) ** 2)) * Math.exp(-(((height - 0.7 - y) / (height * 0.55)) ** 2));
    return (0.62 + 0.36 * Math.min(1, fall)) * corner(y, 0.8) * corner(height - y, 0.5) * corner(span / 2 - Math.abs(x), 0.8);
  });
}

/** The floor's light: pools under the lamps, dark at the walls, and dark where things stand (`solid`) and just round them */
export function floorLight({ width, length }: RoomSize, solid?: (x: number, z: number) => boolean): THREE.DataTexture {
  const [n, m] = [Math.min(128, Math.round(width * 6)), Math.min(128, Math.round(length * 6))];
  const shut = new Float32Array(n * m);
  if (solid) {
    const has = new Uint8Array(n * m);
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) has[j * n + i] = solid(((i + 0.5) / n - 0.5) * width, (0.5 - (j + 0.5) / m) * length) ? 1 : 0;
    const R = 2;
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
      let sum = 0, all = 0;
      for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) {
        const w = 1 / (1 + a * a + b * b);
        all += w;
        if (i + a >= 0 && i + a < n && j + b >= 0 && j + b < m) sum += has[(j + b) * n + i + a] * w;
      }
      shut[j * n + i] = sum / all;
    }
  }
  const lamps = lampsOf({ width, length, height: 3 });
  return light(n, m, (u, v) => {
    const [x, z] = [(u - 0.5) * width, (0.5 - v) * length];
    let fall = 0;
    for (const [lx, lz] of lamps) fall += Math.exp(-(((x - lx) ** 2 + (z - lz) ** 2) / 2.6));
    const dark = shut[Math.min(m - 1, Math.floor(v * m)) * n + Math.min(n - 1, Math.floor(u * n))];
    return (0.66 + 0.34 * Math.min(1, fall)) * corner(width / 2 - WALL - Math.abs(x)) * corner(length / 2 - WALL - Math.abs(z)) * (1 - 0.55 * dark);
  });
}

function canvas(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
let seed = 9;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

/** Two by two office ceiling tiles, pinholed, a little uneven, in their white rails: 1.2 m of it */
let tiles: THREE.CanvasTexture | null = null;
const tilePicture = () => (tiles ??= canvas(256, 256, (g) => {
  for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
    const k = 226 + Math.round(rand() * 10);
    g.fillStyle = `rgb(${k},${k - 1},${k - 7})`;
    g.fillRect(i * 128, j * 128, 128, 128);
    for (let n = 0; n < 420; n++) {
      const s = rand() * 1.5 + 0.5;
      g.fillStyle = `rgba(90,86,76,${0.12 + rand() * 0.3})`;
      g.fillRect(i * 128 + 8 + rand() * 112, j * 128 + 8 + rand() * 112, s * (1 + rand()), s);
    }
    g.strokeStyle = '#f7f7f4';
    g.lineWidth = 9;
    g.strokeRect(i * 128, j * 128, 128, 128);
    g.strokeStyle = 'rgba(70,68,62,0.45)';
    g.lineWidth = 1.5;
    g.strokeRect(i * 128 + 5, j * 128 + 5, 118, 118);
  }
}));
/** White PVC ceiling boards, a groove every ten centimetres: 1.2 m of it */
let boards: THREE.CanvasTexture | null = null;
const boardPicture = () => (boards ??= canvas(256, 64, (g) => {
  for (let i = 0; i < 12; i++) {
    const x = (i * 256) / 12, k = 224 + Math.round(rand() * 10);
    g.fillStyle = `rgb(${k},${k - 2},${k - 10})`;
    g.fillRect(x, 0, 22, 64);
    g.fillStyle = 'rgba(80,72,56,0.5)';
    g.fillRect(x, 0, 1.6, 64);
    g.fillStyle = 'rgba(255,255,255,0.7)';
    g.fillRect(x + 2, 0, 2, 64);
  }
}));
/** A lit panel: its cover, in three strips between bright louvres */
let panel: THREE.CanvasTexture | null = null;
const panelPicture = () => (panel ??= canvas(64, 128, (g) => {
  g.fillStyle = '#d9d9d2';
  g.fillRect(0, 0, 64, 128);
  for (let i = 0; i < 3; i++) {
    const shine = g.createLinearGradient(4 + i * 19, 0, 22 + i * 19, 0);
    shine.addColorStop(0, '#e9e8df');
    shine.addColorStop(0.5, '#ffffff');
    shine.addColorStop(1, '#e9e8df');
    g.fillStyle = shine;
    g.fillRect(4 + i * 19, 4, 18, 120);
  }
}));

let street: THREE.Texture | null = null;
/** What is seen out of the front windows: a picture of the road outside, taken in the game */
const streetPicture = () => {
  if (!street) {
    street = new THREE.TextureLoader().load(assetUrl('textures/street/outside.webp'));
    street.colorSpace = THREE.SRGBColorSpace;
  }
  return street;
};
const outside = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });
/** (its colour is shared with whatever else has daylight behind it) */
export const outsideLight = outside.color;
/** The light out there: 1 at noon, next to nothing at night. Called as the player goes in, and now and then after */
let dayNow = 1;
export const dayOutside = () => dayNow;
export function setOutsideLight(day: number): void {
  dayNow = day;
  outside.color.setRGB(0.05 + 1.05 * day, 0.06 + 1.04 * day, 0.1 + 1.0 * day);
}

/** Glass with the street behind it, for a side wall's windows */
export function streetWindow(panes: THREE.BufferGeometry): THREE.Mesh {
  const uv = panes.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.3 + (uv.getX(i) * 0.1 + Math.floor(i / 4) * 0.21) % 0.7, 0.12 + uv.getY(i) * 0.34);
  outside.map ??= streetPicture();
  return new THREE.Mesh(panes, outside);
}

const plane = (w: number, h: number, x: number, y: number, z: number, rx = 0, ry = 0, rep?: [number, number]) => {
  const g = new THREE.PlaneGeometry(w, h);
  if (rep) { const uv = g.getAttribute('uv'); for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * rep[0], uv.getY(i) * rep[1]); }
  return g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, 0)), new THREE.Vector3(1, 1, 1)));
};
const box = (w: number, h: number, d: number, x: number, y: number, z: number) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

/** The paint of a wall, kept to what paint looks like: no colour at full strength */
function paint(hex: number): THREE.Color {
  const hsl = { h: 0, s: 0, l: 0 };
  const c = new THREE.Color(hex);
  c.getHSL(hsl);
  return c.setHSL(hsl.h, Math.min(hsl.s, 0.42) * 0.85, THREE.MathUtils.clamp(hsl.l, 0.1, 0.86));
}

const plastered = new WeakMap<THREE.Material, boolean>();
/** Plaster on a painted wall, when its photograph has come */
function plaster(mat: THREE.MeshStandardMaterial, w: number, h: number): void {
  if (plastered.has(mat)) return;
  plastered.set(mat, true);
  void loadDecorSurface('plaster').then((maps) => {
    if (!maps) return;
    const own = (t: THREE.Texture) => { const c = t.clone(); c.repeat.set(w / SURFACE_METRES.plaster, h / SURFACE_METRES.plaster); c.needsUpdate = true; return c; };
    // (only its unevenness: the photograph's own grey would turn every paint to concrete)
    mat.normalMap = own(maps.normalMap);
    mat.normalScale.set(0.55, 0.55);
    mat.needsUpdate = true;
  });
}

export interface ShellLook { ceiling?: CeilingKind; /** Has its front on a street, with windows in it (not a room up in a hotel) */ front?: boolean; /** False where the room has its own tiles or gloss paint round the walls (Dado.ts) */ band?: boolean }

/** Finishes a shell made by InteriorPrefabs.createRoom */
export function finishShell(room: THREE.Group, size: RoomSize, wallColor: number, { ceiling = 'tiles', front = true }: ShellLook = {}): void {
  const { width, length, height } = size;
  const colour = paint(wallColor);
  for (const [name, span, lamps] of [['shell_wall_back', width, places(width)], ['shell_wall_left', length, places(length)], ['shell_wall_right', length, places(length)]] as const) {
    const wall = room.getObjectByName(name) as THREE.Mesh | undefined;
    if (!wall) continue;
    const mat = new THREE.MeshStandardMaterial({ color: colour, roughness: 0.88, aoMap: wallLight(span, height, [...lamps]) });
    plaster(mat, span, height);
    wall.material = mat;
  }

  // Everything seen only with the eye in the room hangs from the ceiling (InteriorManager shows and hides it by its name)
  const at = (o: THREE.Object3D) => { o.traverse((c) => c.layers.set(RENDER_LAYERS.INTERIOR)); return o; };
  const dark = ceiling === 'dark';
  const bare = dark || ceiling === 'plaster';
  const over = ceiling === 'tiles' ? tilePicture().clone() : boardPicture().clone();
  over.repeat.set(width / 1.2, length / 1.2);
  const top = new THREE.Mesh(plane(width, length, 0, 0, 0, Math.PI / 2), new THREE.MeshStandardMaterial({
    map: bare ? null : over, color: dark ? 0x17161a : ceiling === 'timber' ? new THREE.Color(0.42, 0.24, 0.13) : ceiling === 'plaster' ? new THREE.Color(1.7, 1.64, 1.52) : new THREE.Color(1.75, 1.72, 1.66), roughness: 0.95,
    aoMap: light(48, 48, (u, v) => 0.94 * corner(width / 2 - Math.abs(u - 0.5) * width, 0.9) * corner(length / 2 - Math.abs(v - 0.5) * length, 0.9)),
  }));
  top.name = 'inside view ceiling';
  top.visible = false;
  const lamps = lampsOf(size);
  if (ceiling === 'tiles') {
    const lit = new THREE.Mesh(mergeGeometries(lamps.map(([x, z]) => plane(0.58, 1.18, x, -0.012, z, Math.PI / 2))), new THREE.MeshBasicMaterial({ map: panelPicture(), color: new THREE.Color(1.5, 1.48, 1.42), fog: false }));
    lit.name = 'ceiling lamps';
    top.add(lit);
  } else if (bare) {
    const spots = new THREE.Mesh(mergeGeometries(lamps.map(([x, z]) => new THREE.CircleGeometry(0.07, 12).rotateX(Math.PI / 2).translate(x, -0.01, z))), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.3, 0.9), fog: false }));
    spots.name = 'ceiling lamps';
    spots.userData.dim = 0.5;
    top.add(spots);
  } else if (ceiling === 'boards') {
    // Bare tubes on their battens
    const tube = new THREE.Mesh(mergeGeometries(lamps.map(([x, z]) => new THREE.CylinderGeometry(0.016, 0.016, 1.15, 6).rotateX(Math.PI / 2).translate(x, -0.075, z))), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.62, 1.6), fog: false }));
    const batten = new THREE.Mesh(mergeGeometries(lamps.flatMap(([x, z]) => [box(0.07, 0.045, 1.22, x, -0.022, z), box(0.05, 0.07, 0.04, x, -0.06, z - 0.59), box(0.05, 0.07, 0.04, x, -0.06, z + 0.59)])), new THREE.MeshStandardMaterial({ color: 0xe8e8e2, roughness: 0.5 }));
    tube.name = 'ceiling lamps';
    top.add(tube, batten);
  }
  // The cornice
  const rim: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) rim.push(box(width, 0.07, 0.05, 0, -0.035, s * (length / 2 - WALL - 0.025)), box(0.05, 0.07, length, s * (width / 2 - WALL - 0.025), -0.035, 0));
  top.add(new THREE.Mesh(mergeGeometries(rim), new THREE.MeshStandardMaterial({ color: 0xe9e7df, roughness: 0.8 })));

  // The front wall, seen from the back of the room
  const z = length / 2 - WALL - 0.002;
  const wallMat = new THREE.MeshStandardMaterial({ color: colour, roughness: 0.88, side: THREE.DoubleSide });
  plaster(wallMat, 2, 2);
  const faces: THREE.BufferGeometry[] = [];
  const face = (x0: number, x1: number, y0: number, y1: number) => {
    if (x1 - x0 < 0.02 || y1 - y0 < 0.02) return;
    faces.push(plane(x1 - x0, y1 - y0, (x0 + x1) / 2, (y0 + y1) / 2 - height, z, 0, Math.PI, [(x1 - x0) / 2, (y1 - y0) / 2]));
  };
  const [half, door, head] = [width / 2, 0.69, 2.46];
  // (the plaster over the door, and either side of it up to the windows)
  face(-half, half, Math.max(head, 0), height);
  const frames: THREE.BufferGeometry[] = [], panes: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    const from = door, to = half;
    const [a, b] = front && to - from > 2.4 ? [from + 0.5, Math.min(to - 0.7, from + 6.5)] : [to, to];
    const span = (p: number, q: number, y0: number, y1: number) => (s > 0 ? face(p, q, y0, y1) : face(-q, -p, y0, y1));
    span(from, a, 0, head);
    if (a >= b) continue;
    span(b, to, 0, head);
    span(a, b, 0, 0.72);
    const wide = b - a, mid = (s * (a + b)) / 2;
    // One strip of the street behind both windows, its left at the room's left as you look out, at its own proportions
    const pane = plane(wide, head - 0.72, mid, (0.72 + head) / 2 - height, z + 0.06, 0, Math.PI);
    const [at, uv] = [pane.getAttribute('position'), pane.getAttribute('uv')];
    for (let i = 0; i < uv.count; i++) uv.setXY(i, THREE.MathUtils.clamp(0.5 - at.getX(i) / 15.2, 0, 1), 0.08 + uv.getY(i) * 0.52);
    panes.push(pane);
    const n = Math.max(1, Math.round(wide / 1.5));
    for (let i = 0; i <= n; i++) frames.push(box(i === 0 || i === n ? 0.06 : 0.045, head - 0.72, 0.07, s * (a + (wide * i) / n), (0.72 + head) / 2 - height, z + 0.01));
    for (const y of [0.74, 1.9, head - 0.02]) frames.push(box(wide, y === 1.9 ? 0.04 : 0.05, 0.07, mid, y - height, z + 0.01));
    frames.push(box(wide + 0.12, 0.035, 0.16, mid, 0.72 - height, z - 0.05));
  }
  top.add(new THREE.Mesh(mergeGeometries(faces), wallMat));
  if (panes.length) {
    outside.map ??= streetPicture();
    const glass = new THREE.Mesh(mergeGeometries(panes), outside);
    glass.name = 'street outside';
    top.add(glass, new THREE.Mesh(mergeGeometries(frames), new THREE.MeshStandardMaterial({ color: 0x8d9195, roughness: 0.4, metalness: 0.55 })));
  }
  top.position.y = height;
  room.add(at(top));
}

/** Lays the floor's light on it, once it is known what stands there */
export function lightFloor(floor: THREE.Mesh, size: RoomSize, solid?: (x: number, z: number) => boolean, shared = false): void {
  const at = floor.geometry.getAttribute('position');
  const uv = new Float32Array(at.count * 2);
  for (let i = 0; i < at.count; i++) uv.set([at.getX(i) / size.width + 0.5, 0.5 - at.getZ(i) / size.length], i * 2);
  floor.geometry.setAttribute('uv1', new THREE.BufferAttribute(uv, 2));
  const light = floorLight(size, solid);
  light.channel = 1;
  // (the floor's own surface, which may still be waiting for its photograph; one that is shared with other rooms gets a copy)
  const own = (m: THREE.Material) => {
    const c = (shared ? m.clone() : m) as THREE.MeshStandardMaterial;
    c.aoMap = light;
    c.aoMapIntensity = 1;
    // (a plain white floor under a white ceiling would be lost in its own glare)
    const bright = (c.color.r + c.color.g + c.color.b) / 3;
    if (!c.normalMap && bright > 0.62) c.color.multiplyScalar(0.62 / bright);
    c.needsUpdate = true;
    return c;
  };
  floor.material = Array.isArray(floor.material) ? floor.material.map(own) : own(floor.material);
}
