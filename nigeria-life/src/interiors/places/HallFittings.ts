import * as THREE from 'three';
import { assemble, type Put } from '../real/RoomKit';
import { board, daylight, flat, garden, glassLight, leadedGlass, lit, neon, onyx, painted, painting, poolFloor, prayerCarpet, prayerClock, roseGlass, roundel, rug, starTiles, worshipScreen } from '../real/HallPictures';
import { roofView } from '../real/RoofView';
import { EventClock } from './LiveEvents';

/**
 * The churches, the mosque, the Eko Grand's lobby and the Ivory Rooftop, furnished (tools/rooms/halls.mjs). Each stands
 * where its plain shapes in PlaceSpecs and Worship say; those are taken away once these are here.
 */
type Parts = Map<string, THREE.BufferGeometry>;
const HALF = Math.PI / 2;
/** How far inside a room's edge the face of its wall is, and then a little */
const FACE = 0.24;

/** What hangs over people's heads goes and comes with the ceiling, so that it is not in the way of an eye above the room */
/** (and so does what is on the front wall, which is cut away for that eye) */
function overhead(parts: Parts, name: string, puts: Put[], front: THREE.Object3D[] = []): THREE.Group {
  const group = assemble(parts, name, puts);
  if (front.length) group.add(...front);
  group.name = 'room_overhead';
  return group;
}
const sides = (fn: (s: 1 | -1) => Put[]): Put[] => [...fn(-1), ...fn(1)];
const line = (from: number, step: number, n: number) => Array.from({ length: n }, (_, i) => from + i * step);

// ------------------------------------------------------------------ Redemption Cathedral (20 by 22)
export const CHANCEL = { half: 5.2, front: -6.8, back: -10.7 };
function cathedral(parts: Parts): THREE.Object3D[] {
  const bays = [-4.6, -0.6, 3.4, 7.4], windows = [-6.7, -2.6, 1.4, 5.4], wall = 10 - FACE, deep = CHANCEL.front - CHANCEL.back, door = 11 - FACE;
  const glass = new THREE.Group();
  glass.name = 'church windows';
  for (const s of [-1, 1]) windows.forEach((z, i) => glass.add(flat(glassLight(leadedGlass(i + (s > 0 ? 2 : 0))), 1.24, 3.1, s * wall, 2.66, z, -s * HALF)));
  for (const s of [-1, 1]) glass.add(flat(glassLight(leadedGlass(s > 0 ? 1 : 3)), 1.0, 2.5, s * 2.86, 3.3, -11 + FACE, 0));
  return [
    assemble(parts, 'pews', line(-3, 1.4, 6).flatMap((z) => [-4.3, 4.3].map((x): Put => ['pew', x, z]))),
    assemble(parts, 'chancel', [
      ['dais', 0, (CHANCEL.front + CHANCEL.back) / 2, 0, 0, [CHANCEL.half * 2, 1, deep]], ...[-1.5, -0.5, 0.5, 1.5].map((x): Put => ['chancelstep', x, CHANCEL.front]),
      ['carpet', 0, -8.35, 0, 0.75, [1.5, 1, 3.1]], ['altar', 0, -9.95, 0, 0.75], ['reredos', 0, -10.62, 0, 0.42, [1, 0.98, 1]], ['pulpit', 0, -7.25, 0, 0.75],
      ...[-3.3, -2.4, -1.5, 1.5, 2.4, 3.3].map((x): Put => ['choirstall', x, -9.05, 0, 0.75]), ...sides((s) => [['altarflowers', s * 1.85, -10.2, 0, 0.75], ['altarrail', s * 3.0, -7.0, 0, 0.75], ['altarrail', s * 4.4, -7.0, 0, 0.75, [0.95, 1, 1]]]),
    ]),
    // (what its glass is set in, and the sides of the chancel)
    assemble(parts, 'church stone', [
      ...sides((s) => [...windows.map((z): Put => ['lancet', s * (wall + 0.004), z, -s * HALF, 1.11]), ['lancet', s * 2.86, -11 + FACE - 0.004, 0, 2.05, 0.806]]),
      ...sides((s) => [...[2.53, 3.6, 4.67].map((x): Put => ['daispanel', s * x, CHANCEL.front, 0, 0, [1.067, 1, 1]]), ...line(CHANCEL.front - 0.4875, -0.975, 4).map((z): Put => ['daispanel', s * CHANCEL.half, z, s * HALF, 0, [0.975, 1, 1]])]),
    ]),
    assemble(parts, 'organ', [['organ', -6.8, -7.7], ['organpipes', -7.3, -10.58]]),
    assemble(parts, 'aisles', [
      ['carpet', 0, 2.3, 0, 0, [1.35, 1, 16.4]], ['candlestand', -8.6, -4.5, 0], ['offeringbox', 6, 7], ['font', -8.2, 8.4], ['noticetable', 7.9, 9.9, Math.PI],
      ...sides((s) => bays.map((z): Put => ['pilaster', s * (wall + 0.02), z, -s * HALF])),
    ]),
    overhead(parts, 'roof timbers', [
      ...bays.map((z): Put => ['rooftruss', 0, z]), ...[-2.6, 1.4, 5.4].flatMap((z): Put[] => [['lantern', -4.3, z, 0, 4.95], ['lantern', 4.3, z, 0.4, 4.95]]),
      ['banner', 5.75, -11 + FACE, 0, 4.4], ['banner', 7.0, -11 + FACE, 0, 4.4], ['rosestone', 0, door, Math.PI, 3.72], ...sides((s) => [['lancet', s * 8.45, door, Math.PI, 1.11]]),
    ], [
      flat(glassLight(roseGlass()), 2.02, 2.02, 0, 3.72, door - 0.006, Math.PI), ...[-1, 1].map((s) => flat(glassLight(leadedGlass(s > 0 ? 3 : 1)), 1.24, 3.1, s * 8.45, 2.66, door - 0.006, Math.PI)),
      ...[['SUNDAY WORSHIP', '8 am and 11 am'], ['GO YE INTO ALL THE WORLD', 'Mark 16 : 15']].map((words, i) => flat(painted(board(words, { ground: '#4a2c1a', ink: '#f0dca6', edge: '#c9982f', w: 640, h: 170 })), 2.9, 0.77, i ? -4.2 : 4.2, 3.3, door - 0.01, Math.PI)),
    ]),
    glass,
    flat(painted(board(['HYMNS', '12', '204', '87', '316'], { ground: '#3a2012', ink: '#f2e6c4', edge: '#c9982f', w: 200, h: 360, sizes: [38, 56, 56, 56, 56] })), 0.62, 1.12, wall - 0.3, 2.1, -4.6, -HALF),
  ];
}

