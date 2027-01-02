import { ALMOND_TALL, shadeTree } from '../kit/Trees';
import * as THREE from 'three';
import { Builder } from '../kit/ArchKit';
import { partsOfPut, standRoadside, type RoadPut } from '../kit/RoadsideModels';
import { openGround } from '../../materials/OpenGround';
import { sketch } from '../kit/Sketch';
import type { Body } from '../density/CityFabric';
import { PANE, archedWindow, gable, portico, toRoad, windowRow, framedWindow, duplex } from './PlaceParts';
import type { Obstruction } from '../plan/CityPlan';
import type { InteractiveObject } from '../World';
import { PlaceActions, type PlaceHost } from '../../destinations/PlaceActions';
import { buildKitCar } from '../vehicles/KitCar';
import { AIRPORT_KERB_AT, EXPRESS, ROADSIDE } from './layout';
import { placeDoor, placeFrame, placeGround } from './PlaceFrame';
import { palm } from '../landmarks/GrandTerminal';
import { asphalt, bayRow, lamps, palms, parkedCars, bayFootprint, pylon, canopy, lettering, tower, block, type Bay } from './Facades';
import { buildYacht } from './FleetModels';
import { buildJet } from './PrivateJet';
import { AIRFIELD, drawAirfield } from './Airfield';
import { buildMorePlace, moreMenu, DESTINATIONS_HERE, FORECOURT_DEPTH } from './MorePlaces';
import { STATIONS } from '../Fuel';
import { PLACE_SPECS } from '../../interiors/places/PlaceSpecs';
import { DestinationRegistry } from '../../destinations/DestinationRegistry';
import { Employment } from '../../jobs/Employment';
import type { FleetKind } from '../../assets/Fleet';

/**
 * Places worth stopping at along the expressway: a car showroom, a cathedral, a mosque, a
 * beach on the lagoon, a mall, a hotel, the police command, the EFCC, a golf club and the
 * government house. Each is built facing the road with its name up, and has a card with
 * things to do there, acted out by the player.
 */
export interface RoadsideHooks {
  /** Opens the phone on one of its apps */
  openApp(app: string): void;
  /** Opens the jets and yachts for sale and owned */
  openFleet(kind: FleetKind): void;
  /** The player's own jets or yachts, by id and what to call them */
  mine(kind: FleetKind): Array<{ uid: string; label: string }>;
  /** Flies the player in their jet to another city */
  fly(uid: string, city: string): void;
  /** Takes the player out on the lagoon in their yacht */
  cruise(uid: string): void;
  /** Opens the pump at a filling station */
  openPump(stationId: string): void;
  /** Opens Lagos State House: at Government House, at the polling unit, or just to read */
  openStateHouse(mode: 'house' | 'polling' | 'view'): void;
}

/** Where the airfield's stands and the marina's berths are */
export const MARINA = { pierZ: -1322, berths: [52, 92, 132, 172] };

type Place = (typeof ROADSIDE)[number];

/** One leaf of a glass door in its steel frame */
function archedDoor(b: Builder, x: number, z: number, facing: number): void {
  b.shape(PANE, new THREE.PlaneGeometry(1.1, 2.5).rotateY(facing), x + Math.sin(facing) * 0.06, 1.3, z);
  for (const dz of [-0.58, 0.58]) b.box(0xb9bec4, 0.1, 2.6, 0.07, x + Math.sin(facing) * 0.06, 0, z + dz, { solid: false });
  b.box(0xb9bec4, 0.1, 0.08, 1.2, x + Math.sin(facing) * 0.06, 2.55, z, { solid: false }).box(0x6b7280, 0.12, 0.5, 0.05, x + Math.sin(facing) * 0.1, 0.95, z + 0.4, { solid: false });
}

function signBoard(text: string, sub: string, width: number, height: number, bg: string, fg = '#ffffff'): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = Math.max(64, Math.round((512 * height) / width));
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // The name as big and bold as the board allows, with a dark edge so it reads against any light
  ctx.font = `900 ${Math.round(canvas.height * (sub ? 0.46 : 0.6))}px Outfit Variable, Arial Black, Arial, sans-serif`;
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(3, canvas.height * 0.04);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.strokeText(text, canvas.width / 2, canvas.height * (sub ? 0.38 : 0.52), canvas.width - 24);
  ctx.fillText(text, canvas.width / 2, canvas.height * (sub ? 0.38 : 0.52), canvas.width - 24);
  if (sub) {
    ctx.font = `600 ${Math.round(canvas.height * 0.22)}px Outfit Variable, Arial, sans-serif`;
    ctx.fillText(sub, canvas.width / 2, canvas.height * 0.76, canvas.width - 24);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }));
}

/**
 * A builder that draws nothing: a place sketched with it works out its walls, door and card in a
 * moment, and is drawn later (Roadside.finish) with a real one, by the same code.
 */
const SKETCH: Builder = new Proxy({ footprints: [] } as unknown as Builder, {
  get: (target, key) => (key === 'footprints' ? (target as Builder).footprints : key === 'build' ? () => new THREE.Group() : key === 'body' ? (list: Body[]) => (whole.push(...list), SKETCH) : () => SKETCH),
});
/** The whole buildings of the places sketched, which real ones stand in for */
const whole: Body[] = [];

/** How far ahead of the player a place is drawn: beyond where it is first seen (340 m), with room to spare at speed */
const DRAW_AHEAD = 700;

export class Roadside {
  public readonly group = new THREE.Group();
  public obstructions: Obstruction[] = [];
  public readonly interactive: InteractiveObject[] = [];
  /** Each place's own group, for drawing only the ones near */
  private readonly parts: Array<{ group: THREE.Group; x: number; z: number }> = [];
  /** The places sketched (walls, door, card, name) but not yet drawn, and each one's group */
  private readonly undrawn: Place[] = [];
  private readonly groups = new Map<string, THREE.Group>();
  /** Where the player last was: the nearest undrawn place is drawn first */
  private readonly player = { x: 0, z: 0 };
  /** What each place is called on its card */
  private readonly names = new Map<string, string>();

  /** Set by the game */
  public hooks: RoadsideHooks = { openApp: () => {}, openFleet: () => {}, mine: () => [], fly: () => {}, cruise: () => {}, openPump: () => {}, openStateHouse: () => {} };
  /** The jets and yachts standing at the airfield and the marina, by their id */
  public readonly craft = new Map<string, THREE.Group>();
  private readonly fleetGroup = new THREE.Group();

  /** Its buildings that the city's real models stand in for */
  public readonly bodies = whole;

  constructor() {
    this.group.name = 'Expressway places';
    whole.length = 0;
    // Every place's walls, door, card and name now; what is drawn of it as the player comes near,
    // or in the game's idle time (it was seconds of a cheap phone's startup: parked cars, lit signs)
    sketch.on = true;
    try {
      for (const place of ROADSIDE) this.build(place, false);
    } finally {
      sketch.on = false;
    }
    this.undrawn.push(...ROADSIDE);
    // The filling stations along the road, where their forecourts are
    for (const place of ROADSIDE) {
      if (!place.id.startsWith('station-')) continue;
      const { faceX } = this.front(place);
      STATIONS.push({ id: place.id, name: this.names.get(place.id) ?? 'NaijaPetro', ...placeFrame(place).point(faceX + place.side * FORECOURT_DEPTH, place.z), city: 'lagos' });
    }
    // The phone's and the map's places: a ride there, or a pin, goes to the door of the one built here
    const registry = DestinationRegistry.getInstance();
    for (const [destination, placeId] of Object.entries(DESTINATIONS_HERE)) {
      const place = ROADSIDE.find((p) => p.id === placeId);
      const d = registry.getById(destination);
      if (!place || !d) continue;
      const door = placeDoor(place);
      const at = new THREE.Vector3(door.x, 0, door.z);
      d.streetPosition = at.clone();
      d.mapPosition = at.clone();
      if (d.entrance) d.entrance.position = at.clone();
      d.name = this.names.get(placeId) ?? d.name;
    }
    this.fleetGroup.name = 'Jets and yachts';
    this.group.add(this.fleetGroup);
  }

  /** Puts the owned jets on their stands and the yachts at their berths, each as painted */
  public showFleet(jets: Array<{ uid: string; modelId: string; length: number; paint: number; name: string }>, yachts: Array<{ uid: string; length: number; paint: number; name: string }>): void {
    for (const craft of this.fleetGroup.children) (craft.userData.dispose as (() => void) | undefined)?.();
    this.fleetGroup.clear();
    this.craft.clear();
    jets.slice(0, AIRFIELD.stands.length).forEach((jet, i) => {
      const mesh = buildJet(jet.modelId, jet.paint, jet.name);
      // Nose to the road
      mesh.position.set(AIRFIELD.apronX, 0, AIRFIELD.stands[i]);
      mesh.rotation.y = Math.PI;
      mesh.userData.home = mesh.position.clone();
      this.fleetGroup.add(mesh);
      this.craft.set(jet.uid, mesh);
    });
    yachts.slice(0, MARINA.berths.length).forEach((yacht, i) => {
      const mesh = buildYacht(yacht.length, yacht.paint, yacht.name);
      const beam = yacht.length * 0.24;
      mesh.position.set(MARINA.berths[i] + yacht.length * 0.5 - 18, -3.6, MARINA.pierZ - 2.2 - beam / 2);
      mesh.userData.home = mesh.position.clone();
      this.fleetGroup.add(mesh);
      this.craft.set(yacht.uid, mesh);
    });
  }

  /** Draws one place not drawn yet, the nearest to the player first. False when all within that distance are drawn. */
  public prepareIdleStep(within = Infinity): boolean {
    if (!this.undrawn.length) return false;
    let best = 0;
    for (let i = 1; i < this.undrawn.length; i++) if (this.away(this.undrawn[i]) < this.away(this.undrawn[best])) best = i;
    if (this.away(this.undrawn[best]) > within) return false;
    this.finish(this.undrawn.splice(best, 1)[0]);
    return true;
  }

  /** Draws every place not drawn yet (tests, and anything that must see them all) */
  public drawAll(): void {
    while (this.prepareIdleStep());
  }

  /** How many places are still only sketched */
  public get undrawnCount(): number {
    return this.undrawn.length;
  }

  /** Told of each place once it is drawn */
  public onDrawn: ((built: THREE.Object3D) => void) | null = null;

  private finish(place: Place): void {
    // Its walls and door were kept when it was sketched: the same code run again only draws
    const kept = this.obstructions;
    this.obstructions = [];
    try {
      this.build(place, true);
    } finally {
      const drawn = this.obstructions.length;
      this.obstructions = kept;
      const sketched = kept.filter((o) => o.owner === place.id).length;
      this.onDrawn?.(this.groups.get(place.id)!);
      if (drawn !== sketched) console.error(`[Roadside] ${place.id}: drawn with ${drawn} solids, sketched with ${sketched}`);
    }
  }

  /** How far the player is from a place's door */
  private away(place: Place): number {
    const door = placeDoor(place);
    return Math.max(Math.abs(door.x - this.player.x), Math.abs(door.z - this.player.z));
  }

  public update({ x: playerX, z: playerZ }: { x: number; z: number }): void {
    this.player.x = playerX;
    this.player.z = playerZ;
    for (let i = this.undrawn.length - 1; i >= 0; i--) if (this.away(this.undrawn[i]) < DRAW_AHEAD) this.finish(this.undrawn.splice(i, 1)[0]);
    for (const part of this.parts) part.group.visible = Math.max(Math.abs(part.x - playerX), Math.abs(part.z - playerZ)) < 340;
    for (const mesh of this.craft.values()) mesh.visible = Math.abs(mesh.position.z - playerZ) < 420;
  }

  /** The x of a place's face, in its drawing */
  private front(place: Place): { faceX: number } {
    return { faceX: place.side * (EXPRESS.half + EXPRESS.walk + 2) };
  }

