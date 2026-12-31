import { underStreetSun } from '../street/real/StreetSun';
import * as THREE from 'three';
import { AssetManager } from '../../assets/AssetManager';
import { assetUrl } from '../../assets/assetUrl';
import { forgetOutline } from '../Bodies';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { LAMPS } from './CarLamps';

/**
 * Real car models (public/models/vehicles, made by tools/vehicles/build_cars.mjs; whose they are is in
 * docs/ASSETS_VEHICLES.md). A car is built from the body kit at once and dressed in its real model as
 * soon as that has come, so nothing waits for a download and a car that fails to load is still a car.
 */
interface RealCar {
  file: string;
  /** Where paint and trim share one picture: the paint's own colour in it, changed to the car's paint */
  key?: [number, number, number];
  /** A white body in its picture, coloured by its paint */
  white?: boolean;
}

/** Those with a light model too, for traffic and car parks */
const FAR = ['gwagon', 'luxury_sedan', 'range_rover', 'aventador', 'chiron', 'porsche_911', 'cullinan', 'sedan', 'hilux', 'danfo', 'van', 'bus', 'keke', 'okada'];
const far = new Map<string, { paint: THREE.BufferGeometry | null; rest: THREE.BufferGeometry; box: THREE.Box3 }>();

/** Everyone who rides an okada or a keke in the traffic, by name (tools/vehicles/rider): `top` is 1 on what is dyed */
const riders = new Map<string, THREE.BufferGeometry>();
async function prepareRiders(): Promise<void> {
  const scene = await AssetManager.getInstance().instantiate(assetUrl('models/vehicles/riders.far.glb'));
  if (!scene) return;
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const g = new THREE.BufferGeometry();
    for (const [from, to, size] of [['position', 'position', 3], ['normal', 'normal', 3], ['color', 'color', 3], ['_top', 'top', 1]] as const) {
      const a = mesh.geometry.getAttribute(from);
      const plain = new Float32Array(a.count * size);
      for (let i = 0; i < a.count; i++) for (let k = 0; k < size; k++) plain[i * size + k] = a.getComponent(i, k);
      g.setAttribute(to, new THREE.BufferAttribute(plain, size));
    }
    g.setIndex(mesh.geometry.index!.clone());
    g.applyMatrix4(mesh.matrixWorld);
    riders.set(mesh.name, g);
  });
}

/** One of those who ride, in a shirt of this colour, sat where they sit on an okada or in a keke that faces +z */
function riderOf(name: string, shirt: number): THREE.Mesh | null {
  const g = riders.get(name)?.clone();
  if (!g) return null;
  const [c, top, dye] = [g.getAttribute('color'), g.getAttribute('top'), new THREE.Color(shirt)];
  for (let i = 0; i < c.count; i++) if (top.getX(i) > 0.5) c.setXYZ(i, c.getX(i) * dye.r, c.getY(i) * dye.g, c.getZ(i) * dye.b);
  g.deleteAttribute('top');
  return new THREE.Mesh(g, farRest);
}

/** Who may be on each: the one at the bars first, then those behind (across: how far to the left they sit) */
const ABOARD: Record<'okada' | 'keke', Array<[who: string, across: number]>> = {
  okada: [['okada_man', 0], ['okada_back_m', 0], ['okada_back_w', 0]],
  keke: [['keke_man', 0], ['keke_m', -0.28], ['keke_w', 0.28]],
};

/**
 * An okada or a keke of the traffic with everyone who may be on it, in one piece. `who` tells its corners apart: 0 the
 * vehicle, -1 its paint, then 1, 2, 3 whoever sits there, and half more on what they wear on top. The traffic's own
 * material leaves out those who are not aboard and dyes the rest (TrafficSpawner). Null while any of it has not come.
 */
