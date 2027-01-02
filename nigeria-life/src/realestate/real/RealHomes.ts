import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { unpacked } from '../../world/street/real/RealBlocks';

/**
 * The houses players put on their own land, in the look of the villas round them: the same photographs of plaster, stone
 * and glass (tools/street/homes.mjs), and the walls, drive, lawn and bushes of the compound covered in them too.
 * Until the photographs are there the plain drawing stands, and it is changed for the real one where it stands.
 */
export type Planted = 'ixora' | 'bougainvillea' | 'hedge' | 'palm';

/** A plant of a compound's garden: where its foot is, and how big it has grown */
export interface Plant {
  kind: Planted;
  x: number;
  z: number;
  /** Off the ground: in a pot */
  y?: number;
  size: number;
}

/** Houses there is a real one for, with the size each was built at (along the street, and deep) */
const BUILT: Record<string, { wide: number; deep: number }> = { duplex: { wide: 10, deep: 8 } };

const look: { walls: THREE.Material | null; shapes: Map<string, THREE.BufferGeometry> } = { walls: null, shapes: new Map() };
const waiting: Array<() => void> = [];

export const homesReady = (): boolean => look.walls !== null;
export const hasRealHouse = (typeId: string): boolean => typeId in BUILT;
/** Calls back once the photographs are there (at once if they are) */
export function whenHomesReady(then: () => void): void {
  if (homesReady()) then();
  else waiting.push(then);
}

export async function openHomes(url: string, walls: THREE.Material): Promise<void> {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const file = await loader.loadAsync(url);
  file.scene.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) look.shapes.set(o.name.replace(/^main_/, ''), unpacked(o as THREE.Mesh, ['_layer']));
  });
  look.walls = walls;
  for (const then of waiting.splice(0)) then();
}

const kept = (mesh: THREE.Mesh, name: string): THREE.Mesh => {
  mesh.name = name;
  mesh.userData.surface = true;
  mesh.userData.shared = true;
  mesh.receiveShadow = true;
  return mesh;
};

/** The real house for a type on a footprint, its front to `facing`, or null where there is none yet */
export function standHouse(typeId: string, at: { minX: number; maxX: number; minZ: number; maxZ: number }, facing: { dx: number; dz: number }): THREE.LOD | null {
  const size = BUILT[typeId];
  const near = look.shapes.get(typeId);
  if (!size || !near || !look.walls) return null;
  const [w, d] = facing.dz !== 0 ? [at.maxX - at.minX, at.maxZ - at.minZ] : [at.maxZ - at.minZ, at.maxX - at.minX];
  const house = new THREE.LOD();
  house.name = `real ${typeId}`;
  house.userData.shared = true;
  const close = kept(new THREE.Mesh(near, look.walls), `real ${typeId}`);
  close.castShadow = true;
  house.addLevel(close, 0);
  house.addLevel(kept(new THREE.Mesh(look.shapes.get(`${typeId}_far`)!, look.walls), `real ${typeId}, far`), 90);
  // (built with its front to -x, its width along z)
  house.scale.set(d / size.deep, 1, w / size.wide);
  house.rotation.y = Math.atan2(facing.dz, -facing.dx);
  house.position.set((at.minX + at.maxX) / 2, 0.05, (at.minZ + at.maxZ) / 2);
  return house;
}

/** The photographs the plain colours of a compound stand for: layer (tools/street/layers.mjs), metres to a picture, paint */
const SKINS: Array<[hexes: number[], layer: number, size: number, tint: number]> = [
  [[0xf1e7d3], 5, 4, 0xf2eee5], // rendered walls
  [[0xd9cdb4], 3, 3, 0xd8d3c8], // copings
  [[0x9c917f], 2, 2.4, 0xb9aa92], // plinths
  [[0x5d8f3a], 24, 2.6, 0x86a45a], // lawn
  [[0x3a2a1c], 21, 2.6, 0x6b4f37], // soil
  [[0xa2553a], 25, 2.7, 0xa9674c], // brick edging
  [[0xb7aea2], 2, 2.4, 0xd9d1c2], // pool deck
  [[0x6b7280], 19, 1.2, 0x9fc4c9], // the pool's tiles
  [[0x7f1d1d], 9, 2, 0x8f8a84], // the gatehouse's roof
  [[0x5b3a1e], 14, 1.6, 0x7a4a2a], // its door
  [[0x1c1f26, 0x8f6138], 14, 1.6, 0x8f6138], // timber: the gate's panel, the carport's ceiling
  [[0xc9a34e], 23, 1, 0x9a7c46], // bronze
];
const linear = new THREE.Color();
const key = (r: number, g: number, b: number) => `${Math.round(r * 500)},${Math.round(g * 500)},${Math.round(b * 500)}`;
const SKIN = new Map<string, { layer: number; size: number; paint: [number, number, number] }>();
for (const [hexes, layer, size, tint] of SKINS) {
  for (const hex of hexes) {
    const { r, g, b } = linear.setHex(hex);
    const from = key(r, g, b);
    linear.setHex(tint);
    SKIN.set(from, { layer, size, paint: [linear.r, linear.g, linear.b] });
  }
}
const PLAIN = 23;

