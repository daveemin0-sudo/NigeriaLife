import { underStreetSun } from '../street/real/StreetSun';
import * as THREE from 'three';
import { bakeToGeometry, seededRandom } from '../../graphics/MeshBaker';
import type { Vehicles } from '../Vehicles';
import type { StreetSpot } from '../density/CityFabric';
import { CROSS_STREET_Z, MAIN_CORRIDOR_HALF, MAIN_ROAD, SIDE_STREETS } from '../density/StreetLayout';
import { isAbroad } from '../StreetLife';
import { DriversTalk } from './DriversTalk';
import { EXPRESS } from '../expressway/layout';
import { SOUTH_TURN } from '../south/SouthLayout';
import { TOLL_X } from '../lekki/LekkiLayout';
import { QUARTER_LANES, QUARTER_SIGNALS, stopsOn } from '../quarters/Lanes';
import type { CarBody, Shove } from '../Bodies';
import { buildKitCar } from '../vehicles/KitCar';
import { farCab, farCar, lampsOf, riddenShape } from '../vehicles/RealCars';
import { headlightPool, headlightPoolShape } from '../vehicles/CarLights';

export type VehicleKind =
  | 'danfo' | 'keke' | 'okada' | 'sedan' | 'suv' | 'taxi' | 'police'
  | 'brt' | 'tanker' | 'truck' | 'delivery_van' | 'pickup';

interface KindSpec {
  kind: VehicleKind;
  /** Relative share of the traffic mix */
  weight: number;
  cruise: number;
  /** Body paint is tinted per vehicle */
  tinted: boolean;
  /** Pulls over at bus stops to load passengers */
  stopsForPassengers: boolean;
  parkable: boolean;
  /** A shaped car from the body kit (see CarBodyKit), for the cars people really drive in Lagos */
  body?: string;
}

const KINDS: KindSpec[] = [
  // Nigerian commercial stock: denser share on Broad Street
  { kind: 'danfo', weight: 24, cruise: 11.5, tinted: false, stopsForPassengers: true, parkable: false },
  { kind: 'keke', weight: 16, cruise: 8.5, tinted: false, stopsForPassengers: true, parkable: true },
  { kind: 'okada', weight: 14, cruise: 13.5, tinted: false, stopsForPassengers: false, parkable: true },
  // Saloons: Corollas old and new, Camrys, Accords, the odd executive
  { kind: 'sedan', body: 'corolla_2008', weight: 6, cruise: 12, tinted: true, stopsForPassengers: false, parkable: true },
  { kind: 'sedan', body: 'camry', weight: 1, cruise: 12, tinted: true, stopsForPassengers: false, parkable: true },
  { kind: 'sedan', body: 'accord', weight: 1, cruise: 12, tinted: true, stopsForPassengers: false, parkable: true },
  { kind: 'sedan', body: 'sedan', weight: 5, cruise: 12, tinted: true, stopsForPassengers: false, parkable: true },
  { kind: 'sedan', body: 'luxury_sedan', weight: 5, cruise: 12.4, tinted: true, stopsForPassengers: false, parkable: true },
  // Supercars / hypercars — rare but unmistakable on Broad Street
  { kind: 'sedan', body: 'aventador', weight: 1, cruise: 14.5, tinted: true, stopsForPassengers: false, parkable: true },
  { kind: 'sedan', body: 'porsche_911', weight: 0.8, cruise: 13.8, tinted: true, stopsForPassengers: false, parkable: true },
  { kind: 'sedan', body: 'chiron', weight: 0.5, cruise: 14.8, tinted: true, stopsForPassengers: false, parkable: true },
  // Jeeps: Lexus, Highlander, Cayenne, the odd Range Rover, G-Wagon and Urus
  { kind: 'suv', body: 'lexus_rx', weight: 1, cruise: 12.5, tinted: true, stopsForPassengers: false, parkable: true },
  { kind: 'suv', body: 'highlander', weight: 1, cruise: 12.5, tinted: true, stopsForPassengers: false, parkable: true },
  { kind: 'suv', body: 'range_rover', weight: 2.5, cruise: 12.5, tinted: true, stopsForPassengers: false, parkable: true },
  { kind: 'suv', body: 'cullinan', weight: 0.6, cruise: 12.5, tinted: true, stopsForPassengers: false, parkable: true },
  { kind: 'suv', body: 'gwagon', weight: 2.5, cruise: 12.5, tinted: true, stopsForPassengers: false, parkable: true },
  { kind: 'taxi', body: 'corolla_2008', weight: 10, cruise: 11.5, tinted: false, stopsForPassengers: false, parkable: true },
  { kind: 'pickup', body: 'hilux', weight: 5, cruise: 11.5, tinted: true, stopsForPassengers: false, parkable: true },
  { kind: 'delivery_van', weight: 4, cruise: 11, tinted: false, stopsForPassengers: false, parkable: true },
  { kind: 'brt', weight: 3, cruise: 10, tinted: false, stopsForPassengers: true, parkable: false },
  { kind: 'truck', weight: 2.5, cruise: 9, tinted: false, stopsForPassengers: false, parkable: false },
  { kind: 'tanker', weight: 1.5, cruise: 8.5, tinted: false, stopsForPassengers: false, parkable: false },
  { kind: 'police', weight: 1, cruise: 13, tinted: false, stopsForPassengers: false, parkable: false },
];

/** Lagos street paints: what most of them are (silver, grey, black, white, ash), then the wines, golds, greens and blues */
const PAINTS = [
  0xf8fafc, 0xe5e7eb, 0xd1d5db, 0x9ca3af, 0x64748b, 0x475569,
  0x18181b, 0x111827, 0x0f172a,
  0xc9a24a, 0xb08a4a, 0xb45309, 0x8a8f86,
  0x7f1d1d, 0x5e1524, 0x1e3a8a, 0x23407a,
  0x14532d, 0x166534, 0x0f5f5a, 0x44403c,
  // Supercar showroom accents: rare, loud, and on nothing else
  0x84cc16, 0xa3e635, 0xf97316, 0xfb923c, 0x22d3ee, 0xe879f9,
];
const LOUD = 6;
/** Sentinel paint colour used to find the tintable body panels of a prototype */
const PAINT_KEY = 0xfe01fd;

export type SignalGroup = 'main' | 'cross';
type LampSet = { red: THREE.MeshBasicMaterial; amber: THREE.MeshBasicMaterial; green: THREE.MeshBasicMaterial };

interface Lane {
  axis: 'x' | 'z';
  fixed: number;
  dir: 1 | -1;
  /** Progress range along the direction of travel (u = dir * coordinate) */
  uMin: number;
  uMax: number;
  /** Its stop lines; `over`: the lanes it goes across beyond each, and where along them */
  stops: Array<{ u: number; group: SignalGroup; over?: Array<{ lane: Lane; u: number }>; /** And the other street's lanes that end there and turn across it */ turns?: Lane[] }>;
  /** Too narrow for a delivery van: none on it */
  narrow?: boolean;
  /** Where another street runs into this one without lights, from and to along it: a queue leaves it open */
  mouths?: Array<[number, number]>;
  busStops: number[];
  /** Lorries, tankers and buses may use it; kekes may use it */
  heavy: boolean;
  keke: boolean;
  /** Most open road left between one vehicle and the next when the lane is filled, metres */
  gap: number;
  /** Kilometres long: the cars on it are always the ones about the player (see `rove`) */
  roves?: boolean;
  /** Where along it the traffic is thinner (out on the open road), if anywhere */
  far?: (u: number) => boolean;
  /** It ends here, on the road: whoever is in it moves over into the next lane before then, or waits for room */
  ends?: boolean;
  /** Ordered leader first */
  cars: Car[];
  /**
   * At its end the traffic turns back round a U-turn (a half ellipse centred at cx, cz, rx across and rz
   * deep toward -z, or toward +z where rz is below 0) into `into`, waiting there for room: nothing drives on into the buildings at a street's end
   */
  uTurn?: { into: Lane; cx: number; cz: number; rx: number; rz: number; /** Or along a way of its own, taken at this pace */ way?: THREE.CatmullRomCurve3; long?: number; pace?: number };
  /** At its end the traffic turns into another street's lane (or back down its own street): a smooth bend from one lane's end to the other's start */
  bend?: Bend;
  /** Who has been waiting to turn across it, and from where along it */
  lets?: { for: Lane; u: number };
  /** At its end (far off, out of sight) the traffic carries on as `loopTo`'s, from that lane's start */
  loopTo?: Lane;
}

/** Which way along the other axis is to the right of whoever drives in a lane, where the kerb is */
const rightOf = (lane: Lane): 1 | -1 => (lane.axis === 'z' ? (-lane.dir as 1 | -1) : lane.dir);
/** Seconds at the line before the others let one through: longer on the big roads, or every car would stop for every one that turns */
const patience = (lane: Lane): number => (lane.roves ? 11 : 3);
/** Do drivers go from lane to lane there? On Broad Street, the long road and the road to Epe, not in the small streets */
const changing = (lane: Lane): boolean => lane.axis === 'z' || !!lane.roves;

/** A bend between two lanes: a curve leaving one along its line and joining the other along its */
interface Bend {
  into: Lane;
  /** Straight on into the next street's lane, only a little to one side: at road speed, and nobody to give way to */
  on: boolean;
  p: [number, number, number, number, number, number, number, number];
  length: number;
  /** Which way it goes: 1 to the right, -1 to the left */
  hand: 1 | -1;
  /** The other lanes it goes across, and from where to where along each */
  crosses: Array<{ lane: Lane; from: number; to: number; /** How much of the way round is behind it once its middle is off that lane */ till: number }>;
  /** The lanes whose own bends come across this one */
  clashes: Set<Lane>;
}

/** Works out what every bend, and every stretch beyond a stop line, goes across, once all the lanes are laid */
function crossings(lanes: readonly Lane[]): void {
  for (const lane of lanes) {
    for (const stop of lane.stops) {
      stop.over = lanes.flatMap((other) => {
        const [mine, its] = [other.fixed * lane.dir, lane.fixed * other.dir];
        return other.axis !== lane.axis && mine > stop.u && mine < stop.u + ACROSS + 4 && its > other.uMin && its < other.uMax ? [{ lane: other, u: its }] : [];
      });
    }
  }
  const turned = lanes.filter((l) => l.bend);
  const path = new Map(turned.map((l) => [l, Array.from({ length: 25 }, (_, i) => bendPose(l.bend!, i / 24))]));
  for (const lane of lanes) {
    for (const stop of lane.stops) {
      stop.turns = turned.filter((other) => other.axis !== lane.axis && path.get(other)!.some(([x, z]) => {
        const beyond = (lane.axis === 'z' ? z : x) * lane.dir - stop.u;
        return beyond > -1 && beyond < ACROSS + 8 && Math.abs((lane.axis === 'z' ? x : z) - lane.fixed) < 3;
      }));
    }
  }
  for (const lane of turned) {
    const bend = lane.bend!;
    for (const other of lanes) {
      if (other !== lane && other !== bend.into && !bend.on) {
        let [from, to, till] = [Infinity, -Infinity, 0];
        for (const [i, [x, z]] of path.get(lane)!.entries()) {
          const u = (other.axis === 'z' ? z : x) * other.dir;
          if (Math.abs((other.axis === 'z' ? x : z) - other.fixed) > 2.3 || u < other.uMin - 1 || u > other.uMax + 1) continue;
          from = Math.min(from, u - 1.2);
          to = Math.max(to, u + 1.2);
          till = i / 24;
        }
        if (to > from) bend.crosses.push({ lane: other, from, to, till });
      }
      const across = other !== lane && !(bend.on && other.bend?.on) && path.get(other);
      if (across && across.some(([x, z]) => path.get(lane)!.some(([p, q]) => Math.hypot(p - x, q - z) < 2.6))) bend.clashes.add(other);
    }
  }
}

/** Joins the end of one lane to the start of another */
function bendInto(from: Lane, into: Lane): Bend {
  const spot = (lane: Lane, u: number) => (lane.axis === 'z' ? [lane.fixed, u * lane.dir] : [u * lane.dir, lane.fixed]);
  const way = (lane: Lane) => (lane.axis === 'z' ? [0, lane.dir] : [lane.dir, 0]);
  const [x0, z0] = spot(from, from.uMax);
  const [x3, z3] = spot(into, into.uMin);
  const [ax, az] = way(from);
  const [bx, bz] = way(into);
  const far = Math.hypot(x3 - x0, z3 - z0);
  // A quarter circle's handles, or a half circle's where it goes back the way it came
  const back = ax * bx + az * bz < -0.5;
  // (between two lanes side by side it swings out first, or no car could get round; where there is no room for that it goes round longer)
  const swing = back && far > 3 ? Math.max(0, 4.4 - far) : 0;
  const h = back ? far * (2 / 3) + swing * 1.6 + (far < 3 ? 2 : 0) : far * 0.39;
  const [sx, sz] = [((x0 - x3) / (far || 1)) * swing, ((z0 - z3) / (far || 1)) * swing];
  const bend: Bend = { into, on: ax * bx + az * bz > 0.9, p: [x0, z0, x0 + ax * h + sx, z0 + az * h + sz, x3 - bx * h - sx, z3 - bz * h - sz, x3, z3], length: 0, crosses: [], clashes: new Set(), hand: az * (x3 - x0) - ax * (z3 - z0) > 0 ? -1 : 1 };
  let [px, pz] = [x0, z0];
  for (let i = 1; i <= 12; i++) {
    const [x, z] = bendPose(bend, i / 12);
    bend.length += Math.hypot(x - px, z - pz);
    [px, pz] = [x, z];
  }
  return bend;
}

function bendPose({ p }: Bend, t: number): [number, number, number] {
  const s = 1 - t;
  const [a, b, c, d] = [s * s * s, 3 * s * s * t, 3 * s * t * t, t * t * t];
  const [e, f, g] = [s * s, 2 * s * t, t * t];
  return [
    a * p[0] + b * p[2] + c * p[4] + d * p[6],
    a * p[1] + b * p[3] + c * p[5] + d * p[7],
    Math.atan2(e * (p[2] - p[0]) + f * (p[4] - p[2]) + g * (p[6] - p[4]), e * (p[3] - p[1]) + f * (p[5] - p[3]) + g * (p[7] - p[5])),
  ];
}

/** Where a car turning at a lane's end is, `t` of the way round, how long the way round is, and the lane it joins */
const turnAt = (lane: Lane, t: number): [number, number, number] => (lane.bend ? bendPose(lane.bend, t) : turnPose(lane.uTurn!, t));
/** How fast it is taken */
const paceOf = (lane: Lane): number => (lane.bend?.on ? 9 : lane.uTurn?.pace ?? 4.5);
const turnsFor = (lane: Lane): number => (lane.bend ? lane.bend.length : turnLength(lane.uTurn!));

/** Where a car is on a U-turn, `t` of the way round (0 to 1): x, z and its heading */
function turnPose(turn: NonNullable<Lane['uTurn']>, t: number): [number, number, number] {
  if (turn.way) {
    const at = turn.way.getPointAt(Math.min(1, t));
    const to = turn.way.getTangentAt(Math.min(1, t));
    return [at.x, at.z, Math.atan2(to.x, to.z)];
  }
  const a = t * Math.PI;
  const x = turn.cx + turn.rx * Math.cos(a);
  const z = turn.cz - turn.rz * Math.sin(a);
  return [x, z, Math.atan2(-turn.rx * Math.sin(a), -turn.rz * Math.cos(a))];
}

/** How far round a U-turn is (half an ellipse) */
function turnLength(turn: NonNullable<Lane['uTurn']>): number {
  if (turn.long) return turn.long;
  const a = Math.abs(turn.rx);
  const b = Math.abs(turn.rz);
  return (Math.PI * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b)))) / 2;
}

/**
 * A city's moving traffic: its lanes, the posts of its lights, how its mix differs from Lagos's,
 * and how long its lights stay green. Lagos's own (Broad Street, the expressway, Martins Street) is
 * the default.
 */
export interface TrafficPlan {
  lanes: Array<Omit<Lane, 'cars'>>;
  signals: Array<{ x: number; z: number; yaw: number; group: SignalGroup }>;
  /** How much of each kind there is, against Lagos's mix: 0 for none (okadas in central Abuja) */
  mix?: Partial<Record<VehicleKind, number>>;
  cycle?: { mainGreen: number; crossGreen: number };
  seed?: number;
}

/** A car far from the player is stepped one frame in this many (see TrafficSpawner.update) */
const FAR_CAR_EVERY = 4;
/** On a road kilometres long, the cars that are there at all are those this near the player along it */
const ROVE = 520;
/** Metres beyond the drawing distance, along its lane, that a car counts as far */
const FAR_CAR_MARGIN = 40;

interface Car {
  kind: number;
  paint: THREE.Color;
  u: number;
  v: number;
  cruise: number;
  length: number;
  dwell: number;
  /** Its place among the day's traffic: which of them are on the road when only a share are */
  place?: number;
  /** How far it has pulled over, for a siren behind it, and which way (away from the siren's lane) */
  aside?: number;
  asideDir?: number;
  /** Seconds left of hurrying on after a horn behind it */
  hooted?: number;
  /** Seconds till its driver does something about a horn behind (nobody jumps at once), and till they listen to another */
  heard?: number;
  deaf?: number;
  /** It is this one the horn was meant for: its driver is heard to answer */
  answers?: boolean;
  /** Moving over from the next lane: how far it still is from the middle of its own, and seconds before it may move over again */
  off?: number;
  settle?: number;
  /** Seconds of flashing both indicators: a word of thanks, or "I have seen you" */
  flash?: number;
  /** Signalling before it moves over: which way across the map, which side of its own lane, and seconds till it goes (below 0: still waiting for room); and whether it was the player's horn that asked it over */
  signs?: { toward: number; way: -1 | 1; left: number; asked: boolean };
  /** At a red light after dark: seconds it has stood at the line; whether its driver is one who waits whatever happens; and the line it is going over */
  stood?: number;
  patient?: boolean;
  goes?: number;
  /** Its driver would not let the player in the last time, and will the next */
  refused?: boolean;
  /** On the road at this hour, as last settled while nobody could see it come or go */
  shown?: boolean;
  /** Too near the stop line to stop when the light last changed: it goes on over the junction */
  committed?: boolean;
  /** Seconds it has stood at the end of its lane, waiting for a gap to turn in */
  waited?: number;
  /** Its brake lights are on: slowing down, or standing in the queue */
  braking?: boolean;
  /** Seconds not yet stepped, for a car far from the player stepped only now and then (see update) */
  owed?: number;
  /**
   * It has been hit (see shove): how fast it is still being pushed along its lane and across the road, and
   * turned; how far off its line and off straight that has put it; and how long its driver sits there, hazards
   * on, before they straighten up and go
   */
  hit?: { along: number; over: number; spin: number; side: number; turned: number; wait: number };
}

