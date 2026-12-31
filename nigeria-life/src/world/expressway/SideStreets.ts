import * as THREE from 'three';
import { Builder, signBoard } from '../kit/ArchKit';
import type { LampSpot } from '../street/NightGlow';
import type { Obstruction } from '../plan/CityPlan';
import type { InteractiveObject } from '../World';
import type { Body } from '../density/CityFabric';
import { StreetStalls, lagosStallSells, type StallSpot } from '../street/StreetStalls';
import { PARK_IN } from '../density/StreetLayout';
import { PlaceActions } from '../../destinations/PlaceActions';
import { seededRandom } from '../../graphics/MeshBaker';
import { EXPRESS, SIDE_ROADS, SIDE_PLACES, SIDE_WALK, metresUp, sideFront } from './layout';

/**
 * Side streets off Ikorodu Road: Allen Avenue and Obafemi Awolowo Way, each its own carriageway
 * with pavements, lamps, shops and offices on both sides facing it, a green street sign at the
 * corner, and places along it to go into.
 */

const WALLS = [0xf1e4c8, 0xe7d3b3, 0xf5f5f4, 0xcbd5e1, 0xfde68a, 0xfed7aa, 0xbfdbfe, 0xbbf7d0, 0xfecaca];
const SIGNS = [0xdc2626, 0x16a34a, 0x2563eb, 0xf59e0b, 0x7c3aed, 0x0d9488, 0xdb2777];
const DRAW = 320;

/** What each place looks like from the street, and what its card says */
const PLACES: Record<string, { name: string; category: string; description: string; wall: number; sign: [string, string, string]; floors: number }> = {
  'bisi-salon': { name: "Mama Bisi's Hair & Beauty Salon", category: 'Salon & barber', description: 'Knotless braids, cornrows, nails and all the gist of Surulere.', wall: 0xfde68a, sign: ['MAMA BISI', 'Hair & beauty · Braids · Nails', '#be185d'], floors: 2 },
  'allen-salon': { name: 'Allen Hair & Barbing Salon', category: 'Salon & barber', description: 'Low cut, fade, braids, a manicure. Sit down and come out looking fresh.', wall: 0xfbcfe8, sign: ['ALLEN HAIR & BARBING', 'Braids · Fades · Nails', '#db2777'], floors: 1 },
  'allen-suya': { name: 'Mai Suya Spot', category: 'Suya', description: 'Suya off the grill with yaji and onions, and a cold drink, on the pavement under the lights.', wall: 0xfed7aa, sign: ['MAI SUYA SPOT', 'Suya · Kilishi · Cold drinks', '#b45309'], floors: 1 },
  'allen-bank': { name: 'Eko Commercial Bank, Allen', category: 'Bank', description: 'A branch with a banking hall and cash machines: deposits, withdrawals, accounts.', wall: 0xe2e8f0, sign: ['EKO COMMERCIAL BANK', 'Allen Avenue branch · ATM', '#1e3a8a'], floors: 3 },
  'awolowo-fashion': { name: 'Awolowo Way Fashion House', category: 'Tailor & fashion', description: 'Measured, cut and sewn: kaftans, agbada, Ankara dresses for owambe.', wall: 0xede9fe, sign: ['FASHION HOUSE', 'Bespoke · Agbada · Kaftan · Ankara', '#7c3aed'], floors: 2 },
  'awolowo-pharmacy': { name: 'Awolowo Way Pharmacy', category: 'Pharmacy', description: 'Medicines, a pharmacist to ask, and a blood pressure check.', wall: 0xdcfce7, sign: ['PHARMACY', 'Medicines · Checks · Advice', '#16a34a'], floors: 1 },
  'awolowo-school': { name: 'Ikeja Computer School', category: 'Training centre', description: 'Courses in coding, design and office skills, by the week.', wall: 0xdbeafe, sign: ['IKEJA COMPUTER SCHOOL', 'Coding · Design · Office skills', '#1d4ed8'], floors: 3 },
};

/** How far along a side street the nearest lamp on that pavement is (one every 25 m, the two sides in turn) */
function lampAt(e: number, d: number): number {
  const off = (((d - (e > 0 ? 12 : 0) - 12) % 25) + 25) % 25;
  return Math.min(off, 25 - off);
}

