import { personShadow } from '../../graphics/PersonShadow';
import * as THREE from 'three';
import { BUS_STOPS, stopAt } from '../../transit/Fares';
import { HumanMeshBuilder, type HumanConfig } from '../../graphics/HumanMeshBuilder';
import { SkinnedCrowd } from '../../graphics/people/SkinnedCrowd';
import { BakedPeople, type BakedMode } from '../../graphics/people/BakedPeople';
import { bakeToGeometry, seededRandom, simplifyByClustering } from '../../graphics/MeshBaker';
import type { StreetSpot, WalkRun } from '../density/CityFabric';
import { CROSS_STREET_Z, EXPRESS_BRIDGES, MAIN_JUNCTION_GAPS, MAIN_ROAD, frontAt, groundAt, isInJunctionGap } from '../density/StreetLayout';
import { EXPRESS, ROADSIDE, SIDE_ROADS, SIDE_WALK } from '../expressway/layout';
import { LEKKI_WALKS } from '../lekki/LekkiLayout';
import { WEST_WALKS } from '../west/WestLayout';
import { MARKET_KEEPERS } from '../lekki/Markets';
import { STATIONS } from '../expressway/RedLine';
import { isAbroad } from '../StreetLife';
import { Bodies, depthIntoCar, type CarBody, type PersonBody } from '../Bodies';
import { calendar, isOpen, STALL_HOURS, type OpeningHours } from '../../destinations/Hours';
import type { StallSpot } from '../street/StreetStalls';
import { CrowdWardrobe, type CrowdPerson, type WardrobeEntry } from './CrowdWardrobe';
import { OCCUPATIONS, occupationFor } from './NpcWardrobe';
import { fashionAt, fashionOfWorkplace } from './FashionDistricts';
import { WalkNetwork, PROFILES, hash01, hoursOfKind, kindOf, planDay, roleOf, workplaceOf, type CityProfile, type Place, type PlaceInput, type PlaceKind, type PlacePicker, type Role, type Step } from './Routines';

type Mode = 'walk' | 'idle' | 'talk';

/** One baked Character 2.0 appearance: a body mesh plus four separately swinging limbs */
interface Variant {
  bodyGeo: THREE.BufferGeometry;
  limbGeos: THREE.BufferGeometry[];
  pivots: THREE.Vector3[];
  /** Height of the shoe soles in rig space, so feet land exactly on the ground */
  footY: number;
  count: number;
  /** Instances written this frame (only pedestrians in view are drawn) */
  drawn: number;
  body?: THREE.InstancedMesh;
  limbs: THREE.InstancedMesh[];
  /** The same person simplified, for beyond NEAR_DISTANCE */
  farBodyGeo: THREE.BufferGeometry;
  farLimbGeos: THREE.BufferGeometry[];
  drawnFar: number;
  farBody?: THREE.InstancedMesh;
  farLimbs: THREE.InstancedMesh[];
  /** The look it was made from: the near character models dress as it */
  look: HumanConfig;
}

interface Agent {
  variant: number;
  mode: Mode;
  x: number;
  z: number;
  yaw: number;
  scale: number;
  phase: number;
  // Walkers pace back and forth along one axis
  axis: 'x' | 'z';
  dir: number;
  speed: number;
  min: number;
  max: number;
  /** Walks Broad Street's sidewalk, which drops to road level at junctions */
  onMainWalk: boolean;
  /** The bus stop this person is queueing at, if any (index into BUS_STOPS) */
  stop?: number;
  /** Walking to a bus door: where it is, and what happens when they step in */
  boarding?: { x: number; z: number; done: () => boolean };
  /** Seconds until someone who has ridden off comes back to the queue (0 or absent: here) */
  away?: number;
  /** How far they have stepped aside from where they would be, to let someone pass */
  ox?: number;
  oz?: number;
  /** A step aside they must keep for a while (out of a hooting car's way): where to, and for how long */
  fx?: number;
  fz?: number;
  ft?: number;
  /** A shop or buka on their side of Broad Street. They walk in, stay a while, and come back out. */
  errand?: { doorX: number; doorZ: number; homeX: number; phase: 'pace' | 'approach' | 'in' | 'out'; left: number; cool: number };
  /** Which pavement run they walk (side streets and the grid's roads), for the way over to the next one */
  run?: number;
  /** Their place in the crowd (who is at home at this hour goes by it) */
  id: number;
  /** Where they were first placed (their own streets, for what they wear: the same every session) */
  sx?: number;
  sz?: number;
  /** Crossing a road: to the kerb, waiting there, over, and back into the stream of walkers */
  xing?: Xing;
  /** Seconds before they will cross again */
  crossCool?: number;
  /** This walker crosses at the junction instead of staying on one pavement */
  willCross?: boolean;
  /** Who they are and what their day is (stage 3); without one, the hour's share decides if they are out */
  life?: Life;
  /** The stall this one trades at, or haggles at (index into the street's stalls) */
  stall?: number;
  stallOf?: number;
  /** Last step was blocked by a solid — keep querying solids next frame (budget priority) */
  solidBlock?: boolean;
  /** Consecutive fully-blocked solid steps; escape hatch clears this so walkers never stay stuck */
  solidStuck?: number;
  /** One of those met along the long road: put down again further on once the player has passed (see `Roadwalk`) */
  roam?: Roaming;
  /** Knocked down by a car (see `knockDown`) */
  down?: Down;
  /** Come to look at someone knocked down: where they stand, and who it is */
  watch?: Watch;
  /** Taken away in an ambulance: seconds until they are back on their way */
  gone?: number;
  /** Stopped by the player and talking with them (see `stopFor`) */
  chat?: Chat;
  /** The animal they are out with (null: none; absent: not looked at yet) */
  pet?: Pet | null;
}

/** Out with a dog or a cat on a lead, or with a cat in their arms */
export type Pet = 'dog' | 'cat' | 'arms';

/** Standing with the player: who they face, whether they are speaking, and what they go back to */
interface Chat {
  x: number;
  z: number;
  /** Seconds they go on speaking */
  say: number;
  mode: Mode;
  yaw: number;
  /** Let go: turning back to what they were doing, seconds left */
  back: number;
}

/** Someone in view who is out with an animal, as drawn this frame */
export interface PetOwner {
  id: number;
  pet: Pet;
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  female: boolean;
  /** What they are drawn doing (null: knocked down, or seeing to someone: the lead is dropped) */
  mode: BakedMode | null;
  cycle: number;
}

/** Someone near the player who could be spoken to */
export interface Passer {
  id: number;
  x: number;
  z: number;
  /** How far, and whether the player is standing in the way they are walking */
  d: number;
  walking: boolean;
  inWay: boolean;
}

/** Where one of the long road's people is just now */
interface Roaming {
  /** Nobody stands here (over the water, or a quiet stretch) */
  none: boolean;
  /** The market stall they keep (one of `Roadwalk.further.stalls`) */
  stall?: number;
  /** How high the ground under them is, and the seconds until it is looked at again */
  top: number;
  look: number;
  /** The line along the pavement they keep to when nothing is in the way */
  lane: number;
  /** Those standing together share a number */
  party: number;
  /** One of the crowd at a market or a stop, not on the pavement */
  at: boolean;
  /** Which side street they are on (-1: along the road itself) */
  street: number;
  /** Stops and talks; the others walk */
  stands: boolean;
}

/**
 * Someone a car has knocked down: thrown from where they were hit to where they land, falling as
 * they go, then lying there. A light knock and they get up after a while, have words with the
 * driver, and go back on their way; a bad one and they lie there till the ambulance takes them.
 */
interface Down {
  t: number;
  sx: number;
  sz: number;
  tx: number;
  tz: number;
  /** The ground they land on, and how high the blow lifts them on the way */
  y: number;
  lift: number;
  /** Facing the car that hit them: they go over backwards, away from it */
  yaw: number;
  bad: boolean;
  /** Seconds on the ground before they try to get up (a light knock) */
  up: number;
  /** Seconds into getting up (-1: not yet) */
  rise: number;
  /** On their feet again: seconds of telling the driver what they think, before they go */
  vex: number;
  /** Where they were and what they were doing, to go back to */
  bx: number;
  bz: number;
  mode: Mode;
  /** On the paramedics' stretcher: where it has them (it moves them, not the fall) */
  carry?: { x: number; z: number; y: number; yaw: number };
}

/** Someone who has come over to look: walking up, standing round, going back the way they came */
interface Watch {
  /** The one knocked down (their id), and where they lie */
  of: number;
  lx: number;
  lz: number;
  /** Their own spot round them, and where they came from */
  x: number;
  z: number;
  bx: number;
  bz: number;
  phase: 'go' | 'stay' | 'back';
  /** Down on one knee beside them, seeing to them */
  kneel: boolean;
  mode: Mode;
  /** Seconds they will stay at most (then they go on their way, whatever happens) */
  left: number;
}

/** How long being thrown takes, the fall clip, and getting up (the fall backwards), seconds */
const THROWN = 0.42;
const FALL = 2.4;
const RISE = 1.9;
/** Lying after the fall, the head is this way from where they stood (in their own frame: they go over backwards) */
const LIE_X = 0;
const LIE_Z = -1;
/** Along that line from where they stood: their feet, the middle of the body, the top of the head (metres, measured on the model) */
const LIE_FEET = -0.28;
const LIE_MID = 0.42;
const LIE_HEAD = 1.15;

/**
 * A resident's day as it goes. Commuters walk the pavement network from home to their place and
 * back; street walkers (hawkers, idlers, night owls, elders) walk their own pavement in their hours.
 */
interface Life {
  role: Role;
  /** Their workplace or pitch (index into the places), -1 for street walkers */
  work: number;
  /** Where they come in from and go home to (a node at the edge of the map) */
  home: number;
  plan: Step[];
  /** The day the plan is for, and the step being carried out (-1: before the first, at home) */
  day: number;
  step: number;
  /** When the current step began and the next begins (hours on the plan's clock) */
  nextAt: number;
  state: 'home' | 'going' | 'in' | 'pitch' | 'stroll' | 'buy' | 'hang' | 'eat';
  /** Walking: the node they last reached, the node they are making for, and what they do there */
  node: number;
  goal: number;
  then: 'in' | 'pitch' | 'home' | 'buy' | 'stroll' | 'hang';
  place: number;
  /** The point they are walking to now, and the node it is (-1: the door or the pitch itself) */
  wx: number;
  wz: number;
  wnode: number;
  /** Their side of the pavement, as a share of its half-width */
  lane: number;
  /** A street walker's own pavement, to come back out onto (and the network point nearest it) */
  own?: { x: number; z: number; axis: 'x' | 'z'; min: number; max: number; main: boolean; run?: number };
  ownNode: number;
  /** At a stall: seconds of being served still to come (counted only once at the front of the queue) */
  serve?: number;
  /** Eating beside a food stall: seconds left before they move on */
  eat?: number;
  /** Where they stand to eat it */
  spot?: { x: number; z: number };
}

/** Commuters, who have somewhere to be; everyone else walks the streets in their hours */
const COMMUTER: ReadonlySet<Role> = new Set<Role>(['office', 'trader', 'artisan', 'student']);

/**
 * A way over a road, and what governs it. With lights (`group`: the traffic that runs across the
 * walker's path) people go only while that traffic is held at red and there is time to get over.
 * Without lights they look both ways and go when nothing is coming.
 *   junction: where two roads with lights meet; walked at an ordinary pace
 *   major:    a zebra over a wide avenue; people step out briskly and together
 *   street:   a small road with no lights
 */
export interface Crossing {
  kind: 'junction' | 'major' | 'street';
  group?: 'main' | 'cross';
}

interface Xing {
  c: Crossing;
  phase: 'kerb' | 'wait' | 'go' | 'settle';
  /** Where they stand to wait, where they are going, and where they end up back among the walkers */
  kx: number;
  kz: number;
  tx: number;
  tz: number;
  sx: number;
  sz: number;
  /** Where they go back to if they give it up */
  bx: number;
  bz: number;
  pace: number;
  waited: number;
  patience: number;
  /** Over the road: the run they walk from then on */
  then?: { run: number; min: number; max: number };
  /** Gave up: back the way they came */
  back?: boolean;
  /** Seconds to the next look at the traffic, and what they saw last time (looking is not free) */
  look?: number;
  blocked?: boolean;
}

/** How long a walker allows over and above the walk itself before the traffic may move again, seconds */
const CROSS_MARGIN = 1;
/** How near a moving vehicle may be to a crossing with no lights for someone to step out, metres */
const LOOK_BOTH_WAYS = 14;
/** On the lights too: nobody steps out in front of a vehicle that would be on the crossing within this many seconds */
const STILL_COMING = 2.5;
/** How often someone at a kerb or out on the road looks again at the traffic, seconds */
const LOOK_EVERY = 0.12;

/** Is the point inside the vehicle's box, grown by `margin` all round and by `lead` metres in front? */
function inCar(px: number, pz: number, car: { x: number; z: number; yaw: number; halfWidth: number; halfLength: number }, margin: number, lead: number): boolean {
  const dx = px - car.x;
  const dz = pz - car.z;
  const s = Math.sin(car.yaw);
  const c = Math.cos(car.yaw);
  const along = dx * s + dz * c;
  return Math.abs(dx * c - dz * s) < car.halfWidth + margin && along > -car.halfLength - margin && along < car.halfLength + margin + lead;
}

// Where people wait for a danfo (src/transit/Fares.ts, shared with the game server)
export { BUS_STOPS };
/** How long a rider is gone before someone takes their place at the back of the queue, seconds */
const RIDER_AWAY = 120;
const BOARDING_SPEED = 1.7;

const SKIN_TONES = [
  // (as a Lagos street is: most of it deep and middle browns, a fair face here and there)
  '#1c1008', '#2a180e', '#3b2416', '#3f2718', '#4a2c1d',
  '#52301f', '#5c3722', '#6b4226', '#7a4a2b', '#8d5a3b',
];
const TROUSERS = [0x1e293b, 0x1f2937, 0x334155, 0x57534e, 0x1e3a8a, 0x292524, 0x0f172a, 0x44403c];

/** Pedestrians further than this from the player are simulated but not drawn */
const DRAW_DISTANCE = 90;
/** Nearer than this a pedestrian is drawn in full; further away, simplified (no one can see the fingers at 20 m) */
const NEAR_DISTANCE = 22;
/**
 * How often someone nobody can see is moved on. In view, every frame. In range but out of view
 * (behind the camera, round a corner of the screen), every second frame. Out of range or at home,
 * every fourth. Each is moved by all the time that has passed since their last turn, so nobody
 * falls behind: they are where they would have been, at a fraction of the work.
 */
const HIDDEN_EVERY = 2;
const FAR_EVERY = 4;
/** Size of the cubes the far model's vertices are gathered into, metres */
const FAR_CELL = 0.045;

/**
 * Where a city's crowd walks: its avenue (along z, either side of x = 0), how many walk it and
 * stand gisting by the shops, whether it has Lagos's bus-stop queues, where its pavement opens
 * for a road across, and where a knot of people must not stand. Lagos's (Broad Street) is the default.
 */
export interface CrowdPlan {
  avenue: { halfRoad: number; walk: number; from: number; to: number; top: number };
  walkers: number;
  groups: number;
  busStops: boolean;
  gap: (z: number) => boolean;
  /** Where a road cuts across the avenue's pavements: walked over, not through, by those on the pavement */
  gaps?: ReadonlyArray<{ from: number; to: number } & Crossing>;
  /** The ways over the avenue itself, each a line across it at `z` */
  zebras?: ReadonlyArray<{ z: number } & Crossing>;
  /** Between one pavement run and the next along the same road: the road in between, if it is one */
  link?: (axis: 'x' | 'z', fixed: number, from: number, to: number) => Crossing | null;
  keepClear: (x: number, z: number) => boolean;
  seed?: number;
  /** A road too long to people from end to end: a crowd of its own that is always about the player */
  roadwalk?: Roadwalk;
}

/** Places along the long road where people stand about, and how many of those there they draw */
const CROWDS: Record<string, number> = { 'balogun-market': 0.6, 'computer-village': 0.6, 'oshodi-interchange': 0.85, 'ladipo-auto': 0.35, 'amala-shitta': 0.35, 'viewing-centre': 0.35, 'polling-unit': 0.35, 'lagoon-beach': 0.6, 'afrika-shrine': 0.35, 'ikeja-city-mall': 0.25, 'central-mosque': 0.2, 'faith-arena': 0.2 };
/** Markets that are lanes between rows of shops: how far each lane is from the middle, so nobody stands about behind the shops */
const LANES: Record<string, readonly number[] | undefined> = { 'ladipo-auto': [-30, 0, 30] };
const BUSY = [...ROADSIDE.filter((p) => !p.at && (CROWDS[p.id] ?? 0) >= 0.35).map((p) => ({ z: p.z, reach: p.length / 2 + 25 })), ...STATIONS.map(({ z }) => ({ z, reach: 90 }))];

const LAGOS_CROWD: CrowdPlan = {
  avenue: { halfRoad: MAIN_ROAD.halfRoad, walk: MAIN_ROAD.walk, from: MAIN_ROAD.zMin, to: MAIN_ROAD.zMax, top: MAIN_ROAD.sidewalkTop },
  walkers: 220,
  groups: 18,
  busStops: true,
  gap: isInJunctionGap,
  // Martins Street runs through the gap: its traffic is what a walker on Broad Street's pavement waits for
  gaps: MAIN_JUNCTION_GAPS.map(([from, to]) => ({ from, to, kind: 'junction' as const, group: 'cross' as const })),
  // Over Broad Street itself, on either side of the junction, between its stop lines and the box
  zebras: [-6.6, 6.6].map((off) => ({ z: CROSS_STREET_Z + off, kind: 'junction' as const, group: 'main' as const })),
  // The footbridge stairs and the doorways on Broad Street
  keepClear: (cx, cz) => isInJunctionGap(cz) || (cx > 8.0 && cz > 98 && cz < 108) || (cx > 8.0 && cz > -28 && cz < -18) || (cx < -8.0 && cz > -62 && cz < -50) || (cx < -8.0 && cz > -8 && cz < 2),
  roadwalk: {
    people: 78,
    streets: SIDE_ROADS.map((r) => ({ side: r.side, z: r.z, from: EXPRESS.half + EXPRESS.walk + 3, to: EXPRESS.half + EXPRESS.walk + r.length - 4, near: r.half + 0.5, far: r.half + SIDE_WALK - 1.15 })),
    kerb: EXPRESS.half,
    back: EXPRESS.half + EXPRESS.walk,
    open: (z) => z < -172 && z > EXPRESS.from + 4 && (z < EXPRESS.lagoonFrom - 8 || z > EXPRESS.lagoonTo + 8),
    // Thickest by a market, a station or a footbridge; thin where there is nothing to stop for
    busy: (z) => (BUSY.some((b) => Math.abs(b.z - z) < b.reach) ? 1 : EXPRESS_BRIDGES.some((b) => Math.abs(b - z) < 40) ? 0.85 : 0.55),
    crowds: ROADSIDE.filter((p) => !p.at && CROWDS[p.id]).map((p) => {
      const front = EXPRESS.half + EXPRESS.walk;
      const [a, b] = [p.side * (front + 0.8), p.side * (front + p.depth * 0.55)];
      return { minX: Math.min(a, b), maxX: Math.max(a, b), z: p.z, long: p.length * 0.9, people: CROWDS[p.id], lanes: LANES[p.id] };
    }),
    // (the road to Epe; Eko Bridge, and the avenue west of the harbour)
    further: { at: (x, z) => x > 1150 || x < -252 || (x < -175 && z > -700), runs: [...LEKKI_WALKS, ...WEST_WALKS], stalls: MARKET_KEEPERS },
  },
};