/** About what each weighs, tonnes: a keke is thrown, a tanker hardly moves */
const TONNES: Record<VehicleKind, number> = {
  okada: 0.3, keke: 0.6, sedan: 1.4, taxi: 1.4, suv: 2.2, police: 2.2, pickup: 2.1, danfo: 2.6, delivery_van: 2.8, brt: 13, truck: 12, tanker: 18,
};
const UNLIT = new THREE.Matrix4().makeScale(0, 0, 0);
/** How hard the road holds a car being pushed over it, m/s² */
const SCRUB = 7.5;
/** How long a driver who has been hit sits there before they drive on, seconds */
const SHAKEN = 3.2;
/** The furthest off its line a car is ever knocked, metres (so it stays on its own road) */
const MOST_SIDE = 1.6;

/** How many brake lights at most are lit at once (two to a car), and how near they are drawn */
const BRAKE_LAMPS = 240;
const BRAKE_REACH = 90;

/**
 * The soft dark patch under a car where the light cannot get (contact shadow), one texture for every car:
 * darkest under the middle, fading out past the wheels. It keeps cars standing on the road, most of all on
 * the levels with no sun shadow, where they looked as if they floated.
 */
let contactTexture: THREE.CanvasTexture | null = null;
export function contactShadowTexture(): THREE.CanvasTexture {
  if (contactTexture) return contactTexture;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  // A rounded box, soft at its edges (a car is longer than it is wide; the mesh is stretched to fit)
  const grad = g.createRadialGradient(32, 32, 6, 32, 32, 32);
  grad.addColorStop(0, 'rgba(0,0,0,1)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.75)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  contactTexture = new THREE.CanvasTexture(c);
  contactTexture.colorSpace = THREE.SRGBColorSpace;
  return contactTexture;
}

/** A flat patch on the ground for a contact shadow, 1 m square, a few millimetres up (stretched to each car) */
export function contactShadowGeometry(): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(1, 1);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0.035, 0);
  return geo;
}

/**
 * The contact shadows' one material, shared by every city's traffic and the player's car: darker where there is
 * no sun shadow to ground the car (its opacity only, so nothing compiles again)
 */
let contactMat: THREE.MeshBasicMaterial | null = null;
export function contactShadowMaterial(): THREE.MeshBasicMaterial {
  return (contactMat ??= new THREE.MeshBasicMaterial({ map: contactShadowTexture(), color: 0x000000, transparent: true, opacity: 0.42, depthWrite: false, toneMapped: false }));
}

/** How far off traffic's headlights are drawn on the road, metres; and how many cars' at most */
const POOL_REACH = 65;
const HEADLIT = 60;

/** The glow of a lit lamp, in its own colour */
let glowPicture: THREE.CanvasTexture | null = null;
function glowMaterial(color: number): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ map: (glowPicture ??= glowTexture()), color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide });
}

function glowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.3, 'rgba(255,255,255,0.65)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

interface Batch {
  spec: KindSpec;
  length: number;
  width: number;
  bodyGeo: THREE.BufferGeometry;
  paintGeo: THREE.BufferGeometry | null;
  /** Head / tail lamp patches baked for night MeshBasic overlay */
  lightsGeo: THREE.BufferGeometry | null;
  /** An okada or a keke whose shape holds everyone who may be on it (see riddenShape) */
  ridden?: boolean;
  count: number;
  tail?: { x: number; y: number; size: number };
  /** Its headlamps' glow and the light they throw, in its own frame */
  heads?: { glows: THREE.Matrix4[]; pool: THREE.Matrix4 };
  /** Instances written this frame (only vehicles in view are drawn) */
  drawn: number;
  body?: THREE.InstancedMesh;
  paint?: THREE.InstancedMesh;
  lights?: THREE.InstancedMesh;
}

/**
 * What an okada or a keke is drawn with: which of those in its shape are aboard, what each of them wears, and on an okada
 * the colour of its tank, all from the one number its own instance carries, so that no two in a queue are the same men.
 * It stays one draw for all the okadas and one for all the kekes.
 */
const RIDDEN_PARS = /* glsl */ `
attribute float who;
#ifdef USE_INSTANCING_COLOR
bool isAboard() { return who < 0.75 || mod(floor(instanceColor.r / exp2(floor(who + 0.01) - 1.0) + 0.01), 2.0) > 0.5; }
#else
bool isAboard() { return true; }
#endif`;
const RIDDEN_COLOURS = /* glsl */ `
const vec3 SHIRTS[12] = vec3[12](vec3(0.8, 0.79, 0.74), vec3(0.03, 0.06, 0.2), vec3(0.3, 0.02, 0.025), vec3(0.04, 0.2, 0.09), vec3(0.72, 0.42, 0.03), vec3(0.03, 0.032, 0.036), vec3(0.16, 0.3, 0.48), vec3(0.6, 0.14, 0.03), vec3(0.24, 0.25, 0.26), vec3(0.05, 0.27, 0.3), vec3(0.42, 0.3, 0.18), vec3(0.26, 0.07, 0.22));
const vec3 TANKS[5] = vec3[5](vec3(0.42, 0.012, 0.012), vec3(0.42, 0.012, 0.012), vec3(0.012, 0.013, 0.015), vec3(0.015, 0.05, 0.3), vec3(0.3, 0.02, 0.016));`;
function riddenMaterial(from: THREE.MeshPhysicalMaterial): THREE.MeshPhysicalMaterial {
  const m = from.clone();
  // (cloth and skin with a little less shine on them than a car)
  m.clearcoat = 0.12;
  m.roughness = 0.42;
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>${RIDDEN_PARS}${RIDDEN_COLOURS}`)
      .replace('#include <color_vertex>', `
vColor = vec4(color, 1.0);
#ifdef USE_INSTANCING_COLOR
{
  float seat = floor(who + 0.01);
  float roll = fract(instanceColor.g * (3.17 + seat * 5.31) + seat * 0.37);
  if (who < -0.5) vColor.rgb *= TANKS[int(roll * 4.99)];
  else if (who > 0.75) vColor.rgb *= who - seat > 0.25 ? SHIRTS[int(roll * 11.99)] : vec3(0.72 + 0.5 * fract(roll * 7.3));
}
#endif`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nif (!isAboard()) transformed = vec3(0.0);');
  };
  m.customProgramCacheKey = () => 'ridden';
  return m;
}
/** Nor do those who are not aboard throw a shadow */
function riddenShadow(): THREE.MeshDepthMaterial {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>${RIDDEN_PARS}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nif (!isAboard()) transformed = vec3(0.0);');
  };
  m.customProgramCacheKey = () => 'ridden-shadow';
  return m;
}

interface ParkedCar {
  kind: number;
  paint: THREE.Color;
  matrix: THREE.Matrix4;
  x: number;
  z: number;
  yaw: number;
  /** Not parked here after all: it would stand across a gate, a driveway or a door */
  cleared?: boolean;
}

/** Default draw distance; GraphicsQuality may tighten this on Low/Balanced */
const DRAW_DISTANCE = 150;

// Signal cycle (seconds)
/** Martins Street's lane centres, out from its middle on each side (half the road is 4.5 m) */
export const MARTINS_LANES = [1.15, 3.35];

/** From a stop line to the far side of the junction, metres */
const ACROSS = 20;
const AMBER = 3;
const ALL_RED = 1.5;
/** How many of the drivers wait for green even on an empty road; and who do not let somebody in the first time they are asked */
const PATIENT = 0.25;
const STUBBORN = 0.14;
/** Seconds a car going over a red light is clear of the junction in, with some to spare */
const OVER_IN = 6;
/** The longest a driver holds back for somebody who asked to come in, seconds */
const LETS_IN = 9;
/** Within this many metres, somebody closing at `v` would have to brake hard for whoever pulls out now (v in m/s) */
const needs = (v: number): number => (v <= 0 ? 0 : v * 1.2 + (v * v) / 8);

/**
 * TrafficSpawner
 * Lagos go-slow: vehicles on Broad Street and Martins Street with car-following,
 * a signalised junction and danfos pulling over at bus stops, plus parked cars on the
 * back streets. Each vehicle type is baked to one geometry and drawn as an InstancedMesh.
 */
export class TrafficSpawner {
  public group: THREE.Group;
  public vehicleCount = 0;
  /** The share of the day's moving traffic that is on the road at this hour. Parked vehicles stay parked. */
  public abroad = 1;
  /** How much of its open-road speed the traffic going south uses (1 as usual, 0: at town speed there too, to be overtaken) */
  public hurry = 1;
  /** How far from the player moving traffic is drawn (GraphicsQuality may tighten this) */
  public drawDistance = DRAW_DISTANCE;
  /** Instances written last frame (moving + parked, in draw range) */
  public drawnNow = 0;
  /** 0 day → 1 full night head/tail lamp overlay */
  public nightLights = 0;
  /** The player's size on the road: on foot, or the vehicle they are driving (set by the world each frame) */
  /** Everyone on foot out on a carriageway (the crowd's own list): drivers stop short of them */
  /** A vehicle on these lanes that is not the traffic's own (the cab somebody called, pulling in for them): kept behind, or gone round */
  public guest: CarBody | null = null;
  public walkers: ReadonlyArray<{ x: number; z: number }> = [];
  /** Vehicles going round a U-turn from one lane into another, `t` of the way round */
  private readonly turning: Array<{ car: Car; lane: Lane; t: number; x: number; z: number; yaw: number; unseen: boolean }> = [];
  private readonly walkersAhead: number[] = [];
  /** How many vehicles are held up by someone crossing in front of them, this frame */
  public heldForWalkers = 0;
  public playerHalfWidth = 0.35;
  /** Which way the player's vehicle faces: turned across a lane, it is its length that is in the way */
  public playerYaw = 0;
  /** The player's car is waiting and lets the others go: only the lane it stands in stops for it (set by the game) */
  public static playerYields: (() => boolean) | null = null;
  /** Which trafficator the player has on: -1 left, 1 right, 0 none (set by the game) */
  public static playerSignal: (() => -1 | 0 | 1) | null = null;
  /** Who is letting the player in, into which lane, on the player's left or right, and how long they still will */
  private letting: { car: Car; lane: Lane; side: -1 | 1; after: number; left: number; words: number } | null = null;
  public playerHalfLength = 1.4;
  private places = 0;
  /** Vehicles off the open road for now: it is thick at times and nearly clear at others (see `flow`) */
  private readonly resting: Car[] = [];
  /** Cars on their way over into the next lane, still partly in this one */
  private readonly leaving: Array<{ car: Car; lane: Lane }> = [];
  private readonly wide: Array<{ car: Car; lane: Lane }> = [];
  private hour = 12;
  private flowClock = 0;
  private flowTurn = 0;
  /** How fast the player goes along the road (world z), for those who would move over in front of them */
  private playerVX = 0;
  private playerVZ = 0;
  private playerWas: { x: number; z: number } | null = null;
  /** What the drivers say back */
  public readonly talk = new DriversTalk();

  private rand = seededRandom(7741);
  private batches: Batch[] = [];
  private plan: TrafficPlan | null;
  private mainGreen = 30;
  private crossGreen = 14;
  /** Every vehicle's baked shape, made once (by Lagos's traffic, the first) and shared by every city's */
  private static shapes: Array<Pick<Batch, 'spec' | 'length' | 'width' | 'bodyGeo' | 'paintGeo' | 'lightsGeo' | 'ridden'>> | null = null;
  private static bodyMat: THREE.MeshPhysicalMaterial | null = null;
  private static riddenMat: THREE.MeshPhysicalMaterial | null = null;
  private static riddenDepth: THREE.MeshDepthMaterial | null = null;
  private static paintMat: THREE.MeshPhysicalMaterial | null = null;
  private static lightsMat: THREE.MeshBasicMaterial | null = null;
  private lanes: Lane[] = [];
  private parked: ParkedCar[] = [];
  private sphere = new THREE.Sphere(new THREE.Vector3(), 6.5);
  private signalTime = 0;
  private signalLamps: Record<SignalGroup, LampSet>;
  private dummy = new THREE.Object3D();

  /** Distinct body recipes in the Lagos mix (sedans, buses, okadas, …) */
  public get kindVariety(): number {
    return this.batches.length;
  }

  /** Body-kit ids / procedural kinds baked into the current fleet (for e2e / debug) */
  public get bodyIds(): string[] {
    return this.batches.map((b) => b.spec.body ?? b.spec.kind);
  }

  /** Paint palette size used for tintable traffic */
  public get paintCount(): number {
    return PAINTS.length;
  }

  /** The traffic's lit brake lights: two glows behind each car that is slowing or standing in the queue */
  private readonly brakeLamps: THREE.InstancedMesh;
  private brakeLit = 0;
  /** Blinking indicators: a car going round a U-turn signals into it, a bus pulling in signals to the kerb */
  private readonly ambers: THREE.InstancedMesh;
  /** The contact shadow under every car drawn (see contactShadowTexture) */
  private readonly contact: THREE.InstancedMesh;
  private contactDrawn = 0;
  private readonly contactScale = new THREE.Matrix4();
  private readonly contactMatrix = new THREE.Matrix4();

  private amberLit = 0;
  /** After dark: the glow of each oncoming car's headlamps, and what they light of the road */
  private readonly headGlows: THREE.InstancedMesh;
  private readonly pools: THREE.InstancedMesh;
  private headsLit = 0;
  private poolsLit = 0;
  private readonly lampDummy = new THREE.Object3D();