/** Cars standing half up on the kerbs of the side streets, for the traffic to draw with its own: never across a door people go in by, or against a lamp post */
export function sideParking(): Array<{ x: number; z: number; yaw: number; lift: number; roll: number }> {
  const out: Array<{ x: number; z: number; yaw: number; lift: number; roll: number }> = [];
  for (const road of SIDE_ROADS) {
    const rand = seededRandom(metresUp(road.z) + 19);
    const places = SIDE_PLACES.filter((p) => p.road === road.id);
    for (const e of [-1, 1]) for (let d = 15; d < road.length - 8; d += 6.2 + rand() * 1.6) {
      if (rand() < 0.3 || lampAt(e, d) < 2.9 || places.some((p) => p.side === e && Math.abs(p.at - d) < 5.2)) continue;
      const yaw = e > 0 ? Math.PI / 2 : -Math.PI / 2;
      out.push({ x: road.side * (EXPRESS.half + EXPRESS.walk + d), z: road.z + e * (road.half - PARK_IN), yaw, lift: 0.1, roll: Math.sign(e * -Math.sin(yaw)) * Math.atan2(0.2, 1.72) });
    }
  }
  return out;
}

export class SideStreets {
  public readonly group = new THREE.Group();
  public readonly obstructions: Array<Obstruction & { pole?: boolean }> = [];
  public readonly interactive: InteractiveObject[] = [];
  private readonly parts: Array<{ group: THREE.Group; z: number }> = [];
  /** The shops and houses down both sides, how the ground was laid, and what was drawn of both */
  public readonly bodies: Body[] = [];
  public readonly laid: Array<{ road: (typeof SIDE_ROADS)[number]; x0: number; x1: number; group: THREE.Group }> = [];
  public readonly drawn: THREE.Object3D[] = [];
  /** The heads of the lamps down both sides */
  public readonly lamps: LampSpot[] = [];

  /** Where people walk and stand along them */
  public readonly stalls: StallSpot[] = [];

  constructor() {
    this.group.name = 'side streets';
    for (const road of SIDE_ROADS) this.buildRoad(road);
  }

  public update(playerZ: number): void {
    for (const part of this.parts) part.group.visible = Math.abs(part.z - playerZ) < DRAW;
  }

  private solid(owner: string, minX: number, maxX: number, minZ: number, maxZ: number, height: number, structure = true, pole = false): void {
    this.obstructions.push({ owner, minX, maxX, minZ, maxZ, height, structure, ...(pole ? { pole: true } : {}) });
  }