/** Lagos's long road: who is met along it, and where they walk and stand */
export interface Roadwalk {
  people: number;
  /** The pavement either side of the road: where its kerb is, where it ends */
  kerb: number;
  back: number;
  /** Where along the road there is a pavement */
  open: (z: number) => boolean;
  /** How busy the pavement is there, 0 to 1 */
  busy: (z: number) => number;
  /** Markets, stops and yards where people stand about: the ground they stand on, and how many */
  crowds: ReadonlyArray<{ minX: number; maxX: number; z: number; long: number; people: number; lanes?: readonly number[] }>;
  /** Streets that leave the road: which side, where, how far they run, and their pavement either side of the middle */
  streets: ReadonlyArray<{ side: number; z: number; from: number; to: number; near: number; far: number }>;
  /** Another long road's pavements (the one to Epe): past `from` along x the same people are met on those */
  further?: { /** Is this spot out there? */ at: (x: number, z: number) => boolean; runs: ReadonlyArray<WalkRun & { every: number }>; /** Where whoever keeps a market stall there stands, and which way they look */ stalls: ReadonlyArray<{ x: number; z: number; yaw: number }> };
}

/** The shapes of the crowd's looks, baked once (by Lagos's crowd, the first) and shared by every city's */
type Shape = Pick<Variant, 'bodyGeo' | 'limbGeos' | 'farBodyGeo' | 'farLimbGeos' | 'pivots' | 'footY' | 'look'>;

/**
 * CityPopulation
 * The Lagos street crowd. Every pedestrian uses the Character 2.0 human rig, but each
 * distinct look is baked once and drawn with InstancedMesh (body + 4 animated limbs),
 * so hundreds of walking, chatting and trading people cost ~130 draw calls in total.
 */
export class CityPopulation {
  public group: THREE.Group;
  /** The nearest few people, drawn as full character models instead of the light figures */
  public readonly models: SkinnedCrowd;
  /** Everyone else in view, as the same character models in less detail (the old figures are never drawn) */
  public readonly baked: BakedPeople;
  public count = 0;
  /** The share of them who are out at this hour: the rest are at home, and not drawn */
  public abroad = 1;
  /** How far away pedestrians are drawn at all, and drawn in full (the graphics setting changes these) */
  public drawDistance = DRAW_DISTANCE;
  public nearDistance = NEAR_DISTANCE;
  /** How many baked look variants the crowd can pick from (fashion variety). */
  public get lookCount(): number {
    return this.variants.length;
  }
  /**
   * The lights, as the traffic keeps them: how many seconds the traffic of a group will still be
   * held at red (0 if it is moving, about to, or only just stopped). Set by whoever owns both.
   */
  public walkTime: ((group: 'main' | 'cross') => number) | null = null;
  /** Everyone out on a carriageway this frame: what the traffic stops for */
  public readonly onRoad: Array<{ x: number; z: number }> = [];
  /** Whether anyone here is out with an animal (Lagos), and those in view who are, for whoever draws the animals */
  public withPets = false;
  public readonly owners: PetOwner[] = [];
  private readonly ownerPool: PetOwner[] = [];
  private readonly crossers = new Set<Agent>();
  private runs: WalkRun[] = [];
  /** For each run, the run beyond the road at its far end and at its near end, with the crossing between */
  private links: Array<{ up?: { run: number; c: Crossing }; down?: { run: number; c: Crossing } }> = [];
  /** How many have gone over a road since the city was made, and how many gave up waiting */
  public crossed = 0;
  public gaveUp = 0;
  /** How many were moved on in the last frame, and how many of them were drawn (the rest wait their turn) */
  public movedNow = 0;
  public seenNow = 0;
  private tick = 0;
  private readonly owedHidden = new Float64Array(HIDDEN_EVERY);
  private readonly owedFar = new Float64Array(FAR_EVERY);
  /** Who the walkers step round this frame: the player, or the vehicle the player is driving */
  public avoid: Array<{ x: number; z: number; r: number }> = [];
  /**
   * Street solids (buildings, stalls, benches, poles): set by the game.
   * Walkers query the Solids spatial grid with a per-frame budget and slide/steer around
   * without allocating, without jitter, and without stepping onto the carriageway.
   */
  public solids: (() => {
    step(fromX: number, fromZ: number, toX: number, toZ: number, radius: number, out?: { x: number; z: number; stopped: boolean }, propsOnly?: boolean): { x: number; z: number; stopped: boolean };
    at(x: number, z: number, radius?: number): boolean;
    propAt?(x: number, z: number, radius?: number): boolean;
  } | null) | null = null;
  /** How many solid queries remain this frame (reset in update) */
  private solidChecksLeft = 0;
  private static readonly SOLID_CHECKS_PER_FRAME = 72;
  /** Scratch for Solids.step — never allocate per walker */
  private readonly solidStep = { x: 0, z: 0, stopped: false };
  /** Player xz this frame — solids only for walkers near the camera (far crowd stays on the network) */
  private solidFocusX = 0;
  private solidFocusZ = 0;
  private solidFocus2 = 90 * 90;
  private bodyPool: PersonBody[] = [];

  private rand = seededRandom(90210);
  private variants: Variant[] = [];
  private plan: CrowdPlan;
  /** The crowd drawn as character models (near: full models; further: BakedPeople). Off draws the old figures (tests only). */
  public static PEOPLE_AS_MODELS = true;
  /** The weather now (the world sets it each frame): what people put on follows it (src/world/population/NpcWardrobe.ts) */
  public static weather = 'sunny';
  /** What each person wears, and when (made as they are first seen) */
  public readonly wardrobe = new CrowdWardrobe('lagos');
  private static shapes: Shape[] | null = null;
  /** Whether the shared shapes were moulded (only the old figures need them) or are the looks alone */
  private static shapesMoulded = false;
  /** An empty shape: the looks of a crowd drawn as character models are never moulded into figures */
  private static readonly NO_SHAPE = new THREE.BufferGeometry();
  private static material: THREE.MeshStandardMaterial | null = null;
  private agents: Agent[] = [];
  private shadows?: THREE.InstancedMesh;

  // ---- Stage 3: the day ----
  /** The pavements and the places along them, once the city's doors are known (`giveLives`) */
  public network: WalkNetwork | null = null;
  public places: Place[] = [];
  private profile: CityProfile | null = null;
  /** The game's clock as the crowd last saw it (set each frame with `setClock`) */
  private hour = -1;
  private day = 0;
  /** How much faster than real time the clock runs (1 on Lagos time; far more on the fast clock) */
  private clockRate = 1;
  /** Stalls up now (their trader is at them), by stall number */
  private stallUp: boolean[] = [];
  /** Who is at each stall's counter, in the order they came: the first is served, the rest wait */
  private queues: Agent[][] = [];
  /** How many have been served at a stall since the city was made, and the longest queue seen (for tests) */
  public served = 0;
  public longestQueue = 0;
  /** How many lunches and errands have been begun since the city was made (for tests) */
  public visits = 0;
  private stallSpots: Array<StreetSpot & { sells?: StallSpot['sells'] }> = [];
  /** Told when a stall is opened up or packed away (the street draws it) */
  public onStall: ((stall: number, open: boolean) => void) | null = null;
  /** In the draw range this turn (people far off cross roads without waiting, and walk at the clock's pace) */
  private nowInRange = true;
  private nowSeen = true;
  /** How many have set out, arrived and gone in since the city was made (for tests) */
  public setOut = 0;
  public arrived = 0;

  // Scratch objects reused every frame
  private base = new THREE.Matrix4();
  private limb = new THREE.Matrix4();
  private out = new THREE.Matrix4();
  private pos = new THREE.Vector3();
  private quat = new THREE.Quaternion();
  private scl = new THREE.Vector3();
  private euler = new THREE.Euler();
  private sphere = new THREE.Sphere(new THREE.Vector3(), 1.9);
  private limbX = [0, 0, 0, 0];
  private limbZ = [0, 0, 0, 0];
  private static readonly UP = new THREE.Vector3(0, 1, 0);

  constructor(walkRuns: WalkRun[] = [], stallSpots: StreetSpot[] = [], plan: CrowdPlan = LAGOS_CROWD) {
    this.group = new THREE.Group();
    this.models = new SkinnedCrowd(this.group);
    this.baked = new BakedPeople(this.group);
    this.plan = plan;
    if (plan.seed) this.rand = seededRandom(plan.seed);

    // The crowd drawn as character models only needs each look; moulding every look into a figure
    // (about 70 people built and baked) is for the old figures alone, and took seconds at startup
    const mould = !CityPopulation.PEOPLE_AS_MODELS;
    if (CityPopulation.shapes && (CityPopulation.shapesMoulded || !mould)) {
      this.variants = CityPopulation.shapes.map((shape) => ({ ...shape, count: 0, drawn: 0, limbs: [], drawnFar: 0, farLimbs: [] }));
    } else {
      this.bakeVariants(mould);
      CityPopulation.shapes = this.variants.map(({ bodyGeo, limbGeos, farBodyGeo, farLimbGeos, pivots, footY, look }) => ({ bodyGeo, limbGeos, farBodyGeo, farLimbGeos, pivots, footY, look }));
      CityPopulation.shapesMoulded = mould;
    }
    this.spawnMainStreetWalkers();
    this.spawnSideStreetWalkers(walkRuns);
    if (plan.busStops) this.spawnBusStopQueues();
    this.spawnChatGroups();
    this.spawnStallTraders(stallSpots);
    // Some of the avenue's walkers go over it at its zebra (Lagos's are picked with their errands)
    if (!plan.busStops && plan.zebras?.length) {
      let n = 0;
      for (const a of this.agents) if (a.mode === 'walk' && a.onMainWalk && n++ % 8 === 0) a.willCross = true;
    }

    this.spawnRoadwalk();
    this.createInstancedMeshes();
    this.count = this.agents.length;
    this.update(0);
  }

  // =========================================================================
  // APPEARANCE VARIANTS
  // =========================================================================
  private pick<T>(list: T[]): T {
    return list[Math.floor(this.rand() * list.length)];
  }

  private bakeVariants(mould: boolean): void {
    // The street model, as the other walkers use: the detailed one (jointed fingers, sculpted face) cost
    // about 14,000 triangles a pedestrian, over a million for the crowd in view, which no one can see at street distance
    const looks: HumanConfig[] = [];
    const male = (cfg: Partial<HumanConfig>) =>
      looks.push({ gender: 'male', username: '', lod: 'street', skinTone: this.pick(SKIN_TONES), trousersColor: this.pick(TROUSERS), ...cfg });
    const female = (cfg: Partial<HumanConfig>) =>
      looks.push({ gender: 'female', username: '', lod: 'street', skinTone: this.pick(SKIN_TONES), ...cfg });

    // Everyday Lagos streetwear first — polos & tees (not costumes)
    for (const color of [0x1e3a8a, 0xf8fafc, 0x166534, 0x7f1d1d, 0x0f172a]) {
      male({
        outfit: 'polo_shirt',
        outfitColor: color,
        trousersColor: this.pick([0x1e3a5f, 0xd4a373, 0x1e40af, 0x18181b]),
        hairstyle: this.pick(['fade', 'short_crop', 'low_cut']),
        build: this.pick(['slim', 'average', 'broad']),
      });
    }
    for (const color of [0x10b981, 0xdc2626, 0xf8fafc, 0xfacc15, 0x38bdf8, 0x0f172a, 0xf97316, 0x7c3aed]) {
      male({ outfit: 'casual_tee', outfitColor: color, hairstyle: this.pick(['fade', 'short_crop', 'afro']), build: this.pick(['slim', 'average', 'broad']) });
    }
    for (const color of [0x1e3a8a, 0xf5f5f4, 0x7f1d1d, 0x0f766e, 0x78350f]) {
      male({ outfit: 'senator', outfitColor: color, trousersColor: color, hairstyle: this.pick(['fila', 'short_crop', 'fade']), hasGoldChain: this.rand() < 0.35 });
    }
    for (const color of [0xf8fafc, 0x065f46, 0xeab308, 0x1e3a8a]) {
      male({ outfit: 'agbada', outfitColor: color, trousersColor: color, hairstyle: 'fila', hasGoldChain: true });
    }
    for (const color of [0x0f172a, 0xf8fafc, 0xb45309]) {
      male({ outfit: 'kaftan', outfitColor: color, trousersColor: color, hairstyle: this.pick(['fila', 'short_crop']), pattern: this.pick(['plain', 'stripes']) });
    }
    male({ outfit: 'student_casual', outfitColor: 0x1d4ed8, hairstyle: 'afro', hasBackpack: true });
    male({ outfit: 'engineer_vest', outfitColor: 0xf97316, hairstyle: 'hardhat', trousersColor: 0x1e3a8a });
    male({ outfit: 'mechanic_overalls', outfitColor: 0x1e40af, trousersColor: 0x1e40af, hairstyle: 'short_crop' });
    male({ outfit: 'security_uniform', outfitColor: 0x0f172a, trousersColor: 0x0f172a, hairstyle: 'police_cap' });
    male({ outfit: 'lecturer_suit', outfitColor: 0x374151, trousersColor: 0x374151, hairstyle: 'fade', hasTie: true });
    // Richer ankara / street wear
    for (const [c, a] of [[0xeab308, 0xdc2626], [0x16a34a, 0xfde68a], [0x7c2d12, 0xf59e0b], [0x1d4ed8, 0xf8fafc], [0xdb2777, 0xfbbf24]] as const) {
      male({ outfit: 'ankara_shirt', outfitColor: c, accentColor: a, pattern: 'ankara', hairstyle: this.pick(['fade', 'afro']), trousersColor: this.pick(TROUSERS), hasShades: this.rand() < 0.25 });
    }
    male({ outfit: 'hoodie', outfitColor: 0x0f172a, trousersColor: 0x334155, hairstyle: 'afro' });
    male({ outfit: 'hoodie', outfitColor: 0x14532d, trousersColor: 0x1e293b, hairstyle: 'fade', hasGoldChain: true });
    male({ outfit: 'jersey', outfitColor: 0x16a34a, accentColor: 0xf8fafc, hairstyle: 'fade', trousersColor: 0x111827 });
    male({ outfit: 'jersey', outfitColor: 0xdc2626, accentColor: 0xf8fafc, hairstyle: 'afro', trousersColor: 0x111827 });
    male({ outfit: 'button_shirt', outfitColor: 0xf8fafc, pattern: 'stripes', hairstyle: 'short_crop', trousersColor: 0x1e3a8a });
    male({ outfit: 'button_shirt', outfitColor: 0x0ea5e9, hairstyle: 'fade', trousersColor: 0x1e293b, hasShades: true });
    // Dock-scene reference looks (gold-chain open shirt + Jason charcoal tee)
    male({
      outfit: 'street_gold_shirt',
      outfitColor: 0x111111,
      accentColor: 0xd4af37,
      trousersColor: 0x111111,
      skinTone: '#8a5a3c',
      hairstyle: 'high_top',
      hairColor: '#c4a882',
      build: 'slim',
      hasShades: true,
      hasGoldChain: true,
    });
    male({
      outfit: 'jason_dock',
      outfitColor: 0x333333,
      trousersColor: 0x2563eb,
      accentColor: 0x93c5fd,
      skinTone: '#c4a07a',
      hairstyle: 'low_cut',
      hat: 'cap',
      hatColor: 0x1f2937,
      hatBackwards: true,
      build: 'broad',
      hasShades: true,
      hasGoldChain: true,
      beard: 'stubble',
    });

    // Everyday Lagos women — dresses, peplum, ankara, aso-oke, gele
    for (const color of [0x2563eb, 0xdb2777, 0xf59e0b, 0x16a34a, 0x7c3aed, 0xf43f5e]) {
      female({ outfit: 'blue_dress', outfitColor: color, hairstyle: this.pick(['bob_wig', 'braids', 'ponytail', 'afro']), build: this.pick(['slim', 'average']) });
    }
    for (const color of [0xdc2626, 0x0d9488, 0xfbbf24, 0x1d4ed8]) {
      female({ outfit: 'peplum_skirt', outfitColor: color, hairstyle: this.pick(['braids', 'gele', 'bob_wig']), hasCoralBeads: this.rand() < 0.3 });
    }
    for (const color of [0xd97706, 0xec4899, 0xf8fafc, 0x0f766e]) {
      female({ outfit: 'casual_blouse', outfitColor: color, hairstyle: this.pick(['gele', 'afro', 'ponytail', 'braids']) });
    }
    female({ outfit: 'nurse_scrubs', outfitColor: 0x5eead4, hairstyle: 'ponytail' });
    female({ outfit: 'student_casual', outfitColor: 0xf43f5e, hairstyle: 'braids', hasBackpack: true });
    for (const [c, a, hair] of [
      [0xf59e0b, 0x7c2d12, 'gele'], [0xdb2777, 0xfde68a, 'braids'], [0x16a34a, 0xfbbf24, 'gele'],
      [0x1d4ed8, 0xf8fafc, 'braids'], [0x7c3aed, 0xf59e0b, 'gele'], [0xea580c, 0x111827, 'afro'],
    ] as const) {
      female({ outfit: 'ankara_gown', outfitColor: c, accentColor: a, pattern: 'ankara', hairstyle: hair, hasCoralBeads: this.rand() < 0.4 });
    }
    for (const [c, a] of [[0x0d9488, 0xf8fafc], [0xb45309, 0xfde68a], [0x7f1d1d, 0xeab308], [0x1e3a8a, 0xf8fafc]] as const) {
      female({ outfit: 'buba_iro', outfitColor: c, accentColor: a, pattern: 'aso_oke', hairstyle: 'gele', hasCoralBeads: true });
    }
    female({ outfit: 'hoodie', outfitColor: 0x7c3aed, trousersColor: 0x1e293b, hairstyle: 'ponytail' });
    female({ outfit: 'hoodie', outfitColor: 0x0f172a, trousersColor: 0x334155, hairstyle: 'braids', hasShades: true });
    female({ outfit: 'ankara_shirt', outfitColor: 0xe11d48, accentColor: 0xfbbf24, pattern: 'ankara', hairstyle: 'braids', trousersColor: 0x1e293b });
    female({ outfit: 'kaftan', outfitColor: 0xf8fafc, pattern: 'lace', hairstyle: 'gele', hasCoralBeads: true });

    for (const look of looks) {
      if (!mould) {
        const none = CityPopulation.NO_SHAPE;
        this.variants.push({ bodyGeo: none, limbGeos: [none, none, none, none], farBodyGeo: none, farLimbGeos: [none, none, none, none], drawnFar: 0, farLimbs: [], pivots: [], footY: 0, count: 0, drawn: 0, limbs: [], look });
        continue;
      }
      const rig = HumanMeshBuilder.createHuman(look);
      rig.updateAnimation(0, 'walk'); // neutral limbs, phone hidden
      const limbs = [rig.leftArm, rig.rightArm, rig.leftLeg, rig.rightLeg];

      const bodyGeo = bakeToGeometry(rig.group, { exclude: limbs });
      const limbGeos = limbs.map((limb) => bakeToGeometry(limb, { space: limb }));
      if (!bodyGeo || limbGeos.some((g) => !g)) continue;

      const legGeo = limbGeos[2]!;
      this.variants.push({
        bodyGeo,
        limbGeos: limbGeos as THREE.BufferGeometry[],
        farBodyGeo: simplifyByClustering(bodyGeo, FAR_CELL),
        farLimbGeos: (limbGeos as THREE.BufferGeometry[]).map((geo) => simplifyByClustering(geo, FAR_CELL)),
        drawnFar: 0,
        farLimbs: [],
        pivots: limbs.map((limb) => limb.position.clone()),
        footY: rig.leftLeg.position.y + legGeo.boundingBox!.min.y,
        count: 0,
        drawn: 0,
        limbs: [],
        look,
      });

      // The prototype rig is only a mould; release its GPU-side resources
      rig.nameTag.material.map?.dispose();
      for (const m of rig.materials) m.dispose();
    }
  }

  // =========================================================================
  // SPAWNING
  // =========================================================================
  private addAgent(partial: Partial<Agent> & { x: number; z: number }): Agent {
    const variant = Math.floor(this.rand() * this.variants.length);
    this.variants[variant].count++;
    const agent: Agent = {
      variant,
      mode: 'idle',
      yaw: 0,
      scale: 0.9 + this.rand() * 0.2,
      phase: this.rand() * 20,
      axis: 'z',
      dir: 1,
      speed: 0,
      min: 0,
      max: 0,
      onMainWalk: false,
      ...partial,
      id: this.agents.length,
      sx: partial.x,
      sz: partial.z,
    };
    this.agents.push(agent);
    return agent;
  }

