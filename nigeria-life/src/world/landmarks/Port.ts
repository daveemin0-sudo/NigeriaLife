import * as THREE from 'three';
import { Builder, signBoard } from '../kit/ArchKit';
import { clickBox, figure, Route, type Landmark, type LandmarkHost } from './Landmark';
import { RENDER_LAYERS } from '../../interiors/InteriorTypes';
import { Bodies } from '../Bodies';
import { Employment } from '../../jobs/Employment';
import { createHandWork } from '../../jobs/HandWork';
import { HumanMeshBuilder, type HumanConfig } from '../../graphics/HumanMeshBuilder';
import { BOX_H, ContainerStacks, LIVERIES, containerMaterial, containerMesh, craneDetail, crateMaterial, yardTruck } from './PortKit';
import { PortLife, SHIP_HALF, bowName, loadDeck, type Alongside, type Lorry } from './PortLife';
import { PortLights } from './PortLights';
import type { Rect } from '../plan/CityPlan';

/**
 * A container port: a quay with a cargo ship alongside, gantry cranes that lift boxes off
 * it, a yard of stacked containers with a tractor going round, a shed, an office and a gate.
 * What moves and works in it besides is in PortLife.ts.
 * By the gate is a loading bay where a lorry waits to be loaded by hand. That is a job: the
 * foreman takes hands on, and each lorry loaded is paid at the rate of the grade reached.
 *
 * Everything is measured from the middle of the site. The water is to the west and the
 * gate is in the east fence.
 */

const HALF_X = 42.5;
const HALF_Z = 36;
/** Where the land stops and the water starts */
const QUAY_X = -16.5;
/** The gate in the east fence */
const GATE_FROM = -33;
const GATE_TO = -23;
const GATE_Z = (GATE_FROM + GATE_TO) / 2;
/** The lane the lorry stands in to be loaded, and the one it comes in by */
const BAY_Z = -22;
const INBOUND_Z = -30;
const BAY_X = 23;

const CRATES = 3;
/** The crane works the bay under it: her middle is set down so that it does */
const SHIP: Alongside = { x: QUAY_X - 0.75 - SHIP_HALF, z: 1.2, turn: 0 };
/** How high a lorry's bed is */
const BED = 1.44;