export function riddenShape(kind: 'okada' | 'keke'): THREE.BufferGeometry | null {
  const f = far.get(kind);
  if (!f || ABOARD[kind].some(([who]) => !riders.has(who))) return null;
  const parts: THREE.BufferGeometry[] = [];
  const add = (from: THREE.BufferGeometry, who: (i: number) => number, tint?: THREE.Color, across = 0) => {
    const g = new THREE.BufferGeometry();
    const [p, c] = [from.getAttribute('position').clone(), from.getAttribute('color').clone()];
    const mark = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) {
      p.setX(i, p.getX(i) + across);
      if (tint) c.setXYZ(i, c.getX(i) * tint.r, c.getY(i) * tint.g, c.getZ(i) * tint.b);
      mark[i] = who(i);
    }
    g.setAttribute('position', p);
    g.setAttribute('normal', from.getAttribute('normal').clone());
    g.setAttribute('color', c);
    g.setAttribute('who', new THREE.BufferAttribute(mark, 1));
    g.setIndex(from.index!.clone());
    parts.push(g);
  };
  add(f.rest, () => 0);
  if (f.paint) add(f.paint, () => (kind === 'okada' ? -1 : 0), kind === 'keke' ? new THREE.Color(0xf5b301) : undefined);
  ABOARD[kind].forEach(([name, across], n) => {
    const g = riders.get(name)!;
    const top = g.getAttribute('top');
    add(g, (i) => n + 1 + (top.getX(i) > 0.5 ? 0.5 : 0), undefined, across);
  });
  const all = mergeGeometries(parts);
  // (how long and wide it is goes by the vehicle itself, not by a knee)
  all.boundingBox = f.box.clone();
  return all;
}

/** The light models, fetched while the game starts (about 350 KB for them all) */
export async function prepareFarCars(): Promise<void> {
  const people = prepareRiders();
  await Promise.all(FAR.map(async (file) => {
    const scene = await AssetManager.getInstance().instantiate(assetUrl(`models/vehicles/${file}.far.glb`));
    if (!scene) return;
    scene.updateMatrixWorld(true);
    const got: Record<string, THREE.BufferGeometry> = {};
    const box = new THREE.Box3();
    scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      // Out of its packed form into plain numbers, so it can be moved and merged
      const g = new THREE.BufferGeometry();
      for (const name of ['position', 'normal', 'color']) {
        const a = mesh.geometry.getAttribute(name);
        const plain = new Float32Array(a.count * 3);
        for (let i = 0; i < a.count; i++) plain.set([a.getX(i), a.getY(i), a.getZ(i)], i * 3);
        // (one of the bus's hubs came to us bright blue: the grey of the others)
        if (file === 'bus' && name === 'color') for (let i = 0; i < plain.length; i += 3) if (plain[i + 2] > 0.3 && plain[i] < 0.1) plain.fill(plain[i + 2] * 0.35, i, i + 3);
        g.setAttribute(name, new THREE.BufferAttribute(plain, 3));
      }
      g.setIndex(mesh.geometry.index!.clone());
      g.applyMatrix4(mesh.matrixWorld);
      g.computeBoundingBox();
      box.union(g.boundingBox!);
      got[(mesh.material as THREE.Material).name] = g;
    });
    if (got.rest) far.set(file, { paint: got.paint ?? null, rest: got.rest, box });
  }));
  await people;
}

const farRest = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.2, side: THREE.DoubleSide });
const headLamp = new THREE.MeshStandardMaterial({ color: 0xfffbeb, emissive: 0xffedd5, emissiveIntensity: 1.2 });
const tailLamp = new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0xb91c1c, emissiveIntensity: 1.1 });
// (the model has lamps of its own: these are drawn over them after dark, and are not there by day)
const nightLamp = (look: THREE.Material): THREE.Mesh => {
  const m = new THREE.Mesh(lampShape, look);
  m.visible = false;
  m.userData.nightOnly = true;
  return m;
};
const lampShape = new THREE.CircleGeometry(0.5, 12);
/** Where the lamps of a car in traffic are, from its own model or the one it goes as */
export function lampsOf(specId: string): { head: { x: number; y: number; w: number; h: number }; tail: { x: number; y: number; w: number; h: number } } | null {
  return LAMPS[REAL[specId]?.file ?? ''] ?? LAMPS[LIKE[specId] ?? ''] ?? null;
}

