import * as THREE from 'three';
import { FireAndSmoke } from '../../world/street/FireAndSmoke';
import { board, daylight, flat, garden, glassLight, leadedGlass, lit, neon, onyx, painted, painting, poolFloor, prayerClock, roseGlass, roundel, worshipScreen } from '../real/HallPictures';
import { dress, litNow, litRoom, type LitRoom } from '../real/LitRoom';
import { roofView } from '../real/RoofView';
import { streetWindow } from '../real/RoomShell';
import { EventClock } from './LiveEvents';

/**
 * The churches, the mosque, the Eko Grand's lobby and the Ivory Rooftop. All that stands still in them, and the light on it, was
 * made beforehand (tools/rooms/baked); what is put in here is what is written, what moves, and what is seen through their windows.
 * Each stands where its plain shapes in PlaceSpecs and Worship say; those are taken away once these are here.
 */
const HALF = Math.PI / 2;
/** How far inside a room's edge the face of its wall is */
const FACE = 0.24;
const SIDES = [-1, 1] as const;
const sans = 'Inter, Arial, sans-serif';

/** The low wall along the front, kept under the sills of the windows that look over it */
function underSills(room: THREE.Object3D, sill: number): void {
  const low = room.getObjectByName('low front wall');
  if (low) low.scale.y = (sill - 0.05) / 1.2;
}

// ------------------------------------------------------------------ Redemption Cathedral (20 by 22)
export const CHANCEL = { half: 5.2, front: -6.8, back: -10.7 };
function cathedral(room: THREE.Object3D, file: LitRoom): THREE.Object3D[] {
  const { inside, over } = dress(room, file, 0.55), wall = 10 - FACE, front = 11 - FACE, east = -front - 3.58;
  const glass = new THREE.Group();
  glass.name = 'church windows';
  for (const s of SIDES) [-6.7, -2.6, 1.4, 5.4].forEach((z, i) => glass.add(flat(glassLight(leadedGlass(i + (s > 0 ? 2 : 0))), 1.38, 3.42, s * (wall + 0.38), 2.94, z, -s * HALF)));
  glass.add(flat(glassLight(leadedGlass(2)), 1.54, 3.05, 0, 4.86, east, 0));
  for (const s of SIDES) glass.add(flat(glassLight(leadedGlass(s > 0 ? 1 : 3)), 1.19, 2.4, s * 2.05, 4.54, east, 0));
  inside.add(glass, flat(painted(board(['HYMNS', '12', '204', '87', '316'], { ground: '#3a2012', ink: '#f2e6c4', edge: '#c9982f', w: 200, h: 360, sizes: [38, 56, 56, 56, 56] })), 0.62, 1.12, wall - 0.4, 2.1, -4.6, -HALF));
  for (const x of [-7.6, -4.2, 4.2, 7.6]) over.add(flat(glassLight(leadedGlass(x > 0 ? 3 : 1)), 1.38, 3.42, x, 2.94, front + 0.38, Math.PI));
  over.add(flat(glassLight(roseGlass()), 3.16, 3.16, 0, 6.0, front + 0.36, Math.PI));
  over.add(flat(painted(board(['GO YE INTO ALL THE WORLD', 'Mark 16 : 15'], { ground: '#4a2c1a', ink: '#f0dca6', edge: '#c9982f', w: 640, h: 170 })), 2.4, 0.64, 0, 2.95, front - 0.02, Math.PI));
  return [inside, over];
}

