import * as THREE from 'three';
import type { Builder } from '../kit/ArchKit';

/**
 * Parts that the places along the road are built from, shaped as the real things are: arched and pointed windows
 * with a stone surround, a pitched zinc roof with its gable ends, a portico, a two-storey family house, a lattice
 * mast. `facing` is the way a thing looks: 0 toward +z, π/2 toward +x (as Builder.picture has it).
 */

/** Dark enough to be read as a window: the photograph puts the room and its curtain behind it (street/real/Wear) */
export const PANE = 0x0a1322;
const TURN = Math.PI / 2;
/** The way a place on this side of the road looks at it */
export const toRoad = (side: number): number => -side * TURN;

/** A flat shape on a wall, given by its outline (x along the wall, y up from its foot) */
function onWall(b: Builder, hex: number, shape: THREE.Shape, x: number, y: number, z: number, facing: number, out: number): void {
  const g = new THREE.ShapeGeometry(shape, 6);
  g.rotateY(facing);
  b.shape(hex, g, x + Math.sin(facing) * out, y, z + Math.cos(facing) * out);
}

function arch(w: number, h: number, pointed: boolean): THREE.Shape {
  const s = new THREE.Shape();
  const r = w / 2;
  const up = h - (pointed ? w * 0.85 : r);
  s.moveTo(-r, 0).lineTo(r, 0).lineTo(r, up);
  if (pointed) s.quadraticCurveTo(r * 0.95, up + w * 0.55, 0, h).quadraticCurveTo(-r * 0.95, up + w * 0.55, -r, up);
  else s.absarc(0, up, r, 0, Math.PI, false);
  s.lineTo(-r, 0);
  return s;
}

/** An arched window (or door) with its surround standing out of the wall */
export function archedWindow(b: Builder, x: number, y: number, z: number, facing: number, w: number, h: number, stone: number, options: { pointed?: boolean; glass?: number; bars?: boolean } = {}): void {
  const pointed = options.pointed ?? false;
  onWall(b, stone, arch(w + 0.5, h + 0.3, pointed), x, y, z, facing, 0.05);
  onWall(b, options.glass ?? PANE, arch(w, h, pointed), x, y, z, facing, 0.08);
  if (options.bars === false) return;
  // Its bars, and the sill
  const [sx, cz] = [Math.sin(facing), Math.cos(facing)];
  const across = (width: number, height: number, up: number) => b.box(stone, Math.abs(cz) > 0.5 ? width : 0.07, height, Math.abs(cz) > 0.5 ? 0.07 : width, x + sx * 0.1, y + up, z + cz * 0.1, { solid: false });
  across(0.07, h - w * 0.15, 0);
  across(w, 0.07, h * 0.36);
  across(w, 0.07, h * 0.68);
  b.box(stone, Math.abs(cz) > 0.5 ? w + 0.7 : 0.3, 0.16, Math.abs(cz) > 0.5 ? 0.3 : w + 0.7, x + sx * 0.12, y - 0.16, z + cz * 0.12, { solid: false });
}

/** A square window with a frame round it and a hood over it */
export function framedWindow(b: Builder, x: number, y: number, z: number, facing: number, w: number, h: number, frame = 0xe7e5e4, hood = true): void {
  const g = new THREE.PlaneGeometry(w, h);
  g.rotateY(facing);
  const [sx, cz] = [Math.sin(facing), Math.cos(facing)];
  b.shape(PANE, g, x + sx * 0.03, y + h / 2, z + cz * 0.03);
  const bar = (width: number, height: number, along: number, up: number, deep = 0.09) => b.box(frame, Math.abs(cz) > 0.5 ? width : deep, height, Math.abs(cz) > 0.5 ? deep : width, x + sx * 0.05 + cz * along, y + up, z + cz * 0.05 + sx * along, { solid: false });
  bar(w + 0.16, 0.08, 0, h);
  bar(w + 0.16, 0.08, 0, -0.08);
  for (const side of [-1, 1]) bar(0.08, h, side * (w / 2 + 0.04), 0);
  bar(0.06, h, 0, 0);
  if (hood) bar(w + 0.5, 0.1, 0, h + 0.2, 0.7);
}