/** Cars in traffic with no light model of their own go as the nearest real car, never as a plain box */
const LIKE: Record<string, string> = { camry: 'luxury_sedan', accord: 'luxury_sedan', lexus_rx: 'range_rover', highlander: 'range_rover' };
const lightModel = (specId: string) => far.get(REAL[specId]?.file ?? '') ?? far.get(LIKE[specId] ?? '');

/** How far out the body of a light model comes at a spot on its front (end 1) or its back (-1) */
function skinAt(f: { paint: THREE.BufferGeometry | null; rest: THREE.BufferGeometry; box: THREE.Box3 }, x: number, y: number, end: 1 | -1): number {
  let best = -Infinity;
  for (const g of [f.paint, f.rest]) {
    if (!g) continue;
    const at = g.getAttribute('position');
    const list = g.index!;
    for (let i = 0; i < list.count; i += 3) {
      const [a, b, c] = [list.getX(i), list.getX(i + 1), list.getX(i + 2)];
      const [ax, ay, bx, by, cx, cy] = [at.getX(a), at.getY(a), at.getX(b), at.getY(b), at.getX(c), at.getY(c)];
      const d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
      if (Math.abs(d) < 1e-9) continue;
      const u = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / d;
      const v = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / d;
      if (u < 0 || v < 0 || u + v > 1) continue;
      best = Math.max(best, (u * at.getZ(a) + v * at.getZ(b) + (1 - u - v) * at.getZ(c)) * end);
    }
  }
  return best > 0.5 ? best * end : end > 0 ? f.box.max.z - 0.15 : f.box.min.z + 0.1;
}

/** A car's light model in its paint, facing +z on the ground; null where it has none (yet) */
export function farCar(specId: string, paint: number): THREE.Group | null {
  const f = lightModel(specId);
  if (!f) return null;
  const group = new THREE.Group();
  group.name = `far ${specId}`;
  group.add(new THREE.Mesh(f.rest, farRest));
  if (f.paint) group.add(new THREE.Mesh(f.paint, new THREE.MeshStandardMaterial({ color: paint, roughness: 0.28, metalness: 0.4, side: THREE.DoubleSide, vertexColors: ['keke', 'okada'].includes(REAL[specId]?.file ?? '') })));
  if (specId === 'okada_ride') {
    const man = riderOf('okada_man', 0x6b7f9c);
    if (man) group.add(man);
  }
  if (REAL[specId]?.file === 'okada') {
    const head = nightLamp(headLamp);
    head.position.set(0, 0.96, 0.7);
    head.scale.set(0.13, 0.13, 1);
    const tail = nightLamp(tailLamp);
    tail.position.set(0, 0.8, -0.91);
    tail.rotation.y = Math.PI;
    tail.scale.set(0.12, 0.07, 1);
    group.add(head, tail);
    return group;
  }
  // Lamps for the night, set into the corners
  const own = lampsOf(specId) ?? { head: { x: (f.box.max.x - f.box.min.x) * 0.36, y: f.box.max.y * 0.44, w: 0.22, h: 0.14 }, tail: { x: (f.box.max.x - f.box.min.x) * 0.36, y: f.box.max.y * 0.48, w: 0.2, h: 0.14 } };
  for (const side of [-1, 1]) for (const [p, lamp, end] of [[own.head, headLamp, 1], [own.tail, tailLamp, -1]] as const) {
    const m = nightLamp(lamp);
    m.position.set(side * p.x, p.y, skinAt(f, side * p.x, p.y, end) + end * 0.02);
    if (end < 0) m.rotation.y = Math.PI;
    m.scale.set(p.w * 0.85, p.h * 0.85, 1);
    group.add(m);
  }
  return group;
}

/** A keke's driver at his bars, in a shirt of this colour */
export const kekeMan = (shirt: number): THREE.Mesh | null => riderOf('keke_man', shirt);