// ------------------------------------------------------------------ Faith Arena (24 by 26)
/** The light of a lamp seen in the air of the hall */
function shafts(from: Array<[x: number, y: number, z: number, toX: number, toY: number, toZ: number, colour: number]>): THREE.Mesh {
  const at: number[] = [], tint: number[] = [], c = new THREE.Color();
  for (const [x, y, z, u, v, w, hex] of from) {
    c.set(hex).multiplyScalar(0.15);
    const a = new THREE.Vector3(x, y, z), b = new THREE.Vector3(u, v, w), d = b.clone().sub(a).normalize(), side = new THREE.Vector3(0, 0, 1).cross(d).normalize(), deep = d.clone().cross(side);
    for (const way of [side, deep]) for (const s of SIDES) {
      const p = a.clone().addScaledVector(way, s * 0.06), q = b.clone().addScaledVector(way, s * 0.62);
      at.push(...a.toArray(), ...p.toArray(), ...q.toArray(), ...a.toArray(), ...q.toArray(), ...b.toArray());
      tint.push(c.r, c.g, c.b, 0, 0, 0, 0, 0, 0, c.r, c.g, c.b, 0, 0, 0, c.r * 0.12, c.g * 0.12, c.b * 0.12);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
  const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  mesh.renderOrder = 3;
  mesh.name = 'light in the air';
  return mesh;
}
function arena(room: THREE.Object3D, file: LitRoom, name = 'FAITH ARENA'): THREE.Object3D[] {
  const { inside, over } = dress(room, file, 1), back = -13 + FACE, front = 13 - FACE;
  const screen = worshipScreen(10.2, 3.1, [name, 'Jesus is Lord over Ikeja']);
  screen.position.set(0, 2.62, back + 0.05);
  screen.name = 'great screen';
  inside.add(screen);
  const colours = [0x5a3cff, 0xff2a9a, 0x2a86ff, 0x9a34ff];
  over.add(shafts([...Array.from({ length: 8 }, (_, i): [number, number, number, number, number, number, number] => { const x = -5.6 + 1.6 * i; return [x, 4.75, -8.3, x * 0.8, 0.75, -9.5, colours[i % 4]]; }), ...SIDES.map((s): [number, number, number, number, number, number, number] => [s * 3.2, 6.2, -2.6, s * 2.9, 1.2, -9.2, 0x8f7c66])]));
  for (const [i, words] of [['SUNDAY SERVICES', '7 am   ·   9 am   ·   11 am', 'Children’s church opens with each'], ['FRIDAY NIGHT VIGIL', '9 pm till midnight', 'Midweek service, Wednesday 6 pm']].entries()) over.add(flat(painted(board(words, { ground: i ? '#4c1d6e' : '#16306e', ink: '#ffffff', edge: '#e0b64c', font: sans, w: 900, h: 250, sizes: [84, 50, 30] }), 0.85), 5.0, 1.39, i ? -4.2 : 4.2, 2.4, front - 0.02, Math.PI));
  over.add(flat(painted(board(['YOU ARE BLESSED', 'Go in peace. See you on Sunday'], { ground: '#14172a', ink: '#f2d58a', font: sans, w: 560, h: 130, sizes: [44, 26] }), 0.6), 2.0, 0.46, 0, 2.86, front - 0.02, Math.PI));
  return [inside, over];
}

// ------------------------------------------------------------------ The Central Mosque (20 by 18)
/** Where the ablution taps stand: their wall against the room's own */
export const WUDU = 8.36;
export const MOSQUE_COLUMNS: Array<[x: number, z: number]> = [-6.2, 6.2].flatMap((x) => [-7.4, -3.2, 1.0, 5.2].map((z): [number, number] => [x, z]));
function mosque(room: THREE.Object3D, file: LitRoom, name = 'LAGOS CENTRAL MOSQUE'): THREE.Object3D[] {
  const { inside, over } = dress(room, file, 0.45), wall = 10 - FACE, back = -9 + FACE, glow = (t: THREE.Texture) => painted(t, 0.5);
  for (const s of SIDES) for (const z of [-5.3, -1.1, 3.1]) inside.add(flat(daylight(), 1.5, 2.72, s * (wall + 0.33), 2.6, z, -s * HALF));
  underSills(room, 1.0);
  for (const x of [-7.9, -3.9, 3.9, 7.9]) over.add(flat(daylight(), 1.5, 2.96, x, 2.48, 9 - FACE + 0.33, Math.PI));
  for (const s of SIDES) inside.add(flat(glow(roundel(s > 0 ? 'الله' : 'محمد')), 1.0, 1.0, s * 2.62, 3.6, back + 0.03));
  over.add(flat(glow(board([name, 'Jumat prayers, Friday 1 pm'], { ground: '#0f4630', ink: '#f0cf7a', edge: '#d8ae4c', w: 768, h: 150 })), 2.3, 0.45, 0, 2.84, 9 - FACE - 0.01, Math.PI));
  const clock = prayerClock(() => EventClock.now().hour);
  clock.position.set(-4.7, 2.35, back + 0.05);
  inside.add(clock);
  return [inside, over];
}

// ------------------------------------------------------------------ The Eko Grand Hotel (24 by 20)
/** The lobby's plan: the plain shapes are set out by it, and the furniture after them */
export const LOBBY = {
  sofas: [[-6.1, -2.0, 0], [-6.1, 0.75, Math.PI]] as Array<[number, number, number]>, chairs: [[-8.35, -0.62, HALF], [-3.85, -0.62, -HALF]] as Array<[number, number, number]>, rug: [-6.1, -0.62] as [number, number],
  tables: [[-6, 3.3], [-9.5, 3.3], [-9.5, 6.4], [-6, 6.4], [-2.9, 5.0]] as Array<[number, number]>, buffet: [-7.4, 8.6] as [number, number], pool: [7.3, 5.3] as [number, number],
  columns: [[-2.3, -2.9], [2.3, -4.7], [-2.0, 2.9], [1.75, 3.1]] as Array<[number, number]>, bar: [5.9, -7.6, -9.76] as [number, number, number], palms: [[-11.2, 0.9], [-11.2, -4.6], [11.2, 2.2], [1.6, 9.2], [-1.6, 9.2], [11.2, 9.2]] as Array<[number, number]>, lift: [10.84, -7.5] as [number, number],
};
function lobby(room: THREE.Object3D, file: LitRoom): THREE.Object3D[] {
  const { inside, over } = dress(room, file, 0.85), back = -10 + FACE, wall = 12 - FACE, front = 10 - FACE, [px, pz] = LOBBY.pool;
  for (const x of [-7.9, -6.45, -3.55, -2.1]) inside.add(flat(lit(onyx()), 1.2, 2.9, x, 2.07, back + 0.085));
  inside.add(flat(painted(board(['EKO GRAND', 'HOTEL  ·  VICTORIA ISLAND'], { ground: '#2c1a0e', ink: '#e8c069', w: 560, h: 200 }), 0.45), 1.3, 0.48, -5, 2.62, back + 0.095));
  [-7.6, -1.9, 3.6, 7.4].forEach((z, i) => inside.add(flat(painted(painting(i % 3), 0.8), 1.64, 1.3, -wall + 0.115, 2.1, z, HALF)));
  inside.add(flat(painted(painting(1), 0.8), 1.64, 1.3, wall - 0.115, 2.1, -1.2, -HALF));
  for (const s of SIDES) over.add(flat(painted(painting(s > 0 ? 0 : 2), 0.8), 1.64, 1.3, s * 9.9, 2.1, front - 0.115, Math.PI));
  inside.add(flat(garden(), 7.9, 4.3, wall + 0.28, 2.2, 6.0, -HALF));
  underSills(room, 0.3);
  for (const s of SIDES) { const pane = streetWindow(new THREE.PlaneGeometry(5.3, 3.4)); pane.rotation.y = Math.PI; pane.position.set(s * 4.9, 1.95, front + 0.22); over.add(pane); }
  over.add(flat(painted(board(['EKO GRAND', 'Thank you for staying with us'], { ground: '#2c1a0e', ink: '#e8c069', edge: '#b98d3c', w: 560, h: 150 }), 0.45), 1.9, 0.51, 0, 2.9, front - 0.02, Math.PI));
  inside.add(flat(painted(poolFloor(), 0.5), 6, 3.6, px, 0.052, pz, 0, -HALF));
  const water = new THREE.Mesh(new THREE.PlaneGeometry(6, 3.6, 24, 14).rotateX(-HALF), new THREE.MeshStandardMaterial({ color: 0x66cfe0, roughness: 0.04, metalness: 0.15, transparent: true, opacity: 0.3 }));
  water.position.set(px, 0.3, pz);
  water.name = 'pool water';
  const at = water.geometry.getAttribute('position'), normal = water.geometry.getAttribute('normal');
  water.onBeforeRender = () => {
    const t = performance.now() / 1000;
    for (let i = 0; i < at.count; i++) { const x = at.getX(i), z = at.getZ(i); normal.setXYZ(i, 0.06 * Math.sin(x * 2.6 + t * 1.3) + 0.04 * Math.sin(z * 4.1 - t * 1.9), 1, 0.06 * Math.cos(z * 3.1 + t * 1.1) + 0.04 * Math.sin(x * 3.7 + t * 1.6)); }
    normal.needsUpdate = true;
  };
  inside.add(water);
  return [inside, over];
}

// ------------------------------------------------------------------ The Ivory Rooftop (20 by 18)
export const ROOF_SOFAS: Array<[x: number, z: number]> = [[-6, 0], [-2, 2], [2, 2], [6, 0]];
function rooftop(room: THREE.Object3D, file: LitRoom): THREE.Object3D[] {
  const { inside, over } = dress(room, file, 0.3), front = 9 - FACE;
  over.add(flat(neon('Ivory', '#ff8a5c'), 3.3, 1.1, 5.2, 2.6, front - 0.5, Math.PI), flat(neon('EKO FOR SHOW', '#ffcf7a', '600 84px Inter, Arial, sans-serif'), 3.6, 1.2, -5.2, 2.3, front - 0.12, Math.PI));
  // The fires on the tables move, as the suya grill's do
  inside.add(new FireAndSmoke(ROOF_SOFAS.flatMap(([x, z]) => [0.4, 1.7].map((yaw) => ({ x, y: 0.475, z: z - 1.1, long: 0.13, yaw, high: 0.46, smoke: 0 })))));
  return [roofView(10 - FACE + 0.06, -9 + FACE - 0.02, 7.2, 8.9), inside, over];
}

type Hall = (room: THREE.Object3D, file: LitRoom) => THREE.Object3D[];
const ALL: Record<string, [file: string, hall: Hall]> = {
  'redemption-cathedral': ['cathedral', cathedral], 'faith-arena': ['arena', arena], 'central-mosque': ['mosque', mosque], 'eko-grand-hotel': ['lobby', lobby], 'ivory-rooftop': ['rooftop', rooftop],
  // (built as the Lagos ones are)
  'abuja-ecumenical-centre': ['cathedral', cathedral], 'abuja-national-mosque': ['mosque', (room, file) => mosque(room, file, 'ABUJA NATIONAL MOSQUE')],
};
type Parts = Map<string, THREE.BufferGeometry>;
/** What is waited for on the way into a hall: its own file. Should that not come, its plain shapes stay */
export const hallKit = (key: string) => async (): Promise<Parts> => new Map((await litRoom(ALL[key][0])) ? [['lit', new THREE.BufferGeometry()]] : []);
export const HALLS: Record<string, (parts: Parts, room: THREE.Object3D) => THREE.Object3D[]> = Object.fromEntries(Object.entries(ALL).map(([key, [file, hall]]) => [key, (_: Parts, room: THREE.Object3D) => hall(room, litNow(file)!)]));