/** A row of framed windows along a face, `n` to each floor */
export function windowRow(b: Builder, x: number, z: number, facing: number, long: number, n: number, floors: number, storey: number, w = 1.5, h = 1.35, frame?: number, from = 0): void {
  const alongX = Math.abs(Math.cos(facing)) > 0.5;
  for (let f = from; f < floors; f++) for (let i = 0; i < n; i++) {
    const at = -long / 2 + ((i + 0.5) * long) / n;
    framedWindow(b, x + (alongX ? at : 0), f * storey + 1, z + (alongX ? 0 : at), facing, w, h, frame);
  }
}

/** A pitched roof over a rectangle, its ridge along z (or x), with the gable walls under it */
export function gable(b: Builder, roof: number, wall: number, x: number, y: number, z: number, w: number, d: number, rise: number, along: 'x' | 'z', eaves = 0.6): void {
  const [across, long] = along === 'z' ? [w, d] : [d, w];
  const half = across / 2 + eaves;
  const slope = Math.hypot(half, rise * (half / (across / 2)));
  const tilt = Math.atan2(rise, across / 2);
  for (const side of [-1, 1]) {
    // (a plane, seen from under as well, so it is given a little thickness)
    const t = new THREE.BoxGeometry(slope, 0.12, long + eaves * 2);
    t.rotateZ(-side * tilt);
    t.translate((side * half) / 2, rise - (rise * (half / (across / 2))) / 2, 0);
    if (along === 'x') t.rotateY(TURN);
    b.shape(roof, t, x, y, z);
  }
  const end = new THREE.Shape();
  end.moveTo(-across / 2, 0).lineTo(across / 2, 0).lineTo(0, rise);
  for (const side of [-1, 1]) {
    const g = new THREE.ShapeGeometry(end);
    if (along === 'z') { if (side < 0) g.rotateY(Math.PI); } else g.rotateY(side * TURN);
    b.shape(wall, g, x + (along === 'x' ? (side * long) / 2 : 0), y, z + (along === 'z' ? (side * long) / 2 : 0));
  }
  // The ridge cap
  b.box(roof, along === 'z' ? 0.35 : long + eaves * 2, 0.12, along === 'z' ? long + eaves * 2 : 0.35, x, y + rise - 0.02, z, { solid: false });
}

/** A portico: columns on their bases carrying a beam and a low pediment, standing in front of a face */
export function portico(b: Builder, stone: number, x: number, z: number, side: number, wide: number, high: number, columns: number, deep = 3): void {
  const front = x - side * deep;
  b.box(stone, deep + 0.6, 0.45, wide + 1, x - (side * deep) / 2, 0, z, { solid: false });
  for (let i = 0; i < columns; i++) {
    const at = z - wide / 2 + ((i + 0.5) * wide) / columns;
    b.cylinder(stone, 0.42, high - 1, front + side * 0.5, 0.45, at, { topRadius: 0.36, sides: 16, solid: false });
    b.box(stone, 1.1, 0.3, 1.1, front + side * 0.5, 0.45, at, { solid: false }).box(stone, 1.1, 0.3, 1.1, front + side * 0.5, high - 0.55, at, { solid: false });
  }
  b.box(stone, deep + 0.6, 0.9, wide + 0.8, x - (side * deep) / 2, high - 0.25, z, { solid: false });
  const tip = new THREE.Shape();
  tip.moveTo(-(wide + 0.8) / 2, 0).lineTo((wide + 0.8) / 2, 0).lineTo(0, wide * 0.16);
  const g = new THREE.ExtrudeGeometry(tip, { depth: deep + 0.4, bevelEnabled: false });
  g.translate(0, 0, -(deep + 0.4) / 2);
  g.rotateY(TURN);
  b.shape(stone, g, x - (side * deep) / 2, high + 0.65, z);
}

