import { Greeters, greeted } from '../../interactions/Talk';
import * as THREE from 'three';
import { askAmount } from '../../ui/AmountSheet';
import { Sequence, steps } from '../../interactions/Sequence';
import type { InteriorDefinition, InteriorNPCDef } from '../InteriorTypes';
import type { ShellLook } from '../real/RoomShell';
import { InteriorPrefabs } from '../InteriorPrefabs';
import { Fitting, fromKit } from '../real/RoomKit';
import { FITTINGS, kitOf } from './PlaceFittings';
import { InteriorNPCMesh } from '../InteriorNPCMesh';
import { HumanMeshBuilder, type Outfit } from '../../graphics/HumanMeshBuilder';
import { RigRegistry } from '../../graphics/people/RigRegistry';
import { bakeToGeometry } from '../../graphics/MeshBaker';
import type { InteractiveObject } from '../../world/World';
import { floorSurface, repeated } from '../../graphics/Surfaces';
import { Builder, signBoard } from '../../world/kit/ArchKit';
import { PlaceActions, type PlaceHost } from '../../destinations/PlaceActions';
import type { ArmPose, LegPose } from '../../interactions/Poses';
import type { Item } from '../../backend/types';
import type { BackendService } from '../../backend/BackendService';
import { PLACE_WORK, type WorkSpec } from './PlaceJobs';
import { EventClock, attachShows } from './LiveEvents';
import { attachWorship, Figure } from './Worship';
import { attachHotel, knowHotelRoom } from './Hotel';
import { attachViewing } from './ViewingCentre';
import { attachTravellers } from './Travellers';
import { attachNollywood } from '../../film/Nollywood';
import { attachSparkDate } from '../../social/Spark';
import { constrainBeachSwim, releaseOpenAirBeach, resumeOpenAirBeach, tickOpenAirBeach, type SwimZone } from './OpenAirBeach';
import { releaseOpenAirPark, resumeOpenAirPark, tickOpenAirPark } from './OpenAirPark';
import { panelledLeaf } from '../../interactions/Door';
import { attachOwambe } from '../../social/Owambe';
import { attachStudio } from '../../music/Studio';
import { attachPalaceCourt } from '../../social/Chieftaincy';
import { attachEkoMotors } from '../../vehicles/Motors';
import { NavGrid } from '../../interactions/NavGrid';
import { buildRoomNav, type Footprint } from '../../world/plan/CollisionSpace';
import { addWork } from './WorkSite';

/**
 * A place along the expressway, gone into: its own room, laid out for what is done there, with
 * the people who work there, a few regulars, and stations where the player does it. Every
 * choice at a station is acted out (walk up, reach, sit, dance) and its money and goods change
 * hands at that moment.
 */

/** A choice where the player types how much (the bureau, the tithes desk) */
export interface StationAmount {
  ask: string;
  action: string;
  symbol?: string;
  /** The most they can do now */
  most: (backend: BackendService) => number;
  /** What this amount comes to, shown as they type */
  worth?: (amount: number) => string;
  /** Moves the money; false if it could not be done */
  effect: (backend: BackendService, amount: number) => void | boolean;
  said: (amount: number) => string;
}

export interface StationChoice {
  label: string;
  note?: string;
  price?: number;
  arms?: ArmPose;
  /** What the legs do (walking on the spot on a treadmill); standing when left out */
  legs?: LegPose;
  /** A piece of the furniture kit held in the hands while it is done */
  holds?: string;
  /** Sit down to do it (at a table, on a bench) */
  sit?: boolean;
  seconds?: number;
  /** Dance through it */
  dance?: boolean;
  /** What it does to the player: needs, skills. Return false to abort (no "said" success). */
  effect?: (backend: BackendService) => void | boolean;
  /** A haircut: the style, and a beard where the character can wear one. Applied once the cut is paid for. */
  look?: { hair?: string; beard?: 'none' | 'stubble' | 'moustache' | 'goatee' | 'full' | 'chinstrap' };
  /** What goes into the bag */
  item?: Omit<Item, 'quantity'>;
  /** Bag document required before this choice can run (e.g. passport before visa) */
  needItem?: string;
  /** Something the game opens instead (the State House, the jobs app) */
  open?: string;
  /** Asks how much first, then is acted out as any other choice */
  amount?: StationAmount;
  said?: string;
  /**
   * The emergency bill the player owes a hospital (BackendService.hospitalBill): offered only while something
   * is owed, at what is owed, and paid as the money is handed over at the desk
   */
  bill?: boolean;
}

export interface StationSpec {
  id: string;
  name: string;
  /** Where the thing is, and where the player stands to use it, in the room's own space */
  at: [number, number];
  stand: [number, number];
  who: string;
  role: string;
  text: string;
  choices: StationChoice[];
  /** Whoever it is done by comes and does it: on their feet beside the customer, or sat across from them at `seat` (x, z, which way) */
  tended?: { seat?: [number, number, number] };
  /** Which seat is theirs and where it is stepped into from, where looking for it would take the low table for one */
  seat?: { at: [number, number]; from: [number, number] };
}

export interface StaffSpec {
  name: string;
  title: string;
  at: [number, number];
  facing: number;
  outfit: number;
  gender?: 'male' | 'female';
  chef?: boolean;
  cap?: boolean;
  tie?: boolean;
  /** Works sitting down, on a seat this high */
  seat?: number;
  /** Has their hands busy at what is before them while nobody speaks to them (one who sits always has), or is in talk with whoever they face */
  busy?: boolean | 'talk';
  /** A uniform, where the name of the job does not bring one */
  wear?: Outfit;
  says: string;
}

export interface PlaceSpec {
  /** The place along the road it is the inside of */
  key: string;
  name: string;
  district: string;
  room: {
    width: number;
    length: number;
    height: number;
    floor: number;
    wall: number;
    /** A textured finish from Surfaces.floorSurface */
    finish?: string;
    /** No walls or ceiling — beach, park, promenade */
    openAir?: boolean;
  };
  /** What the room is furnished with, drawn in its own space (the door is at +z) */
  build(b: Builder, room: THREE.Group): void;
  /** The sign on the back wall */
  sign?: { text: string; sub: string; bg: string; /** What it is written in (white) */ ink?: string; /** Where its middle goes (x, y) and its size, when what hangs on the wall needs the usual place */ at?: [number, number, number] };
  /** The street building this room is the inside of, when it is not a roadside plot */
  streetId?: string;
  /** Where on the street the player comes back out, when the building is not on the expressway */
  comeOut?: [number, number, number];
  staff: StaffSpec[];
  /** People there already: standing or sitting, facing which way */
  regulars?: Array<{ at: [number, number]; facing: number; outfit: number; gender?: 'male' | 'female'; sit?: boolean; /** Kept moving: on the dance floor, or in talk with whoever they face */ does?: 'dance' | 'talk'; /** What they have on, when not the usual */ wear?: Outfit; /** Walking fast on the spot, this high off the floor */ runs?: number }>;
  stations: StationSpec[];
  /** Anything that changes as the game goes on (a supermarket's shelves), added once the room is built */
  attach?(room: PlaceInterior): void;
  /** What the door in the front wall is called, when it does not lead out to the road (a hotel room's door) */
  door?: { name: string; category: string; description: string };
}

import { placeRooms } from './PlaceRooms';
import { sitAlong } from '../../graphics/people/SitFit';
export { placeRooms };

const PEOPLE = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65 });

/** A chair put where something is done sitting and nothing was there to sit on: facing `yaw` */
function chairAt(x: number, z: number, yaw: number): THREE.Object3D {
  const b = new Builder();
  for (const [lx, lz] of [[-0.2, -0.19], [0.2, -0.19], [-0.2, 0.19], [0.2, 0.19]]) b.box(0x1f2937, 0.045, 0.42, 0.045, lx, 0, lz);
  b.box(0x374151, 0.5, 0.07, 0.48, 0, 0.42, 0).box(0x4b5563, 0.46, 0.04, 0.44, 0, 0.49, 0.01);
  // The back, behind the sitter
  b.box(0x374151, 0.5, 0.52, 0.06, 0, 0.5, -0.23).box(0x1f2937, 0.045, 0.5, 0.045, -0.22, 0.42, -0.24).box(0x1f2937, 0.045, 0.5, 0.045, 0.22, 0.42, -0.24);
  const chair = b.build('a chair', { roughness: 0.6 });
  chair.position.set(x, 0, z);
  chair.rotation.y = yaw;
  return chair;
}

/** The way out of a place in the open air: posts either side of a mat, with a light on each */
function openGate(z: number): THREE.Group {
  const b = new Builder();
  for (const x of [-1.1, 1.1]) b.box(0x5b3a1e, 0.2, 1.0, 0.2, x, 0, 0).box(0xfff1cf, 0.16, 0.14, 0.16, x, 1.0, 0, { glow: true });
  b.box(0x15803d, 1.9, 0.02, 1.2, 0, 0.005, -0.3, { solid: false });
  const gate = new THREE.Group();
  gate.add(b.build('way out'));
  const pad = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.6, 1.4), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
  pad.position.y = 0.8;
  gate.add(pad);
  gate.position.set(0, 0, z);
  return gate;
}