// ------------------------------------------------------------------ Faith Arena (24 by 26)
function arena(parts: Parts, name = 'FAITH ARENA'): THREE.Object3D[] {
  const wall = 12 - FACE, back = -13 + FACE, panels = [-5.6, -2.6, 0.4, 3.4, 6.4];
  const screen = worshipScreen(10.2, 3.1, [name, 'Jesus is Lord over Ikeja']);
  screen.position.set(0, 2.62, back + 0.03);
  screen.name = 'great screen';
  return [
    assemble(parts, 'church chairs', line(-4, 1.4, 8).flatMap((z) => [-5.3, 5.3].map((x): Put => ['chairrow', x, z]))),
    assemble(parts, 'church stage', [
      ['stagebox', 0, -10, 0, 0, [14, 1, 4]], ...line(-6, 2, 7).map((x): Put => ['stageedge', x, -8]), ...sides((s) => [['stageedge', s * 7, -9, s * HALF], ['stageedge', s * 7, -11, s * HALF]]),
      ...[-3.5, -2.5, -1.5, -0.5, 0.5, 1.5, 2.5, 3.5, -4.6, 5.2].map((x): Put => ['goldchair', x, -11.25, 0, 0.75]),
      ['clearpulpit', 4.0, -8.6, 0, 0.75], ...[-2.2, 2.2].map((x): Put => ['wedge', x, -8.3, Math.PI, 0.75]),
      ...sides((s) => [['flowerstand', s * 7.5, -7.5, s], ['stack', s * 8.2, -9.3, 0, 0, 0.92]]),
    ]),
    assemble(parts, 'church band', [['drums', -5.8, -9.72, 0, 0.75], ['drumscreen', -5.8, -9.62, 0, 0.75], ['keyboard', 6.0, -9.6, 0, 0.75], ['amp', 6.5, -11.55, -0.15, 0.75], ['amp', -6.5, -11.55, 0.15, 0.75]]),
    assemble(parts, 'church desk', [['mixdesk', -6.5, 10.4], ['camera', -3.6, 10.2], ['tithedesk', 9, 9]]),
    assemble(parts, 'church walls', [
      ...sides((s) => panels.map((z): Put => ['acoustic', s * wall, z, -s * HALF, 0.55])), ...sides((s) => [-4.1, 1.9, 7.9].map((z): Put => ['aircon', s * wall, z, -s * HALF, 4.35])),
      ...[-1.6, 1.6].map((y): Put => ['ledframe', 0, back + 0.02, 0, 2.62 + y, [10.4, 2, 1]]), ...sides((s) => [['ledframe', s * 9, -11.76, 0, 4.15, [4.76, 33, 1]], ['ledframe', s * 9, -12.25, 0, 4.5, [0.1, 1, 7]]]),
      ['carpetblue', 0, 1.2, 0, 0, [1.4, 1, 17.6]], ['carpetblue', 0, -7.35, 0, 0, [13, 1, 1.0]],
    ]),
    overhead(parts, 'church rig', [
      ...[-8.3, -10.6].flatMap((z): Put[] => [['truss', -3.4, z, 0, 4.72, [0.74, 1, 1]], ['truss', 3.4, z, 0, 4.72, [0.74, 1, 1]], ...line(-5.6, 1.6, 8).map((x): Put => ['wash', x, z, x, 4.58])]),
      ...sides((s) => [['linearray', s * 6.05, -7.75, 0, 4.86, 0.8]]), ...sides((s) => [['acoustic', s * 9.5, 13 - FACE, Math.PI, 0.55]]), ['aircon', 9.5, 13 - FACE, Math.PI, 4.35], ['aircon', -9.5, 13 - FACE, Math.PI, 4.35],
    ], [
      // (cloth banners over the windows, and the word over the door to go out with)
      ...[['SUNDAY SERVICES', '7 am   ·   9 am   ·   11 am', 'Children’s church opens with each'], ['FRIDAY NIGHT VIGIL', '9 pm till midnight', 'Midweek service, Wednesday 6 pm']].map((words, i) => flat(painted(board(words, { ground: i ? '#4c1d6e' : '#16306e', ink: '#ffffff', edge: '#e0b64c', font: 'Inter, Arial, sans-serif', w: 900, h: 250, sizes: [84, 50, 30] }), 0.85), 5.0, 1.39, i ? -4.2 : 4.2, 3.55, 13 - FACE - 0.01, Math.PI)),
      flat(painted(board(['YOU ARE BLESSED', 'Go in peace. See you on Sunday'], { ground: '#14172a', ink: '#f2d58a', font: 'Inter, Arial, sans-serif', w: 560, h: 130, sizes: [44, 26] }), 0.6), 2.0, 0.46, 0, 2.86, 13 - FACE - 0.01, Math.PI),
    ]),
    screen,
  ];
}