function seeded(start: number): () => number {
  let seed = start;
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

/** A flat-bed lorry, built round the middle of its length with its cab toward +x. */
function flatbed(): THREE.Group {
  return new Builder()
    .box(0x374151, 7.2, 0.3, 2.3, -0.3, 0.75, 0)
    .box(0x78716c, 5.4, 0.3, 2.4, -1.3, BED - 0.3, 0)
    .box(0x0b7a43, 1.9, 2.1, 2.3, 2.45, 0.75, 0)
    .box(0x93c5fd, 0.1, 0.8, 1.9, 3.42, 1.8, 0)
    .box(0x111827, 0.9, 0.9, 2.5, 2.3, 0, 0)
    .box(0x111827, 0.9, 0.9, 2.5, -2.4, 0, 0)
    .box(0x111827, 0.9, 0.9, 2.5, -3.4, 0, 0)
    .build('flatbed lorry');
}

export interface PortOptions {
  id: string;
  name: string;
  /** The middle of the site */
  x: number;
  z: number;
  ship: string;
  /** Ground outside where the lorries wait for their turn (in the city's own measure) */
  lorryPark: Rect;
}

export function createPort(options: PortOptions): Landmark {
  const site = { x: options.x, z: options.z };
  // It is worked out with the water to its west and the gate in the east; at Apapa the harbour is on the east, so it is all set down turned round
  const at = (x: number, z: number) => new THREE.Vector3(site.x - x, 0, site.z - z);
  const random = seeded(2718);
  const b = new Builder();

  // --- Ground: water, the quay and the yard -------------------------------------------------
  const landWidth = HALF_X - QUAY_X;
  // The sea is not built here: it is one sheet of real water from the quay out past the city's edge (below)
  b.ground(0x8f8f8b, landWidth, HALF_Z * 2, QUAY_X + landWidth / 2, 0.02, 0);
  // The quay's edge: nobody walks off it onto the water or into the ship (only a gangway would take them aboard)
  b.box(0xa8a29e, 1.4, 0.5, HALF_Z * 2, QUAY_X + 0.7, 0, 0, { solid: true }).box(0x8f8b82, 0.6, 3, HALF_Z * 2, QUAY_X + 0.3, -3, 0);
  b.ground(0xfacc15, 0.3, HALF_Z * 2, QUAY_X + 2, 0.03, 0);
  for (let z = -HALF_Z + 4; z < HALF_Z; z += 8) b.cylinder(0x1f2937, 0.3, 0.7, QUAY_X + 0.7, 0.5, z, { topRadius: 0.4 });
  for (const x of [-13.5, -5.5]) b.ground(0x44403c, 0.3, 62, x, 0.03, 4);
  // The road in from the gate, and the ground the lorries turn on
  b.ground(0x3f3f46, HALF_X - 5, 15, (HALF_X + 5) / 2, 0.03, -25.5);
  for (let x = 8; x < HALF_X - 2; x += 5) b.ground(0xf8fafc, 2.4, 0.16, x, 0.04, -26);
  b.ground(0xfacc15, 9, 0.2, BAY_X - 0.6, 0.04, BAY_Z + 1.6).ground(0xfacc15, 9, 0.2, BAY_X - 0.6, 0.04, BAY_Z - 1.6);

  // --- The two gantry cranes ----------------------------------------------------------------
  const CRANE = 0x1d4ed8;
  const BOOM_Y = 21;
  const craneAt = [2, 23];
  for (const zc of craneAt) {
    for (const x of [-13.5, -5.5]) {
      for (const dz of [-5, 5]) b.box(CRANE, 0.9, 20, 0.9, x, 0, zc + dz, { solid: true });
      b.box(CRANE, 0.7, 0.7, 10.9, x, 4.6, zc).box(CRANE, 0.7, 0.7, 10.9, x, 13, zc);
    }
    for (const dz of [-5, 5]) b.box(CRANE, 8.9, 1, 0.9, -9.5, 19.5, zc + dz);
    // The girder out over the ship, and its back end over the yard
    b.box(0xfacc15, 40, 1.3, 1.5, -16, BOOM_Y - 0.6, zc).box(0xfacc15, 40, 0.2, 2.6, -16, BOOM_Y - 0.9, zc);
    b.box(0xe5e7eb, 6, 3, 4.4, -3, BOOM_Y + 0.7, zc).windows(3, 1, 5, BOOM_Y + 1.4, 1.8, -3, zc + 2.22, 0, 'glass');
    b.box(CRANE, 0.6, 9, 0.6, -9.5, BOOM_Y + 0.7, zc);
    b.box(CRANE, 25.8, 0.16, 0.16, -21.75, BOOM_Y + 5.1, zc, { roll: 0.316 }).box(CRANE, 15.5, 0.16, 0.16, -3.2, BOOM_Y + 5.1, zc, { roll: -0.62 });
    b.box(0xdc2626, 0.3, 0.3, 0.3, -9.5, BOOM_Y + 9.7, zc, { glow: true });
    craneDetail(b, [-13.5, -5.5], zc, BOOM_Y, CRANE);
  }
  // The second crane is at rest, its trolley parked over the quay
  b.box(0x374151, 2.4, 0.8, 2.2, -9.5, BOOM_Y - 1.9, craneAt[1]).box(0x111827, 0.1, 5, 0.1, -9.5, BOOM_Y - 6.9, craneAt[1]).box(0xfacc15, 2.6, 0.3, 6.3, -9.5, BOOM_Y - 7.2, craneAt[1]);

  // --- The container yard -------------------------------------------------------------------
  const yardStacks = new ContainerStacks();
  for (const blockX of [2, 11, 20]) {
    for (let row = 0; row < 6; row++) {
      for (const dx of [-1.3, 1.3]) {
        const high = random() < 0.12 ? 0 : 1 + Math.floor(random() * 4);
        const z = -12 + 3.05 + row * 6.35;
        for (let level = 0; level < high; level++) yardStacks.put(Math.floor(random() * LIVERIES.length), blockX + dx, level * BOX_H, z);
      }
    }
    b.occupy(blockX - 2.55, blockX + 2.55, -12, 26.1, BOX_H * 2);
  }

  // Two stacks with room to work between them: the reach stacker's (one box stays under each)
  const stackA = { x: 40.8, z: 2 };
  const stackB = { x: 28.7, z: 14.5 };
  yardStacks.put(2, stackA.x, 0, stackA.z).put(7, stackB.x, 0, stackB.z, Math.PI / 2);
  for (const z of [-4.4, 8.4]) for (let level = 0; level < 3; level++) if (z < 0 || level < 2) yardStacks.put(Math.floor(random() * LIVERIES.length), stackA.x, level * BOX_H, z);
  b.occupy(stackA.x - 1.3, stackA.x + 1.3, -7.5, 11.5, BOX_H * 2).occupy(stackB.x - 3.1, stackB.x + 3.1, stackB.z - 1.25, stackB.z + 1.25, BOX_H);

  // --- The shed and the office --------------------------------------------------------------
  const shed = { x: 31.5, z: 26 };
  b.box(0xd4d4d8, 16, 6, 12, shed.x, 0, shed.z, { solid: true });
  b.box(0x64748b, 16.8, 0.25, 6.9, shed.x, 6.85, shed.z - 3.1, { pitch: -0.3 }).box(0x64748b, 16.8, 0.25, 6.9, shed.x, 6.85, shed.z + 3.1, { pitch: 0.3 });
  for (const end of [-8, 8]) b.box(0xd4d4d8, 0.3, 0.95, 8, shed.x + end, 6, shed.z).box(0xd4d4d8, 0.3, 0.8, 4, shed.x + end, 6.95, shed.z);
  for (const dz of [-4, 0, 4]) b.box(0x334155, 0.14, 4.2, 3.2, shed.x - 8.02, 0, shed.z + dz);
  const office = { x: 34.5, z: -11 };
  b.box(0xe7e5e4, 10, 10.5, 9, office.x, 0, office.z, { solid: true }).box(0x0b7a43, 10.4, 0.6, 9.4, office.x, 10.5, office.z);
  b.windows(4, 3, 9.4, 0.6, 9.6, office.x, office.z - 4.52, Math.PI, 'glass').windows(4, 3, 9.4, 0.6, 9.6, office.x, office.z + 4.52, 0, 'glass');
  b.windows(4, 3, 8.4, 0.6, 9.6, office.x - 5.02, office.z, -Math.PI / 2, 'glass');
  b.box(0x1f2937, 1.6, 2.3, 0.14, office.x, 0, office.z - 4.54);

  // --- The fence and the gate ---------------------------------------------------------------
  const FENCE = 0x475569;
  b.box(FENCE, landWidth, 2.6, 0.25, QUAY_X + landWidth / 2, 0, -HALF_Z + 0.2, { solid: true }).box(FENCE, landWidth, 2.6, 0.25, QUAY_X + landWidth / 2, 0, HALF_Z - 0.2, { solid: true });
  const northFence = GATE_FROM + HALF_Z;
  const southFence = HALF_Z - GATE_TO;
  b.box(FENCE, 0.25, 2.6, northFence, HALF_X - 0.2, 0, -HALF_Z + northFence / 2, { solid: true });
  b.box(FENCE, 0.25, 2.6, southFence, HALF_X - 0.2, 0, GATE_TO + southFence / 2, { solid: true });
  for (const z of [GATE_FROM - 0.5, GATE_TO + 0.5]) b.box(0xe5e7eb, 1, 5.8, 1, HALF_X - 0.2, 0, z, { solid: true });
  b.box(0x0b7a43, 1, 1.3, GATE_TO - GATE_FROM + 2, HALF_X - 0.2, 5.8, GATE_Z);
  b.box(0xf1f5f9, 3, 2.8, 3, HALF_X - 3, 0, GATE_TO + 2.6, { solid: true }).box(0x1f2937, 3.5, 0.2, 3.5, HALF_X - 3, 2.8, GATE_TO + 2.6);
  b.box(0xfef9c3, 0.1, 0.9, 1.8, HALF_X - 4.52, 1.2, GATE_TO + 2.6, { glow: true });
  // The barriers' posts (their arms move: below)
  for (const z of [GATE_FROM + 0.4, GATE_TO - 0.4]) b.box(0xf1f5f9, 0.3, 1.1, 0.3, HALF_X - 1.6, 0, z);
  // Tall lamps over the yard
  const masts: Array<[number, number, number]> = [[-3, -30, 17], [-3, 32, 17], [24.3, 8, 17]];
  for (const [x, z] of masts) {
    b.cylinder(0x94a3b8, 0.3, 17, x, 0, z, { topRadius: 0.18, solid: true }).box(0xfff7c2, 2.6, 0.5, 1.2, x, 17, z, { glow: true });
  }
  // General cargo landed by the north end of the quay: rice on pallets under a net, drums, coils of wire rope
  for (const [x, z, high] of [[-13.6, -32, 3], [-13.6, -29.6, 2], [-12, -33.4, 2], [4.2, -33.2, 2], [4.2, -31.2, 1], [5.8, -33.2, 1]] as const) {
    for (let k = 0; k < high; k++) b.box(0x8a6a44, 1.2, 0.12, 1.1, x, k * 1.14, z).box(k % 2 ? 0xcfc7b0 : 0xd9d2be, 1.1, 1.02, 1.02, x, 0.12 + k * 1.14, z, { solid: k === 0 });
  }
  for (let i = 0; i < 9; i++) b.cylinder([0x1d4e89, 0x8f2f22, 0x2e6b46][i % 3], 0.29, 0.88, -15 + 0.62 * (i % 3), 0, -25.4 + Math.floor(i / 3) * 0.62, { solid: true });
  for (const z of [-20.6, -19]) b.tube(0x4a4c4f, 0.62, 0.62, 0.9, -14.4, 0.78, z, { sides: 16 }).tube(0x8a6a44, 0.78, 0.78, 0.08, -14.88, 0.78, z, { sides: 16 }).tube(0x8a6a44, 0.78, 0.78, 0.08, -13.92, 0.78, z, { sides: 16 });
  // Her lines, bow and stern, slack to the bollards
  const line = (a: [number, number, number], c: [number, number, number]) => b.shape(0xb9a888, new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(...a), new THREE.Vector3((a[0] + c[0]) / 2, Math.min(a[1], c[1]) + (a[1] - c[1]) * 0.22, (a[2] + c[2]) / 2), new THREE.Vector3(...c)), 8, 0.06, 5), 0, 0, 0);
  for (const [x, y, z, to] of [[4.4, 6.9, 43, 28], [3.4, 7, 45.5, 36], [6.6, 5.6, -54.6, -28], [6, 5.6, -54.6, -36]] as const) line([SHIP.x + x, y, SHIP.z + z], [QUAY_X + 0.7, 0.95, to]);

  // --- Outside, the lorry park on Creek Road: beaten earth, oil, and lorries that have been here for days ---
  const park = { minX: site.x - options.lorryPark.maxX, maxX: site.x - options.lorryPark.minX, minZ: site.z - options.lorryPark.maxZ, maxZ: site.z - options.lorryPark.minZ };
  b.ground(0x8d7a62, park.maxX - park.minX, park.maxZ - park.minZ, (park.minX + park.maxX) / 2, 0.02, (park.minZ + park.maxZ) / 2);
  const waiting: Lorry[] = [];
  for (let i = 0, x = park.minX + 5; x < park.maxX - 3; i++, x += 4.4 + random() * 0.7) {
    // (a gap here and there where one has been called in)
    if (i % 6 === 4) { x += 1.5; continue; }
    // Nose to the road, all of them ready to go
    const yaw = (random() - 0.5) * 0.09;
    const z = park.maxZ - 7.6 - random() * 1.4;
    waiting.push({ x, z, yaw });
    b.ground(0x3d3630, 1.2 + random(), 2 + random(), x + (random() - 0.5) * 0.6, 0.035, z + 3 + random());
    b.occupy(x - 1.35, x + 1.35, z - 7, z + 5.8, 3);
    // What they are waiting with: most have an empty to give back, on the back of the bed or all along it
    // (a long one fills the bed from the tail to the back of the cab)
    const [long, back] = ([[1.62, 1.85], [1, 3.75], null, [1.62, 1.85], [1, 3.75], [1.62, 1.85]] as const)[i % 6] ?? [0, 0];
    if (long) yardStacks.put(Math.floor(random() * LIVERIES.length), x - Math.sin(yaw) * back, BED - 0.08, z - Math.cos(yaw) * back, yaw, long);
  }

  // Two old lamps at the back of it
  for (const x of [park.minX + 24, park.minX + 74]) {
    b.cylinder(0x8b8f90, 0.16, 9, x, 0, park.minZ + 1.6, { topRadius: 0.1, solid: true }).box(0xfff0c4, 1.3, 0.16, 0.5, x, 9, park.minZ + 2, { glow: true });
    masts.push([x, park.minZ + 2, 9]);
  }

  // The harbour is not walked on
  b.occupy(QUAY_X - 24, QUAY_X, -HALF_Z, HALF_Z, 1);

  // The pallet the crates wait on
  const pallet = { x: 13, z: -19.5 };
  for (const dz of [-0.48, 0, 0.48]) b.box(0x7d5a36, 2.6, 0.1, 0.1, pallet.x, 0, pallet.z + dz);
  for (let k = 0; k < 11; k++) b.box(k % 3 ? 0x9a7448 : 0x8a6640, 0.17, 0.04, 1.1, pallet.x - 1.2 + k * 0.24, 0.1, pallet.z);
  // The second crane's switch box, that the engineers have open
  b.box(0x8f9698, 0.3, 0.9, 0.62, -4.9, 0.85, 18).box(0x1b1d20, 0.03, 0.74, 0.48, -4.74, 0.93, 18).box(0x8f9698, 0.05, 0.86, 0.6, -4.52, 0.87, 17.5, { yaw: 1.2 });

  const group = b.build(options.id);
  group.position.set(site.x, 0, site.z);
  group.rotation.y = Math.PI;
  // (the ship's deck boxes are added to the same stacks below, before they are drawn)
  // Working here is a job, with a record of its own
  const jobs = Employment.get();
  const employer = jobs.employer(options.id);
  const rate = () => jobs.grade(options.id)?.pay ?? employer?.grades[0].pay ?? 0;
  const effort = employer?.energy ?? 30;

  const gateSign = signBoard([options.name.toUpperCase(), 'Container Terminal  ·  Gate 1'], 10.6, 1.7, '#0b3d24');
  gateSign.position.set(HALF_X + 0.34, 6.45, GATE_Z);
  gateSign.rotation.y = Math.PI / 2;
  const officeSign = signBoard(['TERMINAL OFFICE'], 6, 0.8, '#0b3d24');
  officeSign.position.set(office.x, 9.9, office.z - 4.6);
  officeSign.rotation.y = Math.PI;
  const shedSign = signBoard(['SHED 4  ·  GENERAL CARGO'], 9, 0.9, '#1f2937');
  shedSign.position.set(shed.x - 8.1, 5.2, shed.z);
  shedSign.rotation.y = -Math.PI / 2;
  const guard = figure(0x1e3a8a, 0x111827, 0x5b3a1e, 0x111827);
  // By his hut, looking to the road
  guard.position.set(HALF_X - 2.9, 0, GATE_TO + 0.55);
  guard.rotation.y = 2.5;
  const foreman = figure(0xf97316, 0x1f2937, 0x6b4226, 0xfacc15);
  foreman.position.set(pallet.x + 3.4, 0, pallet.z + 1.2);
  foreman.rotation.y = Math.PI;
  group.add(gateSign, officeSign, shedSign, guard, foreman);
  // Dock workers in hi-vis vests and helmets, walking the quay and the yard
  const worker = (look: Partial<HumanConfig>): THREE.Group => {
    const holder = new THREE.Group();
    const rig = HumanMeshBuilder.createHuman({ gender: 'male', username: '', lod: 'street', outfit: 'mechanic_overalls', outfitColor: 0xf97316, trousersColor: 0x1e3a8a, hairstyle: 'short_crop', ...look });
    rig.nameTag.visible = false;
    holder.add(rig.group);
    group.add(holder);
    return holder;
  };
  // (each keeps to his own strip, clear of the stacks and of where the tractor swings)
  const dockers = [
    { body: worker({}), route: new Route([[-7.1, -13], [-7.1, 27], [-7.1, -13]]), speed: 1.2, at: 0 },
    { body: worker({ outfitColor: 0xfacc15, skinTone: '#4a2c1d' }), route: new Route([[-1.6, 27], [-1.6, -13], [-1.6, 27]]), speed: 1.1, at: 40 },
    { body: worker({ outfit: 'casual_tee', outfitColor: 0xf97316, skinTone: '#6b4226' }), route: new Route([[-14.9, -8], [-14.9, 24], [-14.9, -8]]), speed: 0.9, at: 0 },
  ];

  // --- The gate's barriers: down across the way, lifted for a lorry coming or going ----------
  const barriers = [GATE_FROM + 0.4, GATE_TO - 0.4].map((z) => {
    const toward = z < GATE_Z ? 1 : -1;
    const arm = new Builder().box(0xdc2626, 0.12, 0.12, 4.4, 0, -0.06, toward * 2.2);
    for (let k = 0; k < 3; k++) arm.box(0xf8fafc, 0.13, 0.13, 0.4, 0, -0.065, toward * (0.9 + k * 1.2));
    const pivot = arm.build('barrier arm');
    pivot.position.set(HALF_X - 1.6, 1.15, z);
    group.add(pivot);
    return { pivot, toward, lift: 0 };
  });

  // --- The ship ----------------------------------------------------------------------------
  // Alongside, and another out in the harbour waiting for the berth
  const outside: Alongside = { x: -196, z: -58, turn: 0.32 };
  loadDeck(yardStacks, SHIP, seeded(911), 4);
  loadDeck(yardStacks, outside, seeded(377), null);
  // Her name on both sides of the bow, and on the stern with where she is registered
  group.add(bowName(options.ship, SHIP));
  const stern = signBoard([options.ship, 'LAGOS'], 8, 2, '#1d3550', '#f8fafc');
  stern.position.set(SHIP.x, 3.7, SHIP.z - 57.05);
  stern.rotation.set(0.2, Math.PI, 0, 'YXZ');
  group.add(stern);
  // Every container in the yard and on deck: one batch per line
  const stacks = yardStacks.build('containers');
  group.add(stacks);
  // When they are drawn, the port is in sight
  let seen = 0;
  const eye = new THREE.Vector3();
  for (const o of stacks.children) (o as THREE.Mesh).onBeforeRender = (_r, _s, camera) => { seen = 1; group.worldToLocal(eye.setFromMatrixPosition(camera.matrixWorld)); };

  // --- The working crane: a trolley that fetches boxes off the ship -------------------------
  const zc = craneAt[0];
  const trolley = new Builder().box(0x374151, 2.4, 0.8, 2.2, 0, 0, 0).box(0x93c5fd, 1.2, 1.2, 1.4, 0, -1.2, 1.6).build('crane trolley');
  trolley.position.set(-9.5, BOOM_Y - 1.9, zc);
  const cable = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1, 0.12), new THREE.MeshStandardMaterial({ color: 0x111827 }));
  cable.userData.surface = true;
  const spreader = new Builder().box(0xfacc15, 2.6, 0.3, 6.3, 0, 0, 0).build('spreader');
  // A shipping container hangs under the spreader, a different line's each lift
  const lifted = containerMesh(0);
  lifted.position.y = -BOX_H;
  spreader.add(lifted);
  let livery = 0;
  group.add(trolley, cable, spreader);
  /** Over the stack on the ship nearest the quay */
  const shipSide = SHIP.x + 1.5 * 2.62;
  const quaySide = -9.5;
  const HIGH = 16;
  const ON_SHIP = 5.15 + BOX_H * 2;
  /** Set down on the tractor's trailer: the box rests on it, never let go in the air */
  const ON_TRAILER = BED - 0.08 + BOX_H;
  const CRANE_CYCLE = 34;

  // --- The yard tractor --------------------------------------------------------------------
  const tractor = new THREE.Group();
  tractor.name = 'yard tractor';
  const plain = yardTruck();
  plain.userData.stand = true;
  tractor.add(plain);
  // It waits between the crane's legs for each box, takes it round the back of the yard to the stacks, and comes back
  const underCrane: [number, number] = [quaySide, craneAt[0] + 3.6];
  const round = new Route([underCrane, [quaySide, 29.6], [6.5, 29.6], [6.5, -14.6], [quaySide, -14.6]], true);
  const carried = containerMesh(0);
  carried.position.set(-3.6, BED - 0.08, 0);
  carried.rotation.y = Math.PI / 2;
  carried.visible = false;
  tractor.add(carried);
  group.add(tractor);
  let cycle = -1;

  // --- The loading bay ---------------------------------------------------------------------
  const lorry = new THREE.Group();
  lorry.name = 'flatbed lorry';
  const plainLorry = flatbed();
  plainLorry.userData.stand = true;
  lorry.add(plainLorry);
  lorry.position.set(BAY_X, 0, BAY_Z);
  group.add(lorry);
  const wayOut = new Route([[BAY_X, BAY_Z], [32, BAY_Z], [38, GATE_Z + 1.5], [HALF_X + 34, GATE_Z + 1.5]]);
  const wayIn = new Route([[HALF_X + 34, GATE_Z - 0.4], [HALF_X - 4, GATE_Z - 0.6], [34, INBOUND_Z], [12, INBOUND_Z], [9.2, INBOUND_Z + 1.2], [8, -26], [9.2, BAY_Z - 1.2], [12, BAY_Z], [BAY_X, BAY_Z]]);
  const crateShape = new THREE.BoxGeometry(0.56, 0.5, 0.56);
  const crateLook = crateMaterial();
  const crates: THREE.Mesh[] = [];
  const onPallet = (index: number) => new THREE.Vector3(pallet.x + (index - 1) * 0.72, 0.39, pallet.z);
  /** Where each crate goes on the lorry's bed, measured on the lorry */
  const onBed = (index: number) => new THREE.Vector3(-3 + index * 0.9, BED + 0.25, 0);
  const streetLayer = (object: THREE.Object3D) => object.traverse((child) => child.layers.set(RENDER_LAYERS.STREET));
  for (let i = 0; i < CRATES; i++) {
    const crate = new THREE.Mesh(crateShape, crateLook);
    crate.castShadow = true;
    crate.userData.surface = true;
    crates.push(crate);
  }
  const putCratesBack = (host?: LandmarkHost) => {
    if (host && crates.includes(host.actor.carried as THREE.Mesh)) host.actor.letGo();
    crates.forEach((crate, index) => {
      crate.removeFromParent();
      group.add(crate);
      crate.position.copy(onPallet(index));
      crate.rotation.set(0, 0, 0);
      streetLayer(crate);
    });
  };
  putCratesBack();

  type Bay = 'ready' | 'loading' | 'leaving' | 'away' | 'arriving';
  let bay: Bay = 'ready';
  let bayClock = 0;

  const loading = createHandWork({
    // Work done a piece at a time (a lorry, a course of blocks), each taken on its own
    shiftPieces: 0,
    employerId: options.id,
    name: 'load the lorry',
    words: {
      boss: 'Foreman Sunday',
      theBoss: 'the foreman',
      says: 'Foreman',
      role: `Loading bay, ${options.name}`,
      offer: 'We take hands on by the lorry',
      ready: 'The lorry is at the bay.',
      piece: 'load',
      done: 'loaded',
    },
    count: CRATES,
    lift: (i) => ({
      stand: at(onPallet(i).x, pallet.z - 1),
      face: Math.PI,
      take: (actor) => {
        crates[i].removeFromParent();
        actor.carry(crates[i]);
      },
    }),
    set: (i) => ({
      stand: at(BAY_X + onBed(i).x, BAY_Z + 1.85),
      face: 0,
      put: (actor) => {
        actor.letGo();
        lorry.add(crates[i]);
        crates[i].position.copy(onBed(i));
        streetLayer(crates[i]);
      },
    }),
    cannotStart: () => (bay !== 'ready' ? 'Foreman: "That one is full. Wait for the next lorry."' : null),
    began: () => { bay = 'loading'; },
    ended: (paid, host) => {
      if (paid) {
        bay = 'leaving';
        bayClock = 0;
        return;
      }
      // Walked away, or too tired to finish: the crates go back and nothing is paid
      putCratesBack(host);
      bay = 'ready';
    },
  });

  const foremanBox = clickBox(1.2, 2, 1.2);
  foremanBox.position.set(foreman.position.x, 1, foreman.position.z);
  group.add(foremanBox);
  const foremanId = `${options.id}-foreman`;

  const bayBox = clickBox(16, 3.4, 5);
  bayBox.position.set((pallet.x + BAY_X) / 2 + 1, 1.7, BAY_Z + 1);
  const gateBox = clickBox(3, 6, GATE_TO - GATE_FROM + 2);
  gateBox.position.set(HALF_X - 0.2, 3, GATE_Z);
  group.add(bayBox, gateBox);

  // --- What goes on round it ---------------------------------------------------------------
  const life = new PortLife({
    id: options.id, group, ships: [SHIP, outside], tug: { x: -150, z: -40 }, lorries: waiting, bay: lorry, yardTruck: tractor,
    stackA, stackB, forklift: { from: [-9.9, -32], to: [0.6, -32] },
  });
  life.place(-5.05, 1.05, -3.35);
  // Engineers at the second crane's switch box, a welder at the foot of the first, a clerk counting boxes
  life.person('Engineer Bolaji', { outfitColor: 0xf97316, trousersColor: 0x1e3a8a, hatColor: 0xf8fafc } as Partial<HumanConfig>, -4.5, 18.4, -Math.PI / 2, 'reach');
  life.person('Engineer Ngozi', { gender: 'female', outfitColor: 0xf97316, trousersColor: 0x1f2937, skinTone: '#5e3a22' }, -3.4, 17, -2.2, 'talk');
  life.person('Welder', { outfit: 'mechanic_overalls', outfitColor: 0x1f3b73, skinTone: '#3f2718' }, -4.35, -3.7, -1.1, 'reach');
  life.person('Tally clerk', { outfitColor: 0xfacc15, trousersColor: 0x334155, skinTone: '#5e3a22' }, -5.6, -9.4, -1.4, 'talk');
  // Two lashing the boxes on her deck, an officer out on the wing of the bridge
  life.person('Lasher', { outfitColor: 0xf97316 }, SHIP.x + 8.1, SHIP.z + 10.9, -1.9, 'reach', 5.12);
  life.person('Lasher', { outfitColor: 0xfacc15, skinTone: '#3f2718' }, SHIP.x + 8.1, SHIP.z - 3.4, -1.3, 'reach', 5.12);
  life.person('Second mate', { outfit: 'casual_tee', outfitColor: 0xf1f5f9, trousersColor: 0x111827, hat: undefined, skinTone: '#8a5a3a' }, SHIP.x + 7.7, SHIP.z - 35.4, 1.2, 'rest', 21.14);
  life.driver({ skinTone: '#3f2718' });
  // Hands by the rice, and the drivers outside: talking, one with his head in an engine
  life.person('Docker', { outfitColor: 0xfacc15, trousersColor: 0x44403c }, 2.7, -34.3, -0.6, 'reach');
  const [first, , third] = waiting;
  life.person('Driver', { outfit: 'casual_tee', outfitColor: 0x7c5a3a, trousersColor: 0x3f3f46, hat: undefined }, first.x + 2.2, first.z + 6.2, 0.9, 'talk');
  life.person('Motor boy', { outfit: 'casual_tee', outfitColor: 0x3f7a52, trousersColor: 0x1f2937, hat: undefined, skinTone: '#3f2718' }, first.x + 3.3, first.z + 6.9, -2.2, 'rest');
  life.person('Mechanic', { outfit: 'mechanic_overalls', outfitColor: 0x374151, hat: undefined }, third.x - 0.3, third.z + 6.5, Math.PI, 'reach');

  const lights = new PortLights({
    group, ships: [SHIP, outside], masts, cranes: { z: craneAt, legsX: [-13.5, -5.5], boomY: BOOM_Y }, gate: { x: HALF_X, z: GATE_Z }, shed, bay: { x: BAY_X, z: BAY_Z },
    lorries: [lorry, tractor], stacker: life.stacker, forklift: life.lift, tug: life.tug,
  });

  // The machines take up room: nobody walks or drives through them
  const machine = (o: THREE.Object3D, turn: number, ahead: number, halfWidth: number, halfLength: number) => {
    const yaw = o.rotation.y + Math.PI + turn;
    return { x: site.x - o.position.x + Math.sin(yaw) * ahead, z: site.z - o.position.z + Math.cos(yaw) * ahead, yaw, halfWidth, halfLength };
  };
  Bodies.add({
    cars: (x, z, range, out) => {
      if (Math.abs(x - site.x) > HALF_X + 45 + range || Math.abs(z - site.z) > HALF_Z + 8 + range) return;
      for (let o: THREE.Object3D | null = group; o; o = o.parent) if (!o.visible) return;
      const along = [machine(tractor, Math.PI / 2, -0.65, 1.25, 6.3)];
      if (lorry.visible) along.push(machine(lorry, Math.PI / 2, -0.65, 1.25, 6.3));
      if (life.stacker.visible) along.push(machine(life.stacker, 0, -0.55, 1.9, 4.3));
      if (life.stacker.visible && life.carriesLow) along.push(machine(life.stacker, 0, 7.4, 3.05, 1.22));
      if (life.lift.visible) along.push(machine(life.lift, 0, 0.45, 0.62, 1.75));
      for (const m of along) if (Math.abs(m.x - x) <= range + 7 && Math.abs(m.z - z) <= range + 7) out.push(m);
    },
  });

  let time = 0;
  /** The crane's and the tractor's own clock: it stands still while they wait */
  let work = 0;
  const who = new THREE.Vector3();
  /** How many seconds more the lorry at the bay waits for someone in its way, on this run */
  let lorryPatience = 12;
  const standsBefore = (o: THREE.Object3D, p: THREE.Vector3): boolean => {
    const [dx, dz, c, s] = [p.x - o.position.x, p.z - o.position.z, Math.cos(o.rotation.y), Math.sin(o.rotation.y)];
    const ahead = dx * c - dz * s;
    return ahead > 0 && ahead < 10 && Math.abs(dx * s + dz * c) < 1.7;
  };
  const bayId = `${options.id}-loading-bay`;

  return {
    id: options.id,
    name: options.name,
    zone: { minX: site.x - HALF_X - 0.5, maxX: site.x - QUAY_X, minZ: site.z - HALF_Z, maxZ: site.z + HALF_Z },
    group,
    obstructions: b.obstructions(options.name, 0, 0).map((o) => ({ ...o, minX: site.x - o.maxX, maxX: site.x - o.minX, minZ: site.z - o.maxZ, maxZ: site.z - o.minZ })),
    interactive: [
      {
        mesh: gateBox,
        id: options.id,
        name: options.name,
        category: 'Seaport',
        description: `The container terminal. The ${options.ship} is alongside and being unloaded. The foreman at the loading bay, just inside the gate, takes hands on.`,
        interactionPoint: at(HALF_X + 1.6, GATE_Z),
      },
      {
        mesh: bayBox,
        id: bayId,
        name: 'Loading bay',
        category: 'Seaport · Work',
        description: `Carry ${CRATES} crates from the pallet to the lorry. Paid when the last one is on, at the rate of your grade, and it takes ${effort}% of your energy. For those the foreman has taken on.`,
        interactionPoint: at(pallet.x, pallet.z - 1.6),
      },
      {
        mesh: foremanBox,
        id: foremanId,
        name: 'Foreman Sunday',
        category: 'Seaport · Work',
        description: `Runs the loading bay. He takes hands on: ${loading.terms()}.`,
        interactionPoint: at(foreman.position.x, foreman.position.z - 1.3),
      },
    ],
    actions: {
      [options.id]: {
        label: () => '🚢 Ask at the gate about work',
        run: (host) => host.say(jobs.isEmployed(options.id) ? 'Guard: "Morning. The bay is straight in, on your left."' : 'Guard: "They want hands at the loading bay. See the foreman: straight in, on your left."', 'info'),
      },
      [foremanId]: {
        label: () => loading.bossLabel(),
        run: (host) => loading.askBoss(host),
      },
      [bayId]: {
        label: () => {
          if (!jobs.isEmployed(options.id)) return '📦 Hands wanted: ask the foreman';
          if (bay === 'ready') return `📦 Load the lorry: ${CRATES} crates (₦${rate().toLocaleString()})`;
          if (bay === 'loading') return `📦 Loading: ${loading.setDown} of ${CRATES} on`;
          return '🚚 The next lorry is on its way';
        },
        run: (host) => loading.start(host),
      },
    },
    doors: [{ name: `Gate of ${options.name}`, x: site.x - HALF_X - 1.6, z: site.z - GATE_Z }],
    update(delta, _hour, player) {
      time += delta;
      // Someone standing in its way, on foot or in a car: the tractor stops for them, and the crane with it
      if (player) who.set(site.x - player.x, 0, site.z - player.z);
      if (!player || !standsBefore(tractor, who)) work += delta;
      seen = Math.max(0, seen - delta * 0.5);
      life.update(delta, seen > 0, eye, player && who);
      // The crane: up off the ship with a box, across, down onto the waiting tractor, and back empty
      const u = (work % CRANE_CYCLE) / CRANE_CYCLE;
      const thisCycle = Math.floor(work / CRANE_CYCLE);
      if (thisCycle !== cycle) {
        // A new box off the ship, of whatever colour comes next
        cycle = thisCycle;
        livery = (cycle * 5 + 3) % LIVERIES.length;
        lifted.material = containerMaterial(livery);
      }
      // The tractor: under the crane from when the box comes over until it is on, then round the yard
      // Driving from u 0.6 round to u 0.35 of the next cycle: 0 to 1 of the round, without a jump where the cycle turns over
      const drive = (u >= 0.6 ? u - 0.6 : u + 0.4) / 0.75;
      if (u >= 0.35 && u < 0.6) round.place(tractor, 0);
      else round.place(tractor, Math.min(1, drive) * round.length * 0.999);
      // On its trailer from the moment it is set down until it is taken off at the stacks at the back
      if (u >= 0.57 && u < 0.6) carried.material = containerMaterial(livery);
      const waiting = u >= 0.35 && u < 0.6;
      carried.visible = (u >= 0.57 && u < 0.6) || (!waiting && drive < 0.55);
      for (const d of dockers) d.route.place(d.body, (d.at + time * d.speed) % d.route.length);
      const ease = (t: number) => t * t * (3 - 2 * t);
      const span = (from: number, to: number) => ease(Math.max(0, Math.min(1, (u - from) / (to - from))));
      let x = shipSide;
      let y = ON_SHIP;
      if (u < 0.15) y = ON_SHIP + (HIGH - ON_SHIP) * span(0, 0.15);
      else if (u < 0.4) { x = shipSide + (quaySide - shipSide) * span(0.15, 0.4); y = HIGH; }
      else if (u < 0.55) { x = quaySide; y = HIGH + (ON_TRAILER - HIGH) * span(0.4, 0.55); }
      else if (u < 0.6) { x = quaySide; y = ON_TRAILER; }
      else if (u < 0.7) { x = quaySide; y = ON_TRAILER + (HIGH - ON_TRAILER) * span(0.6, 0.7); }
      else if (u < 0.9) { x = quaySide + (shipSide - quaySide) * span(0.7, 0.9); y = HIGH; }
      else y = HIGH + (ON_SHIP - HIGH) * span(0.9, 1);
      lifted.visible = u < 0.57;
      trolley.position.x = x;
      spreader.position.set(x, y, zc);
      const drop = trolley.position.y - 0.4 - y;
      cable.position.set(x, y + drop / 2, zc);
      cable.scale.y = Math.max(0.1, drop);

      // The barriers lift while a lorry is at the gate, and come down behind it
      const atGate = lorry.visible && Math.abs(lorry.position.x - (HALF_X - 1.6)) < 11;
      for (const bar of barriers) {
        bar.lift += ((atGate ? 1 : 0) - bar.lift) * Math.min(1, delta * 2.5);
        bar.pivot.rotation.x = -bar.toward * bar.lift * 1.35;
      }

      // The lorry: away when loaded, and another in its place a while later
      // (it waits for whoever is in its way as well, though not for ever: then it noses on, and they step aside)
      const held = bay !== 'away' && !!player && lorryPatience > 0 && standsBefore(lorry, who);
      if (held) lorryPatience -= delta;
      if (bay === 'leaving') {
        if (!held) bayClock += delta;
        wayOut.place(lorry, bayClock * 6);
        if (bayClock * 6 >= wayOut.length) {
          bay = 'away';
          bayClock = 0;
          lorry.visible = false;
          putCratesBack();
        }
      } else if (bay === 'away') {
        bayClock += delta;
        if (bayClock > 20) {
          bay = 'arriving';
          bayClock = 0;
          lorryPatience = 12;
          lorry.visible = true;
          lorry.rotation.y = Math.PI;
        }
      } else if (bay === 'arriving') {
        if (!held) bayClock += delta;
        wayIn.place(lorry, bayClock * 6);
        if (bayClock * 6 >= wayIn.length) {
          bay = 'ready';
          lorryPatience = 12;
          lorry.position.set(BAY_X, 0, BAY_Z);
          lorry.rotation.y = 0;
        }
      }
      lights.update(seen > 0);
    },
    status: () => ({
      bay,
      loaded: loading.setDown,
      paidRuns: loading.paid,
      employed: jobs.isEmployed(options.id),
      grade: jobs.grade(options.id)?.title ?? null,
      rate: rate(),
      loads: jobs.done(options.id),
      cratesOnLorry: crates.filter((crate) => crate.parent === lorry).length,
      lorry: { x: site.x - lorry.position.x, z: site.z - lorry.position.z, visible: lorry.visible },
      ship: options.ship,
    }),
  };
}