/** A family house of two storeys: windows with hoods, a balcony over the door, a pitched or a flat roof */
export function duplex(b: Builder, x: number, z: number, facing: number, wall: number, roof: number | null, n = 0): void {
  const size = 11;
  b.box(wall, size, 6.8, size, x, 0, z);
  const [sx, cz] = [Math.sin(facing), Math.cos(facing)];
  const at = (along: number, out: number): [number, number] => [x + sx * (size / 2 + out) + cz * along, z + cz * (size / 2 + out) - sx * along];
  const flat = (hex: number, long: number, high: number, deep: number, along: number, out: number, y: number) => {
    const [px, pz] = at(along, out);
    b.box(hex, Math.abs(cz) > 0.5 ? long : deep, high, Math.abs(cz) > 0.5 ? deep : long, px, y, pz, { solid: false });
  };
  // Round the house: windows on every face, the plinth, the band between the floors
  b.box(0x8d857a, size + 0.2, 0.5, size + 0.2, x, 0, z, { solid: false }).box(0xf4f1ea, size + 0.24, 0.24, size + 0.24, x, 3.4, z, { solid: false });
  for (let f = 0; f < 4; f++) {
    const turn = facing + f * TURN;
    const [ox, oz] = [Math.sin(turn) * (size / 2), Math.cos(turn) * (size / 2)];
    for (const floor of [0, 1]) for (const along of f === 0 && floor === 0 ? [-3.6] : [-3.4, 0, 3.4]) framedWindow(b, x + ox + Math.cos(turn) * along, 1.1 + floor * 3.4, z + oz - Math.sin(turn) * along, turn, along ? 1.6 : 1.1, 1.4, 0xf4f1ea, floor === 1 || f > 0);
  }
  // The porch: two columns, the balcony on them with its rail, the door behind
  flat(wall, 5.4, 0.22, 2.4, 1.6, 1.2, 3.3);
  for (const along of [-0.8, 4]) { const [px, pz] = at(along, 2.1); b.cylinder(0xf4f1ea, 0.2, 3.3, px, 0, pz, { sides: 12, solid: false }); }
  for (let i = 0; i <= 9; i++) flat(0xf4f1ea, 0.08, 0.85, 0.08, -0.95 + i * 0.57, 2.3, 3.5);
  flat(0xf4f1ea, 5.3, 0.1, 0.16, 1.6, 2.3, 4.35);
  flat(0x4a2c17, 1.5, 2.4, 0.1, 1.6, 0.05, 0.05);
  if (roof !== null) {
    // A hipped roof with deep eaves
    const g = new THREE.CylinderGeometry(1.6, 9.0, 2.7, 4, 1).toNonIndexed();
    g.rotateY(Math.PI / 4);
    g.computeVertexNormals();
    b.box(0xf4f1ea, size + 1.5, 0.22, size + 1.5, x, 6.8, z, { solid: false });
    b.shape(roof, g, x, 8.35, z);
  } else {
    b.box(wall, size + 0.3, 0.9, size + 0.3, x, 6.8, z, { solid: false }).box(0xf4f1ea, size + 0.6, 0.12, size + 0.6, x, 7.7, z, { solid: false });
  }
  // The water tank on its stand behind the house, as every compound has
  const [tx, tz] = at(n % 2 ? 4.2 : -4.2, -size - 1.2);
  for (const [dx, dz] of [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]]) b.box(0x6b7280, 0.09, 6.6, 0.09, tx + dx, 0, tz + dz, { solid: false });
  b.box(0x6b7280, 1.7, 0.1, 1.7, tx, 6.6, tz, { solid: false }).cylinder(0x15181d, 0.78, 1.5, tx, 6.7, tz, { sides: 14, solid: false }).cylinder(0x15181d, 0.3, 0.2, tx, 8.2, tz, { sides: 10, solid: false });
}

/** A steel lattice mast in its red and white bands, with a lamp at the top */
export function mast(b: Builder, x: number, z: number, from: number, high: number, wide = 2.2): void {
  const bays = Math.round(high / 3);
  const leg = (y: number) => (wide / 2) * (1 - 0.72 * (y / high));
  const strut = (hex: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number, thick: number) => {
    const [dx, dy, dz] = [bx - ax, by - ay, bz - az];
    const g = new THREE.BoxGeometry(thick, Math.hypot(dx, dy, dz), thick);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx, dy, dz).normalize()));
    b.shape(hex, g, x + (ax + bx) / 2, from + (ay + by) / 2, z + (az + bz) / 2);
  };
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (let i = 0; i < bays; i++) {
    const [y0, y1] = [(i * high) / bays, ((i + 1) * high) / bays];
    const hex = Math.floor((i * 7) / bays) % 2 ? 0xf1f1ee : 0xb3261e;
    const [r0, r1] = [leg(y0), leg(y1)];
    corners.forEach(([cx, cz], k) => {
      const [nx, nz] = corners[(k + 1) % 4];
      strut(hex, cx * r0, y0, cz * r0, cx * r1, y1, cz * r1, 0.13);
      if (i % 2) strut(hex, cx * r0, y0, cz * r0, nx * r1, y1, nz * r1, 0.06);
      else strut(hex, nx * r0, y0, nz * r0, cx * r1, y1, cz * r1, 0.06);
      strut(hex, cx * r1, y1, cz * r1, nx * r1, y1, nz * r1, 0.06);
    });
  }
  b.box(0xef4444, 0.4, 0.5, 0.4, x, from + high, z, { glow: true, solid: false });
}