// ------------------------------------------------------------------ The Central Mosque (20 by 18)
/** Where the ablution taps stand: their wall against the room's own */
export const WUDU = 8.36;
export const MOSQUE_COLUMNS: Array<[x: number, z: number]> = [-6.2, 6.2].flatMap((x) => [-7.4, -3.2, 1.0, 5.2].map((z): [number, number] => [x, z]));
function mosque(parts: Parts, name = 'LAGOS CENTRAL MOSQUE'): THREE.Object3D[] {
  const wall = 10 - FACE, back = -9 + FACE, bays = [-5.3, -1.1, 3.1], [front, rear] = [5.6, -8.72];
  const walls = new THREE.Group();
  walls.name = 'mosque walls';
  // The carpet: thirteen across to each row's ten metres, its lines where the rows stand (z = -4.02 and every 1.4 m)
  const rug = prayerCarpet(), wide = 19.4;
  const carpet = new THREE.Mesh(new THREE.PlaneGeometry(wide, front - rear), painted(rug, 0.96));
  const uv = carpet.geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) { const x = (uv.getX(i) - 0.5) * wide, z = front - uv.getY(i) * (front - rear); uv.setXY(i, x / 0.75 + 0.5, (-3.98 - z) / 1.4); }
  carpet.rotation.x = -HALF;
  carpet.position.set(0, 0.014, (front + rear) / 2);
  walls.add(carpet);
  const tiled = (w: number, h: number, x: number, y: number, z: number, turn: number, size = 0.6) => {
    const mesh = flat(painted(starTiles(), 0.32), w, h, x, y, z, turn), at = mesh.geometry.getAttribute('uv');
    for (let i = 0; i < at.count; i++) at.setXY(i, ((at.getX(i) - 0.5) * w) / size, (at.getY(i) * h) / size);
    return mesh;
  };
  for (const s of [-1, 1]) {
    walls.add(tiled(17.5, 0.9, s * (wall + 0.012), 0.53, 0, -s * HALF));
    for (const z of bays) walls.add(flat(daylight(), 1.36, 2.0, s * (wall - 0.006), 2.25, z, -s * HALF));
    walls.add(flat(painted(roundel(s > 0 ? 'الله' : 'محمد'), 0.5), 0.96, 0.96, s * 2.55, 4.3, back));
  }
  for (const [x, w] of [[-5.55, 8.3], [4.45, 6.1]] as const) walls.add(tiled(w, 0.9, x, 0.53, back - 0.012, 0));
  // The tiles over the niche, round its arch
  const face = new THREE.Shape([[-1.25, 0], [1.25, 0], [1.25, 3.58], [-1.25, 3.58]].map(([x, y]) => new THREE.Vector2(x, y))), hole = new THREE.Path();
  hole.moveTo(-0.64, 0.01); hole.lineTo(-0.64, 2.1); hole.quadraticCurveTo(-0.56, 2.56, 0, 2.81); hole.quadraticCurveTo(0.56, 2.56, 0.64, 2.1); hole.lineTo(0.64, 0.01); hole.closePath();
  face.holes.push(hole);
  const over = new THREE.Mesh(new THREE.ShapeGeometry(face, 10), painted(starTiles(), 0.32)), map = over.geometry.getAttribute('uv');
  for (let i = 0; i < map.count; i++) map.setXY(i, map.getX(i) / 0.42, map.getY(i) / 0.42);
  over.position.set(0, 0, back + 0.43);
  walls.add(over, flat(painted(board([name, 'Jumat prayers, Friday 1 pm'], { ground: '#0f4630', ink: '#f0cf7a', edge: '#d8ae4c', w: 768, h: 150 }), 0.5), 3.5, 0.68, 0, 4.3, back));
  // (a band of it under the ceiling too, and on the wall with the door, up to the window sills)
  for (const s of [-1, 1]) walls.add(tiled(17.5, 0.42, s * (wall + 0.012), 4.68, 0, -s * HALF, 0.42), tiled(6.3, 0.42, s * 6.6, 4.68, back - 0.012, 0, 0.42));
  const entry = 9 - FACE, front2 = [tiled(19.4, 0.42, 0, 4.68, entry, Math.PI, 0.42), flat(painted(board(['KINDLY REMOVE YOUR SHOES', 'and switch off your phone'], { ground: '#0f4630', ink: '#f0cf7a', edge: '#d8ae4c', w: 640, h: 140, sizes: [44, 28] }), 0.5), 2.1, 0.46, 0, 2.84, entry, Math.PI)];
  for (const s of [-1, 1]) front2.push(tiled(6.15, 0.6, s * 4.13, 0.39, entry, Math.PI), tiled(2.5, 0.9, s * 8.47, 0.53, entry, Math.PI));
  const clock = prayerClock(() => EventClock.now().hour);
  clock.position.set(-4.7, 2.35, back + 0.05);
  walls.add(clock);
  return [
    walls,
    assemble(parts, 'prayer hall', [
      ['mihrabniche', 0, back], ['minbar', 2.6, -7.75, 0, 0, [0.95, 0.96, 1]], ['carpet', 0, -7.55, 0, 0.014, [1, 1, 1.7]], ['clockframe', -4.7, back], ...MOSQUE_COLUMNS.map(([x, z]): Put => ['mosquecolumn', x, z]),
      ['quranshelf', -8.6, back], ['quranshelf', -7.2, back], ['rehal', -8.3, -7.5, 0.3, 0.014], ['rehal', -7.4, -7.35, -0.2, 0.014], ['standfan', -5.3, -7.3, 0.7], ['standfan', 7.4, -6.2, -0.9],
      ...sides((s) => bays.map((z): Put => ['lattice', s * wall, z, -s * HALF, 1.2])),
    ]),
    assemble(parts, 'mosque door', [['wudu', -6.8, WUDU], ['donationbox', 5.5, 7.6], ['shoerack', wall, 7.5, -HALF], ['shoerack', wall - 0.02, 5.4, -HALF], ['shoesleft', 2.6, 6.5], ['shoesleft', -2.6, 6.4, 1.2], ['dispenser', 9.5, 3.9, -HALF]]),
    overhead(parts, 'mosque arches', [
      ...sides((s) => bays.map((z): Put => ['mosquearch', s * 6.2, z, HALF])), ['rosette', 0, -2.6, 0, 4.965], ['bigchandelier', 0, -2.6, 0, 4.96],
      ...[[-3.4, 1.6], [3.4, 1.6], [-3.4, -6], [3.4, -6], [-8.1, -1.1], [8.1, -1.1]].map(([x, z]): Put => ['ceilingfan', x, z, x, 4.97]),
    ], front2),
  ];
}