/** Opens something of the game's own (set by the game) */
export const PlaceOpeners: { open: (what: string, host?: PlaceHost) => void } = { open: () => {} };

/** Puts a finished haircut on the player (set by the game, so the body is rebuilt and saved) */
export const PlaceLook: { apply: (look: NonNullable<StationChoice['look']>) => void } = { apply: () => {} };

/** A lounge is dark under a black ceiling, a room up in a hotel or a mall has no street at its front, a plain hall has boards overhead */
export function lookOf(key: string): ShellLook {
  const dark = /lounge|nightlife|underground|imperial|shrine|hustle|cubana|faith-arena/.test(key);
  const inner = /suite|-room$|-floor|-pool|upper|mall|rooftop/.test(key);
  const timber = /cathedral|ecumenical|rooftop/.test(key), plaster = /mosque|eko-grand-hotel/.test(key);
  return {
    ceiling: dark ? 'dark' : timber ? 'timber' : plaster ? 'plaster' : /market|viewing|amala|suya|salon|barber|polling|ladipo|chop|station|ibinabo|school/.test(key) ? 'boards' : 'tiles',
    front: !inner, band: !(timber || plaster || key === 'faith-arena' || key === 'lagos-barbers'),
  };
}

export class PlaceInterior {
  public group = new THREE.Group();
  public interactiveList: InteractiveObject[] = [];
  public npcs: InteriorNPCMesh[] = [];
  public def: InteriorDefinition;
  public readonly spec: PlaceSpec;
  /** Floor map of furniture in this room; InteriorManager uses it to keep walkers off solids. */
  public nav?: NavGrid;
  /** How many solid footprints were blocked into the nav (for tests / reporting). */
  public solidCount = 0;
  /** Extra solids registered after the Builder finishes (FineFurniture, attach helpers). */
  private readonly extraFootprints: Footprint[] = [];
  /** Where the toilet door went along the back wall, and whether a clear spot was found (for the tests) */
  public restroomAt = { x: 0, clear: false };
  /**
   * Where the door in the front wall leads, when it is not out to the road: a hotel room's door
   * opens on the corridor, the corridor's stairs go down to the lobby. Set by the place itself.
   */
  public leadsTo: (() => { id: string; spawnAt: THREE.Vector3; spawnYaw: number } | null) | null = null;
  /** The people at their counters, who greet a customer who walks up and stops there */
  private greeters: Greeters | null = null;

  constructor(spec: PlaceSpec, origin: THREE.Vector3, comeOutAt: THREE.Vector3) {
    this.spec = spec;
    this.group.position.copy(origin);
    this.group.name = `place ${spec.key}`;
    knowHotelRoom(this, spec.key);
    placeRooms.set(spec.key, this);
    const { width, length, height } = spec.room;
    const openAir = !!spec.room.openAir;
    this.def = {
      id: `interior_place_${spec.key}`,
      name: spec.name,
      type: 'office',
      tier: 'tier3_simulated',
      districtName: spec.district,
      streetBuildingId: spec.streetId ?? `roadside-${spec.key}`,
      streetEntrance: comeOutAt.clone(),
      streetExitRotation: 0,
      interiorOrigin: origin,
      playerSpawnOffset: new THREE.Vector3(0, 0, length / 2 - 1.6),
      exitDoorOffset: new THREE.Vector3(0, 0, length / 2),
      // Open-air: street-height chase, not a high diorama over a platform
      cameraOffset: openAir ? new THREE.Vector3(0, 4.2, 9.5) : new THREE.Vector3(0, 14, 16),
      ambientLightColor: openAir ? 0xfff1d6 : 0xfffaf0,
      ambientLightIntensity: openAir ? 0.95 : 1.4,
      openAir,
      // (a bar on a roof: daylight through its glass, its lamps turned low once it is dark out there)
      lampsNow: spec.key === 'ivory-rooftop' ? () => { const h = ((EventClock.now().hour % 24) + 24) % 24; return 0.5 + 0.5 * THREE.MathUtils.smoothstep(h, 5.6, 7.4) * (1 - THREE.MathUtils.smoothstep(h, 17.4, 19.4)); } : undefined,
      rooms: [{ id: `${spec.key}_room`, name: spec.name, size: { width, length, height: openAir ? 0.5 : height }, centerOffset: new THREE.Vector3(), floorColor: spec.room.floor, wallColor: spec.room.wall }],
      stations: [],
      npcs: [],
    };
  }

  /** Plain shapes that say where things stand until the furniture is here (and how they are sat on) */
  public readonly standIns: THREE.Object3D[] = [];
  private fitting: Fitting | null = null;
  /** The furniture is put in as the player comes, behind the fade */
  public async ready(): Promise<void> {
    const fit = FITTINGS[this.spec.key];
    if (fit) await (this.fitting ??= new Fitting(() => this.group, fit, () => this.standIns, kitOf(this.spec.key))).ready();
  }
  /** Its furniture has taken the plain shapes' place */
  public get furnished(): boolean { return this.fitting?.in ?? false; }
  public rewarm(): boolean { return this.fitting?.rewarm() ?? false; }

  private isBuilt = false;
  /** Builds the room and its people the first time it is needed (InteriorManager, on the way in) */
  public ensureBuilt(): boolean {
    if (this.isBuilt) return false;
    this.isBuilt = true;
    this.build();
    return true;
  }

  /** A point in the room's own space, in the world */
  public at(x: number, z: number): THREE.Vector3 {
    return this.world(x, z);
  }

  /**
   * Marks a rectangle of floor as solid (room-local). Used by attach helpers for FineFurniture
   * and other pieces not built through the shared Builder footprints.
   */
  public block(centerX: number, centerZ: number, halfWidth: number, halfLength: number, height = 1): void {
    this.extraFootprints.push({
      minX: centerX - halfWidth,
      maxX: centerX + halfWidth,
      minZ: centerZ - halfLength,
      maxZ: centerZ + halfLength,
      height,
    });
    this.nav?.blockRect(centerX, centerZ, halfWidth, halfLength);
    if (this.nav) this.solidCount += 1;
  }

  /** Rebuilds the room NavGrid from Builder footprints plus anything registered with block(). */
  public rebuildNav(footprints: ReadonlyArray<Footprint>): void {
    const { width, length } = this.spec.room;
    const all = [...footprints, ...this.extraFootprints];
    // A spot inside something solid (a counter, a shelf) is never cleared: that cut holes to walk through
    // (nor one so close to something solid that clearing round it would bite into it)
    const inSolid = (x: number, z: number, margin = 0.45) => all.some((f) => f.height > 0.4 && x > f.minX - margin && x < f.maxX + margin && z > f.minZ - margin && z < f.maxZ + margin);
    const clearSpots: Array<{ x: number; z: number; radius?: number }> = [
      { x: 0, z: length / 2 - 1.6, radius: 0.7 },
      { x: 0, z: length / 2 - 1, radius: 0.55 },
      ...this.spec.stations.map((st) => ({ x: st.stand[0], z: st.stand[1], radius: 0.5 })),
      ...this.spec.staff.map((s) => ({ x: s.at[0] + Math.sin(s.facing) * 1.3, z: s.at[1] + Math.cos(s.facing) * 1.3, radius: 0.4 })).filter((c) => !inSolid(c.x, c.z)),
      ...this.interactiveList
        .filter((o) => o.interactionPoint)
        .map((o) => ({ x: o.interactionPoint.x - this.group.position.x, z: o.interactionPoint.z - this.group.position.z, radius: 0.45 }))
        .filter((c) => !inSolid(c.x, c.z)),
    ];
    const built = buildRoomNav(this.group.position, width, length, all, clearSpots);
    this.nav = built.nav;
    // Whoever is spoken to across a counter is walked up to from the clear floor in front of it
    for (const o of this.interactiveList) if (o.interactionPoint && !built.nav.isFree(o.interactionPoint.x, o.interactionPoint.z)) o.interactionPoint.copy(built.nav.closestFree(o.interactionPoint));
    this.solidCount = built.solids;
  }