  private buildRoad(road: (typeof SIDE_ROADS)[number]): void {
    const group = new THREE.Group();
    group.name = road.id;
    const b = new Builder();
    const o = new Builder();
    const s = road.side;
    const start = EXPRESS.half + EXPRESS.walk;
    const x0 = s * start;
    const x1 = s * (start + road.length);
    const mx = (x0 + x1) / 2;
    const half = road.half;
    // The carriageway, its centre line and edge lines, and where it crosses the expressway's pavement
    o.box(0x2b2f36, road.length, 0.02, half * 2, mx, 0, road.z);
    o.box(0x2b2f36, EXPRESS.walk + 0.2, 0.02, half * 2, s * (EXPRESS.half + EXPRESS.walk / 2), 0.2, road.z);
    for (let d = 4; d < road.length - 2; d += 7) o.box(0xf8fafc, 3.2, 0.01, 0.13, s * (start + d), 0.021, road.z);
    for (const e of [-1, 1]) o.box(0xf8fafc, road.length, 0.01, 0.13, mx, 0.021, road.z + e * (half - 0.3));
    // Pavements and kerbs both sides, the land behind
    for (const e of [-1, 1]) {
      o.box(0xbcb3a3, road.length, 0.2, SIDE_WALK, mx, 0, road.z + e * (half + SIDE_WALK / 2));
      o.box(0xe5e7eb, road.length, 0.22, 0.25, mx, 0, road.z + e * (half + 0.12));
    }
    // Lamps down both pavements, every 25 m, an arm over the road
    for (let d = 12; d < road.length; d += 25) {
      for (const e of [-1, 1]) {
        const x = s * (start + d + (e > 0 ? 12 : 0));
        const z = road.z + e * (half + 0.6);
        b.cylinder(0x6b7280, 0.1, 7, x, 0.2, z).box(0x6b7280, 0.12, 0.12, 2, x, 7.1, z - e * 1).box(0xfff3c4, 0.4, 0.15, 0.6, x, 7.0, z - e * 1.8, { glow: true });
        this.lamps.push({ x, y: 6.95, z: z - e * 1.8 });
        this.solid(`${road.name} lamp`, x - 0.12, x + 0.12, z - 0.12, z + 0.12, 7, false, true);
      }
    }
    // The street sign at the corner: green, white letters
    const corner = signBoard([road.name.toUpperCase(), road.area], road.name.length > 20 ? 5 : 3.6, 0.9, '#166534', '#ffffff');
    corner.position.set(s * (start + 1.2), 3, road.z - (half + 1.2));
    corner.rotation.y = s > 0 ? -Math.PI / 2 : Math.PI / 2;
    group.add(corner);
    b.cylinder(0x6b7280, 0.06, 3.4, s * (start + 1.29), 0, road.z - (half + 1.2));

    // Shops, offices and houses along both sides, facing the street, round the places
    const front = half + SIDE_WALK;
    let seed = metresUp(road.z);
    const rand = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };
    for (const e of [-1, 1] as const) {
      let d = 6;
      while (d < road.length - 8) {
        const width = 8 + rand() * 10;
        const taken = SIDE_PLACES.find((p) => p.road === road.id && p.side === e && d + width > p.at - p.length / 2 - 1.5 && d < p.at + p.length / 2 + 1.5);
        if (taken) {
          d = taken.at + taken.length / 2 + 2;
          continue;
        }
        const kept = road.kept?.find((k) => k.side === e && d + width > k.from && d < k.to);
        if (kept) {
          d = kept.to + 1;
          continue;
        }
        const depth = 9 + rand() * 8;
        const floors = 1 + Math.floor(rand() * 4);
        const height = floors * 3.2;
        const xa = s * (start + d);
        const xb = s * (start + d + width);
        const zFace = road.z + e * (front + 0.8 + rand() * 1.5);
        const zMid = zFace + (e * depth) / 2;
        o.box(WALLS[Math.floor(rand() * WALLS.length)], width, height, depth, (xa + xb) / 2, 0, zMid);
        for (let f = 0; f < floors; f++) for (let w = 1.4; w < width - 1; w += 2.4) {
          const lit = rand() < 0.3;
          o.box(lit ? 0xfde68a : 0x1e293b, 1.3, 1.3, 0.05, s * (start + d + w), f * 3.2 + 1.1, zFace - e * 0.02, { glow: lit });
        }
        o.box(SIGNS[Math.floor(rand() * SIGNS.length)], width * 0.8, 0.9, 0.1, (xa + xb) / 2, 2.5, zFace - e * 0.06);
        o.box(0x7f1d1d, width + 0.6, 0.3, depth + 0.6, (xa + xb) / 2, height, zMid);
        const floorsUp = Math.max(2, floors);
        this.bodies.push({ kind: 'tenement', floors: floorsUp, minX: Math.min(xa, xb), maxX: Math.max(xa, xb), minZ: Math.min(zFace, zFace + e * Math.min(depth, 13)), maxZ: Math.max(zFace, zFace + e * Math.min(depth, 13)), height: floorsUp * 3.2, front: { dx: 0, dz: -e } });
        this.solid(`${road.name} building`, Math.min(xa, xb), Math.max(xa, xb), Math.min(zFace, zFace + e * depth), Math.max(zFace, zFace + e * depth), height);
        d += width + 1 + rand() * 3;
      }
    }

    this.liven(road, group, b);
    this.laid.push({ road, x0: Math.min(x0, x1), x1: Math.max(x0, x1), group });
    const drawn = o.build(`${road.id}, drawn`);
    this.drawn.push(drawn);
    group.add(drawn);

    // The places to go into
    for (const place of SIDE_PLACES.filter((p) => p.road === road.id)) this.buildPlace(b, group, place);