/** A danfo's two black bands along each side, set on its flanks */
export function danfoBands(): THREE.Group {
  const group = new THREE.Group();
  const black = new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.5 });
  for (const side of [-1, 1]) {
    for (const y of [0.86, 1.0]) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.075, 3.3), black);
      band.position.set(side * DANFO_FLANK, y, -0.1);
      group.add(band);
    }
  }
  group.name = 'danfo bands';
  return group;
}
const DANFO_FLANK = 0.976;

/** How far out a body comes at a spot on its side (side 1: +x), or null where there is only a wheel's opening or air */
type Flank = (y: number, z: number, side: 1 | -1) => number | null;

/** Measured off the shapes themselves: every triangle `each` hands over, in the car's own space */
function flankOf(each: (visit: (ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number) => void) => void): Flank {
  // Only the triangles by the height of the doors matter: kept once, asked many times
  const near: number[][] = [];
  each((...t) => {
    if (Math.max(t[1], t[4], t[7]) > 0.5 && Math.min(t[1], t[4], t[7]) < 1) near.push(t);
  });
  return (y, z, side) => {
    let best = -Infinity;
    for (const [ax, ay, az, bx, by, bz, cx, cy, cz] of near) {
      const d = (bz - cz) * (ay - cy) + (cy - by) * (az - cz);
      if (Math.abs(d) < 1e-9) continue;
      const u = ((bz - cz) * (y - cy) + (cy - by) * (z - cz)) / d;
      const v = ((cz - az) * (y - cy) + (ay - cy) * (z - cz)) / d;
      if (u < 0 || v < 0 || u + v > 1) continue;
      best = Math.max(best, (u * ax + v * bx + (1 - u - v) * cx) * side);
    }
    return best > 0.55 ? best * side : null;
  };
}