/** An umbrella over a stall: a real one's eight panels, two colours turn about, on its pole */
export function umbrella(b: Builder, x: number, z: number, hex: number, other: number, radius = 1.5, high = 2.3, lean = 0): void {
  b.cylinder(0x4b5058, 0.03, high + 0.3, x, 0, z, { sides: 6, solid: false });
  for (let i = 0; i < 8; i++) {
    const [p, q] = [(i * Math.PI) / 4, ((i + 1) * Math.PI) / 4];
    const g = new THREE.BufferGeometry();
    const v = [0, 0.55, 0, Math.sin(p) * radius, 0, Math.cos(p) * radius, Math.sin(q) * radius, 0, Math.cos(q) * radius];
    const m = [((v[3] + v[6]) / 2) * 0.98, -0.12, ((v[5] + v[8]) / 2) * 0.98];
    g.setAttribute('position', new THREE.Float32BufferAttribute([...v, v[3], 0, v[5], ...m, v[6], 0, v[8]], 3));
    g.computeVertexNormals();
    g.rotateZ(lean);
    b.shape(i % 2 ? hex : other, g, x, high, z);
    // (and seen from under it)
    const under = g.clone();
    const at = under.getAttribute('position');
    for (let k = 0; k < at.count; k += 3) for (let c = 0; c < 3; c++) { const t = at.getComponent(k, c); at.setComponent(k, c, at.getComponent(k + 1, c)); at.setComponent(k + 1, c, t); }
    under.computeVertexNormals();
    b.shape(i % 2 ? hex : other, under, x, high - 0.02, z);
  }
}

/** A trader's table: planks on trestles, a cloth over the front of it */
export function table(b: Builder, x: number, z: number, w: number, d: number): void {
  for (let i = 0; i < 4; i++) b.box(i % 2 ? 0x8a6a42 : 0x7a5c38, w / 4 - 0.02, 0.05, d, x - w / 2 + ((i + 0.5) * w) / 4, 0.8, z, { solid: false });
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.box(0x6f5230, 0.07, 0.8, 0.07, x + dx * (w / 2 - 0.08), 0, z + dz * (d / 2 - 0.15), { solid: false });
  b.box(0x6f5230, 0.05, 0.05, d - 0.3, x, 0.3, z, { solid: false });
}

/** A moulded plastic chair, as every buka has: splayed legs, a seat, arms, a slatted back. It looks along `facing` */
export function plasticChair(b: Builder, x: number, z: number, facing: number, hex: number): void {
  const [sn, cs] = [Math.sin(facing), Math.cos(facing)];
  const part = (w: number, h: number, d: number, dx: number, y: number, dz: number, pitch = 0) => b.box(hex, w, h, d, x + dx * cs + dz * sn, y, z - dx * sn + dz * cs, { yaw: facing, pitch, solid: false });
  part(0.44, 0.035, 0.42, 0, 0.42, 0);
  for (const dx of [-0.2, 0.2]) {
    part(0.05, 0.42, 0.05, dx, 0, 0.18);
    part(0.05, 0.84, 0.05, dx, 0, -0.2);
    part(0.05, 0.03, 0.42, dx * 1.05, 0.63, 0);
    part(0.04, 0.22, 0.04, dx * 1.05, 0.42, 0.18);
  }
  for (const dx of [-0.13, -0.045, 0.045, 0.13]) part(0.05, 0.36, 0.025, dx, 0.46, -0.21, -0.12);
  part(0.44, 0.06, 0.03, 0, 0.8, -0.23);
}