  private addWalker(axis: 'x' | 'z', fixed: number, from: number, to: number, onMainWalk: boolean): Agent {
    const along = from + this.rand() * (to - from);
    return this.addAgent({
      mode: 'walk',
      axis,
      x: axis === 'x' ? along : fixed,
      z: axis === 'x' ? fixed : along,
      dir: this.rand() < 0.5 ? 1 : -1,
      speed: 1.0 + this.rand() * 0.9,
      min: from,
      max: to,
      onMainWalk,
    });
  }

  /** The avenue (Broad Street in Lagos): a steady two-way stream on both pavements */
  private spawnMainStreetWalkers(): void {
    const road = this.plan.avenue;
    const inner = road.halfRoad + Math.min(1.2, road.walk * 0.3);
    const outer = road.halfRoad + road.walk - Math.min(1.3, road.walk * 0.3);
    for (let i = 0; i < this.plan.walkers; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (inner + this.rand() * (outer - inner));
      this.addWalker('z', x, road.from + 2, road.to - 2, true);
    }
  }

  /** Side streets: density proportional to sidewalk length */
  private spawnSideStreetWalkers(runs: WalkRun[]): void {
    this.runs = runs;
    this.links = runs.map(() => ({}));
    runs.forEach((run, index) => {
      const length = run.to - run.from;
      if (length < 10) return;
      const walkers = Math.round(length / (run.every ?? 9));
      for (let i = 0; i < walkers; i++) {
        this.addWalker(run.axis, run.fixed + (this.rand() - 0.5) * 1.0, run.from + 1, run.to - 1, false).run = index;
      }
    });
    // One pavement and the next along the same side of the same road, with a road between them
    const link = this.plan.link;
    if (!link) return;
    runs.forEach((a, i) => {
      if (a.to - a.from < 10) return;
      let best = -1;
      for (let j = 0; j < runs.length; j++) {
        const b = runs[j];
        if (j === i || b.axis !== a.axis || Math.abs(b.fixed - a.fixed) > 0.6 || b.to - b.from < 10) continue;
        const gap = b.from - a.to;
        if (gap > 3 && gap < 45 && (best < 0 || b.from < runs[best].from)) best = j;
      }
      if (best < 0) return;
      const c = link(a.axis, a.fixed, a.to, runs[best].from);
      if (!c) return;
      this.links[i].up = { run: best, c };
      this.links[best].down = { run: i, c };
    });
  }

  /** Commuters queueing at the kerb for danfo and BRT */
  private spawnBusStopQueues(): void {
    BUS_STOPS.forEach((stop, index) => {
      const queue = 6 + Math.floor(this.rand() * 4);
      for (let i = 0; i < queue; i++) {
        this.addAgent({
          stop: index,
          mode: this.rand() < 0.3 ? 'talk' : 'idle',
          x: stop.side * (MAIN_ROAD.halfRoad + 0.9 + this.rand() * 0.8),
          z: stop.z - i * 0.85 * stop.side + (this.rand() - 0.5) * 0.3,
          yaw: stop.side < 0 ? Math.PI / 2 : -Math.PI / 2,
        });
      }
    });
  }

  // =========================================================================
  // RIDERS
  // =========================================================================
  /** The bus stop a vehicle at (x, z) is pulled up at, or -1: in the kerb lane, alongside the queue. */
  public stopAt(x: number, z: number): number {
    return stopAt(x, z);
  }