    group.add(b.build(road.id));
    group.visible = false;
    this.group.add(group);
    this.parts.push({ group, z: road.z });
  }

  /** What a street of shops in Ikeja is full of: cars half up on the kerb, traders under umbrellas, poles and their wires */
  private liven(road: (typeof SIDE_ROADS)[number], group: THREE.Group, b: Builder): void {
    const s = road.side;
    const start = EXPRESS.half + EXPRESS.walk;
    const rand = seededRandom(metresUp(road.z) + 77);
    const places = SIDE_PLACES.filter((p) => p.road === road.id);
    // Traders on the pavement with their backs to the shops
    const spots: StallSpot[] = [];
    for (const e of [-1, 1]) for (let d = 9 + rand() * 8; d < road.length - 6; d += 17 + rand() * 16) {
      if (lampAt(e, d) < 2 || places.some((p) => p.side === e && Math.abs(p.at - d) < p.length / 2 + 1)) continue;
      spots.push({ x: s * (start + d), z: road.z + e * (road.half + SIDE_WALK - 0.55), yaw: e > 0 ? Math.PI : 0, sells: lagosStallSells(spots.length + 3), narrow: true });
    }
    this.stalls.push(...spots);
    const set = new StreetStalls(spots);
    set.group.name = 'side street stalls';
    group.add(set.group);
    for (const box of set.boxes) this.solid('Trader on the pavement', box.minX, box.maxX, box.minZ, box.maxZ, 1, false);
    // Poles along one pavement, wires sagging from one to the next and over the road into the houses
    const z = road.z + road.half + SIDE_WALK - 0.25;
    const at: number[] = [];
    for (let d = 7; d < road.length; d += 32) {
      let put = d;
      while (lampAt(1, put) < 1 || spots.some((p) => p.z > road.z && Math.abs(p.x - s * (start + put)) < 1.4) || places.some((p) => p.side === 1 && Math.abs(p.at - put) < 2.5)) put += 1;
      at.push(put);
    }
    const wire = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, sag: number) => {
      const steps = 5;
      const p = (t: number) => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - 4 * t * (1 - t) * sag, z0 + (z1 - z0) * t];
      for (let k = 0; k < steps; k++) {
        const [a, c] = [p(k / steps), p((k + 1) / steps)];
        const [dx, dy, dz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
        const flat = Math.hypot(dx, dz);
        b.box(0x16181b, 0.03, 0.03, Math.hypot(flat, dy) + 0.02, (a[0] + c[0]) / 2, (a[1] + c[1]) / 2 - 0.015, (a[2] + c[2]) / 2, { yaw: Math.atan2(dx, dz), pitch: -Math.atan2(dy, flat), solid: false });
      }
    };
    at.forEach((d, i) => {
      const x = s * (start + d);
      b.cylinder(0x9b958a, 0.14, 8.6, x, 0.2, z, { topRadius: 0.1, sides: 8, solid: false }).box(0x5f5a52, 0.1, 0.1, 1.3, x, 8.4, z, { solid: false });
      for (const dz of [-0.58, 0, 0.58]) b.cylinder(0x6d3b2a, 0.045, 0.16, x, 8.5, z + dz, { sides: 6, solid: false });
      this.solid(`${road.name} pole`, x - 0.15, x + 0.15, z - 0.15, z + 0.15, 8, false, true);
      if (i % 3 === 1) b.box(0x6f7b80, 0.8, 0.95, 0.7, x, 5.4, z - 0.5, { solid: false }).box(0x59646a, 1, 0.08, 0.9, x, 5.32, z - 0.5, { solid: false });
      if (i + 1 < at.length) for (const dz of [-0.58, 0, 0.58]) wire(x, 8.66, z + dz, s * (start + at[i + 1]), 8.66, z + dz, 0.5);
      for (const [e, off] of [[-1, -7], [-1, 5], [1, 4]] as const) wire(x, 8.3, z, x + off, 5.8 + rand() * 0.8, e < 0 ? road.z - (road.half + SIDE_WALK + 1.2) : z + 1.5, 0.35);
    });
  }

  private buildPlace(b: Builder, group: THREE.Group, place: (typeof SIDE_PLACES)[number]): void {
    const look = PLACES[place.id];
    const front = sideFront(place.id);
    if (!look || !front) return;
    const e = place.side;
    const zMid = front.faceZ + (e * place.depth) / 2;
    const height = look.floors * 3.4;
    b.box(look.wall, place.length, height, place.depth, front.x, 0, zMid);
    // A glass front and a door, an awning over them
    b.box(0x93c5fd, place.length * 0.7, 2.4, 0.06, front.x, 0.3, front.faceZ - e * 0.03);
    b.box(0x5b3a1e, 1.4, 2.3, 0.08, front.x, 0, front.faceZ - e * 0.05);
    b.box(new THREE.Color(look.sign[2]).getHex(), place.length, 0.12, 1.4, front.x, 3, front.faceZ - e * 0.7);
    b.box(0x334155, place.length + 0.4, 0.4, place.depth + 0.4, front.x, height, zMid);
    this.solid(look.name, front.x - place.length / 2, front.x + place.length / 2, Math.min(front.faceZ, front.faceZ + e * place.depth), Math.max(front.faceZ, front.faceZ + e * place.depth), height);
    const board = signBoard([look.sign[0], look.sign[1]], Math.min(place.length - 2, 12), 1.6, look.sign[2], '#ffffff');
    board.position.set(front.x, 3.9, front.faceZ - e * 0.08);
    board.rotation.y = e < 0 ? 0 : Math.PI;
    group.add(board);

    // Its card at the door, and going in
    const marker = new THREE.Mesh(new THREE.BoxGeometry(4, 3, 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    marker.position.set(front.x, 1.5, front.faceZ + e * 0.8);
    group.add(marker);
    const id = `roadside-${place.id}`;
    const door = new THREE.Vector3(front.x, 0, front.standZ);
    this.interactive.push({ mesh: marker, id, name: look.name, category: look.category, description: look.description, interactionPoint: door.clone() });
    PlaceActions.register(id, { label: () => '🚪 Go inside', run: (host) => host.enter(id, door.clone()) });
  }
}