/** The black bands down both sides of a Lagos taxi and the lit box on its roof, laid on the car it is given */
export function taxiMarks(specId: string, flank?: Flank): THREE.Group {
  const group = new THREE.Group();
  group.name = 'taxi marks';
  const f = lightModel(specId);
  const on = flank ?? (f && flankOf((visit) => {
    for (const g of [f.paint, f.rest]) {
      if (!g) continue;
      const [p, list] = [g.getAttribute('position'), g.index!];
      for (let i = 0; i < list.count; i += 3) {
        const [a, b, c] = [list.getX(i), list.getX(i + 1), list.getX(i + 2)];
        visit(p.getX(a), p.getY(a), p.getZ(a), p.getX(b), p.getY(b), p.getZ(b), p.getX(c), p.getY(c), p.getZ(c));
      }
    }
  }));
  const at: number[] = [];
  if (on && f) {
    const STEP = 0.16;
    for (const side of [1, -1] as const) for (const low of TAXI_BANDS) {
      // (the body swells and tapers along the doors, so each short piece is laid on it where it is)
      for (let z = f.box.min.z + 0.3; z < f.box.max.z - 0.42; z += STEP) {
        const [a, b, c, d] = [on(low, z, side), on(low, z + STEP, side), on(low + 0.062, z + STEP, side), on(low + 0.062, z, side)];
        if (a === null || b === null || c === null || d === null || Math.max(a, b, c, d) - Math.min(a, b, c, d) > 0.07) continue;
        const o = side * 0.006;
        const quad = [[a + o, low, z], [b + o, low, z + STEP], [c + o, low + 0.062, z + STEP], [d + o, low + 0.062, z]];
        for (const k of side > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) at.push(...quad[k]);
      }
    }
  }
  if (at.length) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    g.computeVertexNormals();
    group.add(new THREE.Mesh(g, taxiBlack));
  }
  // The box: wider at its foot, on a black tray, TAXI on both its faces
  const box = new THREE.CylinderGeometry(0.72, 1, 1, 4, 1).rotateY(Math.PI / 4).scale(0.5 / Math.SQRT1_2 / 2, 0.15, 0.17 / Math.SQRT1_2 / 2);
  const sign = new THREE.Mesh(box, taxiLit);
  const tray = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.025, 0.2), taxiBlack);
  sign.position.set(0, farHeight(specId) + 0.075, -0.1);
  tray.position.set(0, farHeight(specId) - 0.008, -0.1);
  group.add(sign, tray);
  // (each stroke: middle, size, turn; the foot of the box is wider than its top, so the faces lean back)
  const strokes: number[][] = [[-0.15, 0.03, 0.07, 0.016], [-0.15, -0.005, 0.018, 0.075], [-0.068, 0, 0.016, 0.08, 0.32], [-0.032, 0, 0.016, 0.08, -0.32], [-0.05, -0.015, 0.035, 0.012], [0.055, 0, 0.016, 0.086, 0.62], [0.055, 0, 0.016, 0.086, -0.62], [0.14, 0, 0.018, 0.076]];
  const black = group.children.filter((m) => m !== sign).map((m) => { m.updateMatrix(); return plainOf((m as THREE.Mesh).geometry).applyMatrix4(m.matrix); });
  for (const face of [0, Math.PI]) for (const [x, y, w, h, turn = 0] of strokes) {
    const put = new THREE.Matrix4().makeTranslation(sign.position).multiply(new THREE.Matrix4().makeRotationY(face)).multiply(new THREE.Matrix4().makeTranslation(0, 0, 0.0765)).multiply(new THREE.Matrix4().makeRotationX(-0.16)).multiply(new THREE.Matrix4().makeTranslation(x, y, 0)).multiply(new THREE.Matrix4().makeRotationZ(-turn));
    black.push(plainOf(new THREE.PlaneGeometry(w, h)).applyMatrix4(put));
  }
  // (all that is black in one piece)
  group.clear();
  group.add(sign, new THREE.Mesh(mergeGeometries(black), taxiBlack));
  return group;
}
const plainOf = (g: THREE.BufferGeometry): THREE.BufferGeometry => {
  const out = g.index ? g.toNonIndexed() : g.clone();
  out.deleteAttribute('uv');
  return out;
};
/** The foot of each band, over the ground */
const TAXI_BANDS = [0.66, 0.76];
const taxiBlack = new THREE.MeshStandardMaterial({ color: 0x0c0c0d, roughness: 0.5 });
const taxiLit = new THREE.MeshStandardMaterial({ color: 0xf5e9b8, emissive: 0xffe08a, emissiveIntensity: 0.45, roughness: 0.5 });

/** The same bands, laid on the full model instead of the light one */
export function taxiMarksOn(specId: string, body: THREE.Object3D): THREE.Group {
  body.updateWorldMatrix(true, true);
  const into = new THREE.Matrix4().copy(body.matrixWorld).invert();
  return taxiMarks(specId, flankOf((visit) => body.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || o.name === 'car shadow') return;
    const [m, p, list] = [new THREE.Matrix4().multiplyMatrices(into, mesh.matrixWorld), mesh.geometry.getAttribute('position'), mesh.geometry.index];
    const v = Array.from({ length: p.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(m));
    for (let i = 0; i < (list?.count ?? p.count); i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => v[list ? list.getX(i + k) : i + k]);
      visit(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    }
  })));
}