  /** Sketches a place (`draw` false: walls, door, card) or draws it (`draw` true, once sketched) */
  private build(place: Place, draw: boolean): void {
    // Sketched, what would be drawn goes nowhere
    const group = draw ? this.groups.get(place.id)! : new THREE.Group();
    group.name = place.id;
    const b = draw ? new Builder() : SKETCH;
    const { faceX } = this.front(place);
    const frame = placeFrame(place);
    const solidsBefore = this.obstructions.length;
    const wholeBefore = whole.length;
    const s = place.side;
    const depthMid = faceX + (s * place.depth) / 2;
    const z0 = place.z - place.length / 2;
    const footprint = (height: number, structure = true) =>
      this.obstructions.push({ owner: place.id, minX: Math.min(faceX, faceX + s * place.depth), maxX: Math.max(faceX, faceX + s * place.depth), minZ: z0, maxZ: z0 + place.length, height, structure });
    /** How far a name board stands off the wall: past the awnings and air conditioners of a real building */
    let standOff = 0.78;
    const label = (text: string, sub: string, bg: string, y: number, width = Math.min(place.length - 4, 26)) => {
      if (!draw) return;
      // A lit box on brackets, standing off the wall, no bigger than such signs are
      const wide = Math.min(width * 0.72, 16);
      const high = wide / 5.5;
      const board = signBoard(text, sub, wide, high, bg);
      board.position.set(faceX - s * standOff, y, place.z);
      board.rotation.y = s < 0 ? Math.PI / 2 : -Math.PI / 2;
      group.add(board);
      b.box(0x23272e, 0.34, high + 0.24, wide + 0.24, faceX - s * (standOff - 0.18), y - high / 2 - 0.12, place.z, { solid: false });
      for (const dz of [-0.36, 0.36]) b.box(0x4b5058, standOff - 0.28, 0.1, 0.1, faceX - s * (standOff / 2 - 0.15), y, place.z + dz * wide, { solid: false });
    };

    /** An ordinary building of the city, where the place needs no other: a real model of it stands there */
    const plain = (kind: Body['kind'], floors: number, wall: number) => (standOff = 1.45, block(b, { minX: Math.min(faceX, faceX + s * place.depth), maxX: Math.max(faceX, faceX + s * place.depth), minZ: z0, maxZ: z0 + place.length }, { dx: -s, dz: 0 }, kind, floors, wall, undefined, true));
    /** The green, white and green on its pole, outside a government office */
    const flagpole = (x: number, z: number, high = 9) => {
      b.cylinder(0xe5e7eb, 0.06, high, x, 0, z, { sides: 8, solid: false });
      for (let i = 0; i < 3; i++) b.box(i === 1 ? 0xf8fafc : 0x0b7a43, 0.03, 1.1, 0.6, x + Math.sin(i * 1.3) * 0.06, high - 1.2, z + 0.36 + i * 0.6, { solid: false, yaw: Math.sin(i * 1.7) * 0.25 });
    };

    let card: { name: string; category: string; description: string };
    switch (place.id) {
      case 'sankofa-motors': {
        // The showroom: a deep roof on slim columns, the cars on the tiles under it, the glass hall behind them
        b.box(0x15181d, place.depth, 0.9, place.length, depthMid, 6.7, place.z);
        b.box(0xc9a24a, 0.12, 0.14, place.length + 0.1, faceX - s * 0.02, 6.66, place.z, { solid: false });
        b.box(0x5b8fc4, place.depth - 12, 6.7, place.length - 0.8, depthMid + s * 6, 0, place.z, { pane: true, solid: false });
        b.box(0xdedbd4, place.depth, 0.15, place.length, depthMid, 0, place.z, { solid: false });
        for (let z = z0 + 0.6; z <= z0 + place.length - 0.5; z += (place.length - 1.2) / 5) b.cylinder(0x15181d, 0.17, 6.6, faceX + s * 0.8, 0.1, z, { sides: 12, solid: false });
        for (let z = z0 + 4; z < z0 + place.length; z += 6) for (const d of [3, 8]) b.box(0xfff4dc, 0.5, 0.04, 2.4, faceX + s * d, 6.66, z, { glow: true, solid: false });
        for (const dz of [-place.length / 2 + 0.2, place.length / 2 - 0.2]) b.box(0xd9d6cf, place.depth, 6.7, 0.4, depthMid, 0, place.z + dz, { solid: false });
        const show: Array<[string, number]> = [['aventador', 0xf97316], ['ghost', 0x0f172a], ['gwagon', 0x0a0a0a], ['cullinan', 0x7f1d1d], ['porsche_911', 0xf8fafc]];
        if (draw) show.forEach(([body, paint], i) => {
          const car = buildKitCar(body, paint).group;
          car.position.set(faceX + s * 5.6, 0.15, z0 + 6 + i * ((place.length - 12) / (show.length - 1)));
          car.rotation.y = s < 0 ? -Math.PI / 2 + 0.4 : Math.PI / 2 - 0.4;
          group.add(car);
        });
        footprint(7.6);
        label('SANKOFA MOTORS', 'New & tokunbo · Lamborghini · Porsche · Toyota', '#0f172a', 8.7, 30);
        card = { name: 'Sankofa Motors', category: 'Car showroom', description: 'Every car in Lagos, from a Corolla to a Chiron. Browse, test the price, drive it home.' };
        break;
      }
      case 'redemption-cathedral': {
        // The nave under a steep roof with its aisles leaning on it, pointed windows between buttresses,
        // the rose window over the doors on the end to the city, and the bell tower with its spire
        const stone = 0xe9e2d2;
        const trim = 0xf6f2e8;
        const long = place.length - 8;
        const zc = place.z + 4;
        b.box(stone, place.depth, 5.6, long, depthMid, 0, zc, { solid: false });
        b.box(stone, place.depth * 0.52, 10.4, long, depthMid, 0, zc, { solid: false });
        gable(b, 0x8f3b2c, stone, depthMid, 10.4, zc, place.depth * 0.52, long, 6.4, 'z');
        for (const e of [-1, 1]) {
          // The aisle's own roof, leaning on the nave
          const lean = new THREE.BoxGeometry(place.depth * 0.27, 0.14, long + 0.8);
          lean.rotateZ(-e * 0.24);
          b.shape(0x8f3b2c, lean, depthMid + e * place.depth * 0.385, 6.5, zc);
        }
        const roadside = toRoad(s);
        for (let z = z0 + 11; z < z0 + place.length - 2; z += 4.4) {
          archedWindow(b, faceX, 1.4, z, roadside, 1.5, 3.4, trim, { pointed: true });
          archedWindow(b, depthMid - s * place.depth * 0.26, 7.2, z, roadside, 1.1, 2.4, trim, { pointed: true, bars: false });
          // A buttress between each window and the next
          b.box(trim, 0.7, 4.6, 0.6, faceX - s * 0.3, 0, z + 2.2, { solid: false }).box(trim, 0.45, 0.7, 0.55, faceX - s * 0.18, 4.6, z + 2.2, { solid: false });
        }
        // The end to the city: three doors, the rose over them
        const end = zc - long / 2;
        for (const dx of [-4.6, 0, 4.6]) archedWindow(b, depthMid + dx, 0.1, end, Math.PI, dx ? 1.6 : 2.4, dx ? 3.4 : 4.4, trim, { pointed: true, glass: 0x4a2c17, bars: false });
        b.shape(trim, new THREE.CircleGeometry(2.3, 28).rotateY(Math.PI), depthMid, 8.6, end - 0.06).shape(PANE, new THREE.CircleGeometry(1.95, 28).rotateY(Math.PI), depthMid, 8.6, end - 0.1);
        for (let i = 0; i < 6; i++) b.box(trim, 0.09, 3.9, 0.06, depthMid, 6.65, end - 0.12, { solid: false, roll: (i * Math.PI) / 6 });
        // The bell tower, at the front corner
        const tx = faceX + s * 4;
        const tz = z0 + 4;
        b.box(stone, 7, 22, 7, tx, 0, tz, { solid: false });
        for (const y of [7.4, 14.6, 21.4]) b.box(trim, 7.4, 0.4, 7.4, tx, y, tz, { solid: false });
        for (const [ox, oz, turn] of [[-s * 3.5, 0, roadside], [0, -3.5, Math.PI], [0, 3.5, 0]] as const) {
          archedWindow(b, tx + ox, 16, tz + oz, turn, 1.7, 4, trim, { pointed: true, bars: false });
          archedWindow(b, tx + ox, 9, tz + oz, turn, 1.1, 3, trim, { pointed: true, bars: false });
        }
        for (const [ox, oz] of [[-3.1, -3.1], [3.1, -3.1], [-3.1, 3.1], [3.1, 3.1]]) b.box(trim, 0.8, 2, 0.8, tx + ox, 22, tz + oz, { solid: false }).cone(trim, 0.62, 1.5, tx + ox, 24, tz + oz, 4, { yaw: Math.PI / 4 });
        b.shape(0x5f6b73, new THREE.ConeGeometry(4.4, 11, 8).toNonIndexed(), tx, 27.5, tz);
        b.box(0xd4af37, 0.22, 2.8, 0.22, tx, 33, tz, { solid: false }).box(0xd4af37, 1.4, 0.22, 0.22, tx, 34.7, tz, { solid: false });
        footprint(9);
        this.obstructions.push({ owner: place.id, minX: tx - 3.5, maxX: tx + 3.5, minZ: tz - 3.5, maxZ: tz + 3.5, height: 22, structure: true });
        label('REDEMPTION CATHEDRAL', 'Sunday service 8 am & 11 am · All are welcome', '#6b1d1d', 6.2, 18);
        card = { name: 'Redemption Cathedral', category: 'Church', description: 'Singing, drums and a long sermon. Come in, sit down, give what you can.' };
        break;
      }
      case 'central-mosque': {
        // White walls of tall arches two storeys high, the great gold dome on its drum with four small ones about
        // it, and the minarets with their balconies: gold on white, as the mosque on Nnamdi Azikiwe Street is
        const white = 0xf4f1ea;
        const gold = 0xc99a2e;
        const long = place.length - 10;
        const ball = Math.min(place.depth, place.length) * 0.24;
        const globe = (r: number, x: number, y: number, z: number) => {
          b.shape(gold, new THREE.SphereGeometry(r, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.62), x, y + r * 0.36, z);
          b.cylinder(gold, r * 0.05, r * 0.55, x, y + r * 1.34, z, { sides: 8, solid: false }).shape(gold, new THREE.SphereGeometry(r * 0.09, 10, 8), x, y + r * 1.55, z);
        };
        b.box(white, place.depth, 10, long, depthMid, 0, place.z, { solid: false });
        b.box(0xe0d9c8, place.depth + 0.4, 0.45, long + 0.4, depthMid, 5.1, place.z, { solid: false }).box(0xe0d9c8, place.depth + 0.6, 0.6, long + 0.6, depthMid, 9.8, place.z, { solid: false });
        const roadside = toRoad(s);
        for (let i = 0; i < 6; i++) {
          const z = place.z - long / 2 + ((i + 0.5) * long) / 6;
          const door = i === 2 || i === 3;
          archedWindow(b, faceX, door ? 0.1 : 0.9, z, roadside, 2, door ? 4.4 : 3.6, 0xd9cfae, { glass: door ? 0x3b2716 : PANE });
          archedWindow(b, faceX, 6.1, z, roadside, 1.7, 3, 0xd9cfae);
          if (i) b.box(white, 0.5, 10.4, 0.5, faceX - s * 0.2, 0, z - long / 12, { solid: false }).shape(gold, new THREE.SphereGeometry(0.34, 12, 8), faceX - s * 0.2, 10.7, z - long / 12);
        }
        for (const e of [-1, 1]) for (let i = 0; i < 5; i++) {
          const x = depthMid - place.depth / 2 + ((i + 0.5) * place.depth) / 5;
          archedWindow(b, x, 0.9, place.z + (e * long) / 2, e > 0 ? 0 : Math.PI, 2, 3.6, 0xd9cfae);
          archedWindow(b, x, 6.1, place.z + (e * long) / 2, e > 0 ? 0 : Math.PI, 1.7, 3, 0xd9cfae);
        }
        b.cylinder(white, ball * 1.02, 2.6, depthMid, 10, place.z, { sides: 32, solid: false }).cylinder(0xe0d9c8, ball * 1.1, 0.4, depthMid, 12.4, place.z, { sides: 32, solid: false });
        for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8; archedWindow(b, depthMid + Math.sin(a) * ball * 1.02, 10.5, place.z + Math.cos(a) * ball * 1.02, a, 0.9, 1.6, 0xd9cfae, { bars: false }); }
        globe(ball, depthMid, 12.8, place.z);
        for (const dx of [-1, 1]) for (const dz of [-1, 1]) { const [x, z] = [depthMid + dx * (place.depth / 2 - 3.4), place.z + dz * (long / 2 - 3.4)]; b.cylinder(white, 2, 1.3, x, 10.2, z, { sides: 20, solid: false }); globe(1.9, x, 11.5, z); }
        for (const dz of [-place.length / 2 + 3, place.length / 2 - 3]) {
          const [x, z] = [faceX + s * 3, place.z + dz];
          b.box(white, 2.9, 6, 2.9, x, 0, z, { solid: false }).cylinder(white, 1.3, 20, x, 6, z, { sides: 8, solid: false });
          for (const y of [15, 25.4]) b.cylinder(0xe0d9c8, 1.4, 0.7, x, y - 0.7, z, { sides: 16, topRadius: 2.1, solid: false }).cylinder(white, 2.1, 0.2, x, y, z, { sides: 16, solid: false }).cylinder(0xd9cfae, 2.06, 0.9, x, y + 0.2, z, { sides: 16, solid: false });
          for (let i = 0; i < 4; i++) archedWindow(b, x + Math.sin((i * Math.PI) / 2) * 1.22, 18.5, z + Math.cos((i * Math.PI) / 2) * 1.22, (i * Math.PI) / 2, 0.6, 2, 0xd9cfae, { bars: false });
          b.cylinder(white, 0.95, 3.2, x, 26, z, { sides: 8, solid: false });
          globe(1.15, x, 29.2, z);
          this.obstructions.push({ owner: place.id, minX: faceX + s * 3 - 1.3, maxX: faceX + s * 3 + 1.3, minZ: place.z + dz - 1.3, maxZ: place.z + dz + 1.3, height: 26, structure: false });
        }
        this.obstructions.push({ owner: place.id, minX: Math.min(faceX, faceX + s * place.depth), maxX: Math.max(faceX, faceX + s * place.depth), minZ: z0 + 5, maxZ: z0 + place.length - 5, height: 10, structure: true });
        label('LAGOS CENTRAL MOSQUE', 'Jumat prayers Friday 1 pm', '#14532d', 5.35, 13);
        card = { name: 'Lagos Central Mosque', category: 'Mosque', description: 'Wash, take off your shoes and pray. Peace in the middle of the city.' };
        break;
      }
      case 'lagoon-beach': {
        // Sand down to the ocean, sunbeds under umbrellas, huts of palm thatch
        const sand = new THREE.Mesh(new THREE.PlaneGeometry(place.depth, place.length).rotateX(-Math.PI / 2), openGround('sand'));
        sand.position.set(depthMid, 0.03, place.z);
        sand.name = 'open sand';
        sand.receiveShadow = true;
        sand.userData.surface = true;
        group.add(sand);
        const puts: RoadPut[] = [];
        for (let i = 0; i < 18; i++) puts.push({ thing: 'sunbeds', x: faceX + s * (17 + (i % 6) * 15 + (Math.floor(i / 6) % 2) * 5), z: z0 + 12 + Math.floor(i / 6) * 34 + Math.sin(i * 7) * 3, yaw: (s * Math.PI) / 2 + Math.sin(i * 3) * 0.2, tint: [0xffffff, 0xffd2c2, 0xd4efd4, 0xfff0b8][i % 4] });
        for (let i = 0; i < 6; i++) puts.push({ thing: 'hut', x: faceX + s * (24 + i * 13), z: z0 + 28 + (i % 2) * 62 + Math.sin(i * 5) * 3, yaw: i * 1.1, size: 0.95 + (i % 3) * 0.1 });
        group.add(standRoadside(puts));
        for (const p of puts) for (const { r, height } of partsOfPut(p)) this.obstructions.push({ owner: place.id, ...r, height, structure: false });
        for (let i = 0; i < 10; i++) {
          const x = faceX + s * (4 + i * 10);
          const z = z0 + 4 + (i % 2) * (place.length - 8);
          palm(b, x, z, 7, i);
        }
        // A bar hut by the road
        // (planks and a counter under a thatch of palm leaf on posts)
        const hut = z0 + place.length / 2;
        b.box(0x9a7a4e, 4.4, 1.15, 6.4, faceX + s * 4, 0, hut, { solid: false }).box(0x6f5230, 5, 0.1, 7, faceX + s * 4, 1.15, hut, { solid: false }).box(0x9a7a4e, 0.16, 2.7, 6.4, faceX + s * 6.1, 0, hut, { solid: false });
        for (const [dx, dz] of [[1.7, -3.4], [1.7, 3.4], [6.3, -3.4], [6.3, 3.4]]) b.cylinder(0x6f5230, 0.1, 2.8, faceX + s * dx, 0, hut + dz, { sides: 7, solid: false });
        for (let k = 0; k < 4; k++) b.shape([0xa88a55, 0x987a48, 0xb09460, 0x8f7343][k], new THREE.CylinderGeometry(0.4 + k * 1.05, 1.9 + k * 1.05, 0.95, 4, 1).rotateY(Math.PI / 4).toNonIndexed(), faceX + s * 4, 4.75 - k * 0.55, hut);
        this.obstructions.push({ owner: place.id, minX: faceX + s * 4 - 2.5, maxX: faceX + s * 4 + 2.5, minZ: place.z - 3.5, maxZ: place.z + 3.5, height: 3, structure: true });
        label('ELEGUSHI BEACH', 'Chill · Suya · Coconut · Afrobeats', '#0e7490', 4.6, 18);
        card = { name: 'Elegushi Beach', category: 'Beach', description: 'Sand, the lagoon breeze, cold drinks and music. Lie down for a while and forget the go-slow.' };
        break;
      }
      case 'shopwell-mall': {
        // A long mall front: the glass entrance hall standing out of it under its roof, shop windows either side,
        // stone panels over them, the name along the top, chillers on the roof
        const L = place.length;
        const roadside = toRoad(s);
        b.box(0xe9e3d6, place.depth, 10.4, L, depthMid, 0, place.z, { solid: false });
        for (let z = z0 + 2.8; z < z0 + L; z += 5.6) b.box(0xb9b0a0, 0.08, 5, 0.1, faceX - s * 0.02, 5.3, z, { solid: false });
        for (const y of [5.2, 7.8, 10.3]) b.box(0xcfc6b5, 0.24, 0.16, L + 0.2, faceX - s * 0.08, y, place.z, { solid: false });
        b.box(0x5b8fc4, 0.12, 4.6, L - 3, faceX - s * 0.04, 0.4, place.z, { pane: true, solid: false });
        b.box(0x8d857a, 0.3, 0.42, L, faceX - s * 0.1, 0, place.z, { solid: false });
        for (let z = z0 + 1; z <= z0 + L - 0.9; z += (L - 2) / 9) b.box(0xe9e3d6, 0.5, 5.2, 0.9, faceX - s * 0.12, 0, z, { solid: false });
        // The entrance
        b.box(0x5b8fc4, 1.5, 11.8, 13, faceX - s * 0.4, 0, place.z, { pane: true, solid: false });
        for (const dz of [-6.6, 6.6]) b.box(0xf4f1ea, 1.9, 12.4, 0.7, faceX - s * 0.45, 0, place.z + dz, { solid: false });
        b.box(0xf4f1ea, 2.6, 0.7, 14.4, faceX - s * 0.6, 11.8, place.z, { solid: false }).box(0xb3261e, 2.0, 0.2, 11, faceX - s * 0.9, 3.2, place.z, { solid: false });
        for (const dz of [-1.3, 0, 1.3]) archedDoor(b, faceX - s * 1.2, place.z + dz, roadside);
        for (const [text, colour, dz] of [['EKO FRESH', '#15803d', -L / 2 + 9], ['CINEMA', '#111827', L / 2 - 9]] as const) lettering(group, faceX - s * 0.24, 6.5, place.z + dz, s, [text], 7.5, 1.5, colour);
        for (let i = 0; i < 7; i++) b.box(0xa3a8ab, 2.2, 1.5, 2.2, depthMid + s * 4, 10.4, z0 + 7 + (i * (L - 14)) / 6, { solid: false }).cylinder(0x4b5058, 0.7, 0.12, depthMid + s * 4, 11.9, z0 + 7 + (i * (L - 14)) / 6, { sides: 16, solid: false });
        footprint(11);
        label('THE PALMS MALL', 'Supermarket · Food court · Cinema', '#b3261e', 9.6, 15);
        card = { name: 'The Palms Mall', category: 'Supermarket & mall', description: 'Groceries, drinks, phones and clothes under one roof, with air-conditioning and generator light.' };
        break;
      }
      case 'eko-grand-hotel': {
        // A five-star hotel: a drive in off the road round a fountain with the flags, the gold
        // porte-cochère over the drop-off, the glass lobby, the tower of rooms above with its
        // balconies and the name at the top; cars at the valet bays, palms along the frontage
        const L = place.length;
        const at = (d: number) => faceX + s * d;
        const obstruct = (d0: number, d1: number, za: number, zb: number, height: number, structure = true) =>
          this.obstructions.push({ owner: place.id, minX: Math.min(at(d0), at(d1)), maxX: Math.max(at(d0), at(d1)), minZ: za, maxZ: zb, height, structure });
        asphalt(b, at(2), at(26), z0 + 2, z0 + L - 2);
        b.ground(0xd6d3d1, 6, L - 4, at(29), 0.024, place.z);
        // The fountain in the middle of the loop, the flags round it
        b.cylinder(0x4d7c0f, 6, 0.4, at(14), 0, place.z, { sides: 32 });
        b.cylinder(0xd6d3d1, 3.2, 0.7, at(14), 0, place.z, { sides: 28 }).cylinder(0x38bdf8, 2.9, 0.05, at(14), 0.66, place.z, { sides: 28, glow: true });
        b.cylinder(0xe7e5e4, 0.6, 2.2, at(14), 0.7, place.z, { sides: 16, solid: false }).cylinder(0xe0f2fe, 0.15, 1.6, at(14), 2.9, place.z, { sides: 8, glow: true, solid: false });
        obstruct(8, 20, place.z - 6, place.z + 6, 1);
        for (const [dz, colour] of [[-4.5, 0x15803d], [0, 0xb45309], [4.5, 0x1e3a8a]] as const) {
          b.cylinder(0xe5e7eb, 0.07, 12, at(9.2), 0, place.z + dz, { solid: true });
          b.box(colour, 0.05, 1.3, 2.1, at(9.2), 10.4, place.z + dz + 1.05, { solid: false });
        }
        // The porte-cochère: gold, on four columns, lit underneath
        canopy(b, at(27), place.z, 10, 18, 5.2, 0xb45309, true);
        b.box(0xd4af37, 10.4, 0.5, 18.4, at(27), 5.55, place.z, { solid: false });
        // The lobby: a glass podium two floors high
        b.box(0xe7e5e4, 16, 9, 54, at(39), 0, place.z);
        b.box(0x5b8fc4, 0.1, 7.6, 50, at(30.98), 0.4, place.z, { solid: false, pane: true });
        for (let z = place.z - 25; z <= place.z + 25.01; z += 2.5) b.box(0xd4af37, 0.2, 8, 0.15, at(31.1), 0, z, { solid: false });
        b.box(0xd4af37, 0.4, 0.6, 54.4, at(31), 9, place.z, { solid: false });
        obstruct(31, 47, place.z - 27, place.z + 27, 9);
        // The tower of rooms, with balconies on every floor, the gold band at the top
        const top = tower(b, { x: at(41), z: place.z, w: 14, d: 62, floors: 18, storey: 3.3, frame: 0xf5f5f4, glass: 0x6f93b8, band: 0xd4af37, lit: 0.35, face: s < 0 ? 1 : -1, from: 3 }, 3330);
        for (let f = 3; f < 18; f++) b.box(0xf5f5f4, 1.2, 0.18, 60, at(33.4), f * 3.3, place.z, { solid: false });
        obstruct(34, 48, place.z - 31, place.z + 31, top);
        lettering(group, at(33.8), top - 2.2, place.z, s, ['EKO GRAND HOTEL'], 24, 3, '#b45309');
        lettering(group, at(26.9), 6.9, place.z, s, ['★★★★★  EKO GRAND HOTEL'], 12, 1.2, '#78350f');
        // Valet bays either side of the drop-off, palms on the frontage, lamps on the drive
        const bays: Bay[] = [];
        const nose = (s * Math.PI) / 2;
        bays.push(...bayRow(b, at(22.2), z0 + 4, place.z - 11, nose, 0.8, 3331), ...bayRow(b, at(22.2), place.z + 11, z0 + L - 4, nose, 0.8, 3332));
        for (const bay of bays) { const f = bayFootprint(bay); this.obstructions.push({ owner: place.id, ...f, height: 1.5, structure: false }); }
        const cars = parkedCars(bays, 3330);
        if (cars) group.add(cars);
        palms(b, at(1), z0 + 4, place.z - 9, 7);
        palms(b, at(1), place.z + 9, z0 + L - 4, 7);
        lamps(b, at(3), place.z - 8, place.z + 8, 16, 7);
        pylon(b, group, at(1.4), z0 + L - 4, ['EKO GRAND HOTEL', '★★★★★ · Rooms · Pool · Restaurant'], '#b45309', 9, 4.6);
        card = { name: 'Eko Grand Hotel', category: 'Hotel', description: 'A five-star tower by the road: the drive round the fountain, the gold canopy, rooms with balconies, room service. Sleep like a big man.' };
        break;
      }
      case 'nicon-hotel': {
        // By the toll gate: two towers of green-blue glass rising from one podium, joined by a sky
        // bridge near the top, the gold canopy over the drop-off, the drive round a fountain with the
        // flags, valet bays and palms; the name lit on both towers
        const L = place.length;
        const at = (d: number) => faceX + s * d;
        const obstruct = (d0: number, d1: number, za: number, zb: number, height: number) =>
          this.obstructions.push({ owner: place.id, minX: Math.min(at(d0), at(d1)), maxX: Math.max(at(d0), at(d1)), minZ: za, maxZ: zb, height, structure: true });
        asphalt(b, at(2), at(24), z0 + 2, z0 + L - 2);
        b.cylinder(0x4d7c0f, 5.5, 0.4, at(13), 0, place.z, { sides: 32 });
        b.cylinder(0xd6d3d1, 3, 0.7, at(13), 0, place.z, { sides: 28 }).cylinder(0x22d3ee, 2.7, 0.05, at(13), 0.66, place.z, { sides: 28, glow: true });
        b.cylinder(0xe0f2fe, 0.18, 2.4, at(13), 0.7, place.z, { sides: 8, glow: true, solid: false });
        obstruct(8, 18, place.z - 5.5, place.z + 5.5, 1);
        for (const [dz, colour] of [[-4, 0x15803d], [0, 0xc8a24a], [4, 0x15803d]] as const) {
          b.cylinder(0xe5e7eb, 0.07, 12, at(8.5), 0, place.z + dz, { solid: true });
          b.box(colour, 0.05, 1.3, 2.1, at(8.5), 10.4, place.z + dz + 1.05, { solid: false });
        }
        canopy(b, at(25), place.z, 9, 20, 5.4, 0xc8a24a, true);
        // The podium, glass and gold
        b.box(0xf5f5f4, 18, 10, L - 12, at(38), 0, place.z);
        b.box(0x4f9d97, 0.1, 8.4, L - 16, at(28.98), 0.5, place.z, { solid: false, pane: true });
        for (let z = z0 + 8; z <= z0 + L - 8.01; z += 2.6) b.box(0xc8a24a, 0.2, 9, 0.15, at(29.1), 0, z, { solid: false });
        obstruct(29, 47, z0 + 6, z0 + L - 6, 10);
        // The towers and the sky bridge between them
        const face = s < 0 ? 1 : -1;
        const tops: number[] = [];
        for (const dz of [-17, 17]) tops.push(tower(b, { x: at(38), z: place.z + dz, w: 16, d: 22, floors: 24, storey: 3.3, frame: 0xf8fafc, glass: 0x4f9d97, band: 0xc8a24a, lit: 0.35, face: face as -1 | 1, from: 3 }, 1060 + dz));
        b.box(0x4f9d97, 10, 6.6, 12, at(38), 66, place.z, { solid: false, pane: true }).box(0xc8a24a, 10.4, 0.5, 12.4, at(38), 72.6, place.z, { solid: false });
        for (const dz of [-17, 17]) obstruct(30, 46, place.z + dz - 11, place.z + dz + 11, tops[0]);
        for (const dz of [-17, 17]) lettering(group, at(29.95), tops[0] - 3, place.z + dz, s, ['NICON'], 12, 2.6, '#0f766e');
        lettering(group, at(24.4), 7, place.z, s, ['NICON HOTEL'], 10, 1.3, '#1c1917');
        const bays: Bay[] = [];
        const nose = (s * Math.PI) / 2;
        bays.push(...bayRow(b, at(20.5), z0 + 4, place.z - 12, nose, 0.8, 1061), ...bayRow(b, at(20.5), place.z + 12, z0 + L - 4, nose, 0.8, 1062));
        for (const bay of bays) { const f = bayFootprint(bay); this.obstructions.push({ owner: place.id, ...f, height: 1.5, structure: false }); }
        const cars = parkedCars(bays, 1060, ['range_rover', 'gwagon', 'gwagon', 'cullinan', 'luxury_sedan'], [0x111827, 0xf8fafc, 0x1e293b, 0x9ca3af]);
        if (cars) group.add(cars);
        palms(b, at(1), z0 + 4, place.z - 9, 7);
        palms(b, at(1), place.z + 9, z0 + L - 4, 7);
        pylon(b, group, at(1.4), z0 + L - 4, ['NICON HOTEL', 'Lekki toll gate · Rooms · Pool · Spa'], '#0f766e', 9, 4.6);
        card = { name: 'Nicon Hotel', category: 'Hotel', description: 'The twin glass towers by the toll gate: deluxe rooms and the presidential suite, the terrace restaurant, the bar and the pool. Lagos at its most expensive.' };
        break;
      }
      case 'chevron-hq': {
        // A guarded campus: a high green fence along the road, the gate with its barrier and guard
        // house under the company's arch, a drive between lawns and palms to the glass headquarters
        // fourteen floors high with a helipad on its roof, office blocks either side, the flags, a
        // car park of staff SUVs
        const L = place.length;
        const at = (d: number) => faceX + s * d;
        const obstruct = (d0: number, d1: number, za: number, zb: number, height: number, structure = true) =>
          this.obstructions.push({ owner: place.id, minX: Math.min(at(d0), at(d1)), maxX: Math.max(at(d0), at(d1)), minZ: za, maxZ: zb, height, structure });
        b.ground(0x4d7c0f, place.depth - 2, L - 2, at((place.depth - 2) / 2 + 1), 0.018, place.z);
        asphalt(b, at(1), at(58), place.z - 5, place.z + 5);
        // The fence and the gate
        for (const [za, zb] of [[z0 + 1, place.z - 7], [place.z + 7, z0 + L - 1]] as const) {
          for (let z = za; z < zb; z += 3) b.box(0x14532d, 0.12, 2.6, 0.12, at(1), 0, z, { solid: false });
          b.box(0x166534, 0.05, 2.2, zb - za, at(1), 0.2, (za + zb) / 2, { solid: false });
          obstruct(0.8, 1.2, za, zb, 2.6);
        }
        for (const dz of [-7, 7]) b.box(0x0c4a6e, 1, 5, 1, at(1), 0, place.z + dz);
        b.box(0x0c4a6e, 1, 1.4, 15, at(1), 5, place.z, { solid: false });
        lettering(group, at(0.4), 5.7, place.z, s, ['CHEVRON NIGERIA LIMITED · Lekki Campus'], 13.5, 1.1, '#0c4a6e');
        b.box(0xdc2626, 0.15, 0.15, 9, at(3), 1.0, place.z, { solid: false });
        b.box(0xf8fafc, 2.6, 2.8, 2.6, at(4.5), 0, place.z - 9).box(0x0c4a6e, 2.8, 0.3, 2.8, at(4.5), 2.8, place.z - 9, { solid: false });
        obstruct(3.2, 5.8, place.z - 10.3, place.z - 7.7, 2.8);
        // The headquarters and its helipad; the office blocks either side
        const top = tower(b, { x: at(72), z: place.z, w: 26, d: 40, floors: 14, storey: 3.6, frame: 0xf8fafc, glass: 0x4d86ad, band: 0xb91c1c, lit: 0.5, face: s < 0 ? 1 : -1, from: 2 }, 3185);
        obstruct(59, 85, place.z - 20, place.z + 20, top);
        b.cylinder(0x374151, 6, 0.1, at(72), top + 0.2, place.z, { solid: false, sides: 24 });
        b.box(0xf8fafc, 0.7, 0.05, 4, at(72) - 1.2, top + 0.32, place.z, { solid: false }).box(0xf8fafc, 0.7, 0.05, 4, at(72) + 1.2, top + 0.32, place.z, { solid: false }).box(0xf8fafc, 2.4, 0.05, 0.7, at(72), top + 0.32, place.z, { solid: false });
        lettering(group, at(58.9), top - 3, place.z, s, ['CHEVRON'], 16, 3, '#0c4a6e');
        canopy(b, at(57), place.z, 5, 14, 4.6, 0x0c4a6e, true);
        for (const dz of [-44, 44]) {
          const t2 = tower(b, { x: at(60), z: place.z + dz, w: 24, d: 26, floors: 4, storey: 3.6, frame: 0xf1f5f9, glass: 0x5b7fb8, band: 0x0c4a6e, lit: 0.4, face: s < 0 ? 1 : -1 }, 3185 + dz);
          obstruct(48, 72, place.z + dz - 13, place.z + dz + 13, t2);
        }
        // Lawns and palms along the drive, the flags, a fountain
        palms(b, at(8), place.z + 10, z0 + L - 6, 9);
        palms(b, at(8), z0 + 6, place.z - 12, 9);
        for (let d = 12; d < 54; d += 8) for (const dz of [-6.5, 6.5]) palm(b, at(d), place.z + dz, 6.5, d);
        for (const [dz, colour] of [[-3, 0x15803d], [0, 0x0c4a6e], [3, 0xb91c1c]] as const) {
          b.cylinder(0xe5e7eb, 0.07, 12, at(52), 0, place.z + 10 + dz, { solid: true });
          b.box(colour, 0.05, 1.3, 2.1, at(52), 10.4, place.z + 10 + dz + 1.05, { solid: false });
        }
        b.cylinder(0xd6d3d1, 3.2, 0.7, at(40), 0, place.z - 14, { sides: 28 }).cylinder(0x38bdf8, 2.9, 0.05, at(40), 0.66, place.z - 14, { sides: 28, glow: true });
        obstruct(36.8, 43.2, place.z - 17.2, place.z - 10.8, 1);
        // The staff car park: SUVs in rows
        const bays: Bay[] = [];
        bays.push(...bayRow(b, at(22), place.z + 14, z0 + L - 6, (-s * Math.PI) / 2, 0.85, 3186), ...bayRow(b, at(27), place.z + 14, z0 + L - 6, (s * Math.PI) / 2, 0.8, 3187));
        asphalt(b, at(18), at(32), place.z + 12, z0 + L - 4);
        for (const bay of bays) { const f = bayFootprint(bay); this.obstructions.push({ owner: place.id, ...f, height: 1.5, structure: false }); }
        const cars = parkedCars(bays, 3188, ['gwagon', 'hilux', 'range_rover', 'gwagon', 'luxury_sedan'], [0x111827, 0xf8fafc, 0x9ca3af, 0x1e293b]);
        if (cars) group.add(cars);
        card = { name: 'Chevron Nigeria', category: 'Oil & gas headquarters', description: 'The guarded Lekki campus of Chevron Nigeria: engineers with the right certificates are taken on, paid the best in Lagos and housed in the staff estate.' };
        break;
      }
      case 'estate-1004': {
        // 1004: the estate wall and its gate with the security post, the tall blocks of flats inside
        // with a balcony on every floor, cars parked between them, a playground, palms
        const L = place.length;
        const at = (d: number) => faceX + s * d;
        const obstruct = (d0: number, d1: number, za: number, zb: number, height: number, structure = true) =>
          this.obstructions.push({ owner: place.id, minX: Math.min(at(d0), at(d1)), maxX: Math.max(at(d0), at(d1)), minZ: za, maxZ: zb, height, structure });
        asphalt(b, at(1), at(place.depth - 1), z0 + 1, z0 + L - 1);
        for (const [za, zb] of [[z0 + 1, place.z - 5], [place.z + 5, z0 + L - 1]] as const) {
          b.box(0xe7e5e4, 0.4, 2.6, zb - za, at(1), 0, (za + zb) / 2);
          b.box(0x0f766e, 0.42, 0.3, zb - za, at(1), 2.3, (za + zb) / 2, { solid: false });
          obstruct(0.8, 1.2, za, zb, 2.6);
        }
        for (const dz of [-5, 5]) b.box(0x0f766e, 0.9, 3.6, 0.9, at(1), 0, place.z + dz);
        b.box(0xdc2626, 0.15, 0.15, 8.5, at(2.2), 1.0, place.z, { solid: false });
        b.box(0xf8fafc, 2.4, 2.6, 2.4, at(3.5), 0, place.z + 7).box(0x0f766e, 2.6, 0.3, 2.6, at(3.5), 2.6, place.z + 7, { solid: false });
        obstruct(2.3, 4.7, place.z + 5.8, place.z + 8.2, 2.6);
        lettering(group, at(0.4), 3.2, place.z - 14, s, ['1004 ESTATE'], 7, 1.2, '#0f766e');
        // Four blocks of flats, fourteen floors, balconies on every floor of the face to the road
        const face = (s < 0 ? 1 : -1) as -1 | 1;
        for (const d of [36, 68]) for (const dz of [-22, 22]) {
          const top = tower(b, { x: at(d), z: place.z + dz, w: 16, d: 24, floors: 14, storey: 3.1, frame: 0xf3ead8, glass: 0x334155, band: 0x0f766e, lit: 0.35, face, flats: true }, 970 + d + dz);
          for (let f = 1; f < 14; f++) for (let i = 0; i < 4; i++) {
            const z = place.z + dz - 9 + i * 6;
            b.box(0xf3ead8, 1.1, 0.12, 4.2, at(d - 8.5), f * 3.1, z, { solid: false });
            b.box(0x94a3b8, 0.05, 1.0, 4.2, at(d - 9.05), f * 3.1 + 0.12, z, { solid: false });
          }
          obstruct(d - 8, d + 8, place.z + dz - 12, place.z + dz + 12, top);
        }
        // Cars parked in front of the blocks, a playground, palms along the wall
        const bays: Bay[] = [];
        for (const dz of [-22, 22]) bays.push(...bayRow(b, at(22), place.z + dz - 11, place.z + dz + 11, (s * Math.PI) / 2, 0.75, 971 + dz));
        bays.push(...bayRow(b, at(52), z0 + 4, place.z - 10, (s * Math.PI) / 2, 0.7, 973), ...bayRow(b, at(52), place.z + 10, z0 + L - 4, (-s * Math.PI) / 2, 0.7, 974));
        for (const bay of bays) { const f = bayFootprint(bay); this.obstructions.push({ owner: place.id, ...f, height: 1.5, structure: false }); }
        const cars = parkedCars(bays, 975);
        if (cars) group.add(cars);
        b.ground(0xf97316, 8, 8, at(52), 0.03, place.z);
        b.box(0xfacc15, 3, 0.15, 0.5, at(52), 1.6, place.z - 2, { solid: false }).box(0x2563eb, 0.12, 1.6, 0.12, at(50.6), 0, place.z - 2, { solid: false }).box(0x2563eb, 0.12, 1.6, 0.12, at(53.4), 0, place.z - 2, { solid: false });
        b.box(0xdc2626, 0.8, 1.4, 3, at(53), 0, place.z + 2, { solid: false, pitch: 0.4 });
        palms(b, at(3), z0 + 4, place.z - 9, 8);
        palms(b, at(3), place.z + 11, z0 + L - 4, 8);
        pylon(b, group, at(1.2), z0 + L - 3, ['1004 ESTATE', 'Victoria Island · Flats to let and sell'], '#0f766e', 7, 4.2);
        card = { name: '1004 Estate', category: 'Residential estate', description: 'Victoria Island\'s great estate of flats: tall blocks with balconies over the lagoon, 24-hour power and security. Rent or buy at the estate office.' };
        break;
      }
      case 'bonny-camp': {
        // The barracks behind their wall, army green with a white top: the gate with its sentry box
        // and the name over it, the parade ground with the flags, the long barrack blocks, the
        // officers' mess, army trucks and an armoured carrier in a row
        const L = place.length;
        const at = (d: number) => faceX + s * d;
        const obstruct = (d0: number, d1: number, za: number, zb: number, height: number, structure = true) =>
          this.obstructions.push({ owner: place.id, minX: Math.min(at(d0), at(d1)), maxX: Math.max(at(d0), at(d1)), minZ: za, maxZ: zb, height, structure });
        b.ground(0x8a8a6e, place.depth - 2, L - 2, at((place.depth - 2) / 2 + 1), 0.018, place.z);
        for (const [za, zb] of [[z0 + 1, place.z - 6], [place.z + 6, z0 + L - 1]] as const) {
          b.box(0x4d5b2a, 0.5, 3, zb - za, at(1), 0, (za + zb) / 2);
          b.box(0xf3f3ef, 0.55, 0.35, zb - za, at(1), 3, (za + zb) / 2, { solid: false });
          obstruct(0.7, 1.3, za, zb, 3.3);
        }
        for (const dz of [-6, 6]) b.box(0x4d5b2a, 1.2, 5, 1.2, at(1), 0, place.z + dz);
        b.box(0x4d5b2a, 1.2, 1.4, 13.2, at(1), 5, place.z, { solid: false });
        lettering(group, at(0.35), 5.7, place.z, s, ['NIGERIAN ARMY · BONNY CAMP'], 11.5, 1.1, '#4d5b2a');
        b.box(0xdc2626, 0.15, 0.15, 10, at(2.4), 1.0, place.z, { solid: false });
        for (let i = 0; i < 5; i++) b.box(0xf8fafc, 0.16, 0.16, 0.9, at(2.4), 1.0, place.z - 4 + i * 2, { solid: false });
        b.box(0x4d5b2a, 2, 2.6, 2, at(3.5), 0, place.z - 8.5).box(0xf3f3ef, 2.2, 0.3, 2.2, at(3.5), 2.6, place.z - 8.5, { solid: false });
        obstruct(2.5, 4.5, place.z - 9.5, place.z - 7.5, 2.6);
        // The parade ground and its flags, the saluting dais
        asphalt(b, at(14), at(50), place.z - 26, place.z + 26);
        for (let i = 0; i < 6; i++) b.ground(0xf1f5f9, 0.2, 50, at(17 + i * 6), 0.03, place.z);
        for (const [dz, colour] of [[-3, 0x15803d], [0, 0xdc2626], [3, 0x15803d]] as const) {
          b.cylinder(0xe5e7eb, 0.08, 14, at(54), 0, place.z + dz, { solid: true });
          b.box(colour, 0.05, 1.4, 2.2, at(54), 12.4, place.z + dz + 1.1, { solid: false });
        }
        b.box(0x4d5b2a, 4, 1.2, 8, at(55), 0, place.z + 12).box(0xf3f3ef, 4.4, 0.25, 8.4, at(55), 3.6, place.z + 12, { solid: false });
        obstruct(53, 57, place.z + 8, place.z + 16, 1.2);
        // The barrack blocks along each side, the officers' mess at the back
        for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
          const z = place.z + side * (36 + i * 0) ;
          const d0 = 12 + i * 26;
          b.box(0xe8e2c8, 22, 7, 12, at(d0 + 11), 0, z + side * 0);
          b.box(0x4d5b2a, 22.4, 0.5, 12.4, at(d0 + 11), 7, z, { solid: false });
          for (let w = 0; w < 7; w++) for (const fl of [0, 1]) framedWindow(b, at(d0 + 2 + w * 3), 1 + fl * 3.4, z - side * 6, side > 0 ? Math.PI : 0, 1.3, 1.2);
          // And on the backs, which the streets behind the camp look at
          for (let w = 0; w < 4; w++) for (const fl of [0, 1]) framedWindow(b, at(d0 + 3 + w * 5.3), 1 + fl * 3.4, z + side * 6, side > 0 ? 0 : Math.PI, 1.3, 1.2);
          obstruct(d0, d0 + 22, z - 6, z + 6, 7.5);
        }
        b.box(0xf3f3ef, 16, 6.5, 22, at(76), 0, place.z).box(0x4d5b2a, 16.4, 0.6, 22.4, at(76), 6.5, place.z, { solid: false });
        canopy(b, at(66.5), place.z, 3, 8, 3.6, 0x4d5b2a, true);
        obstruct(68, 84, place.z - 11, place.z + 11, 7);
        lettering(group, at(67.9), 5.4, place.z, s, ['OFFICERS\' MESS'], 7, 0.9, '#4d5b2a');
        // Army trucks and an armoured carrier in a row by the wall
        for (let i = 0; i < 4; i++) {
          const z = z0 + 10 + i * 6;
          const apc = i === 3;
          b.box(0x4d5b2a, apc ? 2.8 : 2.4, apc ? 2.2 : 1.6, apc ? 6.5 : 7, at(8), 0.5, z, { solid: false });
          if (!apc) b.box(0x3f4a22, 2.4, 1.4, 4.2, at(8), 2.1, z + 1.2, { solid: false }).box(0x1f2937, 2.3, 0.9, 1.4, at(8), 2.0, z - 2.4, { solid: false });
          else b.box(0x3f4a22, 1.4, 0.7, 1.6, at(8), 2.7, z, { solid: false }).box(0x1f2937, 0.2, 0.2, 2.2, at(8), 3.0, z - 1.6, { solid: false });
          for (const dz of [-2.2, 0, 2.2]) for (const side of [-1, 1]) b.cylinder(0x111111, 0.5, 0.4, at(8) + side * 1.25, 0.5, z + dz, { pitch: Math.PI / 2, sides: 12, solid: false });
          obstruct(6.6, 9.4, z - 3.5, z + 3.5, 3);
        }
        pylon(b, group, at(1.2), z0 + L - 3, ['BONNY CAMP', 'Victoria Island · Mammy Market inside'], '#4d5b2a', 7, 4.2);
        card = { name: 'Bonny Camp', category: 'Army barracks', description: 'The Nigerian Army\'s barracks on Victoria Island: the parade ground, the barrack blocks, the officers\' mess, and inside the gate the famous Mammy Market for pepper soup and cold drinks.' };
        break;
      }
      case 'lekki-phase-1': {
        // Lekki Phase 1: the estate gate under its arch with the barrier and the security post, the
        // estate office by the gate, the avenue running in between palms and lamps, lanes either
        // side, and the walled compounds along them: two-storey duplexes, some with hipped roofs and
        // some flat and modern, each behind its wall and gate with a car in the drive
        const L = place.length;
        const D = place.depth;
        const at = (d: number) => faceX + s * d;
        const obstruct = (d0: number, d1: number, za: number, zb: number, height: number, structure = true) =>
          this.obstructions.push({ owner: place.id, minX: Math.min(at(d0), at(d1)), maxX: Math.max(at(d0), at(d1)), minZ: za, maxZ: zb, height, structure });
        b.ground(0x5b8a3a, D - 2, L - 2, at((D - 2) / 2 + 1), 0.018, place.z);
        // The perimeter wall along the road, the gate, the arch and the barrier
        for (const [za, zb] of [[z0 + 1, place.z - 6], [place.z + 6, z0 + L - 1]] as const) {
          b.box(0xf1ede4, 0.4, 2.6, zb - za, at(1), 0, (za + zb) / 2);
          b.box(0x1e3a5f, 0.42, 0.25, zb - za, at(1), 2.4, (za + zb) / 2, { solid: false });
          obstruct(0.8, 1.2, za, zb, 2.6);
        }
        for (const dz of [-6, 6]) b.box(0xf1ede4, 1.2, 6, 1.2, at(1), 0, place.z + dz);
        b.box(0x1e3a5f, 1.2, 1.3, 13.2, at(1), 6, place.z, { solid: false });
        lettering(group, at(0.35), 6.65, place.z, s, ['LEKKI PHASE 1'], 9, 1.1, '#1e3a5f');
        b.box(0xdc2626, 0.15, 0.15, 10, at(2.4), 1.0, place.z, { solid: false });
        for (let i = 0; i < 5; i++) b.box(0xf8fafc, 0.16, 0.16, 0.9, at(2.4), 1.0, place.z - 4 + i * 2, { solid: false });
        b.box(0xf8fafc, 2.4, 2.6, 2.4, at(4), 0, place.z - 8.5).box(0x1e3a5f, 2.7, 0.3, 2.7, at(4), 2.6, place.z - 8.5, { solid: false });
        obstruct(2.8, 5.2, place.z - 9.7, place.z - 7.3, 2.6);
        // The avenue in, the lanes either side of it
        asphalt(b, at(1), at(D - 4), place.z - 5, place.z + 5);
        for (const zs of [-1, 1]) asphalt(b, at(14), at(D - 2), place.z + zs * 30 - 3, place.z + zs * 30 + 3);
        asphalt(b, at(102.5), at(D - 2), place.z - 33, place.z + 33);
        for (let d = 6; d < D - 6; d += 6) b.ground(0xf8fafc, 2.4, 0.15, at(d), 0.03, place.z);
        for (let d = 20; d < D - 6; d += 22) for (const zs of [-1, 1]) palm(b, at(d), place.z + zs * 6.6, 6.2 + (d % 3) * 0.4, d * zs);
        for (let d = 33; d < D - 6; d += 22) for (const zs of [-1, 1]) {
          b.cylinder(0x9ca3af, 0.09, 6, at(d), 0, place.z + zs * 5.6, { solid: true });
          b.box(0xfff7d6, 1.0, 0.06, 0.3, at(d), 5.95, place.z + zs * 5.2, { solid: false, glow: true });
        }
        // The estate office by the gate
        b.box(0xf8fafc, 9, 4, 12, at(9), 0, place.z + 16).box(0x1e3a5f, 9.4, 0.4, 12.4, at(9), 4, place.z + 16, { solid: false });
        b.box(0x334155, 0.06, 2.2, 3, at(4.47), 0, place.z + 13, { solid: false });
        lettering(group, at(4.42), 3.0, place.z + 17.5, s, ['ESTATE OFFICE'], 5, 0.7, '#1e3a5f');
        obstruct(4.5, 13.5, place.z + 10, place.z + 22, 4.4);
        // The compounds: four deep, two rows either side of the avenue, the gate facing the road in
        const walls = [0xf5f0e6, 0xe7e5e4, 0xfaf7f0, 0xd6d3d1, 0xf1ead8];
        const roofs = [0x7f1d1d, 0x374151, 0x92400e];
        const bays: Bay[] = [];
        let n = 0;
        for (const dc of [26, 48, 70, 92]) for (const zs of [-1, 1]) for (const row of [16, 44]) {
          const zc = place.z + zs * row;
          const gateZ = zc - zs * 9;
          n++;
          // The wall round the compound, a gap for the gate on the side toward the road in
          b.box(0xe7e2d6, 20, 2.2, 0.3, at(dc), 0, zc + zs * 9);
          obstruct(dc - 10, dc + 10, zc + zs * 9 - 0.2, zc + zs * 9 + 0.2, 2.2);
          for (const d of [dc - 10, dc + 10]) { b.box(0xe7e2d6, 0.3, 2.2, 18, at(d), 0, zc); obstruct(d - 0.2, d + 0.2, zc - 9, zc + 9, 2.2); }
          for (const [d0, d1] of [[dc - 10, dc - 2], [dc + 3, dc + 10]] as const) {
            b.box(0xe7e2d6, d1 - d0, 2.2, 0.3, at((d0 + d1) / 2), 0, gateZ);
            obstruct(d0, d1, gateZ - 0.2, gateZ + 0.2, 2.2);
          }
          b.box(0x111827, 5, 2.0, 0.12, at(dc + 0.5), 0, gateZ, { solid: false });
          obstruct(dc - 2, dc + 3, gateZ - 0.1, gateZ + 0.1, 2.0);
          // The house: two storeys, windows all round, a balcony on the side toward the road in
          const wall = walls[n % walls.length];
          const hd = dc + 2;
          const hz = zc + zs * 3;
          obstruct(hd - 5.5, hd + 5.5, hz - 5.5, hz + 5.5, 6.6);
          duplex(b, at(hd), hz, zs > 0 ? Math.PI : 0, wall, n % 2 ? roofs[n % roofs.length] : null, n);
          // A car in the drive (most of them)
          if (n % 4 !== 0) bays.push({ x: at(dc + 0.5), z: gateZ + zs * 3.2, yaw: 0 });
        }
        for (const bay of bays) { const f = bayFootprint(bay); this.obstructions.push({ owner: place.id, ...f, height: 1.5, structure: false }); }
        const cars = parkedCars(bays, 2950);
        if (cars) group.add(cars);
        palms(b, at(3), z0 + 4, place.z - 10, 9);
        palms(b, at(3), place.z + 24, z0 + L - 4, 9);
        pylon(b, group, at(1.2), z0 + L - 3, ['LEKKI PHASE 1', 'Lekki · Estate office inside the gate'], '#1e3a5f', 7, 4.2);
        card = { name: 'Lekki Phase 1', category: 'Residential estate', description: 'The best-known estate on the Lekki side: duplexes behind their walls along Admiralty Way, a manned gate, the estate office by it. Rent or buy a house from the agent inside.' };
        break;
      }
      case 'chrisland-school':
      case 'greensprings-school': {
        // A private school's campus: the fence and the gate under the school's name, the drive to
        // the main block (three floors of classrooms behind long open corridors, the school colour
        // along each floor), the second block, the assembly ground with the flags, the football
        // field with its goals and the basketball court, the yellow school buses in a row
        const green = place.id === 'greensprings-school';
        const colour = green ? 0x166534 : 0x7f1d1d;
        const ink = green ? '#166534' : '#7f1d1d';
        const title = green ? 'GREENSPRINGS SCHOOL' : 'CHRISLAND SCHOOL';
        const L = place.length;
        const D = place.depth;
        const at = (d: number) => faceX + s * d;
        const obstruct = (d0: number, d1: number, za: number, zb: number, height: number, structure = true) =>
          this.obstructions.push({ owner: place.id, minX: Math.min(at(d0), at(d1)), maxX: Math.max(at(d0), at(d1)), minZ: za, maxZ: zb, height, structure });
        b.ground(0x6b8f3e, D - 2, L - 2, at((D - 2) / 2 + 1), 0.018, place.z);
        // The fence along the road: a low wall with railings, the gate pillars and the name over them
        for (const [za, zb] of [[z0 + 1, place.z - 6], [place.z + 6, z0 + L - 1]] as const) {
          b.box(0xf5f5f4, 0.5, 1.0, zb - za, at(1), 0, (za + zb) / 2);
          for (let z = za + 1; z < zb; z += 0.5) b.box(0x1f2937, 0.05, 1.4, 0.05, at(1), 1.0, z, { solid: false });
          b.box(colour, 0.12, 0.1, zb - za, at(1), 2.4, (za + zb) / 2, { solid: false });
          obstruct(0.7, 1.3, za, zb, 2.4);
        }
        for (const dz of [-6, 6]) b.box(colour, 1.2, 5.2, 1.2, at(1), 0, place.z + dz);
        b.box(0xf5f5f4, 1.2, 1.3, 13.2, at(1), 5.2, place.z, { solid: false });
        lettering(group, at(0.35), 5.85, place.z, s, [title], 11.5, 1.05, ink);
        b.box(0xf8fafc, 2.4, 2.6, 2.4, at(4), 0, place.z - 8.5).box(colour, 2.7, 0.3, 2.7, at(4), 2.6, place.z - 8.5, { solid: false });
        obstruct(2.8, 5.2, place.z - 9.7, place.z - 7.3, 2.6);
        // The drive to the main block, the turning circle with the flags
        asphalt(b, at(1), at(30), place.z - 5, place.z + 5);
        asphalt(b, at(24), at(32), place.z - 18, place.z + 18);
        for (const [dz, c] of [[-3, 0x15803d], [0, 0xf8fafc], [3, colour]] as const) {
          b.cylinder(0xe5e7eb, 0.07, 9, at(20), 0, place.z + dz + 9, { solid: true });
          obstruct(19.85, 20.15, place.z + dz + 8.85, place.z + dz + 9.15, 9);
          b.box(c, 0.05, 1.0, 1.6, at(20), 7.9, place.z + dz + 9.8, { solid: false });
        }
        // The main block: three floors, an open corridor along the front of each with the school
        // colour on its parapet, classroom windows and doors behind, the name on the roof edge
        const md = 40;
        const mw = Math.min(L - 30, 70);
        b.box(0xfaf7f0, 12, 10.5, mw, at(md), 0, place.z);
        obstruct(md - 6, md + 6, place.z - mw / 2, place.z + mw / 2, 10.5);
        for (let fl = 0; fl < 3; fl++) {
          const y = fl * 3.5;
          if (fl > 0) b.box(0xfaf7f0, 2.2, 0.25, mw, at(md - 7.1), y, place.z, { solid: false });
          if (fl > 0) b.box(colour, 0.15, 1.0, mw, at(md - 8.1), y + 0.25, place.z, { solid: false });
          for (let z = place.z - mw / 2 + 3; z < place.z + mw / 2 - 2; z += 4) {
            // A classroom's window: louvres in a steel frame with a burglar bar, and the door beside it with the class over it
            b.box(0x26323f, 0.06, 1.4, 2.2, at(md - 6.03), y + 1.0, z, { solid: false });
            for (let k = 0; k <= 4; k++) b.box(0xe5e7eb, 0.07, 1.46, 0.05, at(md - 6.08), y + 0.97, z - 1.1 + k * 0.55, { solid: false });
            for (let k = 0; k < 5; k++) b.box(0xb9d3df, 0.1, 0.04, 2.1, at(md - 6.1), y + 1.14 + k * 0.27, z, { solid: false });
            b.box(0xe5e7eb, 0.14, 0.08, 2.4, at(md - 6.12), y + 0.92, z, { solid: false });
            b.box(0x7c4a1e, 0.06, 2.2, 0.9, at(md - 6.03), y, z + 1.8, { solid: false }).box(0x5b3a1e, 0.1, 0.1, 1.06, at(md - 6.06), y + 2.2, z + 1.8, { solid: false }).box(colour, 0.06, 0.24, 0.7, at(md - 6.08), y + 2.42, z + 1.8, { solid: false });
          }
          for (let z = place.z - mw / 2 + 2; z <= place.z + mw / 2 - 2; z += 8) { b.box(0xfaf7f0, 0.35, 3.5, 0.35, at(md - 8.0), y, z, { solid: fl === 0 }); if (fl === 0) obstruct(md - 8.2, md - 7.8, z - 0.2, z + 0.2, 3.5); }
        }
        // The dado in the school colour along the ground floor, cream above it; the stair towers at the ends
        b.box(colour, 0.08, 0.85, mw, at(md - 6.02), 0, place.z, { solid: false });
        for (const e of [-1, 1]) {
          b.box(0xf3ead2, 7, 12.4, 4.6, at(md - 2.5), 0, place.z + e * (mw / 2 + 2.3)).box(colour, 7.2, 0.5, 4.8, at(md - 2.5), 12.4, place.z + e * (mw / 2 + 2.3), { solid: false });
          obstruct(md - 6, md + 1, place.z + e * (mw / 2 + 2.3) - 2.3, place.z + e * (mw / 2 + 2.3) + 2.3, 12.4);
          for (let k = 0; k < 4; k++) b.box(0x26323f, 0.06, 1.5, 1.6, at(md - 6.03), 1.2 + k * 2.9, place.z + e * (mw / 2 + 2.3), { solid: false });
        }
        // A pitched roof of long-span sheets over the block and its corridor, ribs down it
        {
          const roof = new THREE.Shape();
          roof.moveTo(-9, 0);
          roof.lineTo(7, 0);
          roof.lineTo(-0.6, 3.1);
          roof.closePath();
          const ridge = new THREE.ExtrudeGeometry(roof, { depth: mw + 1.6, bevelEnabled: false });
          ridge.translate(0, 0, -(mw + 1.6) / 2);
          if (s < 0) ridge.rotateY(Math.PI);
          b.shape(colour, ridge, at(md), 10.5, place.z);
          b.box(0xe5e7eb, 0.2, 0.35, mw + 1.8, at(md - 9), 10.3, place.z, { solid: false });
        }
        // Trees to sit under by the assembly ground, round benches at their feet
        for (const [dd, dz] of [[14, -20], [14, 22], [26, -30], [26, 30]] as const) {
          const tx = at(dd);
          const tz = place.z + dz;
          b.tree('almond', tx, tz, 7.2 / ALMOND_TALL, () => {
            b.cylinder(0x6b4a2b, 0.32, 3.2, tx, 0, tz, { sides: 10, topRadius: 0.22 });
            for (const [lx, ly, lz, r] of [[0, 4.2, 0, 2.3], [1.2, 3.8, 0.7, 1.7], [-1.1, 3.9, -0.8, 1.8], [0.3, 5.2, -0.4, 1.6]] as const) b.shape([0x2f7d32, 0x3b8f3a, 0x27692a][Math.round(r * 10) % 3], new THREE.IcosahedronGeometry(r, 1), tx + lx, ly, tz + lz);
          });
          obstruct(dd - 0.35, dd + 0.35, tz - 0.35, tz + 0.35, 3.2, false);
          b.cylinder(0xe7e5e4, 1.0, 0.42, tx, 0, tz, { sides: 20, solid: false }).cylinder(colour, 1.06, 0.06, tx, 0.42, tz, { sides: 20, solid: false });
        }
        // The assembly ground: paving with the lines the classes stand on
        b.ground(0xcfc8bb, 12, 30, at(20), 0.022, place.z - 21);
        for (let k = 0; k < 8; k++) b.ground(0xf8fafc, 9, 0.12, at(20), 0.027, place.z - 33 + k * 3.4);
        lettering(group, at(md - 8.4), 9.5, place.z, s, [title], 14, 1.2, ink);
        // The second block at the back, the hall beside it
        b.box(0xf1ede4, 10, 7, 30, at(D - 12), 0, place.z - L / 2 + 22).box(colour, 10.4, 0.6, 30.4, at(D - 12), 7, place.z - L / 2 + 22, { solid: false });
        obstruct(D - 17, D - 7, place.z - L / 2 + 7, place.z - L / 2 + 37, 7.6);
        for (let z = place.z - L / 2 + 10; z < place.z - L / 2 + 36; z += 4) for (const fl of [0, 1]) b.box(0x334155, 0.06, 1.3, 2.2, at(D - 17.03), 1 + fl * 3.4, z, { solid: false });
        // The football field with its lines and goals, the basketball court
        const fz = place.z + L / 2 - 26;
        const fd = D - 20;
        b.ground(0x4d9a2a, 26, 40, at(fd), 0.025, fz);
        for (const [w, l, dd, zz] of [[26, 0.15, 0, -20], [26, 0.15, 0, 20], [0.15, 40, -13, 0], [0.15, 40, 13, 0], [26, 0.15, 0, 0]] as const) b.ground(0xf8fafc, w, l, at(fd + dd), 0.03, fz + zz);
        for (const zz of [-20, 20]) {
          for (const dd of [-3.6, 3.6]) { b.cylinder(0xf8fafc, 0.06, 2.4, at(fd + dd), 0, fz + zz, { solid: true }); obstruct(fd + dd - 0.1, fd + dd + 0.1, fz + zz - 0.1, fz + zz + 0.1, 2.4); }
          b.box(0xf8fafc, 7.3, 0.1, 0.1, at(fd), 2.4, fz + zz, { solid: false });
        }
        b.ground(0xb45309, 15, 24, at(D - 12), 0.026, place.z - L / 2 + 50);
        for (const zz of [-11, 11]) {
          b.cylinder(0x6b7280, 0.08, 3.05, at(D - 12), 0, place.z - L / 2 + 50 + zz, { solid: true });
          obstruct(D - 12.2, D - 11.8, place.z - L / 2 + 49.8 + zz, place.z - L / 2 + 50.2 + zz, 3);
          b.box(0xf8fafc, 1.8, 1.05, 0.06, at(D - 12), 3.0, place.z - L / 2 + 50 + zz * 0.96, { solid: false });
        }
        // The school buses in a row by the fence, yellow with the name along the side
        for (let i = 0; i < 4; i++) {
          const z = z0 + 8 + i * 4;
          b.box(0xfacc15, 9.5, 2.2, 2.5, at(10), 0.6, z, { solid: false }).box(0x1f2937, 8.2, 0.7, 2.52, at(10.3), 1.7, z, { solid: false }).box(colour, 9.52, 0.25, 2.52, at(10), 1.2, z, { solid: false });
          for (const dd of [-3, 3]) for (const side of [-1, 1]) b.cylinder(0x111111, 0.5, 0.35, at(10 + dd), 0.5, z + side * 1.2, { pitch: Math.PI / 2, sides: 12, solid: false });
          obstruct(5.2, 14.8, z - 1.3, z + 1.3, 2.8);
        }
        palms(b, at(3), place.z + 9, z0 + L - 4, 9);
        pylon(b, group, at(1.2), z0 + L - 3, [title, green ? 'Lekki · British & Nigerian curriculum' : 'Lekki · Nursery, primary & secondary'], ink, 7, 4.2);
        card = green
          ? { name: 'Greensprings School', category: 'Private school', description: 'IGCSE, A-levels and WAEC, boarding and day, a campus with its own field and courts. Admissions inside.' }
          : { name: 'Chrisland School', category: 'Private school', description: 'Chrisland\'s Lekki campus: nursery, primary and secondary, with its own field, courts and buses. Admissions inside.' };
        break;
      }
      case 'police-command': {
        // A walled compound: the gate with its barrier and the sentry's box, the yard with the patrol
        // vans and the cars brought in, the flags, and the headquarters of four floors with its portico
        const L = place.length;
        const at = (d: number) => faceX + s * d;
        const wall = (d0: number, d1: number, za: number, zb: number) => {
          const x0 = Math.min(at(d0), at(d1)) - 0.12;
          const x1 = Math.max(at(d0), at(d1)) + 0.12;
          b.box(0xf8fafc, x1 - x0, 2.4, zb - za, (x0 + x1) / 2, 0, (za + zb) / 2);
          b.box(0x1d4ed8, x1 - x0 + 0.02, 0.35, zb - za + 0.02, (x0 + x1) / 2, 1.5, (za + zb) / 2, { solid: false });
          this.obstructions.push({ owner: place.id, minX: x0, maxX: x1, minZ: za, maxZ: zb, height: 2.4, structure: true });
        };
        asphalt(b, at(1), at(place.depth - 1), z0 + 1, z0 + L - 1);
        wall(1, 1, z0 + 0.5, place.z - 5);
        wall(1, 1, place.z + 5, z0 + L - 0.5);
        wall(1, place.depth - 0.5, z0 + 0.3, z0 + 0.7);
        wall(1, place.depth - 0.5, z0 + L - 0.7, z0 + L - 0.3);
        wall(place.depth - 0.5, place.depth - 0.5, z0 + 0.5, z0 + L - 0.5);
        // The gate: its pillars, the barrier across, the sentry's box
        for (const dz of [-5, 5]) b.box(0x1d4ed8, 0.9, 3.2, 0.9, at(1), 0, place.z + dz);
        b.box(0xdc2626, 0.15, 0.15, 8.5, at(2.2), 1.0, place.z, { solid: false });
        for (let i = 0; i < 5; i++) b.box(0xf8fafc, 0.16, 0.16, 0.8, at(2.2), 1.0, place.z - 3.5 + i * 1.8, { solid: false });
        b.box(0xf8fafc, 2.4, 2.7, 2.4, at(3.6), 0, place.z + 7).box(0x1d4ed8, 2.6, 0.3, 2.6, at(3.6), 2.7, place.z + 7, { solid: false }).box(0x7dd3fc, 0.05, 0.9, 1.6, at(3.6) - s * 1.21, 1.2, place.z + 7, { solid: false });
        this.obstructions.push({ owner: place.id, minX: Math.min(at(2.4), at(4.8)), maxX: Math.max(at(2.4), at(4.8)), minZ: place.z + 5.8, maxZ: place.z + 8.2, height: 2.7, structure: true });
        // The flags in front of the building
        for (const [dz, colour] of [[-3, 0x15803d], [3, 0x1d4ed8]] as const) {
          b.cylinder(0xe5e7eb, 0.07, 11, at(20), 0, place.z + dz, { solid: true });
          b.box(colour, 0.05, 1.3, 2.1, at(20), 9.4, place.z + dz + 1.05, { solid: false });
        }
        // The headquarters: four floors, the portico, the name
        const top = tower(b, { x: at(37), z: place.z, w: 18, d: 50, floors: 4, storey: 3.6, frame: 0xf8fafc, glass: 0x5b7fb8, band: 0x1d4ed8, lit: 0.4, face: s < 0 ? 1 : -1 }, 3520);
        this.obstructions.push({ owner: place.id, minX: Math.min(at(28), at(46)), maxX: Math.max(at(28), at(46)), minZ: place.z - 25, maxZ: place.z + 25, height: top, structure: true });
        canopy(b, at(26), place.z, 4, 12, 4.4, 0x1d4ed8, true);
        lettering(group, at(27.9), top - 2.6, place.z, s, ['NIGERIA POLICE FORCE · LAGOS STATE COMMAND'], 30, 1.6, '#1d4ed8');
        lettering(group, at(23.9), 5.2, place.z, s, ['POLICE IS YOUR FRIEND · 112'], 10, 1.0, '#0f172a');
        // Patrol vans in a row by the building, the cars brought in by the wall
        const vans: Bay[] = [];
        for (let z = z0 + 6; z < place.z - 8; z += 3) vans.push({ x: at(23), z, yaw: (s * Math.PI) / 2 });
        const seized: Bay[] = [];
        for (let z = place.z + 12; z < z0 + L - 4; z += 3.2) seized.push({ x: at(8), z, yaw: (-s * Math.PI) / 2 + ((z * 13) % 5) * 0.06 });
        for (const c of [...vans, ...seized]) { const f = bayFootprint(c); this.obstructions.push({ owner: place.id, ...f, height: 1.5, structure: false }); }
        const vanMesh = parkedCars(vans, 3520, ['hilux', 'hilux'], [0x111827, 0x1e3a8a]);
        if (vanMesh) group.add(vanMesh);
        const seizedMesh = parkedCars(seized, 3521);
        if (seizedMesh) group.add(seizedMesh);
        pylon(b, group, at(0.8), z0 + 4, ['LAGOS STATE POLICE COMMAND', 'Ikeja · Emergency 112'], '#1d4ed8', 7, 4.4);
        card = { name: 'Lagos State Police Command', category: 'Police', description: 'The command headquarters behind its wall: report a crime, get your police report, ask for an escort, or bail somebody out. Bail is free.' };
        break;
      }
      case 'nis-passport': {
        plain('commercial', 3, 0xe7e5e4);
        flagpole(faceX - s * 1.1, place.z + place.length / 2 - 2.5);
        footprint(12);
        label('FEDERAL PASSPORT OFFICE', 'Alagbon · Capture · Collection', '#166534', 4.7, 22);
        card = { name: 'Federal Passport Office, Alagbon', category: 'Immigration', description: 'Apply, capture biometrics, and collect your Nigerian passport.' };
        break;
      }
      case 'consular-visa': {
        plain('commercial', 5, 0xf1f5f9);
        flagpole(faceX - s * 1.1, place.z + place.length / 2 - 2.5);
        footprint(10);
        label('VISA & CONSULAR DESK', 'Travel permits · Stamps · Advice', '#1e3a8a', 4.7, 20);
        card = { name: 'Visa & Consular Desk', category: 'Immigration', description: 'Bring your Nigerian passport and apply for a travel visa stamp.' };
        break;
      }
      case 'port-health': {
        plain('tenement', 2, 0xfefce8);
        flagpole(faceX - s * 1.1, place.z + place.length / 2 - 2.5);
        footprint(9);
        label('PORT HEALTH · YELLOW CARD', 'Airport Road · Yellow fever · Stamps', '#a16207', 4.2, 18);
        card = { name: 'Port Health · Yellow Card Centre', category: 'Health', description: 'Bring your Nigerian passport for the yellow fever jab and international certificate.' };
        break;
      }
      case 'bureau-fx': {
        plain('commercial', 3, 0xecfdf5);
        flagpole(faceX - s * 1.1, place.z + place.length / 2 - 2.5);
        footprint(9);
        label('BUREAU DE CHANGE', 'USD · GBP · Victoria Island rates', '#0f766e', 4.7, 18);
        card = { name: 'Adeola Odeku Bureau de Change', category: 'Finance', description: 'Change naira for US dollars or British pounds — and back.' };
        break;
      }
      case 'efcc-office': {
        plain('commercial', 5, 0xe7e5e4);
        flagpole(faceX - s * 1.1, place.z - place.length / 2 + 2.5);
        flagpole(faceX - s * 1.1, place.z + place.length / 2 - 2.5);
        footprint(14);
        label('EFCC ZONAL OFFICE', 'Economic and Financial Crimes Commission', '#14532d', 4.7, 22);
        card = { name: 'EFCC Zonal Office', category: 'Government office', description: 'Where the anti-graft agency asks where the money came from.' };
        break;
      }
      case 'ikeja-golf': {
        b.box(0x4d7c0f, place.depth, 0.06, place.length, depthMid, 0, place.z);
        for (let i = 0; i < 6; i++) {
          const x = faceX + s * (12 + (i % 3) * 22);
          const z = z0 + 18 + Math.floor(i / 3) * 44;
          b.cylinder(0x65a30d, 4, 0.08, x, 0.02, z, { sides: 20 });
          b.cylinder(0xf8fafc, 0.04, 2.2, x, 0, z).box(0xdc2626, 0.04, 0.5, 0.8, x, 1.7, z + 0.4);
        }
        for (let i = 0; i < 12; i++) shadeTree(b, faceX + s * (6 + (i % 4) * 22), z0 + 3 + Math.floor(i / 4) * 40, 7.5, i);
        // The clubhouse: a long low house under a tiled roof, its veranda on posts along the front
        const cz = z0 + place.length - 12;
        b.box(0xf0e6cf, 12, 4.4, 16, faceX + s * 7, 0, cz, { solid: false });
        gable(b, 0x8f3b2c, 0xf0e6cf, faceX + s * 6, 4.4, cz, 15, 16, 3.4, 'z', 0.9);
        windowRow(b, faceX + s, cz, toRoad(s), 15, 4, 1, 4, 1.8, 1.9, 0xf8f5ec);
        for (let i = 0; i < 5; i++) b.box(0xf8f5ec, 0.22, 4.2, 0.22, faceX - s * 1.2, 0, cz - 7.6 + i * 3.8, { solid: false });
        b.box(0xb9a98a, 2.6, 0.2, 16, faceX - s * 0.2, 0, cz, { solid: false });
        this.obstructions.push({ owner: place.id, minX: faceX + s * 7 - 6, maxX: faceX + s * 7 + 6, minZ: z0 + place.length - 20, maxZ: z0 + place.length - 4, height: 5, structure: true });
        label('IKEJA GOLF CLUB', 'Members & guests · 9 holes', '#14532d', 4.2, 20);
        card = { name: 'Ikeja Golf Club', category: 'Golf club', description: 'Nine holes on green grass, caddies, and the clubhouse bar after.' };
        break;
      }
      case 'lagoon-marina': {
        // A clubhouse on the shore, a pier out over the water along the shore, and berths off it
        b.box(0xf4f1ea, 12, 4, 20, faceX + s * 8, 0, place.z - 10, { solid: false });
        gable(b, 0x4d6f86, 0xf4f1ea, faceX + s * 8, 4, place.z - 10, 12, 20, 2.6, 'z', 0.9);
        windowRow(b, faceX + s * 2, place.z - 10, toRoad(s), 19, 5, 1, 4, 2, 1.9, 0xffffff);
        for (const e of [-1, 1]) windowRow(b, faceX + s * 8, place.z - 10 + e * 10, e > 0 ? 0 : Math.PI, 11, 3, 1, 4, 1.8, 1.9, 0xffffff);
        this.obstructions.push({ owner: place.id, minX: faceX + s * 2, maxX: faceX + s * 14, minZ: place.z - 20, maxZ: place.z, height: 4, structure: true });
        b.box(0xa16207, 4, 0.3, 26, 34, -0.3, EXPRESS.lagoonTo - 11);
        b.box(0xa16207, 170, 0.3, 4, 105, -0.3, MARINA.pierZ);
        for (let x = 22; x <= 190; x += 8) for (const dz of [-1.8, 1.8]) b.cylinder(0x78350f, 0.18, 3.4, x, -3.6, MARINA.pierZ + dz);
        for (const x of MARINA.berths) b.box(0xfacc15, 0.4, 0.5, 0.4, x - 15, 0, MARINA.pierZ - 1.7, { glow: true });
        label('EKO MARINA', 'Berths · Fuel · Yacht club', '#0e7490', 5, 20);
        card = { name: 'Eko Marina', category: 'Marina', description: 'Yachts and speedboats on the lagoon. Buy one, berth it here, take your people out on the water.' };
        break;
      }
      case 'private-airfield': {
        drawAirfield(b, (minX, maxX, minZ, maxZ, height) => this.obstructions.push({ owner: place.id, minX, maxX, minZ, maxZ, height, structure: true }));
        label('EKO EXECUTIVE AIRFIELD', 'Private jets · Charter · Fuel', '#1e3a8a', 7.4, 28);
        card = { name: 'Eko Executive Airfield', category: 'Private airfield', description: 'Private jets only. Buy one, park it on your stand, and fly anywhere in Nigeria when you like.' };
        break;
      }
      default: {
        const more = buildMorePlace({
          b, place, faceX, s, depthMid, z0, group, footprint,
          obstruct: (minX, maxX, minZ, maxZ, height) => this.obstructions.push({ owner: place.id, minX, maxX, minZ, maxZ, height, structure: true }),
          label,
        });
        if (more) {
          card = more;
          break;
        }
        // The government house: white, two tall storeys of windows, a portico of columns, the flag on the roof
        const roadside = toRoad(s);
        b.box(0xf2efe6, place.depth, 11, place.length, depthMid, 0, place.z, { solid: false });
        b.box(0xd6cfbf, place.depth + 0.3, 0.6, place.length + 0.3, depthMid, 0, place.z, { solid: false }).box(0xfbf9f4, place.depth + 0.9, 0.5, place.length + 0.9, depthMid, 10.6, place.z, { solid: false }).box(0xf2efe6, place.depth, 1, place.length, depthMid, 11.1, place.z, { solid: false });
        for (const e of [-1, 1]) windowRow(b, faceX, place.z + e * (place.length / 2 - 5.6), roadside, 10, 3, 2, 5.1, 1.4, 2.3, 0xfbf9f4);
        for (const e of [-1, 1]) windowRow(b, depthMid, place.z + (e * place.length) / 2, e > 0 ? 0 : Math.PI, place.depth - 3, 7, 2, 5.1, 1.4, 2.3, 0xfbf9f4);
        portico(b, 0xfbf9f4, faceX, place.z, s, 15, 10, 6, 1.7);
        archedWindow(b, faceX, 0.4, place.z, roadside, 2.4, 4.4, 0xfbf9f4, { glass: 0x4a2c17 });
        for (const dz of [-5, 5]) archedWindow(b, faceX, 1.2, place.z + dz, roadside, 1.5, 3.2, 0xfbf9f4);
        for (const dz of [-5, 0, 5]) archedWindow(b, faceX, 6, place.z + dz, roadside, 1.4, 2.6, 0xfbf9f4);
        flagpole(faceX + s * 1.5, place.z, 19);
        // The coat of arms' shield over the door
        b.box(0x0b7a43, 0.1, 1.1, 1, faceX - s * 2, 10.9, place.z, { solid: false });
        footprint(12);
        label('LAGOS STATE GOVERNMENT HOUSE', 'Alausa · Office of the Governor', '#14532d', 9.95, 14);
        card = { name: 'Lagos State Government House', category: 'Government', description: 'The seat of the state government. Petitions, permits and long queues.' };
      }
    }
    if (draw) {
      group.add(b.build(place.id, { kept: true }));
      return;
    }
    group.visible = false;
    // Drawn as if on the long road, and set down where it stands (see PlaceFrame)
    group.position.set(frame.origin.x, 0, frame.origin.z);
    group.rotation.y = frame.yaw;
    if (place.at) {
      for (let i = solidsBefore; i < this.obstructions.length; i++) this.obstructions[i] = frame.rect(this.obstructions[i]);
      for (let i = wholeBefore; i < whole.length; i++) {
        const body = whole[i];
        const to = body.front && frame.point(body.front.dx, body.front.dz);
        whole[i] = { ...frame.rect(body), ...(to ? { front: { dx: Math.round(to.x - frame.origin.x), dz: Math.round(to.z - frame.origin.z) } } : {}) };
      }
    }
    this.group.add(group);
    this.groups.set(place.id, group);
    const ground = placeGround(place);
    const door = placeDoor(place);
    this.parts.push({ group, x: (ground.minX + ground.maxX) / 2, z: (ground.minZ + ground.maxZ) / 2 });

    // The card: walk up to the front and see what can be done here
    const marker = new THREE.Mesh(new THREE.BoxGeometry(3, 4, 6), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    marker.position.set(faceX - s * 1.6, 2, place.z);
    group.add(marker);
    const id = `roadside-${place.id}`;
    this.names.set(place.id, card.name);
    this.interactive.push({ mesh: marker, id, name: card.name, category: card.category, description: card.description, interactionPoint: new THREE.Vector3(door.x, 0, door.z) });
    PlaceActions.register(id, this.actionFor(place.id, card.name));
  }

  /** Where a place's door is on the pavement, where the player comes out */
  private doorOf(placeId: string): THREE.Vector3 {
    const door = placeDoor(ROADSIDE.find((p) => p.id === placeId)!);
    return new THREE.Vector3(door.x, 0, door.z);
  }

  /** The harbour master: take one of the player's yachts out, or buy one */
  public yachtDesk(host: PlaceHost): void {
    const mine = this.hooks.mine('yacht');
    host.ask({ who: 'Harbour master', role: 'Eko Marina', text: mine.length ? 'Which one are we taking out today?' : 'You have no yacht berthed here yet.', choices: [
      ...mine.map((y) => ({ label: `Take "${y.label}" out on the lagoon`, note: 'Fun +40, Social +25', pick: () => this.hooks.cruise(y.uid) })),
      { label: mine.length ? 'Buy another, or repaint' : 'See yachts for sale', pick: () => this.hooks.openFleet('yacht') },
    ] });
  }

  /** The ground handler: fly one of the player's jets, or buy one */
  public jetDesk(host: PlaceHost): void {
    const mine = this.hooks.mine('jet');
    if (!mine.length) {
      host.ask({ who: 'Ground handler', role: 'Eko Executive Airfield', text: 'You have no jet on a stand here yet.', choices: [{ label: 'See jets for sale', pick: () => this.hooks.openFleet('jet') }] });
      return;
    }
    host.ask({ who: 'Ground handler', role: 'Eko Executive Airfield', text: 'Your crew is ready. Which jet are we flying?', choices: [
      ...mine.map((j) => ({ label: `Fly "${j.label}"`, pick: () => host.ask({ who: 'Captain', role: j.label, text: 'Where to?', choices: [
        { label: 'Abuja', note: 'Nnamdi Azikiwe Airport · fuel ₦2,500,000', pick: () => this.hooks.fly(j.uid, 'abuja') },
        { label: 'Port Harcourt', note: 'Port Harcourt Airport · fuel ₦2,000,000', pick: () => this.hooks.fly(j.uid, 'port_harcourt') },
      ] }) })),
      { label: 'Buy another, or repaint', pick: () => this.hooks.openFleet('jet') },
    ] });
  }

  /** What can be done at each place */
  private actionFor(placeId: string, name: string) {
    const act = (host: PlaceHost, arms: 'reach' | 'greet' | 'wave', seconds: number, effect: () => void) =>
      host.director.perform({ id: `${placeId} visit`, actor: host.actor, animation: { arms }, seconds, effect: () => { effect(); } });
    const pay = (host: PlaceHost, amount: number, what: string): boolean => {
      const paid = host.backend.processTransaction({ type: 'SHOP_PURCHASE', amount, description: `${what}, ${name}` });
      if (!paid.success) host.say(`That is ₦${amount.toLocaleString()}. You do not have enough.`, 'warning');
      return paid.success;
    };
    const menu: Record<string, { label: string; run(host: PlaceHost): void }> = {
      'sankofa-motors': {
        label: '🚗 Browse the cars',
        run: () => this.hooks.openApp('garage'),
      },
      'redemption-cathedral': {
        label: '⛪ Go in for the service',
        run: (host) => host.ask({ who: 'Usher', role: 'Redemption Cathedral', text: 'Welcome, brother, sister! Come and sit down.', choices: [
          { label: 'Sit through the service', note: 'Social +20, Fun +10', pick: () => act(host, 'greet', 4, () => { host.backend.modifyNeed('social', 20); host.backend.modifyNeed('fun', 10); host.say('The choir lifted the roof. You feel light.', 'success'); }) },
          { label: 'Give an offering', note: '₦2,000', pick: () => act(host, 'reach', 1.5, () => { if (pay(host, 2000, 'Offering')) { host.backend.modifyNeed('social', 8); host.say('God bless you! Your offering is received.', 'success'); } }) },
        ] }),
      },
      'central-mosque': {
        label: '🕌 Go in and pray',
        run: (host) => act(host, 'greet', 4, () => { host.backend.modifyNeed('social', 15); host.backend.modifyNeed('fun', 8); host.say('You prayed in peace. The noise of the road is far away.', 'success'); }),
      },
      'lagoon-beach': {
        label: '🏖️ Relax on the beach',
        run: (host) => host.ask({ who: 'Beach bar', role: 'Elegushi Beach', text: 'Welcome! Lounger, drink, suya?', choices: [
          { label: 'Lie on a lounger by the water', note: '₦3,000 · Fun +30, Energy +10', pick: () => act(host, 'wave', 3, () => { if (pay(host, 3000, 'Lounger')) { host.backend.modifyNeed('fun', 30); host.backend.modifyNeed('energy', 10); host.say('Breeze, waves, Afrobeats. You needed this.', 'success'); } }) },
          { label: 'Fresh coconut water', note: '₦1,500 · Hunger', pick: () => act(host, 'reach', 1.5, () => { if (pay(host, 1500, 'Coconut water')) { host.backend.modifyNeed('hunger', 15); host.say('Cold coconut water, straight from the nut.', 'success'); } }) },
          { label: 'Suya and a cold drink', note: '₦4,500 · Hunger', pick: () => act(host, 'reach', 1.5, () => { if (pay(host, 4500, 'Suya')) { host.backend.modifyNeed('hunger', 35); host.backend.modifyNeed('fun', 5); host.say('Hot suya with yaji. Sweet!', 'success'); } }) },
        ] }),
      },
      'shopwell-mall': {
        label: '🛒 Go shopping',
        run: () => this.hooks.openApp('shopping'),
      },
      'eko-grand-hotel': {
        label: '🏨 Reception',
        run: (host) => host.ask({ who: 'Front desk', role: 'Eko Grand Hotel', text: 'Good day! How can we help you?', choices: [
          { label: 'A room for the night', note: '₦85,000 · Energy full', pick: () => act(host, 'reach', 2, () => { if (pay(host, 85000, 'Room for the night')) { host.backend.rest(100, 20); host.backend.modifyNeed('hygiene', 60); host.say('Cold AC, soft bed, hot shower. You slept like a king.', 'success'); } }) },
          { label: 'Lunch at the restaurant', note: '₦18,000 · Hunger', pick: () => act(host, 'reach', 2, () => { if (pay(host, 18000, 'Lunch')) { host.backend.modifyNeed('hunger', 60); host.backend.modifyNeed('fun', 10); host.say('Seafood okra and pounded yam, five-star style.', 'success'); } }) },
        ] }),
      },
      'police-command': {
        label: '👮 Front desk',
        run: (host) => host.ask({ who: 'Desk sergeant', role: 'Lagos State Police Command', text: 'Yes? What happened?', choices: [
          { label: 'Report a crime', pick: () => act(host, 'greet', 2, () => host.say('The sergeant writes it down: "We go look into am." Use Police on your phone to follow it up.', 'info')) },
          { label: 'Ask for directions', pick: () => host.say('"Follow this express straight, you go see am."', 'info') },
        ] }),
      },
      'efcc-office': {
        label: '🏛️ Enquiries',
        run: (host) => host.say('"No file on you for now. Make you keep am so." The officer goes back to his papers.', 'info'),
      },
      'ikeja-golf': {
        label: '⛳ Play nine holes',
        run: (host) => host.ask({ who: 'Club secretary', role: 'Ikeja Golf Club', text: 'Guests pay a green fee. Caddy included.', choices: [
          { label: 'Play nine holes', note: '₦50,000 · Fun +40', pick: () => act(host, 'wave', 4, () => { if (pay(host, 50000, 'Green fee')) { host.backend.modifyNeed('fun', 40); host.backend.modifyNeed('energy', -15); host.backend.addSkillExp('fitness', 1); host.say('Two birdies and one ball in the bush. Good round!', 'success'); } }) },
          { label: 'A drink at the clubhouse', note: '₦6,000 · Social +15', pick: () => act(host, 'reach', 1.5, () => { if (pay(host, 6000, 'Clubhouse drink')) host.backend.modifyNeed('social', 15); }) },
        ] }),
      },
      'government-house': {
        label: '🏛️ Lagos State House',
        run: () => this.hooks.openStateHouse('house'),
      },
    };
    menu['lagoon-marina'] = { label: '🛥️ My yachts', run: (host) => this.yachtDesk(host) };
    menu['private-airfield'] = { label: '✈️ My jets', run: (host) => this.jetDesk(host) };
    const inside = PLACE_SPECS.some((spec) => spec.key === placeId);
    if (inside && placeId.startsWith('station-')) {
      return {
        label: () => '⛽ The pump · 🛒 Mart',
        run: (host: PlaceHost) => host.ask({ who: 'Attendant', role: name, text: 'Fuel, or something from the mart?', choices: [
          { label: '⛽ The pump', note: 'Fill up', pick: () => this.hooks.openPump(placeId) },
          { label: '🛒 Go into the mart', note: 'Water, snacks, engine oil', pick: () => host.enter(`roadside-${placeId}`, this.doorOf(placeId)) },
        ] }),
      };
    }
    // The airport is one terminal: its door on Ikorodu Road goes into it (out at its kerb when done), as its
    // own front door does. Its airline and FAAN staff work from an office, offered to those who work there.
    if (placeId === 'mmia-terminal') {
      const kerb = new THREE.Vector3(AIRPORT_KERB_AT.x, 0, AIRPORT_KERB_AT.z);
      const intoTerminal = (host: PlaceHost) => host.enter('airport', kerb);
      return {
        label: () => '✈️ Go into the terminal',
        run: (host: PlaceHost) => {
          const staff = ['dana-checkin-desk', 'faan-aviation-sec'].some((id) => Employment.get().isEmployed(id));
          if (!staff) return intoTerminal(host);
          host.ask({ who: 'Murtala Muhammed International Airport', role: 'Ikeja', text: 'The terminal, or the staff office for your shift?', choices: [
            { label: '✈️ Into the terminal', note: 'Check-in, security, the gates, arrivals', pick: () => intoTerminal(host) },
            { label: '🪪 The staff office', note: 'Airline and FAAN staff: your shift', pick: () => host.enter(`roadside-${placeId}`, this.doorOf(placeId)) },
          ] });
        },
      };
    }
    // The outdoor places are gone into as well: onto the beach, into the clubhouse, the yacht club, the terminal
    const going: Record<string, string> = { 'lagoon-beach': '🏖️ Go onto the beach', 'ikeja-golf': '⛳ Onto the course', 'lagoon-marina': '🛥️ Into the yacht club', 'private-airfield': '✈️ Into the terminal' };
    if (inside) return { label: () => going[placeId] ?? '🚪 Go inside', run: (host: PlaceHost) => host.enter(`roadside-${placeId}`, this.doorOf(placeId)) };
    const entry = menu[placeId] ?? moreMenu(placeId, { act, pay, openApp: (app) => this.hooks.openApp(app), openPump: (station) => this.hooks.openPump(station), openStateHouse: (mode) => this.hooks.openStateHouse(mode) }) ?? menu['government-house'];
    return { label: () => entry.label, run: (host: PlaceHost) => entry.run(host) };
  }
}