  constructor(vehicles: Vehicles | null, parkingSpots: StreetSpot[] = [], plan?: TrafficPlan) {
    this.group = new THREE.Group();
    this.brakeLamps = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), glowMaterial(0xff3a2a), BRAKE_LAMPS);
    this.brakeLamps.name = 'traffic brake lights';
    this.brakeLamps.frustumCulled = false;
    this.brakeLamps.count = 0;
    this.brakeLamps.renderOrder = 2;
    this.group.add(this.brakeLamps);
    this.ambers = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), glowMaterial(0xff9a12), 120);
    this.ambers.name = 'traffic indicators';
    this.ambers.frustumCulled = false;
    this.ambers.count = 0;
    this.ambers.renderOrder = 2;
    this.group.add(this.ambers);
    this.headGlows = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), glowMaterial(0xfff0cf), HEADLIT * 2);
    this.headGlows.name = 'traffic headlights';
    this.pools = new THREE.InstancedMesh(headlightPoolShape(), headlightPool(), HEADLIT);
    this.pools.name = 'traffic headlights on the road';
    for (const lit of [this.headGlows, this.pools]) {
      lit.frustumCulled = false;
      lit.count = 0;
      lit.renderOrder = 2;
      this.group.add(lit);
    }
    this.contact = new THREE.InstancedMesh(contactShadowGeometry(), contactShadowMaterial(), 400);
    this.contact.name = 'traffic contact shadows';
    this.contact.frustumCulled = false;
    this.contact.count = 0;
    this.contact.renderOrder = 1;
    this.group.add(this.contact, this.talk.group);
    this.plan = plan ?? null;
    if (plan?.seed) this.rand = seededRandom(plan.seed);
    if (plan?.cycle) {
      this.mainGreen = plan.cycle.mainGreen;
      this.crossGreen = plan.cycle.crossGreen;
    }
    this.signalLamps = { main: this.createLampSet(), cross: this.createLampSet() };

    this.bakePrototypes(vehicles);
    if (plan) this.lanes = plan.lanes.map((lane) => ({ ...lane, stops: lane.stops.map((s) => ({ ...s })), cars: [] }));
    else this.createLanes();

    this.populateLanes();
    for (const spot of parkingSpots) {
      const kind = this.pickKind((k) => k.parkable);
      this.batches[kind].count++;
      this.dummy.position.set(spot.x, spot.lift ?? 0, spot.z);
      const yaw = spot.yaw + (this.rand() - 0.5) * 0.08;
      this.dummy.rotation.set(0, yaw, spot.roll ?? 0);
      this.dummy.updateMatrix();
      this.parked.push({ kind, paint: this.lookFor(kind, true), matrix: this.dummy.matrix.clone(), x: spot.x, z: spot.z, yaw });
    }

    this.createInstancedMeshes();
    this.buildTrafficLights();
    this.update(0);
  }

  // =========================================================================
  // PROTOTYPES → BAKED INSTANCED GEOMETRY
  // =========================================================================
  private bakePrototypes(vehicles: Vehicles | null): void {
    if (!TrafficSpawner.shapes) {
      if (!vehicles) throw new Error('TrafficSpawner: the first traffic (Lagos) bakes the vehicles and needs the garage to');
      TrafficSpawner.shapes = this.bake(vehicles);
    }
    this.batches = TrafficSpawner.shapes.map((shape) => ({ ...shape, count: 0, drawn: 0 }));
  }

  private bake(vehicles: Vehicles): Array<Pick<Batch, 'spec' | 'length' | 'width' | 'bodyGeo' | 'paintGeo' | 'lightsGeo' | 'ridden'>> {
    const out: Array<Pick<Batch, 'spec' | 'length' | 'width' | 'bodyGeo' | 'paintGeo' | 'lightsGeo' | 'ridden'>> = [];
    const fromGarage = new Set<VehicleKind>(['danfo', 'keke', 'okada', 'sedan', 'suv', 'taxi', 'police']);
    const paintKey = new THREE.Color(PAINT_KEY);
    const isPaint = (material: THREE.Material) => {
      const c = (material as THREE.MeshStandardMaterial).color;
      return !!c && Math.abs(c.r - paintKey.r) + Math.abs(c.g - paintKey.g) + Math.abs(c.b - paintKey.b) < 0.01;
    };
    // A lamp is a part that glows: a lit emissive colour, not just the intensity every standard
    // material carries by default (1). Testing the intensity alone took whole cars, magenta paint key
    // and all, into the night-lights batch, so after dark every tinted car glowed pink.
    const isLamp = (material: THREE.Material) => {
      const m = material as THREE.MeshStandardMaterial;
      return typeof m.emissiveIntensity === 'number' && m.emissiveIntensity > 0.4 && !!m.emissive && m.emissive.getHex() !== 0;
    };
    const white = new THREE.Color(0xffffff);

    for (const spec of KINDS) {
      const proto = spec.body
        ? buildKitCar(spec.body, spec.tinted ? PAINT_KEY : undefined, { taxi: spec.kind === 'taxi', light: true }).group
        : fromGarage.has(spec.kind)
          ? vehicles.buildTrafficVehicle(spec.kind, spec.tinted ? PAINT_KEY : undefined).group
          : this.buildHeavyVehicle(spec.kind);

      const bodyGeo = bakeToGeometry(proto, { filter: (_m, mat) => !(spec.tinted && isPaint(mat)) });
      const paintGeo = spec.tinted ? bakeToGeometry(proto, { filter: (_m, mat) => (isPaint(mat) ? white : false) }) : null;
      const lightsGeo = bakeToGeometry(proto, {
        night: true,
        filter: (_m, mat) => {
          if (!isLamp(mat)) return false;
          const m = mat as THREE.MeshStandardMaterial;
          return m.emissive?.getHex?.() ? m.emissive.clone() : m.color?.clone() ?? white;
        },
      });
      if (!bodyGeo) continue;

      const box = bodyGeo.boundingBox!.clone();
      if (paintGeo) box.union(paintGeo.boundingBox!);

      const ridden = spec.kind === 'okada' || spec.kind === 'keke' ? riddenShape(spec.kind) : null;
      out.push({ spec, length: box.max.z - box.min.z, width: box.max.x - box.min.x, bodyGeo: ridden ?? bodyGeo, paintGeo, lightsGeo, ridden: !!ridden });
    }
    return out;
  }

  /** A lorry with a real cab: planked sides and sacks of cement, or a fuel tank with its rings and ladder */
  private buildLorry(kind: 'truck' | 'tanker'): THREE.Group | null {
    const cab = farCab(kind === 'truck' ? 0x8f3b1e : 0xc9c5ba);
    if (!cab) return null;
    const group = new THREE.Group();
    const front = 2.35;
    cab.position.z = front;
    group.add(cab);
    const mats = new Map<number, THREE.MeshStandardMaterial>();
    const add = (geo: THREE.BufferGeometry, color: number, x: number, y: number, z: number, roughness = 0.8): THREE.Mesh => {
      let m = mats.get(color);
      if (!m) mats.set(color, (m = new THREE.MeshStandardMaterial({ color, roughness })));
      const mesh = new THREE.Mesh(geo, m);
      mesh.position.set(x, y, z);
      group.add(mesh);
      return mesh;
    };
    const lamp = new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0xb91c1c, emissiveIntensity: 1.2 });
    const back = -3.9;
    const long = front - 0.15 - back;
    const mid = (front - 0.15 + back) / 2;
    for (const x of [-0.45, 0.45]) add(new THREE.BoxGeometry(0.14, 0.24, long + 0.4), 0x26231f, x, 0.86, mid);
    for (const side of [-1, 1]) {
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.06), lamp);
      tail.position.set(side * 0.92, 0.86, back - 0.05);
      group.add(tail);
      add(new THREE.BoxGeometry(0.5, 0.36, 0.02), 0x1b1a18, side * 0.92, 0.52, back + 0.35);
      for (const z of [back + 0.95, back + 2.05]) {
        for (const [r, wide, colour] of [[0.5, 0.46, 0x171614], [0.27, 0.48, 0x8a7f70], [0.11, 0.54, 0x4a443c]] as const) {
          add(new THREE.CylinderGeometry(r, r, wide, 18), colour, side * 0.95, 0.5, z).rotation.z = Math.PI / 2;
        }
      }
    }
    if (kind === 'truck') {
      add(new THREE.BoxGeometry(2.3, 0.1, long), 0x4d3a28, 0, 1.03, mid, 0.9);
      const paints = [0xb0482a, 0xa8432a, 0xb9512f, 0x9c3d26];
      for (const side of [-1, 1]) {
        for (let i = 0; i < 4; i++) add(new THREE.BoxGeometry(0.05, 0.24, long), paints[i], side * 1.14, 1.24 + i * 0.27, mid, 0.85);
        for (let z = back + 0.15; z < front - 0.2; z += 0.98) add(new THREE.BoxGeometry(0.07, 1.2, 0.09), 0x6d5b2c, side * 1.18, 1.62, z, 0.9);
      }
      for (let i = 0; i < 4; i++) add(new THREE.BoxGeometry(2.24, 0.24, 0.05), paints[3 - i], 0, 1.24 + i * 0.27, back, 0.85);
      // Sacks of cement, thrown on rather than stacked
      let seed = 5;
      const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const sack = new THREE.SphereGeometry(0.5, 8, 6).scale(0.86, 0.3, 0.56);
      for (let layer = 0; layer < 3; layer++) {
        for (let z = back + 0.45 + layer * 0.3; z < front - 0.5 - layer * 0.5; z += 0.55) {
          for (const x of [-0.7, 0, 0.7]) {
            const m = add(sack, [0xb9b2a0, 0xa9a290, 0xc4bdac][Math.floor(rand() * 3)], x + (rand() - 0.5) * 0.12, 1.75 + layer * 0.2, z + (rand() - 0.5) * 0.12, 0.95);
            m.rotation.set((rand() - 0.5) * 0.2, (rand() - 0.5) * 0.5, (rand() - 0.5) * 0.2);
          }
        }
      }
    } else {
      const r = 1.06;
      const profile = [[0, -long / 2], [r * 0.7, -long / 2 + 0.03], [r * 0.95, -long / 2 + 0.13], [r, -long / 2 + 0.28], [r, long / 2 - 0.28], [r * 0.95, long / 2 - 0.13], [r * 0.7, long / 2 - 0.03], [0, long / 2]].map(([x, y]) => new THREE.Vector2(x, y));
      const tank = add(new THREE.LatheGeometry(profile, 24), 0xc8c6bf, 0, 2.08, mid, 0.35);
      tank.rotation.x = Math.PI / 2;
      tank.scale.x = 1.08;
      for (let i = 0; i < 5; i++) add(new THREE.TorusGeometry(r + 0.005, 0.025, 6, 24), 0x9c988e, 0, 2.08, back + 0.5 + (i * (long - 1)) / 4, 0.5).scale.x = 1.08;
      add(new THREE.CylinderGeometry(r + 0.012, r + 0.012, 0.5, 24, 1, true), 0x1d6b3a, 0, 2.08, mid, 0.5).rotation.x = Math.PI / 2;
      for (const z of [mid - 1.4, mid + 1.4]) add(new THREE.CylinderGeometry(0.24, 0.28, 0.16, 12), 0x77736a, 0, 3.2, z, 0.6);
      for (const x of [-0.2, 0.2]) add(new THREE.BoxGeometry(0.035, 2.1, 0.035), 0x3c3a36, x, 2.05, back - 0.12);
      for (let y = 1.15; y < 3.1; y += 0.32) add(new THREE.BoxGeometry(0.4, 0.03, 0.03), 0x3c3a36, 0, y, back - 0.12);
      add(new THREE.BoxGeometry(2.1, 0.12, long), 0x3a3733, 0, 1.02, mid);
    }
    return group;
  }

  /** Large commercial vehicles that the drivable garage does not model */
  private buildHeavyVehicle(kind: VehicleKind): THREE.Group {
    const real = kind === 'delivery_van' ? farCar('van', 0xf8fafc) : kind === 'brt' ? farCar('bus', 0xffffff) : null;
    if (real) return real;
    const lorry = kind === 'truck' || kind === 'tanker' ? this.buildLorry(kind) : null;
    if (lorry) return lorry;
    const group = new THREE.Group();
    const add = (geo: THREE.BufferGeometry, color: number, x: number, y: number, z: number, mat?: THREE.MeshStandardMaterial) => {
      const mesh = new THREE.Mesh(geo, mat ?? new THREE.MeshStandardMaterial({ color }));
      mesh.position.set(x, y, z);
      group.add(mesh);
      return mesh;
    };
    const lamp = (color: number, emissive: number, intensity: number) =>
      new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: intensity, roughness: 0.25 });
    const wheels = (xs: number[], zs: number[], radius: number) => {
      const geo = new THREE.CylinderGeometry(radius, radius, 0.3, 12);
      for (const x of xs) {
        for (const z of zs) add(geo, 0x18181b, x, radius, z).rotation.z = Math.PI / 2;
      }
    };
    const glass = 0x0f172a;
    const head = lamp(0xfffbeb, 0xffedd5, 1.4);
    const tail = lamp(0xdc2626, 0xb91c1c, 1.2);

    switch (kind) {
      case 'brt': {
        // High-capacity blue BRT bus with white roof and window band
        add(new THREE.BoxGeometry(2.6, 2.4, 9.2), 0x1d4ed8, 0, 1.6, 0);
        add(new THREE.BoxGeometry(2.64, 0.75, 8.2), glass, 0, 2.05, 0.1);
        add(new THREE.BoxGeometry(2.5, 1.0, 0.1), glass, 0, 2.0, 4.6);
        add(new THREE.BoxGeometry(2.62, 0.18, 9.25), 0xf8fafc, 0, 2.86, 0);
        add(new THREE.BoxGeometry(2.64, 0.3, 9.0), 0xdc2626, 0, 1.0, 0);
        add(new THREE.BoxGeometry(0.4, 0.2, 0.08), 0xfef08a, -0.9, 0.9, 4.62, head);
        add(new THREE.BoxGeometry(0.4, 0.2, 0.08), 0xfef08a, 0.9, 0.9, 4.62, head);
        add(new THREE.BoxGeometry(0.35, 0.16, 0.06), 0xdc2626, -0.9, 1.0, -4.62, tail);
        add(new THREE.BoxGeometry(0.35, 0.16, 0.06), 0xdc2626, 0.9, 1.0, -4.62, tail);
        wheels([-1.3, 1.3], [-3.0, 3.1], 0.48);
        break;
      }
      case 'tanker': {
        add(new THREE.BoxGeometry(2.4, 2.2, 2.4), 0xdc2626, 0, 1.6, 3.3);
        add(new THREE.BoxGeometry(2.2, 0.8, 0.1), glass, 0, 2.1, 4.52);
        add(new THREE.BoxGeometry(2.3, 0.5, 9.0), 0x374151, 0, 0.85, -0.3);
        const tank = add(new THREE.CylinderGeometry(1.2, 1.2, 6.4, 16), 0xd1d5db, 0, 2.3, -1.4);
        tank.rotation.x = Math.PI / 2;
        add(new THREE.BoxGeometry(2.42, 0.4, 5.6), 0x15803d, 0, 2.3, -1.4);
        add(new THREE.BoxGeometry(0.32, 0.16, 0.06), 0xfffbeb, -0.85, 1.1, 4.54, head);
        add(new THREE.BoxGeometry(0.32, 0.16, 0.06), 0xfffbeb, 0.85, 1.1, 4.54, head);
        add(new THREE.BoxGeometry(0.3, 0.14, 0.06), 0xdc2626, -0.85, 1.0, -4.7, tail);
        add(new THREE.BoxGeometry(0.3, 0.14, 0.06), 0xdc2626, 0.85, 1.0, -4.7, tail);
        wheels([-1.2, 1.2], [-3.8, -2.5, 3.2], 0.5);
        break;
      }
      case 'truck': {
        add(new THREE.BoxGeometry(2.4, 2.2, 2.3), 0x15803d, 0, 1.6, 2.9);
        add(new THREE.BoxGeometry(2.2, 0.8, 0.1), glass, 0, 2.1, 4.07);
        add(new THREE.BoxGeometry(2.5, 0.35, 5.4), 0x78350f, 0, 0.95, -1.2);
        for (const sx of [-1.22, 1.22]) add(new THREE.BoxGeometry(0.1, 1.2, 5.4), 0x92400e, sx, 1.7, -1.2);
        // Stacked cargo: bags of cement / crates
        add(new THREE.BoxGeometry(2.1, 1.0, 2.2), 0xd6d3d1, 0, 1.65, -0.2);
        add(new THREE.BoxGeometry(2.0, 1.3, 2.4), 0xa16207, 0, 1.8, -2.6);
        add(new THREE.BoxGeometry(0.3, 0.14, 0.06), 0xfffbeb, -0.85, 1.05, 4.08, head);
        add(new THREE.BoxGeometry(0.3, 0.14, 0.06), 0xfffbeb, 0.85, 1.05, 4.08, head);
        add(new THREE.BoxGeometry(0.28, 0.12, 0.06), 0xdc2626, -0.85, 0.95, -3.9, tail);
        add(new THREE.BoxGeometry(0.28, 0.12, 0.06), 0xdc2626, 0.85, 0.95, -3.9, tail);
        wheels([-1.2, 1.2], [-2.9, -1.4, 2.9], 0.5);
        break;
      }
      case 'delivery_van': {
        add(new THREE.BoxGeometry(2.1, 1.9, 4.8), 0xf8fafc, 0, 1.4, 0);
        add(new THREE.BoxGeometry(1.9, 0.75, 0.1), glass, 0, 1.85, 2.42);
        add(new THREE.BoxGeometry(2.14, 0.6, 1.2), glass, 0, 1.85, 1.5);
        add(new THREE.BoxGeometry(2.14, 0.35, 2.6), 0xdc2626, 0, 1.3, -0.9);
        add(new THREE.BoxGeometry(0.28, 0.14, 0.06), 0xfffbeb, -0.75, 1.05, 2.44, head);
        add(new THREE.BoxGeometry(0.28, 0.14, 0.06), 0xfffbeb, 0.75, 1.05, 2.44, head);
        add(new THREE.BoxGeometry(0.26, 0.12, 0.06), 0xdc2626, -0.75, 1.0, -2.42, tail);
        add(new THREE.BoxGeometry(0.26, 0.12, 0.06), 0xdc2626, 0.75, 1.0, -2.42, tail);
        wheels([-1.05, 1.05], [-1.5, 1.5], 0.4);
        break;
      }
      default: {
        // Hilux-style pickup: tintable cab + open bed
        add(new THREE.BoxGeometry(2.0, 0.8, 5.0), PAINT_KEY, 0, 0.95, 0);
        add(new THREE.BoxGeometry(1.9, 0.75, 2.0), PAINT_KEY, 0, 1.7, 0.5);
        add(new THREE.BoxGeometry(1.94, 0.5, 1.7), glass, 0, 1.75, 0.5);
        add(new THREE.BoxGeometry(1.7, 0.5, 0.1), glass, 0, 1.75, 1.52);
        add(new THREE.BoxGeometry(1.8, 0.06, 1.9), 0x1f2937, 0, 1.36, -1.5);
        add(new THREE.BoxGeometry(0.26, 0.12, 0.05), 0xfffbeb, -0.7, 0.95, 2.52, head);
        add(new THREE.BoxGeometry(0.26, 0.12, 0.05), 0xfffbeb, 0.7, 0.95, 2.52, head);
        add(new THREE.BoxGeometry(0.24, 0.1, 0.05), 0xdc2626, -0.7, 0.9, -2.52, tail);
        add(new THREE.BoxGeometry(0.24, 0.1, 0.05), 0xdc2626, 0.7, 0.9, -2.52, tail);
        wheels([-1.0, 1.0], [-1.6, 1.5], 0.42);
        break;
      }
    }
    return group;
  }

  // =========================================================================
  // LANES & POPULATION
  // =========================================================================
  private createLanes(): void {
    const cross = SIDE_STREETS.find((s) => s.traffic)!;
    const stopBefore = cross.halfRoad + 5.2;

    // Broad Street, two lanes each way: north of it the expressway, south of it the bridge and Ahmadu Bello Way
    // to the ocean end of Victoria Island
    for (const x of [-5.0, -1.8, 1.8, 5.0]) {
      const dir: 1 | -1 = x < 0 ? 1 : -1;
      const outer = Math.abs(x) > 3.0;
      this.lanes.push({
        axis: 'z',
        fixed: x,
        dir,
        // Going south (+z) from the far end of the expressway to Eko Boulevard; north, back again
        uMin: dir > 0 ? EXPRESS.from + 20 : -SOUTH_TURN,
        uMax: dir > 0 ? SOUTH_TURN : -(EXPRESS.from + 20),
        stops: [{ u: dir * CROSS_STREET_Z - stopBefore, group: 'main' as const }, ...stopsOn('ahmadu-bello', dir)].sort((a, b) => a.u - b.u),
        busStops: outer ? (dir > 0 ? [-20, 60] : [-40, 90]) : [],
        heavy: outer,
        keke: outer,
        // Tighter go-slow packing on Broad Street (was 13)
        gap: 11,
        // Out on the expressway, and over the bridge, the cars are further apart
        far: (u) => u * dir < MAIN_ROAD.zMin - 20 || u * dir > MAIN_ROAD.zMax + 20,
        cars: [],
      });
    }

    // At Eko Boulevard the traffic coming down turns back: the kerb lanes round the end of the street, the
    // fast lanes a little before it. Out at the far end of the expressway, out of sight, the traffic going
    // up comes back down.
    const broad = (x: number) => this.lanes.find((l) => l.axis === 'z' && l.fixed === x)!;
    for (const [south, north, cz, rz] of [[-5.0, 5.0, SOUTH_TURN, 5], [-1.8, 1.8, SOUTH_TURN - 10, 3.5]]) {
      const s = broad(south);
      const n = broad(north);
      s.uMax = cz;
      n.uMin = -cz;
      s.uTurn = { into: n, cx: 0, cz, rx: south, rz: -rz };
      n.loopTo = s;
    }

    // Victoria Island's and Ikoyi's own streets, each lane turning into the next
    const south = new Map(QUARTER_LANES.map((l): [string, Lane] => {
      const dir: 1 | -1 = l.end > l.start ? 1 : -1;
      return [l.id, { axis: l.axis, fixed: l.fixed, dir, uMin: l.start * dir, uMax: l.end * dir, stops: l.stops, busStops: [], heavy: l.heavy, keke: l.keke ?? l.heavy, narrow: l.keke && !l.heavy, gap: l.gap, roves: l.roves, cars: [] }];
    }));
    for (const l of QUARTER_LANES) {
      const it = south.get(l.id)!;
      const into = south.get(l.into);
      if (into) it.bend = bendInto(it, into);
      this.lanes.push(it);
    }

    // Expressway outer 3rd lanes (±8.0m) on the 6-lane carriageway
    for (const x of [-EXPRESS.lanes[2], EXPRESS.lanes[2]]) {
      const dir: 1 | -1 = x < 0 ? 1 : -1;
      this.lanes.push({
        axis: 'z',
        fixed: x,
        dir,
        // Beyond the crossing at Nnamdi Azikiwe Street: Broad Street itself has two lanes each way
        uMin: dir > 0 ? EXPRESS.from + 20 : -(EXPRESS.junction - 8),
        uMax: dir > 0 ? EXPRESS.junction - 8 : -(EXPRESS.from + 20),
        // Coming into town the third lane runs out: its cars move over into the second before then
        ends: dir > 0,
        stops: [],
        busStops: [],
        heavy: true,
        keke: true,
        gap: 11,
        far: (u) => u * dir < MAIN_ROAD.zMin - 20,
        cars: [],
      });
    }

    // At its far end the road runs into the roundabout: round it, each lane at its own distance from the island,
    // and back down the other side
    const { ring } = EXPRESS;
    for (const lane of this.lanes) {
      if (lane.axis !== 'z' || lane.dir > 0 || lane.uTurn || lane.bend || lane.uMax < -EXPRESS.from - 60) continue;
      const back = this.lanes.find((l) => l.axis === 'z' && l.dir > 0 && l.uMin < EXPRESS.from + 60 && Math.abs(l.fixed + lane.fixed) < 0.01);
      if (!back) continue;
      const [x, z0] = [Math.abs(lane.fixed), -lane.uMax];
      const r = ring.island + 2.6 + x;
      const round = (deg: number) => new THREE.Vector3(Math.sin((deg * Math.PI) / 180) * r, 0, ring.z + Math.cos((deg * Math.PI) / 180) * r);
      const way = new THREE.CatmullRomCurve3([new THREE.Vector3(x, 0, z0), new THREE.Vector3(x, 0, z0 - 22), round(42), round(75), round(110), round(145), round(180), round(215), round(250), round(285), round(318), new THREE.Vector3(-x, 0, z0 - 22), new THREE.Vector3(-x, 0, z0)], false, 'centripetal');
      way.arcLengthDivisions = 300;
      lane.uTurn = { into: back, cx: 0, cz: z0, rx: x, rz: 1, way, long: way.getLength(), pace: 8 };
    }

    // Martins Street: 2 lanes each way, on the right as everywhere in Nigeria (going +x, the right
    // of the road is +z; the signal posts stand on that side of each approach). The kerb lane is far
    // enough in that the widest vehicle on it (a danfo, 2.2 m) stays on the road, off the pavement
    const meet = SIDE_STREETS.filter((st) => st.axis === 'z' && !st.traffic && st.from < cross.fixed + 6 && st.to > cross.fixed - 6 && st.fixed - st.halfRoad > cross.from + 12 && st.fixed + st.halfRoad < cross.to - 12);
    const martins = new Map<number, Lane>();
    for (const offset of MARTINS_LANES.flatMap((o) => [-o, o])) {
      const dir: 1 | -1 = offset > 0 ? 1 : -1;
      const ends = [cross.from - 1, cross.to + 1];
      const lane: Lane = {
        axis: 'x',
        fixed: cross.fixed + offset,
        dir,
        uMin: dir > 0 ? ends[0] : -ends[1],
        uMax: dir > 0 ? ends[1] : -ends[0],
        stops: [{ u: -(MAIN_CORRIDOR_HALF + 1.2), group: 'cross' }],
        mouths: meet.map((st) => [dir * st.fixed - st.halfRoad - 1, dir * st.fixed + st.halfRoad + 1]),
        busStops: [],
        heavy: false,
        keke: true,
        narrow: true,
        gap: 19,
        cars: [],
      };
      this.lanes.push(lane);
      martins.set(offset, lane);
    }
    // At its west end the traffic carries on over Eko Bridge, at its east end along Awolowo Road to Ikoyi,
    // and the cars from there come in
    const [inner, outer] = MARTINS_LANES;
    for (const [o, id] of [[inner, '1'], [outer, '']] as const) {
      martins.get(-o)!.bend = bendInto(martins.get(-o)!, south.get(`ek-w${id}`)!);
      south.get(`ek-e${id}`)!.bend = bendInto(south.get(`ek-e${id}`)!, martins.get(o)!);
    }
    for (const [o, id] of [[inner, 'aw'], [outer, 'bo']] as const) {
      martins.get(o)!.bend = bendInto(martins.get(o)!, south.get(`${id}-e`)!);
      south.get(`${id}-w`)!.bend = bendInto(south.get(`${id}-w`)!, martins.get(-o)!);
    }
    // (Last, with every lane laid: Awolowo Road's turning back at the end of Martins Street goes across that street's lanes)
    crossings(this.lanes);
  }

  /** How much faster than in town a vehicle goes out on the open road: up over the first stretch of it, down again before town */
  private openRoad(lane: Lane, u: number, kind: number): number {
    if (!lane.far && !lane.roves) return 1;
    // (Funsho Williams Avenue: a wide road through the town)
    if (lane.roves && lane.axis === 'z') return 1.35;
    // (on the road to Epe, past the toll gate)
    const past = lane.roves ? u * lane.dir - 1400 : Math.abs(u) - (MAIN_ROAD.zMax + 20);
    if (past <= 0) return 1;
    const heavy = TONNES[this.batches[kind].spec.kind] > 10 || this.batches[kind].spec.kind === 'keke';
    return 1 + (heavy ? 0.5 : 0.95) * Math.min(1, past / 170) * (lane.axis === 'z' && lane.dir > 0 ? this.hurry : 1);
  }

  /** How common a kind is here: Lagos's share, times this city's mix */
  private weightOf(spec: KindSpec): number {
    return spec.weight * (this.plan?.mix?.[spec.kind] ?? 1);
  }

  private pickKind(allow: (spec: KindSpec) => boolean = () => true): number {
    let total = 0;
    for (const b of this.batches) if (allow(b.spec)) total += this.weightOf(b.spec);
    let roll = this.rand() * total;
    for (let i = 0; i < this.batches.length; i++) {
      if (!allow(this.batches[i].spec) || this.weightOf(this.batches[i].spec) <= 0) continue;
      roll -= this.weightOf(this.batches[i].spec);
      if (roll <= 0) return i;
    }
    return this.batches.findIndex((b) => allow(b.spec) && this.weightOf(b.spec) > 0);
  }

  /** A vehicle's own look: its paint; or, of an okada or a keke, who is aboard (one bit each, the driver's first) and their number */
  private lookFor(kind: number, parked = false): THREE.Color {
    const roll = this.rand();
    const { ridden, spec } = this.batches[kind];
    if (!ridden) return new THREE.Color(PAINTS[Math.floor(roll * (PAINTS.length - (/aventador|porsche|chiron/.test(spec.body ?? '') ? 0 : LOUD)))]);
    const own = (roll * 97.31) % 1;
    // Left at the kerb: now and then its man sits in it waiting, mostly nobody
    if (parked) return new THREE.Color(roll < 0.25 ? 1 : 0, own, 0);
    if (spec.kind === 'okada') return new THREE.Color(roll < 0.5 ? 1 : roll < 0.8 ? 3 : 5, own, 0);
    return new THREE.Color(roll < 0.2 ? 1 : roll < 0.38 ? 3 : roll < 0.58 ? 5 : 7, own, 0);
  }

  /** Fills every lane at Lagos density */
  private populateLanes(): void {
    for (const lane of this.lanes) {
      // (a road that goes on for kilometres begins with those about its start)
      const start = lane.dir > 0 ? lane.uMin : -lane.uMax;
      const about = start + ROVE;
      if (lane.roves && lane.axis === 'x') this.about = about;
      const uMin = lane.roves ? Math.max(lane.uMin, about * lane.dir - ROVE) : lane.uMin;
      let u = (lane.roves ? Math.min(lane.uMax, about * lane.dir + ROVE) : lane.uMax) - this.rand() * 6;

      while (u > uMin) {
        // Heavy vehicles keep to the kerbside lane; okadas and saloons take the fast lane
        const kind = this.pickKind((k) => {
          const heavy = k.kind === 'brt' || k.kind === 'tanker' || k.kind === 'truck';
          if (heavy) return lane.heavy;
          if (k.kind === 'keke') return lane.keke;
          if (k.kind === 'delivery_van') return !lane.narrow;
          return true;
        });
        const batch = this.batches[kind];
        u -= batch.length / 2;
        batch.count++;
        lane.cars.push({
          kind,
          paint: this.lookFor(kind),
          u,
          v: 0,
          cruise: batch.spec.cruise * (0.85 + this.rand() * 0.3),
          length: batch.length,
          dwell: 0,
        });
        u -= batch.length / 2 + 3.5 + this.rand() * lane.gap * (lane.far?.(u) ? 2.2 : 1);
      }
      // Out on the open road only as many as there are at this hour; the rest wait their turn
      if (lane.far) lane.cars = lane.cars.filter((car) => {
        if (!lane.far!(car.u) || this.rand() < this.flow(car.u * lane.dir, lane.dir)) return true;
        this.resting.push(car);
        return false;
      });
    }
  }

  private createInstancedMeshes(): void {
    // Clearcoat traffic paint — same env reflections as kit cars; one material for the whole fleet
    const bodyMat = (TrafficSpawner.bodyMat ??= new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      roughness: 0.32,
      metalness: 0.28,
      clearcoat: 0.35,
      clearcoatRoughness: 0.28,
      envMapIntensity: 1.15,
    }));
    const paintMat = (TrafficSpawner.paintMat ??= new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      roughness: 0.18,
      metalness: 0.55,
      clearcoat: 0.9,
      clearcoatRoughness: 0.1,
      envMapIntensity: 1.45,
    }));
    underStreetSun(bodyMat);
    underStreetSun(paintMat);
    const lightsMat = (TrafficSpawner.lightsMat ??= new THREE.MeshBasicMaterial({
      vertexColors: true,
      toneMapped: false,
    }));

    for (const batch of this.batches) {
      if (batch.count === 0) continue;
      batch.body = new THREE.InstancedMesh(batch.bodyGeo, bodyMat, batch.count);
      if (batch.ridden) {
        if (!TrafficSpawner.riddenMat) underStreetSun((TrafficSpawner.riddenMat = riddenMaterial(bodyMat)));
        batch.body.material = TrafficSpawner.riddenMat;
        batch.body.customDepthMaterial = TrafficSpawner.riddenDepth ??= riddenShadow();
        // (from the first: who is aboard is part of how it is drawn)
        batch.body.setColorAt(0, new THREE.Color(1, 0, 0));
      }
      batch.body.castShadow = true;
      batch.body.frustumCulled = false;
      this.group.add(batch.body);

      if (batch.paintGeo) {
        batch.paint = new THREE.InstancedMesh(batch.paintGeo, paintMat, batch.count);
        batch.paint.castShadow = true;
        batch.paint.frustumCulled = false;
        this.group.add(batch.paint);
      }
      if (batch.lightsGeo) {
        batch.lights = new THREE.InstancedMesh(batch.lightsGeo, lightsMat, batch.count);
        batch.lights.frustumCulled = false;
        batch.lights.visible = false;
        this.group.add(batch.lights);
      }
    }
    this.vehicleCount = this.batches.reduce((sum, b) => sum + b.count, 0);
  }

  /**
   * How full the open road is here now, 0.1 (a car now and then: put your foot down) to 1 (bumper to bumper). Mornings
   * and evenings it fills; between them it comes and goes in waves, so the bridge is clear one time and slow the next.
   */
  public flow(z: number, dir: number): number {
    const t = this.signalTime;
    const rush = Math.max(Math.exp(-(((this.hour - 8) / 1.3) ** 2)), Math.exp(-(((this.hour - 17.9) / 1.7) ** 2)));
    const wave = 0.5 + 0.5 * Math.sin(t / 97 + (z * dir) / 1400 + dir * 1.3);
    const ripple = 0.5 + 0.5 * Math.sin(t / 43 + z / 520);
    const water = z > EXPRESS.lagoonFrom - 150 && z < EXPRESS.lagoonTo + 150;
    const day = 0.13 + 0.3 * wave ** 1.6 + 0.1 * ripple;
    const jam = water ? THREE.MathUtils.smoothstep(Math.sin(t / 140 + dir * 2 - 1.2), 0.8, 0.95) * 0.8 : 0;
    // (even at the worst hour a stretch of the bridge opens up now and then)
    const full = rush * (water ? 0.35 + 0.55 * wave : 0.55 + 0.35 * ripple);
    return THREE.MathUtils.clamp(Math.max(day, jam, full) * (0.3 + 0.7 * this.abroad), 0.06, 1);
  }

  /** Empties a stretch of one lane of the open road at once: the vehicles there wait off it with the rest (for a scene, before it is seen) */
  public clearStretch(fixed: number, from: number, to: number): void {
    for (const lane of this.lanes) {
      if (!lane.far || lane.fixed !== fixed) continue;
      const kept = lane.cars.filter((car) => car.u * lane.dir < from || car.u * lane.dir > to || !lane.far!(car.u));
      if (kept.length === lane.cars.length) continue;
      const stay = new Set(kept);
      this.resting.push(...lane.cars.filter((car) => !stay.has(car)));
      lane.cars.splice(0, lane.cars.length, ...kept);
    }
  }

  /**
   * Room to get through on a stretch of the open road, for somebody in a hurry (a chase): vehicles in one lane well
   * apart, and `open` lanes always open beside the others. Those over the number wait off the road with the rest.
   */
  public thinStretch(dir: 1 | -1, from: number, to: number, room = 14, open = 1): void {
    const lanes = this.lanes.filter((l) => l.far && l.axis === 'z' && l.dir === dir);
    const all = lanes.flatMap((lane) => lane.cars.filter((c) => { const z = c.u * dir; return z >= from && z <= to && lane.far!(c.u); }).map((car) => ({ lane, car }))).sort((a, b) => a.car.u - b.car.u);
    const stay: typeof all = [];
    for (const it of all) {
      const near = stay.filter((o) => Math.abs(o.car.u - it.car.u) < room + (o.car.length + it.car.length) / 2);
      if (near.some((o) => o.lane === it.lane) || new Set(near.map((o) => o.lane)).size >= Math.max(1, lanes.length - open)) {
        it.lane.cars.splice(it.lane.cars.indexOf(it.car), 1);
        this.resting.push(it.car);
      } else stay.push(it);
    }
  }

  /** Who is out is settled again for everybody at once, near the player too (for a scene, before it is seen) */
  public recount(): void {
    for (const lane of this.lanes) for (const car of lane.cars) car.shown = undefined;
  }

  /** Brings vehicles onto the open road, or takes them off it, a few at a time and always out of the player's sight */
  private keepFlow(delta: number, playerPos?: THREE.Vector3): void {
    this.flowClock += delta;
    if (this.flowClock < 0.25) return;
    this.flowClock = 0;
    const LONG = 300;
    for (const lane of this.lanes) {
      if (!lane.far) continue;
      const zones = Math.max(1, Math.floor((lane.uMax - lane.uMin) / LONG));
      for (let k = 0; k < 3; k++) {
        const from = lane.uMin + ((this.flowTurn + k * 7) % zones) * LONG;
        const to = Math.min(lane.uMax - 40, from + LONG);
        if (!lane.far(from + 1) || !lane.far(to)) continue;
        const seen = (u: number) => !!playerPos && Math.abs(u * lane.dir - playerPos.z) < Math.max(this.drawDistance, BRAKE_REACH) + 45 && Math.abs(playerPos.x) < 200;
        // A lane filled up holds one about every twenty metres
        const want = (this.flow(((from + to) / 2) * lane.dir, lane.dir) * (to - from)) / 20;
        const here: number[] = [];
        for (let i = 0; i < lane.cars.length; i++) if (lane.cars[i].u >= from && lane.cars[i].u < to) here.push(i);
        if (here.length > want * 1.12 + 0.6) {
          const i = here[Math.floor(this.rand() * here.length)];
          const car = lane.cars[i];
          if (car.hit || (car.off ?? 0) !== 0 || seen(car.u)) continue;
          lane.cars.splice(i, 1);
          this.resting.push(car);
        } else if (here.length < want * 0.88 - 0.6 && this.resting.length) {
          const pick = this.resting.findIndex((c) => this.mayUse(lane, c));
          if (pick < 0) continue;
          const u = from + this.rand() * (to - from);
          if (seen(u)) continue;
          const car = this.resting[pick];
          const at = lane.cars.findIndex((c) => c.u < u);
          const [lead, tail] = at < 0 ? [lane.cars[lane.cars.length - 1], undefined] : [lane.cars[at - 1], lane.cars[at]];
          if ((lead && lead.u - lead.length / 2 - u < car.length / 2 + 7) || (tail && u - tail.u - tail.length / 2 < car.length / 2 + 7)) continue;
          this.resting.splice(pick, 1);
          Object.assign(car, { u, v: Math.min(car.cruise, lead?.v ?? car.cruise), dwell: 0, aside: 0, hooted: 0, heard: 0, off: 0, hit: undefined, committed: false, shown: true, owed: 0 });
          if (at < 0) lane.cars.push(car);
          else lane.cars.splice(at, 0, car);
        }
      }
    }
    this.flowTurn += 1;
  }

  /** The lane next to this one toward the kerb, if there is one there */
  private outside(lane: Lane, u: number): Lane | undefined {
    return this.lanes.find((l) => l.axis === 'z' && l.dir === lane.dir && Math.abs(l.fixed - lane.fixed + lane.dir * 3.2) < 0.5 && u > l.uMin - 8 && u < l.uMax + 8);
  }

  /** How far a car can pull over toward the kerb: to the edge of the road, and no nearer than a hand to whoever is beside it there */
  private roomAside(lane: Lane, car: Car): number {
    const half = this.batches[car.kind].width / 2;
    const outer = this.outside(lane, car.u);
    if (!outer) {
      const mine = Math.abs(lane.fixed);
      return mine > 20 ? 2.3 : THREE.MathUtils.clamp((mine > 6 ? EXPRESS.half : MAIN_ROAD.halfRoad) - mine - half, 0, 2.3);
    }
    let most = 2.3;
    for (const c of outer.cars) {
      if (Math.abs(c.u - car.u) > (c.length + car.length) / 2 + 1.5) continue;
      most = Math.min(most, (c.aside ?? 0) + Math.abs(outer.fixed - lane.fixed) - half - this.batches[c.kind].width / 2 - 0.15);
    }
    return Math.max(0, most);
  }

  private mayUse(lane: Lane, car: Car): boolean {
    const kind = this.batches[car.kind].spec.kind;
    if (kind === 'brt' || kind === 'tanker' || kind === 'truck') return lane.heavy;
    if (kind === 'delivery_van') return !lane.narrow;
    return kind !== 'keke' || lane.keke;
  }

  /**
   * A driver looks, signals and moves over into the next lane, if there is room for it: nobody alongside, nobody
   * coming up faster behind, the player least of all. `first`: which side they would rather, -1 toward the middle.
   */
  private moveOver(lane: Lane, car: Car, first: -1 | 1, only = false, playerPos?: THREE.Vector3, asked = false): boolean {
    const signalled = !!car.signs && car.signs.left <= 0;
    if ((car.signs && !signalled) || !changing(lane) || (car.settle ?? 0) > 0 || (car.off ?? 0) !== 0 || car.hit || car.dwell > 0) return false;
    // (nor between the islands of the toll gate)
    if (lane.roves && lane.axis === 'x' && Math.abs(car.u * lane.dir - TOLL_X) < 45) return false;
    const out = rightOf(lane);
    const long = lane.axis === 'z';
    for (const way of only ? [first] : [first, -first]) {
      const next = this.lanes.find((l) => l.axis === lane.axis && l.dir === lane.dir && changing(l) && Math.abs((l.fixed - lane.fixed) * way * out - 3.3) < 0.6);
      if (!next || !this.mayUse(next, car) || car.u < next.uMin + 6 || car.u > next.uMax - (next.ends ? 220 : 30)) continue;
      // (nobody changes lane coming up to a light, or in the middle of the junction)
      if (next.stops.some((stop) => stop.u > car.u - ACROSS - car.length && stop.u - car.u < 30)) continue;
      const clear = (other: Car) => {
        const gap = Math.abs(other.u - car.u) - (other.length + car.length) / 2;
        // Closing on whoever is in front, or closed on by whoever is behind: three seconds of it, and a car's length
        const closing = other.u > car.u ? car.v - other.v : other.v - car.v;
        return gap > Math.max(2.5, closing * 3 + 4);
      };
      const at = next.cars.findIndex((c) => c.u < car.u);
      const [lead, tail] = at < 0 ? [next.cars[next.cars.length - 1], undefined] : [next.cars[at - 1], next.cars[at]];
      if ((lead && !clear(lead)) || (tail && !clear(tail))) continue;
      if (this.leaving.some((l) => l.lane === next && !clear(l.car))) continue;
      // Nor in beside, or right in front of, whoever is stood in that lane (an ambulance at a door, somebody in the road)
      if (this.walkers.some((p) => Math.abs((long ? p.x : p.z) - next.fixed) < 1.75 && Math.abs((long ? p.z : p.x) * lane.dir - car.u - car.v) < car.length / 2 + 3 + car.v)) continue;
      if (playerPos && this.playerNear(lane, next, car, playerPos, asked)) continue;
      // First the trafficator, for as long as it takes whoever is behind to see it; then, if there is still room, over
      if (!signalled) {
        car.signs = { toward: Math.sign(next.fixed - lane.fixed), way: way as -1 | 1, left: 1.3 + this.rand() * 0.7, asked };
        return true;
      }
      lane.cars.splice(lane.cars.indexOf(car), 1);
      if (at < 0) next.cars.push(car);
      else next.cars.splice(at, 0, car);
      // (from where it is, pulled over for a siren or not)
      car.off = lane.fixed + (long ? (car.asideDir ?? -lane.dir) * (car.aside ?? 0) : 0) - next.fixed;
      car.aside = 0;
      car.signs = undefined;
      car.settle = 5 + this.rand() * 9;
      this.leaving.push({ car, lane });
      return true;
    }
    return false;
  }

  /**
   * Would moving over from one lane into the next be in the player's way? Alongside them, close in front, or so
   * soon before they get there that they would have to brake hard: judged by how fast the gap closes. That goes for
   * the lane it would go into, for one they are signalling into, and for the one behind it, where they are about to
   * come past (unless it was they who `asked` it over).
   */
  private playerNear(lane: Lane, next: Lane, car: Car, player: THREE.Vector3, asked: boolean): boolean {
    const long = lane.axis === 'z';
    const across = long ? player.x : player.z;
    const wide = this.playerHalfWidth + this.batches[car.kind].width / 2 + 0.9;
    const theirs = (long ? this.playerVZ : this.playerVX) * lane.dir;
    const ahead = (long ? player.z : player.x) * lane.dir - car.u;
    const gap = Math.abs(ahead) - this.playerHalfLength - car.length / 2;
    const closing = ahead > 0 ? car.v - theirs : theirs - car.v;
    if (Math.abs(across - next.fixed) < wide && gap < 6 + needs(closing)) return true;
    // Their trafficator says that they are coming into that lane too, from whichever side of it
    const signal = TrafficSpawner.playerSignal?.() ?? 0;
    if (signal && Math.abs(across + signal * rightOf(lane) * 3.4 - next.fixed) < 1.7 && gap < Math.max(12, 6 + needs(closing))) return true;
    // Coming up very fast behind it in its own lane, and about to pull out past it
    return !asked && ahead < 0 && closing > 4 && Math.abs(across - lane.fixed) < wide && gap < 6 + needs(closing);
  }

  /** A horn behind: after a moment the driver answers it, as they do: over if there is room, on a bit quicker, or nothing but words */
  private answerHorn(lane: Lane, car: Car, playerPos?: THREE.Vector3): boolean {
    car.deaf = 5 + this.rand() * 4;
    const mood = this.rand();
    if (mood < 0.72 && (car.signs || this.moveOver(lane, car, 1, false, playerPos, true))) {
      if (car.answers) this.talk.say(car, 'moves', this.rand());
      return true;
    }
    if (mood < 0.86) {
      car.hooted = 3.5;
      car.flash = 1.3;
      if (car.answers) this.talk.say(car, 'hurries', this.rand());
    } else if (car.answers) this.talk.say(car, 'stays', this.rand());
    return false;
  }

  /** Dusk→dawn head/tail lamp overlay for instanced traffic (no PointLights). */
  public setHour(hour: number): void {
    this.hour = hour;
    const night =
      hour < 6.0 || hour >= 19.0 ? 1 : hour < 6.8 || hour >= 18.2 ? 0.55 : hour < 7.4 || hour >= 17.5 ? 0.2 : 0;
    this.nightLights = night;
    for (const batch of this.batches) {
      if (batch.lights) batch.lights.visible = night > 0.05;
    }
  }

  /** Writes one vehicle into the next free instance slot of its batch, if the camera can see it */
  private draw(
    kind: number,
    matrix: THREE.Matrix4,
    paint: THREE.Color,
    x: number,
    z: number,
    playerPos?: THREE.Vector3,
    frustum?: THREE.Frustum,
    driven = true
  ): void {
    let away2 = 0;
    if (playerPos) {
      const dx = x - playerPos.x;
      const dz = z - playerPos.z;
      const reach = this.drawDistance;
      away2 = dx * dx + dz * dz;
      if (away2 > reach * reach) return;
    }
    if (frustum) {
      this.sphere.center.set(x, 1.4, z);
      if (!frustum.intersectsSphere(this.sphere)) return;
    }

    const batch = this.batches[kind];
    if (!batch.body) return;
    const slot = batch.drawn++;
    batch.body.setMatrixAt(slot, matrix);
    if (batch.ridden) batch.body.setColorAt(slot, paint);
    // Its contact shadow: the patch stretched to the car, a little past its sides and ends
    if (this.contactDrawn < 400) {
      this.contactScale.makeScale(batch.width * 1.2, 1, batch.length * 1.08);
      this.contactMatrix.multiplyMatrices(matrix, this.contactScale);
      this.contact.setMatrixAt(this.contactDrawn++, this.contactMatrix);
    }
    if (batch.paint) {
      batch.paint.setMatrixAt(slot, matrix);
      batch.paint.setColorAt(slot, paint);
    }
    if (batch.lights && this.nightLights > 0.05) {
      // (a parked car stands dark)
      batch.lights.setMatrixAt(slot, driven ? matrix : UNLIT);
      if (driven && this.nightLights > 0.5) this.lightHeads(batch, matrix, away2);
    }
  }

  /** Its headlamps shining, and the road lit in front of it */
  private lightHeads(batch: Batch, matrix: THREE.Matrix4, away2: number): void {
    batch.heads ??= (() => {
      const kind = batch.spec.kind;
      const own = lampsOf(batch.spec.body ?? (kind === 'delivery_van' ? 'van' : kind === 'brt' ? 'bus' : kind))?.head;
      const front = batch.bodyGeo.boundingBox!.max.z;
      const [x, y, size] = kind === 'okada' ? [0, 0.96, 0.5] : own ? [own.x, own.y, Math.max(own.w, own.h) * 2] : [batch.width * 0.34, kind === 'keke' ? 0.75 : 1.05, 0.55];
      const glow = (side: number) => new THREE.Matrix4().makeScale(size, size, 1).setPosition(side * x, y, front + 0.04);
      const pool = new THREE.Matrix4().makeScale(Math.max(2.4, batch.width * 2.4), 1, 12).setPosition(0, 0.05, front + 0.1);
      return { glows: x ? [glow(-1), glow(1)] : [glow(1)], pool };
    })();
    if (away2 < BRAKE_REACH * BRAKE_REACH) for (const at of batch.heads.glows) if (this.headsLit < HEADLIT * 2) this.headGlows.setMatrixAt(this.headsLit++, this.lampMatrix.multiplyMatrices(matrix, at));
    if (away2 < POOL_REACH * POOL_REACH && this.poolsLit < HEADLIT) this.pools.setMatrixAt(this.poolsLit++, this.lampMatrix.multiplyMatrices(matrix, batch.heads.pool));
  }
  private readonly lampMatrix = new THREE.Matrix4();

  // =========================================================================
  // TRAFFIC SIGNALS
  // =========================================================================
  private createLampSet(): LampSet {
    return {
      red: new THREE.MeshBasicMaterial({ color: 0x3f0d0d }),
      amber: new THREE.MeshBasicMaterial({ color: 0x3f2a05 }),
      green: new THREE.MeshBasicMaterial({ color: 0x06310f }),
    };
  }

  private buildTrafficLights(): void {
    const cross = SIDE_STREETS.find((s) => s.traffic)!;
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.6 });
    const hoodMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.6 });
    const lampGeo = new THREE.SphereGeometry(0.21, 12, 8);

    // yaw points the lamp face at the approaching traffic
    const posts: Array<{ x: number; z: number; yaw: number; group: SignalGroup }> = this.plan ? this.plan.signals : [
      { x: -7.7, z: CROSS_STREET_Z - cross.halfRoad - 4.4, yaw: Math.PI, group: 'main' },
      { x: 7.7, z: CROSS_STREET_Z + cross.halfRoad + 4.4, yaw: 0, group: 'main' },
      { x: -(MAIN_CORRIDOR_HALF + 0.6), z: CROSS_STREET_Z + cross.halfRoad + 0.6, yaw: -Math.PI / 2, group: 'cross' },
      { x: MAIN_CORRIDOR_HALF + 0.6, z: CROSS_STREET_Z - cross.halfRoad - 0.6, yaw: Math.PI / 2, group: 'cross' },
      ...QUARTER_SIGNALS,
    ];

    this.signalPosts = posts;
    for (const post of posts) {
      const g = new THREE.Group();
      g.position.set(post.x, 0, post.z);
      g.rotation.y = post.yaw;

      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 4.6, 8), poleMat);
      pole.position.y = 2.3;
      pole.castShadow = true;
      g.add(pole);

      const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.5, 0.4), hoodMat);
      head.position.y = 4.4;
      g.add(head);

      const lamps = this.signalLamps[post.group];
      [lamps.red, lamps.amber, lamps.green].forEach((mat, i) => {
        const lamp = new THREE.Mesh(lampGeo, mat);
        lamp.position.set(0, 4.85 - i * 0.45, 0.2);
        g.add(lamp);
      });

      this.group.add(g);
    }
  }

  /**
   * Does a straight walk between two points cut across a lane of moving traffic? (A road without
   * lights that has traffic: somewhere people should go round to a crossing rather than wait for a gap.)
   */
  public crossesTraffic(x1: number, z1: number, x2: number, z2: number): boolean {
    for (const lane of this.lanes) {
      const a1 = lane.axis === 'z' ? x1 : z1;
      const a2 = lane.axis === 'z' ? x2 : z2;
      if ((a1 - lane.fixed) * (a2 - lane.fixed) > 0) continue;
      const t = Math.abs(a2 - a1) < 1e-6 ? 0 : (lane.fixed - a1) / (a2 - a1);
      const along = lane.axis === 'z' ? z1 + (z2 - z1) * t : x1 + (x2 - x1) * t;
      const u = along * lane.dir;
      if (u >= Math.min(lane.uMin, lane.uMax) && u <= Math.max(lane.uMin, lane.uMax)) return true;
    }
    return false;
  }

  /** Is a lane of moving traffic within `range` metres of a point? */
  public trafficNear(x: number, z: number, range: number): boolean {
    for (const lane of this.lanes) {
      const across = lane.axis === 'z' ? x : z;
      if (Math.abs(across - lane.fixed) > range) continue;
      const u = (lane.axis === 'z' ? z : x) * lane.dir;
      if (u >= Math.min(lane.uMin, lane.uMax) - range && u <= Math.max(lane.uMin, lane.uMax) + range) return true;
    }
    return false;
  }

  private signalPosts: ReadonlyArray<{ x: number; z: number; yaw: number; group: SignalGroup }> = [];

  /** How far ahead the next light that is against a car here is (a light faces the cars it is for), or Infinity */
  public lightAhead(x: number, z: number, yaw: number): number {
    let near = Infinity;
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    for (const post of this.signalPosts) {
      if (fx * Math.sin(post.yaw) + fz * Math.cos(post.yaw) > -0.7) continue;
      const ahead = (post.x - x) * fx + (post.z - z) * fz;
      if (ahead < 0 || ahead >= near || Math.abs((post.x - x) * fz - (post.z - z) * fx) > 11) continue;
      if (this.signalState(post.group) !== 'go') near = ahead;
    }
    return near;
  }

  /** State of a signal group at the current point in the cycle */
  /**
   * For someone on foot: how many seconds the traffic of this group will still be held at red.
   * 0 while it is moving or on amber, and for its first second at red (the last car through).
   */
  public walkTime(group: SignalGroup): number {
    const lost = AMBER + ALL_RED;
    const cycle = this.mainGreen + this.crossGreen + 2 * lost;
    const t = this.signalTime % cycle;
    if (group === 'main') {
      // Red from the end of its amber to the end of the cycle
      const red = this.mainGreen + AMBER;
      return t >= red + 1 ? cycle - t : 0;
    }
    // The cross roads: red from the end of their amber, through the main road's green, to their next green
    const green = this.mainGreen + lost;
    const red = green + this.crossGreen + AMBER;
    if (t < green) return green - t;
    return t >= red + 1 ? cycle - t + green : 0;
  }

  public signalState(group: SignalGroup): 'go' | 'amber' | 'stop' {
    const cycle = this.mainGreen + this.crossGreen + 2 * (AMBER + ALL_RED);
    let t = this.signalTime % cycle;

    if (t < this.mainGreen) return group === 'main' ? 'go' : 'stop';
    t -= this.mainGreen;
    if (t < AMBER) return group === 'main' ? 'amber' : 'stop';
    t -= AMBER + ALL_RED;
    if (t < 0) return 'stop';
    if (t < this.crossGreen) return group === 'cross' ? 'go' : 'stop';
    t -= this.crossGreen;
    if (t < AMBER) return group === 'cross' ? 'amber' : 'stop';
    return 'stop';
  }

  private updateLamps(): void {
    for (const group of ['main', 'cross'] as const) {
      const state = this.signalState(group);
      const lamps = this.signalLamps[group];
      lamps.red.color.setHex(state === 'stop' ? 0xff2a2a : 0x3f0d0d);
      lamps.amber.color.setHex(state === 'amber' ? 0xffb020 : 0x3f2a05);
      lamps.green.color.setHex(state === 'go' ? 0x2dff6a : 0x06310f);
    }
  }

  /** How many vehicles are moving on the roads now, and how many there are by day. */
  public get moving(): { now: number; byDay: number } {
    let now = 0;
    let byDay = 0;
    for (const lane of this.lanes) {
      for (const car of lane.cars) {
        byDay += 1;
        if (car.place === undefined || isAbroad(car.place, this.abroad)) now += 1;
      }
    }
    return { now, byDay: byDay + this.resting.length };
  }

  // =========================================================================
  // SIMULATION
  // =========================================================================
  /**
   * Sirens on the road this frame (a convoy): where each is and which way it is going. Cars
   * ahead of one, in its lane or the next, pull over toward the edge of the road and slow down.
   */
  public sirens: Array<{ x: number; z: number; dir: 1 | -1 }> = [];
  private readonly signalOpen: Record<SignalGroup, boolean> = { main: false, cross: false };

  /** The cars of the roads that go on for kilometres, taken off one end of what is about the player and not yet put on at the other */
  private readonly roving: Car[] = [];
  /** (and those of Funsho Williams Avenue, which runs north and south) */
  private readonly rovingWest: Car[] = [];
  private rovers: Record<'x' | 'z', Lane[]> | null = null;
  private readonly roved = { x: Infinity, z: Infinity };
  /** Where along x the middle of what is about the player is */
  private about = 0;

  /**
   * The road to Epe is 27 km long, and its traffic is the few dozen cars within half a kilometre of the player.
   * Whatever falls further back, or gets further ahead, comes in again at the edge where there is room,
   * out of sight; and when the player has only now come (a ride, a jump) the road about them is filled at once.
   */
  private rove(axis: 'x' | 'z', x: number): void {
    this.rovers ??= { x: this.lanes.filter((l) => l.roves && l.axis === 'x'), z: this.lanes.filter((l) => l.roves && l.axis === 'z') };
    const lanes = this.rovers[axis];
    const roving = axis === 'x' ? this.roving : this.rovingWest;
    if (!lanes.length) return;
    // (carried off by a ride: the whole road about them is filled afresh)
    const carried = Math.abs(x - this.roved[axis]) > 150;
    this.roved[axis] = x;
    if (axis === 'x') this.about = x;
    for (const lane of lanes) {
      const c = x * lane.dir;
      const kept = carried ? [] : lane.cars.filter((car) => Math.abs(car.u - c) <= ROVE + 25);
      if (kept.length === lane.cars.length) continue;
      for (const car of lane.cars) if (carried || Math.abs(car.u - c) > ROVE + 25) roving.push(car);
      lane.cars.splice(0, lane.cars.length, ...kept);
    }
    if (!roving.length) return;
    for (const lane of lanes) {
      const c = x * lane.dir;
      const [lo, hi] = [Math.max(lane.uMin, c - ROVE), Math.min(lane.uMax, c + ROVE)];
      if (hi - lo < 60) continue;
      if (!lane.cars.length) {
        // Nobody there yet
        for (let u = hi - this.rand() * 40; u > lo && roving.length; u -= 30 + this.rand() * lane.gap * 2) this.enter(lane, u, roving);
        continue;
      }
      // (never at a real end of the road: there they come round the turn)
      if (hi === c + ROVE && hi - lane.cars[0].u > this.roomFor(lane)) this.enter(lane, hi, roving);
      // (nor more of them behind a queue that is long enough: at a turn across the road only so many get round)
      let held = 0;
      if (lane.bend) for (const l of [lane, lane.bend.into]) for (const car of l.cars) if (car.v < 4) held += 1;
      if (held > 8) continue;
      if (lo === c - ROVE && roving.length && lane.cars.length && lane.cars[lane.cars.length - 1].u - lo > this.roomFor(lane)) this.enter(lane, lo, roving);
    }
  }

  /** The open road one car leaves to the next out there, a little different every time it is asked */
  private roomFor(lane: Lane): number {
    return 34 + this.rand() * lane.gap * 2.4 + (lane.axis === 'x' && this.about > 9_000 ? 40 : 0);
  }

  private enter(lane: Lane, u: number, roving: Car[]): void {
    // Tankers, trucks and buses keep to the outer lane
    const i = roving.findIndex((car) => lane.heavy || !['brt', 'tanker', 'truck', 'keke'].includes(this.batches[car.kind].spec.kind));
    if (i < 0) return;
    const car = roving.splice(i, 1)[0];
    car.u = u;
    car.v = car.cruise * this.openRoad(lane, u, car.kind) * 0.9;
    car.owed = 0;
    car.dwell = 0;
    car.committed = false;
    car.hit = undefined;
    car.off = 0;
    car.settle = 2 + this.rand() * 6;
    car.hooted = car.heard = car.stood = 0;
    car.signs = car.goes = undefined;
    const at = lane.cars.findIndex((other) => other.u < u);
    lane.cars.splice(at < 0 ? lane.cars.length : at, 0, car);
  }

  private readonly movers: Array<{ car: Car; lane: Lane; why: 'pass' | 'end' | 'horn' | 'signed' }> = [];
  /** Counts frames, to share the far cars' turns out between them */
  private farTurn = 0;

  public update(delta: number, playerPos?: THREE.Vector3, frustum?: THREE.Frustum): void {
    this.signalTime += delta;
    this.updateLamps();
    for (const batch of this.batches) batch.drawn = 0;
    this.contactDrawn = 0;
    this.brakeLit = 0;
    this.amberLit = this.headsLit = this.poolsLit = 0;
    // The indicators blink together, on for a little more than half the beat
    this.blinkOn = this.signalTime % 0.8 < 0.45;

    const open = this.signalOpen;
    open.main = this.signalState('main') === 'go';
    open.cross = this.signalState('cross') === 'go';

    if (playerPos) {
      this.rove('x', playerPos.x);
      this.rove('z', playerPos.z);
    }
    if (playerPos && delta > 0) {
      if (this.playerWas && Math.hypot(playerPos.x - this.playerWas.x, playerPos.z - this.playerWas.z) < Math.max(12, 75 * delta)) {
        const by = Math.min(1, delta * 6);
        this.playerVX += ((playerPos.x - this.playerWas.x) / delta - this.playerVX) * by;
        this.playerVZ += ((playerPos.z - this.playerWas.z) / delta - this.playerVZ) * by;
      }
      this.playerWas = { x: playerPos.x, z: playerPos.z };
    }
    this.keepFlow(delta, playerPos);
    // (gone from the old lane once a wide one could come up beside it there: a van behind clipped the tail of a car still on its way over)
    for (let i = this.leaving.length - 1; i >= 0; i--) {
      const { car } = this.leaving[i];
      if (Math.abs(car.off ?? 0) < Math.max(0.35, 1.75 - this.batches[car.kind].width / 2)) this.leaving.splice(i, 1);
    }
    // Those pulled over for a siren are half in the lane outside theirs
    this.wide.length = 0;
    if (this.sirens.length) for (const lane of this.lanes) {
      if (lane.axis === 'z') for (const car of lane.cars) if ((car.aside ?? 0) > 0.7) {
        const outer = this.outside(lane, car.u);
        if (outer) this.wide.push({ car, lane: outer });
      }
    }
    const moved = this.movers;
    moved.length = 0;
    const walkers = this.walkers;
    const ahead = this.walkersAhead;
    let held = 0;
    const turn = this.farTurn++;
    const dark = this.nightLights >= 1;
    this.letIn(delta, playerPos);
    const seenReach2 = Math.max(this.drawDistance, BRAKE_REACH) ** 2;
    for (const lane of this.lanes) {
      let leaderRear = Infinity;
      let leaderSlow = false;
      // Those on foot in this lane, as places along it
      // (pairs: place along the lane, how far to the side of its middle)
      ahead.length = 0;
      for (let w = 0; w < walkers.length; w++) {
        const person = walkers[w];
        const off = (lane.axis === 'z' ? person.x : person.z) - lane.fixed;
        if (Math.abs(off) < 1.75) ahead.push((lane.axis === 'z' ? person.z : person.x) * lane.dir, off);
      }

      const yields = TrafficSpawner.playerYields?.() ?? false;
      // How far the player's vehicle reaches to either side of its middle, across the map and along it
      const [cos, sin] = [Math.abs(Math.cos(this.playerYaw)), Math.abs(Math.sin(this.playerYaw))];
      const playerX = cos * this.playerHalfWidth + sin * this.playerHalfLength;
      const playerZ = cos * this.playerHalfLength + sin * this.playerHalfWidth;
      const playerLong = lane.axis === 'z' ? playerZ : playerX;
      // Drivers brake for the player (on foot or in a vehicle) standing in their lane
      let playerU = Infinity;
      if (playerPos) {
        const across = lane.axis === 'z' ? playerPos.x : playerPos.z;
        if (Math.abs(across - lane.fixed) < (yields ? 1.2 : (lane.axis === 'z' ? playerX : playerZ) + 1.05)) playerU = (lane.axis === 'z' ? playerPos.z : playerPos.x) * lane.dir;
      }

      // The cab that was called, where it takes up this lane
      const { guest } = this;
      let guestU = Infinity;
      let guestLong = 0;
      let guestWide = 0;
      let guestOff = Infinity;
      if (guest) {
        const [cos, sin] = [Math.abs(Math.cos(guest.yaw)), Math.abs(Math.sin(guest.yaw))];
        const along = lane.axis === 'z';
        guestLong = along ? cos * guest.halfLength + sin * guest.halfWidth : cos * guest.halfWidth + sin * guest.halfLength;
        guestWide = along ? cos * guest.halfWidth + sin * guest.halfLength : cos * guest.halfLength + sin * guest.halfWidth;
        guestOff = (along ? guest.x : guest.z) - lane.fixed;
        guestU = (along ? guest.z : guest.x) * lane.dir;
      }

      // Where the player is along this lane (for the far cars, stepped only now and then)
      const playerAlong = playerPos ? (lane.axis === 'z' ? playerPos.z : playerPos.x) * lane.dir : 0;
      const laneFar = !!playerPos && Math.abs(lane.fixed - (lane.axis === 'z' ? playerPos.x : playerPos.z)) > this.drawDistance + 5;
      for (let ci = 0; ci < lane.cars.length; ci++) {
        const car = lane.cars[ci];
        // A car well away from the player (out of sight, nobody near it) is stepped one frame in FAR_CAR_EVERY,
        // by all the time it is owed: the queue it is in goes on the same, at a quarter of the work. It never
        // passes the car ahead or a red light, as each step stops it short of them whatever its length.
        let dt = delta;
        if (playerPos && (laneFar || Math.abs(car.u - playerAlong) > this.drawDistance + FAR_CAR_MARGIN)) {
          car.owed = (car.owed ?? 0) + delta;
          if ((ci + turn) % FAR_CAR_EVERY !== 0) {
            leaderRear = car.u - car.length / 2;
            leaderSlow = car.v < 3;
            continue;
          }
          dt = car.owed;
        }
        car.owed = 0;
        // Furthest point this car may reach: behind its leader, the player, or a red stop line
        let limit = leaderRear - 1.8 - car.length / 2;
        if (car.u + car.length / 2 <= playerU) limit = Math.min(limit, playerU - playerLong - 1.2 - car.length / 2);
        // Behind the cab that is setting down or picking up in this lane
        const cab = Math.abs(guestOff - (car.off ?? 0)) < guestWide + this.batches[car.kind].width / 2 + 0.12 ? guestU - guestLong - car.u - car.length / 2 : Infinity;
        if (cab > -1.5) limit = Math.min(limit, car.u + cab - 1.3);
        // A vehicle turning across the lane ahead: wait short of it
        for (const t of this.turning) {
          if (t.car === car || t.unseen) continue;
          // (from the moment it sets off, till its tail is over)
          for (const c of t.lane.bend?.crosses ?? []) {
            if (c.lane === lane && car.u + car.length / 2 < c.from + 0.3 && t.t < c.till + t.car.length / 2 / t.lane.bend!.length) limit = Math.min(limit, c.from - 0.5 - car.length / 2);
          }
          const [cos, sin] = [Math.abs(Math.cos(t.yaw)), Math.abs(Math.sin(t.yaw))];
          const [long, wide] = [t.car.length / 2, this.batches[t.car.kind].width / 2];
          const [onX, onZ] = [sin * long + cos * wide, cos * long + sin * wide];
          if (Math.abs((lane.axis === 'z' ? t.x : t.z) - lane.fixed) > (lane.axis === 'z' ? onX : onZ) + this.batches[car.kind].width / 2 + 0.25) continue;
          const back = (lane.axis === 'z' ? t.z : t.x) * lane.dir - (lane.axis === 'z' ? onZ : onX);
          if (back > car.u) limit = Math.min(limit, back - 1.2 - car.length / 2);
        }
        // One who has waited a while to turn across this lane is let through, by whoever can still pull up for them
        if (lane.lets && (lane.lets.for.cars[0]?.waited ?? 0) > patience(lane.lets.for)) {
          const short = lane.lets.u - car.u - car.length / 2;
          if (short > 0.5 + (car.v * car.v) / 13 && short < 40) limit = Math.min(limit, lane.lets.u - 0.8 - car.length / 2);
        }
        // Pulled over for a siren, it is this far from the middle of its lane; and there is something beside it there
        // (the ambulance it made way for, people in the road): it stays over, and may drive on past them
        const shifted = lane.axis === 'z' ? (car.asideDir ?? -lane.dir) * (car.aside ?? 0) : 0;
        let beside = false;
        // Someone crossing ahead: pull up short of them, and move off when they are over
        for (let w = 0; w < ahead.length; w += 2) {
          // (pulled over, its way on is clear of them)
          if (Math.abs(shifted) > 0.3 && Math.abs(ahead[w + 1] - shifted) > this.batches[car.kind].width / 2 + 0.4) {
            if (car.u + car.length / 2 > ahead[w] - 3 && car.u - car.length / 2 - 0.3 < ahead[w]) beside = true;
            continue;
          }
          if (car.u + car.length / 2 > ahead[w] + 0.3) {
            // Already alongside them: if they are in its path it does not move another inch. (Narrower
            // than the margin a walker keeps from a vehicle's side, so the two never wait for each other.)
            const reach = this.batches[car.kind].width / 2 + 0.25;
            if (car.u - car.length / 2 - 0.3 < ahead[w]) {
              if (Math.abs(ahead[w + 1] - shifted) < reach) {
                limit = Math.min(limit, car.u);
                held += 1;
              }
              if (Math.abs(shifted) > 0.3) beside = true;
            }
            continue;
          }
          const short = ahead[w] - 1.7 - car.length / 2;
          if (short < limit) {
            limit = short;
            if (short - car.u < 6) held += 1;
          }
        }
        // Someone on their way over into the next lane is still in this one
        for (const l of this.leaving) if (l.lane === lane && l.car.u > car.u) limit = Math.min(limit, l.car.u - l.car.length / 2 - 1.8 - car.length / 2);
        for (const l of this.wide) if (l.lane === lane && l.car.u > car.u) limit = Math.min(limit, l.car.u - l.car.length / 2 - 1.8 - car.length / 2);
        // ... and they themselves keep behind whoever they are going round, until they are clear of that one's side
        const old = car.off ? this.leaving.find((l) => l.car === car)?.lane : undefined;
        if (old) {
          let front: Car | undefined;
          for (const c of old.cars) {
            if (c.u <= car.u) break;
            front = c;
          }
          const apart = Math.abs(lane.fixed + car.off! - old.fixed);
          if (front && apart < (this.batches[car.kind].width + this.batches[front.kind].width) / 2 + 0.12) limit = Math.min(limit, front.u - (front.length + car.length) / 2 - 0.9);
        }
        if (lane.ends) limit = Math.min(limit, lane.uMax - 2 - car.length / 2);
        for (const stop of lane.stops) {
          const front = car.u + car.length / 2;
          // While it is green, a car too close to pull up if the light changed now is let through
          // when it does (it could not stop in time); every other car stops at red, and at amber
          // Green, but the queue beyond the junction has not left room for it: it waits at the line, not in the middle
          const full = open[stop.group] && leaderSlow && front <= stop.u + 0.6 && leaderRear > stop.u && leaderRear < stop.u + ACROSS + car.length + 1.5
            // ... nor has somebody from the other street got off it yet, who is standing across its way
            || open[stop.group] && front <= stop.u + 0.6 && front > stop.u - 9 && this.stoodAcross(stop, car);
          if (open[stop.group]) car.stood = 0;
          if (open[stop.group]) car.committed = !full && front > stop.u - (car.v * car.v) / (2 * 6) - 0.5;
          if (full || (!open[stop.group] && !car.committed && front <= stop.u + 0.6)) {
            // After dark, the first at the line looks both ways: with nothing coming, most do not sit there for nothing
            if (dark && !full && car.goes !== stop.u && car.v < 0.4 && front > stop.u - 3 && leaderRear > stop.u) this.looksOver(lane, stop, car, dt, leaderRear, leaderSlow, playerPos);
            if (full || car.goes !== stop.u) limit = Math.min(limit, stop.u - car.length / 2);
          } else if (car.goes === stop.u) car.goes = undefined;
        }

        // Nobody stops across the mouth of a side street, or those in it never get out
        if (lane.mouths && leaderSlow) for (const [from, to] of lane.mouths) {
          const front = car.u + car.length / 2;
          if (front <= from + 0.6 && leaderRear > from && leaderRear < to + car.length + 1.5) limit = Math.min(limit, from - car.length / 2);
        }

        const room = limit - car.u;
        const cruise = car.cruise * this.openRoad(lane, car.u, car.kind);
        let target = room <= 0 ? 0 : Math.min(cruise, Math.sqrt(2 * 4.5 * room));

        // Moving over: into the middle of the new lane, a stride a second and no faster than it rolls
        if (car.off) {
          const by = Math.min(1.5, (old ? 0.6 : 0.25) + car.v * 0.16) * dt;
          car.off = Math.abs(car.off) <= by ? 0 : car.off - Math.sign(car.off) * by;
        }
        if (car.settle) car.settle = Math.max(0, car.settle - dt);
        if (car.deaf) car.deaf = Math.max(0, car.deaf - dt);
        if (car.flash) car.flash = Math.max(0, car.flash - dt);
        const nearby = !playerPos || Math.abs(car.u - playerAlong) < 320;
        if (car.heard) {
          car.heard = Math.max(0, car.heard - dt);
          if (car.heard === 0) moved.push({ car, lane, why: 'horn' });
        } else if (car.signs) {
          car.signs.left -= dt;
          if (car.signs.left <= 0) moved.push({ car, lane, why: 'signed' });
        } else if (this.letting?.car === car) {
          // (stays where it is: somebody is coming in)
        } else if (lane.ends && lane.uMax - car.u < 260 && !car.settle) moved.push({ car, lane, why: 'end' });
        else if (nearby && !car.settle && car.v > 3 && changing(lane) && Number.isFinite(leaderRear)) {
          // Stuck behind someone slower: out and past them when there is room
          const slower = lane.cars[ci - 1];
          if (slower && slower.v < cruise * 0.82 && leaderRear - car.u - car.length / 2 < 9 + car.v * 1.4) moved.push({ car, lane, why: 'pass' });
        }

        // ... and round the cab standing at the kerb, rather than wait for whoever called it
        if (cab > 0 && cab < 6 + car.v * 2 && nearby && !car.settle && !car.off && !car.signs && car.v > 0.8 && changing(lane)) moved.push({ car, lane, why: 'pass' });

        // A siren coming up behind: over to the edge and slow, till it has gone past
        let yielding = false;
        if (lane.axis === 'z') {
          for (const siren of this.sirens) {
            if (siren.dir !== lane.dir || Math.abs(siren.x - lane.fixed) > 4.6) continue;
            const ahead = car.u - siren.z * lane.dir;
            if (ahead > -4 && ahead < 80) {
              yielding = true;
              // Consistently yield toward the outer kerb/shoulder, never swerving into the median or oncoming lanes
              car.asideDir = -lane.dir;
            }
          }
        }
        const over = yielding ? this.roomAside(lane, car) : beside ? car.aside ?? 0 : 0;
        if (yielding) target = Math.min(target, cruise * 0.3);
        // Hooted at from behind, with nowhere to go: on with it, if the road ahead is free
        let hooted = false;
        if ((car.hooted ?? 0) > 0) {
          car.hooted! -= dt;
          hooted = true;
          if (room > 25 && car.dwell <= 0) target = Math.max(target, Math.min(cruise * 1.35, Math.sqrt(2 * 4.5 * room)));
        }
        car.aside = (car.aside ?? 0) + THREE.MathUtils.clamp(over - (car.aside ?? 0), -1.6 * dt, 2.4 * dt);

        // Somebody was hooted at by the player with a trafficator on: it falls back and leaves a place in front of it
        if (this.letting?.car === car && this.letting.after <= 0) target = Math.min(target, this.holdsBack(lane, car, playerAlong, playerLong));

        if (car.dwell > 0) {
          car.dwell -= dt;
          target = 0;
        }
        if (car.hit) target = this.recover(car, lane, ci, dt, leaderRear, car.u + car.length / 2 <= playerU + 0.5 ? playerU - playerLong : Infinity, target);

        // Brake lights: on while it slows for what is ahead, and while it stands in the queue or at the light
        car.braking = target < car.v - 0.25 || (car.v < 0.3 && target < 0.5);
        const accelRate = target > car.v && (car.v < 5 || hooted) ? 5.2 : 3.2;
        car.v += THREE.MathUtils.clamp(target - car.v, -11 * dt, accelRate * dt);
        if (car.v < 0.02 && target === 0) car.v = 0;

        const before = car.u;
        car.u = Math.min(car.u + car.v * dt, Math.max(car.u, limit));

        // Danfos, kekes and BRT buses pull up at bus stops to load passengers
        if (car.dwell <= 0 && this.batches[car.kind].spec.stopsForPassengers) {
          for (const stop of lane.busStops) {
            if (before < stop && car.u >= stop && this.rand() < 0.55) car.dwell = 2.5 + this.rand() * 4;
          }
        }

        leaderRear = car.u - car.length / 2;
        leaderSlow = car.v < 3;
      }

      // Those who would move over, now that everyone in the lane has had their step
      for (const m of moved) {
        if (m.lane !== lane) continue;
        if (m.why === 'horn') this.answerHorn(lane, m.car, playerPos);
        else if (m.why === 'signed') {
          // Over, if there is still room; or a little longer with the trafficator on, and then it gives up
          if (!this.moveOver(lane, m.car, m.car.signs!.way, true, playerPos, m.car.signs!.asked) && (m.car.signs!.left < -2.5 || m.car.hit || m.car.dwell > 0)) {
            m.car.signs = undefined;
            m.car.settle = Math.max(m.car.settle ?? 0, 1.5 + this.rand() * 2);
          }
        }
        else if (!this.moveOver(lane, m.car, -1, m.why === 'end', playerPos)) m.car.settle = Math.max(m.car.settle ?? 0, m.why === 'end' ? 0.3 : 0.8 + this.rand());
      }
      moved.length = 0;

      // The leader at the end of its lane: round the U-turn there (waiting at the line while the one before
      // it is still close in the turn), on as another lane's traffic, or back to the far end of its own
      const lead = lane.cars[0];
      if (lead && lead.u > lane.uMax && !lane.ends) {
        if (lane.uTurn || lane.bend) {
          const length = turnsFor(lane);
          const busy = this.turning.some((t) => t.lane === lane && t.t * length < (lead.length + t.car.length) / 2 + 2.5);
          // (out of sight they are stepped a few frames at a time, and nobody sees who goes first: only the queue has to move)
          const far = !!playerPos && !!lane.roves && !!lane.bend && Math.hypot(lane.bend.p[0] - playerPos.x, lane.bend.p[1] - playerPos.z) > this.drawDistance + 40;
          if (busy || (lane.bend && !far && !this.wayClear(lane, lead, delta, playerPos))) {
            lead.u = lane.uMax;
            lead.v = 0;
          } else {
            lead.waited = 0;
            lead.goes = lead.signs = undefined;
            lane.cars.shift();
            lead.v = Math.min(lead.v, paceOf(lane));
            const [x, z, yaw] = turnAt(lane, 0);
            this.turning.push({ car: lead, lane, t: 0, x, z, yaw, unseen: !this.seen(lead) });
          }
        } else {
          const into = lane.loopTo ?? lane;
          lane.cars.shift();
          const tail = into.cars[into.cars.length - 1];
          lead.u = tail ? Math.min(into.uMin, tail.u - tail.length / 2 - lead.length / 2 - 5 - this.rand() * 10) : into.uMin;
          lead.v = lead.cruise * 0.7;
          lead.committed = false;
          into.cars.push(lead);
        }
      }

      if (playerPos && Math.abs(lane.fixed - (lane.axis === 'z' ? playerPos.x : playerPos.z)) > this.drawDistance + 5) {
        for (let i = 0; i < lane.cars.length; i++) lane.cars[i].place ??= this.places++;
        continue;
      }
      const yaw = lane.axis === 'z' ? (lane.dir > 0 ? 0 : Math.PI) : lane.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      this.dummy.rotation.set(0, yaw, 0);
      for (const car of lane.cars) {
        const hit = car.hit;
        // Off the road at this hour: it keeps its place in the lane, and is not seen
        car.place ??= this.places++;
        // (never put on the road, or taken off it, before the player's eyes)
        const along = car.u * lane.dir;
        if (car.shown === undefined || !playerPos || Math.hypot(along - (lane.axis === 'z' ? playerPos.z : playerPos.x), lane.fixed - (lane.axis === 'z' ? playerPos.x : playerPos.z)) > this.drawDistance + 6) car.shown = !!lane.far?.(car.u) || isAbroad(car.place, this.abroad);
        if (!car.shown) continue;
        // Pulled over toward the kerb, away from the middle of the road
        const x = lane.axis === 'z' ? lane.fixed + (car.asideDir ?? -lane.dir) * (car.aside ?? 0) + (car.off ?? 0) + (hit?.side ?? 0) : along;
        const z = lane.axis === 'z' ? along : lane.fixed + (car.off ?? 0) + (hit?.side ?? 0);
        // Too far off for its body or its lamps to be drawn: no placing worked out for it
        if (playerPos && (x - playerPos.x) ** 2 + (z - playerPos.z) ** 2 > seenReach2) continue;
        this.dummy.position.set(x, 0, z);
        // (its nose a little toward the lane it is moving into)
        this.dummy.rotation.y = yaw + (hit?.turned ?? 0) - (car.off ? -Math.sign(car.off) * rightOf(lane) * Math.min(0.14, Math.abs(car.off) * 0.09) : 0);
        this.dummy.updateMatrix();
        this.draw(car.kind, this.dummy.matrix, car.paint, x, z, playerPos, frustum);
        if (car.braking) this.lightBrakes(car, x, z, this.dummy.rotation.y, playerPos);
        // Hit: its hazards going, both sides at once
        if (hit && this.blinkOn) for (const side of [-1, 1]) this.blinkTo(car, x, z, this.dummy.rotation.y, side, playerPos);
        if ((car.flash ?? 0) > 0 && this.blinkOn) for (const side of [-1, 1]) this.blinkTo(car, x, z, this.dummy.rotation.y, side, playerPos);
        // Moving over: signalling the way it goes
        if (car.off && this.blinkOn) this.blinkTo(car, x, z, this.dummy.rotation.y, -Math.sign(car.off), playerPos);
        // ... and for a moment before it goes
        else if (car.signs && this.blinkOn) this.blinkTo(car, x, z, this.dummy.rotation.y, car.signs.toward, playerPos);
        this.talk.follow(car, x, z, this.batches[car.kind].spec.kind);
        // Pulling in at a stop: signalling to the kerb side
        if (car.dwell > 0 && this.blinkOn) this.blinkTo(car, x, z, yaw, Math.sign(lane.fixed) || 1, playerPos);
      }
    }

    this.talk.update(delta);
    this.heldForWalkers = held;
    this.turnBack(delta, playerPos, frustum);
    for (const car of this.parked) if (!car.cleared) this.draw(car.kind, car.matrix, car.paint, car.x, car.z, playerPos, frustum, false);

    let drawn = 0;
    for (const batch of this.batches) {
      if (!batch.body) continue;
      const hasAny = batch.drawn > 0;
      drawn += batch.drawn;
      batch.body.visible = hasAny;
      batch.body.count = batch.drawn;
      if (hasAny) batch.body.instanceMatrix.needsUpdate = true;
      if (hasAny && batch.ridden) batch.body.instanceColor!.needsUpdate = true;
      if (batch.paint) {
        batch.paint.visible = hasAny;
        batch.paint.count = batch.drawn;
        if (hasAny) {
          batch.paint.instanceMatrix.needsUpdate = true;
          if (batch.paint.instanceColor) batch.paint.instanceColor.needsUpdate = true;
        }
      }
      if (batch.lights) {
        const lit = hasAny && this.nightLights > 0.05;
        batch.lights.visible = lit;
        batch.lights.count = batch.drawn;
        if (lit) batch.lights.instanceMatrix.needsUpdate = true;
      }
    }
    this.drawnNow = drawn;
    this.contact.count = this.contactDrawn;
    this.contact.visible = this.contactDrawn > 0;
    if (this.contactDrawn > 0) this.contact.instanceMatrix.needsUpdate = true;
    this.ambers.count = this.amberLit;
    this.ambers.visible = this.amberLit > 0;
    if (this.amberLit > 0) this.ambers.instanceMatrix.needsUpdate = true;
    for (const [lit, count] of [[this.headGlows, this.headsLit], [this.pools, this.poolsLit]] as const) {
      lit.count = count;
      lit.visible = count > 0;
      if (count > 0) lit.instanceMatrix.needsUpdate = true;
    }
    this.brakeLamps.count = this.brakeLit;
    this.brakeLamps.visible = this.brakeLit > 0;
    if (this.brakeLit > 0) this.brakeLamps.instanceMatrix.needsUpdate = true;
  }

  /**
   * A car that has been hit: pushed on along its lane (into the one ahead, which is then pushed too) and
   * across it, turning as it goes, until the road has stopped it. Then its driver sits there a moment, and
   * straightens up as they drive on. Returns how fast it may go.
   */
  private recover(car: Car, lane: Lane, index: number, dt: number, leaderRear: number, player: number, target: number): number {
    const h = car.hit!;
    const slow = (v: number, by: number) => Math.sign(v) * Math.max(0, Math.abs(v) - by * dt);
    if (h.along !== 0) {
      const to = car.u + h.along * dt;
      const half = car.length / 2;
      const behind = lane.cars[index + 1];
      // Never on into the player's car, which has already had its share of the blow
      const most = Math.min(leaderRear, player) - half - 0.1;
      const least = behind ? behind.u + behind.length / 2 + half + 0.1 : -Infinity;
      if (to > most || to < least) {
        // Shunted into the next one in the queue: it takes most of the blow on
        const next = to > most ? (player < leaderRear ? undefined : lane.cars[index - 1]) : behind;
        if (next && Math.abs(h.along) > 1) this.strike(next, h.along * 0.6 * Math.min(1.4, this.weightOfCar(car) / this.weightOfCar(next)), 0, 0);
        car.u = to > most ? Math.max(car.u, most) : Math.min(car.u, least);
        h.along *= 0.15;
      } else car.u = to;
      h.along = slow(h.along, SCRUB);
    }
    if (h.over !== 0) {
      const to = h.side + h.over * dt;
      h.side = THREE.MathUtils.clamp(to, -MOST_SIDE, MOST_SIDE);
      h.over = h.side === to ? slow(h.over, SCRUB) : 0;
    }
    if (h.spin !== 0) {
      h.turned = THREE.MathUtils.clamp(h.turned + h.spin * dt, -0.85, 0.85);
      h.spin = Math.abs(h.spin) < 0.05 ? 0 : h.spin * Math.exp(-3.4 * dt);
    }
    if (h.along !== 0 || h.over !== 0 || h.wait > 0) {
      if (h.along === 0 && h.over === 0) h.wait -= dt;
      return 0;
    }
    // Off again: straight and back on its line over the next ten metres or so
    const back = Math.exp(-0.32 * car.v * dt);
    h.side *= back;
    h.turned *= Math.exp(-0.5 * car.v * dt);
    if (Math.abs(h.side) < 0.04 && Math.abs(h.turned) < 0.02) car.hit = undefined;
    return Math.min(target, 4);
  }

  private weightOfCar(car: Car): number {
    return TONNES[this.batches[car.kind]?.spec.kind ?? 'sedan'];
  }

  /** The blow itself, in the lane's own terms: along it (the way it runs), across it (the world's +x or +z) and round */
  private strike(car: Car, along: number, over: number, spin: number): void {
    const h = (car.hit ??= { along: 0, over: 0, spin: 0, side: 0, turned: 0, wait: 0 });
    // What it was doing it carries on doing, as something being pushed
    h.along = THREE.MathUtils.clamp(h.along + car.v + along, -14, 22);
    h.over = THREE.MathUtils.clamp(h.over + over, -7, 7);
    h.spin = THREE.MathUtils.clamp(h.spin + spin, -3, 3);
    h.wait = SHAKEN;
    car.v = 0;
    car.dwell = 0;
    car.hooted = 0;
    car.signs = undefined;
  }

  /** How many cars are off their line or standing there after a crash (for tests) */
  public get shaken(): number {
    return this.lanes.reduce((n, l) => n + l.cars.filter((c) => c.hit).length, 0);
  }

  /** Hit by another vehicle: see CarBody.shoved */
  public shove(ref: unknown, blow: Shove): void {
    for (const lane of this.lanes) {
      if (!lane.cars.includes(ref as Car)) continue;
      const car = ref as Car;
      const z = lane.axis === 'z';
      const side = car.hit?.side ?? 0;
      const aside = z ? (car.asideDir ?? -lane.dir) * (car.aside ?? 0) + (car.off ?? 0) : (car.off ?? 0);
      const cx = z ? lane.fixed + aside + side : car.u * lane.dir;
      const cz = z ? car.u * lane.dir : lane.fixed + aside + side;
      // Hit off its middle, it is turned as well as pushed
      const turn = (blow.atZ - cz) * blow.x - (blow.atX - cx) * blow.z;
      this.strike(car, (z ? blow.z : blow.x) * lane.dir, z ? blow.x : blow.z, (turn * 2.2) / (car.length * car.length * 0.25 + 1));
      // Pulled over for a siren or a horn when it was hit: that is where it is pushed from
      if (aside) {
        car.hit!.side = THREE.MathUtils.clamp(side + aside, -MOST_SIDE, MOST_SIDE);
        car.aside = 0;
        car.off = 0;
      }
      return;
    }
  }

  private blinkOn = false;

  /**
   * An indicator lit at the front and back corners on one side of a car. `toward` is the side across its road:
   * +1 the +x side for a car running along z, the +z side for one running along x (as lanes are laid out).
   */
  private blinkTo(car: Car, x: number, z: number, yaw: number, toward: number, playerPos?: THREE.Vector3): void {
    if (this.amberLit + 2 > 120) return;
    if (playerPos && (x - playerPos.x) ** 2 + (z - playerPos.z) ** 2 > this.glowReach ** 2) return;
    const batch = this.batches[car.kind];
    if (!batch || batch.width < 1.3) return;
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    // The car's own +x side in the world is (cos yaw, -sin yaw); pick the corner on the wanted side
    const sideX = Math.cos(yaw);
    const sideZ = -Math.sin(yaw);
    const sign = Math.abs(sideX) > Math.abs(sideZ) ? Math.sign(sideX * toward) || 1 : Math.sign(sideZ * toward) || 1;
    const lamp = this.tailOf(batch);
    const across = (lamp.x + 0.08) * sign;
    for (const end of [1, -1]) {
      const d = this.lampDummy;
      const along = (car.length / 2 + 0.05) * end;
      d.position.set(x + fx * along + sideX * across, lamp.y - 0.04, z + fz * along + sideZ * across);
      d.rotation.set(0, end > 0 ? yaw + Math.PI : yaw, 0);
      d.scale.set(0.42, 0.32, 1);
      d.updateMatrix();
      this.ambers.setMatrixAt(this.amberLit++, d.matrix);
    }
  }

  /** Where the tail lights of a kind of vehicle are (its own model's, or about where they would be) */
  private tailOf(batch: Batch): { x: number; y: number; size: number } {
    return (batch.tail ??= (() => {
      const kind = batch.spec.kind;
      const own = lampsOf(batch.spec.body ?? (kind === 'delivery_van' ? 'van' : kind === 'brt' ? 'bus' : kind))?.tail;
      if (own) return { x: own.x, y: own.y, size: Math.max(own.w, own.h) * 1.6 };
      return { x: batch.width * 0.36, y: kind === 'brt' || kind === 'truck' || kind === 'tanker' ? 1.0 : 0.82, size: 0.5 };
    })());
  }

  /** How far off a lamp's glow is seen: after dark further than the car itself; by day a glow with no car under it hangs in the air */
  private get glowReach(): number {
    return this.nightLights > 0.5 ? BRAKE_REACH : Math.min(BRAKE_REACH, this.drawDistance);
  }

  /** Two glowing brake lights on the back of a braking car, if it is near enough to see them */
  private lightBrakes(car: Car, x: number, z: number, yaw: number, playerPos?: THREE.Vector3): void {
    if (this.brakeLit + 2 > BRAKE_LAMPS) return;
    if (playerPos && (x - playerPos.x) ** 2 + (z - playerPos.z) ** 2 > this.glowReach ** 2) return;
    const batch = this.batches[car.kind];
    if (!batch || batch.width < 1.3) return;
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    const back = car.length / 2 + 0.05;
    const { x: across, y: tall, size: own } = this.tailOf(batch);
    const size = own * (this.nightLights > 0.5 ? 1.25 : 1);
    for (const side of [-1, 1]) {
      const d = this.lampDummy;
      d.position.set(x - fx * back + fz * across * side, tall, z - fz * back - fx * across * side);
      d.rotation.set(0, yaw, 0);
      d.scale.set(size, size * 0.7, 1);
      d.updateMatrix();
      this.brakeLamps.setMatrixAt(this.brakeLit++, d.matrix);
    }
  }

  /** Is it on the road at this hour? (One that is not keeps its place, and nobody sees it) */
  private seen(car: Car): boolean {
    car.place ??= this.places++;
    return isAbroad(car.place, this.abroad);
  }

  /** Is it there to be seen now? (Who is on the road changes with the hour, and only out of the player's sight) */
  private onRoad(car: Car): boolean {
    return car.shown ?? this.seen(car);
  }

  /** Is a car of the other street standing on the junction beyond this stop line, in this car's way? */
  private stoodAcross(stop: Lane['stops'][number], car: Car): boolean {
    const half = this.batches[car.kind].width / 2 + 0.3;
    for (const { lane, u } of stop.over ?? []) for (const c of lane.cars) if (c.v < 2 && Math.abs(c.u - u) < c.length / 2 + half) return true;
    return false;
  }

  /**
   * May the car at the end of a lane turn now? Not across somebody else who is turning, and not in front of
   * those coming along the lanes it goes over. After a while at the line it goes in a smaller gap, and they wait for it.
   */
  private wayClear(lane: Lane, car: Car, dt: number, playerPos?: THREE.Vector3): boolean {
    if (!this.seen(car)) return true;
    const bend = lane.bend!;
    car.waited = (car.waited ?? 0) + dt;
    if (this.turning.some((t) => !t.unseen && bend.clashes.has(t.lane))) return false;
    // Nor onto the crossing with no room beyond it to drive off into
    const tail = bend.into.cars[bend.into.cars.length - 1];
    let ahead = 0;
    for (const t of this.turning) if (t.lane.bend?.into === bend.into) ahead += t.car.length + 2.5;
    if (tail && tail.u - tail.length / 2 - bend.into.uMin < ahead + car.length / 2 + 2.5) return false;
    const takes = bend.length / 4 + 1;
    const need = car.waited > 12 ? 1.5 : takes;
    // The player coming along a street it would turn into or go across, as anybody else
    if (playerPos && (this.playerComes(bend.into, bend.into.uMin - 1, bend.into.uMin + 6, takes, playerPos) || bend.crosses.some((c) => this.playerComes(c.lane, c.from, c.to, takes, playerPos)))) return false;
    for (const c of bend.crosses) {
      for (const other of c.lane.cars) {
        if (other.u - other.length / 2 > c.to + 0.6 || !this.seen(other)) continue;
        const short = c.from - (other.u + other.length / 2);
        // (one standing just short of its way lets it by)
        if (short < (other.v < 0.6 && car.waited > 4 ? 0.4 : 2.5) || short < other.v * need) {
          if (car.waited > patience(lane)) c.lane.lets = { for: lane, u: c.from };
          return false;
        }
      }
    }
    return true;
  }

  /** Is the player on the move along a lane, and there (between `from` and `to`) within so many seconds? */
  private playerComes(lane: Lane, from: number, to: number, seconds: number, player: THREE.Vector3): boolean {
    const long = lane.axis === 'z';
    if (Math.abs((long ? player.x : player.z) - lane.fixed) > 2.6) return false;
    const v = (long ? this.playerVZ : this.playerVX) * lane.dir;
    const u = (long ? player.z : player.x) * lane.dir;
    return v > 3 && u - this.playerHalfLength < to && from - u - this.playerHalfLength < Math.max(4, v * seconds);
  }

  /**
   * The first car at a red light after dark: it stands a moment, its driver looks, and goes on over if nothing at
   * all is coming (see `clearOver`). A few wait for green whatever happens, unless somebody behind them hoots.
   */
  private looksOver(lane: Lane, stop: Lane['stops'][number], car: Car, dt: number, leaderRear: number, leaderSlow: boolean, playerPos?: THREE.Vector3): void {
    // (one that is off the road at this hour holds nobody up)
    if (!this.onRoad(car)) {
      car.goes = stop.u;
      return;
    }
    if (!car.stood) {
      car.stood = 0.001;
      car.patient = this.rand() < PATIENT;
    }
    const was = car.stood;
    car.stood += dt;
    // (a second and a half or more to look, and then again every half second)
    if (car.stood < 1.6 || Math.floor(car.stood * 2) === Math.floor(was * 2) || (car.patient && !((car.hooted ?? 0) > 0)) || this.rand() < 0.35) return;
    if (leaderSlow && leaderRear < stop.u + ACROSS + car.length + 1.5) return;
    if (!this.clearOver(lane, stop, playerPos)) return;
    car.goes = stop.u;
    car.stood = 0;
  }

  /** Nobody on the junction beyond a stop line, nobody on foot in the road there, and nobody near enough to be on it before a car from the line is over */
  private clearOver(lane: Lane, stop: Lane['stops'][number], playerPos?: THREE.Vector3): boolean {
    for (const { lane: other, u } of stop.over ?? []) {
      for (const c of other.cars) {
        if (c.u - c.length / 2 > u + 2.5 || !this.onRoad(c)) continue;
        if (u - c.u - c.length / 2 < Math.max(40, Math.max(c.v, c.cruise) * OVER_IN)) return false;
      }
    }
    for (const other of stop.turns ?? []) for (const c of other.cars) if (this.onRoad(c) && other.uMax - c.u - c.length / 2 < Math.max(30, c.cruise * OVER_IN)) return false;
    const long = lane.axis === 'z';
    /** How far beyond the line somebody is, and how far to the side of its way */
    const ahead = (x: number, z: number) => (long ? z : x) * lane.dir - stop.u;
    const aside = (x: number, z: number) => Math.abs((long ? x : z) - lane.fixed);
    const on = (x: number, z: number, side: number) => ahead(x, z) > -1 && ahead(x, z) < ACROSS + 10 && aside(x, z) < side;
    for (const w of this.walkers) if (on(w.x, w.z, 7)) return false;
    for (const t of this.turning) if (!t.unseen && on(t.x, t.z, 12)) return false;
    if (this.guest && on(this.guest.x, this.guest.z, 12)) return false;
    for (const s of this.sirens) if (Math.hypot(s.x - lane.fixed, s.z - stop.u * lane.dir) < 160 || (!long && Math.hypot(s.x - stop.u * lane.dir, s.z - lane.fixed) < 160)) return false;
    if (playerPos) {
      const { x, z } = playerPos;
      if (on(x, z, this.playerHalfLength > 1.5 ? 32 : 5)) return false;
      // Coming across from further off: where are they when they are level with its way?
      const side = (long ? x : z) - lane.fixed;
      const over = long ? this.playerVX : this.playerVZ;
      const t = Math.abs(over) > 1 ? -side / over : -1;
      const then = ahead(x, z) + (long ? this.playerVZ : this.playerVX) * lane.dir * t;
      if (t > 0 && t < OVER_IN + 2 && then > -6 && then < ACROSS + 14) return false;
    }
    return true;
  }

  /**
   * The player's horn with a trafficator on (`side`: -1 left, 1 right of the way they face): the nearest driver
   * beside or behind them in the lane on that side is asked to let them in. After a moment most do; a few say no the
   * first time. Returns whether there was anybody to ask.
   */
  public askIn(x: number, z: number, dirX: number, dirZ: number, side: -1 | 1, speed: number): boolean {
    let next: Lane | undefined;
    let best = Infinity;
    for (const lane of this.lanes) {
      const [lx, lz] = lane.axis === 'x' ? [lane.dir, 0] : [0, lane.dir];
      if (lx * dirX + lz * dirZ < 0.7) continue;
      // To the right of whoever faces along +z is -x; along +x it is +z
      const over = (lane.axis === 'z' ? lane.fixed - x : lane.fixed - z) * rightOf(lane) * side;
      const u = (lane.axis === 'z' ? z : x) * lane.dir;
      if (over < 1.1 || over > 5.2 || over >= best || u < lane.uMin || u > lane.uMax) continue;
      next = lane;
      best = over;
    }
    if (!next) return false;
    const u = (next.axis === 'z' ? z : x) * next.dir;
    // (the leader first: the first whose middle is not past the player's)
    const i = next.cars.findIndex((c) => c.shown !== false && !c.hit && c.u <= u + 0.8);
    const car = next.cars[i];
    if (!car || u - car.u - this.playerHalfLength - car.length / 2 > Math.max(18, (car.v - speed) * 5 + 10)) return false;
    if (this.letting?.car === car) {
      this.letting.left = LETS_IN;
      return true;
    }
    if (!car.refused && this.rand() < STUBBORN) {
      car.refused = true;
      this.talk.say(car, 'refuses', this.rand());
      return true;
    }
    car.refused = false;
    car.signs = undefined;
    car.heard = 0;
    this.letting = { car, lane: next, side, after: 0.4 + this.rand() * 0.5, left: LETS_IN, words: this.rand() };
    // Whoever is half past already gets out of the way forward
    const past = next.cars[i - 1];
    if (past && past.u - past.length / 2 < u + this.playerHalfLength + 2 && !past.hit) past.hooted = 2.5;
    return true;
  }

  /** The one letting the player in: a flash and a word when they have understood, and done when the player is in, or has given it up */
  private letIn(dt: number, playerPos?: THREE.Vector3): void {
    const l = this.letting;
    if (!l) return;
    if (l.after > 0) {
      l.after -= dt;
      if (l.after <= 0) {
        l.car.flash = 1.4;
        this.talk.say(l.car, 'lets', l.words);
      }
      return;
    }
    l.left -= dt;
    const long = l.lane.axis === 'z';
    const u = playerPos ? (long ? playerPos.z : playerPos.x) * l.lane.dir : -Infinity;
    const off = playerPos ? Math.abs((long ? playerPos.x : playerPos.z) - l.lane.fixed) : Infinity;
    // (fallen back behind it, gone to another street, or in: from there on it is behind them like anybody else)
    if (l.left <= 0 || off > 6 || off < 0.7 || l.car.u > u + 4 || u - l.car.u > 70 || l.car.hit || !l.lane.cars.includes(l.car)) this.letting = null;
  }

  /** How fast the driver who lets the player in goes: a car's length and some behind them, falling back or coming up to it gently */
  private holdsBack(lane: Lane, car: Car, player: number, half: number): number {
    const theirs = Math.max(0, (lane.axis === 'z' ? this.playerVZ : this.playerVX) * lane.dir);
    const room = player - half - 6 - theirs * 0.25 - car.length / 2 - car.u;
    return Math.max(0, room > 0 ? theirs + Math.sqrt(2 * 3 * room) : theirs - Math.min(5, 1 - room * 0.7));
  }

  /**
   * The vehicles going round a U-turn: slowly, keeping their distance, stopping for anyone on the road in
   * front of them; at the end of it into the other lane as soon as there is room at its start.
   */
  private turnBack(delta: number, playerPos?: THREE.Vector3, frustum?: THREE.Frustum): void {
    for (let i = 0; i < this.turning.length; i++) {
      const tc = this.turning[i];
      const length = turnsFor(tc.lane);
      const [x, z, yaw] = turnAt(tc.lane, tc.t);
      let room = Infinity;
      for (const other of this.turning) {
        if (other !== tc && other.lane === tc.lane && other.t > tc.t) room = Math.min(room, (other.t - tc.t) * length - (other.car.length + tc.car.length) / 2);
      }
      // Nor into the back of the last one round, standing just past the end of it
      const next = (tc.lane.bend ?? tc.lane.uTurn!).into;
      const last = next.cars[next.cars.length - 1];
      if (last) room = Math.min(room, (1 - tc.t) * length + last.u - next.uMin - (last.length + tc.car.length) / 2);
      let blocked = room < 2;
      const fx = Math.sin(yaw);
      const fz = Math.cos(yaw);
      const people = playerPos ? [...this.walkers, playerPos] : this.walkers;
      for (const w of people) {
        const dx = w.x - x;
        const dz = w.z - z;
        const ahead = dx * fx + dz * fz;
        const mine = w === playerPos;
        if (ahead > 0 && ahead < tc.car.length / 2 + 3 + (mine ? this.playerHalfLength : 0) && Math.abs(dx * fz - dz * fx) < 1.6 + (mine ? this.playerHalfWidth : 0)) blocked = true;
      }
      tc.car.v += THREE.MathUtils.clamp((blocked ? 0 : paceOf(tc.lane)) - tc.car.v, -9 * delta, 3 * delta);
      if (tc.car.v < 0.02 && blocked) tc.car.v = 0;
      tc.t = Math.min(1, tc.t + (tc.car.v * delta) / length);
      if (tc.t >= 1) {
        const into = (tc.lane.bend ?? tc.lane.uTurn!).into;
        const tail = into.cars[into.cars.length - 1];
        if (!tail || tail.u - tail.length / 2 - tc.car.length / 2 - 2 >= into.uMin) {
          tc.car.u = into.uMin;
          tc.car.committed = false;
          into.cars.push(tc.car);
          this.turning.splice(i, 1);
          i -= 1;
          continue;
        }
        tc.car.v = 0;
      }
      const [px, pz, pyaw] = turnAt(tc.lane, tc.t);
      [tc.x, tc.z, tc.yaw, tc.unseen] = [px, pz, pyaw, !this.seen(tc.car)];
      if (tc.unseen) continue;
      this.dummy.position.set(px, 0, pz);
      this.dummy.rotation.set(0, pyaw, 0);
      this.dummy.updateMatrix();
      this.draw(tc.car.kind, this.dummy.matrix, tc.car.paint, px, pz, playerPos, frustum);
      // Round the U-turn: the indicator on the side it is turning to (toward the middle of the road)
      if (this.blinkOn && !tc.lane.bend?.on) this.blinkTo(tc.car, px, pz, pyaw, tc.lane.bend ? (tc.lane.bend.hand > 0 ? -1 : 1) : -(Math.sign(tc.lane.fixed) || 1), playerPos);
    }
  }

  /**
   * A horn at (x, z), facing (dirX, dirZ): the vehicles ahead of it in its lane, or half in it,
   * within `range`, hear it. Each driver takes a moment, says something back, and moves over into the next
   * lane if there is room there, or gets a move on, or stays where they are (see answerHorn). Returns how many heard it.
   */
  public hoot(x: number, z: number, dirX: number, dirZ: number, range = 30, halfWidth = 1): number {
    let heard = 0;
    let first: Car | null = null;
    let near = Infinity;
    for (const lane of this.lanes) {
      // Only traffic going the same way
      const laneX = lane.axis === 'x' ? lane.dir : 0;
      const laneZ = lane.axis === 'z' ? lane.dir : 0;
      if (laneX * dirX + laneZ * dirZ < 0.7) continue;
      for (const car of lane.cars) {
        if (car.shown === false) continue;
        const along = car.u * lane.dir;
        const aside = lane.axis === 'z' ? (car.asideDir ?? -lane.dir) * (car.aside ?? 0) + (car.off ?? 0) : (car.off ?? 0);
        const cx = lane.axis === 'z' ? lane.fixed + aside : along;
        const cz = lane.axis === 'z' ? along : lane.fixed + aside;
        const ahead = (cx - x) * dirX + (cz - z) * dirZ;
        const across = Math.abs((cx - x) * dirZ - (cz - z) * dirX);
        if (ahead <= 0 || ahead > range + car.length / 2) continue;
        if (across > halfWidth + this.batches[car.kind].width / 2 + 0.4) continue;
        heard += 1;
        // The nearest drivers answer first; one who has just answered does not again at every touch of it
        if (!car.heard && !car.deaf && !car.hit) {
          car.heard = 0.45 + ahead * 0.02 + this.rand() * 0.9;
          car.answers = false;
        }
        if (ahead < near) {
          near = ahead;
          first = car;
        }
      }
    }
    // They all do something about it; only the one right in front is heard to answer
    if (first?.heard) first.answers = true;
    return heard;
  }

  private bodyPool: CarBody[] = [];
  private bodiesUsed = 0;

  /** The cars of the lane there move up and hang back until `half` metres are free to either side of the place */
  public makeRoom(x: number, z: number, yaw: number, half: number): void {
    for (const lane of this.lanes) {
      const long = lane.axis === 'z';
      const dir = long ? Math.cos(yaw) : Math.sin(yaw);
      if (dir * lane.dir < 0.7 || Math.abs(lane.fixed - (long ? x : z)) > 1.6) continue;
      const u = (long ? z : x) * lane.dir;
      if (u < lane.uMin || u > lane.uMax) continue;
      // (the first car of a lane is the one furthest along it)
      let front = u - half;
      for (const car of lane.cars) {
        if (car.u > u || car.shown === false) continue;
        car.u = Math.min(car.u, front - car.length / 2);
        front = car.u - car.length / 2 - 1.8;
      }
      let rear = u + half;
      for (let i = lane.cars.length - 1; i >= 0; i--) {
        const car = lane.cars[i];
        if (car.u <= u || car.shown === false) continue;
        car.u = Math.max(car.u, rear + car.length / 2);
        rear = car.u + car.length / 2 + 1.8;
      }
    }
  }

  /** The vehicles within `range` of a point, moving or parked, as boxes on the ground (added to `out`) */
  public cars(x: number, z: number, range: number, out: CarBody[]): void {
    this.bodiesUsed = 0;
    const add = (kind: number, cx: number, cz: number, yaw: number, parked: boolean): CarBody | null => {
      if (Math.abs(cx - x) > range || Math.abs(cz - z) > range) return null;
      const batch = this.batches[kind];
      if (!batch) return null;
      const body = this.bodyPool[this.bodiesUsed] ?? (this.bodyPool[this.bodiesUsed] = { x: 0, z: 0, yaw: 0, halfWidth: 0, halfLength: 0 });
      this.bodiesUsed += 1;
      body.x = cx;
      body.z = cz;
      body.yaw = yaw;
      body.halfWidth = batch.width / 2;
      body.halfLength = batch.length / 2;
      body.parked = parked;
      body.yielding = false;
      body.speed = 0;
      body.weight = undefined;
      body.shoved = undefined;
      body.ref = undefined;
      out.push(body);
      return body;
    };
    for (const lane of this.lanes) {
      // A whole lane out of reach (pulled-over cars sit up to 2.3 m off its middle)
      if (Math.abs(lane.fixed - (lane.axis === 'z' ? x : z)) > range + 5) continue;
      const yaw = lane.axis === 'z' ? (lane.dir > 0 ? 0 : Math.PI) : lane.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      for (const car of lane.cars) {
        if (car.shown === false) continue;
        const along = car.u * lane.dir;
        // Where it is drawn, pulled over or not: its body is there too, never left behind in the lane
        const aside = lane.axis === 'z' ? (car.asideDir ?? -lane.dir) * (car.aside ?? 0) + (car.off ?? 0) : (car.off ?? 0);
        const side = car.hit?.side ?? 0;
        const body = add(car.kind, lane.axis === 'z' ? lane.fixed + aside + side : along, lane.axis === 'z' ? along : lane.fixed + aside + side, yaw + (car.hit?.turned ?? 0), false);
        if (body) {
          body.weight = this.weightOfCar(car);
          body.shoved = this;
          body.ref = car;
          body.yielding = (car.aside ?? 0) > 0.3;
          body.speed = car.v + (car.hit?.along ?? 0);
        }
      }
    }
    for (const t of this.turning) {
      if (t.unseen) continue;
      const body = add(t.car.kind, t.x, t.z, t.yaw, false);
      if (body) {
        body.weight = this.weightOfCar(t.car);
        body.speed = t.car.v;
      }
    }
    for (const car of this.parked) if (!car.cleared) add(car.kind, car.x, car.z, car.yaw, true);
  }

  /**
   * Nobody parks across a way in: a parked car with a gate, a driveway or a door in front of it
   * (within `reach` metres of either end of it, and near enough the kerb) is not parked there.
   * Returns how many were moved off.
   */
  public clearParkingAt(points: ReadonlyArray<{ x: number; z: number }>, reach = 4): number {
    let cleared = 0;
    for (const car of this.parked) {
      const half = this.batches[car.kind].length / 2;
      const c = Math.cos(car.yaw);
      const s = Math.sin(car.yaw);
      car.cleared = points.some((p) => {
        const dx = p.x - car.x;
        const dz = p.z - car.z;
        return Math.abs(dx * s + dz * c) < half + reach && Math.abs(dx * c - dz * s) < 7;
      });
      if (car.cleared) cleared += 1;
    }
    return cleared;
  }
}