/** What keke men have written across the back of the hood */
const SAYINGS = ['NO FOOD FOR LAZY MAN', 'GOD\'S TIME IS THE BEST', 'WHO KNOWS TOMORROW?', 'SLOW BUT SURE', 'MAMA\'S PRAYER', 'E GO BETTER', 'PATIENCE PAYS', 'NO CONDITION IS PERMANENT'];
let sayings: THREE.CanvasTexture | null = null;
let said = 0;
export function kekeSaying(n = said++): THREE.Mesh {
  if (!sayings) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 64 * SAYINGS.length;
    const c = canvas.getContext('2d')!;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    SAYINGS.forEach((words, i) => {
      c.font = `italic 800 ${words.length > 20 ? 34 : words.length > 14 ? 40 : 50}px "Trebuchet MS", sans-serif`;
      c.fillStyle = ['#f2efe4', '#ffd54a', '#ff8a65', '#c5e1a5'][i % 4];
      c.fillText(words, 256, 64 * i + 34, 500);
    });
    sayings = new THREE.CanvasTexture(canvas);
    sayings.colorSpace = THREE.SRGBColorSpace;
  }
  const g = new THREE.PlaneGeometry(0.92, 0.115);
  const uv = g.getAttribute('uv');
  const k = n % SAYINGS.length;
  for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - (k + 1 - uv.getY(i)) / SAYINGS.length);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: sayings, transparent: true, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.name = 'keke saying';
  m.position.set(0, 1.0, -1.305);
  m.rotation.y = Math.PI;
  return m;
}

/** An ambulance's bands and the lights on its roof, on the white van */
export function ambulanceMarks(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'ambulance marks';
  const add = (w: number, h: number, d: number, x: number, y: number, z: number, color: number, glow = false) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, roughness: 0.4, ...(glow ? { emissive: color, emissiveIntensity: 1 } : {}) }));
    m.position.set(x, y, z);
    group.add(m);
  };
  for (const side of [-1, 1]) {
    add(0.012, 0.16, 3.2, side * VAN_FLANK, 1.02, -0.5, 0x15803d);
    add(0.012, 0.07, 3.2, side * VAN_FLANK, 0.88, -0.5, 0xfacc15);
    const plate = new THREE.Mesh(ambulanceSign().geometry, ambulanceSign().material);
    plate.position.set(side * (VAN_FLANK + 0.01), 1.42, -0.9);
    plate.rotation.y = side * (Math.PI / 2);
    group.add(plate);
  }
  add(1.3, 0.05, 0.3, 0, 2.13, 0.55, 0x18181b);
  add(0.58, 0.13, 0.24, -0.32, 2.21, 0.55, 0xdc2626, true);
  add(0.58, 0.13, 0.24, 0.32, 2.21, 0.55, 0x1d4ed8, true);
  return group;
}
const VAN_FLANK = 1.052;

/** The LASAMBUS lettering is drawn once and shared by every ambulance (drawn per van, it took half a second at start) */
let sign: { geometry: THREE.PlaneGeometry; material: THREE.MeshBasicMaterial } | null = null;
function ambulanceSign(): { geometry: THREE.PlaneGeometry; material: THREE.MeshBasicMaterial } {
  if (sign) return sign;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#b91c1c';
  c.font = '800 62px sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText('LASAMBUS 112', 256, 50);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  sign = { geometry: new THREE.PlaneGeometry(1.9, 0.36), material: new THREE.MeshBasicMaterial({ map, transparent: true }) };
  return sign;
}

/** The front of the panel van, a size up: the cab of a lorry. Its back is cut off behind the seats (z = 0 there) */
export function farCab(paint: number): THREE.Group | null {
  const f = far.get('van');
  if (!f) return null;
  const cut = f.box.max.z - 1.95;
  const front = (g: THREE.BufferGeometry): THREE.BufferGeometry => {
    const p = g.getAttribute('position');
    const kept: number[] = [];
    const index = g.index!;
    for (let i = 0; i < index.count; i += 3) {
      const [a, b, c] = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
      if (Math.min(p.getZ(a), p.getZ(b), p.getZ(c)) > cut - 0.35) kept.push(a, b, c);
    }
    const out = g.clone();
    out.setIndex(kept);
    out.translate(0, 0, -cut);
    out.scale(1.2, 1.18, 1.12);
    return out;
  };
  const group = new THREE.Group();
  group.add(new THREE.Mesh(front(f.rest), farRest));
  if (f.paint) group.add(new THREE.Mesh(front(f.paint), new THREE.MeshStandardMaterial({ color: paint, roughness: 0.42, metalness: 0.2, side: THREE.DoubleSide })));
  return group;
}