  /** Something in the room to go up to and use, with its own action */
  public addCard(card: { id: string; name: string; description: string; at: [number, number]; stand: [number, number]; label: () => string; run: (host: PlaceHost) => void }): void {
    const marker = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.6, 1.4), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    marker.position.set(card.at[0], 0.8, card.at[1]);
    this.group.add(marker);
    this.interactiveList.push({ mesh: marker, id: card.id, name: card.name, category: this.spec.name, description: card.description, interactionPoint: this.world(card.stand[0], card.stand[1]) });
    PlaceActions.register(card.id, { label: card.label, run: card.run });
  }

  private world(x: number, z: number): THREE.Vector3 {
    return new THREE.Vector3(this.group.position.x + x, 0, this.group.position.z + z);
  }

  private build(): void {
    const before = new Set(this.group.children);
    const { width, length, height, floor, wall } = this.spec.room;
    const openAir = !!this.spec.room.openAir;
    const shell = openAir
      ? InteriorPrefabs.createOpenGround(width, length, floor)
      : InteriorPrefabs.createRoom(width, length, height, floor, wall, lookOf(this.spec.key));
    this.group.add(shell);
    if (this.spec.room.finish) {
      const mesh = shell.getObjectByName('interior_floor_mesh');
      if (mesh instanceof THREE.Mesh && mesh.material instanceof THREE.MeshStandardMaterial) {
        const surface = floorSurface(this.spec.room.finish);
        mesh.material.map = repeated(surface.map, width / surface.metres, length / surface.metres);
        mesh.material.color.setHex(0xffffff);
        mesh.material.needsUpdate = true;
      }
    }
    const b = new Builder();
    this.spec.build(b, this.group);
    for (const work of PLACE_WORK[this.spec.key] ?? []) work.build?.(b);
    // Keep footprints before build() clears the part buffers (footprints stay on the Builder)
    const furnitureFootprints = b.footprints.slice();
    for (const part of b.buildRoom(`${this.spec.key} furniture`, width, length, { roughness: 0.7 })) { this.group.add(part); this.standIns.push(part); }
    // What was built (not the people, nor the cards put in before or after): where the seats are found
    this.built = this.group.children.filter((child) => !before.has(child));
    if (this.spec.sign) {
      const board = signBoard([this.spec.sign.text, this.spec.sign.sub], Math.min(width - 4, 10), 1.6, this.spec.sign.bg, this.spec.sign.ink ?? '#ffffff');
      if (openAir) {
        // Post sign near the entrance, not a back-wall board in a phantom room
        board.position.set(0, 1.4, length / 2 - 2.2);
      } else {
        const [x, y, size] = this.spec.sign.at ?? [0, height - 1.3, 1];
        board.position.set(x, y, -length / 2 + 0.25);
        board.scale.setScalar(size);
      }
      this.group.add(board);
    }

    // Out of doors there is no door to come in by: two low posts and a mat, nothing in front of the view
    const door = openAir ? openGate(length / 2) : InteriorPrefabs.createExitDoor(new THREE.Vector3(0, 0, length / 2), Math.PI);
    this.group.add(door);
    const way = this.spec.door ?? { name: `Way out of ${this.spec.name}`, category: 'Exit to the road', description: 'Back out to the expressway.' };
    this.interactiveList.push({ mesh: door, id: 'interior_exit_door', name: way.name, category: way.category, description: way.description, interactionPoint: this.world(0, length / 2 - 1), exitLabel: this.spec.door ? `🚪 ${this.spec.door.name}` : undefined });
    // A guest room has its own bathroom. The customers' toilet door belongs in the public rooms.
    // Open-air places have no back wall for a toilet door — amenities are built into the layout.
    if (openAir) {
      this.restroomAt = { x: 0, clear: true };
    } else if (!/^nicon-hotel-(floor|room|suite)$/.test(this.spec.key) && !this.spec.key.endsWith('-town-suite') && !/-hotel-[12]-suite$/.test(this.spec.key)) {
      this.addRestroom(furnitureFootprints);
    }
    // The tables: what was built at table height, small enough to sit round
    this.tables = furnitureFootprints.filter((f) => f.height >= 0.6 && f.height <= 0.92 && f.maxX - f.minX >= 0.8 && f.maxZ - f.minZ >= 0.6 && f.maxX - f.minX <= 4.2 && f.maxZ - f.minZ <= 4.2);

    // Those who work here
    this.spec.staff.forEach((s, i) => {
      const def: InteriorNPCDef = {
        id: `${this.spec.key}_staff_${i}`, name: s.name, role: s.title, title: s.title, relativePosition: new THREE.Vector3(s.at[0], 0, s.at[1]), rotationY: s.facing,
        outfitColor: s.outfit, gender: s.gender, hasChefHat: s.chef, hasPoliceCap: s.cap, hasTie: s.tie, wear: s.wear, dialogueGreeting: s.says, actions: [], light: this.spec.staff.length > 3,
      };
      const npc = new InteriorNPCMesh(def);
      if (s.seat) npc.keepAt({ legs: 'sit', arms: 'work', height: s.seat });
      else if (s.busy) npc.keepAt({ legs: 'stand', arms: s.busy === 'talk' ? 'talk' : 'work' });
      this.npcs.push(npc);
      this.group.add(npc.group);
      this.interactiveList.push({ mesh: npc.group, id: `interior_npc_${def.id}`, name: `${s.name} (${s.title})`, category: this.spec.name, description: s.says, interactionPoint: this.world(s.at[0] + Math.sin(s.facing) * 1.3, s.at[1] + Math.cos(s.facing) * 1.3) });
    });
    // Others already here: each one mesh, standing or sat down
    (this.spec.regulars ?? []).forEach((r, i) => {
      const female = (r.gender ?? (i % 2 ? 'female' : 'male')) === 'female';
      const rig = HumanMeshBuilder.createHuman({
        gender: female ? 'female' : 'male', username: '', lod: 'street', outfitColor: r.outfit,
        outfit: r.wear ?? (female ? (i % 2 ? 'blue_dress' : 'casual_blouse') : i % 3 ? 'casual_tee' : 'senator'),
        hairstyle: female ? (i % 2 ? 'braids' : 'gele') : r.wear ? 'fade' : 'short_crop',
      });
      rig.nameTag.visible = false;
      if (r.does) {
        // (moving, not one still shape)
        const legs = r.does === 'dance' ? 'dance' as const : 'stand' as const, pose = { legs, arms: r.does === 'talk' ? 'talk' as const : 'rest' as const };
        rig.group.position.set(r.at[0], 0, r.at[1]);
        rig.group.rotation.y = r.facing;
        this.group.add(rig.group);
        let t = i * 1.7;
        this.ticks.push((delta) => { RigRegistry.notePose(rig, pose); rig.updateAnimation((t += delta), r.does); });
        return;
      }
      if (r.sit) {
        rig.leftLeg.rotation.x = rig.rightLeg.rotation.x = -1.42;
        if (rig.leftLowerLeg) rig.leftLowerLeg.rotation.x = 1.3;
        if (rig.rightLowerLeg) rig.rightLowerLeg.rotation.x = 1.3;
        rig.leftArm.rotation.x = rig.rightArm.rotation.x = -0.5;
      }
      // (one on a treadmill is made at six moments of the stride, shown in turn)
      const strides = r.runs === undefined ? [] : [0, 1, 2, 3, 4, 5].map((k) => { rig.group.userData.stride = k / 6; return bakeToGeometry(rig.group); });
      const geo = strides[0] ?? bakeToGeometry(rig.group);
      if (!geo) return;
      const mesh = new THREE.Mesh(geo, PEOPLE);
      mesh.position.set(r.at[0], 0, r.at[1]);
      mesh.rotation.y = r.facing;
      if (r.sit) this.seatRegular(mesh, r);
      if (r.runs !== undefined) {
        let t = 0;
        mesh.position.y = r.runs;
        this.ticks.push((delta) => { t += delta * 7; mesh.geometry = strides[Math.floor(t) % strides.length] ?? geo; });
      }
      mesh.castShadow = true;
      this.group.add(mesh);
    });

    // The stations
    for (const st of this.spec.stations) {
      const marker = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.6, 1.4), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
      marker.position.set(st.at[0], 0.8, st.at[1]);
      this.group.add(marker);
      const id = `place_${this.spec.key}_${st.id}`;
      this.interactiveList.push({ mesh: marker, id, name: st.name, category: this.spec.name, description: st.text, interactionPoint: this.world(st.stand[0], st.stand[1]) });
      PlaceActions.register(id, { label: () => st.name, run: (host) => { this.greeters?.quiet(id); this.offer(st, host); } });
    }
    // Where someone works the station (a person stands at it, not a machine or a box), they speak first
    const manned = (st: StationSpec) => this.spec.staff.some((s) => Math.hypot(s.at[0] - st.at[0], s.at[1] - st.at[1]) < 3.2);
    this.greeters = new Greeters(this.spec.stations.filter(manned).map((st) => ({
      id: `place_${this.spec.key}_${st.id}`,
      x: st.stand[0],
      z: st.stand[1],
      radius: 1.05,
      open: (host: PlaceHost) => this.offer(st, host, true),
    })), this.group.position);
    // Everything done sitting down has a seat: the chair itself, a bench beside it, or a chair put there
    for (const st of this.spec.stations) if (st.choices.some((c) => c.sit && !(this.tables.length && /Hunger \+/.test(c.note ?? '')))) this.seatFor(st);
    for (const work of PLACE_WORK[this.spec.key] ?? []) this.addWork(work);
    this.spec.attach?.(this);
    attachShows(this, this.spec.key);
    attachWorship(this, this.spec.key);
    attachHotel(this, this.spec.key);
    if (this.spec.key === 'viewing-centre') attachViewing(this);
    if (this.spec.key === 'mmia-terminal') attachTravellers(this);
    attachNollywood(this, this.spec.key);
    attachSparkDate(this, this.spec.key);
    attachOwambe(this);
    attachStudio(this, this.spec.key);
    attachPalaceCourt(this, this.spec.key);
    attachEkoMotors(this, this.spec.key);
    // What the place added for itself can be sat on too (not its people, nor the cards)
    this.built = this.group.children.filter((child) => !before.has(child) && !child.name.startsWith('interior_npc_') && !this.crowds.some((c) => c.group === child) && (child as THREE.Mesh).material !== PEOPLE);
    this.tops = null;
    for (const crowd of this.crowds) crowd.settle?.((x, z, yaw) => this.fitSeat(x, z, yaw, 0.2));
    // Floor map after every attach has registered FineFurniture / extra solids
    this.rebuildNav(furnitureFootprints);
  }

  /**
   * The toilet: a door in the back wall, where the camera always sees it, put where nothing
   * stands in front of it. The player goes through it, the flush is heard from behind it, and
   * they come out again relieved and washed up.
   */
  private addRestroom(footprints: Array<{ minX: number; maxX: number; minZ: number; maxZ: number; height: number }>): void {
    const { width, length } = this.spec.room;
    const z = -length / 2 + 0.24;
    const points: Array<[number, number]> = [
      ...this.spec.staff.map((st) => st.at),
      ...this.spec.stations.flatMap((st) => [st.at, st.stand]),
      ...(PLACE_WORK[this.spec.key] ?? []).flatMap((w) => [w.boss.at, ...w.tasks.map((t) => t.at)]),
      ...(this.spec.regulars ?? []).map((r) => r.at),
    ];
    const clear = (x: number) => {
      const box = { minX: x - 0.9, maxX: x + 0.9, minZ: -length / 2, maxZ: -length / 2 + 2.4 };
      const hit = footprints.some((f) => f.height > 0.15 && f.maxX > box.minX && f.minX < box.maxX && f.maxZ > box.minZ && f.minZ < box.maxZ);
      return !hit && !points.some(([px, pz]) => px > box.minX - 0.4 && px < box.maxX + 0.4 && pz < box.maxZ + 0.4);
    };
    const tries: number[] = [];
    for (let step = 1.6; step < width / 2 - 1; step += 1.2) tries.push(width / 2 - step, -width / 2 + step);
    const x = tries.find(clear) ?? width / 2 - 1.6;
    this.restroomAt = { x, clear: tries.some(clear) };
    const holder = new THREE.Group();
    holder.name = 'restroom door';
    holder.position.set(x - 0.45, 0, z);
    holder.rotation.y = 0;
    const leaf = new THREE.Mesh(panelledLeaf(0.9, 2.1, 0.06), new THREE.MeshStandardMaterial({ color: 0x6a4326, roughness: 0.5 }));
    leaf.name = 'door_leaf';
    leaf.position.set(0.45, 1.05, 0);
    const pivot = new THREE.Group();
    pivot.add(leaf);
    holder.add(pivot);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.05, 2.2, 0.04), new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.8 }));
    frame.position.set(0.45, 1.1, -0.03);
    holder.add(frame);
    const sign = signBoard(['🚻 Toilet', 'Customers only'], 0.9, 0.36, '#1d4ed8', '#ffffff');
    sign.position.set(0.45, 2.45, 0.06);
    holder.add(sign);
    this.group.add(holder);
    this.addCard({
      id: `toilet_${this.spec.key}`, name: 'Toilet', description: 'The toilet at the back.',
      at: [x, z + 0.6], stand: [x, -length / 2 + 1.3],
      label: () => '🚽 Use the toilet',
      run: (host) => {
        const actor = host.actor;
        const result = host.director.perform([
          {
            id: 'into the toilet', actor, point: this.world(x, -length / 2 + 1.3), target: this.world(x, -length / 2), animation: { arms: 'reach' }, seconds: 0.7, effectAt: 0.6, ifStuck: 'snap',
            effect: () => { pivot.rotation.y = -1.4; actor.root.visible = false; },
          },
          {
            id: 'in the toilet', actor, animation: { arms: 'rest' }, seconds: 3.2, effectAt: 0.95,
            effect: () => {
              host.backend.relieveBladder();
              host.backend.modifyNeed('hygiene', 3);
              host.say('🚽 *Flush* You wash your hands and come out relieved.', 'success');
            },
          },
        ], { locked: true });
        result.sequence?.onEnd(() => { actor.root.visible = true; pivot.rotation.y = 0; });
        if (!result.ok && result.reason) host.say(result.reason, 'info');
      },
    });
  }

  /**
   * A job here: the one in charge, who takes people on and keeps the book, and the place where
   * a shift is started. The shift's tasks are acted out in turn; it is paid once, when the last
   * is done, and not at all if the worker walks off.
   */
  private addWork(w: WorkSpec): void {
    addWork({ key: this.spec.key, name: this.spec.name, group: this.group, interactiveList: this.interactiveList, addNpc: (npc) => this.npcs.push(npc), world: (x, z) => this.world(x, z) }, w);
  }

  /** The station's choices; the one picked is acted out, and its money and goods change hands as it happens */
  private offer(st: StationSpec, host: PlaceHost, greet = false): void {
    // A hospital's bill: offered only while one is owed, first, at what is owed
    const owed = host.backend.hospitalBill;
    const choices = st.choices.flatMap((c): StationChoice[] => {
      if (!c.bill) return [c];
      if (owed <= 0) return [];
      const where = this.spec.name;
      return [{ ...c, price: undefined, effect: (backend) => {
        if (backend.payHospitalBill(where)) return true;
        backend.lastMoneyError = `The bill is ₦${owed.toLocaleString()} and you do not have it. Come back and settle it when you do.`;
        return false;
      }, note: `₦${owed.toLocaleString()}${c.note ? ` · ${c.note}` : ''}` }];
    }).sort((a, b) => Number(!!b.bill) - Number(!!a.bill));
    host.ask({
      who: st.who,
      role: st.role,
      text: owed > 0 && choices.some((c) => c.bill) ? `${greet ? greeted(st.text) : st.text} I see you were brought in by emergency: there is a bill of ₦${owed.toLocaleString()} to settle.` : greet ? greeted(st.text) : st.text,
      choices: choices.map((c) => ({
        label: c.label,
        note: c.price ? `₦${c.price.toLocaleString()}${c.note ? ` · ${c.note}` : ''}` : c.note,
        pick: () => {
          if (c.open) {
            PlaceOpeners.open(c.open, host);
            return;
          }
          if (c.amount) {
            this.askHowMuch(st, c, c.amount, host);
            return;
          }
          if (c.look && c.price && !host.backend.canPay(c.price)) {
            host.say(`That is ₦${c.price.toLocaleString()}. You do not have enough.`, 'warning');
            return;
          }
          if (c.look && this.npcs.some((n) => n.actor.name === 'Master Kazeem' && n.actor.sequence)) {
            host.say('Master Kazeem is with a customer. Have a seat and wait.', 'info');
            return;
          }
          const stand = this.world(st.stand[0], st.stand[1]);
          const look = this.world(st.at[0], st.at[1]);
          if (c.dance) {
            const done = host.director.perform({ id: `${st.id} ${c.label}`, actor: host.actor, point: stand, target: look, animation: { arms: 'rest' }, seconds: 0.3, effect: () => this.settle(c, host) });
            if (done.ok) host.emote('zanku', c.seconds ?? 8);
            return;
          }
          // A meal is eaten where it is seen: the plate (and the bottle) in front of them as they eat
          const meal = /Hunger \+/.test(c.note ?? '');
          // Sat down at a table, the food brought to them there, when the place has tables
          if (meal && c.sit && this.sitDownMeal(st, c, host)) return;
          if (c.sit) {
            this.sitAndDo(st, c, host, meal);
            return;
          }
          const held = c.holds ? fromKit(c.holds) : null;
          const done = host.director.perform({
            id: `${st.id} ${c.label}`,
            actor: host.actor,
            point: stand,
            target: look,
            animation: { arms: meal ? 'eat' : c.arms ?? 'reach', legs: c.sit ? 'sit' : c.legs ?? 'stand' },
            seconds: c.seconds ?? 2,
            effectAt: c.sit ? 0.9 : 0.6,
            ifStuck: 'snap',
            effect: () => this.settle(c, host),
          });
          if (held && done.ok) {
            // (a bar held low, where the hands hang)
            host.actor.carry(held);
            held.position.set(0, 0.82, 0.17);
          }
          done.sequence?.onEnd(() => {
            if (held && host.actor.carried === held) host.actor.letGo();
            if (c.legs) host.actor.pose = { legs: 'stand', arms: 'rest' };
          });
          if (meal && done.ok && done.sequence) this.serve(c, host, done.sequence);
          if (st.tended && done.ok) this.attend(st, host, c.seconds ?? 5, st.stand);
        },
      })),
    });
  }

  /** Asks how much, then acts it out at the station; the money moves at the hand-over */
  private askHowMuch(st: StationSpec, c: StationChoice, a: StationAmount, host: PlaceHost): void {
    askAmount({
      who: st.who, role: st.role, text: a.ask, action: a.action, symbol: a.symbol, most: a.most(host.backend), worth: a.worth,
      pick: (amount) => {
        const typed: StationChoice = { label: c.label, arms: c.arms, seconds: c.seconds, effect: (backend) => a.effect(backend, amount), said: a.said(amount) };
        host.director.perform({
          id: `${st.id} ${c.label}`,
          actor: host.actor,
          point: this.world(st.stand[0], st.stand[1]),
          target: this.world(st.at[0], st.at[1]),
          animation: { arms: c.arms ?? 'reach', legs: 'stand' },
          seconds: c.seconds ?? 2,
          effectAt: 0.6,
          ifStuck: 'snap',
          effect: () => this.settle(typed, host),
        });
      },
    });
  }

  /**
   * The plate a meal is eaten from, put down in front of the player the moment they start eating
   * (on the table when sitting, in the hand when standing) and cleared when they are done.
   */
  private serve(c: StationChoice, host: PlaceHost, sequence: Sequence): void {
    const label = c.label.toLowerCase();
    const food = /jollof|rice|fried rice/.test(label) ? 0xea580c : /amala|ewedu|eba|pounded|semo/.test(label) ? 0x6b4f2a : /okra|soup|vegetable/.test(label) ? 0x4d7c0f
      : /suya|asun|meat|chicken|goat|fish/.test(label) ? 0x7c2d12 : /shawarma|sandwich|bread/.test(label) ? 0xfde68a : /chips|plantain|dodo/.test(label) ? 0xfacc15 : 0xd97706;
    const plate = new THREE.Group();
    plate.name = 'served meal';
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.03, 18), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 }));
    const heap = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: food, roughness: 0.8 }));
    heap.scale.set(1.1, 0.6, 1.1);
    heap.position.y = 0.015;
    plate.add(dish, heap);
    if (/drink|coke|chapman|malt|beer|juice|water|wine|champagne|zobo/.test(label)) {
      const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.24, 10), new THREE.MeshStandardMaterial({ color: /coke|malt/.test(label) ? 0x3f1d0b : 0x166534, roughness: 0.3 }));
      bottle.position.set(0.22, 0.12, 0.05);
      plate.add(bottle);
    }
    const actor = host.actor;
    const here = new THREE.Vector3();
    const watch = () => {
      if (plate.parent || actor.sequence !== sequence || actor.pose.arms !== 'eat') return;
      // In front of them: on the table at a seat, held up in front when standing
      actor.worldPosition(here);
      const ahead = c.sit ? 0.5 : 0.34;
      plate.position.set(here.x - this.group.position.x + Math.sin(actor.yaw) * ahead, c.sit ? 0.78 : 1.02, here.z - this.group.position.z + Math.cos(actor.yaw) * ahead);
      plate.rotation.y = actor.yaw;
      this.group.add(plate);
    };
    this.ticks.push(watch);
    sequence.onEnd(() => {
      plate.removeFromParent();
      const i = this.ticks.indexOf(watch);
      if (i >= 0) this.ticks.splice(i, 1);
    });
  }

  /** What was built in the room, to find the seats in */
  private built: THREE.Object3D[] = [];
  /** Each seated station's seat: where to sit, which way, and where to step in from */
  public readonly seats = new Map<string, { seat: [number, number]; from: [number, number]; yaw: number; added: boolean }>();

  /** How high the first thing under a point of the room is, looking down from above head height (0 for bare floor) */
  public topAt(x: number, z: number): number {
    if (!this.tops || this.topsOf !== this.built.length) this.readTops();
    const list = this.tops!.get(`${Math.floor(x * 2)},${Math.floor(z * 2)}`);
    let top = 0;
    if (list) for (const t of list) {
      if (x < t.x0 || x > t.x1 || z < t.z0 || z > t.z1) continue;
      const d = (t.bz - t.cz) * (t.ax - t.cx) + (t.cx - t.bx) * (t.az - t.cz);
      if (Math.abs(d) < 1e-9) continue;
      const u = ((t.bz - t.cz) * (x - t.cx) + (t.cx - t.bx) * (z - t.cz)) / d;
      const v = ((t.cz - t.az) * (x - t.cx) + (t.ax - t.cx) * (z - t.cz)) / d;
      if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) continue;
      const y = u * t.ay + v * t.by + (1 - u - v) * t.cy;
      if (y > top && y <= 1.4) top = y;
    }
    return top;
  }

  /** Every face of what was built that looks up, below head height, by the half-metre square it is over (read once) */
  private tops: Map<string, Array<{ ax: number; ay: number; az: number; bx: number; by: number; bz: number; cx: number; cy: number; cz: number; x0: number; x1: number; z0: number; z1: number }>> | null = null;
  private topsOf = -1;
  private readTops(): void {
    const tops: NonNullable<PlaceInterior['tops']> = new Map();
    const o = this.group.position;
    this.group.updateMatrixWorld(true);
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), e = new THREE.Vector3();
    const matrix = new THREE.Matrix4();
    for (const root of this.built) if (root.visible) root.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh || mesh.name.startsWith('baked_people') || !mesh.geometry?.getAttribute('position') || (mesh as unknown as THREE.SkinnedMesh).isSkinnedMesh) return;
      const first = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
      if (first && first.transparent && first.opacity < 0.05) return;
      const position = mesh.geometry.getAttribute('position');
      const index = mesh.geometry.getIndex();
      const instanced = mesh as unknown as THREE.InstancedMesh;
      const copies = instanced.isInstancedMesh ? Math.min(400, instanced.count) : 1;
      for (let k = 0; k < copies; k++) {
        matrix.copy(mesh.matrixWorld);
        if (instanced.isInstancedMesh) {
          const own = new THREE.Matrix4();
          instanced.getMatrixAt(k, own);
          matrix.multiply(own);
        }
        const count = index ? index.count : position.count;
        for (let i = 0; i + 2 < count; i += 3) {
          const [p, q, r] = index ? [index.getX(i), index.getX(i + 1), index.getX(i + 2)] : [i, i + 1, i + 2];
          a.fromBufferAttribute(position, p).applyMatrix4(matrix).sub(o);
          b.fromBufferAttribute(position, q).applyMatrix4(matrix).sub(o);
          c.fromBufferAttribute(position, r).applyMatrix4(matrix).sub(o);
          if (Math.max(a.y, b.y, c.y) < 0.05 || Math.min(a.y, b.y, c.y) > 1.4) continue;
          n.subVectors(b, a).cross(e.subVectors(c, a)).normalize();
          if (Math.abs(n.y) < 0.35) continue;
          const face = { ax: a.x, ay: a.y, az: a.z, bx: b.x, by: b.y, bz: b.z, cx: c.x, cy: c.y, cz: c.z, x0: Math.min(a.x, b.x, c.x), x1: Math.max(a.x, b.x, c.x), z0: Math.min(a.z, b.z, c.z), z1: Math.max(a.z, b.z, c.z) };
          for (let gx = Math.floor(face.x0 * 2); gx <= Math.floor(face.x1 * 2); gx++) {
            for (let gz = Math.floor(face.z0 * 2); gz <= Math.floor(face.z1 * 2); gz++) {
              const key = `${gx},${gz}`;
              const list = tops.get(key);
              if (list) list.push(face);
              else tops.set(key, [face]);
            }
          }
        }
      }
    });
    this.tops = tops;
    this.topsOf = this.built.length;
  }

  /**
   * How a person sits on whatever seat is at (or within a step of) a point: where the middle of the
   * sitter goes, which way they face and how high the cushion is. A chair's back decides the way it
   * is sat on; a bench or a stool is sat on facing `yaw`. The sitter's back is against the seat's
   * back and their shins clear of its front (see SitFit). Null where there is nothing to sit on.
   */
  public fitSeat(x: number, z: number, yaw: number | null, reach = 0.5): { x: number; z: number; yaw: number; top: number; back: boolean } | null {
    const isSeat = (h: number) => h >= 0.3 && h <= 0.66;
    // A bar stool is higher than a chair, and small
    const stool = () => {
      const h = this.topAt(x, z);
      return h > 0.7 && h <= 0.85 && [0, 1, 2, 3].every((k) => this.topAt(x + Math.sin((k * Math.PI) / 2) * 0.32, z + Math.cos((k * Math.PI) / 2) * 0.32) < h - 0.1);
    };
    if (!stool() && !isSeat(this.topAt(x, z))) {
      let found: [number, number] | null = null;
      for (let r = 0.1; r <= reach && !found; r += 0.08) {
        for (let k = 0; k < 16 && !found; k++) {
          const a = (k / 16) * Math.PI * 2;
          if (isSeat(this.topAt(x + Math.sin(a) * r, z + Math.cos(a) * r))) found = [x + Math.sin(a) * (r + 0.08), z + Math.cos(a) * (r + 0.08)];
          if (found && !isSeat(this.topAt(found[0], found[1]))) found = [x + Math.sin(a) * r, z + Math.cos(a) * r];
        }
      }
      if (!found) return null;
      [x, z] = found;
    }
    const top = this.topAt(x, z);
    /** How far the cushion runs this way, and whether a back (or an arm) stands at the end of it */
    const run = (a: number): { to: number; back: boolean } => {
      let to = 0;
      // (the gap between two slats, or two cushions, is not the edge)
      const same = (d: number) => Math.abs(this.topAt(x + Math.sin(a) * d, z + Math.cos(a) * d) - top) < 0.09;
      while (to < 1.2 && (same(to + 0.03) || same(to + 0.055))) to += 0.03;
      let back = false;
      const at = (d: number) => this.topAt(x + Math.sin(a) * d, z + Math.cos(a) * d);
      for (let more = 0.02; more <= 0.16; more += 0.02) {
        const h = at(to + more);
        // Something that carries on behind at the same height is a table or a counter, not a back
        if (h > top + 0.2 && Math.abs(at(to + more + 0.36) - h) > 0.03) back = true;
      }
      return { to, back };
    };
    const square = yaw === null ? 0 : yaw;
    const sides = [0, 1, 2, 3].map((k) => ({ a: square + (k * Math.PI) / 2, ...run(square + (k * Math.PI) / 2) }));
    // The way it is sat on: away from its back; from the open side of an armchair; else as asked, or across it
    let face = 0;
    const backs = sides.map((s, i) => (s.back ? i : -1)).filter((i) => i >= 0);
    if (yaw !== null) face = 0;
    else if (backs.length === 1) face = (backs[0] + 2) % 4;
    else if (backs.length === 3) face = sides.findIndex((s) => !s.back);
    else if (backs.length === 2 && (backs[0] + 2) % 4 === backs[1]) {
      // Between two arms, or boxed in at both ends: across it, the way asked
      face = backs.includes(0) ? 1 : 0;
    } else if (backs.length === 2) {
      // A corner: away from the back along the seat's shorter way
      face = sides[backs[0]].to + sides[(backs[0] + 2) % 4].to <= sides[backs[1]].to + sides[(backs[1] + 2) % 4].to ? (backs[0] + 2) % 4 : (backs[1] + 2) % 4;
    } else face = sides[0].to + sides[2].to <= sides[1].to + sides[3].to ? 0 : 1;
    const ahead = sides[face], behind = sides[(face + 2) % 4], right = sides[(face + 1) % 4], left = sides[(face + 3) % 4];
    // On a chair, in the middle of it; on a bench, where asked, but not off its end
    const wide = right.to + left.to;
    const across = wide < 0.95 ? (right.to - left.to) / 2 : Math.max(0.3 - left.to, 0) - Math.max(0.3 - right.to, 0);
    const along = sitAlong(behind.back ? -behind.to : null, ahead.to);
    return {
      x: x + Math.sin(ahead.a) * along + Math.sin(right.a) * across,
      z: z + Math.cos(ahead.a) * along + Math.cos(right.a) * across,
      yaw: Math.atan2(Math.sin(ahead.a), Math.cos(ahead.a)),
      // A deep cushion gives under whoever sits on it
      top: top > 0.52 && top < 0.61 ? 0.52 : top,
      back: behind.back,
    };
  }

  /** How high the seat under a sitter is (its cushion, not a table edge over it) */
  public seatHeight(x: number, z: number): number {
    const top = this.topAt(x, z);
    return top >= 0.3 && top <= 0.75 ? top : 0.46;
  }

  /** Someone sat in the room: on the seat there is at that spot, at its height and the way it is sat on; a chair is put under them where there is none */
  private seatRegular(mesh: THREE.Mesh, r: { at: [number, number]; facing: number }): void {
    let fit = this.fitSeat(r.at[0], r.at[1], null, 0.7);
    if (fit && !fit.back) {
      // Nothing to lean on: facing the table they sit at, else the way given
      const table = this.tables.find((t) => r.at[0] > t.minX - 0.9 && r.at[0] < t.maxX + 0.9 && r.at[1] > t.minZ - 0.9 && r.at[1] < t.maxZ + 0.9);
      let face = r.facing;
      if (table) {
        const cx = Math.max(table.minX + 0.2, Math.min(table.maxX - 0.2, fit.x));
        const cz = Math.max(table.minZ + 0.2, Math.min(table.maxZ - 0.2, fit.z));
        face = Math.atan2(cx - fit.x, cz - fit.z);
      }
      fit = this.fitSeat(fit.x, fit.z, Math.round(face / (Math.PI / 2)) * (Math.PI / 2), 0.2) ?? fit;
    }
    if (!fit) {
      const chair = chairAt(r.at[0], r.at[1], r.facing);
      this.group.add(chair);
      this.built.push(chair);
      fit = { x: r.at[0], z: r.at[1], yaw: r.facing, top: 0.53, back: true };
    }
    // (the model sits with its underside 0.066 below its hips, which the rig has at 0.77)
    mesh.position.set(fit.x, fit.top - 0.704, fit.z);
    mesh.rotation.y = fit.yaw;
    this.busySeats.push([fit.x, fit.z]);
    this.sitters.push({ x: fit.x, z: fit.z, yaw: fit.yaw, top: fit.top });
  }

  /** Who sits here as part of the room, and every seat the player is offered, as they are sat on (for the tests) */
  public readonly sitters: Array<{ x: number; z: number; yaw: number; top: number }> = [];
  public readonly offered: Array<{ x: number; z: number; yaw: number; top: number; forward?: number; group: string }> = [];

  private readonly seated = new Map<string, boolean>();
  /** Is there a chair or a bench at this place by a table (looked once) */
  private hasSeat(key: string, seat: [number, number]): boolean {
    let known = this.seated.get(key);
    if (known === undefined) {
      const top = this.topAt(seat[0], seat[1]);
      known = top >= 0.3 && top <= 0.7;
      this.seated.set(key, known);
    }
    return known;
  }

  /** A surface to sit on at a point: above the knee, below a table, with floor in front for the feet (not a stage, not a bed's middle) */
  private seatTop(x: number, z: number): boolean {
    const top = this.topAt(x, z);
    if (top < 0.3 || top > 0.66) return false;
    // A deck, a stage or a platform is not a seat: one way across, at least, it has to end
    const ends = (dx: number, dz: number) => this.topAt(x + dx, z + dz) < top - 0.08 || this.topAt(x + dx, z + dz) > top + 0.15;
    if (!(ends(0.75, 0) && ends(-0.75, 0)) && !(ends(0, 0.75) && ends(0, -0.75))) return false;
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      if (this.topAt(x + Math.sin(a) * 0.6, z + Math.cos(a) * 0.6) < 0.25) return true;
    }
    return false;
  }

  /**
   * Where a seated station is sat: in the thing itself when it is a seat (a barber's chair, a
   * lounger), else on a seat beside where one stands (a bench before the stage); facing away from
   * its back when it has one, else toward what is watched or used. With nothing to sit on, a
   * chair is put down there facing it. Worked out once, when the room is built.
   */
  private seatFor(st: StationSpec): { seat: [number, number]; from: [number, number]; yaw: number; added: boolean } {
    const known = this.seats.get(st.id);
    if (known) return known;
    const [ax, az] = st.at;
    const [sx, sz] = st.stand;
    let seat: [number, number] | null = null;
    let itself = false;
    if (st.seat) {
      seat = st.seat.at;
      itself = true;
    } else if (this.seatTop(ax, az)) {
      seat = [ax, az];
      itself = true;
    } else {
      let best = Infinity;
      for (let dx = -1.2; dx <= 1.21; dx += 0.15) {
        for (let dz = -1.2; dz <= 1.21; dz += 0.15) {
          const d = Math.hypot(dx, dz);
          if (d > 1.2 || d >= best) continue;
          if (this.seatTop(sx + dx, sz + dz)) {
            best = d;
            seat = [sx + dx, sz + dz];
          }
        }
      }
    }
    let yaw: number;
    let back = false;
    let added = false;
    if (seat) {
      // Its back, if it has one, is against the cushion
      const own = this.fitSeat(seat[0], seat[1], null, 0.1);
      if (own?.back) {
        yaw = own.yaw;
        back = true;
      }
      yaw ??= itself ? Math.atan2(sx - ax, sz - az) : Math.atan2(ax - seat[0], az - seat[1]);
    } else {
      seat = [sx, sz];
      yaw = Math.atan2(ax - sx, az - sz);
      const chair = chairAt(sx, sz, yaw);
      this.group.add(chair);
      this.built.push(chair);
      back = true;
      added = true;
    }
    const fit = this.fitSeat(seat[0], seat[1], yaw!);
    if (fit) {
      seat = [fit.x, fit.z];
      yaw = fit.yaw;
      back = fit.back;
    }
    // Stepped into from the side nearer the way in when it has a back, else from in front
    const across: [number, number] = [Math.cos(yaw!), -Math.sin(yaw!)];
    const toStand = Math.sign((sx - seat[0]) * across[0] + (sz - seat[1]) * across[1]) || 1;
    const from: [number, number] = st.seat?.from ?? (back
      ? [seat[0] + across[0] * 0.62 * toStand, seat[1] + across[1] * 0.62 * toStand]
      : [seat[0] + Math.sin(yaw!) * 0.55, seat[1] + Math.cos(yaw!) * 0.55]);
    const found = { seat: [+seat[0].toFixed(2), +seat[1].toFixed(2)] as [number, number], from, yaw: yaw!, added };
    this.seats.set(st.id, found);
    return found;
  }

  /**
   * Something done sitting (a haircut, a film, a show, a drink at the bar): stepped into the seat,
   * sat there through it, paid for as it is done, and up again.
   */
  private sitAndDo(st: StationSpec, c: StationChoice, host: PlaceHost, meal: boolean): void {
    const { seat, from, yaw } = this.seatFor(st);
    const actor = host.actor;
    if (host.director.interrupt(actor) === 'locked') return;
    const arms: ArmPose = meal ? 'eat' : c.arms && c.arms !== 'reach' ? c.arms : 'rest';
    const top = this.seatHeight(seat[0], seat[1]);
    const sitPose = { legs: 'sit' as const, arms, height: top };
    const sitting = new Sequence(`${st.id} ${c.label}`, [actor]).add(
      steps.walk(actor, this.world(from[0], from[1]), { ifStuck: 'snap' }),
      steps.face(actor, yaw),
      steps.slide(actor, this.world(seat[0], seat[1]), 0.5),
      steps.setPose(actor, sitPose),
      steps.animate(actor, sitPose, c.seconds ?? 2, [{ at: 0.9, run: () => this.settle(c, host) }]),
      steps.setPose(actor, { legs: 'stand', arms: 'rest' }),
      steps.slide(actor, this.world(from[0], from[1]), 0.5),
    );
    if (!host.director.run(sitting)) return;
    if (meal) this.serve(c, host, sitting);
    if (c.look || st.tended) this.attend(st, host, c.seconds ?? 5);
  }

  /** Whoever works the chair walks to it, does the work (clippers in the barber's hand), and goes back to where they were standing */
  private attend(st: StationSpec, host: PlaceHost, seconds: number, standing?: [number, number]): void {
    const barber = this.npcs.find((n) => n.actor.name === st.who);
    if (!barber || barber.actor.sequence) return;
    const seat = standing ?? this.seatFor(st).seat;
    const across = st.tended?.seat;
    // (on the side they come from, so as not to walk through the chair)
    const side = barber.group.position.x < seat[0] ? -1 : 1;
    const beside = across ? this.world(across[0] + 0.62, across[1]) : this.world(seat[0] + 0.9 * side, seat[1] + 0.15);
    const customer = this.world(seat[0], seat[1]);
    const home = barber.actor.worldPosition(new THREE.Vector3());
    const homeYaw = barber.actor.homeYaw;
    const clippers = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.09, 0.18),
      new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.55, roughness: 0.35 })
    );
    const actor = barber.actor;
    const cut = new Sequence('the barber cuts', [actor]);
    if (across) cut.add(
      steps.walk(actor, beside, { ifStuck: 'snap', speed: 2.6 }),
      steps.face(actor, across[2]),
      steps.slide(actor, this.world(across[0], across[1]), 0.4),
      steps.animate(actor, { legs: 'sit', arms: 'reach', height: 0.485 }, Math.max(2, seconds - 2.5)),
      steps.setPose(actor, { legs: 'stand', arms: 'rest' }),
      steps.slide(actor, beside, 0.4),
      steps.walk(actor, home, { ifStuck: 'snap', speed: 1.6 }),
      steps.face(actor, homeYaw),
    );
    else cut.add(
      steps.walk(actor, beside, { nav: this.nav, ifStuck: 'snap', speed: 2 }),
      steps.face(actor, customer),
      steps.call('clippers out', () => { if (/barber/i.test(st.role)) actor.carry(clippers); }),
      steps.animate(actor, { arms: 'work' }, Math.max(2.5, seconds - home.distanceTo(beside) / 1.8 - 0.4)),
      steps.call('clippers down', () => { actor.letGo(); clippers.removeFromParent(); }),
      steps.walk(actor, home, { nav: this.nav, ifStuck: 'snap', speed: 1.8 }),
      steps.face(actor, homeYaw),
    );
    cut.onEnd(() => { actor.letGo(); clippers.removeFromParent(); });
    host.director.run(cut);
  }

  /** A free place at a table, nearest a point: where to sit, which way, where to come from, where the plate goes */
  private freeSeat(near: [number, number]): { key: string; seat: [number, number]; behind: [number, number]; yaw: number; plate: [number, number]; height: number; server: [number, number] } | null {
    const taken = [...(this.spec.regulars ?? []).map((r) => r.at), ...this.spec.staff.map((st) => st.at), ...this.busySeats];
    let best: ReturnType<PlaceInterior['freeSeat']> = null;
    let bestD = Infinity;
    for (const t of this.tables) {
      const w = t.maxX - t.minX;
      const d = t.maxZ - t.minZ;
      const along = w >= d;
      const length = along ? w : d;
      const count = Math.max(1, Math.floor(length / 0.9));
      for (let i = 0; i < count; i++) {
        const u = (along ? t.minX : t.minZ) + (i + 0.5) * (length / count);
        for (const side of [-1, 1]) {
          const edge = along ? (side < 0 ? t.minZ : t.maxZ) : side < 0 ? t.minX : t.maxX;
          const seat: [number, number] = along ? [u, edge + side * 0.45] : [edge + side * 0.45, u];
          const behind: [number, number] = along ? [u, edge + side * 1.15] : [edge + side * 1.15, u];
          const plate: [number, number] = along ? [u, edge - side * 0.22] : [edge - side * 0.22, u];
          // Facing the table: from the low side toward +, from the high side back
          const yaw = along ? (side < 0 ? 0 : Math.PI) : side < 0 ? Math.PI / 2 : -Math.PI / 2;
          // The server stands at the table beside them
          const server: [number, number] = along ? [u + 0.75, edge + side * 0.75] : [edge + side * 0.75, u + 0.75];
          const key = `${seat[0].toFixed(2)},${seat[1].toFixed(2)}`;
          if (this.seatsInUse.has(key)) continue;
          if (taken.some(([px, pz]) => Math.hypot(px - seat[0], pz - seat[1]) < 0.7)) continue;
          // Only where a chair or a bench stands
          if (!this.hasSeat(key, seat)) continue;
          const dd = Math.hypot(seat[0] - near[0], seat[1] - near[1]);
          if (dd < bestD) {
            bestD = dd;
            const fit = this.fitSeat(seat[0], seat[1], yaw, 0.25);
            best = { key, seat: fit ? [fit.x, fit.z] : seat, behind, yaw, plate, height: t.height, server };
          }
        }
      }
    }
    return best;
  }

  /**
   * Ordered at the counter, paid there; then to a free table, sat down, and the food is carried
   * out and put down in front of them; eaten sitting there; up again when it is finished.
   */
  private sitDownMeal(st: StationSpec, c: StationChoice, host: PlaceHost): boolean {
    const spot = this.freeSeat(st.stand);
    if (!spot) return false;
    const actor = host.actor;
    const order = host.director.perform({
      id: `${st.id} order ${c.label}`,
      actor,
      point: this.world(st.stand[0], st.stand[1]),
      target: this.world(st.at[0], st.at[1]),
      animation: { arms: 'reach' },
      seconds: 1.0,
      effectAt: 0.6,
      ifStuck: 'snap',
      effect: () => {
        // Ordered here, paid for once it is eaten
        if (c.price && !host.backend.canPay(c.price)) {
          host.say(`That is ₦${c.price.toLocaleString()}. You do not have enough.`, 'warning');
          return false;
        }
        host.say(`${st.who}: Sit down, I am bringing it.`, 'info');
        return true;
      },
    });
    if (!order.ok || !order.sequence) return true;
    order.sequence.onEnd((reason) => {
      if (reason === 'done') this.toTable(c, host, spot);
    });
    return true;
  }

  private toTable(c: StationChoice, host: PlaceHost, spot: NonNullable<ReturnType<PlaceInterior['freeSeat']>>): void {
    const actor = host.actor;
    let served = false;
    const plate = this.plateFor(c.label);
    this.seatsInUse.add(spot.key);
    const seat = this.world(spot.seat[0], spot.seat[1]);
    const behind = this.world(spot.behind[0], spot.behind[1]);
    const meal = new Sequence(`eat ${c.label}`, [actor]);
    meal.maxSeconds = 150;
    const chairTop = this.seatHeight(spot.seat[0], spot.seat[1]);
    meal.add(
      steps.walk(actor, behind, { ifStuck: 'snap' }),
      steps.face(actor, seat),
      steps.slide(actor, seat, 0.45),
      steps.face(actor, spot.yaw),
      steps.setPose(actor, { legs: 'sit', arms: 'rest', height: chairTop }),
      steps.call('call for the food', () => this.bring(spot, plate, () => { served = true; })),
      steps.until('the food comes', () => served, 45, 'continue'),
      steps.animate(actor, { arms: 'eat', height: chairTop }, c.seconds ?? 5, [{ at: 0.15, run: () => {
        c.effect?.(host.backend);
        if (c.item) host.backend.addItem(c.item);
        if (c.said) host.say(c.said, 'success');
      } }, { at: 0.95, run: () => {
        // The bill, when the plate is empty
        if (c.price && !host.backend.pay(c.price, `${c.label}, ${this.spec.name}`, 'FOOD_PURCHASE')) host.say(`₦${c.price.toLocaleString()} for the ${c.label.toLowerCase()}, and you do not have it. They let it go this time.`, 'warning');
      } }]),
      steps.call('done', () => { plate.removeFromParent(); }),
      steps.setPose(actor, { legs: 'stand', arms: 'rest' }),
      steps.slide(actor, behind, 0.45),
    );
    meal.onEnd(() => {
      plate.removeFromParent();
      this.seatsInUse.delete(spot.key);
    });
    host.director.run(meal);
  }

  /** The server carries the plate from the counter to the table, puts it down, and goes back */
  private bring(spot: NonNullable<ReturnType<PlaceInterior['freeSeat']>>, plate: THREE.Group, done: () => void): void {
    const staff = this.spec.staff[0];
    const from: [number, number] = staff ? [staff.at[0] + Math.sin(staff.facing) * 1.2, staff.at[1] + Math.cos(staff.facing) * 1.2] : [0, -2];
    if (!this.server) {
      const female = (staff?.gender ?? 'female') === 'female';
      this.server = new Figure(this.group, `${this.spec.key}-server`, 'Server', {
        gender: female ? 'female' : 'male', username: '', outfitColor: staff?.outfit ?? 0x15803d,
        outfit: female ? 'casual_blouse' : 'casual_tee', hairstyle: female ? 'braids' : 'short_crop',
      }, from, 0);
      const server = this.server;
      this.ticks.push((delta) => server.tick(delta));
    }
    const server = this.server;
    server.root.visible = true;
    server.place(from[0], from[1]);
    plate.position.set(0, 1.02, 0.36);
    plate.rotation.set(0, 0, 0);
    server.root.add(plate);
    server.walk([spot.server], () => {
      server.face(Math.atan2(spot.plate[0] - spot.server[0], spot.plate[1] - spot.server[1]));
      server.pose('stand', 'reach');
      server.hold(0.6, () => {
        // Down on the table in front of the player
        plate.removeFromParent();
        plate.position.set(spot.plate[0], spot.height + 0.01, spot.plate[1]);
        plate.rotation.y = spot.yaw;
        this.group.add(plate);
        done();
        server.pose('stand', 'rest');
        server.walk([from], () => { server.root.visible = false; });
      });
    }, { arms: 'carry', speed: 1.6 });
  }

  /** The plate of food (and the bottle with it) */
  private plateFor(label: string): THREE.Group {
    const l = label.toLowerCase();
    const food = /jollof|rice|fried rice/.test(l) ? 0xea580c : /amala|ewedu|eba|pounded|semo/.test(l) ? 0x6b4f2a : /okra|soup|vegetable/.test(l) ? 0x4d7c0f
      : /suya|asun|meat|chicken|goat|fish/.test(l) ? 0x7c2d12 : /shawarma|sandwich|bread/.test(l) ? 0xfde68a : /chips|plantain|dodo/.test(l) ? 0xfacc15 : 0xd97706;
    const plate = new THREE.Group();
    plate.name = 'served meal';
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.03, 18), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 }));
    const heap = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: food, roughness: 0.8 }));
    heap.scale.set(1.1, 0.6, 1.1);
    heap.position.y = 0.015;
    plate.add(dish, heap);
    if (/drink|coke|chapman|malt|beer|juice|water|wine|champagne|zobo/.test(l)) {
      const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.24, 10), new THREE.MeshStandardMaterial({ color: /coke|malt/.test(l) ? 0x3f1d0b : 0x166534, roughness: 0.3 }));
      bottle.position.set(0.22, 0.12, 0.05);
      plate.add(bottle);
    }
    return plate;
  }

  /** The moment it is done: paid for, the goods in the bag, what it does done */
  private settle(c: StationChoice, host: PlaceHost): boolean {
    const bag = host.backend.getData().inventory;
    if (c.needItem && !bag.some((e) => e.id === c.needItem)) {
      host.say('You need the right document in your bag first. Collect it at the right office, then come back.', 'warning');
      return false;
    }
    if (c.item && bag.some((e) => e.id === c.item!.id)) {
      host.say(`You already have ${c.item.name} in your bag.`, 'info');
      return false;
    }
    if (c.price && !host.backend.pay(c.price, `${c.label}, ${this.spec.name}`, c.item?.category === 'food' ? 'FOOD_PURCHASE' : 'SHOP_PURCHASE')) {
      host.say(`That is ₦${c.price.toLocaleString()}. You do not have enough.`, 'warning');
      return false;
    }
    if (c.item) host.backend.addItem(c.item);
    if (c.effect?.(host.backend) === false) {
      host.say(host.backend.lastMoneyError ?? 'That could not be done.', 'warning');
      return false;
    }
    if (c.look) PlaceLook.apply(c.look);
    if (c.said) host.say(c.said, 'success');
    return true;
  }

  /** Things in the room that move or change as the game goes on (a show on its stage), each frame */
  public readonly ticks: Array<(delta: number) => void> = [];
  /** Seats someone of the room's crowd is sitting on: never offered to the player */
  public readonly busySeats: Array<[number, number]> = [];
  /** Crowds the room keeps (a mall's shoppers): their bodies are solid to the player */
  public readonly crowds: Array<{ group?: THREE.Object3D; peopleNear(x: number, z: number, range: number, out: Array<{ x: number; z: number; r: number }>): void; settle?(fit: (x: number, z: number, yaw: number) => { x: number; z: number; top: number } | null): void }> = [];

  /** Everyone in the room's crowds near a point of the world, as bodies on the floor (world coordinates) */
  public peopleNear(x: number, z: number, range: number, out: Array<{ x: number; z: number; r: number }>): void {
    if (!this.crowds.length) return;
    const o = this.group.position;
    const from = out.length;
    for (const c of this.crowds) c.peopleNear(x - o.x, z - o.z, range, out);
    for (let i = from; i < out.length; i++) {
      out[i].x += o.x;
      out[i].z += o.z;
    }
  }
  /** Tables to sit at and eat, as built */
  private tables: Array<{ minX: number; maxX: number; minZ: number; maxZ: number; height: number }> = [];
  /** The one who carries a meal to the table: comes out when there is something to bring */
  private server: Figure | null = null;
  /** Seats taken by the player's own meals now, so two orders do not share a chair */
  private seatsInUse = new Set<string>();

  public onPlayerEntered(): void {
    if (this.spec.room.openAir && this.group.userData.beachLife) resumeOpenAirBeach(this.group);
    if (this.spec.room.openAir && this.group.userData.parkLife) resumeOpenAirPark(this.group);
  }

  public onPlayerLeft(): void {
    if (this.spec.room.openAir && this.group.userData.beachSea) releaseOpenAirBeach();
    if (this.spec.room.openAir && this.group.userData.parkLife) releaseOpenAirPark();
  }

  public update(delta: number, time: number): void {
    for (const npc of this.npcs) npc.update(delta, time);
    this.greeters?.tick(delta);
    for (const tick of this.ticks) tick(delta);
    if (this.spec.room.openAir && this.group.userData.beachSea) tickOpenAirBeach(delta);
    if (this.spec.room.openAir && this.group.userData.parkLife) tickOpenAirPark(delta);
  }

  /**
   * Keep the player on the open-air plot / in the marked swim zone. Returns immersion 0..1.
   * No-op when this place is not an open-air beach with a swim zone.
   */
  public constrainOpenAirPlayer(playerPos: THREE.Vector3): number {
    const zone = this.group.userData.swimZone as SwimZone | undefined;
    if (!this.spec.room.openAir || !zone) return 0;
    const ox = this.group.position.x;
    const oz = this.group.position.z;
    const localX = playerPos.x - ox;
    const localZ = playerPos.z - oz;
    const { width, length } = this.spec.room;
    const next = constrainBeachSwim(localX, localZ, zone, width / 2, length / 2);
    playerPos.x = ox + next.x;
    playerPos.z = oz + next.z;
    if (next.immersion > 0.05) playerPos.y = Math.min(playerPos.y, zone.surfaceY - next.immersion * 0.55);
    else if (playerPos.y < 0) playerPos.y = 0;
    return next.immersion;
  }
}