  /** How many are waiting at a stop now. */
  public waitingAt(stop: number): number {
    let n = 0;
    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i];
      if (a.stop === stop && !a.away && !a.boarding && isAbroad(i, this.abroad)) n++;
    }
    return n;
  }

  /**
   * The one at the front of the queue at `stop` walks along the kerb to a door at (doorX, doorZ)
   * and steps in; `onBoard` runs at that moment and says whether the vehicle was still there to
   * get into (if not, they stay at the stop). False if nobody is waiting.
   */
  public board(stop: number, doorX: number, doorZ: number, onBoard: () => boolean): boolean {
    let front: Agent | null = null;
    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i];
      if (a.stop !== stop || a.away || a.boarding || !isAbroad(i, this.abroad)) continue;
      // The front of the queue is the end nearest the stop sign
      if (!front || Math.abs(a.z - BUS_STOPS[stop].z) < Math.abs(front.z - BUS_STOPS[stop].z)) front = a;
    }
    if (!front) return false;
    const kerbX = BUS_STOPS[stop].side * (MAIN_ROAD.halfRoad + 0.25);
    front.boarding = { x: Math.abs(doorX) > Math.abs(kerbX) ? doorX : kerbX, z: doorZ, done: onBoard };
    front.mode = 'walk';
    return true;
  }

  /** Small knots of people gisting outside the shopfronts */
  private spawnChatGroups(): void {
    const road = this.plan.avenue;
    for (let g = 0; g < this.plan.groups; g++) {
      const side = g % 2 === 0 ? -1 : 1;
      const cx = side * (road.halfRoad + road.walk - 0.9);
      const cz = road.from + 12 + this.rand() * (road.to - road.from - 24);
      if (this.plan.keepClear(cx, cz)) continue;
      const people = 2 + Math.floor(this.rand() * 3);
      for (let i = 0; i < people; i++) {
        const angle = (i / people) * Math.PI * 2 + this.rand() * 0.6;
        const radius = 0.55 + this.rand() * 0.25;
        this.addAgent({
          mode: 'talk',
          x: cx + Math.sin(angle) * radius,
          z: cz + Math.cos(angle) * radius,
          yaw: angle + Math.PI, // face the middle of the circle
        });
      }
    }
  }

  /**
   * Some Broad Street walkers have a place to go: the barbershop, Mama Put, the supermarket,
   * the phone shop. They peel off the pavement at that door, spend a few seconds inside
   * (not drawn), and come back out onto the same pavement. A few others cross at the junction.
   */
  public giveErrands(doors: Array<{ x: number; z: number }>): void {
    const walkers = this.agents.filter((a) => a.mode === 'walk' && a.onMainWalk && a.axis === 'z' && a.stop === undefined);
    const used = new Set<Agent>();
    for (const door of doors) {
      const side = Math.sign(door.x) || 1;
      const near = walkers.filter((a) => !used.has(a) && Math.sign(a.x) === side && door.z > a.min + 4 && door.z < a.max - 4);
      for (let n = 0; n < 4 && near.length; n++) {
        const a = near.splice(Math.floor(this.rand() * near.length), 1)[0];
        used.add(a);
        a.errand = { doorX: door.x, doorZ: door.z, homeX: a.x, phase: 'pace', left: 0, cool: this.rand() * 8 };
      }
    }
    let i = 0;
    for (const a of walkers) {
      if (a.errand) continue;
      if (i++ % 8 === 0) a.willCross = true;
    }
  }

  /** A trader behind every umbrella stall, and a customer haggling at most of them */
  private spawnStallTraders(stalls: StreetSpot[]): void {
    this.stallSpots = stalls;
    this.stallUp = stalls.map(() => true);
    stalls.forEach((stall, index) => {
      const fx = Math.sin(stall.yaw);
      const fz = Math.cos(stall.yaw);
      this.addAgent({ mode: 'idle', x: stall.x - fx * 0.75, z: stall.z - fz * 0.75, yaw: stall.yaw, stall: index });
      // (No customer stands at it all day any more: since stage 3d the street's own people come, queue,
      // are served and go)
    });
  }

  private createInstancedMeshes(): void {
    const material = (CityPopulation.material ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65, metalness: 0.03 }));

    // Drawn as character models, nobody is drawn as a figure: no figures to make
    for (const variant of CityPopulation.PEOPLE_AS_MODELS ? [] : this.variants) {
      if (variant.count === 0) continue;
      variant.body = new THREE.InstancedMesh(variant.bodyGeo, material, variant.count);
      variant.body.frustumCulled = false;
      this.group.add(variant.body);

      variant.limbs = variant.limbGeos.map((geo) => {
        const mesh = new THREE.InstancedMesh(geo, material, variant.count);
        mesh.frustumCulled = false;
        this.group.add(mesh);
        return mesh;
      });

      variant.farBody = new THREE.InstancedMesh(variant.farBodyGeo, material, variant.count);
      variant.farBody.frustumCulled = false;
      this.group.add(variant.farBody);
      variant.farLimbs = variant.farLimbGeos.map((geo) => {
        const mesh = new THREE.InstancedMesh(geo, material, variant.count);
        mesh.frustumCulled = false;
        this.group.add(mesh);
        return mesh;
      });
    }

    // One shared contact-shadow blob under every pedestrian
    const under = personShadow();
    this.shadows = new THREE.InstancedMesh(under.geometry, under.material, Math.max(1, this.agents.length));
    this.shadows.frustumCulled = false;
    this.group.add(this.shadows);
  }

  /** How many of them are out now. */
  public get outNow(): number {
    let out = 0;
    for (let i = 0; i < this.agents.length; i++) if (this.isOut(this.agents[i], i)) out += 1;
    return out;
  }

  /** Out in the street now: by their own day if they have one, else by the hour's share */
  private isOut(a: Agent, i: number): boolean {
    if (a.gone !== undefined) return false;
    if (a.down || a.watch) return true;
    if (a.roam?.none) return false;
    // (a stall is kept from morning until the market thins out at night)
    if (a.roam?.stall !== undefined) return this.abroad >= 0.4;
    const l = a.life;
    if (l) return l.state === 'going' || l.state === 'pitch' || l.state === 'stroll' || l.state === 'buy' || l.state === 'hang' || l.state === 'eat';
    if (a.stallOf !== undefined) return this.stallUp[a.stallOf] ?? true;
    return isAbroad(i, this.abroad);
  }

  /** Step toward a point on the pavement. Returns true once they are there. */
  private stepToward(a: Agent, x: number, z: number, delta: number): boolean {
    const dx = x - a.x;
    const dz = z - a.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.22) {
      a.x = x;
      a.z = z;
      a.solidBlock = false;
      return true;
    }
    const step = Math.min(d, Math.max(0.4, a.speed) * delta);
    const nx = a.x + (dx / d) * step;
    const nz = a.z + (dz / d) * step;
    this.applySolidStep(a, nx, nz);
    a.yaw = Math.atan2(dx, dz);
    a.phase += delta * (Math.max(0.4, a.speed) / 1.35);
    return false;
  }

  /** Whether this walker may query the Solids grid this frame (budget + round-robin). */
  private takeSolidCheck(a: Agent): boolean {
    if (this.solidChecksLeft <= 0) return false;
    // Far from the player: stay on the pavement network so citywide commute sims never
    // strand. Clear any leftover block so a near brush does not chase them across town.
    const dx = a.x - this.solidFocusX;
    const dz = a.z - this.solidFocusZ;
    if (dx * dx + dz * dz > this.solidFocus2) {
      a.solidBlock = false;
      a.solidStuck = 0;
      return false;
    }
    // Near: blocked walkers always re-check; others share the budget by id + tick
    if (!a.solidBlock && (a.id + this.tick) % 3 !== 0) return false;
    this.solidChecksLeft -= 1;
    return true;
  }

  /** Would this step take someone off their pavement onto the carriageway beside it? */
  private offKerb(a: Agent, x: number, z: number): boolean {
    const street = a.roam && this.plan.roadwalk!.streets[a.roam.street];
    if (street) return Math.abs(z - street.z) < street.near + 0.1;
    if (a.roam) return !a.roam.at && Math.abs(x) < this.plan.roadwalk!.kerb + 0.35;
    return a.onMainWalk && Math.abs(x) < MAIN_ROAD.halfRoad + 0.65;
  }

  /** The long road's people: walkers by themselves, and a few who have stopped to talk */
  private spawnRoadwalk(): void {
    const road = this.plan.roadwalk;
    if (!road) return;
    let party = 0;
    for (let i = 0; i < road.people; ) {
      const together = i % 5 === 3 ? 2 + Math.floor(this.rand() * 2) : 1;
      party += 1;
      for (let k = 0; k < together && i < road.people; k++, i++) {
        const a = this.addWalker('z', road.back - 1, 0, 1, false);
        a.min = -Infinity;
        a.max = Infinity;
        if (together > 1) a.mode = 'talk';
        a.roam = { none: true, top: 0.2, look: 0, lane: 0, party, at: false, street: -1, stands: together > 1 };
        a.z = -1e6;
        this.roamers.push(a);
      }
    }
  }
  private readonly roamers: Agent[] = [];
  private roamFrom = 0;

  /** Whoever the player has left behind is met again further on: the road is as busy wherever they are on it */
  private keepRoadwalk(focus: THREE.Vector3): void {
    const road = this.plan.roadwalk;
    if (!road) return;
    // (carried off in one go, by a cab ride or a game opened there, and not on foot or by car)
    const carried = Math.hypot(focus.x - this.focusWas.x, focus.z - this.focusWas.z) > 90;
    this.focusWas.copy(focus);
    if (road.further?.at(focus.x, focus.z)) return this.keepFurther(focus, road.further, carried);
    const reach = this.drawDistance + 24;
    const going = Math.sign(focus.z - this.roamFrom) || 1;
    if (Math.abs(focus.z - this.roamFrom) > 1) this.roamFrom = focus.z;
    // (away from the road altogether, nobody has to be anywhere)
    const by = road.streets.findIndex((s) => Math.abs(focus.z - s.z) < 75 && focus.x * s.side < s.to + 30);
    const up = by >= 0 && focus.x * road.streets[by].side > road.back + 4 && Math.abs(focus.z - road.streets[by].z) < 30;
    if (Math.abs(focus.x) > 140 && !up) return;
    for (let i = 0; i < this.roamers.length; i++) {
      const a = this.roamers[i];
      const r = a.roam!;
      const off = a.z - focus.z;
      if (a.down || a.watch || a.gone !== undefined) continue;
      const first = this.roamers[i - 1]?.roam?.party === r.party ? this.roamers[i - 1] : null;
      // By a side street some of them are up it, and once the player has turned into it most are
      const street = by >= 0 && (r.party * 7) % 10 < (up ? 8 : 4) ? by : -1;
      if (street !== r.street && (r.none || Math.hypot(a.x - focus.x, off) > 42)) {
        if (first ? first.roam!.street === street : true) {
          if (street >= 0) {
            this.standOnStreet(a, r, first, street, focus, road);
            continue;
          }
          r.street = -1;
          a.z = -1e6;
        }
      }
      if (Math.abs(a.z - focus.z) <= reach) continue;
      if (first && Math.abs(first.z - focus.z) > reach) continue;
      // Just out of sight on the way they are going; anywhere about when they have only now come here
      a.axis = 'z';
      a.min = -Infinity;
      a.max = Infinity;
      r.street = -1;
      const z = Math.abs(off) > reach + 60 ? focus.z + (this.rand() * 2 - 1) * reach : focus.z + (off > 0 ? -1 : 1) * (reach - this.rand() * 18);
      this.standOnRoad(a, r, first, Math.abs(off) > reach + 60 || Math.sign(-off) === going || this.rand() < 0.5 ? z : focus.z + going * (reach - this.rand() * 18), road);
    }
  }

  /** The pavements about the player on that other road, each with the stretch of it in reach, and how many people belong on them */
  private furtherNear: Array<{ run: WalkRun & { every: number }; from: number; to: number; upTo: number }> = [];
  private readonly furtherAt = new THREE.Vector3(Infinity, 0, 0);
  /** The market stalls kept by somebody just now */
  private readonly keptStalls = new Set<number>();
  private readonly focusWas = new THREE.Vector3(Infinity, 0, 0);

  private keepFurther(focus: THREE.Vector3, { runs, stalls }: NonNullable<Roadwalk['further']>, carried: boolean): void {
    const reach = this.drawDistance + 24;
    const jumped = Math.max(Math.abs(focus.x - this.furtherAt.x), Math.abs(focus.z - this.furtherAt.z));
    if (jumped > 12) {
      this.furtherAt.copy(focus);
      this.furtherNear = [];
      let upTo = 0;
      for (const run of runs) {
        const [on, off] = run.axis === 'x' ? [focus.x, focus.z] : [focus.z, focus.x];
        const [from, to] = [Math.max(run.from + 1, on - reach), Math.min(run.to - 1, on + reach)];
        if (to - from > 4 && Math.abs(run.fixed - off) < reach) this.furtherNear.push({ run, from, to, upTo: (upTo += (to - from) / run.every) });
      }
    }
    const near = this.furtherNear;
    // A stall in reach that nobody keeps yet, far enough off for its trader to be there when the player comes
    const unkept = (): number => {
      let best = -1;
      let near = reach;
      for (let k = 0; k < stalls.length; k++) {
        const away = Math.hypot(stalls[k].x - focus.x, stalls[k].z - focus.z);
        if (away < near && (carried || away > this.drawDistance * 0.9) && !this.keptStalls.has(k)) [best, near] = [k, away];
      }
      return best;
    };
    let market = !!stalls.length;
    const all = near.length ? near[near.length - 1].upTo : 0;
    const want = Math.min(this.roamers.length, Math.round(all));
    for (let i = 0; i < this.roamers.length; i++) {
      const a = this.roamers[i];
      const r = a.roam!;
      if (a.down || a.watch || a.gone !== undefined) continue;
      if (Math.max(Math.abs(a.x - focus.x), Math.abs(a.z - focus.z)) <= reach + 8) continue;
      r.street = -1;
      if (r.stall !== undefined) this.keptStalls.delete(r.stall);
      r.stall = undefined;
      if (i >= want) {
        r.none = true;
        continue;
      }
      const first = this.roamers[i - 1]?.roam?.party === r.party ? this.roamers[i - 1] : null;
      if (first) {
        this.standOnRoad(a, r, first, 0, this.plan.roadwalk!);
        r.at = true;
        continue;
      }
      // Some of them keep the stalls of a market
      if (market && !r.stands && i % 4) {
        const at = unkept();
        if (at < 0) market = false;
        else {
          this.keptStalls.add(at);
          r.stall = at;
          const s = stalls[at];
          a.fx = a.fz = a.ft = a.ox = a.oz = 0;
          a.solidBlock = false;
          a.solidStuck = 0;
          [a.x, a.z, a.yaw, a.mode] = [s.x, s.z, s.yaw, i % 3 ? 'idle' : 'talk'];
          r.look = 0;
          r.at = true;
          r.none = false;
          continue;
        }
      }
      // Far enough off not to be seen coming from nowhere, or anywhere about when the player has only now been set down here
      let found = false;
      for (let k = 0; k < 14 && !found; k++) {
        const pick = this.rand() * all;
        const on = near.find((n) => pick <= n.upTo)!;
        const along = on.from + this.rand() * (on.to - on.from);
        const across = on.run.fixed + (this.rand() - 0.5) * 1.1;
        a.axis = on.run.axis;
        [a.x, a.z] = a.axis === 'x' ? [along, across] : [across, along];
        a.min = on.run.from + 1;
        a.max = on.run.to - 1;
        found = carried || Math.hypot(a.x - focus.x, a.z - focus.z) > this.drawDistance * 0.9;
      }
      if (!found) {
        r.none = true;
        a.z = -1e6;
        continue;
      }
      a.fx = a.fz = a.ft = a.ox = a.oz = 0;
      a.solidBlock = false;
      a.solidStuck = 0;
      a.dir = this.rand() < 0.5 ? 1 : -1;
      a.yaw = this.rand() * Math.PI * 2;
      a.mode = r.stands ? 'talk' : 'walk';
      r.look = 0;
      r.at = true;
      r.none = this.solids?.()?.at(a.x, a.z, 0.35) ?? false;
      // (nowhere to stand there: they are looked for again next time)
      if (r.none) a.z = -1e6;
    }
  }

  /** Somewhere along a side street's pavements, not in front of the player's eyes */
  private standOnStreet(a: Agent, r: Roaming, first: Agent | null, which: number, focus: THREE.Vector3, road: Roadwalk): void {
    const s = road.streets[which];
    a.fx = a.fz = a.ft = a.ox = a.oz = 0;
    a.solidBlock = false;
    a.solidStuck = 0;
    r.look = 0;
    r.at = false;
    if (first) {
      this.standOnRoad(a, r, first, a.z, road);
      r.street = which;
      return;
    }
    const solids = this.solids?.();
    for (let k = 0; k < 8; k++) {
      const x = s.side * (s.from + this.rand() * (s.to - s.from));
      const e = this.rand() < 0.5 ? -1 : 1;
      const z = s.z + e * (r.stands ? s.far - 0.1 : s.near + 0.3 + this.rand() * (s.far - s.near - 0.3));
      if (Math.hypot(x - focus.x, z - focus.z) < 40 || solids?.at(x, z, 0.35)) continue;
      a.x = x;
      a.z = z;
      a.axis = 'x';
      a.min = Math.min(s.side * s.from, s.side * s.to);
      a.max = Math.max(s.side * s.from, s.side * s.to);
      a.yaw = this.rand() * Math.PI * 2;
      if (!r.stands) a.mode = 'walk';
      r.none = false;
      r.street = which;
      r.lane = z;
      return;
    }
  }

  private standOnRoad(a: Agent, r: Roaming, first: Agent | null, z: number, road: Roadwalk): void {
    r.look = 0;
    r.at = false;
    a.fx = a.fz = a.ft = a.ox = a.oz = 0;
    a.solidBlock = false;
    a.solidStuck = 0;
    if (first) {
      // Round whoever got there first, all looking at each other
      const f = first.roam!;
      r.none = f.none;
      r.at = f.at;
      const n = a.id - first.id;
      const turn = first.yaw + (n * Math.PI * 2) / 3;
      a.x = first.x + Math.sin(first.yaw) * 0.55 - Math.sin(turn) * 0.55;
      a.z = first.z + Math.cos(first.yaw) * 0.55 - Math.cos(turn) * 0.55;
      a.yaw = turn;
      if (!r.none && this.solids?.()?.at(a.x, a.z, 0.25)) r.none = true;
      return;
    }
    a.z = z;
    r.none = !road.open(z) || this.rand() > road.busy(z);
    a.yaw = this.rand() * Math.PI * 2;
    const standing = r.stands;
    const solids = this.solids?.();
    // Where there is a market or a stop, most of those standing about are at it
    const crowd = road.crowds.find((c) => Math.abs(c.z - z) < c.long / 2);
    if (crowd && this.rand() < crowd.people) {
      for (let k = 0; k < 8; k++) {
        const x = crowd.minX + this.rand() * (crowd.maxX - crowd.minX);
        const at = crowd.z + (crowd.lanes ? crowd.lanes[Math.floor(this.rand() * crowd.lanes.length)] + (this.rand() - 0.5) * 7.6 : (this.rand() - 0.5) * crowd.long);
        if (Math.abs(at - z) > 14 || solids?.at(x, at, 0.35)) continue;
        a.x = x;
        a.z = at;
        r.none = false;
        r.at = true;
        r.lane = x;
        if (!standing) a.mode = a.id % 3 ? 'idle' : 'talk';
        return;
      }
    }
    if (!standing) a.mode = 'walk';
    const side = this.rand() < 0.5 ? -1 : 1;
    for (let k = 0; k < 6; k++) {
      r.lane = side * (standing ? road.back - 0.9 + this.rand() * 0.3 : road.kerb + 1 + this.rand() * (road.back - road.kerb - 1.6));
      a.x = r.lane;
      if (!solids?.at(a.x, a.z, 0.35)) return;
      a.z += 1.7;
    }
    r.none = true;
  }

  /** The ground under one of the long road's people; and round a lay-by they keep to what pavement is left */
  private roadUnder(a: Agent, r: Roaming, delta: number): void {
    r.look -= delta;
    if (r.look > 0) return;
    r.look = 0.3 + (a.id % 5) * 0.05;
    const top = groundAt(a.x, a.z);
    r.top = top > 0 ? top : 0.012;
    if (r.at || a.mode !== 'walk') return;
    if (r.street >= 0) {
      a.z += THREE.MathUtils.clamp(r.lane - a.z, -0.25, 0.25);
      return;
    }
    const road = this.plan.roadwalk!;
    const ahead = groundAt(r.lane, a.z + a.dir * 2.2);
    const want = ahead > 0 && top > 0 ? r.lane : Math.sign(r.lane) * (road.back - 0.5);
    a.x += THREE.MathUtils.clamp(want - a.x, -0.4, 0.4);
  }

  /**
   * Move to (nx, nz) unless a solid is in the way: slide along it, or briefly steer
   * aside on the pavement (never onto the carriageway). Uses the Solids spatial grid.
   * Crossing the road skips solids (walkers are on the carriageway on purpose). After a
   * short run of full blocks, reverse a pacer or take one escape step so nobody stays stuck.
   */
  private applySolidStep(a: Agent, nx: number, nz: number): void {
    const solids = this.solids?.();
    // Road crossers stay on the carriageway on purpose. Network "going" walkers stay on the
    // pavement graph (bf55 commute) — prop solids (stalls/poles) on a node edge stranded
    // morning set-out (livingcity stuck>0 / afterFast wrong). Pacers near the camera still
    // steer around street props for what the player sees.
    if (!solids || a.xing || a.willCross || a.life?.state === 'going') {
      a.x = nx;
      a.z = nz;
      a.solidBlock = false;
      a.solidStuck = 0;
      return;
    }
    const blockedAt = (x: number, z: number, r: number) => solids.at(x, z, r);
    if (!this.takeSolidCheck(a)) {
      // Budget miss: still never step into a prop/solid near the player (cheap at-query, no slide).
      // Already standing in one (trader, set-down): free to walk out.
      const fdx = a.x - this.solidFocusX;
      const fdz = a.z - this.solidFocusZ;
      if (fdx * fdx + fdz * fdz <= this.solidFocus2
        && blockedAt(nx, nz, 0.28)
        && !blockedAt(a.x, a.z, 0)) return;
      a.x = nx;
      a.z = nz;
      return;
    }
    const slid = solids.step(a.x, a.z, nx, nz, 0.3, this.solidStep);
    if (!slid.stopped && slid.x === nx && slid.z === nz) {
      a.x = nx;
      a.z = nz;
      a.solidBlock = false;
      a.solidStuck = 0;
      return;
    }
    // Partial slide along a face — progress without jitter
    if (!slid.stopped) {
      a.x = slid.x;
      a.z = slid.z;
      a.solidBlock = true;
      a.solidStuck = (a.solidStuck ?? 0) + 1;
      return;
    }
    a.solidBlock = true;
    a.solidStuck = (a.solidStuck ?? 0) + 1;
    // Perpendicular to the intended step (works for pacers and route walkers)
    const mdx = nx - a.x;
    const mdz = nz - a.z;
    const len = Math.hypot(mdx, mdz) || 1;
    const px = -mdz / len;
    const pz = mdx / len;
    // Prefer the pavement side away from Broad Street's carriageway
    const prefer = a.onMainWalk || a.roam ? (Math.sign(a.x) || 1) * Math.sign(px || 1) : (a.variant % 2 ? 1 : -1);
    const signs = prefer >= 0 ? [1, -1] : [-1, 1];
    const spans = a.solidStuck > 4 ? [0.55, 1.05, 1.55] : [0.55, 1.05];
    for (let si = 0; si < signs.length; si++) {
      const s = signs[si];
      for (let di = 0; di < spans.length; di++) {
        const dist = spans[di];
        const lx = a.x + px * s * dist;
        const lz = a.z + pz * s * dist;
        if (this.offKerb(a, lx, lz)) continue;
        const alt = solids.step(a.x, a.z, lx, lz, 0.3, this.solidStep);
        if (alt.stopped) continue;
        if (this.offKerb(a, alt.x, alt.z)) continue;
        a.x = alt.x;
        a.z = alt.z;
        a.fx = px * s * 0.35;
        a.fz = pz * s * 0.35;
        a.ft = Math.max(a.ft ?? 0, 0.4);
        return;
      }
    }
    // Still blocked: bounce pacers; then hunt a free cell past / around the solid (never into it)
    if (a.solidStuck === 6) a.dir = -a.dir;
    if (a.solidStuck < 10) {
      a.x = slid.x;
      a.z = slid.z;
      return;
    }
    for (let t = 0.8; t <= 3.2; t += 0.6) {
      const candidates = [
        { x: a.x + (mdx / len) * t, z: a.z + (mdz / len) * t },
        { x: a.x + px * t, z: a.z + pz * t },
        { x: a.x - px * t, z: a.z - pz * t },
      ];
      for (let ci = 0; ci < candidates.length; ci++) {
        const c = candidates[ci];
        if (this.offKerb(a, c.x, c.z)) continue;
        if (blockedAt(c.x, c.z, 0.25)) continue;
        a.x = c.x;
        a.z = c.z;
        a.solidStuck = 0;
        a.solidBlock = false;
        a.fx = 0;
        a.fz = 0;
        a.ft = 0;
        return;
      }
    }
    // Last resort: stay put this frame (still outside the solid); next tick retries
    a.x = slid.x;
    a.z = slid.z;
  }

  /**
   * A Broad Street walker: along the pavement, across at the junction, or into a shop and back out.
   * True when they are inside and should not be drawn.
   */
  private advanceWalker(a: Agent, delta: number): boolean {
    const e = a.errand;
    if (e?.phase === 'in') {
      e.left -= delta;
      if (e.left > 0) return true;
      e.phase = 'out';
      a.x = e.doorX;
      a.z = e.doorZ;
    }
    if (e?.phase === 'out') {
      if (this.stepToward(a, e.homeX, e.doorZ, delta)) {
        e.phase = 'pace';
        e.cool = 35 + this.rand() * 20;
      }
      return false;
    }
    if (e?.phase === 'approach') {
      if (this.stepToward(a, e.doorX, e.doorZ, delta)) {
        e.phase = 'in';
        e.left = 8 + this.rand() * 14;
        return true;
      }
      return false;
    }
    if (a.xing) {
      this.cross(a, a.xing, delta);
      return false;
    }
    if (a.life?.state === 'going') {
      this.walkRoute(a, a.life, delta);
      return false;
    }

    const was = a.axis === 'x' ? a.x : a.z;
    let along = was + a.dir * a.speed * delta;
    // A road across the avenue's pavement: to its kerb, and over when its traffic is held
    if (a.onMainWalk && a.axis === 'z' && this.plan.gaps) {
      for (const g of this.plan.gaps) {
        const inside = (z: number) => z > g.from && z < g.to;
        if (inside(was) || !inside(along)) continue;
        const kerb = a.dir > 0 ? g.from - 0.25 : g.to + 0.25;
        const far = a.dir > 0 ? g.to + 0.6 : g.from - 0.6;
        // At the zebra, before the stop line: further off the road the first car of the queue stands in the way
        const av = this.plan.avenue;
        const zx = (Math.sign(a.x) || 1) * THREE.MathUtils.clamp(Math.abs(a.x), av.halfRoad + 0.5, av.halfRoad + av.walk - 0.9);
        a.xing = { c: g, phase: 'kerb', kx: zx, kz: kerb, tx: zx, tz: far, sx: zx, sz: far, bx: a.x, bz: kerb, pace: a.speed, waited: 0, patience: 70 + this.rand() * 40, back: false };
        return false;
      }
    }
    // The end of this pavement: over the road to the next one, for some; the rest turn back
    if ((along > a.max || along < a.min) && a.run !== undefined) {
      const over = along > a.max ? this.links[a.run]?.up : this.links[a.run]?.down;
      if (over && this.rand() < 0.55) {
        const next = this.runs[over.run];
        const here = a.dir > 0 ? a.max : a.min;
        const there = a.dir > 0 ? next.from + 1.4 : next.to - 1.4;
        const at = (v: number) => (a.axis === 'x' ? { x: v, z: a.z } : { x: a.x, z: v });
        const k = at(here);
        const t = at(there);
        a.xing = { c: over.c, phase: 'kerb', kx: k.x, kz: k.z, tx: t.x, tz: t.z, sx: t.x, sz: t.z, bx: k.x, bz: k.z, pace: a.speed, waited: 0, patience: 50 + this.rand() * 40, then: { run: over.run, min: next.from + 1, max: next.to - 1 } };
        return false;
      }
    }
    a.phase += delta * (a.speed / 1.35);
    if (along > a.max) {
      a.dir = -1;
      along = a.max;
    } else if (along < a.min) {
      a.dir = 1;
      along = a.min;
    }
    const nx = a.axis === 'x' ? along : a.x;
    const nz = a.axis === 'z' ? along : a.z;
    this.applySolidStep(a, nx, nz);
    a.yaw = a.axis === 'z' ? (a.dir > 0 ? 0 : Math.PI) : a.dir > 0 ? Math.PI / 2 : -Math.PI / 2;

    if (e && e.phase === 'pace' && a.axis === 'z') {
      e.cool = Math.max(0, e.cool - delta);
      if (e.cool === 0 && Math.abs(a.z - e.doorZ) < 1.15 && Math.sign(a.x) === Math.sign(e.doorX || 1)) {
        e.phase = 'approach';
      }
    } else if (a.willCross && a.axis === 'z' && !e && this.plan.zebras) {
      a.crossCool = Math.max(0, (a.crossCool ?? 0) - delta);
      if (a.crossCool === 0) {
        // Passing a way over the avenue: to its kerb, and over to the other pavement when the lights allow
        for (const zebra of this.plan.zebras) {
          if ((was - zebra.z) * (a.z - zebra.z) > 0) continue;
          const side = Math.sign(a.x) || 1;
          const kerb = this.plan.avenue.halfRoad + 0.45;
          a.xing = {
            c: zebra, phase: 'kerb', kx: side * kerb, kz: zebra.z, tx: -side * kerb, tz: zebra.z, sx: -a.x, sz: zebra.z, bx: a.x, bz: zebra.z,
            // Over a wide avenue nobody dawdles
            pace: Math.max(a.speed, zebra.kind === 'major' ? 1.7 : 1.35), waited: 0, patience: 60 + this.rand() * 40,
          };
          break;
        }
      }
    }
    return false;
  }

  /** May this walker step out now: the traffic that crosses their path held for long enough, or nothing coming */
  private mayCross(a: Agent, x: Xing): boolean {
    const far = Math.hypot(x.tx - a.x, x.tz - a.z);
    const mx = (a.x + x.tx) / 2;
    const mz = (a.z + x.tz) / 2;
    if (!x.c.group) {
      const over = far / x.pace + 1;
      const paces = Math.max(1, Math.ceil(far / 0.6));
      for (const car of Bodies.carsNear(mx, mz, far / 2 + LOOK_BOTH_WAYS)) {
        if (car.parked) continue;
        // One that will be here before they are over; but in a go-slow they go through between the ones that stand
        const to = (mx - car.x) * Math.sin(car.yaw) + (mz - car.z) * Math.cos(car.yaw);
        const pace = car.speed ?? 6;
        if (pace > 0.6 && to > -car.halfLength - 1 && to < car.halfLength + 3 + pace * over) return false;
        for (let k = 0; k <= paces; k++) if (inCar(a.x + ((x.tx - a.x) * k) / paces, a.z + ((x.tz - a.z) * k) / paces, car, 0.35, 0)) return false;
      }
      return true;
    }
    if ((this.walkTime?.(x.c.group) ?? 0) < far / x.pace + CROSS_MARGIN) return false;
    // The light says go; the road must say so too: nothing still running the junction or standing on the crossing
    const steps = Math.max(1, Math.ceil(far / 0.6));
    for (const car of Bodies.carsNear(mx, mz, far / 2 + 30)) {
      if (car.parked) continue;
      const lead = (car.speed ?? 0) * STILL_COMING;
      for (let k = 0; k <= steps; k++) {
        const f = k / steps;
        if (inCar(a.x + (x.tx - a.x) * f, a.z + (x.tz - a.z) * f, car, 0.4, lead)) return false;
      }
    }
    return true;
  }

  /** Out on the road: would the next stride take them into the side of a vehicle? Then they stop and let it by */
  private stepBlocked(a: Agent, x: Xing): boolean {
    const dx = x.tx - a.x;
    const dz = x.tz - a.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.3) return false;
    const nx = a.x + (dx / d) * 0.7;
    const nz = a.z + (dz / d) * 0.7;
    for (const car of Bodies.carsNear(a.x, a.z, 7)) {
      if (car.parked) continue;
      if (inCar(nx, nz, car, 0.3, 0) && !inCar(a.x, a.z, car, 0.3, 0)) return true;
    }
    return false;
  }

  /** Someone crossing a road: up to the kerb, waiting there, over, and back among the walkers */
  private cross(a: Agent, x: Xing, delta: number): void {
    const walk = (toX: number, toZ: number, pace: number): boolean => {
      const own = a.speed;
      a.speed = pace;
      const there = this.stepToward(a, toX, toZ, delta);
      a.speed = own;
      return there;
    };
    if (x.phase === 'kerb') {
      if (!walk(x.kx, x.kz, a.speed)) return;
      x.phase = 'wait';
      a.yaw = Math.atan2(x.tx - a.x, x.tz - a.z);
    }
    if (x.phase === 'wait') {
      x.look = (x.look ?? 0) - delta;
      if (x.look <= 0) {
        x.look = LOOK_EVERY;
        x.blocked = !this.mayCross(a, x);
      }
      if (!x.blocked) {
        x.phase = 'go';
        x.look = 0;
        this.crossers.add(a);
      } else {
        x.waited += delta;
        if (x.waited < x.patience) return;
        // Tired of waiting: back the way they came
        x.back = true;
        x.phase = 'settle';
        x.sx = x.bx;
        x.sz = x.bz;
        this.gaveUp += 1;
      }
    }
    if (x.phase === 'go') {
      x.look = (x.look ?? 0) - delta;
      if (x.look <= 0) {
        x.look = LOOK_EVERY;
        x.blocked = this.stepBlocked(a, x);
      }
      if (x.blocked) return;
      if (!walk(x.tx, x.tz, x.pace)) return;
      this.crossers.delete(a);
      this.crossed += 1;
      x.phase = 'settle';
    }
    if (!walk(x.sx, x.sz, a.speed)) return;
    a.xing = undefined;
    a.crossCool = 50 + this.rand() * 40;
    if (x.back) {
      a.dir = -a.dir;
    } else if (x.then) {
      a.run = x.then.run;
      a.min = x.then.min;
      a.max = x.then.max;
    }
    a.yaw = a.axis === 'z' ? (a.dir > 0 ? 0 : Math.PI) : a.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
  }

  // =========================================================================
  // THE DAY (stage 3)
  // =========================================================================
  /**
   * The city's doors are known: build the pavement network, find each door's place on it, and give
   * the walkers their lives (a role, a home, a workplace, a day). `hoursOf` gives the hours a door
   * keeps (null when it has no room behind it: its kind's hours are used).
   */
  public giveLives(
    cityId: string,
    doors: ReadonlyArray<PlaceInput>,
    hoursOf?: (id: string) => OpeningHours | undefined | null,
    clear?: (x1: number, z1: number, x2: number, z2: number) => boolean,
    traffic?: (x1: number, z1: number, x2: number, z2: number) => boolean,
    /** A city's roadside stalls, where its crowd has no traders of its own at them (Abuja, Port Harcourt) */
    stalls?: readonly StallSpot[]
  ): void {
    const profile = PROFILES[cityId] ?? PROFILES.lagos;
    this.wardrobe.setCity(cityId);
    // Their jobs are known from now on: everyone is dressed again for who they are (under the loading screen)
    this.wardrobe.reset();
    if (stalls?.length) {
      this.stallSpots = [...stalls];
      this.stallUp = stalls.map(() => true);
    }
    this.profile = profile;
    const net = new WalkNetwork({ runs: this.runs, links: this.links, avenue: this.plan.avenue, gaps: this.plan.gaps ?? [], zebras: this.plan.zebras ?? [], clear, traffic });
    const places: Array<Omit<Place, 'node'>> = [];
    const seen = new Set<string>();
    for (const d of doors) {
      const kind = kindOf(d.name, d.category);
      // One place per door (the same door can be listed twice)
      const key = `${Math.round(d.x)},${Math.round(d.z)}`;
      if (!kind || seen.has(key)) continue;
      seen.add(key);
      // The door's own hours if it has a room behind it (undefined: never shut), else its kind's
      const own = d.hours !== undefined ? d.hours : hoursOf ? hoursOf(d.id) : null;
      const hours = own === null ? hoursOfKind(kind, d.name) : own;
      if (net.addPlace(d.x, d.z, places.length)) places.push({ id: d.id, name: d.name, kind, x: d.x, z: d.z, hours });
    }
    // The umbrella stalls, each kept by the trader standing behind it
    const stallPlace: number[] = [];
    this.stallSpots.forEach((spot, i) => {
      const fx = Math.sin(spot.yaw);
      const fz = Math.cos(spot.yaw);
      const x = spot.x - fx * 0.75;
      const z = spot.z - fz * 0.75;
      stallPlace[i] = -1;
      if (!net.addPlace(x, z, places.length)) return;
      stallPlace[i] = places.length;
      // Its hours: what it sells, in this city (the one record of stall hours)
      const sells = spot.sells ?? 'goods';
      const hours = STALL_HOURS[cityId]?.[sells] ?? hoursOfKind('stall', '');
      const name = sells === 'suya' ? 'Suya spot' : sells === 'food' ? 'Roadside food' : 'Roadside stall';
      places.push({ id: `stall-${i}`, name, kind: sells === 'goods' ? 'stall' : 'foodstall', sells, x, z, hours, stall: i, yaw: spot.yaw, front: { x: spot.x + fx * 0.95, z: spot.z + fz * 0.95 } });
    });
    const nodes = net.finish();
    this.network = net;
    // Street walkers who reach the end of their pavement may go on over the side road, as the
    // network now does (Abuja's and Port Harcourt's already could; Lagos's gain it here)
    for (const r of net.sideRoads) {
      if (!this.links[r.a].up) this.links[r.a].up = { run: r.b, c: r.c };
      if (!this.links[r.b].down) this.links[r.b].down = { run: r.a, c: r.c };
    }
    this.places = places.map((p, i) => ({ ...p, node: nodes.get(i)! }));
    if (!net.homes.length) return;

    const taken = new Set<number>(stallPlace.filter((p) => p >= 0));
    // The edges of the map each place can be walked to from (worked out once a place)
    const homesFor = new Map<number, number[]>();
    const homesOf = (node: number): number[] => {
      let list = homesFor.get(node);
      if (!list) {
        list = net.homes.filter((h) => net.reaches(h, node));
        homesFor.set(node, list);
      }
      return list;
    };
    const reachable = (node: number) => homesOf(node).length > 0;
    for (const a of this.agents) {
      let role: Role | null = null;
      let work = -1;
      if (a.stall !== undefined && stallPlace[a.stall] >= 0) {
        role = 'trader';
        work = stallPlace[a.stall];
      } else if (a.mode === 'walk' && a.stop === undefined && !a.roam) {
        role = a.errand ? 'idler' : roleOf(a.id, profile);
      }
      if (!role) continue;
      // Their workplace first (one that some edge of the map can be walked from), then a home that reaches it
      const homes = net.homes;
      if (COMMUTER.has(role) && work < 0) {
        work = workplaceOf(a.id, role, this.places, reachable, taken);
        if (work < 0) role = 'idler';
      }
      let home = homes[Math.floor(hash01(a.id, 9) * homes.length)];
      if (work >= 0) {
        const ways = homesOf(this.places[work].node);
        if (!ways.length) {
          role = 'idler';
          work = -1;
        } else home = ways[Math.floor(hash01(a.id, 9) * ways.length)];
      }
      a.life = {
        role, work, home, plan: [], day: -1, step: -2, nextAt: -Infinity, state: COMMUTER.has(role) ? 'home' : 'stroll',
        node: home, goal: home, then: 'home', place: -1, wx: a.x, wz: a.z, wnode: -1,
        lane: 0.25 + hash01(a.id, 11) * 0.7,
        own: COMMUTER.has(role) ? undefined : { x: a.x, z: a.z, axis: a.axis, min: a.min, max: a.max, main: a.onMainWalk, run: a.run },
        ownNode: COMMUTER.has(role) ? -1 : net.nearest(a.x, a.z),
      };
    }
    // A stall with no trader of its own is kept by one of the street's people: a trader by role if
    // one is free, else someone who walked the streets (nobody is added to the crowd for it)
    const kept = new Set<number>();
    for (const a of this.agents) if (a.life && a.life.work >= 0 && this.places[a.life.work].stall !== undefined) kept.add(a.life.work);
    const spare = this.agents.filter((a) => a.life && a.stall === undefined && (a.life.work < 0 || this.places[a.life.work].stall === undefined));
    spare.sort((p, q) => Number(q.life!.role === 'trader') - Number(p.life!.role === 'trader') || hash01(p.id, 12) - hash01(q.id, 12));
    this.places.forEach((p, i) => {
      if (p.stall === undefined || kept.has(i)) return;
      const ways = homesOf(p.node);
      const a = spare.find((s) => ways.length && (s.life!.role === 'trader' || s.life!.role === 'idler' || s.life!.role === 'hawker'));
      if (!a || !ways.length) return;
      spare.splice(spare.indexOf(a), 1);
      const l = a.life!;
      l.role = 'trader';
      l.work = i;
      l.home = ways[Math.floor(hash01(a.id, 9) * ways.length)];
      l.state = 'home';
      l.own = undefined;
      l.ownNode = -1;
      kept.add(i);
    });
    this.queues = this.stallSpots.map(() => []);
    // A kept stall is packed away until its trader comes and puts it up
    stallPlace.forEach((p, i) => {
      if (p < 0) return;
      this.stallUp[i] = false;
      this.onStall?.(i, false);
    });
    // Everyone where their day has them, from the start
    if (this.hour >= 0) for (const a of this.agents) if (a.life) this.keepDay(a, true);
  }

  /**
   * The game's clock, each frame. A jump (sleeping, the hour set, arriving from another city) puts
   * everyone straight where their day has them at the new hour, instead of walking a stale route.
   */
  public setClock(hour: number, day: number, frameDelta = 0): void {
    const was = this.hour;
    const wasDay = this.day;
    this.hour = hour;
    this.day = day;
    if (!this.network) return;
    const passed = (day - wasDay) * 24 + (hour - was);
    if (was < 0 || passed < -0.01 || passed > 0.25) {
      for (const a of this.agents) if (a.life) this.keepDay(a, true);
      return;
    }
    if (frameDelta > 0 && passed > 0) {
      // Game seconds per real second, smoothed: 1 on Lagos time
      const rate = (passed * 3600) / frameDelta;
      this.clockRate += (Math.min(400, Math.max(1, rate)) - this.clockRate) * Math.min(1, frameDelta * 2);
    }
  }

  /** Is this person in the street, at this hour, on their plan? Brings their day up to the hour. */
  private keepDay(a: Agent, jump: boolean): void {
    const l = a.life!;
    if (l.day !== this.day) {
      const today = calendar.weekday();
      const before = today === null ? null : (today + 6) % 7;
      // Yesterday's plan as it was (or as it would have been, after a jump in the clock)
      const yesterday = l.day === this.day - 1 && l.plan.length ? l.plan : this.planFor(a, l, this.day - 1, before);
      // Whatever it had them doing at midnight, and anything it had for after, carry on into today
      let atMidnight = -1;
      for (let k = 0; k < yesterday.length; k++) if (yesterday[k].at < 24) atMidnight = k;
      const carried = yesterday.filter((st, k) => k === atMidnight || st.at >= 24).map((st) => ({ ...st, at: st.at - 24 }));
      l.day = this.day;
      l.plan = [...carried, ...this.planFor(a, l, this.day, today)];
      l.step = -2;
    }
    let want = -1;
    for (let k = 0; k < l.plan.length; k++) if (l.plan[k].at <= this.hour) want = k;
    l.nextAt = want + 1 < l.plan.length ? l.plan[want + 1].at : Infinity;
    if (want === l.step) return;
    const step: Step = want >= 0 ? l.plan[want] : { at: 0, kind: 'home' };
    const placeIndex = step.place ?? -1;
    const place = placeIndex >= 0 ? this.places[placeIndex] : undefined;

    if (!COMMUTER.has(l.role)) {
      const busy = l.state === 'going' || l.state === 'in' || l.state === 'buy' || l.state === 'hang' || l.state === 'eat';
      // An errand, or the evening out: from their pavement (or the last place) to a shop, a stall, a buka or a bar
      if ((step.kind === 'in' || step.kind === 'buy' || step.kind === 'hang') && place) {
        l.step = want;
        if (jump || l.state === 'home') {
          if (jump) {
            this.placeAt(a, l, step.kind, placeIndex, step.at);
            this.stillOnTheWay(a, l, want, step.kind, placeIndex);
          }
          return;
        }
        // Shut now, or its trader gone: the errand is let go
        if (!this.openAt(place, this.hour) || (place.stall !== undefined && !this.stallUp[place.stall])) return;
        this.visits += 1;
        this.setOff(a, l, place.node, step.kind, placeIndex);
        return;
      }
      // Back from an errand: to their own pavement, and on along it
      if (busy && !jump) {
        l.step = want;
        if (l.ownNode >= 0) this.setOff(a, l, l.ownNode, 'stroll', -1);
        return;
      }
      // A street walker steps out of (or back into) the crowd only where nobody is looking at them
      const out = step.kind === 'stroll';
      if (out === (l.state === 'stroll') && !busy) {
        l.step = want;
        return;
      }
      if (!jump && this.lastSeen.has(a)) return;
      l.step = want;
      this.leaveCounter(a, l);
      a.xing = undefined;
      this.crossers.delete(a);
      l.state = out ? 'stroll' : 'home';
      if (out) this.backOnPavement(a, l);
      return;
    }

    l.step = want;
    if (jump) {
      const kind = step.kind === 'in' || step.kind === 'pitch' || step.kind === 'buy' || step.kind === 'hang' ? step.kind : 'home';
      this.placeAt(a, l, kind, placeIndex, step.at);
      // Set out only minutes ago: still on the way, part-way along their route
      if (want >= 0) this.stillOnTheWay(a, l, want, kind, placeIndex);
      return;
    }
    const elsewhere = !!place && placeIndex !== l.work;
    // Back at work already (a quick errand that ended early): nothing to do
    if (!elsewhere && step.kind === 'in' && l.state === 'in' && l.place === placeIndex) return;
    if (elsewhere && step.kind !== 'pitch') this.visits += 1;
    // Their work is shut when they would set out for it: they stay where they are (at home)
    if (place && !elsewhere && step.kind === 'in' && !this.openAt(place, this.hour) && !this.openAt(place, this.hour + 1.5)) return;
    // Off they go: from home, out of the door, or away from the stall. A place to eat or drink
    // that is shut now is not gone to: home instead.
    const goHome = step.kind === 'home' || !place || (elsewhere && !this.openAt(place, this.hour));
    if (goHome && l.state === 'home') return;
    const then: Life['then'] = step.kind === 'pitch' ? 'pitch' : step.kind === 'buy' ? 'buy' : step.kind === 'hang' ? 'hang' : 'in';
    this.setOff(a, l, goHome ? l.home : place!.node, goHome ? 'home' : then, goHome ? -1 : placeIndex);
  }

  /**
   * How this person chooses where to eat or shop: a place of the kinds wanted, open for the whole
   * visit, that they can walk to from where they are (work, or their own pavement); one of the
   * nearest few, the same one on the same day.
   */
  /** Someone's plan for a day (and that day of the week) */
  private planFor(a: Agent, l: Life, day: number, weekday: number | null): Step[] {
    return planDay(a.id, l.role, this.profile!, l.work >= 0 ? this.places[l.work] : undefined, l.work, weekday, this.pickerFor(a, l, day, weekday), this.places);
  }

  /**
   * How many have chosen each stall for each half hour of the day (when they planned their day): a
   * stall serves a handful at a time, so once it is spoken for, the next person picks somewhere else.
   */
  private bookings = new Map<string, number>();
  private bookedDay = -1;
  private static readonly STALL_PER_HALF_HOUR = 6;

  private pickerFor(a: Agent, l: Life, day: number, weekday: number | null): PlacePicker {
    const net = this.network!;
    if (this.bookedDay !== day) {
      this.bookings.clear();
      this.bookedDay = day;
    }
    const from = l.work >= 0 ? this.places[l.work].node : l.ownNode >= 0 ? l.ownNode : l.home;
    const at = net.nodes[from];
    return (groups: readonly PlaceKind[][], hour: number, stay: number, salt: number) => {
      for (const kinds of groups) {
        const near: Array<{ i: number; d: number }> = [];
        this.places.forEach((p, i) => {
          if (i === l.work || !kinds.includes(p.kind)) return;
          if (p.stall !== undefined && (this.bookings.get(`${i}:${Math.floor(hour * 2)}`) ?? 0) >= CityPopulation.STALL_PER_HALF_HOUR) return;
          if (!this.openAt(p, hour, weekday) || !this.openAt(p, hour + stay, weekday) || !this.openAt(p, hour + stay / 2, weekday)) return;
          if (!net.reaches(from, p.node)) return;
          near.push({ i, d: Math.hypot(p.x - at.x, p.z - at.z) });
        });
        if (!near.length) continue;
        near.sort((p, q) => p.d - q.d);
        // One of the nearest six: not always the very nearest (a favourite buka may be over the road)
        const few = near.slice(0, 6);
        const chosen = few[Math.floor(hash01(a.id, salt + day * 7) * few.length)].i;
        if (this.places[chosen].stall !== undefined) {
          const key = `${chosen}:${Math.floor(hour * 2)}`;
          this.bookings.set(key, (this.bookings.get(key) ?? 0) + 1);
        }
        return chosen;
      }
      return -1;
    };
  }

  /** A street walker back on their own pavement, pacing it as before */
  private backOnPavement(a: Agent, l: Life): void {
    const own = l.own;
    if (!own) return;
    a.axis = own.axis;
    a.min = own.min;
    a.max = own.max;
    a.onMainWalk = own.main;
    a.run = own.run;
    a.mode = 'walk';
    // Onto the pavement's line, where along it they now are
    if (own.axis === 'z') {
      a.x = own.x;
      a.z = Math.min(own.max, Math.max(own.min, a.z));
    } else {
      a.z = own.z;
      a.x = Math.min(own.max, Math.max(own.min, a.x));
    }
  }

  /** Leaving a stall's counter */
  private leaveCounter(a: Agent, l: Life): void {
    if (l.state !== 'buy') return;
    const stall = this.places[l.place]?.stall;
    if (stall === undefined) return;
    const q = this.queues[stall];
    const at = q ? q.indexOf(a) : -1;
    if (at >= 0) q.splice(at, 1);
  }

  /** At a stall: into its queue (the front of it is at the counter), to wait to be served */
  private atCounter(a: Agent, l: Life, place: Place): void {
    const stall = place.stall ?? 0;
    const q = (this.queues[stall] ??= []);
    if (!q.includes(a)) q.push(a);
    this.longestQueue = Math.max(this.longestQueue, q.length);
    l.state = 'buy';
    // Ordering, a word with the trader, paying: half a minute or so once it is their turn
    l.serve = 20 + hash01(a.id, 60 + this.served) * 30;
    const slot = this.queueSlot(place, q.indexOf(a));
    a.x = slot.x;
    a.z = slot.z;
    a.yaw = (place.yaw ?? 0) + Math.PI;
    a.mode = q.indexOf(a) === 0 ? 'talk' : 'idle';
  }

  /** Served at a food stall or a suya spot: a little way off to the side, eating, facing the stall, for ten minutes or so */
  private eatBy(a: Agent, l: Life, place: Place, left = 600 + hash01(a.id, 61) * 600): void {
    const yaw = place.yaw ?? 0;
    const f = place.front ?? place;
    // The nearest spot that nobody else is standing in: out to either side of the counter, then a second row
    const taken = this.agents.filter((o) => o !== a && (o.life?.state === 'eat' || o.life?.state === 'buy') && Math.abs((o.life.spot ?? o).x - f.x) < 6 && Math.abs((o.life.spot ?? o).z - f.z) < 6).map((o) => o.life!.spot ?? o);
    const first = a.id % 2;
    let [x, z] = [f.x, f.z];
    for (let k = 0; k < 16; k++) {
      const side = ((k + first) % 2 ? 1 : -1) * (1.35 + (Math.floor(k / 2) % 5) * 0.72);
      const out = 0.25 + ((k >> 1) % 2) * 0.4 + (k >= 10 ? 0.85 : 0);
      x = f.x + Math.cos(yaw) * side + Math.sin(yaw) * out;
      z = f.z - Math.sin(yaw) * side + Math.cos(yaw) * out;
      if (!taken.some((o) => Math.hypot(o.x - x, o.z - z) < 0.62)) break;
    }
    l.spot = { x, z };
    // (nobody looking, they are simply there)
    if (!this.nowSeen) [a.x, a.z] = [x, z];
    a.yaw = Math.atan2(f.x - a.x, f.z - a.z);
    a.mode = 'talk';
    l.state = 'eat';
    l.eat = left;
    l.place = this.places.indexOf(place);
  }

  /** Eating: when the food is finished, on their way (back to their pavement, to work, or home) */
  private eating(a: Agent, l: Life, delta: number): void {
    // Over to where they will eat it, plate in hand, then round to face the stall
    if (l.spot) {
      const [dx, dz] = [l.spot.x - a.x, l.spot.z - a.z];
      const d = Math.hypot(dx, dz);
      if (d > 0.06) {
        const step = Math.min(d, 1.1 * delta);
        a.x += (dx / d) * step;
        a.z += (dz / d) * step;
        a.mode = 'walk';
        a.yaw = Math.atan2(dx, dz);
      } else if (a.mode === 'walk') {
        const f = this.places[l.place]?.front ?? this.places[l.place];
        a.mode = 'talk';
        if (f) a.yaw = Math.atan2(f.x - a.x, f.z - a.z);
      }
    }
    l.eat = (l.eat ?? 0) - delta * (this.nowSeen ? 1 : Math.min(this.clockRate, 60));
    if (l.eat > 0) return;
    l.eat = undefined;
    l.spot = undefined;
    this.moveOn(a, l);
  }

  /** Done at a stall before their plan's step is over: on to what comes next, as they would */
  private moveOn(a: Agent, l: Life): void {
    if (l.own && l.ownNode >= 0) this.setOff(a, l, l.ownNode, 'stroll', -1);
    else if (l.work >= 0 && l.place !== l.work && this.openAt(this.places[l.work], this.hour)) this.setOff(a, l, this.places[l.work].node, 'in', l.work);
    else this.setOff(a, l, l.home, 'home', -1);
  }

  /** Where the n-th in a stall's queue stands: the first at the counter, the rest behind, a little to the side */
  private queueSlot(place: Place, n: number): { x: number; z: number } {
    const yaw = place.yaw ?? 0;
    const f = place.front ?? place;
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    // (a long queue turns the corner and goes on along the pavement, never two in one place)
    const back = Math.min(n, 3) * 0.75;
    const side = n === 0 ? 0 : n > 3 ? 0.35 + (n - 3) * 0.7 : n % 2 ? 0.35 : -0.15;
    return { x: f.x + fx * back + Math.cos(yaw) * side, z: f.z + fz * back - Math.sin(yaw) * side };
  }

  /**
   * Someone at a stall, each turn: shuffling up as the queue moves, waiting, being served at the
   * front, then away. From a food stall or a suya spot they step aside and eat there till it is time
   * to go; from a goods stall they go straight on their way.
   */
  private atStall(a: Agent, l: Life, delta: number): void {
    const place = this.places[l.place];
    const stall = place?.stall;
    if (stall === undefined) return;
    const q = (this.queues[stall] ??= []);
    let n = q.indexOf(a);
    if (n < 0) {
      q.push(a);
      n = q.length - 1;
    }
    const slot = this.queueSlot(place, n);
    // Up to their place in the queue, a step at a time
    const dx = slot.x - a.x;
    const dz = slot.z - a.z;
    const d = Math.hypot(dx, dz);
    if (d > 0.05) {
      const step = Math.min(d, 1.1 * delta);
      a.x += (dx / d) * step;
      a.z += (dz / d) * step;
    }
    a.yaw = (place.yaw ?? 0) + Math.PI;
    if (n > 0) {
      a.mode = d > 0.25 ? 'walk' : 'idle';
      return;
    }
    // At the counter: being served
    a.mode = 'talk';
    if (d > 0.3) return;
    l.serve = (l.serve ?? 30) - delta * (this.nowSeen ? 1 : Math.min(this.clockRate, 60));
    if (l.serve > 0) return;
    q.shift();
    this.served += 1;
    l.serve = undefined;
    if (place.sells === 'food' || place.sells === 'suya') {
      this.eatBy(a, l, place);
      return;
    }
    // Bought what they came for: on their way
    this.moveOn(a, l);
  }

  /** Is the place open at this hour? */
  private openAt(place: Place, hour: number, weekday: number | null = this.weekdayNow()): boolean {
    const h = place.hours;
    if (!h) return true;
    // Hours past midnight belong to the next day (and before it, to the day before)
    let t = hour;
    let day = weekday;
    while (t >= 24) {
      t -= 24;
      day = day === null ? null : (day + 1) % 7;
    }
    while (t < 0) {
      t += 24;
      day = day === null ? null : (day + 6) % 7;
    }
    return isOpen(h, t, day);
  }

  /**
   * After a jump in the clock: someone whose step began only minutes ago is still walking it. They
   * are put where their pace would have taken them along the route from where the step before left them.
   */
  private stillOnTheWay(a: Agent, l: Life, want: number, kind: 'home' | 'in' | 'pitch' | 'buy' | 'hang', placeIndex: number): void {
    const net = this.network!;
    const prev = want > 0 ? l.plan[want - 1] : undefined;
    const fromNode = !prev || prev.kind === 'home' ? l.home : prev.kind === 'stroll' ? l.ownNode : prev.place !== undefined ? this.places[prev.place].node : -1;
    const toNode = kind === 'home' ? l.home : placeIndex >= 0 ? this.places[placeIndex].node : -1;
    if (fromNode < 0 || toNode < 0 || fromNode === toNode) return;
    // How far they have come: the real seconds since they set out, at their pace (which, where the
    // player cannot see them, keeps up with a fast clock: see walkRoute)
    const rate = Math.max(1, this.clockRate);
    let metres = ((this.hour - l.plan[want].at) * 3600 * a.speed * Math.min(rate, 60)) / rate;
    if (metres <= 0) return;
    let node = fromNode;
    for (let hops = 0; hops < 400; hops++) {
      const e = net.step(node, toNode);
      if (e < 0) return;
      const next = net.other(e, node);
      const len = net.edges[e].len;
      if (metres < len) {
        const p = net.nodes[node];
        const q = net.nodes[next];
        // Never left standing in a road: at its kerb instead, to cross it as anyone does
        const road = !!net.edges[e].c;
        const f = road ? 0 : metres / len;
        // Back out of where placeAt put them, and onto the pavement
        this.leavePitch(l);
        this.leaveCounter(a, l);
        a.x = p.x + (q.x - p.x) * f;
        a.z = p.z + (q.z - p.z) * f;
        a.mode = 'walk';
        l.state = 'going';
        l.node = node;
        l.goal = toNode;
        l.then = kind === 'home' ? 'home' : kind;
        if (kind !== 'home') l.place = placeIndex;
        l.wx = road ? p.x : q.x;
        l.wz = road ? p.z : q.z;
        l.wnode = road ? node : next;
        a.onMainWalk = p.main && q.main;
        return;
      }
      metres -= len;
      node = next;
    }
  }

  /** The day of the week, read once a frame (the game's calendar makes a date each time it is asked) */
  private weekdayCache: number | null = null;
  private weekdayFrame = -1;
  /** Nobody is seen changing clothes: within this distance (squared, metres) a change waits */
  public static HOLD_CHANGE2 = 45 * 45;

  /** What this person is wearing now (their wardrobe, the hour, the day and the weather) */
  private dressOf(a: Agent, variant: Variant, hold: boolean, holdHat = hold): WardrobeEntry {
    return this.wardrobe.dress(a.id, () => this.personOf(a, variant), this.hour < 0 ? 12 : this.hour, this.day, this.weekdayNow(), CityPopulation.weather, hold, holdHat);
  }

  /** Who a person is, for their wardrobe: their body, occupation, and the districts they live and work in */
  public personOf(a: Agent, variant: Variant): CrowdPerson {
    const l = a.life;
    const work = l && l.work >= 0 ? this.places[l.work] : undefined;
    const occupation = occupationFor(l?.role, work?.kind, hash01(a.id, 41));
    const city = this.wardrobe.city;
    // Their own streets are where they were placed; a commuter's work clothes follow where they work
    const home = fashionAt(city, a.sx ?? a.x, a.sz ?? a.z);
    const at = work ? fashionAt(city, work.x, work.z) : home;
    const hair = hash01(a.id, 43);
    return {
      gender: variant.look.gender === 'female' ? 'female' : 'male',
      occupation,
      home: home.fashion,
      work: fashionOfWorkplace(work?.kind, at.fashion),
      homeDistrict: home.district,
      workDistrict: at.district,
      skinTone: SKIN_TONES[Math.floor(hash01(a.id, 42) * SKIN_TONES.length)],
      hairColor: hair < 0.92 ? '#0b0908' : hair < 0.97 ? '#5a3418' : '#b08d57',
      important: !!work && (occupation === 'market_trader' || occupation === 'shopkeeper' || occupation === 'security'),
      works: (OCCUPATIONS[occupation]?.workdays.length ?? 0) > 0,
    };
  }

  private weekdayNow(): number | null {
    if (this.weekdayFrame !== this.tick) {
      this.weekdayFrame = this.tick;
      this.weekdayCache = calendar.weekday();
    }
    return this.weekdayCache;
  }

  /** Who was drawn last frame (a street walker does not vanish or appear in front of the player) */
  private readonly lastSeen = new Set<Agent>();

  /** Straight to where their day has them (after a jump in the clock) */
  private placeAt(a: Agent, l: Life, kind: 'home' | 'in' | 'pitch' | 'buy' | 'hang', placeIndex: number, since = this.hour): void {
    this.leavePitch(l);
    this.leaveCounter(a, l);
    a.xing = undefined;
    this.crossers.delete(a);
    const place = placeIndex >= 0 ? this.places[placeIndex] : undefined;
    if (kind === 'home' || !place || ((kind === 'in' || kind === 'hang') && !this.openAt(place, this.hour))) {
      l.state = 'home';
      l.node = l.home;
      return;
    }
    l.node = place.node;
    l.place = placeIndex;
    a.x = place.x;
    a.z = place.z;
    if (kind === 'in') {
      l.state = 'in';
      return;
    }
    if (kind === 'buy') {
      // Came to the stall more than a minute or two ago: served by now. Eating beside a food stall or
      // a suya spot; gone on their way from a goods stall.
      const rate = Math.max(1, this.clockRate);
      const seconds = ((this.hour - since) * 3600 * Math.min(rate, 60)) / rate;
      if (seconds < 100 || place.stall === undefined) {
        this.atCounter(a, l, place);
        return;
      }
      if ((place.sells === 'food' || place.sells === 'suya') && seconds < 1300) {
        this.eatBy(a, l, place, Math.max(30, 1300 - seconds));
        return;
      }
      l.state = l.own ? 'stroll' : 'home';
      if (l.own) {
        if (l.ownNode >= 0) {
          const n = this.network!.nodes[l.ownNode];
          a.x = n.x;
          a.z = n.z;
        }
        this.backOnPavement(a, l);
      } else if (l.work >= 0 && this.openAt(this.places[l.work], this.hour)) {
        l.state = 'in';
        l.place = l.work;
      }
      return;
    }
    if (kind === 'hang') {
      this.outside(a, l, place);
      return;
    }
    this.atPitch(a, l, place);
  }

  /**
   * Standing about outside a buka or a bar of an evening, with whoever else is there: beside the
   * door, a little to one side or the other (not in the doorway), on the pavement it opens onto.
   */
  private outside(a: Agent, l: Life, place: Place): void {
    const n = this.network!.nodes[place.node];
    const vx = place.x - n.x;
    const vz = place.z - n.z;
    const d = Math.hypot(vx, vz) || 1;
    // Along the pavement, and out from the door toward the kerb a little
    const ax = -vz / d;
    const az = vx / d;
    const along = ((a.id % 5) - 2) * 0.75 + (a.id % 2 ? 0.9 : -0.9);
    a.x = n.x + vx * 0.55 + ax * along;
    a.z = n.z + vz * 0.55 + az * along;
    // Facing the others, roughly toward the door
    a.yaw = Math.atan2(place.x - a.x, place.z - a.z) + ((a.id % 3) - 1) * 0.8;
    a.mode = 'talk';
    l.state = 'hang';
  }

  /** At their stall: it goes up */
  private atPitch(a: Agent, l: Life, place: Place): void {
    l.state = 'pitch';
    a.mode = 'idle';
    a.x = place.x;
    a.z = place.z;
    a.yaw = place.yaw ?? a.yaw;
    this.keepStall(place);
  }

  /** A stall is up while its trader is at it and it is within its hours (set out early, they wait to open) */
  private keepStall(place: Place): void {
    if (place.stall === undefined) return;
    const up = this.openAt(place, this.hour);
    if (this.stallUp[place.stall] === up) return;
    this.stallUp[place.stall] = up;
    this.onStall?.(place.stall, up);
  }

  /** Leaving their stall: it is packed away */
  private leavePitch(l: Life): void {
    if (l.state !== 'pitch') return;
    const place = this.places[l.place];
    if (place?.stall !== undefined) {
      this.stallUp[place.stall] = false;
      this.onStall?.(place.stall, false);
    }
  }

  /** Sets off for a node, and what they do when they get there */
  private setOff(a: Agent, l: Life, goal: number, then: Life['then'], placeIndex: number): void {
    const net = this.network!;
    this.leavePitch(l);
    this.leaveCounter(a, l);
    if (l.state === 'home') {
      // In from the edge of the map
      const n = net.nodes[l.home];
      a.x = n.x;
      a.z = n.z;
      l.node = l.home;
    } else if (l.state === 'stroll') {
      // Off their own pavement, from the nearest point of the network
      l.node = net.nearest(a.x, a.z);
    } else if (l.state !== 'going') {
      // Out of the door, or away from the stall, to the pavement it opens off
      const from = l.place >= 0 ? this.places[l.place] : undefined;
      l.node = from ? from.node : net.nearest(a.x, a.z);
    }
    if (l.state !== 'going') {
      const n = net.nodes[l.node];
      l.wx = n.x;
      l.wz = n.z;
      l.wnode = l.node;
    }
    l.goal = goal;
    l.then = then;
    if (then !== 'home' && then !== 'stroll') l.place = placeIndex;
    l.state = 'going';
    a.mode = 'walk';
    this.setOut += 1;
  }

  /** One stride along their route: to the next waypoint, then on to the next node, over roads where they must */
  private walkRoute(a: Agent, l: Life, delta: number): void {
    const net = this.network!;
    // Where the player cannot see them they keep the clock's pace (on the fast clock, an hour is 25 s)
    const pace = this.nowSeen ? 1 : Math.min(this.clockRate, 60);
    const own = a.speed;
    a.speed = own * pace;
    try {
      for (let hops = 0; hops < 4; hops++) {
        if (!this.stepToward(a, l.wx, l.wz, delta)) return;
        if (l.wnode < 0) {
          // At the door or the pitch
          this.arrive(a, l);
          return;
        }
        l.node = l.wnode;
        if (l.node === l.goal) {
          if (l.then === 'home') {
            this.arrive(a, l);
            return;
          }
          if (l.then === 'stroll') {
            // Back to their own pavement, the last few steps
            const own = l.own!;
            l.wx = own.axis === 'z' ? own.x : Math.min(own.max, Math.max(own.min, a.x));
            l.wz = own.axis === 'z' ? Math.min(own.max, Math.max(own.min, a.z)) : own.z;
            l.wnode = -1;
            continue;
          }
          const place = this.places[l.place];
          const to = l.then === 'buy' && place.front ? place.front : place;
          // (Standing about outside: they stop on the pavement short of the door)
          const n = net.nodes[l.node];
          const stop = l.then === 'hang' ? 0.5 : 1;
          l.wx = n.x + (to.x - n.x) * stop;
          l.wz = n.z + (to.z - n.z) * stop;
          l.wnode = -1;
          continue;
        }
        const e = net.step(l.node, l.goal);
        if (e < 0) {
          // No way on from here: home, out of sight
          l.state = 'home';
          return;
        }
        const edge = net.edges[e];
        const m = net.other(e, l.node);
        const to = net.nodes[m];
        const from = net.nodes[l.node];
        // Their own side of the pavement: walkers keep to one side, so the two ways pass each other
        const dx = to.x - from.x;
        const dz = to.z - from.z;
        const len = Math.hypot(dx, dz) || 1;
        const half = to.main && from.main ? Math.max(0.35, this.plan.avenue.walk / 2 - 0.9) : 0.35;
        const side = edge.c ? 0 : l.lane * half;
        l.wx = to.x + (dz / len) * side;
        l.wz = to.z - (dx / len) * side;
        l.wnode = m;
        a.onMainWalk = from.main && to.main;
        a.axis = Math.abs(dx) > Math.abs(dz) ? 'x' : 'z';
        a.dir = (a.axis === 'x' ? dx : dz) >= 0 ? 1 : -1;
        if (edge.c && this.nowInRange) {
          // Over a road: to the kerb, wait for the lights or a gap, across, and on (they do not give up)
          const near = edge.a === l.node ? edge.ka : edge.kb;
          const far = edge.a === l.node ? edge.kb : edge.ka;
          a.xing = {
            c: edge.c, phase: 'kerb', kx: near?.x ?? from.x, kz: near?.z ?? from.z, tx: far?.x ?? to.x, tz: far?.z ?? to.z,
            sx: to.x, sz: to.z, bx: from.x, bz: from.z, pace: Math.max(own, edge.c.kind === 'major' ? 1.7 : 1.35), waited: 0, patience: Infinity,
          };
          l.node = m;
          l.wx = to.x;
          l.wz = to.z;
          return;
        }
      }
    } finally {
      a.speed = own;
    }
  }

  /** Where they were going: in at the door, up at the stall, or home */
  private arrive(a: Agent, l: Life): void {
    this.arrived += 1;
    if (l.then === 'home') {
      l.state = 'home';
      l.node = l.home;
      return;
    }
    if (l.then === 'stroll') {
      l.state = 'stroll';
      this.backOnPavement(a, l);
      // Their day is looked at again (it may be time they went home)
      l.step = -3;
      l.nextAt = -Infinity;
      return;
    }
    const place = this.places[l.place];
    // Shut by the time they get there: back to work if that is open, else home (or their pavement)
    const queueTooLong = l.then === 'buy' && place.stall !== undefined && (this.queues[place.stall]?.length ?? 0) >= 4;
    if (queueTooLong || ((l.then === 'in' || l.then === 'buy' || l.then === 'hang') && (!this.openAt(place, this.hour) || (place.stall !== undefined && !this.stallUp[place.stall] && l.then === 'buy')))) {
      l.node = place.node;
      if (l.own && l.ownNode >= 0) this.setOff(a, l, l.ownNode, 'stroll', -1);
      else if (l.work >= 0 && l.place !== l.work && this.openAt(this.places[l.work], this.hour)) this.setOff(a, l, this.places[l.work].node, 'in', l.work);
      else this.setOff(a, l, l.home, 'home', -1);
      return;
    }
    if (l.then === 'pitch') this.atPitch(a, l, place);
    else if (l.then === 'buy') this.atCounter(a, l, place);
    else if (l.then === 'hang') this.outside(a, l, place);
    else l.state = 'in';
  }

  // =========================================================================
  // SIMULATION
  // =========================================================================
  public update(frameDelta: number, playerPos?: THREE.Vector3, frustum?: THREE.Frustum): void {
    const { base, limb, out, pos, quat, scl, euler, sphere } = this;
    for (const variant of this.variants) {
      variant.drawn = 0;
      variant.drawnFar = 0;
    }
    this.baked.begin();
    let shadowCount = 0;
    this.lastSeen.clear();
    this.owners.length = 0;
    // The time owed to each turn of those who are not moved every frame
    const tick = this.tick++;
    this.solidChecksLeft = CityPopulation.SOLID_CHECKS_PER_FRAME;
    if (playerPos) {
      this.solidFocusX = playerPos.x;
      this.solidFocusZ = playerPos.z;
    }
    // Near-camera walkers only — keeps kerb/crossing sims free while the player still sees avoidance
    const focusR = Math.max(this.nearDistance, 28);
    this.solidFocus2 = focusR * focusR;
    for (let k = 0; k < HIDDEN_EVERY; k++) this.owedHidden[k] += frameDelta;
    for (let k = 0; k < FAR_EVERY; k++) this.owedFar[k] += frameDelta;
    let moved = 0;
    let seenNow = 0;
    if (playerPos) this.keepRoadwalk(playerPos);
    const draw2 = this.drawDistance * this.drawDistance;
    const near2 = this.nearDistance * this.nearDistance;

    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i];
      const variant = this.variants[a.variant];
      if (!variant.body && !CityPopulation.PEOPLE_AS_MODELS) continue;

      // Who can be seen this frame: out at this hour, within range, and in the camera's view
      // A resident keeps their day: setting out, going in, coming home, at the hour their plan says
      const life = a.life;
      if (life && this.hour >= 0 && !a.down && !a.watch && !a.chat && a.gone === undefined) {
        if (life.day !== this.day || this.hour >= life.nextAt) this.keepDay(a, false);
        // Indoors or at home: nothing to move or draw
        if (life.state === 'home' || life.state === 'in') continue;
        // At their stall: serving while anyone is at the counter, waiting when nobody is; opening
        // up at its hour, packing away at closing
        if (life.state === 'pitch') {
          const pitch = this.places[life.place];
          if (pitch) this.keepStall(pitch);
          const stall = pitch?.stall;
          if (stall !== undefined) a.mode = (this.queues[stall]?.length ?? 0) > 0 ? 'talk' : 'idle';
        }
      }
      const abroadNow = this.isOut(a, i);
      let inRange = abroadNow;
      let seen = abroadNow;
      let far = false;
      if (abroadNow && playerPos) {
        const dx = a.x + (a.ox ?? 0) - playerPos.x;
        const dz = a.z + (a.oz ?? 0) - playerPos.z;
        const d2 = dx * dx + dz * dz;
        if (d2 > draw2) {
          inRange = false;
          seen = false;
        } else far = d2 > near2;
      }
      if (seen && frustum) {
        sphere.center.set(a.x + (a.ox ?? 0), 1, a.z + (a.oz ?? 0));
        if (!frustum.intersectsSphere(sphere)) seen = false;
      }
      // Seen, or stepping onto a bus: moved this frame. Anyone else, when their turn comes round.
      let delta = frameDelta;
      if (!seen && !a.boarding && a.xing?.phase !== 'go') {
        const every = inRange ? HIDDEN_EVERY : FAR_EVERY;
        const slot = i % every;
        if (slot !== tick % every) continue;
        delta = (inRange ? this.owedHidden : this.owedFar)[slot];
      }
      moved += 1;
      this.nowInRange = inRange;
      this.nowSeen = seen;

      // Limb rotations: [leftArm, rightArm, leftLeg, rightLeg] as (x, z) pairs
      let lax = 0, laz = 0, rax = 0, raz = 0, llx = 0, rlx = 0, bob = 0;

      if (a.away) {
        a.away = Math.max(0, a.away - delta);
        if (a.away > 0) continue;
        // Someone else turns up at the back of the queue
        const stop = BUS_STOPS[a.stop ?? 0];
        a.mode = 'idle';
        a.x = stop.side * (MAIN_ROAD.halfRoad + 0.9 + this.rand() * 0.8);
        a.z = stop.z - (5 + this.rand() * 3) * 0.85 * stop.side;
        a.yaw = stop.side < 0 ? Math.PI / 2 : -Math.PI / 2;
      }

      // Back from hospital: where they were, on their way again
      if (a.gone !== undefined) {
        a.gone -= delta;
        if (a.gone > 0) continue;
        a.gone = undefined;
      }

      if (a.down || a.watch) {
        // Knocked down, or come to look
        this.incidentStep(a, delta);
      } else if (a.chat) {
        this.chatStep(a, a.chat, delta);
      } else {
        // At a stall's counter or in its queue, or eating beside it
        if (a.life?.state === 'buy') this.atStall(a, a.life, delta);
        else if (a.life?.state === 'eat') this.eating(a, a.life, delta);
        if (a.boarding) {
          const dx = a.boarding.x - a.x;
          const dz = a.boarding.z - a.z;
          const d = Math.hypot(dx, dz);
          const step = BOARDING_SPEED * delta;
          if (d <= step) {
            const done = a.boarding.done;
            a.boarding = undefined;
            a.mode = 'idle';
            if (done()) {
              a.away = RIDER_AWAY;
              continue;
            }
          }
          a.x += (dx / d) * step;
          a.z += (dz / d) * step;
          a.yaw = Math.atan2(dx, dz);
          a.phase += delta * (BOARDING_SPEED / 1.35);
          const stride = Math.sin(a.phase * 8);
          llx = stride * 0.6;
          rlx = -stride * 0.6;
          lax = -stride * 0.5;
          rax = stride * 0.5;
          bob = Math.abs(stride) * 0.035;
        } else if (a.mode === 'walk') {
          // (a few steps up a queue, or aside to eat, are taken where those are worked out)
          if (a.life?.state === 'buy' || a.life?.state === 'eat') a.phase += delta;
          else if (this.advanceWalker(a, delta)) continue;
          if (a.xing?.phase === 'wait') {
            // Standing at the kerb, looking at the lights
            a.phase += delta;
            lax = Math.sin(a.phase * 2) * 0.03;
            rax = -lax;
          } else {
            // Per-walker cadence from speed + id (crowd no longer marches in lockstep)
            const cadence = 6.5 + (a.speed ?? 1.2) * 1.4 + (a.id % 5) * 0.35;
            const armAmp = 0.42 + (a.id % 3) * 0.08;
            const stride = Math.sin(a.phase * cadence);
            llx = stride * 0.6;
            rlx = -stride * 0.6;
            lax = -stride * armAmp;
            rax = stride * armAmp;
            bob = Math.abs(stride) * (0.028 + (a.speed ?? 1.2) * 0.008);
          }
        } else if (a.mode === 'talk') {
          a.phase += delta;
          const kind = a.id % 3;
          if (kind === 0) {
            // Animated haggling / storytelling
            lax = -0.4 + Math.sin(a.phase * 4) * 0.2;
            laz = -0.2;
            rax = -0.75 + Math.cos(a.phase * 3) * 0.25;
            raz = 0.25;
          } else if (kind === 1) {
            // Phone-to-ear pose (x/z only — instanced limbs have no Y channel)
            lax = -1.15;
            laz = 0.35;
            rax = Math.sin(a.phase * 1.5) * 0.05;
          } else {
            // Clapping / point while talking
            lax = -0.55 + Math.sin(a.phase * 5) * 0.35;
            rax = -0.55 + Math.cos(a.phase * 5) * 0.35;
            laz = -0.1;
            raz = 0.1;
          }
        } else {
          a.phase += delta;
          const kind = a.id % 4;
          if (kind === 0) {
            // Phone check
            lax = -0.95;
            laz = 0.4;
            rax = Math.sin(a.phase * 1.2) * 0.04;
          } else if (kind === 1) {
            // Weight shift
            lax = Math.sin(a.phase * 1.4) * 0.08;
            rax = -lax * 0.6;
            bob = Math.sin(a.phase * 0.9) * 0.012;
          } else if (kind === 2) {
            // Arms folded / wait
            lax = -0.35;
            laz = 0.45;
            rax = -0.35;
            raz = -0.45;
          } else {
            // Soft breath sway
            lax = Math.sin(a.phase * 2) * 0.03;
            rax = -lax;
          }
        }
      }

      // Those who are at home at this hour are not in the street
      if (!abroadNow) continue;
      if (!a.down && !a.watch && !a.chat) this.sidestep(a, delta);
      // Everyone keeps walking, but only pedestrians the camera can see are drawn
      if (!seen) continue;
      if (a.roam) this.roadUnder(a, a.roam, delta);
      seenNow += 1;
      this.lastSeen.add(a);
      const ax = a.x + (a.ox ?? 0);
      const az = a.z + (a.oz ?? 0);
      // What they wear now: a change of clothes waits while they are close in front of the player
      const pd2 = playerPos ? (ax - playerPos.x) ** 2 + (az - playerPos.z) ** 2 : Infinity;
      const model = this.models.has(a.id);
      const dress = this.dressOf(a, variant, model || pd2 < CityPopulation.HOLD_CHANGE2, model);
      // Knocked down or come to look: on whatever ground they are on, acting it out
      const scene = a.down || a.watch ? this.sceneOf(a) : null;
      const pet = this.withPets ? this.petOf(a) : null;
      if ((!far || a.down) && playerPos && !(pet && !a.down)) {
        const d2 = pd2;
        if (d2 < this.models.reach2 || a.down) {
          const ground0 = scene ? scene.y : a.roam ? a.roam.top : (a.onMainWalk && this.plan.gap(a.z)) || a.xing?.phase === 'go' ? 0.02 : Math.max(this.plan.avenue.top, this.groundAt === groundAt ? frontAt(ax, az) : 0);
          // The one knocked down is always among the full models: what happened to them is the point
          this.models.offer({ id: a.id, look: dress.look, lookKey: dress.key, x: ax, y: ground0, z: az, yaw: a.yaw, scale: a.scale, mode: scene ? scene.clip : a.mode, d2: a.down ? 0 : d2 });
        }
        if (this.models.has(a.id)) continue;
      }
      // Broad Street's sidewalk drops to road level where a side street cuts through
      const ground = scene ? scene.y : a.roam ? a.roam.top : (a.onMainWalk && this.plan.gap(a.z)) || a.xing?.phase === 'go' ? 0.02 : Math.max(this.plan.avenue.top, this.groundAt === groundAt ? frontAt(ax, az) : 0);

      // Drawn as the character model in less detail: the same person at every distance. Until the models
      // have loaded (the first moments, under the loading screen) nobody is drawn, never the old figures.
      if (CityPopulation.PEOPLE_AS_MODELS) {
        const walking = a.mode === 'walk' && a.xing?.phase !== 'wait';
        const doing: BakedMode = scene?.baked ?? (walking || a.boarding ? 'walk' : a.mode === 'talk' ? 'talk' : 'idle');
        // The arms of someone out with an animal hold the lead, or the cat
        const mode: BakedMode = !pet || scene ? doing : pet === 'arms' ? (doing === 'walk' ? 'carry' : 'carry_idle') : doing === 'walk' ? 'lead' : 'lead_idle';
        // One full stride of the walk clip for each 1.2 m walked (at their height), so the feet stay planted; else a slow cycle
        const cycle = doing === 'walk' ? (a.phase * 1.35) / (1.2 * a.scale) : a.phase / 3;
        if (pet) this.tellOwner(a, pet, ax, ground, az, dress.look.gender === 'female', scene ? null : mode, cycle);
        if (this.baked.draw(a.id, dress.look, dress.key, ax, ground, az, a.yaw, a.scale, mode, cycle) && this.shadows) {
          base.makeScale(a.scale, 1, a.scale);
          base.setPosition(ax, ground + 0.03, az);
          this.shadows.setMatrixAt(shadowCount++, base);
        }
        continue;
      }

      const slot = far ? variant.drawnFar++ : variant.drawn++;
      const bodyMesh = far ? variant.farBody! : variant.body!;
      const limbMeshes = far ? variant.farLimbs : variant.limbs;

      pos.set(ax, ground - variant.footY * a.scale + bob, az);
      quat.setFromAxisAngle(CityPopulation.UP, a.yaw);
      scl.setScalar(a.scale);
      base.compose(pos, quat, scl);
      bodyMesh.setMatrixAt(slot, base);

      const rx = this.limbX;
      const rz = this.limbZ;
      rx[0] = lax;
      rx[1] = rax;
      rx[2] = llx;
      rx[3] = rlx;
      rz[0] = laz;
      rz[1] = raz;
      for (let l = 0; l < 4; l++) {
        limb.makeRotationFromEuler(euler.set(rx[l], 0, rz[l]));
        limb.setPosition(variant.pivots[l]);
        out.multiplyMatrices(base, limb);
        limbMeshes[l].setMatrixAt(slot, out);
      }

      if (this.shadows) {
        base.makeScale(a.scale, 1, a.scale);
        base.setPosition(ax, ground + 0.03, az);
        this.shadows.setMatrixAt(shadowCount++, base);
      }
    }

    // Who is out on a carriageway now: the traffic stops for them
    let onRoad = 0;
    for (const a of this.crossers) {
      if (!this.isOut(a, a.id)) continue;
      const spot = this.onRoad[onRoad] ?? (this.onRoad[onRoad] = { x: 0, z: 0 });
      spot.x = a.x;
      spot.z = a.z;
      onRoad += 1;
    }
    // Someone lying in the road, and the people round them: the traffic stops short and waits
    for (const a of this.involved) {
      if (this.crossers.has(a) || !this.isOut(a, a.id)) continue;
      const spot = this.onRoad[onRoad] ?? (this.onRoad[onRoad] = { x: 0, z: 0 });
      spot.x = a.x;
      spot.z = a.z;
      onRoad += 1;
    }
    this.onRoad.length = onRoad;

    this.owedHidden[tick % HIDDEN_EVERY] = 0;
    this.owedFar[tick % FAR_EVERY] = 0;
    // The nearest few, as character models; everyone else in view in less detail
    this.models.sync(frameDelta);
    this.baked.end();
    this.movedNow = moved;
    this.seenNow = seenNow;

    // A mesh with nobody in it this frame is hidden, so it costs no draw call
    const settle = (mesh: THREE.InstancedMesh, count: number) => {
      mesh.count = count;
      mesh.visible = count > 0;
      if (count > 0) mesh.instanceMatrix.needsUpdate = true;
    };
    for (const variant of this.variants) {
      if (!variant.body) continue;
      settle(variant.body, variant.drawn);
      for (const mesh of variant.limbs) settle(mesh, variant.drawn);
      settle(variant.farBody!, variant.drawnFar);
      for (const mesh of variant.farLimbs) settle(mesh, variant.drawnFar);
    }
    if (this.shadows) {
      this.shadows.count = shadowCount;
      this.shadows.instanceMatrix.needsUpdate = true;
    }
  }

  // =========================================================================
  // STOPPED BY THE PLAYER, AND OUT WITH AN ANIMAL
  // =========================================================================
  /** Those within `reach` of the player who are free to stop and talk, nearest first */
  public passers(x: number, z: number, reach: number): Passer[] {
    const out: Passer[] = [];
    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i];
      const ax = a.x + (a.ox ?? 0), az = a.z + (a.oz ?? 0);
      if (Math.abs(ax - x) > reach || Math.abs(az - z) > reach) continue;
      if (!this.free(a) || !this.isOut(a, i) || !this.lastSeen.has(a)) continue;
      const dx = x - ax, dz = z - az, d = Math.hypot(dx, dz);
      if (d > reach) continue;
      const ahead = dx * Math.sin(a.yaw) + dz * Math.cos(a.yaw), side = Math.abs(dx * Math.cos(a.yaw) - dz * Math.sin(a.yaw));
      out.push({ id: a.id, x: ax, z: az, d, walking: a.mode === 'walk', inWay: a.mode === 'walk' && ahead > 0.2 && side < 0.75 });
    }
    return out.sort((p, q) => p.d - q.d);
  }

  /** Not in the middle of something: out on the road, at a counter, getting on a bus, hurt, or behind a stall */
  private free(a: Agent): boolean {
    if (a.down || a.watch || a.boarding || a.away || a.xing || a.gone !== undefined || a.stallOf !== undefined || a.errand?.phase === 'in') return false;
    const st = a.life?.state;
    return st !== 'pitch' && st !== 'buy' && st !== 'eat' && st !== 'in' && st !== 'home';
  }

  /** They stop where they are and turn to the player at (x, z). False: they cannot just now */
  public stopFor(id: number, x: number, z: number): boolean {
    const a = this.agents[id];
    if (!a) return false;
    if (a.chat) {
      a.chat.x = x;
      a.chat.z = z;
      if (a.chat.back) a.chat.back = 0;
      return true;
    }
    if (!this.free(a)) return false;
    // Where they have stepped to is where they stand
    a.chat = { x, z, say: 0, mode: a.mode, yaw: a.yaw, back: 0 };
    a.mode = 'idle';
    return true;
  }

  /** They speak for this long (their hands move with it), if they have stopped */
  public speak(id: number, seconds: number): void {
    const c = this.agents[id]?.chat;
    if (c) c.say = seconds;
  }

  /** The talk is over: they go back to what they were doing */
  public letGo(id: number): void {
    const a = this.agents[id];
    if (!a?.chat) return;
    a.chat.back = 0.55;
  }

  private endChat(a: Agent): void {
    if (!a.chat) return;
    a.mode = a.chat.mode;
    a.yaw = a.chat.yaw;
    a.chat = undefined;
  }

  private chatStep(a: Agent, c: Chat, delta: number): void {
    a.phase += delta;
    c.say = Math.max(0, c.say - delta);
    a.mode = c.say > 0 ? 'talk' : 'idle';
    const to = c.back ? c.yaw : Math.atan2(c.x - a.x - (a.ox ?? 0), c.z - a.z - (a.oz ?? 0));
    const turn = Math.atan2(Math.sin(to - a.yaw), Math.cos(to - a.yaw));
    a.yaw += THREE.MathUtils.clamp(turn, -delta * 5, delta * 5);
    if (c.back) {
      c.back = Math.max(0, c.back - delta);
      if (!c.back) this.endChat(a);
    }
  }

  /** Where they are now (their feet), whether still in the street, how tall, and whether they have stopped */
  public whereIs(id: number): { x: number; y: number; z: number; yaw: number; tall: number; stopped: boolean; pet: Pet | null } | null {
    const a = this.agents[id];
    if (!a || a.down || a.gone !== undefined || !this.isOut(a, id)) return null;
    const x = a.x + (a.ox ?? 0), z = a.z + (a.oz ?? 0);
    const y = a.roam ? a.roam.top : Math.max(this.plan.avenue.top, this.groundAt === groundAt ? frontAt(x, z) : 0);
    return { x, y, z, yaw: a.yaw, tall: 1.72 * a.scale, stopped: !!a.chat && !a.chat.back, pet: this.withPets ? this.petOf(a) : null };
  }

  /** Who they are, for what they say: the same every time they are met */
  public personAt(id: number): { person: CrowdPerson; look: HumanConfig; role: Role | null } | null {
    const a = this.agents[id];
    if (!a) return null;
    const variant = this.variants[a.variant];
    return { person: this.personOf(a, variant), look: variant.look, role: a.life?.role ?? null };
  }

  /**
   * The animal someone is out with: always the same one. More of those who live round quiet streets have
   * one; nobody at work, in a queue or on their way to a shop does.
   */
  private petOf(a: Agent): Pet | null {
    if (a.pet !== undefined) return a.pet;
    // (who they are is not settled until the city's doors are known)
    if (!this.network && !a.roam) return null;
    const role = a.life?.role;
    if (a.stall !== undefined || a.stallOf !== undefined || a.stop !== undefined || a.errand || (role && role !== 'idler' && role !== 'elder' && role !== 'owl')) return (a.pet = null);
    const sx = a.sx ?? a.x, sz = a.sz ?? a.z;
    const homes = !a.roam && (sz > 150 || Math.abs(sx) > 70);
    const [dog, cat, arms] = homes ? [0.2, 0.05, 0.07] : [0.11, 0.035, 0.06];
    const roll = hash01(a.id, 977);
    a.pet = roll < dog ? 'dog' : roll < dog + cat ? 'cat' : roll < dog + cat + arms ? 'arms' : null;
    // Nobody strides along with a cat
    if (a.pet) a.speed = Math.min(a.speed, a.pet === 'cat' ? 0.7 : a.pet === 'arms' ? 1.05 : 1.3);
    return a.pet;
  }

  private tellOwner(a: Agent, pet: Pet, x: number, y: number, z: number, female: boolean, mode: BakedMode | null, cycle: number): void {
    const o = this.ownerPool[this.owners.length] ?? (this.ownerPool[this.owners.length] = { id: 0, pet, x: 0, y: 0, z: 0, yaw: 0, scale: 1, female, mode, cycle: 0 });
    o.id = a.id;
    o.pet = pet;
    o.x = x;
    o.y = y;
    o.z = z;
    o.yaw = a.yaw;
    o.scale = a.scale;
    o.female = female;
    o.mode = mode;
    o.cycle = cycle;
    this.owners.push(o);
  }

  // =========================================================================
  // MAKING ROOM
  // =========================================================================
  /**
   * A walker who would bump into the player steps to the side and back again once past; someone
   * standing about leans out of the way. A step aside ordered by a horn is kept for a while.
   */
  private sidestep(a: Agent, delta: number): void {
    let tx = 0;
    let tz = 0;
    if (a.ft && a.ft > 0) {
      a.ft -= delta;
      tx = a.fx ?? 0;
      tz = a.fz ?? 0;
    } else {
      if (a.axis === 'z') {
        if (a.x > 9.5 && a.z > -27 && a.z < -19) tx -= 0.75; // Eko Commercial Bank
        else if (a.x < -9.5 && a.z > -8 && a.z < 0) tx += 0.75; // Everyday Supermarket
        else if (a.x < -9.5 && a.z > -60 && a.z < -52) tx += 0.75; // Chop Life Buka
      }
      // Everyone steps round the player, those walking to a bus door too
      for (const o of this.avoid) {
        const room = o.r + 0.22;
        if (a.mode === 'walk' && !a.boarding) {
          const ahead = (a.axis === 'z' ? o.z - a.z : o.x - a.x) * a.dir;
          if (ahead < -0.8 - o.r || ahead > 2.4 + o.r) continue;
          const lateral = a.axis === 'z' ? a.x - o.x : a.z - o.z;
          if (Math.abs(lateral) >= room) continue;
          const sign = Math.abs(lateral) > 0.05 ? Math.sign(lateral) : a.variant % 2 ? 1 : -1;
          const need = sign * room - lateral;
          if (a.axis === 'z') tx += need;
          else tz += need;
        } else {
          const dx = a.x - o.x;
          const dz = a.z - o.z;
          if (Math.abs(dx) > room || Math.abs(dz) > room) continue;
          const d = Math.hypot(dx, dz);
          if (d >= room) continue;
          const k = d > 1e-3 ? (room - d) / d : 1;
          tx += d > 1e-3 ? dx * k : room;
          tz += dz * k;
        }
      }
    }
    const ox = a.ox ?? 0;
    const oz = a.oz ?? 0;
    if (tx === 0 && tz === 0 && ox === 0 && oz === 0) return;
    const step = 2.6 * delta;
    a.ox = ox + THREE.MathUtils.clamp(tx - ox, -step, step);
    a.oz = oz + THREE.MathUtils.clamp(tz - oz, -step, step);
    // Leaning out of the way never swings them into the one they are making room for
    for (const o of this.avoid) {
      const bx = a.x + a.ox - o.x;
      const bz = a.z + a.oz - o.z;
      const d = Math.hypot(bx, bz);
      const gap = o.r + 0.3;
      if (d >= gap || d < 1e-3) continue;
      a.ox += (bx / d) * (gap - d);
      a.oz += (bz / d) * (gap - d);
    }
    if (Math.abs(a.ox) < 1e-3 && Math.abs(a.oz) < 1e-3 && !(a.ft && a.ft > 0)) a.ox = a.oz = 0;
  }

  /**
   * A horn: everyone standing in front of (x, z), in the direction (dirX, dirZ), within `range`
   * metres and in the vehicle's path, hurries to the side. Returns how many moved.
   */
  public scatter(x: number, z: number, dirX: number, dirZ: number, range: number, halfWidth = 1.4): number {
    const len = Math.hypot(dirX, dirZ) || 1;
    const fx = dirX / len;
    const fz = dirZ / len;
    // To the right of the direction of travel
    const px = fz;
    const pz = -fx;
    const clear = halfWidth + 1.1;
    let moved = 0;
    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i];
      if (a.away || a.boarding || !this.isOut(a, i)) continue;
      const rx = a.x + (a.ox ?? 0) - x;
      const rz = a.z + (a.oz ?? 0) - z;
      const ahead = rx * fx + rz * fz;
      if (ahead < 0 || ahead > range) continue;
      const lateral = rx * px + rz * pz;
      if (Math.abs(lateral) >= clear) continue;
      const side = Math.abs(lateral) > 0.05 ? Math.sign(lateral) : i % 2 ? 1 : -1;
      const shift = side * clear - lateral;
      a.fx = (a.ox ?? 0) + px * shift;
      a.fz = (a.oz ?? 0) + pz * shift;
      a.ft = 5;
      moved += 1;
    }
    return moved;
  }

  // =========================================================================
  // KNOCKED DOWN
  // =========================================================================
  /** Everyone knocked down or gathered round now */
  private readonly involved = new Set<Agent>();
  /** How the ground lies (road or pavement) where someone knocked down or looking stands: set by the game */
  public groundAt: ((x: number, z: number) => number | null) | null = null;
  /** How many have been knocked down since the city was made (for tests) */
  public knocked = 0;

  /** Which way from their feet someone lying after the fall has their head, for a body facing `yaw` */
  private headward(yaw: number): [number, number] {
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    return [LIE_X * c + LIE_Z * s, -LIE_X * s + LIE_Z * c];
  }

  private groundHere(x: number, z: number): number {
    const ground = this.groundAt?.(x, z);
    return Math.max(0.02, ground ?? this.plan.avenue.top);
  }

  /**
   * A car (its box, going at `speed` metres a second along its heading) has run into the people in
   * front of it: whoever is most in its way is knocked down. They are thrown on along its way and
   * out to the side they were on, clear of its line, falling as they go. Slower than about 25 km/h,
   * a knock they get up from; faster, they stay down. Null if there was nobody it could knock down
   * (a trader at their stall, someone stepping onto a bus: the car is simply stopped by them).
   */
  public knockDown(car: CarBody, speed: number, y: number): { id: number; x: number; z: number; bad: boolean } | null {
    let best: Agent | null = null;
    let deepest = 0;
    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i];
      if (a.down || a.away || a.boarding || a.gone !== undefined || a.stallOf !== undefined || !this.isOut(a, i)) continue;
      const st = a.life?.state;
      if (st === 'pitch' || st === 'buy' || st === 'eat') continue;
      const depth = depthIntoCar(a.x + (a.ox ?? 0), a.z + (a.oz ?? 0), 0.28 * a.scale + 0.12, car);
      if (depth > deepest) {
        deepest = depth;
        best = a;
      }
    }
    if (!best) return null;
    const a = best;
    // Whoever had come to look at someone else is in this now
    if (a.watch) this.endWatch(a);
    this.endChat(a);
    const fx = Math.sin(car.yaw);
    const fz = Math.cos(car.yaw);
    const ax = a.x + (a.ox ?? 0);
    const az = a.z + (a.oz ?? 0);
    // Across the car's line: to its right is (fz, -fx)
    const lateral = (ax - car.x) * fz - (az - car.z) * fx;
    const side = Math.abs(lateral) > 0.05 ? Math.sign(lateral) : a.id % 2 ? 1 : -1;
    const clear = side * (car.halfWidth + 0.75) - lateral;
    let reach = THREE.MathUtils.clamp(0.8 + speed * 0.3, 1.3, 6.5);
    const solids = this.solids?.();
    let tx = ax;
    let tz = az;
    // Short of any wall or stall in the way
    for (let k = 0; k < 4; k++, reach *= 0.55) {
      tx = ax + fx * reach + fz * clear;
      tz = az + fz * reach - fx * clear;
      if (!solids?.at(tx, tz, 0.35)) break;
      if (k === 3) {
        tx = ax;
        tz = az;
      }
    }
    const bad = speed >= 7;
    a.down = {
      t: 0, sx: ax, sz: az, tx, tz, y: y + 0.02, lift: Math.min(0.55, speed * 0.04),
      yaw: Math.atan2(-fx, -fz), bad, up: bad ? Infinity : 4.5 + hash01(a.id, 77) * 3, rise: -1, vex: 5,
      bx: ax, bz: az, mode: a.mode,
    };
    a.x = ax;
    a.z = az;
    a.ox = a.oz = 0;
    a.fx = a.fz = 0;
    a.ft = 0;
    a.mode = 'idle';
    this.involved.add(a);
    this.knocked += 1;
    return { id: a.id, x: tx, z: tz, bad };
  }

  /** Where someone knocked down is now and how they are, or null if they are back on their way */
  public casualty(id: number): { x: number; z: number; y: number; yaw: number; state: 'thrown' | 'lying' | 'rising' | 'standing' | 'carried' | 'gone'; bad: boolean } | null {
    const a = this.agentById(id);
    if (!a) return null;
    if (a.gone !== undefined) return { x: a.x, z: a.z, y: 0, yaw: a.yaw, state: 'gone', bad: true };
    const d = a.down;
    if (!d) return null;
    const state = d.carry ? 'carried' : d.t < THROWN + FALL ? 'thrown' : d.rise < 0 ? 'lying' : d.rise < RISE ? 'rising' : 'standing';
    const [hx, hz] = this.headward(d.yaw);
    // The middle of the body while lying, where they stand otherwise
    const mid = state === 'lying' || state === 'thrown' || state === 'carried' ? LIE_MID * a.scale : 0;
    return { x: a.x + hx * mid, z: a.z + hz * mid, y: d.carry ? d.carry.y : d.y, yaw: d.yaw, state, bad: d.bad };
  }

  /** Lying, the line of the body: its middle, which way the head is, and how long it is from heels to crown (for a stretcher alongside) */
  public bodyLine(id: number): { x: number; z: number; hx: number; hz: number; length: number; yaw: number } | null {
    const a = this.agentById(id);
    if (!a?.down) return null;
    const [hx, hz] = this.headward(a.down.yaw);
    return { x: a.x + hx * LIE_MID * a.scale, z: a.z + hz * LIE_MID * a.scale, hx, hz, length: (LIE_HEAD - LIE_FEET) * a.scale, yaw: a.down.yaw };
  }

  /**
   * Up to `count` of those near someone knocked down come over and stand round them, facing them,
   * talking; the first goes down on one knee beside them. Not into the car's box (`keepOut`), nor a wall.
   * Returns how many came.
   */
  public gatherRound(id: number, count: number, keepOut: CarBody | null, range = 32): number {
    const v = this.agentById(id);
    if (!v?.down) return 0;
    const at = this.casualty(id)!;
    const solids = this.solids?.();
    const near: Array<{ a: Agent; d: number }> = [];
    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i];
      if (a === v || a.down || a.watch || a.away || a.boarding || a.gone !== undefined || a.stallOf !== undefined || !this.isOut(a, i)) continue;
      const st = a.life?.state;
      if (st === 'pitch' || st === 'buy') continue;
      const d = Math.hypot(a.x + (a.ox ?? 0) - at.x, a.z + (a.oz ?? 0) - at.z);
      if (d < range) near.push({ a, d });
    }
    near.sort((p, q) => p.d - q.d);
    let came = 0;
    for (const { a } of near) {
      if (came >= count) break;
      // A place round them: the first close in, on one knee; the rest in a loose ring, nearest first
      const kneel = came === 0;
      let spot: { x: number; z: number } | null = null;
      for (let k = 0; k < 10 && !spot; k++) {
        const angle = hash01(a.id, 90 + k) * Math.PI * 2;
        const r = kneel ? 0.75 : 1.7 + hash01(a.id, 110 + k) * 1.5;
        const x = at.x + Math.sin(angle) * r;
        const z = at.z + Math.cos(angle) * r;
        if (keepOut && inCar(x, z, keepOut, 0.45, 0)) continue;
        if (solids?.at(x, z, 0.3)) continue;
        // (nor in somebody else's place)
        if ([...this.involved].some((b) => b.watch && Math.hypot(b.watch.x - x, b.watch.z - z) < 0.7)) continue;
        spot = { x, z };
      }
      if (!spot) continue;
      const ax = a.x + (a.ox ?? 0);
      const az = a.z + (a.oz ?? 0);
      a.watch = { of: id, lx: at.x, lz: at.z, x: spot.x, z: spot.z, bx: ax, bz: az, phase: 'go', kneel, mode: a.mode, left: 240 };
      a.x = ax;
      a.z = az;
      a.ox = a.oz = 0;
      a.fx = a.fz = 0;
      a.ft = 0;
      this.involved.add(a);
      came += 1;
    }
    return came;
  }

  /** Those come to look at someone knocked down, where they are (for what they shout) */
  public watchersOf(id: number): Array<{ id: number; x: number; z: number; here: boolean }> {
    const out: Array<{ id: number; x: number; z: number; here: boolean }> = [];
    for (const a of this.involved) if (a.watch?.of === id) out.push({ id: a.id, x: a.x, z: a.z, here: a.watch.phase === 'stay' });
    return out;
  }

  /** Everyone round someone knocked down goes back on their way (the ambulance has gone, or they are up) */
  public disperse(id: number): void {
    for (const a of this.involved) if (a.watch?.of === id && a.watch.phase !== 'back') {
      a.watch.phase = 'back';
      a.watch.left = 40;
    }
  }

  /**
   * Those looking give the ambulance and its crew room: whoever stands where they may not (`free`) finds
   * another place round them, a little further back. `up`: nobody stays down on one knee.
   */
  public standBack(id: number, free: (x: number, z: number) => boolean, up: boolean): void {
    const solids = this.solids?.();
    for (const a of this.involved) {
      const w = a.watch;
      if (!w || w.of !== id || w.phase === 'back' || ((!up || !w.kneel) && free(w.x, w.z))) continue;
      let best: { x: number; z: number; d: number } | null = null;
      for (let k = 0; k < 24; k++) {
        const angle = (k / 12) * Math.PI * 2 + hash01(a.id, 130);
        const r = (k < 12 ? 2.4 : 3.6) + hash01(a.id, 131 + k) * 0.9;
        const [x, z] = [w.lx + Math.sin(angle) * r, w.lz + Math.cos(angle) * r];
        const d = Math.hypot(x - a.x, z - a.z);
        if ((best && d >= best.d) || !free(x, z) || solids?.at(x, z, 0.3)) continue;
        if ([...this.involved].some((b) => b !== a && b.watch && Math.hypot(b.watch.x - x, b.watch.z - z) < 0.6)) continue;
        best = { x, z, d };
      }
      if (!best) continue;
      [w.x, w.z] = [best.x, best.z];
      w.kneel = false;
      w.phase = 'go';
    }
  }

  /** The paramedics have them: the middle of the body is carried to (x, z), `y` up, lying with the feet toward `yaw` (as they fell, if not given; null: put down where they are) */
  public carry(id: number, at: { x: number; z: number; y: number; yaw?: number } | null): void {
    const a = this.agentById(id);
    if (!a?.down) return;
    if (!at) {
      a.down.carry = undefined;
      return;
    }
    if (at.yaw !== undefined) a.down.yaw = at.yaw;
    const [hx, hz] = this.headward(a.down.yaw);
    const x = at.x - hx * LIE_MID * a.scale;
    const z = at.z - hz * LIE_MID * a.scale;
    a.down.carry = { x, z, y: at.y, yaw: a.down.yaw };
    a.x = x;
    a.z = z;
    a.yaw = a.down.yaw;
  }

  /** Into the ambulance and away: back where they were, on their way, a few minutes later */
  public takeAway(id: number, seconds = 300): void {
    const a = this.agentById(id);
    if (!a?.down) return;
    const d = a.down;
    a.down = undefined;
    a.x = d.bx;
    a.z = d.bz;
    a.mode = d.mode;
    a.gone = seconds;
    this.involved.delete(a);
  }

  private agentById(id: number): Agent | undefined {
    const a = this.agents[id];
    return a && a.id === id ? a : this.agents.find((b) => b.id === id);
  }

  private endWatch(a: Agent): void {
    const w = a.watch;
    if (!w) return;
    a.watch = undefined;
    a.mode = w.mode;
    this.involved.delete(a);
  }

  /** How someone knocked down or looking is drawn now: their ground, and the clip acted out */
  private sceneOf(a: Agent): { y: number; clip: 'knocked' | 'down' | 'rise' | 'kneel' | 'walk' | 'idle' | 'talk'; baked: BakedMode } {
    const d = a.down;
    if (d) {
      if (d.carry) return { y: d.carry.y, clip: 'down', baked: 'down' };
      const u = Math.min(1, d.t / THROWN);
      const y = d.y + Math.sin(u * Math.PI) * d.lift;
      if (d.rise >= RISE) return { y, clip: a.mode === 'walk' ? 'walk' : 'talk', baked: 'talk' };
      if (d.rise >= 0) return { y, clip: 'rise', baked: d.rise > RISE * 0.6 ? 'idle' : 'down' };
      return { y, clip: d.t < THROWN + FALL ? 'knocked' : 'down', baked: 'down' };
    }
    const w = a.watch!;
    const y = this.groundHere(a.x, a.z);
    if (w.phase === 'stay' && w.kneel) return { y, clip: 'kneel', baked: 'kneel' };
    const clip = w.phase === 'stay' ? (a.mode === 'talk' ? 'talk' : 'idle') : 'walk';
    return { y, clip, baked: clip };
  }

  /**
   * Someone knocked down, each turn: thrown and falling, lying there; after a light knock getting up,
   * telling the driver off, then back on their way. Someone come to look: walking over, standing
   * round, going back to where they were and on their way.
   */
  private incidentStep(a: Agent, delta: number): void {
    const d = a.down;
    if (d) {
      d.t += delta;
      if (d.carry) return;
      if (d.t < THROWN) {
        // Thrown: fast at first, slowing as they come down
        const u = d.t / THROWN;
        const e = 1 - (1 - u) * (1 - u);
        a.x = d.sx + (d.tx - d.sx) * e;
        a.z = d.sz + (d.tz - d.sz) * e;
        a.yaw = d.yaw;
        return;
      }
      a.x = d.tx;
      a.z = d.tz;
      a.yaw = d.yaw;
      if (d.bad) return;
      if (d.rise < 0) {
        if (d.t >= THROWN + FALL + d.up) d.rise = 0;
        return;
      }
      d.rise += delta;
      if (d.rise < RISE) return;
      // Up: dusting off and telling the driver what they think of them, then away
      a.mode = 'talk';
      a.phase += delta;
      d.vex -= delta;
      if (d.vex > 0) return;
      a.down = undefined;
      a.watch = { of: -1, lx: a.x, lz: a.z, x: a.x, z: a.z, bx: d.bx, bz: d.bz, phase: 'back', kneel: false, mode: d.mode, left: 60 };
      return;
    }
    const w = a.watch;
    if (!w) return;
    w.left -= delta;
    if (w.left <= 0 && w.phase !== 'back') w.phase = 'back';
    // Facing whoever is down, wherever the stretcher has them
    const v = w.of >= 0 ? this.agentById(w.of) : undefined;
    if (v?.down) {
      w.lx = v.x;
      w.lz = v.z;
    } else if (w.phase !== 'back' && w.of >= 0 && v?.gone === undefined) w.phase = 'back';
    if (w.phase === 'stay') {
      a.yaw = Math.atan2(w.lx - a.x, w.lz - a.z);
      a.phase += delta;
      // Some talk among themselves, hands going; some just look
      a.mode = (a.id + Math.floor(a.phase / 4)) % 3 === 0 ? 'idle' : 'talk';
      return;
    }
    const tx = w.phase === 'go' ? w.x : w.bx;
    const tz = w.phase === 'go' ? w.z : w.bz;
    const dx = tx - a.x;
    const dz = tz - a.z;
    const dist = Math.hypot(dx, dz);
    // Hurrying over to see; going back at an ordinary pace
    const pace = w.phase === 'go' ? 1.75 : 1.25;
    const step = pace * delta;
    a.mode = 'walk';
    a.phase += delta * (pace / 1.35);
    if (dist <= step) {
      a.x = tx;
      a.z = tz;
      if (w.phase === 'go') {
        w.phase = 'stay';
        a.mode = 'talk';
      } else this.endWatch(a);
      return;
    }
    const [wx, wz] = w.left > 0 ? this.roundCars(a, dx / dist, dz / dist, tx, tz) : [dx / dist, dz / dist];
    a.x += wx * step;
    a.z += wz * step;
    a.yaw += Math.atan2(Math.sin(Math.atan2(wx, wz) - a.yaw), Math.cos(Math.atan2(wx, wz) - a.yaw)) * Math.min(1, delta * 9);
  }

  /** The way on for someone walking toward (tx, tz): along the side of a vehicle in the way to the end of it, never through it */
  private roundCars(a: Agent, dx: number, dz: number, tx: number, tz: number): [number, number] {
    for (const car of Bodies.carsNear(a.x, a.z, 5)) {
      if (!inCar(a.x + dx * 0.35, a.z + dz * 0.35, car, 0.3, 0) || inCar(tx, tz, car, 0.3, 0)) continue;
      const [c, s] = [Math.cos(car.yaw), Math.sin(car.yaw)];
      const side = (x: number, z: number) => (x - car.x) * c - (z - car.z) * s;
      const along = (x: number, z: number) => (x - car.x) * s + (z - car.z) * c;
      const [mine, up] = [side(a.x, a.z), along(a.x, a.z)];
      // Beside it: to whichever end of it is less far round; at an end of it: across to the nearer corner. A little away from it too
      if (Math.abs(mine) - car.halfWidth > Math.abs(up) - car.halfLength) {
        const on = up + along(tx, tz) >= 0 ? 1 : -1;
        const off = Math.abs(mine) < car.halfWidth + 0.3 ? Math.sign(mine) * 0.6 : 0;
        const l = Math.hypot(1, off);
        return [(s * on + c * off) / l, (c * on - s * off) / l];
      }
      const on = mine + side(tx, tz) >= 0 ? 1 : -1;
      const off = Math.abs(up) < car.halfLength + 0.3 ? Math.sign(up) * 0.6 : 0;
      const l = Math.hypot(1, off);
      return [(c * on + s * off) / l, (-s * on + c * off) / l];
    }
    return [dx, dz];
  }

  /** The people within `range` of a point, as circles on the ground, for whoever must not walk or drive through them */
  public people(x: number, z: number, range: number, out: PersonBody[]): void {
    out.length = 0;
    let used = 0;
    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i];
      if (a.away || !this.isOut(a, i)) continue;
      // Thrown by a car: in the air, in nobody's way till they land; on a stretcher, off the road
      if (a.down && (a.down.t < THROWN || a.down.carry)) continue;
      const ax = a.x + (a.ox ?? 0);
      const az = a.z + (a.oz ?? 0);
      if (Math.abs(ax - x) > range || Math.abs(az - z) > range) continue;
      const body = this.bodyPool[used] ?? (this.bodyPool[used] = { x: 0, z: 0, r: 0 });
      used += 1;
      body.x = ax;
      body.z = az;
      body.r = 0.28 * a.scale;
      // Lying down: the middle of the body, and as wide as it is long
      if (a.down && a.down.rise < 0) {
        const [hx, hz] = this.headward(a.down.yaw);
        body.x += hx * LIE_MID * a.scale;
        body.z += hz * LIE_MID * a.scale;
        body.r = 0.72 * a.scale;
      }
      out.push(body);
    }
  }
}