export const farHeight = (specId: string): number => lightModel(specId)?.box.max.y ?? 1.5;

const REAL: Record<string, RealCar> = {
  gwagon: { file: 'gwagon' },
  luxury_sedan: { file: 'luxury_sedan' },
  range_rover: { file: 'range_rover' },
  aventador: { file: 'aventador', key: [0.9, 0.5, 0.05] },
  chiron: { file: 'chiron' },
  porsche_911: { file: 'porsche_911' },
  sports_car: { file: 'porsche_911' },
  cullinan: { file: 'cullinan', key: [0.6, 0.01, 0.01] },
  ghost: { file: 'ghost' },
  accord: { file: 'accord' },
  sedan: { file: 'sedan', white: true },
  corolla_2008: { file: 'sedan', white: true },
  hilux: { file: 'hilux' },
  danfo: { file: 'danfo' },
  van: { file: 'van' },
  ambulance: { file: 'ambulance' },
  keke: { file: 'keke' },
  bus: { file: 'bus' },
  okada: { file: 'okada' },
  superbike: { file: 'superbike' },
  /** The okada with a man sat on it, waiting (tools/vehicles/rider) */
  okada_ride: { file: 'okada' },
};

underStreetSun(farRest);

/** The old saloon the taxis are, whatever it goes by */
export const isSaloon = (specId: string): boolean => REAL[specId]?.file === 'sedan';

export const hasRealCar = (specId: string): boolean => specId in REAL;

/** The painted material of each model in each colour, shared by every car that wears it */
const painted = new Map<string, THREE.Material>();

function paintOf(base: THREE.MeshStandardMaterial, key: string, paint: number, shaded = false): THREE.Material {
  const at = `${key}|${paint}|${shaded}`;
  let m = painted.get(at);
  if (!m) {
    const made = new THREE.MeshPhysicalMaterial({ color: paint, metalness: 0.45, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.06, side: THREE.DoubleSide });
    made.envMapIntensity = Math.max(1, base.envMapIntensity);
    made.name = 'paint';
    // (some models carry the shade in their corners, and the dust, in the vertices)
    made.vertexColors = shaded;
    painted.set(at, (m = made));
  }
  return m;
}

