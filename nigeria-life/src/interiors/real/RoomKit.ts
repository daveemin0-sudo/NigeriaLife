import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { partsOf } from '../../world/kit/ShapeFile';
import { RENDER_LAYERS } from '../InteriorTypes';
import { goodsMaterial, labelsReady, pile, type Placed } from './Goods';

/**
 * The furniture of the city's rooms, shaped in tools/rooms/rooms.mjs and read from one file. Pieces that stand together
 * are made into one: its painted and wooden parts one surface, its steel another, its glass a third, its mirrors a fourth, its lamps a fifth.
 */
export type Put = [name: string, x: number, z: number, turn?: number, y?: number, size?: number | [number, number, number]];

export const plain = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 });
const metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.82 });
const glass = new THREE.MeshStandardMaterial({ color: 0xdcecf0, roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.16, depthWrite: false });
const mirror = new THREE.MeshStandardMaterial({ color: 0xc4d0d6, roughness: 0.05, metalness: 1 });
/** Lamps, screens, lit edges: seen as bright in the dark as by day */
const glow = new THREE.MeshBasicMaterial({ vertexColors: true });
const MADE_OF = { plain, metal, glass, mirror, glow } as const;

let kit: Promise<Map<string, THREE.BufferGeometry>> | null = null;
let parts: Map<string, THREE.BufferGeometry> | null = null;
/** (asked for again the next time, should it not have come) */
export const roomKit = () => (kit ??= partsOf('rooms/rooms').then((all) => { if (all.size) parts = all; else kit = null; return all; }));
/** Before the name of a piece as it is seen from across the hall */
export const FAR = 'far ';
/** The pieces of the salons, the gym and the market (tools/rooms/places.mjs), with the first ones */
let more: Promise<Map<string, THREE.BufferGeometry>> | null = null;
export const placeKit = () => (more ??= Promise.all([roomKit(), partsOf('rooms/places'), partsOf('rooms/market.far')]).then(([all, own, far]) => {
  if (!own.size || !all.size) { more = null; return new Map(); }
  return (parts = new Map([...(parts ?? []), ...all, ...own, ...[...far].map(([name, g]): [string, THREE.BufferGeometry] => [FAR + name, g])]));
}));
/** The pieces of the clubs, the fashion house and the pharmacy (tools/rooms/venues.mjs), with the first ones */
let venues: Promise<Map<string, THREE.BufferGeometry>> | null = null;
export const venueKit = () => (venues ??= Promise.all([roomKit(), partsOf('rooms/venues')]).then(([all, own]) => {
  if (!own.size || !all.size) { venues = null; return new Map(); }
  return (parts = new Map([...(parts ?? []), ...all, ...own]));
}));
/** The pieces of the churches, the mosque, the grand hotel and the roof (tools/rooms/halls.mjs), with the bars' */
let halls: Promise<Map<string, THREE.BufferGeometry>> | null = null;
export const hallKit = () => (halls ??= Promise.all([venueKit(), partsOf('rooms/halls')]).then(([all, own]) => {
  if (!own.size || !all.size) { halls = null; return new Map(); }
  return (parts = new Map([...(parts ?? []), ...all, ...own]));
}));
/** Something small made of the kit in the middle of things (a basket, a bag), once the kit is here */
export const fromKit = (name: string): THREE.Group | null => (parts?.has(name) ? assemble(parts, name, [[name, 0, 0]]) : null);

/** Things in one group, drawn in as few goes as can be. `goods` stand among them: in `rows`, only their fronts are made */
export function assemble(parts: Map<string, THREE.BufferGeometry>, name: string, puts: Put[], goods: Placed[] = [], rows = true): THREE.Group {
  const group = new THREE.Group();
  group.name = name;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  for (const [kind, mat] of Object.entries(MADE_OF)) {
    const all: THREE.BufferGeometry[] = [];
    for (const [what, x, z, turn = 0, y = 0, size = 1] of puts) {
      const from = parts.get(kind === 'plain' ? what : `${what}|${kind}`);
      if (!from) continue;
      const s = typeof size === 'number' ? [size, size, size] : size;
      all.push(from.clone().applyMatrix4(m.compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(up, turn), new THREE.Vector3(...s))));
    }
    if (!all.length) continue;
    const mesh = new THREE.Mesh(mergeGeometries(all), mat);
    if (kind === 'glass') mesh.renderOrder = 2;
    group.add(mesh);
  }
  if (goods.length) group.add(new THREE.Mesh(pile(goods, rows), goodsMaterial()));
  group.traverse((o) => o.layers.set(RENDER_LAYERS.INTERIOR));
  return group;
}

/**
 * Puts a room's furniture in it once, when the player is on the way in (behind the fade), and takes away the plain
 * shapes that stood for it. Should the file not come, those stay.
 */
export class Fitting {
  private done: Promise<void> | null = null;
  /** The room has things in it since it was last made ready for drawing */
  private fresh = false;
  private placed = false;
  private readonly room: () => THREE.Object3D;
  private readonly fit: (parts: Map<string, THREE.BufferGeometry>) => THREE.Object3D[];
  private readonly stands: () => THREE.Object3D[];
  private readonly kit: () => Promise<Map<string, THREE.BufferGeometry>>;
  constructor(room: () => THREE.Object3D, fit: (parts: Map<string, THREE.BufferGeometry>) => THREE.Object3D[], stands: () => THREE.Object3D[] = () => [], kit = roomKit) {
    this.kit = kit;
    this.room = room;
    this.fit = fit;
    this.stands = stands;
  }
  ready(): Promise<void> {
    return (this.done ??= Promise.all([this.kit(), labelsReady()]).then(([parts]) => {
      if (!parts.size) { this.done = null; return; }
      for (const old of this.stands()) old.removeFromParent();
      for (const o of this.fit(parts)) { o.traverse((c) => c.layers.set(RENDER_LAYERS.INTERIOR)); if (!o.parent) this.room().add(o); }
      this.fresh = this.placed = true;
    }));
  }
  /** Its furniture is in */
  get in(): boolean { return this.placed; }
  rewarm(): boolean {
    const was = this.fresh;
    this.fresh = false;
    return was;
  }
}