// ------------------------------------------------------------------ The Eko Grand Hotel (24 by 20)
/** The lobby's plan: the plain shapes are set out by it, and the furniture after them */
export const LOBBY = {
  sofas: [[-6.1, -2.0, 0], [-6.1, 0.75, Math.PI]] as Array<[number, number, number]>, chairs: [[-8.35, -0.62, HALF], [-3.85, -0.62, -HALF]] as Array<[number, number, number]>, rug: [-6.1, -0.62] as [number, number],
  tables: [[-6, 3.3], [-9.5, 3.3], [-9.5, 6.4], [-6, 6.4], [-2.9, 5.0]] as Array<[number, number]>, buffet: [-7.4, 8.6] as [number, number], pool: [7.3, 5.3] as [number, number],
  columns: [[-2.3, -2.9], [2.3, -4.7], [-2.0, 2.9], [1.75, 3.1]] as Array<[number, number]>, bar: [5.9, -7.6, -9.76] as [number, number, number], palms: [[-11.2, 0.9], [-11.2, -4.6], [11.2, 2.2], [1.6, 9.2], [-1.6, 9.2], [11.2, 9.2]] as Array<[number, number]>, lift: [10.84, -7.5] as [number, number],
};
function lobby(parts: Parts): THREE.Object3D[] {
  const back = -10 + FACE, [px, pz] = LOBBY.pool, [bx, bz, bw] = LOBBY.bar;
  const walls = new THREE.Group();
  walls.name = 'lobby walls';
  for (const x of [-7.9, -6.45, -3.55, -2.1]) walls.add(flat(lit(onyx()), 1.2, 2.7, x, 1.95, back + 0.075));
  walls.add(flat(painted(board(['EKO GRAND', 'HOTEL  ·  VICTORIA ISLAND'], { ground: '#2c1a0e', ink: '#e8c069', w: 560, h: 200 }), 0.45), 1.36, 0.5, -5, 2.62, back + 0.072));
  const wall = 12 - FACE, art = [-7.6, -1.9, 3.6, 7.4], panes = [3.2, 5.2, 7.2, 9.0];
  art.forEach((z, i) => walls.add(flat(painted(painting(i % 3), 0.8), 1.56, 1.24, -wall + 0.045, 2.1, z, HALF)));
  walls.add(flat(painted(painting(1), 0.8), 1.56, 1.24, wall - 0.045, 2.1, -1.2, -HALF));
  // The pool has the garden's light on it, through glass to the floor
  walls.add(flat(garden(), 7.8, 3.7, wall - 0.02, 2.33, 6.0, -HALF));
  const weave = flat(painted(rug(), 0.95), 5.3, 3.7, LOBBY.rug[0], 0.016, LOBBY.rug[1], 0, -HALF);
  walls.add(weave);
  walls.add(flat(painted(poolFloor(), 0.5), 6, 3.6, px, 0.052, pz, 0, -HALF));
  const water = new THREE.Mesh(new THREE.PlaneGeometry(6, 3.6, 24, 14).rotateX(-HALF), new THREE.MeshStandardMaterial({ color: 0x66cfe0, roughness: 0.04, metalness: 0.15, transparent: true, opacity: 0.3 }));
  water.position.set(px, 0.3, pz);
  water.name = 'pool water';
  const at = water.geometry.getAttribute('position'), normal = water.geometry.getAttribute('normal');
  water.onBeforeRender = () => {
    const t = performance.now() / 1000;
    for (let i = 0; i < at.count; i++) { const x = at.getX(i), z = at.getZ(i); normal.setXYZ(i, 0.06 * Math.sin(x * 2.6 + t * 1.3) + 0.04 * Math.sin(z * 4.1 - t * 1.9), 1, 0.06 * Math.cos(z * 3.1 + t * 1.1) + 0.04 * Math.sin(x * 3.7 + t * 1.6)); }
    normal.needsUpdate = true;
  };
  const line2 = [-1.2, 1.2];
  return [
    walls, water,
    assemble(parts, 'reception', [['receptiondesk', -5, -6], ...[-7.9, -6.45, -5, -3.55, -2.1].map((x): Put => ['onyx', x, back, 0, 0.5]), ...[-9, -1.1].map((x): Put => ['queue', x, -4.9]), ['papers', -8.7, -2.6, HALF, 0.768, [1, 0.6, 1]], ['desk', -8.7, -3.1, HALF], ['computer', -8.66, -3.5, HALF, 0.768]]),
    assemble(parts, 'lounge', [
      ...LOBBY.sofas.map(([x, z, t], i): Put => [i ? 'lobbysofa2' : 'lobbysofa', x, z, t]), ...LOBBY.chairs.map(([x, z, t]): Put => ['tubchair', x, z, t]), ['gloss', ...LOBBY.rug], ['papers', LOBBY.rug[0] - 0.1, LOBBY.rug[1], 0.5, 0.44, [1, 0.3, 1]],
      ['flowertable', 0, 0.2], ...LOBBY.palms.map(([x, z], i): Put => ['palm', x, z, i * 1.3]), ...LOBBY.columns.map(([x, z]): Put => ['hotelcolumn', x, z]),
      ['carpet', 0, 5.6, 0, 0, [1.6, 1, 7.4]], ['podium', 2.5, 8.3, -HALF], ['luggagetrolley', 8.7, -4.9, 0.25],
    ]),
    assemble(parts, 'restaurant', [...LOBBY.tables.map(([x, z]): Put => ['dining', x, z]), ['buffet', ...LOBBY.buffet]]),
    assemble(parts, 'lobby bar', [...line2.flatMap((x): Put[] => [['barfront', bx + x, bz], ['barback', bx + x, bw]]), ['barthings', bx + 0.9, bz, 0, 1.1], ...[-1.7, -0.6, 0.6, 1.7].map((x): Put => ['barstool', bx + x, bz + 0.95])]),
    assemble(parts, 'lobby panels', [...art.flatMap((z): Put[] => [['wallframe', -wall, z, HALF], ['artframe', -wall, z, HALF, 2.1]]), ['wallframe', wall, -1.2, -HALF], ['artframe', wall, -1.2, -HALF, 2.1], ...panes.map((z): Put => ['bigpane', wall - 0.06, z, -HALF])]),
    assemble(parts, 'lifts', [['liftcase', LOBBY.lift[0], LOBBY.lift[1], -HALF]]),
    assemble(parts, 'pool', [
      ...line(px - 3.5, 2, 4).flatMap((x): Put[] => line(pz - 2.5, 1, 7).map((z): Put => ['decking', x + 0.5, z])), ['poolbasin', px, pz, 0, 0.03],
      ...[5.0, 7.0, 9.0].map((x): Put => ['lounger', x, 9.0, Math.PI, 0.03]), ['towelcart', 11.1, 7.3, -HALF, 0],
    ]),
    overhead(parts, 'lobby lights', [['crystal', 0, 0.2, 0, 4.96], ['crystal', -7.5, 4.9, 0, 4.96, 0.62], ...[-1.5, 0, 1.5].map((x): Put => ['pendant', bx + x, bz, 0, 4.9]), ...sides((s) => [['wallframe', s * 9.55, 10 - FACE, Math.PI], ['artframe', s * 9.55, 10 - FACE, Math.PI, 2.1]])], [
      ...[-1, 1].map((s) => flat(painted(painting(s > 0 ? 0 : 2), 0.8), 1.56, 1.24, s * 9.55, 2.1, 10 - FACE - 0.045, Math.PI)),
      flat(painted(board(['EKO GRAND', 'Thank you for staying with us'], { ground: '#2c1a0e', ink: '#e8c069', edge: '#b98d3c', w: 560, h: 150 }), 0.45), 1.9, 0.51, 0, 2.86, 10 - FACE - 0.01, Math.PI),
    ]),
  ];
}