/** A picture's paint colour changed to another, its shading and everything that is not paint left alone */
function keyedOf(base: THREE.MeshStandardMaterial, at: string, key: [number, number, number], paint: number): THREE.Material {
  let m = painted.get(at);
  if (m) return m;
  const made = base.clone();
  const tint = new THREE.Color(paint);
  const low = Math.min(...key);
  const dir = new THREE.Vector3(key[0] - low, key[1] - low, key[2] - low).normalize();
  const top = Math.max(...key);
  made.metalness = Math.max(made.metalness, 0.25);
  made.roughness = Math.min(made.roughness, 0.34);
  made.onBeforeCompile = (shader) => {
    shader.uniforms.paintTint = { value: tint };
    shader.uniforms.paintDir = { value: dir };
    shader.uniforms.paintTop = { value: top };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 paintTint; uniform vec3 paintDir; uniform float paintTop;')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        {
          vec3 c = diffuseColor.rgb;
          float hi = max(c.r, max(c.g, c.b)), lo = min(c.r, min(c.g, c.b));
          vec3 hue = normalize(c - lo + 1e-5);
          float isPaint = smoothstep(0.35, 0.6, (hi - lo) / max(hi, 1e-4)) * smoothstep(0.86, 0.94, dot(hue, paintDir)) * step(0.02, hi);
          diffuseColor.rgb = mix(c, paintTint * min(1.25, hi / paintTop), isPaint);
        }`,
      );
  };
  made.customProgramCacheKey = () => 'real-car-keyed';
  painted.set(at, (m = made));
  return m;
}

/** A white body coloured by its paint: what is dark in the picture stays dark */
function whiteOf(base: THREE.MeshStandardMaterial, at: string, paint: number): THREE.Material {
  let m = painted.get(at);
  if (!m) {
    const made = base.clone();
    made.color.set(paint);
    made.roughness = Math.min(made.roughness, 0.4);
    made.metalness = Math.max(made.metalness, 0.15);
    painted.set(at, (m = made));
  }
  return m;
}

/**
 * Its shadow, cast by a plain shape inside it: drawn again for the shadow, the model itself would cost a
 * weak phone as much as the car does.
 */
const shadowMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
const shadowBox = new THREE.BoxGeometry(1, 1, 1);
function shadowOf(holder: THREE.Group, mask: number): void {
  const box = new THREE.Box3().setFromObject(holder);
  const s = box.getSize(new THREE.Vector3());
  const c = box.getCenter(new THREE.Vector3());
  const narrow = s.x < 1.1;
  const add = (w: number, h: number, l: number, y: number, z: number) => {
    const m = new THREE.Mesh(shadowBox, shadowMat);
    m.name = 'car shadow';
    m.scale.set(w, h, l);
    m.position.set(c.x, box.min.y + y, c.z + z);
    m.castShadow = true;
    m.layers.mask = mask;
    m.userData.notBody = true;
    holder.add(m);
  };
  if (narrow) {
    add(0.22, s.y * 0.6, s.z * 0.8, s.y * 0.4, 0);
    return;
  }
  add(s.x * 0.84, s.y * 0.5, s.z * 0.94, s.y * 0.36, 0);
  add(s.x * 0.68, s.y * 0.42, s.z * 0.46, s.y * 0.76, -s.z * 0.06);
}

export interface DressedCar {
  body: THREE.Object3D;
  /** Each turns about x to roll and about y to steer */
  wheels: Array<{ object: THREE.Object3D; front: boolean }>;
}

/**
 * Puts a car's real model in place of the parts it was built from. `parts` are taken off when the model
 * has come; what was added to the group since (a driver, a sign) stays. Null if there is none.
 */
export async function dressRealCar(group: THREE.Object3D, parts: THREE.Object3D[], specId: string, paint: number): Promise<DressedCar | null> {
  const real = REAL[specId];
  if (!real) return null;
  const scene = await AssetManager.getInstance().instantiate(assetUrl(`models/vehicles/${real.file}.glb`));
  if (!scene) return null;
  const mask = (parts[0] ?? group).layers.mask;
  const wheels: DressedCar['wheels'] = [];
  let body: THREE.Object3D | null = null;
  const holder = new THREE.Group();
  holder.name = `real ${real.file}`;
  scene.updateMatrixWorld(true);
  for (const node of [...scene.children]) {
    const wheel = /^wheel_([fr])/.exec(node.name);
    if (wheel) {
      // The hub turns; the model's own placing (its size is packed into it) stays inside
      const hub = new THREE.Group();
      hub.name = node.name;
      hub.rotation.order = 'YXZ';
      const box = new THREE.Box3().setFromObject(node);
      box.getCenter(hub.position);
      node.position.sub(hub.position);
      hub.add(node);
      holder.add(hub);
      wheels.push({ object: hub, front: wheel[1] === 'f' });
    } else {
      holder.add(node);
      body ??= node;
    }
  }
  if (!body) return null;
  holder.traverse((o) => {
    o.layers.mask = mask;
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const m = mesh.material as THREE.MeshStandardMaterial;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    if (m.name === 'paint') mesh.material = paintOf(m, real.file, paint, (real.file === 'keke' || real.file === 'okada') && !!mesh.geometry.getAttribute('color'));
    else if (real.key && m.map) mesh.material = keyedOf(m, `${real.file}|${m.name}|${paint}`, real.key, paint);
    else if (real.white && m.name === 'tex_2') mesh.material = whiteOf(m, `${real.file}|${m.name}|${paint}`, paint);
    if (m.name === 'glass') m.depthWrite = false;
    underStreetSun(mesh.material as THREE.Material);
  });
  shadowOf(holder, mask);
  for (const part of parts) part.removeFromParent();
  group.add(holder);
  forgetOutline(group);
  return { body, wheels };
}