/** A plain painted shape (kit/ArchKit's Builder: loose triangles, a colour on every corner) covered in the photographs */
function clothed(from: THREE.BufferGeometry): THREE.BufferGeometry {
  const at = from.getAttribute('position');
  const normal = from.getAttribute('normal');
  const colour = from.getAttribute('color');
  const count = at.count;
  const uv = new Float32Array(count * 2);
  const paint = new Uint8Array(count * 4);
  const layer = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const [r, g, b] = [colour.getX(i), colour.getY(i), colour.getZ(i)];
    const skin = SKIN.get(key(r, g, b));
    const size = skin?.size ?? 1;
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
    // (by the face's own normal, the same for its three corners)
    const k = i - (i % 3);
    const [nx, ny, nz] = [Math.abs(normal.getX(k)), Math.abs(normal.getY(k)), Math.abs(normal.getZ(k))];
    const flat = ny > nx && ny > nz;
    uv[i * 2] = (flat || nz >= nx ? x : z) / size;
    uv[i * 2 + 1] = (flat ? z : y) / size;
    const c = skin?.paint ?? [r, g, b];
    for (let q = 0; q < 3; q++) paint[i * 4 + q] = Math.round(255 * Math.min(1, Math.sqrt(c[q] / 2.5)));
    paint[i * 4 + 3] = Math.round(255 * (normal.getY(i) < -0.5 ? 0.35 : flat ? 0.94 : y < 0.35 ? 0.58 : 0.86));
    layer[i] = skin?.layer ?? PLAIN;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', at);
  out.setAttribute('normal', normal);
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setAttribute('color', new THREE.BufferAttribute(paint, 4, true));
  out.setAttribute('_layer', new THREE.BufferAttribute(layer, 1));
  return out;
}

/** A flat stretch of ground in a photograph (the drive, in its interlocking stones) */
function paved(mesh: THREE.Mesh, layer: number, size: number, tint: number): void {
  const g = mesh.geometry;
  const at = g.getAttribute('position');
  const uv = g.getAttribute('uv');
  const paint = new Uint8Array(at.count * 4);
  linear.setHex(tint);
  for (let i = 0; i < at.count; i++) {
    uv.setXY(i, (mesh.position.x + at.getX(i)) / size, (mesh.position.z - at.getY(i)) / size);
    paint.set([linear.r, linear.g, linear.b].map((v) => Math.round(255 * Math.sqrt(v / 2.5))).concat(240), i * 4);
  }
  uv.needsUpdate = true;
  g.setAttribute('color', new THREE.BufferAttribute(paint, 4, true));
  g.setAttribute('_layer', new THREE.BufferAttribute(new Float32Array(at.count).fill(layer), 1));
  (mesh.material as THREE.Material).dispose();
  mesh.material = look.walls!;
}

/** Everything of a compound in the photographs: its walls and gate, its drive, and its garden grown */
export function dressCompound(group: THREE.Group, plants: readonly Plant[]): void {
  if (!look.walls) return;
  group.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || mesh.userData.dressed) return;
    if (mesh.name === 'compound drive') paved(mesh, 0, 1.7, 0xcfc6b6);
    else {
      const was = mesh.material as THREE.MeshStandardMaterial;
      if (!was.isMeshStandardMaterial || !was.vertexColors || !mesh.userData.surface) return;
      mesh.geometry = clothed(mesh.geometry);
      was.dispose();
      mesh.material = look.walls!;
    }
    mesh.userData.dressed = true;
  });
  const drawn = group.getObjectByName('drawn garden');
  if (drawn) drawn.visible = false;
  const spot = new THREE.Object3D();
  for (const kind of ['ixora', 'bougainvillea', 'hedge', 'palm'] as const) {
    const mine = plants.filter((p) => p.kind === kind);
    if (!mine.length) continue;
    const rows = kept(new THREE.InstancedMesh(look.shapes.get(kind)!, look.walls, mine.length), `garden ${kind}`) as THREE.InstancedMesh;
    mine.forEach((p, i) => {
      spot.position.set(p.x, p.y ?? 0.05, p.z);
      spot.rotation.y = p.x * 3.1 + p.z * 1.7;
      spot.scale.setScalar(p.size);
      spot.updateMatrix();
      rows.setMatrixAt(i, spot.matrix);
    });
    rows.computeBoundingSphere();
    rows.castShadow = true;
    group.add(rows);
  }
}