// ------------------------------------------------------------------ The Ivory Rooftop (20 by 18)
export const ROOF_SOFAS: Array<[x: number, z: number]> = [[-6, 0], [-2, 2], [2, 2], [6, 0]];
function rooftop(parts: Parts): THREE.Object3D[] {
  const back = -9 + FACE, wall = 10 - FACE;
  return [
    roofView(wall - 0.02, back + 0.02, 7.2, 8.7),
    assemble(parts, 'roof edge', [
      ...line(-8.7, 2, 8).map((x): Put => ['bigpane', x, back + 0.06]), ...sides((s) => line(-7.6, 2, 8).map((z): Put => ['bigpane', s * (wall - 0.06), z, -s * HALF])),
      ...sides((s) => [-6.8, -4.6, 3.4, 5.6].map((z): Put => ['hedge', s * (wall - 0.34), z, -s * HALF])), ...[-7.9, -5.7].map((x): Put => ['hedge', x, back + 0.36]),
    ]),
    assemble(parts, 'roof deck', line(-9, 2, 10).flatMap((x) => line(-7.9, 1, 17).map((z): Put => ['deckboards', x, z]))),
    assemble(parts, 'roof bar', [...[-1, 0, 1].flatMap((i): Put[] => [['barfront', i * 2.66, -6, 0, 0, [1.11, 1, 1]], ['skybar', i * 2.66, -8.2, 0, 0, [1.11, 1, 1]]]), ['barthings', 2.2, -6, 0, 1.1], ['barthings', -2.4, -6, 0, 1.1], ...[-3.1, -2.0, 2.0, 3.1].map((x): Put => ['barstool', x, -5.1])]),
    assemble(parts, 'roof seats', [...ROOF_SOFAS.flatMap(([x, z], i): Put[] => [['roofsofa', x, z, Math.PI], ['firetable', x, z - 1.1], [i % 2 ? 'smallchops' : 'service', x + (i % 2 ? 0.27 : 0), z - 1.1 + (i % 2 ? 0 : 0.24), x, 0.44, 0.7]]), ['palm', -8.9, 1.4], ['palm', 9.0, 1.5, 2], ['palm', -4.4, 3.4, 1]]),
    assemble(parts, 'roof floor', [['decks', 7, -4, 0, 0, [0.62, 1, 1]], ['stack', 9.0, -5.2, -0.5, 0, 0.72], ['stack', 5.1, -5.3, 0.3, 0, 0.72], ['litfloor', 5, -1.9, 0, 0.03, [0.7, 1, 0.7]]]),
    overhead(parts, 'roof lights', [...[-6.5, -4.4, -1.2, 2.0, 5.2].flatMap((z): Put[] => [-3, 3].map((x): Put => ['festoon', x * 1.5, z, 0, 4.75, [1.5, 1, 1]])), ...[-3, -1, 1, 3].map((x): Put => ['pendant', x, -6, 0, 4.9]), ...sides((s) => [2.2, 4.2, 6.2, 8.2].map((x): Put => [s > 0 ? 'greenwall' : 'slatwall', s * x, 9 - FACE, Math.PI, 0.35]))], [
      flat(neon('Ivory', '#ff8a5c'), 3.3, 1.1, 5.2, 2.15, 9 - FACE - 0.26, Math.PI), flat(neon('EKO FOR SHOW', '#ffcf7a', '600 84px Inter, Arial, sans-serif'), 3.6, 1.2, -5.2, 2.1, 9 - FACE - 0.14, Math.PI),
    ]),
  ];
}

export const HALLS: Record<string, (parts: Parts) => THREE.Object3D[]> = {
  'redemption-cathedral': cathedral, 'faith-arena': arena, 'central-mosque': mosque, 'eko-grand-hotel': lobby, 'ivory-rooftop': rooftop,
  // (built as the Lagos ones are)
  'abuja-ecumenical-centre': cathedral, 'abuja-national-mosque': (parts) => mosque(parts, 'ABUJA NATIONAL MOSQUE'),
};
