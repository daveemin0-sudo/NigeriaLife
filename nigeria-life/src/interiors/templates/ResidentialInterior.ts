import { floorSurface, lightPool, repeated } from '../../graphics/Surfaces';
import { dressFloorPbr, dressWallPbr } from '../../housing/real/RoomMaterials';
import * as THREE from 'three';
import { LightBudget, parkLamp } from '../../graphics/LightBudget';
import { furnitureSettled } from '../../housing/real/RealFurniture';
import { Fridge } from '../../housing/Fridge';
import { HomeStaff } from '../../housing/HomeStaff';
import { HomeRepairs } from '../../housing/HomeRepairs';
import { Marriage } from '../../social/Marriage';
import { QuitNotice } from '../../housing/QuitNotice';
import type { LeaseView } from '../../life/Dues';
import { Activity } from '../../life/Activity';
import { Pets, PET_KINDS, PET_FOOD_PRICE } from '../../housing/Pets';
import { Garden, SEEDS } from '../../housing/Garden';
import { profileKey } from '../../backend/Profile';
import { RENDER_LAYERS, type InteriorDefinition } from '../InteriorTypes';
import { InteriorPrefabs } from '../InteriorPrefabs';
import { InteriorNPCMesh } from '../InteriorNPCMesh';
import type { InteractiveObject } from '../../world/World';
import { HomeShell, hasShell } from '../../housing/real/HomeShell';
import { HouseDecorationSystem, type PlacedItem } from '../../housing/HouseDecorationSystem';
import { Television, CHANNELS } from '../../housing/Television';
import { TV_SCREEN, buildFurniture, sitSpots } from '../../housing/FurnitureModels';
import { buildMansionParlour, mansionParlourBlocks, setMansionParlourNight } from '../../housing/real/MansionParlour';
import { buildMansionWing, setMansionWingNight } from '../../housing/real/MansionWing';
import { applyInteriorEnv } from '../../housing/real/InteriorEnv';
import {
  bathIsFilled,
  curtainsAreOpen,
  setBathFilled,
  setCurtainsOpen,
  toggleFireplace,
} from '../../housing/real/HomeLiveUses';
import {
  SHOW_HOME_PALETTES,
  applyShowHomePalette,
  isEstateMansionHome,
  showHomeClassFor,
} from '../../housing/real/ShowHomePalettes';
import { buildShowHomeDress, pieceFamily, setShowHomeDressNight } from '../../housing/real/ShowHomeDress';
import { Builder } from '../../world/kit/ArchKit';
import { PlaceActions, type PlaceAction, type PlaceHost } from '../../destinations/PlaceActions';
import type { NavGrid } from '../../interactions/NavGrid';
import { HomeLife, HOME, type MealPlace } from '../home/HomeLife';
import { buildHomeDressing, buildHomeDressingUpper } from '../home/HomeDress';
import type { HomeStandard } from '../../housing/HomeStandard';
import { type RoomForFurniture } from '../../housing/HouseDecorationSystem';
import { roomDoor, DOOR_STYLES, type DoorStyle } from '../../housing/MoreFurniture';
import { InteractionDirector, type InteractionDef } from '../../interactions/InteractionDirector';
import type { PoseState } from '../../interactions/Poses';
import { Sequence, steps } from '../../interactions/Sequence';
import { showGameToast } from '../../ui/GameToast';
import { planFor, briefOf, generatorPads, roomAt, STOREY_H, type HomeBrief, type HomePlan, type Fixture, type PlanRoom, type PlanWall, type Stairs } from '../../housing/HomePlan';
import { HomePower } from '../../housing/HomePower';
import { SoundEngine } from '../../audio/SoundEngine';

/** A door in one of the home's own doorways */
interface HomeDoor {
  id: string;
  name: string;
  /** The middle of the doorway, in the home's own space */
  x: number;
  z: number;
  /** Which way the wall runs: along x (0) or along z (a quarter turn) */
  yaw: number;
  /** Which side it swings to */
  swing: 1 | -1;
  holder: THREE.Group;
  leaf: THREE.Object3D | null;
  angle: number;
  style: string;
  /** The floor it is on, in a two-storey home */
  storey: number;
}
/** How wide the home's own doorways are */
const DOORWAY = 1.2;
/** The carport: how many cars it takes, side by side, and how wide each bay is */
const CARPORT_BAYS = 5;
const CARPORT_BAY = 3.4;

/** The uids of the four everyday pieces, and the cards that use them */
const CORE_TV = 'home_tv';
/**
 * Four dining chairs at a six-seat table's seats (its own frame: x ±0.95, z ±0.5), turned to face it, wherever
 * the table stands and however it is turned.
 */
function chairsRound(table: { x: number; z: number; turns: number; storey?: number }): Starter[] {
  const out: Starter[] = [];
  const a = (table.turns * Math.PI) / 2;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  for (const lx of [-0.97, 0.97]) {
    for (const lz of [-0.5, 0.5]) {
      // The seat turned with the table (a turn by a about the vertical: x' = x cos a + z sin a, z' = z cos a - x sin a)
      const x = table.x + lx * cos + lz * sin;
      const z = table.z + lz * cos - lx * sin;
      // Facing the table: a chair on its -x side faces +x (one turn), on its +x side faces -x (three)
      out.push({ id: 'dining_chair', x, z, turns: ((lx < 0 ? 1 : 3) + table.turns) % 4, ...(table.storey !== undefined ? { storey: table.storey } : {}) });
    }
  }
  return out;
}

const CORE_CARDS: Record<string, string> = { home_bed: 'flat-bed', home_sofa: 'flat-tv', home_fridge: 'flat-fridge', home_drum: 'flat-drum' };
const CORE_WORDS: Record<string, { name: string; category: string; description: string }> = {
  'flat-tv': { name: 'Sofa & TV', category: 'Home Entertainment', description: 'Sit down and watch the Super Eagles. A little energy comes back while you relax.' },
  'flat-bed': { name: 'Master Bed', category: 'Rest & Recovery', description: 'Lie down and sleep. Energy and health come back while you rest.' },
  'flat-drum': { name: 'Water Drum & Bucket', category: 'Home Essentials', description: 'Cold borehole water and the red bucket. A quick bath wakes you up.' },
  'flat-fridge': { name: 'Fridge', category: 'Kitchen', description: 'What you stocked it with: take something out, sit down and eat it.' },
};

type Starter = { uid?: string; id: string; x: number; z: number; turns: number; storey?: number };

export class ResidentialInterior {
  public group: THREE.Group;
  public interactiveList: InteractiveObject[] = [];
  public npcs: InteriorNPCMesh[] = [];
  public def: InteriorDefinition;
  /** Daily life in the apartment: bed, sofa and TV, fridge, bath */
  public life: HomeLife;

  // Animated elements
  private fanBlades: THREE.Mesh[] = [];
  private fanHeads: THREE.Group[] = [];
  private tvScreen: THREE.Mesh | null = null;
  /** The set on the living-room wall */
  public television!: Television;
  /** Sets the player has bought, by the piece of furniture each is */
  public readonly sets = new Map<string, Television>();
  private wallPaint!: THREE.MeshStandardMaterial;
  private floorMat!: THREE.MeshStandardMaterial;
  /** The floor's finish (FLOOR_STYLES), drawn as its own texture: marble with veins, parquet, terrazzo */
  private floorStyle = 'parquet_wood';
  /** How big the floor is now, metres (the plan sets it), so the tiles are the right size */
  private floorSize = { w: 32, l: 26 };

  /** The floor in its finish: canvas stand-in first, then CC0 PBR maps when loaded */
  private dressFloor(): void {
    const surface = floorSurface(this.floorStyle);
    const old = this.floorMat.map;
    this.floorMat.map = repeated(surface.map, this.floorSize.w / surface.metres, this.floorSize.l / surface.metres);
    this.floorMat.color.setHex(0xffffff);
    this.floorMat.needsUpdate = !old !== !this.floorMat.map;
    if (old && old !== this.floorMat.map) old.dispose();
    dressFloorPbr(this.floorMat, this.floorStyle, this.floorSize.w, this.floorSize.l);
  }

  /** Walls: plaster normal + roughness maps, paint colour as tint (CURSOR_PROMPT_HOMES D). */
  private dressWalls(): void {
    if (!this.wallPaint) return;
    dressWallPbr(this.wallPaint, Math.max(this.floorSize.w, this.floorSize.l), 3.2);
  }
  private furnitureIds: string[] = [];
  private animTime: number = 0;

  /** How well the home came furnished: set from the home the player rents or owns, each time they come in */
  public standard: HomeStandard = 'luxury';
  public static standardNow: (() => HomeStandard) | null = null;
  /** The player's own vehicles, as models, for the carport (set by the game) */
  public static carsOwned: (() => THREE.Object3D[]) | null = null;
  /** What the home came with, and in which homes */
  private kits: Array<{ object: THREE.Object3D; on: readonly HomeStandard[] }> = [];
  private kitSolids: Array<{ at: [number, number, number, number]; on: readonly HomeStandard[]; solid: { x: number; z: number; halfWidth: number; halfLength: number } | null }> = [];
  private coffeeTable!: THREE.Object3D;
  private tvUnit!: THREE.Object3D;
  private fridgeGroup!: THREE.Group;
  private carportCars = new THREE.Group();
  /** The furniture the home was built with, hidden once it has been handed over as the player's own pieces */
  private builtIns: THREE.Object3D[] = [];
  /** Luxury mansion parlour: architecture + 25+ real GLBs — kept after hand-over. */
  private mansionParlour: THREE.Group | null = null;
  private mansionParlourBlocksList: Array<{ x: number; z: number; halfWidth: number; halfLength: number }> = [];
  /** Last applied mansion day/night from sky hour (so captures only need setHour). */
  private mansionNightApplied: boolean | null = null;
  /** Luxury mansion wing: kitchen / beds / baths / study / landing. */
  private mansionWing: THREE.Group | null = null;
  private fixedSolids: Array<{ x: number; z: number; halfWidth: number; halfLength: number }> = [];
  /** Cards registered for mansion parlour live uses (fire / curtains / piano) */
  private parlourLiveIds: string[] = [];
  /** Set once the home's own furniture has become the player's, to move, put away or sell */
  private handedOver = false;
  private room!: RoomForFurniture;
  /** The doors in the home's own doorways */
  private doors: HomeDoor[] = [];
  /** What kind of home the player is coming into (set by the game): a self-contain, a room and parlour, so many bedrooms */
  public static briefNow: (() => HomeBrief) | null = null;
  /** The plan the home is built to now, and what was built for it */
  public plan: HomePlan | null = null;
  /** What was built for the plan, each its own piece of the room (so the camera can see past each one) */
  private planParts: THREE.Object3D[] = [];
  /** The cards of the fittings that are used (a toilet, a shower) */
  private planCards: string[] = [];
  private planSolids: Array<{ x: number; z: number; halfWidth: number; halfLength: number }> = [];
  private exitDoor!: THREE.Group;
  private exitCard!: InteractiveObject;
  private carport!: THREE.Group;
  private readonly doorsKey = profileKey('nigeria_life_home_doors_v1');

  /** This only stands in homes of these standards */
  private only(object: THREE.Object3D, ...on: HomeStandard[]): void {
    this.kits.push({ object, on });
    object.visible = on.includes(this.standard);
  }

  /** Floor taken up by something that only stands in homes of these standards */
  private onlyBlock(x: number, z: number, halfWidth: number, halfLength: number, ...on: HomeStandard[]): void {
    const entry = { at: [x, z, halfWidth, halfLength] as [number, number, number, number], on, solid: null as { x: number; z: number; halfWidth: number; halfLength: number } | null };
    if (on.includes(this.standard)) entry.solid = this.life.block(x, z, halfWidth, halfLength);
    this.kitSolids.push(entry);
  }

  /** The home the player is coming into: its name and where it is (set by the game) */
  public static homeName: (() => { name: string; area: string } | null) | null = null;
  /** Which of the player's homes it is: 'main' (the flat rented or bought) or a built house's plot (set by the game) */
  public static homeId: (() => string) | null = null;
  /** The lease of the rented home shown, when the landlord has served a quit notice on it */
  public static noticeNow: (() => LeaseView | null) | null = null;
  /** A generator was put outside: the compound of a built house can show it on the street too */
  public static onYard: (() => void) | null = null;

  /** The player is coming in: the home is furnished as what they rent or own, and called by its name */
  private gardenTimer = 0;

  /**
   * Interior HDRI via Game.renderer (World.ts is forbidden — Game exposes renderer publicly).
   * Street PMREM may already light materials if this is skipped.
   */
  private tryApplyInteriorHdri(): void {
    const g = (typeof window !== 'undefined'
      ? (window as unknown as { game?: { scene?: THREE.Scene; renderer?: THREE.WebGLRenderer } }).game
      : null);
    // Prefer walking parent to the scene if Game is not on window yet
    let scene = g?.scene ?? null;
    if (!scene) {
      let p: THREE.Object3D | null = this.group.parent;
      while (p && !(p as THREE.Scene).isScene) p = p.parent;
      scene = (p as THREE.Scene | null) ?? null;
    }
    const renderer = g?.renderer;
    if (scene && renderer) applyInteriorEnv(scene, renderer);
  }

  public onPlayerArriving(): void {
    // Each home its own furniture: a house just built comes in bare, for the player to furnish
    HouseDecorationSystem.getInstance().setHome(ResidentialInterior.homeId?.() ?? 'main');
    Fridge.get().setHome(ResidentialInterior.homeId?.() ?? 'main');
    this.applyPlan(planFor(ResidentialInterior.briefNow?.() ?? briefOf(null)));
    const standard = ResidentialInterior.standardNow?.() ?? this.standard;
    this.furnish(standard);
    this.settleFurniture();
    // Settle can move starters into the estate parlour — strip only for the villa mansion module.
    if (standard === 'luxury' && this.mansionParlour && isEstateMansionHome(this.showHomeContext())) {
      this.stripClutterInsideMansionParlour(this.mansionParlour);
    }
    const home = ResidentialInterior.homeName?.();
    this.def.name = home?.name ?? (standard === 'basic' ? 'Your room & parlour' : standard === 'comfortable' ? 'Your flat' : 'Your house');
    if (home?.area) this.def.districtName = home.area;
    HomeStaff.get().syncHome(this.group, this.plan, this.interactiveList);
    HomeRepairs.get().syncHome(this.group, this.plan, this.interactiveList);
    Marriage.get().syncHome(this.group, this.plan, this.interactiveList);
    if (this.plan) QuitNotice.sync(this.group, this.plan, this.interactiveList, this.exitDoor, () => ResidentialInterior.noticeNow?.() ?? null);
    this.applyPower();
    // In through the front door: on the ground floor
    this.setStorey(0);
    this.tryApplyInteriorHdri();
    // Before the first picture of it: whatever lamps came with the furniture are kept, not drawn
    this.lights?.adopt();
  }

  /** In: their own vehicles stand in the carport */
  public onPlayerEntered(): void {
    this.inside = true;
    this.parkCars();
    this.tryApplyInteriorHdri();
  }

  /**
   * The first time the player comes into a rented/owned property home, what it came with becomes
   * theirs (catalogue GLBs). A house they build on a plot stays bare for them to furnish. Built-in
   * kit meshes stay hidden after hand-over.
   */
  private handOver(standard: HomeStandard): void {
    const decor = HouseDecorationSystem.getInstance();
    const homeKey = decor.homeId === 'main' ? '' : `:${decor.homeId}`;
    const handedKey = profileKey(`nigeria_life_home_handed_over_v1${homeKey}`);
    let done = false;
    try {
      done = localStorage.getItem(handedKey) === '1';
    } catch {
      // No storage: handed over again each time the page is loaded, and adopt skips what is there
    }
    // Property homes (main / prop:*) come furnished; plot builds stay empty for the player
    const propertyHome = decor.homeId === 'main' || decor.homeId.startsWith('prop:');
    if (!done && propertyHome && decor.placed.length === 0) {
      decor.adopt(this.startersFor(standard));
      try {
        localStorage.setItem(handedKey, '1');
      } catch {
        // As above
      }
    }
    this.handedOver = true;
    for (const object of this.builtIns) object.visible = false;
    for (const kit of this.kits) kit.object.visible = false;
    for (const entry of this.kitSolids) {
      if (entry.solid) this.life.unblock(entry.solid);
      entry.solid = null;
    }
    for (const solid of this.fixedSolids) this.life.unblock(solid);
    this.fixedSolids = [];
  }

  /**
   * Luxury homes keep the finished mansion parlour (marble, tray ceiling, 25+ real pieces)
   * after hand-over. Box kits stay hidden.
   */
  private showHomeContext() {
    return {
      propertyId: ResidentialInterior.homeId?.() ?? '',
      brief: ResidentialInterior.briefNow?.() ?? null,
      homeName: ResidentialInterior.homeName?.()?.name ?? '',
    };
  }

  /**
   * The estate mansion's marble parlour (tray ceiling, TV wall, 25+ real pieces) and its wing, made the first
   * time the player comes home to one. They were made for everybody as the game started, and their models'
   * pictures alone held 230 MB on a phone whose player lives in a room in Mushin.
   */
  private buildMansion(): void {
    if (this.mansionParlour) return;
    // (its lamps are set for the hour on the next frame)
    this.mansionNightApplied = null;
    const mansionParlour = buildMansionParlour();
    mansionParlour.position.set(-6, 0, 4);
    this.mansionParlour = mansionParlour;
    const mansionWing = buildMansionWing();
    this.mansionWing = mansionWing;
    for (const root of [mansionParlour, mansionWing]) {
      root.traverse((o) => {
        o.layers.set(RENDER_LAYERS.INTERIOR);
        if (!(o as THREE.Mesh).isMesh) return;
        for (let p: THREE.Object3D | null = o; p && p !== root; p = p.parent) {
          if (/ceiling|tray|downlight/i.test(p.name)) {
            this.lids.push(o);
            o.visible = this.lidsShown;
            break;
          }
        }
      });
      this.group.add(root);
    }
  }

  private syncMansionParlour(standard: HomeStandard): void {
    const root = this.mansionParlour;
    if (!root) return;
    // Only the estate villa — not every luxury rent (penthouse keeps its own palette)
    const on = standard === 'luxury' && isEstateMansionHome(this.showHomeContext());
    root.visible = on;
    for (const b of this.mansionParlourBlocksList) this.life.unblock(b);
    this.mansionParlourBlocksList = [];
    if (!on) {
      // Parked parlour must not light the flat / duplex / penthouse
      root.traverse((n) => {
        if ((n as THREE.Light).isLight) (n as THREE.PointLight).intensity = 0;
      });
      return;
    }

    // Park the parlour on the plan sofa so it sits in the living room.
    const sofa = this.plan?.spots?.sofa;
    if (sofa) root.position.set(sofa.x, 0, sofa.z - 1.0);
    else root.position.set(-6, 0, 4);

    for (const [x, z, hw, hl] of mansionParlourBlocks(root.position.x, root.position.z)) {
      this.mansionParlourBlocksList.push(this.life.block(x, z, hw, hl));
    }

    // Luxury look: large-vein marble floor, warm greige walls (#D8CFC2) — never pure white.
    this.floorStyle = 'marble_vein';
    this.wallPaint.color.setHex(0xd8cfc2);
    this.dressFloor();
    this.dressWalls();
    // Clear stained plaster maps on shell walls — warm greige for the show home.
    this.group.traverse((n) => {
      const m = n as THREE.Mesh;
      if (!m.isMesh) return;
      let underParlour = false;
      for (let p: THREE.Object3D | null = m; p; p = p.parent) {
        if (p.name === 'mansion-parlour') {
          underParlour = true;
          break;
        }
      }
      if (underParlour) return;
      const named = /shell_wall|home_partition|upper_wall|parapet|home_front_wall/i.test(m.name || '');
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      for (const mat of mats) {
        const std = mat as THREE.MeshStandardMaterial;
        if (!std?.color || typeof std.color.getHex !== 'function') continue;
        const hex = std.color.getHex();
        const { r, g, b } = std.color;
        if (
          named
          || hex === 0xd97706
          || hex === 0xf97316
          || hex === 0xea580c
          || hex === 0xb45309
          || hex === 0xfaf8f5
          || hex === 0xf5f0e8
          || (r > 0.55 && g > 0.25 && g < 0.72 && b < 0.38)
        ) {
          std.color.setHex(0xd8cfc2);
          if (named && std.map) {
            std.map = null;
            std.normalMap = null;
            std.roughnessMap = null;
            std.roughness = 0.78;
            std.needsUpdate = true;
          }
        }
      }
    });

    // Remove (not hide) handed-over clutter and code window dressings that spoil the show parlour.
    this.stripClutterInsideMansionParlour(root);

    // Bind watch TV to the mansion parlour flat panel (code CRT panel stays hidden).
    let parlourScreen: THREE.Mesh | null = null;
    root.traverse((n) => {
      if ((n as THREE.Mesh).isMesh && n.name === 'tv_screen' && !parlourScreen) {
        parlourScreen = n as THREE.Mesh;
      }
    });
    if (parlourScreen) {
      this.television = new Television(parlourScreen);
    }
  }

  /**
   * Completely remove teal shutters / burglar bars / HomeDress crates / drum / fan / fridge
   * from the luxury parlour volume — visibility=false is not enough (review).
   */
  /** Show / hide the finished wing with the estate villa only. */
  private syncMansionWing(standard: HomeStandard): void {
    if (!this.mansionWing) return;
    this.mansionWing.visible = standard === 'luxury' && isEstateMansionHome(this.showHomeContext());
    // Lights ignore Object3D.visible — zero them when the wing is parked off for show homes
    if (!this.mansionWing.visible) {
      this.mansionWing.traverse((n) => {
        if ((n as THREE.Light).isLight) (n as THREE.PointLight).intensity = 0;
      });
    }
  }

  /**
   * Register fireplace / curtains / piano cards on the estate mansion parlour so §6 uses work
   * without placing those pieces from the catalogue.
   */
  private registerParlourLiveUses(standard: HomeStandard): void {
    for (const id of this.parlourLiveIds) {
      const at = this.interactiveList.findIndex((o) => o.id === id);
      if (at >= 0) this.interactiveList.splice(at, 1);
      PlaceActions.unregister(id);
    }
    this.parlourLiveIds = [];
    const root = this.mansionParlour;
    if (!root || !root.visible || standard !== 'luxury' || !isEstateMansionHome(this.showHomeContext())) return;

    const origin = this.group.position;
    const add = (
      id: string,
      mesh: THREE.Object3D,
      name: string,
      description: string,
      label: () => string,
      run: (host: PlaceHost) => void,
    ) => {
      const wx = origin.x + root.position.x + mesh.position.x;
      const wz = origin.z + root.position.z + mesh.position.z;
      this.interactiveList.push({
        mesh,
        id,
        name,
        category: 'Your home',
        description,
        interactionPoint: new THREE.Vector3(wx + 0.9, 0, wz + 0.6),
      });
      PlaceActions.register(id, { label, run });
      this.parlourLiveIds.push(id);
    };

    root.traverse((n) => {
      const kind = String(n.userData?.showParlourKind || '');
      if (kind === 'fireplace_mantel' && !this.parlourLiveIds.includes('mansion_fireplace')) {
        add(
          'mansion_fireplace',
          n,
          'Fireplace',
          'Light the fire or put it out.',
          () => (n.userData.nlFireLit ? '🔥 Put the fire out' : '🔥 Light the fire'),
          (host) => {
            const now = toggleFireplace(n);
            host.say(now ? '🔥 Fire lit. The parlour feels warmer.' : 'Fire put out.', 'success');
          },
        );
      }
      if (kind === 'grand_piano' && !this.parlourLiveIds.includes('mansion_piano')) {
        add(
          'mansion_piano',
          n,
          'Grand piano',
          'Sit and play.',
          () => '🎹 Play the grand piano',
          (host) => {
            this.actOut(
              {
                mesh: n,
                modelType: 'grand_piano',
                x: root.position.x + n.position.x,
                z: root.position.z + n.position.z,
                turns: 3,
                uid: 'mansion_piano',
                id: 'grand_piano',
              } as PlacedItem,
              host,
              [{ pose: { arms: 'reach' }, seconds: 4.5, effect: () => {
                host.backend.addSkillExp('music', 1);
                host.backend.modifyNeed('fun', 30);
                host.say('🎹 Soft chords on the grand piano. Music +1, Fun +30.', 'success');
              } }],
            );
          },
        );
      }
    });

    const curtains = root.getObjectByName('mansion-floor-curtains');
    if (curtains) {
      add(
        'mansion_curtains',
        curtains,
        'Parlour curtains',
        'Draw them open or closed.',
        () => (curtainsAreOpen(curtains) ? '🪟 Draw the curtains' : '🪟 Open the curtains'),
        (host) => {
          const open = !curtainsAreOpen(curtains);
          setCurtainsOpen(curtains, open);
          host.say(open ? 'Curtains opened to the garden.' : 'Curtains drawn.', 'info');
        },
      );
    }
  }

  /** Phase C: each non-mansion show home gets its own wall/floor/ceiling/curtain mood + dressed living. */
  private applyShowHomeLook(): void {
    const ctx = this.showHomeContext();
    if (isEstateMansionHome(ctx)) return;
    const klass = showHomeClassFor(ctx);
    if (!klass) return;
    const palette = SHOW_HOME_PALETTES[klass];
    this.floorStyle = palette.floorStyle;
    this.wallPaint.color.setHex(palette.wallHex);
    this.dressFloor();
    this.dressWalls();
    // Force shell walls off the shared ochre even if paint material was cloned
    this.group.traverse((n) => {
      const m = n as THREE.Mesh;
      if (!m.isMesh) return;
      let underMansion = false;
      for (let p: THREE.Object3D | null = m; p; p = p.parent) {
        if (p.name === 'mansion-parlour' || p.name === 'mansion-wing') {
          underMansion = true;
          break;
        }
      }
      if (underMansion) return;
      if (!/shell_wall|home_partition|upper_wall|parapet|home_front_wall/i.test(m.name || '')) return;
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      for (const mat of mats) {
        const std = mat as THREE.MeshStandardMaterial;
        if (std?.color) {
          std.color.setHex(palette.wallHex);
          std.roughness = 0.82;
        }
      }
    });
    applyShowHomePalette(this.group, palette);
    this.floorMat.roughness = palette.floorRoughness;
    // Dim glossy floor albedo a touch so white tile / light parquet do not blow day means
    if (this.floorMat.color) this.floorMat.color.multiplyScalar(0.88);

    // The home keeps its own sofa and television: they are the ones sat on and watched. The dress
    // brings no second set (see `owned` below)
    const decor = HouseDecorationSystem.getInstance();

    // Replace any prior dress; centre on sofa spot so living reads full (≥12 real pieces)
    const old = this.group.getObjectByName(`show-home-dress-${klass}`)
      ?? this.group.children.find((c) => /^show-home-dress-/.test(c.name || ''));
    if (old) old.parent?.remove(old);
    const sofa = this.plan?.spots?.sofa ?? { x: 0, z: 0 };
    // What the home has already (the bed slept in, its fan, its wardrobe) is not put in again beside it
    const owned = new Set(decor.placed.map((p) => pieceFamily(p.modelType)).filter((f): f is string => f !== null));
    const dress = buildShowHomeDress(klass, { x: sofa.x, z: sofa.z }, (kind) => owned.has(pieceFamily(kind) ?? ''));
    this.group.add(dress);
  }

  /** Public so evidence capture can re-strip after settle / re-furnish. */
  public stripClutterInsideMansionParlour(root: THREE.Group): void {
    const decor = HouseDecorationSystem.getInstance();
    const ox = root.position.x;
    const oz = root.position.z;
    const halfW = 8;
    const halfD = 7;
    const banned = /water_drum|drum_bucket|standing_fan|lontor_fan|ceiling_fan|double_door_fridge|sofa|tv_|home_cinema|coffee_table|floor_lamp|desk_lamp|tiger|generator|inverter|wardrobe|wine_wall|chinese_sofa|day_bed/i;
    const remove: typeof decor.placed = [];
    for (const item of [...decor.placed]) {
      if ((item.storey ?? 0) !== 0) continue;
      const dx = Math.abs(item.x - ox);
      const dz = Math.abs(item.z - oz);
      const inFootprint = dx <= halfW && dz <= halfD;
      const always = banned.test(item.modelType)
        || item.uid === 'home_drum'
        || item.uid === 'home_fridge'
        || item.uid === 'home_sofa'
        || item.uid === CORE_TV;
      if (inFootprint || always) remove.push(item);
    }
    for (const item of remove) {
      if (!decor.putAway(item.uid)) {
        item.mesh.removeFromParent();
        const idx = decor.placed.indexOf(item);
        if (idx >= 0) decor.placed.splice(idx, 1);
      }
    }

    // HomeDress crates / teal props — remove from the scene graph (not hide)
    for (const name of ['home_clutter', 'home_clutter_upper']) {
      const clutter = this.group.getObjectByName(name);
      if (clutter?.parent) clutter.parent.remove(clutter);
    }

    // Scene-graph purge: fans, drums, burglar windows, teal shutters, black skirting boxes,
    // cream window cards, grey cylinders — by world position inside the parlour volume.
    const doomed: THREE.Object3D[] = [];
    const world = new THREE.Vector3();
    this.group.traverse((o) => {
      if (o === root) return;
      let underParlour = false;
      for (let p: THREE.Object3D | null = o; p; p = p.parent) {
        if (p === root || p.name === 'mansion-parlour') {
          underParlour = true;
          break;
        }
      }
      if (underParlour) return;

      o.getWorldPosition(world);
      // Convert to residence-local (group origin)
      this.group.worldToLocal(world);
      const dx = Math.abs(world.x - ox);
      const dz = Math.abs(world.z - oz);
      const near = dx <= halfW + 3 && dz <= halfD + 3;

      const nm = String(o.name || '');
      const kind = String(o.userData?.modelType || '');
      if (/^window$/i.test(nm) && near) {
        doomed.push(o);
        return;
      }
      if (/standing_fan|lontor_fan|water_drum|drum_bucket|double_door_fridge|ceiling_fan/i.test(kind)
        || /^real:(standing_fan|water_drum|drum_bucket|double_door_fridge|lontor_fan|ceiling_fan)/i.test(nm)
        || /standing_fan|lontor_fan|water_drum/i.test(nm)) {
        if (near || /fan|drum/i.test(kind + nm)) doomed.push(o);
        return;
      }
      if (!near || !(o as THREE.Mesh).isMesh) return;
      const mesh = o as THREE.Mesh;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of mats) {
        const std = mat as THREE.MeshStandardMaterial;
        if (!std?.color?.getHex) continue;
        const hex = std.color.getHex();
        // Teal shutters / accent crates
        if (hex === 0x0f766e || hex === 0x115e59 || hex === 0x0d9488 || hex === 0x14b8a6) {
          doomed.push(o);
          return;
        }
        // Black skirting / wall boxes that are small props (not large architecture)
        if ((hex === 0x18181b || hex === 0x1c1917 || hex === 0x0f172a) && near) {
          const box = new THREE.Box3().setFromObject(o);
          const size = new THREE.Vector3();
          box.getSize(size);
          if (size.y < 1.2 && size.x < 1.6 && size.z < 1.6) {
            doomed.push(o);
            return;
          }
        }
        // Cream window cards / grey cylinders (HomeDress leftovers)
        if (hex === 0xf8fafc || hex === 0xe2e8f0) {
          const box = new THREE.Box3().setFromObject(o);
          const size = new THREE.Vector3();
          box.getSize(size);
          if (size.y < 1.0 && Math.max(size.x, size.z) < 1.2) {
            doomed.push(o);
            return;
          }
        }
        if (hex === 0x44403c || hex === 0x57534e) {
          const box = new THREE.Box3().setFromObject(o);
          const size = new THREE.Vector3();
          box.getSize(size);
          // Grey cylinder / tall thin prop
          if (size.y > 0.6 && size.y < 1.4 && Math.max(size.x, size.z) < 0.6) {
            doomed.push(o);
            return;
          }
        }
      }
    });
    for (const o of doomed) o.parent?.remove(o);
  }

  /** Night mood for evidence / evening hours. */
  public setMansionNight(night: boolean): void {
    if (this.mansionParlour) setMansionParlourNight(this.mansionParlour, night);
    if (this.mansionWing) setMansionWingNight(this.mansionWing, night);
    setShowHomeDressNight(this.group, night);
    // Modules exist on every residence; only the estate villa shows them. Use visibility / context.
    const showHome = !(this.mansionParlour?.visible) && !(this.mansionWing?.visible);
    // Invisible wing/parlour still emit SpotLights into the shared scene (~11+ intensity) — kill them
    for (const mod of [this.mansionParlour, this.mansionWing]) {
      if (!mod || mod.visible) continue;
      mod.traverse((n) => {
        if (!(n as THREE.Light).isLight) return;
        (n as THREE.PointLight).intensity = 0;
      });
    }
    // Non-mansion show homes: dim every PointLight in the shell so night means land in 45–90
    if (showHome) {
      this.group.traverse((n) => {
        if ((n as THREE.PointLight).isLight && (n as THREE.PointLight).type === 'PointLight') {
          if (n.name === 'show-home-key' || n.name === 'show-home-hemi') return;
          const L = n as THREE.PointLight;
          if (typeof L.intensity !== 'number') return;
          if (L.userData.__showDayI == null) L.userData.__showDayI = L.intensity;
          L.intensity = night ? (L.userData.__showDayI as number) * 0.035 : (L.userData.__showDayI as number);
          return;
        }
        if ((n as THREE.AmbientLight).isLight && (n as THREE.AmbientLight).type === 'AmbientLight') {
          const L = n as THREE.AmbientLight;
          if (L.userData.__showDayI == null) L.userData.__showDayI = L.intensity;
          L.intensity = night ? (L.userData.__showDayI as number) * 0.06 : (L.userData.__showDayI as number);
          return;
        }
        if (!(n as THREE.Mesh).isMesh) return;
        // Ceiling fixtures use MeshBasic (always-lit) — dim the box / glow so night is night
        let underCeiling = n.name === 'ceiling_light';
        for (let p: THREE.Object3D | null = n; p && !underCeiling; p = p.parent) {
          if (p.name === 'ceiling_light' || p.name === 'pop ceiling') underCeiling = true;
        }
        if (!underCeiling && !n.userData.powerGlow) return;
        const mats = Array.isArray((n as THREE.Mesh).material)
          ? ((n as THREE.Mesh).material as THREE.Material[])
          : [(n as THREE.Mesh).material as THREE.Material];
        for (const mat of mats) {
          const basic = mat as THREE.MeshBasicMaterial;
          if (!basic?.isMeshBasicMaterial || !basic.color) continue;
          if (basic.userData.__dayBasicHex == null) basic.userData.__dayBasicHex = basic.color.getHex();
          basic.color.setHex(night ? 0x1c1c22 : (basic.userData.__dayBasicHex as number));
        }
      });
    }
    // Dim interior HDRI so night is not daylight with dark windows
    let scene: THREE.Scene | null = null;
    const g = (typeof window !== 'undefined'
      ? (window as unknown as { game?: { scene?: THREE.Scene } }).game
      : null);
    scene = g?.scene ?? null;
    if (!scene) {
      let p: THREE.Object3D | null = this.group;
      while (p && !(p as THREE.Scene).isScene) p = p.parent;
      scene = (p as THREE.Scene | null) ?? null;
    }
    if (scene) {
      if (scene.userData.__dayEnvIntensity == null) {
        scene.userData.__dayEnvIntensity = scene.environmentIntensity ?? 0.55;
      }
      scene.environmentIntensity = night
        ? 0.02
        : Math.min(0.22, (scene.userData.__dayEnvIntensity as number) || 0.22);
    }
    // Dim house POP / storey lights so night is actually night
    const storeyNightMul = showHome ? 0.03 : 0.1;
    const emissiveNightMul = showHome ? 0.08 : 0.25;
    for (const light of this.storeyLights ?? []) {
      light.traverse((n) => {
        if ((n as THREE.Light).isLight) {
          const L = n as THREE.Light;
          if (L.userData.__dayIntensity == null) L.userData.__dayIntensity = (L as THREE.PointLight).intensity ?? 1;
          (L as THREE.PointLight).intensity = night
            ? (L.userData.__dayIntensity as number) * storeyNightMul
            : (L.userData.__dayIntensity as number);
        }
        if ((n as THREE.Mesh).isMesh) {
          const mats = Array.isArray((n as THREE.Mesh).material)
            ? ((n as THREE.Mesh).material as THREE.Material[])
            : [(n as THREE.Mesh).material as THREE.Material];
          for (const mat of mats) {
            const std = mat as THREE.MeshStandardMaterial;
            if (std?.emissive) {
              if (std.userData.__dayEmissive == null) std.userData.__dayEmissive = std.emissiveIntensity;
              std.emissiveIntensity = night
                ? (std.userData.__dayEmissive as number) * emissiveNightMul
                : (std.userData.__dayEmissive as number);
            }
          }
        }
      });
    }
    const pop = this.group.getObjectByName('pop ceiling');
    pop?.traverse((n) => {
      if (!(n as THREE.Mesh).isMesh) return;
      const mats = Array.isArray((n as THREE.Mesh).material)
        ? ((n as THREE.Mesh).material as THREE.Material[])
        : [(n as THREE.Mesh).material as THREE.Material];
      for (const mat of mats) {
        const basic = mat as THREE.MeshBasicMaterial;
        if (basic?.color && n.userData.powerGlow) {
          basic.color.setHex(night ? (showHome ? 0x1a1a1e : 0x3f3f46) : 0xfff1c8);
        }
        const std = mat as THREE.MeshStandardMaterial;
        if (std?.emissive) {
          if (std.userData.__dayEmissive == null) std.userData.__dayEmissive = std.emissiveIntensity;
          std.emissiveIntensity = night
            ? (std.userData.__dayEmissive as number) * (showHome ? 0.06 : 0.2)
            : (std.userData.__dayEmissive as number);
        }
      }
    });
  }

  /** Shows what a home of this standard came with, and makes it, and only it, solid. */
  public furnish(standard: HomeStandard): void {
    this.standard = standard;
    for (const kit of this.kits) kit.object.visible = kit.on.includes(standard);
    for (const entry of this.kitSolids) {
      const wanted = entry.on.includes(standard);
      if (wanted && !entry.solid) entry.solid = this.life.block(...entry.at);
      if (!wanted && entry.solid) {
        this.life.unblock(entry.solid);
        entry.solid = null;
      }
    }
    this.handOver(standard);
    // Mansion parlour + wing survive hand-over: architecture + licensed GLBs, not the old box kit.
    if (standard === 'luxury' && isEstateMansionHome(this.showHomeContext())) this.buildMansion();
    this.syncMansionParlour(standard);
    this.syncMansionWing(standard);
    this.life.reblock();
    // The player's own furniture keeps its floor
    HouseDecorationSystem.getInstance().attach(this.room);
    // Non-mansion show homes: distinct wall / floor / ceiling / curtain palette
    this.applyShowHomeLook();
    this.furnitureChanged();
    const basic = standard === 'basic';
    const luxury = standard === 'luxury';
    // Luxury mansion parlour owns the living room — hide the kit TV / coffee stand-ins.
    this.tvUnit.visible = this.tvUnit.visible && !luxury;
    if (this.tvScreen) this.tvScreen.visible = !!this.tvScreen.parent?.visible && !luxury;
    this.coffeeTable.visible = this.coffeeTable.visible && !luxury;
    this.fridgeGroup.scale.setScalar(basic ? 0.92 : 1);
    this.registerParlourLiveUses(standard);
  }

  /** The carport has the player's own vehicles in it, one to a bay, up to five, and nothing if they have none */
  private parkCars(): void {
    this.carportCars.clear();
    const cars = (ResidentialInterior.carsOwned?.() ?? []).slice(0, CARPORT_BAYS);
    cars.forEach((car, i) => {
      // Side by side down the carport, nose to the house
      car.position.set(0, 0, (i - (CARPORT_BAYS - 1) / 2) * CARPORT_BAY);
      car.rotation.set(0, -Math.PI / 2, 0);
      car.visible = true;
      this.carportCars.add(car);
    });
  }

  constructor() {
    this.group = new THREE.Group();
    // Isolated coordinate area for residential interior
    const origin = new THREE.Vector3(260, 0, 440);
    this.group.position.copy(origin);
    this.life = new HomeLife(this.group, origin);

    this.def = {
      id: 'interior_residence',
      name: 'Victoria Luxury Apartment & Residence',
      type: 'residence',
      tier: 'tier3_simulated',
      districtName: 'Victoria Island Residential Compound',
      streetBuildingId: 'villa-compound',
      streetEntrance: new THREE.Vector3(-14, 0, -45),
      streetExitRotation: Math.PI / 2,
      interiorOrigin: origin,
      playerSpawnOffset: new THREE.Vector3(0, 0, 8),
      exitDoorOffset: new THREE.Vector3(0, 0, 11),
      cameraOffset: new THREE.Vector3(0, 16, 20),
      ambientLightColor: 0xffedd5,
      // Warm fill so cutaway / aerial views still read furniture colour, not silhouettes
      ambientLightIntensity: 1.72,
      rooms: [
        {
          id: 'residence_main',
          name: 'Executive Duplex Apartment',
          size: { width: 30, length: 24, height: 4.2 },
          centerOffset: new THREE.Vector3(0, 0, 0),
          floorColor: 0xf8fafc,
          wallColor: 0xd97706, // Warm Ochre / Mustard Yellow (Screenshot 5)
        },
      ],
      // What can be done here is registered in build3DInterior and acted out by HomeLife
      stations: [],
      npcs: [],
    };

    this.build3DInterior();
    // Every lamp of the house kept, four real lights drawn (src/graphics/LightBudget.ts)
    this.lights = new LightBudget(this.group);
    HomePower.get().subscribe(() => this.applyPower());
  }

  // --- Light at home (src/housing/HomePower.ts) -------------------------------------------------

  private lamp: THREE.Group | null = null;
  private lights: LightBudget | null = null;
  /** The villa's ceilings: hidden while the camera looks down into the house from above, as the plan's are */
  private lids: THREE.Object3D[] = [];
  private lidsShown = true;
  /** The home whose shaders were last made: a different one (the villa after a flat) has them made again */
  private warmedFor = '';

  /** Behind the fade: the furniture models come in before the room is shown (within twelve seconds) */
  public async ready(): Promise<void> {
    await Promise.all([furnitureSettled(12_000), this.raiseShell()]);
  }

  public rewarm(): boolean {
    const home = `${ResidentialInterior.homeId?.() ?? 'main'}:${ResidentialInterior.standardNow?.() ?? this.standard}`;
    if (home === this.warmedFor) return false;
    this.warmedFor = home;
    return true;
  }

  /**
   * With power, the ceiling lights are on. Without it they go out, every television goes off, and
   * the rechargeable lantern by the door is lit: dim and warm, never dark.
   */
  public applyPower(): void {
    const supply = HomePower.get().supply();
    const lit = supply.any;
    if (this.shell) this.shell.lampsOn = lit ? 1 : 0.04;
    this.group.traverse((o) => {
      if (o.userData.powerGlow) o.visible = lit;
      if (o.name !== 'ceiling_light') return;
      for (const child of o.children) {
        if (child instanceof THREE.PointLight) {
          child.userData.full ??= child.intensity;
          child.intensity = lit ? child.userData.full : 0;
        } else if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshBasicMaterial) {
          child.userData.lit ??= child.material.color.getHex();
          child.material.color.setHex(lit ? child.userData.lit : 0x475569);
        }
      }
    });
    if (!lit) for (const set of this.televisions()) if (set.on) set.turnOff();
    if (!this.lamp) {
      const lamp = buildFurniture('table_lamp') ?? new THREE.Group();
      lamp.name = 'rechargeable_lamp';
      // Keep a PointLight in the scene at intensity 0 so materials are not recompiled when NEPA fails
      const light = new THREE.PointLight(0xffb45c, 0, 16, 1.4);
      light.name = 'rechargeable_lamp_light';
      light.position.y = 1.4;
      parkLamp(light);
      lamp.add(light);
      this.group.add(lamp);
      this.lamp = lamp;
    }
    if (this.plan) this.lamp.position.set(this.plan.entrance.x + 1.2, 0, this.plan.frontZ - 1.6);
    const light = this.lamp.getObjectByName('rechargeable_lamp_light') as THREE.PointLight | undefined;
    if (light) light.intensity = lit ? 0 : 2.2;
    this.lamp.visible = !lit;
    this.lamp.userData.on = !lit;
  }

  private powerLabel(item: PlacedItem): string {
    const power = HomePower.get();
    if (item.modelType === 'solar_inverter') {
      const battery = power.battery();
      const supply = power.supply();
      return `🔋 Inverter: battery ${Math.round(battery ?? 0)}%${supply.source === 'inverter' ? ', running the house' : supply.grid ? ', charging from NEPA' : ''}`;
    }
    const gen = power.generator(item.uid);
    if (!gen) return '⚡ Generator, move it or sell it';
    const state = gen.running ? 'running' : gen.spec.auto ? (gen.on ? 'on automatic' : 'switched off') : 'off';
    return `⚡ ${gen.spec.name}: ${gen.litres.toFixed(1)} of ${gen.spec.tank} L, ${state}`;
  }

  private powerChoices(item: PlacedItem, host: PlaceHost, choices: Array<{ label: string; note?: string; pick: () => void }>): void {
    const power = HomePower.get();
    if (item.modelType === 'solar_inverter') {
      choices.push({
        label: 'Check the battery',
        note: 'Charges from NEPA and the sun',
        pick: () => this.actOut(item, host, [{ pose: { arms: 'reach' }, seconds: 1.2, effect: () => {
          const battery = Math.round(power.battery() ?? 0);
          host.say(`The inverter display reads ${battery}%. ${power.describe()}`, 'info');
        } }]),
      });
      return;
    }
    const gen = power.generator(item.uid);
    if (!gen) return;
    const quote = power.fillQuote(item.uid);
    if (gen.spec.auto) {
      choices.push(gen.on
        ? { label: 'Switch it off', note: 'It will not start by itself', pick: () => this.actOut(item, host, [{ pose: { arms: 'reach' }, seconds: 1, effect: () => { host.say(power.stop(item.uid).message, 'info'); } }]) }
        : { label: 'Put it on automatic', note: 'Starts itself when NEPA goes', pick: () => this.actOut(item, host, [{ pose: { arms: 'reach' }, seconds: 1, effect: () => { const r = power.start(item.uid); host.say(r.message, r.ok ? 'success' : 'warning'); } }]) });
    } else if (gen.on) {
      choices.push({ label: 'Switch it off', pick: () => this.actOut(item, host, [{ pose: { arms: 'reach' }, seconds: 1, effect: () => { host.say(power.stop(item.uid).message, 'info'); } }]) });
    } else {
      choices.push({
        label: 'Pull the cord and start it',
        note: `${gen.litres.toFixed(1)} L in the tank`,
        pick: () => this.actOut(item, host, [{ pose: { arms: 'reach' }, seconds: 1.6, effect: () => {
          SoundEngine.getInstance().playGeneratorPull();
          const started = power.start(item.uid);
          host.say(started.message, started.ok ? 'success' : 'warning');
          // A Tiger at night: the whole compound hears it
          const hour = host.hour();
          if (started.ok && (hour >= 22 || hour < 6)) {
            host.backend.modifyNeed('social', -5);
            setTimeout(() => host.say('A neighbour shouts across: "Abeg, off that gen! People dey sleep!" Social -5.', 'info'), 1800);
          }
        } }]),
      });
    }
    if (quote && quote.litres >= 0.1) {
      choices.push({
        label: `Send for ${gen.spec.fuel} to fill it`,
        note: `${quote.litres} L, ₦${quote.cost.toLocaleString()} with the errand`,
        pick: () => this.actOut(item, host, [{ pose: { arms: 'reach' }, seconds: 2.4, effect: () => {
          const filled = power.fill(item.uid);
          host.say(filled.message, filled.ok ? 'success' : 'warning');
        } }]),
      });
    }
  }

  /** Floor map used to walk around the furniture and through the doorways. */
  public get nav(): NavGrid {
    return this.life.nav;
  }

  public onPlayerLeft(): void {
    this.inside = false;
    this.life.playerLeft();
    // A piece half put down is not left standing in the air
    HouseDecorationSystem.getInstance().cancel();
    // Out of the house: next time in, the ground floor
    if (this.storey !== 0 || this.climbing) this.setStorey(0);
    ResidentialInterior.onStorey?.(0, 0);
  }

  /** Every television in the home, the one on the wall first. */
  public televisions(): Television[] {
    return [this.television, ...this.sets.values()];
  }

  /** The set someone sitting down is watching: one that is on, or the one on the wall. */
  private watched(): Television {
    return this.televisions().find((set) => set.on) ?? this.television;
  }

  /**
   * The furniture the player has put in the home has changed: each piece is something to walk
   * up to (sit on it, turn it on, move it, sell it), and what was sold is forgotten.
   */
  private furnitureChanged(): void {
    const decor = HouseDecorationSystem.getInstance();
    const origin = this.group.position;
    for (const id of this.furnitureIds) PlaceActions.unregister(id);
    this.furnitureIds = [];
    for (let i = this.interactiveList.length - 1; i >= 0; i--) {
      if (this.interactiveList[i].id.startsWith('home_item_')) this.interactiveList.splice(i, 1);
    }
    const standing = new Set<string>();
    for (const item of decor.placed) {
      standing.add(item.uid);
      if (decor.placing?.moving === item) continue;
      const entry = decor.catalogueItem(item.id);
      const size = decor.footprint(item.modelType, item.turns);
      const face = decor.facing(item.turns);
      const reach = (face.x !== 0 ? size.width : size.depth) / 2 + 0.8;
      if (decor.kind(item.modelType).use === 'tv' && !this.sets.has(item.uid)) {
        const screen = item.mesh.getObjectByName(TV_SCREEN) as THREE.Mesh | undefined;
        if (screen) this.sets.set(item.uid, new Television(screen));
      }
      const core = CORE_CARDS[item.uid];
      if (core) {
        this.followCore(core, item, origin);
        continue;
      }
      const id = `home_item_${item.uid}`;
      this.furnitureIds.push(id);
      const outdoors = item.modelType === 'generator_small' || item.modelType === 'generator_big';
      const reachPoint = outdoors ? this.generatorStand(item) : new THREE.Vector3(origin.x + item.x + face.x * reach, 0, origin.z + item.z + face.z * reach);
      this.interactiveList.push({
        mesh: item.mesh,
        id,
        name: entry?.name ?? 'Furniture',
        category: 'Your furniture',
        description: entry?.description ?? 'Yours, to move or sell.',
        interactionPoint: reachPoint,
        storey: outdoors ? 0 : (item.storey ?? 0),
      });
      PlaceActions.register(id, this.furnitureAction(item));
    }
    // What stands upstairs is not seen from downstairs
    decor.showStorey(this.storey);
    // The plants as they stand, and each pet at its home
    this.refreshGarden();
    this.refreshPets();
    HomeStaff.get().syncHome(this.group, this.plan, this.interactiveList);
    HomeRepairs.get().syncHome(this.group, this.plan, this.interactiveList);
    ResidentialInterior.onYard?.();
    for (const uid of [...this.sets.keys()]) {
      if (!standing.has(uid)) this.sets.delete(uid);
    }
    // An everyday piece sold or put away takes its card with it
    if (this.handedOver) {
      for (const [uid, card] of Object.entries(CORE_CARDS)) {
        if (standing.has(uid) && decor.placing?.moving?.uid !== uid) continue;
        const at = this.interactiveList.findIndex((o) => o.id === card);
        if (at >= 0) this.interactiveList.splice(at, 1);
      }
    }
  }

  /**
   * One of the four everyday pieces (bed, sofa, fridge, water drum): its card keeps its name and
   * what it does, stands where the piece now is, and the walk to use it goes there. Moving,
   * putting away and selling it are on the card's second button.
   */
  private followCore(card: string, item: PlacedItem, origin: THREE.Vector3): void {
    const decor = HouseDecorationSystem.getInstance();
    const kind = decor.kind(item.modelType);
    const turn = (item.turns * Math.PI) / 2;
    const face = decor.facing(item.turns);
    const size = decor.footprint(item.modelType, item.turns);
    const onIt = (x: number, z: number) => new THREE.Vector3(item.x + x * Math.cos(turn) + z * Math.sin(turn), 0, item.z - x * Math.sin(turn) + z * Math.cos(turn));
    const reach = (face.x !== 0 ? size.width : size.depth) / 2 + 0.6;
    const front = new THREE.Vector3(item.x + face.x * reach, 0, item.z + face.z * reach);
    let stand = front;
    if (card === 'flat-bed' && kind.bed) {
      HOME.bed.root.copy(onIt(kind.bed.x, kind.bed.z));
      const sides = [onIt(kind.bed.side + 0.6, 0.3), onIt(-kind.bed.side - 0.6, 0.3)];
      HOME.bed.side.copy(sides.find((point) => this.life.nav.isFree(origin.x + point.x, origin.z + point.z)) ?? sides[0]);
      HOME.bed.top = kind.bed.top;
      HOME.bed.facing = turn;
      stand = HOME.bed.side;
    } else if (card === 'flat-tv' && kind.seat) {
      const spot = sitSpots(kind)[Math.floor(sitSpots(kind).length / 2)] ?? { ...kind.seat, top: kind.seat.top ?? 0.55 };
      HOME.sofa.seat.copy(onIt(spot.x, spot.z));
      HOME.sofa.front.copy(front);
      HOME.sofa.facing = Math.atan2(face.x, face.z);
      HOME.sofa.top = spot.top;
    } else if (card === 'flat-fridge') {
      HOME.fridge.position.set(item.x, 0, item.z);
      HOME.fridge.front.copy(front);
    } else if (card === 'flat-drum') {
      HOME.drum.position.set(item.x, 0, item.z);
      HOME.drum.front.copy(front);
    }
    const existing = this.interactiveList.find((o) => o.id === card);
    const entry: InteractiveObject = existing ?? { id: card, name: '', category: '', description: '', mesh: item.mesh, interactionPoint: new THREE.Vector3() };
    entry.mesh = item.mesh;
    entry.storey = item.storey ?? 0;
    this.coreStorey[card] = item.storey ?? 0;
    entry.interactionPoint.set(origin.x + stand.x, 0, origin.z + stand.z);
    if (!existing) {
      const words = CORE_WORDS[card];
      Object.assign(entry, words);
      this.interactiveList.push(entry);
    }
    PlaceActions.register(`${card}:move`, this.pieceChoices(item));
    PlaceActions.register('home_spouse', {
      label: () => {
        const m = Marriage.get().currentMarriage();
        return m ? `❤️ Gist with ${m.spouseName}` : '❤️ Gist with your spouse';
      },
      run: (host) => {
        const m = Marriage.get().currentMarriage();
        if (!m) return;
        host.ask({
          who: m.spouseName,
          role: 'Your Spouse',
          text: `Welcome home, my love! How was Lagos traffic today? I made sure the house is warm and there is fresh food in the fridge for you.`,
          choices: [
            {
              label: '🤗 Embrace & Gist (+25 Social, +20 Fun)',
              note: 'Free',
              pick: () => {
                host.director.perform({
                  id: 'gist with spouse',
                  actor: host.actor,
                  point: new THREE.Vector3(0.8, 0, 0.2),
                  target: new THREE.Vector3(0.8, 0, -1.2),
                  animation: { arms: 'wave' },
                  seconds: 2.0,
                  effectAt: 0.8,
                  effect: () => {
                    host.backend.modifyNeed('social', 25);
                    host.backend.modifyNeed('fun', 20);
                    showGameToast(`❤️ You shared a sweet hug and gist with ${m.spouseName}.`, 'success', 3600);
                  },
                });
              },
            },
            {
              label: '🍲 Ask what is in the fridge',
              note: 'Check fridge',
              pick: () => {
                showGameToast(`🍲 ${m.spouseName}: "I put hot pepper soup and jollof in the fridge for you, dear!"`, 'info', 4000);
              },
            },
          ],
        });
      },
    });
  }

  /** Move it, put it away, or sell it: for a piece whose card is for using it */
  private pieceChoices(item: PlacedItem): PlaceAction {
    const decor = HouseDecorationSystem.getInstance();
    const name = decor.catalogueItem(item.id)?.name ?? 'Furniture';
    return {
      label: () => '🪑 Move, store or sell',
      run: (host) => host.ask({ who: name, role: 'Your furniture', text: 'What do you want to do with it?', choices: [
        { label: 'Move it', note: 'Free', pick: () => { decor.pickUp(item.uid); } },
        { label: 'Put it in storage', note: 'Place it again later, free', pick: () => { if (decor.putAway(item.uid)) host.say(`${name} is in storage. Find it under Storage in the catalogue.`, 'success'); } },
        { label: 'Sell it', note: `₦${decor.resaleValue(item).toLocaleString()} back`, pick: () => { const sold = decor.sell(item.uid); if (sold.ok) host.say(`${name} sold. ₦${sold.refund.toLocaleString()} back.`, 'info'); } },
      ] }),
    };
  }

  /** Where to stand at a piece, and the piece itself, in the world */
  /**
   * A piece of furniture used the way a person uses it: walked up to, faced, worked at for a
   * while, each part's effect landing as it is done. Walking off before then changes nothing.
   */
  private actOut(item: PlacedItem, host: PlaceHost, parts: Array<{ pose: Partial<PoseState>; seconds: number; effect?: () => void }>): void {
    const { stand, at } = this.standAt(item);
    const actor = host.actor;
    if (host.director.interrupt(actor) === 'locked') return;
    host.director.perform(parts.map((part, i): InteractionDef => ({
      id: `use the ${item.modelType.replace(/_/g, ' ')}${i ? ` ${i + 1}` : ''}`,
      actor,
      point: i === 0 ? stand : undefined,
      target: at,
      animation: part.pose,
      seconds: part.seconds,
      effectAt: 0.75,
      nav: this.life.nav,
      ifStuck: 'snap',
      effect: part.effect,
    })));
  }

  /**
   * The concrete the generator sits on, outside the walls: beside the house in a compound, or on
   * the apron in front of a flat. Wide enough for a Mikano.
   */
  private generatorApron(pads: Array<{ x: number; z: number; turns: number }>, compound: boolean): THREE.Object3D {
    const b = new Builder();
    for (const pad of pads) {
      const wide = pad.turns % 2 === 0;
      b.box(0x9ca3af, wide ? 2.9 : 1.7, 0.08, wide ? 1.7 : 3.0, pad.x, 0.04, pad.z);
    }
    const apron = b.build(compound ? 'compound generator pad' : 'front generator pad', { roughness: 0.9 });
    apron.traverse((child) => child.layers.set(RENDER_LAYERS.INTERIOR));
    return apron;
  }

  /** Just inside, toward the generator, so it can be started without leaving the house */
  private generatorStand(item: PlacedItem): THREE.Vector3 {
    const plan = this.plan;
    const o = this.group.position;
    if (!plan) return new THREE.Vector3(o.x + item.x, 0, o.z + item.z);
    const hw = plan.width / 2;
    const hl = plan.length / 2;
    if (plan.carport || Math.abs(item.x) > hw - 0.2) {
      const side = item.x >= 0 ? 1 : -1;
      const inset = Math.min(2.4, Math.max(0.9, hw - 0.7));
      const x = side * (hw - inset);
      const z = Math.max(-hl + 1.2, Math.min(plan.frontZ - 1.2, item.z));
      return new THREE.Vector3(o.x + x, 0, o.z + z);
    }
    let x = item.x;
    if (Math.abs(x - plan.entrance.x) < 1.3) x = plan.entrance.x + (item.x < plan.entrance.x ? -1.6 : 1.6);
    x = Math.max(-hw + 0.8, Math.min(hw - 0.8, x));
    return new THREE.Vector3(o.x + x, 0, o.z + plan.frontZ - 1.15);
  }

  private standAt(item: PlacedItem): { stand: THREE.Vector3; at: THREE.Vector3 } {
    if (item.modelType === 'generator_small' || item.modelType === 'generator_big') {
      const stand = this.generatorStand(item);
      const o = this.group.position;
      return { stand, at: new THREE.Vector3(o.x + item.x, 0, o.z + item.z) };
    }
    const decor = HouseDecorationSystem.getInstance();
    const size = decor.footprint(item.modelType, item.turns);
    const face = decor.facing(item.turns);
    const reach = (face.x !== 0 ? size.width : size.depth) / 2 + 0.7;
    const o = this.group.position;
    return { stand: new THREE.Vector3(o.x + item.x + face.x * reach, 0, o.z + item.z + face.z * reach), at: new THREE.Vector3(o.x + item.x, 0, o.z + item.z) };
  }

  /** The planter: sow a seed, water it once, harvest it into the bag; all done on the spot */
  private gardenChoices(item: PlacedItem, host: PlaceHost, choices: Array<{ label: string; note?: string; pick: () => void }>): void {
    const garden = Garden.get();
    const v = garden.view(item.uid);
    const { stand, at } = this.standAt(item);
    const act = (id: string, arms: 'reach' | 'wave', seconds: number, effect: () => void) => host.director.perform({ id, actor: host.actor, point: stand, target: at, animation: { arms }, seconds, effectAt: 0.7, ifStuck: 'snap', effect: () => { effect(); this.refreshGarden(); } });
    if (!v) {
      const fits = item.modelType === 'flower_pots' ? SEEDS.filter((s) => s.kind === 'flower' || s.minutes <= 10) : SEEDS;
      for (const seed of fits) {
        choices.push({
          label: `${seed.icon} Sow ${seed.name}`,
          note: `₦${seed.price.toLocaleString()} · ready in ${seed.minutes >= 60 ? `${seed.minutes / 60} h` : `${seed.minutes} min`}`,
          pick: () => {
            if (!host.backend.pay(seed.price, `Seeds: ${seed.name}`, 'SHOP_PURCHASE')) { host.say(`Seeds are ₦${seed.price}. You do not have it.`, 'warning'); return; }
            act('sow seeds', 'reach', 1.8, () => { garden.plant(item.uid, seed.id); host.say(`${seed.icon} Sown. Water it when the shoots are up.`, 'success'); });
          },
        });
      }
      return;
    }
    if (v.ready) {
      choices.push({
        label: `🧺 Harvest the ${v.seed.name.toLowerCase()}`,
        note: v.seed.kind === 'flower' ? 'A bouquet, kept fresh in the fridge' : `${v.seed.crop.qty} × ${v.seed.crop.name} into the fridge`,
        pick: () => act('harvest the garden', 'reach', 2.0, () => {
          const s = garden.harvest(item.uid);
          if (!s) return;
          // Picked and kept cold in the fridge: eaten from there, or a bouquet taken out to give
          const crop = { id: s.crop.id, name: s.crop.name, icon: s.crop.icon, category: 'food' as const, description: s.kind === 'flower' ? 'Fresh from your own garden. Gift it, or sell it at the market.' : 'From your own garden: cook it or eat it.', price: s.crop.sell, usable: s.kind !== 'flower', energyRestore: s.crop.restore };
          Fridge.get().put(crop, s.crop.qty);
          host.backend.modifyNeed('fun', s.kind === 'flower' ? 15 : 8);
          Activity.emit({ kind: 'acted', id: `harvest ${s.id}` });
          host.say(`${s.crop.icon} ${s.crop.qty > 1 ? `${s.crop.qty} × ` : ''}${s.crop.name} picked and put in your fridge. Home grown!`, 'success');
        }),
      });
    } else if (v.thirsty) {
      choices.push({ label: `💧 Water the ${v.seed.name.toLowerCase()}`, note: 'It will not grow on without water', pick: () => act('water the garden', 'wave', 1.6, () => { garden.water(item.uid); host.say('💧 Watered. It will grow on now.', 'success'); }) });
    } else {
      choices.push({ label: `${v.seed.icon} ${Math.round(v.progress * 100)}% grown`, note: `${v.minutesLeft} min to go`, pick: () => undefined });
    }
  }

  /** A pet's home: adopt the pet, then feed it and play with it */
  private petChoices(item: PlacedItem, host: PlaceHost, choices: Array<{ label: string; note?: string; pick: () => void }>): void {
    const pets = Pets.get();
    const kind = Pets.kindFor(item.modelType);
    if (!kind) return;
    const info = PET_KINDS[kind];
    const pet = pets.at(item.uid);
    const { stand, at } = this.standAt(item);
    const act = (id: string, arms: 'reach' | 'wave', seconds: number, effect: () => void) => host.director.perform({ id, actor: host.actor, point: stand, target: at, animation: { arms }, seconds, effectAt: 0.6, ifStuck: 'snap', effect });
    if (!pet) {
      choices.push({
        label: `${info.icon} Adopt a ${info.name.toLowerCase()}`,
        note: pets.count >= 3 ? 'Three pets is enough for one house' : `₦${info.price.toLocaleString()}`,
        pick: () => {
          if (pets.count >= 3) { host.say('Three pets is enough for one house.', 'info'); return; }
          if (!host.backend.pay(info.price, `Adopted: a ${info.name.toLowerCase()}`, 'SHOP_PURCHASE')) { host.say(`A ${info.name.toLowerCase()} is ₦${info.price.toLocaleString()}. You do not have it.`, 'warning'); return; }
          act('adopt a pet', 'reach', 1.5, () => {
            const name = pets.adopt(item.uid, kind);
            this.refreshPets();
            host.backend.modifyNeed('fun', 25);
            host.backend.modifyNeed('social', 15);
            Activity.emit({ kind: 'acted', id: `adopt a ${kind}` });
            host.say(`${info.icon} Meet ${name}! ${info.sound}`, 'success');
          });
        },
      });
      return;
    }
    choices.push({
      label: `🍖 Feed ${pet.name}`,
      note: `₦${PET_FOOD_PRICE} · hunger ${pet.hunger}%`,
      pick: () => {
        if (!host.backend.pay(PET_FOOD_PRICE, `Pet food for ${pet.name}`, 'SHOP_PURCHASE')) { host.say('Pet food is ₦500.', 'warning'); return; }
        act('feed the pet', 'reach', 1.4, () => { pets.feed(item.uid); host.backend.modifyNeed('fun', 5); host.say(`${info.icon} ${pet.name} eats every bit. ${info.sound}`, 'success'); });
      },
    });
    choices.push({
      label: `🎾 Play with ${pet.name}`,
      note: 'Fun +20, social +10',
      pick: () => act('play with the pet', 'wave', 2.2, () => { pets.play(item.uid); host.backend.modifyNeed('fun', 20); host.backend.modifyNeed('social', 10); Activity.emit({ kind: 'acted', id: 'play with a pet' }); host.say(`${info.icon} ${pet.name} is jumping for joy. ${info.sound}`, 'success'); }),
    });
  }

  /** The plants in every planter, drawn as they stand now */
  private refreshGarden(): void {
    const decor = HouseDecorationSystem.getInstance();
    for (const item of decor.placed) if (decor.kind(item.modelType).use === 'garden') Garden.get().dress(item.uid, item.mesh, item.modelType);
  }

  /** Each pet at its home */
  private refreshPets(): void {
    const decor = HouseDecorationSystem.getInstance();
    for (const item of decor.placed) {
      if (decor.kind(item.modelType).use !== 'pet') continue;
      Pets.get().ensure(item.uid, item.mesh, this.group, new THREE.Vector3(item.x, 0, item.z));
    }
  }

  /** What can be done at a piece of the player's own furniture. */
  private furnitureAction(item: PlacedItem): PlaceAction {
    const decor = HouseDecorationSystem.getInstance();
    const kind = decor.kind(item.modelType);
    const name = decor.catalogueItem(item.id)?.name ?? 'Furniture';
    return {
      label: () => {
        const set = this.sets.get(item.uid);
        if (item.modelType === 'toilet_wc') return '🚽 Use the toilet, move it or sell it';
        if (kind.use === 'seat') return '🛋️ Sit down, move it or sell it';
        if (kind.use === 'bed') return '🛏️ Sleep in it, move it or sell it';
        if (kind.use === 'tv') return set?.on ? `📺 On: ${set.showing()}` : '📺 Turn it on, move it or sell it';
        if (kind.use === 'cook') return '🍳 Cook food, move it or sell it';
        if (kind.use === 'bath') return '🛁 Bath & Spa, move it or sell it';
        if (kind.use === 'fire') return item.mesh.userData.nlFireLit ? '🔥 Put the fire out, move it or sell it' : '🔥 Light the fire, move it or sell it';
        if (kind.use === 'curtain') return curtainsAreOpen(item.mesh) ? 'カーテン Draw the curtains, move it or sell it' : '🪟 Open the curtains, move it or sell it';
        if (kind.use === 'game') return '🎮 Play PS5, move it or sell it';
        if (kind.use === 'work') return '💻 Workstation, move it or sell it';
        if (kind.use === 'music') return /piano/.test(item.modelType) ? '🎹 Play the piano, move it or sell it' : '🎹 Play music, move it or sell it';
        if (kind.use === 'snooker') return '🎱 Play snooker, move it or sell it';
        if (kind.use === 'fitness') return '🏋️ Workout, move it or sell it';
        if (kind.use === 'drink') return /fridge/.test(item.modelType) ? '🧊 Open the fridge, move it or sell it' : '🧊 Refreshment, move it or sell it';
        if (kind.use === 'power') return this.powerLabel(item);
        if (kind.use === 'clean') return item.modelType === 'smart_mirror' ? '🪞 Mirror, move it or sell it' : '🧺 Laundry, move it or sell it';
        if (kind.use === 'door') return '🚪 Move the door or sell it';
        if (kind.use === 'garden') {
          const v = Garden.get().view(item.uid);
          return !v ? '🌱 Sow something, move it or sell it' : v.ready ? `🧺 Harvest the ${v.seed.name.toLowerCase()}` : v.thirsty ? `💧 Water the ${v.seed.name.toLowerCase()}` : `🌱 ${v.seed.icon} ${Math.round(v.progress * 100)}% grown · ${v.minutesLeft} min`;
        }
        if (kind.use === 'pet') {
          const pet = Pets.get().at(item.uid);
          const petKind = Pets.kindFor(item.modelType);
          return pet ? `${PET_KINDS[pet.kind].icon} ${pet.name}: ${pet.mood}` : petKind ? `${PET_KINDS[petKind].icon} Adopt a ${PET_KINDS[petKind].name.toLowerCase()}` : '🐾 Pet home';
        }
        if (item.modelType === 'split_ac') return '❄️ AC, move it or sell it';
        if (item.modelType === 'wall_clock') return '🕰️ Clock, move it or sell it';
        if (item.modelType === 'wall_art') return '🖼️ Artwork, move it or sell it';
        if (item.modelType === 'wall_mirror') return '🪞 Mirror, move it or sell it';
        return '🪑 Move it or sell it';
      },
      run: (host) => {
        const set = this.sets.get(item.uid);
        const choices: Array<{ label: string; note?: string; pick: () => void }> = [];
        if (kind.use === 'seat' && (kind.seat || kind.seats?.length)) {
          const turn = (item.turns * Math.PI) / 2;
          const face = decor.facing(item.turns);
          const size = decor.footprint(item.modelType, item.turns);
          const onIt = (x: number, z: number) => new THREE.Vector3(
            item.x + x * Math.cos(turn) + z * Math.sin(turn), 0,
            item.z - x * Math.sin(turn) + z * Math.cos(turn),
          );
          const spots = sitSpots(kind);
          const dining = /dining_table|plastic_set/.test(item.modelType);
          // Nearest cushion/chair to the player
          const ox = this.group.position.x;
          const oz = this.group.position.z;
          const px = host.actor.root.position.x - ox;
          const pz = host.actor.root.position.z - oz;
          let best = spots[0];
          let bestD = Infinity;
          for (const s of spots) {
            const at = onIt(s.x, s.z);
            const d = (at.x - px) ** 2 + (at.z - pz) ** 2;
            if (d < bestD) { bestD = d; best = s; }
          }
          const seat = onIt(best.x, best.z);
          let facing: number;
          let front: THREE.Vector3;
          if (dining) {
            // Face the table centre; approach from behind the chair (away from the table)
            facing = Math.atan2(item.x - seat.x, item.z - seat.z);
            const awayX = seat.x - item.x;
            const awayZ = seat.z - item.z;
            const len = Math.hypot(awayX, awayZ) || 1;
            front = new THREE.Vector3(seat.x + (awayX / len) * 0.55, 0, seat.z + (awayZ / len) * 0.55);
          } else {
            const reach = (face.x !== 0 ? size.width : size.depth) / 2 + 0.55;
            facing = Math.atan2(face.x, face.z);
            front = new THREE.Vector3(item.x + face.x * reach, 0, item.z + face.z * reach);
          }
          if (item.modelType === 'toilet_wc') choices.push({ label: 'Use the toilet', note: 'Bladder back to 100', pick: () => { this.life.useToilet(seat, front, facing); } });
          else choices.push({ label: 'Sit down', pick: () => { this.life.sitAt(seat, front, facing, best.top); } });
        }
        if (kind.use === 'bed' && kind.bed) {
          // Its foot points the way the piece faces; the sleeper gets in from whichever side has room to stand
          const turn = (item.turns * Math.PI) / 2;
          const onIt = (x: number, z: number) => new THREE.Vector3(item.x + x * Math.cos(turn) + z * Math.sin(turn), 0, item.z - x * Math.sin(turn) + z * Math.cos(turn));
          const feet = onIt(kind.bed.x, kind.bed.z);
          const origin = this.group.position;
          const sides = [onIt(kind.bed.side + 0.6, 0.3), onIt(-kind.bed.side - 0.6, 0.3)];
          const side = sides.find((point) => this.life.nav.isFree(origin.x + point.x, origin.z + point.z)) ?? sides[0];
          const top = kind.bed.top;
          choices.push({ label: 'Lie down and sleep', pick: () => { this.life.sleepAt(feet, side, turn, top); } });
        }
        if (kind.use === 'tv' && set) {
          for (const channel of CHANNELS) {
            choices.push({ label: `${channel.icon} ${channel.name}`, note: set.on && set.channel === channel.id ? 'On now' : undefined, pick: () => { set.turnOn(channel.id); this.life.refresh(); } });
          }
          if (set.on) choices.push({ label: 'Turn it off', pick: () => { set.turnOff(); this.life.refresh(); } });
        }
        if (kind.use === 'garden') this.gardenChoices(item, host, choices);
        if (kind.use === 'pet') this.petChoices(item, host, choices);
        if (kind.use === 'cook') {
          const fridge = Fridge.get();
          const stocked = fridge.count();
          choices.push({
            label: 'Cook Party Jollof & Fried Dodo',
            note: stocked ? 'Uses food from the fridge · Hunger +60, Cooking +1' : 'From the cupboard · Hunger +60, Cooking +1',
            pick: () => {
              const ingredient = fridge.pickIngredient([
                'jollof', 'rice', 'tomato', 'plantain', 'dodo', 'gala_snack', 'akara', 'suya', 'boli', 'egusi',
              ]);
              const used = ingredient ? fridge.useUp(ingredient.id) : null;
              const hunger = 60;
              this.actOut(item, host, [
                { pose: { arms: 'reach' }, seconds: 4.5, effect: () => {
                  host.say(used
                    ? `🍳 Cooking with ${used.name} from the fridge…`
                    : '🍳 Cooking Party Jollof from the cupboard…', 'info');
                } },
                { pose: { arms: 'eat' }, seconds: 3, effect: () => {
                  host.backend.modifyNeed('hunger', hunger);
                  host.backend.modifyNeed('energy', -10);
                  host.backend.addSkillExp('cooking', 1);
                  host.say(used
                    ? `Smoky party jollof with fried plantain — made from ${used.name}. Hunger up, cooking +1.`
                    : 'Smoky party jollof with fried plantain from the cupboard. Hunger up, cooking +1. Stock the fridge next time.', 'success');
                } },
              ]);
            },
          });
          choices.push({
            label: 'Boil Tea & Breakfast Coffee',
            note: stocked ? 'Uses a snack from the fridge · Energy +25' : 'From the cupboard · Energy +15',
            pick: () => {
              const snack = fridge.pickIngredient(['gala_snack', 'akara', 'boli', 'plantain', 'dodo']);
              const used = snack ? fridge.useUp(snack.id) : null;
              const energy = used ? 25 : 15;
              const hunger = used ? 15 : 5;
              this.actOut(item, host, [{ pose: { arms: 'reach' }, seconds: 2.5, effect: () => {
                host.backend.modifyNeed('energy', energy);
                host.backend.modifyNeed('hunger', hunger);
                host.say(used
                  ? `Hot brew with ${used.name} from the fridge. Energy +${energy}.`
                  : 'Hot brew from the cupboard. Energy +15. Stock the fridge for a proper breakfast.', 'success');
              } }]);
            },
          });
        }
        if (kind.use === 'bath') {
          // In a tub or a jacuzzi they get in and soak, sat down in the water; at a shower or a bucket they stand and wash
          const soak = /bathtub|jacuzzi/.test(item.modelType);
          const { stand, at } = this.standAt(item);
          choices.push({
            label: soak ? (item.modelType.includes('jacuzzi') ? 'Get in the jacuzzi and soak' : 'Run a bath and soak') : item.modelType.includes('bucket') ? 'Bucket bath' : 'Take a shower',
            note: soak ? 'Hygiene full, Energy +30, Fun +25' : 'Hygiene full, Energy +20',
            pick: () => {
              const actor = host.actor;
              if (host.director.interrupt(actor) === 'locked') return;
              if (soak) setBathFilled(item.mesh, true);
              const wash = new Sequence(soak ? 'soak in the bath' : 'wash', [actor]).add(
                steps.walk(actor, stand, { nav: this.life.nav, ifStuck: 'snap' }),
                steps.face(actor, at),
                steps.slide(actor, at, 0.6),
                soak ? steps.setPose(actor, { legs: 'sit', arms: 'rest' }) : steps.setPose(actor, { legs: 'stand', arms: 'reach' }),
                steps.animate(actor, soak ? { arms: 'rest' } : { arms: 'reach' }, soak ? 5.5 : 3.2, [{ at: 0.75, run: () => {
                  host.backend.takeShower();
                  host.backend.rest(soak ? 30 : 20, 10);
                  if (soak) host.backend.modifyNeed('fun', 25);
                  host.say(soak ? '🛁 A long warm soak. Clean, rested and happy: hygiene full.' : '🚿 Washed clean. Hygiene full, Energy +20.', 'success');
                } }]),
                steps.setPose(actor, { legs: 'stand', arms: 'rest' }),
                steps.slide(actor, stand, 0.6),
              );
              wash.onEnd(() => { if (soak) setBathFilled(item.mesh, false); });
              host.director.run(wash);
            },
          });
          if (soak) {
            choices.push({
              label: bathIsFilled(item.mesh) ? 'Empty the bath' : 'Fill the bath',
              pick: () => {
                const filled = !bathIsFilled(item.mesh);
                setBathFilled(item.mesh, filled);
                host.say(filled ? '🛁 Bath filled with warm water.' : '🛁 Bath emptied.', 'info');
              },
            });
          }
        }
        if (kind.use === 'fire') {
          const lit = item.mesh.userData.nlFireLit === true;
          choices.push({
            label: lit ? 'Put the fire out' : 'Light the fire',
            note: lit ? 'Warmth off' : 'Warm glow',
            pick: () => {
              const now = toggleFireplace(item.mesh);
              host.say(now ? '🔥 Fire lit. The room feels warmer.' : 'Fire put out.', 'success');
            },
          });
        }
        if (kind.use === 'curtain') {
          const open = curtainsAreOpen(item.mesh);
          choices.push({
            label: open ? 'Draw the curtains' : 'Open the curtains',
            pick: () => {
              setCurtainsOpen(item.mesh, !open);
              host.say(!open ? 'Curtains opened to the day.' : 'Curtains drawn.', 'info');
            },
          });
        }
        if (kind.use === 'game') {
          choices.push({
            label: 'Play PS5 Tournament',
            note: 'Fun +40, Energy -10',
            pick: () => this.actOut(item, host, [{ pose: { arms: 'carry' }, seconds: 5, effect: () => {
              (host as any).backend.modifyNeed('fun', 40);
              (host as any).backend.modifyNeed('energy', -10);
              host.say('Intense gaming championship match with the squad! Fun +40.', 'success');
            } }]),
          });
        }
        if (kind.use === 'work') {
          choices.push({
            label: 'Code Tech Startup MVP',
            note: 'Coding +1, Energy -15',
            pick: () => this.actOut(item, host, [{ pose: { arms: 'reach' }, seconds: 5, effect: () => {
              (host as any).backend.addSkillExp('coding', 1);
              (host as any).backend.modifyNeed('energy', -15);
              host.say('Deployed 3 clean microservices to production! Coding skill +1.', 'success');
            } }]),
          });
        }
        if (kind.use === 'music') {
          const piano = /piano/.test(item.modelType);
          choices.push({
            label: piano ? 'Play the grand piano' : 'Play Afrobeats Melodies',
            note: 'Music +1, Fun +30',
            pick: () => this.actOut(item, host, [{ pose: { arms: piano ? 'reach' : 'drum' }, seconds: 4.5, effect: () => {
              (host as any).backend.addSkillExp('music', 1);
              (host as any).backend.modifyNeed('fun', 30);
              host.say(piano
                ? '🎹 Soft chords on the grand piano. Music +1, Fun +30.'
                : 'Playing soulful Afrobeats chords and bass grooves! Music +1, Fun +30.', 'success');
            } }]),
          });
        }
        if (kind.use === 'snooker') {
          choices.push({
            label: 'Play a Game of Snooker',
            note: 'Fun +35, Hustle +1',
            pick: () => this.actOut(item, host, [{ pose: { arms: 'reach' }, seconds: 5, effect: () => {
              (host as any).backend.modifyNeed('fun', 35);
              (host as any).backend.addSkillExp('hustle', 1);
              host.say('Pocketed the black ball with an exquisite spin shot! Fun +35, Hustle +1.', 'success');
            } }]),
          });
        }
        if (kind.use === 'fitness') {
          choices.push({
            label: 'Cardio & Dumbbell Workout',
            note: 'Fitness +1, Energy -20',
            pick: () => this.actOut(item, host, [{ pose: { legs: 'walk', arms: 'swing' }, seconds: 5, effect: () => {
              (host as any).backend.addSkillExp('fitness', 1);
              (host as any).backend.modifyNeed('energy', -20);
              (host as any).backend.modifyNeed('hygiene', -15);
              host.say('Crushed 5km on the treadmill and dumbbell presses! Fitness skill +1.', 'success');
            } }]),
          });
        }
        if (kind.use === 'drink') {
          // Any fridge in any home opens on what is in it: what was stocked, what the cook made
          if (/fridge/.test(item.modelType) && ResidentialInterior.openFridge) {
            choices.push({ label: '🧊 Open the fridge', note: 'Take out what is inside and eat it', pick: () => ResidentialInterior.openFridge?.(item) });
          }
          choices.push({
            label: 'Pour Ice-Cold Chapman & Refreshment',
            note: 'Hunger -20, Fun +15',
            pick: () => this.actOut(item, host, [{ pose: { arms: 'eat' }, seconds: 2.5, effect: () => {
              (host as any).backend.modifyNeed('hunger', -20);
              (host as any).backend.modifyNeed('fun', 15);
              host.say('Poured a chilled Chapman with cucumber and Angostura bitters! So refreshing.', 'success');
            } }]),
          });
        }
        if (kind.use === 'power') this.powerChoices(item, host, choices);
        if (kind.use === 'clean' && item.modelType !== 'smart_mirror') {
          choices.push({
            label: 'Run Automatic Wash & Dry Cycle',
            note: 'Hygiene +25',
            pick: () => this.actOut(item, host, [{ pose: { arms: 'reach' }, seconds: 3, effect: () => {
              (host as any).backend.modifyNeed('hygiene', 25);
              host.say('Clothes washed, sanitized and smelling crisp! Hygiene +25.', 'success');
            } }]),
          });
        }
        if (item.modelType === 'split_ac') {
          choices.push({
            label: 'Toggle AC Turbo Cooling',
            note: 'Refreshing chill',
            pick: () => this.actOut(item, host, [{ pose: { arms: 'reach' }, seconds: 1.2, effect: () => {
              host.say('The Panasonic Inverter Split AC blows an ice-cold mountain breeze across the room. Ahhh!', 'success');
            } }]),
          });
        }
        if (item.modelType === 'wall_clock') {
          choices.push({
            label: 'Check the clock',
            pick: () => this.actOut(item, host, [{ pose: { arms: 'rest' }, seconds: 1.2, effect: () => {
              const hour = host.hour();
              const h = Math.floor(hour);
              const m = Math.floor((hour - h) * 60);
              const ampm = h >= 12 ? 'PM' : 'AM';
              const displayH = h % 12 === 0 ? 12 : h % 12;
              const timeStr = `${displayH}:${m.toString().padStart(2, '0')} ${ampm}`;
              host.say(`The brass wall clock ticks steadily. It is ${timeStr}.`, 'info');
            } }]),
          });
        }
        if (item.modelType === 'wall_art') {
          choices.push({
            label: 'Admire artwork',
            note: '+1 Street Cred',
            pick: () => this.actOut(item, host, [{ pose: { arms: 'rest' }, seconds: 2, effect: () => {
              host.say('You admire the intricate carvings of the Benin bronze heritage canvas.', 'info');
            } }]),
          });
        }
        if (item.modelType === 'wall_mirror' || item.modelType === 'smart_mirror') {
          choices.push({
            label: 'Check reflection',
            note: 'Looking sharp',
            pick: () => this.actOut(item, host, [{ pose: { arms: 'rest' }, seconds: 2, effect: () => {
              host.say('You check your reflection in the ornate gilded mirror. Looking confident and ready!', 'info');
            } }]),
          });
        }
        // Without light, what needs it does not work: the choices say why (src/housing/HomePower.ts)
        const dark = HomePower.get().whyNot(item.modelType, name);
        if (dark) {
          for (let i = 0; i < choices.length; i++) {
            const label = choices[i].label;
            choices[i] = { label, note: '🕯️ No light', pick: () => host.say(dark, 'warning') };
          }
        }
        choices.push({ label: 'Move it', note: 'Free', pick: () => { decor.pickUp(item.uid); } });
        choices.push({ label: 'Put it in storage', note: 'Place it again later, free', pick: () => { if (decor.putAway(item.uid)) host.say(`${decor.catalogueItem(item.id)?.name ?? 'It'} is in storage. Find it under Storage in the catalogue.`, 'success'); } });
        choices.push({
          label: 'Sell it',
          note: `₦${decor.resaleValue(item).toLocaleString()} back`,
          pick: () => {
            const sold = decor.sell(item.uid);
            if (sold.ok) host.say(`${name} sold. ₦${sold.refund.toLocaleString()} back.`, 'info');
          },
        });
        host.ask({ who: name, role: 'Your furniture', text: 'What do you want to do with it?', choices });
      },
    };
  }

  private build3DInterior(): void {
    // The floor and the walls in the colours the player chose. The plan of the home (its rooms,
    // walls, doors, bathroom and kitchen fittings) is built when the player comes in: applyPlan.
    this.floorMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.25 });
    this.wallPaint = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.7 });
    this.dressWalls();

    // 3. Exit Door
    const exitDoor = InteriorPrefabs.createExitDoor(new THREE.Vector3(0, 0, 12), Math.PI);
    this.group.add(exitDoor);
    this.exitDoor = exitDoor;
    this.exitCard = {
      mesh: exitDoor,
      id: 'interior_exit_door',
      name: 'Front door',
      category: 'Exit to Street',
      description: 'Step outside, back to the street.',
      interactionPoint: new THREE.Vector3(this.group.position.x, 0, this.group.position.z + 10.6),
    };
    this.interactiveList.push(this.exitCard);

    // 4. Living Room — real GLBs only (CURSOR_PROMPT_HOMES: no BoxGeometry furniture)
    const firstBuiltIn = this.group.children.length;
    const placeKit = (kind: string, x: number, z: number, ...on: HomeStandard[]): THREE.Group => {
      const piece = buildFurniture(kind)!;
      piece.position.set(x, 0, z);
      this.group.add(piece);
      this.only(piece, ...on);
      return piece;
    };

    const rug = placeKit('parlour_rug', -6, 5, 'comfortable');
    rug.scale.setScalar(1.05);

    const sofaBlack = placeKit('sofa3_leather', -7.5, 2.5, 'basic', 'comfortable');
    this.fixedSolids.push(this.life.block(-7.5, 2.5, 0.9, 1.7));

    const coffeeTable = placeKit('coffee_table', -6, 5, 'basic', 'comfortable');
    this.coffeeTable = coffeeTable;

    // (The estate mansion's parlour and wing: buildMansion, the first time the home is one)

    // TV: real console + screen (named tv_screen inside GLB)
    const tvUnit = placeKit('home_cinema', -15.4, 4, 'basic', 'comfortable');
    this.tvUnit = tvUnit;
    const tvSet = placeKit('tv_43', -15.2, 4, 'basic', 'comfortable');
    tvSet.position.y = 0.55;
    this.tvScreen = (tvSet.getObjectByName(TV_SCREEN) as THREE.Mesh | undefined)
      ?? (tvUnit.getObjectByName(TV_SCREEN) as THREE.Mesh | undefined)
      ?? null;
    if (!this.tvScreen) {
      // Soft-shadow placeholder until GLB loads — still a named plane, never a black wall box
      this.tvScreen = new THREE.Mesh(
        new THREE.PlaneGeometry(1.6, 0.9),
        new THREE.MeshBasicMaterial({ color: 0x15803d }),
      );
      this.tvScreen.name = TV_SCREEN;
      this.tvScreen.position.set(0, 0.9, 0.2);
      tvSet.add(this.tvScreen);
    }
    this.television = new Television(this.tvScreen);
    this.life.onWatch = () => {
      const dark = HomePower.get().whyNot('tv_75', 'TV');
      if (dark) {
        showGameToast(`📺 ${dark}`, 'warning', 4500);
        return;
      }
      if (!this.televisions().some((set) => set.on)) (this.sets.get(CORE_TV) ?? this.television).turnOn('football');
    };
    this.life.onTheTelevision = () => {
      const on = this.televisions().find((set) => set.on);
      if (!on) return null;
      const short = on.channel === 'football' ? 'Football' : on.channel === 'news' ? 'News' : 'Music';
      return `Watching · ${short}`;
    };
    this.life.channelChoices = () => {
      const set = this.watched();
      return [
        ...CHANNELS.map((channel) => ({
          id: channel.id,
          label: `${channel.icon} ${channel.id === 'football' ? 'Football' : channel.id === 'news' ? 'News' : 'Music'}`,
          current: set.on && set.channel === channel.id,
          pick: () => { set.turnOn(channel.id); this.life.refresh(); },
        })),
        { id: 'off', label: 'Off', current: !set.on, pick: () => { set.turnOff(); this.life.refresh(); } },
      ];
    };

    placeKit('dining_table_6', -8, 10, 'comfortable');
    placeKit('pachira_aquatica', -0.5, 0.5, 'comfortable');

    // 5. Bedrooms — real bed GLBs
    const masterBed = placeKit('king_bed_purple', 10.5, -6.5, 'basic', 'comfortable', 'luxury');
    placeKit('double_bed_purple', -3, -7, 'comfortable', 'luxury');
    placeKit('double_bed_blue', -12, -7, 'luxury');

    // 6. Bathroom — real GLBs
    placeKit('bathtub', 9.5, 3, 'comfortable', 'luxury');
    placeKit('rain_shower', 13.5, 4.5, 'luxury');
    placeKit('toilet_wc', 14, 1.5, 'basic', 'comfortable', 'luxury');

    const drum = buildFurniture('drum_bucket')!;
    drum.position.set(8.5, 0, 0.5);
    this.group.add(drum);

    // 7. Outdoor Covered Carport with Wooden Pergola & Parked Cars
    this.createOutdoorCarport(20.6, 0, 0);

    // 8. Attach House Decoration System Placed Items Group
    const decorationSystem = HouseDecorationSystem.getInstance();
    this.group.add(decorationSystem.placedItemsGroup);
    decorationSystem.onPaint = (hex) => { this.wallPaint.color.setHex(hex); this.shell?.paint(decorationSystem.ownLook ? hex : null); };
    decorationSystem.onFloor = (_hex, roughness, style) => {
      this.floorStyle = style;
      this.floorMat.roughness = roughness;
      this.dressFloor();
      this.shell?.lay(decorationSystem.ownLook ? style : null);
    };
    decorationSystem.onChanged = () => this.furnitureChanged();
    this.room = {
      halfWidth: 16,
      halfLength: 13,
      solids: () => this.life.solids,
      block: (x, z, halfWidth, halfLength) => this.life.nav.blockRect(x, z, halfWidth, halfLength),
      unblock: (x, z, halfWidth, halfLength) => this.life.nav.clearRect(x, z, halfWidth, halfLength),
      keepClear: [{ x: 0, z: 8 }, { x: 0, z: 10.6 }],
      storeys: 1,
      storey: 0,
      solidsOn: (storey) => (storey === 1 ? this.upperSolids : this.planSolids),
    };
    decorationSystem.attach(this.room);

    // 9. Kitchen corner: fridge (real CC BY GLB)
    const fridge = buildFurniture('double_door_fridge')!;
    fridge.position.copy(HOME.fridge.position);
    this.group.add(fridge);
    this.fridgeGroup = fridge;

    // 10. Floor blocks
    this.fixedSolids.push(this.life.block(-6, 5, 1.2, 0.7));
    this.onlyBlock(-8, 10, 2.05, 2.05, 'comfortable');
    this.onlyBlock(-0.5, 0.5, 0.35, 0.35, 'comfortable');
    this.fixedSolids.push(this.life.block(10.5, -6.5, 2.4, 2.6));
    this.onlyBlock(-3, -7, 2.1, 2.3, 'comfortable', 'luxury');
    this.onlyBlock(-12, -7, 1.8, 2.2, 'luxury');
    this.onlyBlock(9.5, 3, 1.7, 0.8, 'comfortable', 'luxury');
    this.onlyBlock(13.5, 4.5, 1.1, 1.1, 'luxury');
    this.fixedSolids.push(this.life.block(14, 1.5, 0.4, 0.55));
    this.fixedSolids.push(this.life.block(HOME.drum.position.x, HOME.drum.position.z, 0.8, 0.8));
    this.fixedSolids.push(this.life.block(HOME.fridge.position.x, HOME.fridge.position.z, 0.5, 0.5));

    const plastic = buildFurniture('plastic_set')!;
    plastic.scale.setScalar(1.5);
    plastic.position.set(-8, 0, 10);
    this.group.add(plastic);
    this.only(plastic, 'basic');
    this.onlyBlock(-8, 10.15, 0.75, 0.9, 'basic');
    const fan = buildFurniture('standing_fan')!;
    fan.scale.setScalar(1.5);
    fan.position.set(-11.5, 0, 1.2);
    this.group.add(fan);
    this.only(fan, 'basic');
    this.onlyBlock(-11.5, 1.2, 0.4, 0.4, 'basic');
    const stove = buildFurniture('kerosene_stove')!;
    stove.scale.setScalar(1.5);
    stove.position.set(-12.4, 0, 11.4);
    this.group.add(stove);
    this.only(stove, 'basic');
    this.onlyBlock(-12.4, 11.4, 0.45, 0.45, 'basic');

    this.builtIns = this.group.children.slice(firstBuiltIn).filter(
      (child) =>
        child !== decorationSystem.placedItemsGroup
        && child.name !== 'carport'
        && child !== this.carportCars
        && child !== this.mansionParlour
        && child.name !== 'mansion-parlour'
        && child !== this.mansionWing
        && child.name !== 'mansion-wing',
    );

    // 11. Things to do, each registered where the player stands to use it
    const origin = this.group.position;
    const at = (local: THREE.Vector3) => new THREE.Vector3(origin.x + local.x, 0, origin.z + local.z);

    this.interactiveList.push({
      mesh: sofaBlack,
      id: 'flat-tv',
      name: 'Sofa & TV',
      category: 'Home Entertainment',
      description: 'Sit down and watch the Super Eagles. A little energy comes back while you relax.',
      interactionPoint: at(HOME.sofa.front),
    });

    this.interactiveList.push({
      mesh: masterBed,
      id: 'flat-bed',
      name: 'Master Bed',
      category: 'Rest & Recovery',
      description: 'Lie down and sleep. Energy and health come back while you rest.',
      interactionPoint: at(HOME.bed.side),
    });

    this.interactiveList.push({
      mesh: drum,
      id: 'flat-drum',
      name: 'Water Drum & Bucket',
      category: 'Home Essentials',
      description: 'Cold borehole water and the red bucket. A quick bath wakes you up.',
      interactionPoint: at(HOME.drum.front),
    });

    this.interactiveList.push({
      mesh: fridge,
      id: 'flat-fridge',
      name: 'Fridge',
      category: 'Kitchen',
      description: 'Eat something from your bag.',
      interactionPoint: at(HOME.fridge.front),
    });

    // 12. And the player's own furniture, as it stands now
    this.furnitureChanged();
    // Built to a plan until the player comes in and it is built to theirs
    this.applyPlan(planFor(briefOf(null)));
  }

  /** The doors in the home's own doorways, each in the style the player chose for it */
  private hangDoors(spec: Array<Omit<HomeDoor, 'holder' | 'leaf' | 'angle' | 'style' | 'storey'>>, parent: THREE.Object3D, storey: number): void {
    let saved: Record<string, string> = {};
    try {
      saved = JSON.parse(localStorage.getItem(this.doorsKey) || '{}') ?? {};
    } catch {
      // Every door as it came
    }
    const origin = this.group.position;
    for (const d of spec) {
      const holder = new THREE.Group();
      holder.name = `home door ${d.id}`;
      holder.position.set(d.x, 0, d.z);
      holder.rotation.y = d.yaw;
      parent.add(holder);
      const door: HomeDoor = { ...d, holder, leaf: null, angle: 0, storey, style: DOOR_STYLES.some((st) => st.id === saved[d.id]) ? saved[d.id] : 'panel' };
      this.fitDoor(door);
      this.doors.push(door);
      // Stand beside the doorway on the living-room side to change the door
      const off = d.yaw === 0 ? new THREE.Vector3(1.1, 0, 0.9) : new THREE.Vector3(-0.9, 0, 1.1);
      const stand = new THREE.Vector3(origin.x + d.x + off.x, 0, origin.z + d.z + off.z);
      this.interactiveList.push({ mesh: holder, id: d.id, name: d.name, category: 'Your home', description: 'Opens as you come up to it and closes behind you.', interactionPoint: stand, storey });
      PlaceActions.register(d.id, {
        label: () => `🚪 ${d.name}: ${DOOR_STYLES.find((st) => st.id === door.style)?.name ?? 'a door'} · change it`,
        run: (host) => host.ask({
          who: d.name,
          role: 'Your home',
          text: 'Change the door? The new one is fitted while you watch; the old one is taken away.',
          choices: [
            ...DOOR_STYLES.map((style) => ({
              label: style.name,
              note: style.id === door.style ? 'This one' : `₦${style.price.toLocaleString()}`,
              pick: () => {
                if (style.id === door.style) return;
                host.director.perform({
                  id: 'fit a door', actor: host.actor, point: stand, target: new THREE.Vector3(origin.x + d.x, 0, origin.z + d.z), animation: { arms: 'reach' }, seconds: 2.4, effectAt: 0.8, ifStuck: 'snap',
                  effect: () => {
                    if (!host.backend.pay(style.price, `${style.name} for the ${d.name.toLowerCase()}`, 'SHOP_PURCHASE')) {
                      host.say(`A ${style.name.toLowerCase()} is ₦${style.price.toLocaleString()}. You do not have it.`, 'warning');
                      return false;
                    }
                    this.setDoorStyle(door, style);
                    host.say(`${style.name} fitted on the ${d.name.toLowerCase()}.`, 'success');
                    return true;
                  },
                });
              },
            })),
            { label: 'Leave it', pick: () => undefined },
          ],
        }),
      });
    }
  }

  private fitDoor(door: HomeDoor): void {
    door.holder.clear();
    const style = DOOR_STYLES.find((st) => st.id === door.style) ?? DOOR_STYLES[1];
    const model = roomDoor(style, DOORWAY);
    door.holder.add(model);
    door.leaf = model.getObjectByName('door_leaf') ?? null;
    if (door.leaf) door.leaf.rotation.y = door.angle;
  }

  private setDoorStyle(door: HomeDoor, style: DoorStyle): void {
    door.style = style.id;
    this.fitDoor(door);
    try {
      localStorage.setItem(this.doorsKey, JSON.stringify(Object.fromEntries(this.doors.map((d) => [d.id, d.style]))));
    } catch {
      // Kept for this visit
    }
  }

  /** Doors swing open as the player comes within reach, and close again behind them */
  private swingDoors(delta: number): void {
    const player = InteractionDirector.get().player;
    if (!player) return;
    const origin = this.group.position;
    const px = player.root.position.x - origin.x;
    const pz = player.root.position.z - origin.z;
    const ease = Math.min(1, delta * 6);
    for (const door of this.doors) {
      if (door.storey !== this.storey) continue;
      const near = Math.hypot(px - door.x, pz - door.z) < 1.9;
      door.angle += ((near ? door.swing * 1.5 : 0) - door.angle) * ease;
      if (door.leaf) door.leaf.rotation.y = door.angle;
    }
    // And the doors the player bought and stood between their own walls
    for (const item of HouseDecorationSystem.getInstance().placed) {
      if (!item.modelType.startsWith('room_door_') || (item.storey ?? 0) !== this.storey) continue;
      const leaf = item.mesh.getObjectByName('door_leaf');
      if (!leaf) continue;
      const near = Math.hypot(px - item.x, pz - item.z) < 1.6;
      leaf.rotation.y += ((near ? 1.5 : 0) - leaf.rotation.y) * ease;
    }
  }


  // =========================================================================
  // THE PLAN: rooms, walls, doors, fittings, as the kind of home it is
  // =========================================================================

  /** Builds the home to a plan: a self-contain is one room, a five-bedroom has five bedrooms */
  /** The home's walls, floors and ceilings with their light worked out beforehand, where its plan has them */
  private shell: HomeShell | null = null;

  /** Waited for while the door opens: the home is not seen half made */
  private async raiseShell(): Promise<void> {
    const plan = this.plan;
    if (!plan || this.shell || !hasShell(plan) || isEstateMansionHome(this.showHomeContext())) return;
    const lit = await HomeShell.load(plan);
    if (!lit || this.plan !== plan || this.shell) return;
    this.shell = new HomeShell(this.group, plan, lit, this.upperGroup);
    const decor = HouseDecorationSystem.getInstance();
    this.shell.paint(decor.ownLook ? decor.wallHex() : null);
    this.shell.lay(decor.ownLook ? decor.floorStyle : null);
    this.shell.lampsOn = HomePower.get().supply().any ? 1 : 0.04;
  }

  private applyPlan(plan: HomePlan): void {
    if (this.plan?.key === plan.key) return;
    this.plan = plan;
    // What was built for the last plan comes down
    for (const part of this.planParts) {
      this.group.remove(part);
      part.traverse((child) => {
        const mesh = child as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
      });
    }
    this.planParts = [];
    for (const solid of this.planSolids) this.life.unblock(solid);
    for (const solid of this.upperSolids) this.life.unblock(solid);
    this.planSolids = [];
    this.upperSolids = [];
    this.upperGroup = null;
    this.upperFloor = null;
    this.upperParts = [];
    this.upperWalls = [];
    this.storeyLights = [];
    this.stairRail = null;
    this.storey = 0;
    this.climbing = false;
    this.group.position.y = 0;
    for (const door of this.doors) {
      door.holder.removeFromParent();
      PlaceActions.unregister(door.id);
      const at = this.interactiveList.findIndex((o) => o.id === door.id);
      if (at >= 0) this.interactiveList.splice(at, 1);
    }
    this.doors = [];
    for (const id of this.planCards) {
      PlaceActions.unregister(id);
      const at = this.interactiveList.findIndex((o) => o.id === id);
      if (at >= 0) this.interactiveList.splice(at, 1);
    }
    this.planCards = [];
    const oldCeiling = this.group.getObjectByName('inside view ceiling');
    if (oldCeiling) oldCeiling.removeFromParent();
    this.shell?.clear();
    this.shell = null;

    const g = { add: (part: THREE.Object3D) => { this.group.add(part); this.planParts.push(part); } };
    const W = plan.width;
    const L = plan.length;
    const hw = W / 2;
    const hl = L / 2;
    // A duplex's floors are 3.6 m apart; a home on one floor has the high ceilings
    const wallH = plan.storeys === 2 ? STOREY_H : 4.2;
    const T = 0.4;
    const solid = (x: number, z: number, halfWidth: number, halfLength: number) => this.planSolids.push(this.life.block(x, z, halfWidth, halfLength));

    // Floor and the three outer walls the camera can cut away
    const shell = new THREE.Group();
    shell.name = 'interior_room_shell';
    shell.userData.size = { width: W, length: L, height: wallH };
    // Frame enough of a multi-room plan that aerial/isometric dollhouse views read as one house
    shell.userData.view = { width: Math.min(W, 36), length: Math.min(L, 30) };
    const floor = new THREE.Mesh(new THREE.BoxGeometry(W, 0.4, L), this.floorMat);
    floor.name = 'interior_floor_mesh';
    floor.position.set(0, -0.2, 0);
    floor.receiveShadow = true;
    shell.add(floor);
    this.floorSize = { w: W, l: L };
    this.dressFloor();
    const outer = (name: string, w: number, d: number, x: number, z: number) => {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(w, wallH, d), this.wallPaint);
      wall.name = name;
      wall.position.set(x, wallH / 2, z);
      shell.add(wall);
    };
    outer('shell_wall_back', W, T, 0, -hl);
    outer('shell_wall_left', T, L, -hw, 0);
    outer('shell_wall_right', T, L, hw, 0);
    g.add(shell);

    // Each room's floor: tiles in the bathrooms and the kitchen, the player's own floor elsewhere
    for (const room of plan.rooms) {
      const tiles = this.roomTiles(room);
      if (tiles) g.add(tiles);
    }

    // The inner walls, as tall as the catalogue's partitions, with doorways in them
    this.partitions(plan.walls, g.add, solid);

    // A white skirting board along the foot of every wall, and the warm pools of the downlights on the high walls
    g.add(this.finishWalls(plan.walls, W, L, T, wallH));

    // The front: a low wall with the front door in it, and the step outside
    const doorGap = 2.4;
    for (const [a, b] of [[-hw, plan.entrance.x - doorGap / 2], [plan.entrance.x + doorGap / 2, hw]] as Array<[number, number]>) {
      if (b - a < 0.05) continue;
      const low = new THREE.Mesh(new THREE.BoxGeometry(b - a, 1.0, T), this.wallPaint);
      low.name = 'home_front_wall';
      low.position.set((a + b) / 2, 0.5, plan.frontZ);
      g.add(low);
      solid((a + b) / 2, plan.frontZ, (b - a) / 2, T / 2);
      // Nobody walks along the step outside it either
      solid((a + b) / 2, (plan.frontZ + hl) / 2, (b - a) / 2, (hl - plan.frontZ) / 2);
    }
    // Dark entrance frame — marks the threshold between compound and interior
    {
      const jamb = 0.12;
      const depth = T + 0.08;
      const openH = 2.2;
      const frameMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.5 });
      const left = new THREE.Mesh(new THREE.BoxGeometry(jamb, openH, depth), frameMat);
      const right = left.clone();
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(doorGap + jamb * 2, 0.16, depth), frameMat);
      left.position.set(plan.entrance.x - doorGap / 2 - jamb / 2, openH / 2, plan.frontZ);
      right.position.set(plan.entrance.x + doorGap / 2 + jamb / 2, openH / 2, plan.frontZ);
      lintel.position.set(plan.entrance.x, openH + 0.08, plan.frontZ);
      const entrance = new THREE.Group();
      entrance.name = 'entrance_frame';
      entrance.add(left, right, lintel);
      g.add(entrance);
    }
    // Outside the walls is not floor
    const navW = HOME.room.width / 2;
    const navL = HOME.room.length / 2;
    if (navW > hw) {
      solid(-(navW + hw) / 2, 0, (navW - hw) / 2, navL);
      solid((navW + hw) / 2, 0, (navW - hw) / 2, navL);
    }
    if (navL > hl) {
      solid(0, -(navL + hl) / 2, hw, (navL - hl) / 2);
      solid(0, (navL + hl) / 2, hw, (navL - hl) / 2);
    }

    // The fittings: toilets, showers, basins, the kitchen counter and sink
    for (const fixture of plan.fixtures) {
      const built = this.buildFixture(fixture);
      built.position.set(fixture.x, 0, fixture.z);
      built.rotation.y = Math.atan2(fixture.face.x, fixture.face.z);
      g.add(built);
      // The sink is on the counter and the basin hangs on the wall: neither stands on the floor
      if (fixture.kind !== 'sink' && fixture.kind !== 'basin') solid(fixture.x, fixture.z, fixture.width / 2, fixture.depth / 2);
    }
    this.cardsForFittings(plan.fixtures, 0, this.planParts);

    // Burglar-proof windows in the outer walls.
    // Luxury: mansion parlour owns F2C windows + curtains — skip code teal shutters / bars / cards.
    const stdNow = ResidentialInterior.standardNow?.() ?? this.standard;
    if (stdNow !== 'luxury') {
      for (const w of plan.windows) {
        const win = this.burglarProofWindow();
        if (w.wall === 'back') win.position.set(w.at, 2.4, -hl + 0.2);
        else {
          win.position.set(w.wall === 'left' ? -hw + 0.2 : hw - 0.2, 2.4, w.at);
          win.rotation.y = Math.PI / 2;
        }
        g.add(win);
      }
    }

    // The POP ceiling's cornice round the outer walls, and a light in each room
    g.add(this.popCeilingFor(W, L, wallH, plan.lights));
    // Four ceiling lights: in a duplex they light whichever floor the player is on
    this.storeyLights = plan.lights.slice(0, 4).map((light) => InteriorPrefabs.createCeilingLight(new THREE.Vector3(light.x, wallH - 0.2, light.z), 0xffedd5));
    for (const light of this.storeyLights) g.add(light);

    this.attachHomeDressing(plan, g.add, solid);

    // The doors in the doorways
    this.hangDoors(plan.doors, this.group, 0);

    // A duplex: the flight up the stair hall, solid underneath, and the floor upstairs over it all
    if (plan.upper && plan.stairs) {
      const st = plan.stairs;
      const flight = this.buildFlight(st);
      g.add(flight);
      solid((st.x0 + st.x1) / 2, (-hl + st.maxZ) / 2, (st.x1 - st.x0) / 2 + 0.05, (st.maxZ + hl) / 2 + 0.03);
      g.add(this.buildUpper(plan, W, L, T, wallH));
      this.stairCards(st, flight);
    }

    // The front door, and where the player comes in
    this.exitDoor.position.set(plan.entrance.x, 0, plan.frontZ);
    const origin = this.group.position;
    this.exitCard.interactionPoint.set(origin.x + plan.entrance.x, 0, origin.z + plan.frontZ - 1.4);
    this.def.playerSpawnOffset.set(plan.spawn.x, 0, plan.spawn.z);
    this.def.exitDoorOffset?.set(plan.entrance.x, 0, plan.frontZ - 1.0);
    this.def.rooms[0].size = { width: W, length: L, height: wallH };

    // What the furniture is told about the home
    this.room.halfWidth = hw;
    this.room.halfLength = hl;
    this.room.storeys = plan.storeys;
    this.room.storey = 0;
    // The way in, every doorway, and both ends of the stairs: furniture is never put down in the way
    this.room.keepClear = [
      { x: plan.entrance.x, z: plan.frontZ - 0.6, storey: 0 },
      { x: plan.spawn.x, z: plan.spawn.z, storey: 0 },
      ...plan.doors.map((d) => ({ x: d.x, z: d.z, storey: 0 })),
      ...(plan.upper?.doors ?? []).map((d) => ({ x: d.x, z: d.z, storey: 1 })),
      ...(plan.stairs ? [{ ...plan.stairs.foot, storey: 0 }, { ...plan.stairs.top, storey: 1 }, { ...plan.stairs.landing, storey: 1 }] : []),
    ];
    const pads = generatorPads(plan);
    this.room.generatorPads = pads;
    this.room.generatorInCompound = plan.carport;
    g.add(this.generatorApron(pads, plan.carport));

    // A carport only beside a house
    this.carport.visible = plan.carport;
    this.carport.position.set(hw + 4.6, 0, 0);

    this.life.reblock();
    HouseDecorationSystem.getInstance().attach(this.room);
  }

  /** Nigerian clutter per plan key: walls stay clear of furniture spots and station anchors. */
  private attachHomeDressing(
    plan: HomePlan,
    add: (part: THREE.Object3D) => void,
    solid: (x: number, z: number, halfWidth: number, halfLength: number) => void,
  ): void {
    const std = ResidentialInterior.standardNow?.() ?? this.standard;
    // Luxury mansion parlour owns the living room — skip HomeDress crates / teal props / cylinders.
    if (std === 'luxury' || hasShell(plan)) return;
    const { group, footprints } = buildHomeDressing(plan, std);
    group.traverse((child) => child.layers.set(RENDER_LAYERS.INTERIOR));
    add(group);
    for (const fp of footprints) {
      if (fp.height < 0.45) continue;
      const cx = (fp.minX + fp.maxX) / 2;
      const cz = (fp.minZ + fp.maxZ) / 2;
      solid(cx, cz, Math.max(0.12, (fp.maxX - fp.minX) / 2 - 0.02), Math.max(0.12, (fp.maxZ - fp.minZ) / 2 - 0.02));
    }
  }

  /** Every toilet can be used and every shower stood under, each from where it is in its room */
  private cardsForFittings(fixtures: Fixture[], storey: number, parts: THREE.Object3D[]): void {
    const plan = this.plan;
    if (!plan) return;
    const origin = this.group.position;
    // Upstairs their own numbers: the ground floor's keep theirs
    const up = storey === 1 ? 'up' : '';
    let toilets = 0;
    let showers = 0;
    for (const f of fixtures) {
      if (f.kind !== 'wc' && f.kind !== 'shower') continue;
      const room = roomAt(plan, f.x + f.face.x * 0.6, f.z + f.face.z * 0.6, storey);
      const where = room ? room.name.toLowerCase() : 'bathroom';
      const facing = Math.atan2(f.face.x, f.face.z);
      const centre = new THREE.Vector3(f.x, 0, f.z);
      const front = new THREE.Vector3(f.x + f.face.x * 0.8, 0, f.z + f.face.z * 0.8);
      const mesh = parts.find((part) => part.position.x === f.x && part.position.z === f.z) ?? this.group;
      if (f.kind === 'wc') {
        const id = `home_toilet_${up}${++toilets}`;
        const seat = new THREE.Vector3(f.x + f.face.x * 0.12, 0, f.z + f.face.z * 0.12);
        this.interactiveList.push({ mesh, id, name: 'Toilet', category: 'Your home', description: `The toilet in the ${where}.`, interactionPoint: new THREE.Vector3(origin.x + front.x, 0, origin.z + front.z), storey });
        PlaceActions.register(id, { label: () => '🚽 Use the toilet', run: () => { this.life.useToilet(seat, front, facing); } });
        this.planCards.push(id);
      } else {
        const id = `home_shower_${up}${++showers}`;
        this.interactiveList.push({ mesh, id, name: 'Shower', category: 'Your home', description: `The shower in the ${where}.`, interactionPoint: new THREE.Vector3(origin.x + front.x, 0, origin.z + front.z), storey });
        PlaceActions.register(id, {
          label: () => '🚿 Take a shower',
          run: (host) => {
            host.director.perform({
              id: 'take a shower', actor: host.actor, point: new THREE.Vector3(origin.x + front.x, 0, origin.z + front.z), target: new THREE.Vector3(origin.x + centre.x, 0, origin.z + centre.z),
              nav: this.life.nav, animation: { arms: 'reach' }, seconds: 3.2, effectAt: 0.7, ifStuck: 'snap',
              effect: () => {
                host.backend.rest(20, 10);
                host.backend.takeShower();
                host.say('🚿 A good shower. Clean and fresh! Hygiene full, Energy +20.', 'success');
                return true;
              },
            });
          },
        });
        this.planCards.push(id);
      }
    }
  }

  /** A toilet, a shower, a basin or a kitchen counter — real GLBs (never FineFurniture boxes). */
  private buildFixture(f: Fixture): THREE.Object3D {
    const group = new THREE.Group();
    group.name = `fitting ${f.kind}`;
    const kind =
      f.kind === 'wc' ? 'toilet_wc'
        : f.kind === 'shower' ? 'rain_shower'
          : f.kind === 'basin' || f.kind === 'sink' ? 'bathroom_vanity'
            : f.kind === 'counter' ? 'kitchen_island'
              : null;
    if (kind) {
      const piece = buildFurniture(kind);
      if (piece) {
        // Scale island/vanity roughly to the plan footprint; toilets/showers keep catalogue size
        if (f.kind === 'counter') {
          const w = f.face.x !== 0 ? f.depth : f.width;
          const d = f.face.x !== 0 ? f.width : f.depth;
          piece.scale.set(Math.max(0.55, w / 2.2), 1, Math.max(0.55, d / 1.1));
        }
        group.add(piece);
        return group;
      }
    }
    return group;
  }

  /**
   * The finish on the walls: a white skirting board along the foot of the outer walls and of each
   * partition (both faces, broken at the doorways), and on the high outer walls the soft cones of
   * light the downlights throw down them, warm and evenly spaced, as in a well-built Lagos home.
   */
  private finishWalls(walls: PlanWall[], W: number, L: number, T: number, wallH: number): THREE.Object3D {
    const group = new THREE.Group();
    group.name = 'wall finish';
    const b = new Builder();
    const white = 0xf8fafc;
    const SK = { h: 0.12, d: 0.025 };
    const hw = W / 2;
    const hl = L / 2;
    const inner = T / 2;
    // The outer walls' inside faces
    b.box(white, W - T, SK.h, SK.d, 0, 0, -hl + inner + SK.d / 2);
    b.box(white, SK.d, SK.h, L - T, -hw + inner + SK.d / 2, 0, 0);
    b.box(white, SK.d, SK.h, L - T, hw - inner - SK.d / 2, 0, 0);
    // Both faces of each partition, broken where its doorways are
    for (const wall of walls) {
      const cuts: Array<[number, number]> = [];
      let from = wall.from;
      for (const door of [...wall.doors].sort((a, c) => a - c)) {
        cuts.push([from, door - DOORWAY / 2]);
        from = door + DOORWAY / 2;
      }
      cuts.push([from, wall.to]);
      for (const [a, c] of cuts) {
        if (c - a < 0.1) continue;
        const mid = (a + c) / 2;
        const len = c - a;
        for (const side of [-1, 1]) {
          if (wall.axis === 'x') b.box(white, len, SK.h, SK.d, mid, 0, wall.at + side * (inner + SK.d / 2));
          else b.box(white, SK.d, SK.h, len, wall.at + side * (inner + SK.d / 2), 0, mid);
        }
      }
    }
    group.add(b.build('skirting', { roughness: 0.4 }));
    // The downlights' light on the walls: a cone of warm light under each, every 2.6 m
    const pool = lightPool();
    if (pool) {
      const material = new THREE.MeshBasicMaterial({ map: pool, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.95, toneMapped: false, fog: false });
      const geometry = new THREE.PlaneGeometry(1.7, 2.8);
      const top = wallH - 0.25;
      const put = (x: number, z: number, yaw: number) => {
        const cone = new THREE.Mesh(geometry, material);
        cone.position.set(x, top - 1.3, z);
        cone.rotation.y = yaw;
        cone.renderOrder = 2;
        cone.userData.powerGlow = true;
        group.add(cone);
        // The fitting itself, a bright disc under the ceiling line
        const lamp = new THREE.Mesh(new THREE.CircleGeometry(0.12, 16), new THREE.MeshBasicMaterial({ color: 0xfff7e0, toneMapped: false }));
        lamp.position.set(x, top + 0.02, z);
        lamp.rotation.y = yaw;
        lamp.userData.powerGlow = true;
        group.add(lamp);
      };
      for (let x = -hw + 1.6; x <= hw - 1.6; x += 2.6) put(x, -hl + inner + 0.03, 0);
      for (let z = -hl + 1.6; z <= hl - 2.4; z += 2.6) {
        put(-hw + inner + 0.03, z, Math.PI / 2);
        put(hw - inner - 0.03, z, -Math.PI / 2);
      }
    }
    return group;
  }

  /** A window with burglar-proof bars, facing +z — curtains give rooms a lived-in read from the dollhouse view */
  private burglarProofWindow(): THREE.Group {
    const win = new THREE.Group();
    win.name = 'window';
    // As Lagos windows are: a white aluminium sliding frame, two panes of tinted glass, the burglar-proof
    // bars in front, and cream curtains gathered in folds to either side
    const b = new Builder()
      .box(0xe5e7eb, 2.3, 1.65, 0.12, 0, -0.85, 0)
      .box(0x7fa3b8, 1.04, 1.42, 0.02, -0.5, -0.83, 0.05)
      .box(0x88abbf, 1.04, 1.42, 0.02, 0.5, -0.83, 0.08)
      .box(0xd1d5db, 0.05, 1.46, 0.06, 0, -0.83, 0.09);
    for (let bx = -1.0; bx <= 1.01; bx += 0.2) b.box(0x27272a, 0.022, 1.5, 0.022, bx, -0.83, 0.14);
    for (const y of [-1.5, -0.16]) b.box(0x27272a, 2.1, 0.03, 0.03, 0, y, 0.14);
    b.box(0x57534e, 2.5, 0.035, 0.035, 0, 0.05, 0.2);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        b.box(i % 2 ? 0xd6c8b2 : 0xe7dccb, 0.085, 1.62, i % 2 ? 0.04 : 0.065, side * (1.2 - i * 0.075), -0.78, 0.22 + (i % 2) * 0.015);
      }
    }
    win.add(b.build('window'));
    return win;
  }

  /** The POP cornice round the outer walls, the LED strip in it, and a downlight in each room */
  private popCeilingFor(W: number, L: number, wallH: number, lights: Array<{ x: number; z: number }>): THREE.Object3D {
    const b = new Builder();
    const top = wallH - 0.55;
    const hw = W / 2;
    const hl = L / 2;
    const runs: Array<[number, number, number, number, number, number]> = [
      [0, -hl + 0.55, W - 0.8, 0.7, 0, 1],
      [-hw + 0.55, 0, 0.7, L - 0.8, 1, 0],
      [hw - 0.55, 0, 0.7, L - 0.8, -1, 0],
    ];
    for (const [x, z, w, d, ix, iz] of runs) {
      b.box(0xf8fafc, w, 0.3, d, x, top, z).box(0xf1f5f9, w, 0.18, d, x - ix * 0.12, top + 0.3, z - iz * 0.12);
      b.box(0xd4af37, ix ? 0.04 : w, 0.04, iz ? 0.04 : d, x + ix * 0.36, top + 0.12, z + iz * 0.36);
      b.box(0xffd59e, ix ? 0.06 : w - 1, 0.06, iz ? 0.06 : d - 1, x + ix * 0.4, top - 0.06, z + iz * 0.4, { glow: true });
    }
    // A slim recessed downlight in each room: a small trim ring and its warm lens (seen from above, not a plate)
    for (const { x, z } of lights) b.cylinder(0xe7e5e4, 0.16, 0.03, x, wallH - 0.22, z, { sides: 20 }).cylinder(0xfff1c8, 0.11, 0.02, x, wallH - 0.24, z, { sides: 16, glow: true });
    const pop = b.build('pop ceiling', { roughness: 0.6 });
    pop.name = 'pop ceiling';
    // The cove light and the downlight lenses: on with the power, off in a blackout
    pop.traverse((child) => {
      if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshBasicMaterial) child.userData.powerGlow = true;
    });
    return pop;
  }

  /** What a home of this plan and standard comes with, where the plan has room for it */
  private startersFor(standard: HomeStandard): Starter[] {
    const plan = this.plan ?? planFor(briefOf(null));
    const s = plan.spots;
    const pieces: Starter[] = [
      { uid: 'home_bed', id: standard === 'basic' ? 'double_bed_grey' : standard === 'comfortable' ? 'king_bed_purple' : 'super_king_bed', ...s.bed },
      { uid: 'home_fridge', id: 'double_door_fridge', ...s.fridge },
      { id: standard === 'basic' ? 'kerosene_stove' : 'gas_cooker', ...s.cooker },
    ];
    // Estate mansion parlour owns the living room — no sofa/TV/drum starters into that volume.
    // Other luxury homes (penthouse, duplex) still need their own real seating and TV.
    const mansion = standard === 'luxury' && isEstateMansionHome(this.showHomeContext());
    if (!mansion) {
      pieces.push(
        { uid: 'home_sofa', id: standard === 'basic' ? 'sofa2_brown' : standard === 'comfortable' ? 'sofa3_leather' : 'sectional_sofa', ...s.sofa },
        { uid: CORE_TV, id: standard === 'basic' ? 'tv_24' : standard === 'comfortable' ? 'tv_43' : 'tv_75', ...s.tv },
        { uid: 'home_drum', id: 'water_drum', ...s.drum },
      );
    }

    // Modest home: wardrobe + plastic chairs + fan so it looks lived-in, not empty
    if (standard === 'basic') {
      pieces.push(
        { id: 'wardrobe_double', x: s.bed.x + 1.6, z: s.bed.z, turns: s.bed.turns, storey: s.bed.storey },
        { id: 'plastic_set', x: s.sofa.x + 1.8, z: s.sofa.z - 0.4, turns: 0 },
        { id: 'lontor_fan', x: s.sofa.x - 1.6, z: s.sofa.z + 0.8, turns: 1 },
        { id: 'nightstand_lamp', x: s.bed.x - 1.1, z: s.bed.z + 0.6, turns: s.bed.turns, storey: s.bed.storey },
        { id: 'ceiling_fan', x: s.sofa.x, z: s.sofa.z, turns: 0 },
        { id: 'majesty_palm', x: s.sofa.x - 1.8, z: s.sofa.z - 1.0, turns: 0 },
      );
    }
    // A self-contain is one big room: besides the bed and the parlour corner it has a dining corner between the
    // kitchen and the sofa (the floor there stood empty), a study desk against the bathroom wall and a bookshelf
    // on the wall between the fridge and the television. Each can be sat at and used; each is clear of the doors,
    // the walk in and every station.
    if (plan.brief.kind === 'self-contain') {
      const studio = plan.rooms.find((r) => r.kind === 'studio');
      const bath = plan.rooms.find((r) => r.kind === 'bathroom');
      if (studio && bath) {
        const table = { x: s.cooker.x + 0.4, z: s.cooker.z + 2.4, turns: 1 };
        pieces.push({ id: 'dining_table_6', ...table });
        pieces.push(...chairsRound(table));
        const dx = bath.minX + 3.2;
        pieces.push({ id: 'study_desk', x: dx, z: bath.maxZ + 0.38, turns: 0 });
        pieces.push({ id: 'ergonomic_chair', x: dx, z: bath.maxZ + 1.1, turns: 2 });
        pieces.push({ id: 'bookshelf_oak', x: studio.minX + 0.3, z: s.tv.z - 2.3, turns: 1 });
      }
    }
    // The other bedrooms: a bed in each in a family home; in a first home, the first one only
    const others = standard === 'basic' ? s.beds.slice(0, 1) : s.beds;
    const covers = ['double_bed_purple', 'double_bed_blue', 'double_bed_green', 'double_bed_ankara', 'double_bed_red'];
    others.forEach((spot, i) => pieces.push({ id: covers[i % covers.length], ...spot }));
    // A room and parlour: the parlour's far end stood empty in a first home. It gets the dining table there too,
    // a bookshelf on the parlour's back wall between the bathroom and kitchen doors, and a study desk in the
    // bedroom against its side wall.
    if (plan.key.startsWith('room-parlour') && standard === 'basic' && s.dining) {
      pieces.push({ id: 'dining_table_6', ...s.dining });
      const parlour = plan.rooms.find((r) => r.kind === 'parlour');
      const bedroom = plan.rooms.find((r) => r.kind === 'bedroom');
      const doors = plan.doors.filter((d) => d.id === 'home_door_bathroom' || d.id === 'home_door_kitchen').map((d) => d.x);
      if (parlour && doors.length === 2) pieces.push({ id: 'bookshelf_oak', x: (doors[0] + doors[1]) / 2, z: parlour.minZ + 0.3, turns: 0 });
      // The parlour as a Nigerian sitting room: a painted cabinet between the bedroom and bathroom doors with a
      // picture over it, two green parlour chairs facing each other across the sofa's corner, a rocking chair by
      // the window at the far end
      const bedDoor = plan.doors.find((d) => d.id === 'home_door_bedroom1')?.x;
      const bathDoor = plan.doors.find((d) => d.id === 'home_door_bathroom')?.x;
      if (parlour && bedDoor !== undefined && bathDoor !== undefined) {
        const mid = (bedDoor + bathDoor) / 2;
        pieces.push({ id: 'painted_cabinet', x: mid, z: parlour.minZ + 0.3, turns: 0 });
        pieces.push({ id: 'hanging_frame', x: mid, z: parlour.minZ + 0.06, turns: 0 });
      }
      if (parlour) {
        pieces.push({ id: 'green_parlour_chair', x: s.sofa.x - 1.3, z: s.sofa.z - 1.9, turns: 0 });
        pieces.push({ id: 'green_parlour_chair', x: s.sofa.x - 1.3, z: s.sofa.z + 1.9, turns: 2 });
        pieces.push({ id: 'rocking_chair', x: parlour.maxX - 2.7, z: parlour.minZ + 1.5, turns: 2 });
      }
      if (bedroom) {
        const deskX = bedroom.maxX - 0.42;
        const deskZ = bedroom.minZ + 3.6;
        pieces.push({ id: 'study_desk', x: deskX, z: deskZ, turns: 3 });
        pieces.push({ id: 'ergonomic_chair', x: deskX - 0.75, z: deskZ, turns: 1 });
      }
    }
    // Dining: comfortable 6-seater; non-mansion luxury gets the 10-seater; mansion parlour owns dining.
    if (s.dining && standard === 'comfortable') pieces.push({ id: 'dining_table_6', ...s.dining });
    // Chairs at the table, where its seats are (it had none: a meal there was eaten sitting on air)
    if (s.dining && (standard === 'comfortable' || (standard === 'basic' && plan.key.startsWith('room-parlour')))) pieces.push(...chairsRound(s.dining));
    if (s.dining && standard === 'luxury' && !mansion) pieces.push({ id: 'dining_table_10', ...s.dining });
    // A bathtub in the bathroom of a well-off home
    if (standard !== 'basic') pieces.push({ id: 'bathtub', ...s.bath });
    for (const extra of s.extras) {
      const storey = extra.storey ?? 0;
      if (extra.what === 'chairs' || (extra.what === 'fan' && standard === 'basic')) pieces.push({ id: extra.what === 'chairs' ? 'plastic_set' : 'lontor_fan', x: extra.x, z: extra.z, turns: extra.turns, storey });
      // Estate mansion parlour already has plants/rug/coffee — skip duplicates in that living zone
      if (mansion) continue;
      if (extra.what === 'plant' && standard !== 'basic') pieces.push({ id: 'majesty_palm', x: extra.x, z: extra.z, turns: extra.turns, storey });
      if (extra.what === 'rug' && standard !== 'basic') {
        pieces.push({ id: 'ankara_rug', x: extra.x, z: extra.z, turns: extra.turns, storey });
        pieces.push({ id: 'coffee_table', x: extra.x, z: extra.z, turns: 1, storey });
      }
    }
    // Comfortable flat: lamp, bookshelf, art — Nigerian family parlour without mansion excess
    if (standard === 'comfortable') {
      const cx = s.sofa.x;
      const cz = s.sofa.z;
      pieces.push(
        { id: 'floor_lamp', x: cx - 2.0, z: cz + 1.2, turns: 0 },
        { id: 'bookshelf_oak', x: cx + 2.2, z: cz - 0.5, turns: 3 },
        { id: 'wall_art', x: cx - 2.4, z: cz - 0.2, turns: 1 },
        { id: 'wall_clock', x: s.tv.x, z: s.tv.z + 1.0, turns: s.tv.turns },
        { id: 'curtains_velvet', x: s.tv.x - 1.2, z: s.tv.z, turns: s.tv.turns },
        { id: 'fireplace_mantel', x: cx + 2.6, z: cz + 1.4, turns: 2 },
      );
    }
    // Luxury parlour is the mansion-parlour showcase (25+ real pieces). Do not also drop
    // duplicate sofa/TV/lamp starters into that room — keep only non-parlour essentials below.
    if (standard === 'luxury') {
      // dining already added above; generator/inverter below
    }
    // Generator / inverter pads (yard). Luxury parlour showcase skips gen in the living zone.
    if (standard === 'comfortable') {
      const pads = generatorPads(plan);
      if (pads[0]) pieces.push({ id: 'tiger_gen', x: pads[0].x, z: pads[0].z, turns: pads[0].turns });
    }
    if (standard === 'luxury') {
      const pads = generatorPads(plan);
      // Keep solar inverter on the pad furthest from the sofa (outside the parlour cluster)
      if (pads[1]) pieces.push({ id: 'solar_inverter', x: pads[1].x, z: pads[1].z, turns: pads[1].turns });
    }
    return pieces;
  }

  /**
   * The furniture was laid out for another plan (the player has moved, or it is from before
   * homes had plans): each piece that still fits stays, the everyday pieces go to their places
   * in this home, and what fits nowhere goes into storage. Said once, on coming in.
   */
  private settleFurniture(): void {
    const plan = this.plan;
    if (!plan) return;
    const decor = HouseDecorationSystem.getInstance();
    const key = profileKey(`nigeria_life_home_plan_v1${decor.homeId === 'main' ? '' : `:${decor.homeId}`}`);
    let laid: string | null = null;
    try {
      laid = localStorage.getItem(key);
    } catch {
      laid = null;
    }
    if (laid === plan.key) return;
    // First visit for this plan: starters were just adopted onto the plan spots — do not relay
    // them into storage (relay against wall solids was dumping sofa/fridge/dining).
    if (laid === null) {
      try {
        localStorage.setItem(key, plan.key);
      } catch {
        // Settled again next time
      }
      return;
    }
    const s = plan.spots;
    const moves: Record<string, { x: number; z: number; turns: number; storey?: number }> = {
      home_bed: s.bed,
      home_sofa: s.sofa,
      [CORE_TV]: s.tv,
      home_fridge: s.fridge,
      home_drum: s.drum,
    };
    // A piece hung on a wall needs one behind it: an outer wall or an inner one
    const onWall = (x: number, z: number, storey: number) => {
      const hw = plan.width / 2;
      const hl = plan.length / 2;
      if (Math.abs(Math.abs(x) - hw) < 0.7 || Math.abs(z + hl) < 0.7) return true;
      return (storey === 1 && plan.upper ? plan.upper.walls : plan.walls).some((w) => (w.axis === 'x' ? Math.abs(z - w.at) < 0.6 && x > w.from && x < w.to : Math.abs(x - w.at) < 0.6 && z > w.from && z < w.to));
    };
    const { stored } = decor.relay(moves, onWall);
    try {
      localStorage.setItem(key, plan.key);
    } catch {
      // Settled again next time
    }
    if (stored.length) {
      const n = stored.length;
      ResidentialInterior.onSettled?.(`Your things are in. ${n} piece${n === 1 ? '' : 's'} had no room here and went into storage: find ${n === 1 ? 'it' : 'them'} under Storage in the catalogue.`);
    }
    this.furnitureChanged();
  }

  // =========================================================================
  // TWO FLOORS: the stairs, the floor upstairs, and going up and down them
  // =========================================================================

  /** The floor the player is on, in a two-storey home (0 the ground floor, 1 upstairs) */
  public storey = 0;
  /** Told when the player has gone up or down, and on leaving (storeys 0): the floor button */
  public static onStorey: ((storey: number, storeys: number) => void) | null = null;
  /** Opens the home's fridge on what is inside (set by the game). The piece is the fridge that was tapped. */
  public static openFridge: ((item?: PlacedItem) => void) | null = null;

  /**
   * Where to take food from this fridge, and the nearest real seat on the same floor.
   * A toilet is not a seat for a meal. With no fridge, there is nowhere to eat.
   */
  public mealFor(item?: PlacedItem): MealPlace | null {
    const decor = HouseDecorationSystem.getInstance();
    const fridge = item ?? decor.placed.find((piece) => piece.uid === 'home_fridge' && /fridge/.test(piece.modelType));
    if (!fridge || !/fridge/.test(fridge.modelType)) return null;
    const spot = (piece: PlacedItem) => {
      const kind = decor.kind(piece.modelType);
      const turn = (piece.turns * Math.PI) / 2;
      const face = decor.facing(piece.turns);
      const size = decor.footprint(piece.modelType, piece.turns);
      const onIt = (x: number, z: number) => new THREE.Vector3(
        piece.x + x * Math.cos(turn) + z * Math.sin(turn), 0,
        piece.z - x * Math.sin(turn) + z * Math.cos(turn),
      );
      const spots = sitSpots(kind);
      const local = spots[0] ?? kind.seat;
      const at = local ? onIt(local.x, local.z) : new THREE.Vector3(piece.x, 0, piece.z);
      const dining = /dining_table|plastic_set/.test(piece.modelType);
      if (dining && local) {
        const facing = Math.atan2(piece.x - at.x, piece.z - at.z);
        const awayX = at.x - piece.x;
        const awayZ = at.z - piece.z;
        const len = Math.hypot(awayX, awayZ) || 1;
        const front = new THREE.Vector3(at.x + (awayX / len) * 0.55, 0, at.z + (awayZ / len) * 0.55);
        return { at, front, facing, top: local.top };
      }
      const reach = (face.x !== 0 ? size.width : size.depth) / 2 + (kind.use === 'seat' ? 0.55 : 0.6);
      const front = new THREE.Vector3(piece.x + face.x * reach, 0, piece.z + face.z * reach);
      return { at, front, facing: Math.atan2(face.x, face.z), top: local?.top };
    };
    const here = spot(fridge);
    const storey = fridge.storey ?? 0;
    let nearest: { piece: PlacedItem; away: number } | null = null;
    for (const other of decor.placed) {
      if (other === fridge || (other.storey ?? 0) !== storey || other.modelType === 'toilet_wc') continue;
      const kind = decor.kind(other.modelType);
      if (kind.use !== 'seat' || !kind.seat) continue;
      const away = (other.x - fridge.x) ** 2 + (other.z - fridge.z) ** 2;
      if (!nearest || away < nearest.away) nearest = { piece: other, away };
    }
    const seat = nearest ? spot(nearest.piece) : null;
    return { fridgeAt: here.at, fridgeFront: here.front, seat };
  }
  /** The player is in the house */
  private inside = false;
  private upperGroup: THREE.Group | null = null;
  private upperFloor: THREE.Mesh | null = null;
  private upperParts: THREE.Object3D[] = [];
  private upperSolids: Array<{ x: number; z: number; halfWidth: number; halfLength: number }> = [];
  /** The outer walls upstairs, each cut away when the one under it is */
  private upperWalls: Array<{ mesh: THREE.Mesh; under: THREE.Mesh | null; height: number }> = [];
  /** The four ceiling lights: they light whichever floor the player is on */
  private storeyLights: THREE.Group[] = [];
  private stairRail: THREE.Object3D | null = null;
  /** The floor each everyday piece stands on, by its card */
  private coreStorey: Record<string, number> = {};
  /** On the flight: the house sinks as the player climbs, so they stay level with the view */
  private climbing = false;

  /** A box of tiles over a bathroom's or the kitchen's floor: 30 cm squares, grouted */
  private roomTiles(room: PlanRoom): THREE.Mesh | null {
    if (room.kind !== 'ensuite' && room.kind !== 'bathroom' && room.kind !== 'kitchen') return null;
    const tw = room.maxX - room.minX;
    const td = room.maxZ - room.minZ;
    // Real ceramic tiles (Poly Haven, src/housing/real/RoomMaterials.ts), plain tile colour until they load
    const look = new THREE.MeshStandardMaterial({ color: 0xcdbba5, roughness: 0.35 });
    dressFloorPbr(look, 'tiles', tw, td);
    const tiles = new THREE.Mesh(new THREE.PlaneGeometry(tw, td), look);
    tiles.rotation.x = -Math.PI / 2;
    tiles.position.set((room.minX + room.maxX) / 2, 0.012, (room.minZ + room.maxZ) / 2);
    tiles.name = `floor ${room.id}`;
    return tiles;
  }

  /** The inner walls of a floor, as tall as the catalogue's partitions, with doorways in them */
  private partitions(walls: PlanWall[], add: (part: THREE.Object3D) => void, solid: (x: number, z: number, halfWidth: number, halfLength: number) => void): void {
    const partitionH = 2.6;
    const T = 0.4;
    // Dark timber frames around every doorway — readable room divisions from elevated views
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.55, metalness: 0.05 });
    for (const wall of walls) {
      const cuts: Array<[number, number]> = [];
      let from = wall.from;
      for (const door of [...wall.doors].sort((a, b) => a - b)) {
        cuts.push([from, door - DOORWAY / 2]);
        from = door + DOORWAY / 2;
      }
      cuts.push([from, wall.to]);
      for (const [a, b] of cuts) {
        if (b - a < 0.05) continue;
        const mid = (a + b) / 2;
        const len = b - a;
        const piece = new THREE.Mesh(wall.axis === 'x' ? new THREE.BoxGeometry(len, partitionH, T) : new THREE.BoxGeometry(T, partitionH, len), this.wallPaint);
        piece.name = 'home_partition';
        if (wall.axis === 'x') piece.position.set(mid, partitionH / 2, wall.at);
        else piece.position.set(wall.at, partitionH / 2, mid);
        add(piece);
        if (wall.axis === 'x') solid(mid, wall.at, len / 2, T / 2);
        else solid(wall.at, mid, T / 2, len / 2);
      }
      for (const door of wall.doors) {
        const jamb = 0.1;
        const depth = T + 0.06;
        const lintelH = 0.14;
        const openH = 2.15;
        const frame = new THREE.Group();
        frame.name = 'door_frame';
        const left = new THREE.Mesh(new THREE.BoxGeometry(wall.axis === 'x' ? jamb : depth, openH, wall.axis === 'x' ? depth : jamb), frameMat);
        const right = left.clone();
        const lintel = new THREE.Mesh(
          wall.axis === 'x'
            ? new THREE.BoxGeometry(DOORWAY + jamb * 2, lintelH, depth)
            : new THREE.BoxGeometry(depth, lintelH, DOORWAY + jamb * 2),
          frameMat,
        );
        if (wall.axis === 'x') {
          left.position.set(door - DOORWAY / 2 - jamb / 2, openH / 2, wall.at);
          right.position.set(door + DOORWAY / 2 + jamb / 2, openH / 2, wall.at);
          lintel.position.set(door, openH + lintelH / 2, wall.at);
        } else {
          left.position.set(wall.at, openH / 2, door - DOORWAY / 2 - jamb / 2);
          right.position.set(wall.at, openH / 2, door + DOORWAY / 2 + jamb / 2);
          lintel.position.set(wall.at, openH + lintelH / 2, door);
        }
        frame.add(left, right, lintel);
        add(frame);
      }
    }
  }

  /** The flight: a cast step for every riser, a white marble tread on each, a rail up its open side */
  private buildFlight(st: Stairs): THREE.Group {
    const group = new THREE.Group();
    group.name = 'home stairs';
    const b = new Builder();
    const rise = STOREY_H / st.risers;
    const going = (st.x1 - st.x0) / (st.risers - 1);
    const depth = st.maxZ - st.minZ;
    const zc = (st.minZ + st.maxZ) / 2;
    for (let k = 0; k < st.risers - 1; k++) {
      const top = (k + 1) * rise;
      const x = st.x0 + (k + 0.5) * going;
      // Solid under each step, as a cast flight is; the marble tread with its nosing over the riser
      b.box(0xe4ddd0, going, top - 0.04, depth, x, 0, zc);
      b.box(0xf7f4ef, going + 0.035, 0.04, depth + 0.02, x - 0.0175, top - 0.04, zc);
      // A baluster on every step
      b.box(0xc5ccd6, 0.03, 0.9, 0.03, x, top, st.maxZ - 0.07);
    }
    group.add(b.build('stairs', { roughness: 0.3 }));
    // The handrail, sloping with the flight from the first step to the last
    const run = st.x1 - st.x0;
    const slope = Math.atan2(rise, going);
    const middle = ((run / 2) / going + 0.5) * rise;
    const rail = new Builder().box(0x7c4a21, run / Math.cos(slope) + 0.12, 0.06, 0.07, st.x0 + run / 2, middle + 0.9 - 0.03, st.maxZ - 0.07, { roll: slope });
    group.add(rail.build('stair rail', { roughness: 0.45 }));
    return group;
  }

  /**
   * The floor upstairs: one sheet over the whole house with the stairwell cut out of it, finished
   * like the floor downstairs; its own outer walls, rooms, doors, bathrooms and windows; a rail
   * round the stairwell but at the top of the flight, where the landing is. Hidden while the
   * player is downstairs, so the house can be seen into from above.
   */
  private buildUpper(plan: HomePlan, W: number, L: number, T: number, wallH: number): THREE.Group {
    const up = plan.upper!;
    const st = plan.stairs!;
    const hw = W / 2;
    const hl = L / 2;
    const group = new THREE.Group();
    group.name = 'interior_upper_storey';
    group.position.y = STOREY_H;
    group.visible = false;
    this.upperGroup = group;
    this.upperParts = [];
    const add = (part: THREE.Object3D) => {
      group.add(part);
      this.upperParts.push(part);
    };
    const solid = (x: number, z: number, halfWidth: number, halfLength: number) => {
      this.upperSolids.push({ x, z, halfWidth, halfLength });
    };

    // The floor, open over the flight. Laid flat, the sheet's y is -z
    const holeMinZ = st.minZ;
    const holeMaxZ = st.maxZ + 0.1;
    const shape = new THREE.Shape();
    shape.moveTo(-hw, -hl);
    shape.lineTo(hw, -hl);
    shape.lineTo(hw, hl);
    shape.lineTo(-hw, hl);
    shape.closePath();
    const hole = new THREE.Path();
    hole.moveTo(st.x0, -holeMaxZ);
    hole.lineTo(st.x0, -holeMinZ);
    hole.lineTo(st.x1, -holeMinZ);
    hole.lineTo(st.x1, -holeMaxZ);
    hole.closePath();
    shape.holes.push(hole);
    const sheet = new THREE.ShapeGeometry(shape);
    // The finish laid over it as it is downstairs: 0 to 1 across its width and its length
    const uv = sheet.getAttribute('uv') as THREE.BufferAttribute;
    const pos = sheet.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (pos.getX(i) + hw) / W, (pos.getY(i) + hl) / L);
    uv.needsUpdate = true;
    const floor = new THREE.Mesh(sheet, this.floorMat);
    floor.name = 'interior_floor_upper';
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    add(floor);
    this.upperFloor = floor;
    // The floor's thickness, seen at its front edge and round the stairwell
    const edges = new Builder()
      .box(0xf1ede6, W, 0.3, 0.3, 0, -0.3, hl - 0.15)
      .box(0xf1ede6, st.x1 - st.x0, 0.3, 0.06, (st.x0 + st.x1) / 2, -0.3, holeMaxZ + 0.03)
      .box(0xf1ede6, 0.06, 0.3, holeMaxZ - holeMinZ, st.x0 - 0.03, -0.3, (holeMinZ + holeMaxZ) / 2)
      .box(0xf1ede6, 0.06, 0.3, holeMaxZ - holeMinZ, st.x1 + 0.03, -0.3, (holeMinZ + holeMaxZ) / 2);
    add(edges.build('upper floor edges', { roughness: 0.6 }));

    // The outer walls, each cut away with the one under it
    const shell = this.group.getObjectByName('interior_room_shell');
    const outer = (name: string, under: string, w: number, d: number, x: number, z: number) => {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(w, wallH, d), this.wallPaint);
      wall.name = name;
      wall.position.set(x, wallH / 2, z);
      add(wall);
      this.upperWalls.push({ mesh: wall, under: (shell?.getObjectByName(under) as THREE.Mesh | undefined) ?? null, height: wallH });
    };
    outer('upper_wall_back', 'shell_wall_back', W, T, 0, -hl);
    outer('upper_wall_left', 'shell_wall_left', T, L, -hw, 0);
    outer('upper_wall_right', 'shell_wall_right', T, L, hw, 0);

    for (const room of up.rooms) {
      const tiles = this.roomTiles(room);
      if (tiles) add(tiles);
    }
    this.partitions(up.walls, add, solid);
    add(this.finishWalls(up.walls, W, L, T, wallH));

    if (!hasShell(plan)) {
      const std = ResidentialInterior.standardNow?.() ?? this.standard;
      const { group, footprints } = buildHomeDressingUpper(plan, std);
      group.traverse((child) => child.layers.set(RENDER_LAYERS.INTERIOR));
      add(group);
      for (const fp of footprints) {
        if (fp.height < 0.45) continue;
        const cx = (fp.minX + fp.maxX) / 2;
        const cz = (fp.minZ + fp.maxZ) / 2;
        solid(cx, cz, Math.max(0.12, (fp.maxX - fp.minX) / 2 - 0.02), Math.max(0.12, (fp.maxZ - fp.minZ) / 2 - 0.02));
      }
    }

    // The front: a low wall the length of the house, over the step a balcony
    const parapet = new THREE.Mesh(new THREE.BoxGeometry(W, 1.0, T), this.wallPaint);
    parapet.name = 'home_front_wall';
    parapet.position.set(0, 0.5, plan.frontZ);
    add(parapet);
    solid(0, plan.frontZ, hw, T / 2);
    solid(0, (plan.frontZ + hl) / 2, hw, (hl - plan.frontZ) / 2);
    // Outside the walls is not floor, upstairs either
    const navW = HOME.room.width / 2;
    const navL = HOME.room.length / 2;
    if (navW > hw) {
      solid(-(navW + hw) / 2, 0, (navW - hw) / 2, navL);
      solid((navW + hw) / 2, 0, (navW - hw) / 2, navL);
    }
    if (navL > hl) {
      solid(0, -(navL + hl) / 2, hw, (navL - hl) / 2);
      solid(0, (navL + hl) / 2, hw, (navL - hl) / 2);
    }
    // Nobody walks into the stairwell: it is open but at the top of the flight
    solid((st.x0 + st.x1) / 2, (-hl + holeMaxZ) / 2, (st.x1 - st.x0) / 2, (holeMaxZ + hl) / 2);

    // The rail round the stairwell: brushed balusters, a timber rail, a pane of glass along its long side
    const rail = new Builder();
    const run = (ax: number, az: number, bx: number, bz: number) => {
      const n = Math.max(2, Math.round(Math.hypot(bx - ax, bz - az) / 0.28));
      for (let i = 0; i <= n; i++) rail.box(0xc5ccd6, 0.03, 0.95, 0.03, ax + ((bx - ax) * i) / n, 0, az + ((bz - az) * i) / n);
      rail.box(0x7c4a21, Math.abs(bx - ax) + 0.07, 0.06, Math.abs(bz - az) + 0.07, (ax + bx) / 2, 0.95, (az + bz) / 2);
    };
    run(st.x0, holeMaxZ, st.x1, holeMaxZ);
    run(st.x0, holeMinZ, st.x0, holeMaxZ);
    const railMesh = rail.build('stairwell rail', { roughness: 0.45 });
    add(railMesh);
    this.stairRail = railMesh;
    const glass = new THREE.Mesh(new THREE.BoxGeometry(st.x1 - st.x0, 0.82, 0.02), new THREE.MeshStandardMaterial({ color: 0xcfe8f3, transparent: true, opacity: 0.22, roughness: 0.05, depthWrite: false }));
    glass.name = 'stairwell glass';
    glass.position.set((st.x0 + st.x1) / 2, 0.5, holeMaxZ);
    add(glass);

    // The bathrooms' fittings
    for (const fixture of up.fixtures) {
      const built = this.buildFixture(fixture);
      built.position.set(fixture.x, 0, fixture.z);
      built.rotation.y = Math.atan2(fixture.face.x, fixture.face.z);
      add(built);
      if (fixture.kind !== 'sink' && fixture.kind !== 'basin') solid(fixture.x, fixture.z, fixture.width / 2, fixture.depth / 2);
    }
    this.cardsForFittings(up.fixtures, 1, this.upperParts);

    for (const w of up.windows) {
      const win = this.burglarProofWindow();
      if (w.wall === 'back') win.position.set(w.at, 2.4, -hl + 0.2);
      else {
        win.position.set(w.wall === 'left' ? -hw + 0.2 : hw - 0.2, 2.4, w.at);
        win.rotation.y = Math.PI / 2;
      }
      add(win);
    }
    add(this.popCeilingFor(W, L, wallH, up.lights));
    this.hangDoors(up.doors, group, 1);
    return group;
  }

  /** The stairs can be used from either end: at the foot to go up, at the top to come down */
  private stairCards(st: Stairs, flight: THREE.Object3D): void {
    const o = this.group.position;
    this.interactiveList.push(
      { mesh: flight, id: 'home_stairs_up', name: 'Stairs', category: 'Your home', description: 'Up to the bedrooms.', interactionPoint: new THREE.Vector3(o.x + st.foot.x, 0, o.z + st.foot.z), storey: 0 },
      { mesh: this.stairRail ?? flight, id: 'home_stairs_down', name: 'Stairs', category: 'Your home', description: 'Down to the parlour and the front door.', interactionPoint: new THREE.Vector3(o.x + st.top.x, 0, o.z + st.top.z), storey: 1 },
    );
    PlaceActions.register('home_stairs_up', { label: () => '⬆️ Go upstairs', run: () => { this.goStorey(1); } });
    PlaceActions.register('home_stairs_down', { label: () => '⬇️ Go downstairs', run: () => { this.goStorey(0); } });
    this.planCards.push('home_stairs_up', 'home_stairs_down');
  }

  /** The floor the player walks on: upstairs, the sheet with the stairwell in it */
  public activeFloor(): THREE.Mesh | null {
    if (this.storey === 1 && this.upperFloor) return this.upperFloor;
    return (this.group.getObjectByName('interior_floor_mesh') as THREE.Mesh | undefined) ?? null;
  }

  /**
   * The player is on this floor now. Upstairs the house is lowered by a storey so the floor they
   * stand on is where the ground floor was (the view, the walking and the furniture all work the
   * same on either); the ground floor sits under it. Downstairs the floor above is taken away so
   * the house can be seen into. Only what stands on this floor is solid, and only its cards reach.
   */
  private setStorey(storey: number, keepHeight = false): void {
    const plan = this.plan;
    const up = storey === 1 && !!plan?.upper;
    this.storey = up ? 1 : 0;
    this.climbing = false;
    if (!keepHeight) this.group.position.y = up ? -STOREY_H : 0;
    if (this.upperGroup) this.upperGroup.visible = up;
    // The villa's rooms upstairs too: drawn only while the player is up there, as the plan's upper floor is
    if (this.mansionWing) for (const room of this.mansionWing.children) if (room.userData.storey === 1) room.visible = up;
    for (const s of up ? this.planSolids : this.upperSolids) this.life.unblock(s);
    for (const s of up ? this.upperSolids : this.planSolids) if (!this.life.solids.includes(s)) this.life.solids.push(s);
    this.room.storey = this.storey;
    this.life.reblock();
    const decor = HouseDecorationSystem.getInstance();
    if (decor.placing) decor.cancel();
    decor.solidifyAll();
    decor.showStorey(this.storey);
    // The ceiling lights to this floor's rooms
    if (plan) {
      const wallH = plan.storeys === 2 ? STOREY_H : 4.2;
      const lights = up && plan.upper ? plan.upper.lights : plan.lights;
      this.storeyLights.forEach((light, i) => {
        const at = lights[i] ?? lights[0] ?? { x: 0, z: 0 };
        light.position.set(at.x, (up ? STOREY_H : 0) + wallH - 0.2, at.z);
      });
    }
    this.furnitureChanged();
    ResidentialInterior.onStorey?.(this.storey, plan?.storeys ?? 1);
  }

  /**
   * Up or down the stairs, walked: to the foot of the flight (or its top), up (or down) it step by
   * step, and off onto the landing (or into the hall). `then` runs once they are there.
   */
  public goStorey(target: number, then?: () => void): boolean {
    const plan = this.plan;
    const st = plan?.stairs;
    const director = InteractionDirector.get();
    const player = director.player;
    if (!plan || !st || !player || this.climbing || target === this.storey || (target !== 0 && target !== 1)) return false;
    if (director.interrupt(player) === 'locked') return false;
    const decor = HouseDecorationSystem.getInstance();
    if (decor.placing) decor.cancel();
    const o = this.group.position;
    const at = (p: { x: number; z: number }) => new THREE.Vector3(o.x + p.x, 0, o.z + p.z);
    const later = () => {
      if (then) window.setTimeout(then, 60);
      return true;
    };
    const walk = new Sequence(target === 1 ? 'go upstairs' : 'go downstairs', [player]);
    if (target === 1) {
      walk.add(
        steps.walk(player, at(st.foot), { nav: this.life.nav, ifStuck: 'snap' }),
        steps.face(player, Math.PI / 2),
        steps.call('onto the stairs', () => {
          this.climbing = true;
          return true;
        }),
        steps.walk(player, at(st.top), { speed: 1.5, ifStuck: 'snap' }),
        steps.call('upstairs', () => {
          this.setStorey(1);
          return true;
        }),
        steps.walk(player, at(st.landing), { nav: this.life.nav, ifStuck: 'snap' }),
        steps.call('there', later),
      );
    } else {
      walk.add(
        steps.walk(player, at(st.top), { nav: this.life.nav, ifStuck: 'snap' }),
        steps.face(player, -Math.PI / 2),
        steps.call('onto the stairs', () => {
          // The floor above goes as they step down; the house rises with them
          this.setStorey(0, true);
          this.climbing = true;
          return true;
        }),
        steps.walk(player, at(st.foot), { speed: 1.4, ifStuck: 'snap' }),
        steps.call('downstairs', () => {
          this.climbing = false;
          this.group.position.y = 0;
          return true;
        }),
        steps.walk(player, at({ x: st.foot.x + 0.4, z: st.maxZ + 1.3 }), { nav: this.life.nav, ifStuck: 'snap' }),
        steps.call('there', later),
      );
    }
    walk.locked();
    if (!director.run(walk)) return false;
    // However the walk ends, the house is left standing on the floor the player is on
    void walk.finished.then(() => {
      if (!this.climbing) return;
      this.climbing = false;
      this.group.position.y = this.storey === 1 ? -STOREY_H : 0;
    });
    return true;
  }

  /** Something on a floor of the house is wanted (the bed, the sofa): up or down the stairs first if it is on the other */
  public onFloorOf(card: string, then: () => void): void {
    const floor = this.coreStorey[card] ?? 0;
    if (this.inside && this.plan?.storeys === 2 && floor !== this.storey) {
      if (!this.goStorey(floor, then)) then();
      return;
    }
    then();
  }

  /** On the flight the house sinks as the player climbs; upstairs the outer walls are cut with the ones under them */
  private followStairs(): void {
    const st = this.plan?.stairs;
    if (st && this.climbing) {
      const me = InteractionDirector.get().player?.worldPosition();
      if (me) {
        const going = (st.x1 - st.x0) / (st.risers - 1);
        const t = THREE.MathUtils.clamp((me.x - this.group.position.x - st.x0 + going / 2) / (st.x1 - st.x0 + going / 2), 0, 1);
        this.group.position.y = -t * STOREY_H;
      }
    }
    if (this.upperGroup?.visible) {
      const shell = this.group.getObjectByName('interior_room_shell');
      const full = (shell?.userData.size as { height: number } | undefined)?.height ?? STOREY_H;
      for (const w of this.upperWalls) {
        if (!w.under) continue;
        const cut = THREE.MathUtils.clamp((full - full * w.under.scale.y) / (full - 1.2), 0, 1);
        const h = THREE.MathUtils.lerp(w.height, 1.2, cut);
        w.mesh.scale.y = h / w.height;
        w.mesh.position.y = h / 2;
      }
    }
  }

  /** Tells the player what happened to their furniture on moving in (set by the game) */
  public static onSettled: ((message: string) => void) | null = null;

  /** The room of the home a point is in, by its name: "Kitchen", "Master bedroom" */
  public roomNameAt(x: number, z: number): string | null {
    if (!this.plan) return null;
    const o = this.group.position;
    return roomAt(this.plan, x - o.x, z - o.z, this.storey)?.name ?? null;
  }

  private createOutdoorCarport(x: number, y: number, z: number): void {
    const carportGroup = new THREE.Group();
    carportGroup.position.set(x, y, z);

    // A carport for five cars side by side: an interlocked driveway, a bay marked out for each car,
    // steel posts and a slatted roof over it all, a light over each bay, and a gate at the end
    const length = CARPORT_BAYS * CARPORT_BAY + 0.6;
    const b = new Builder();
    b.box(0xb8b8b0, 7.4, 0.2, length, 0, -0.2, 0);
    for (let i = 0; i <= CARPORT_BAYS; i++) b.box(0xf8fafc, 5.6, 0.02, 0.1, 0.4, 0.01, (i - CARPORT_BAYS / 2) * CARPORT_BAY);
    for (const px of [-3.4, 3.4]) for (let i = 0; i <= CARPORT_BAYS; i++) b.box(0x334155, 0.2, 3.4, 0.2, px, 0, (i - CARPORT_BAYS / 2) * CARPORT_BAY);
    for (let rz = -length / 2 + 0.3; rz <= length / 2; rz += 0.9) b.box(0xeab308, 7.2, 0.12, 0.35, 0, 3.4, rz);
    b.box(0x334155, 0.25, 0.25, length, -3.4, 3.3, 0).box(0x334155, 0.25, 0.25, length, 3.4, 3.3, 0);
    for (let i = 0; i < CARPORT_BAYS; i++) b.box(0xfff7d6, 0.6, 0.06, 0.6, 0, 3.32, (i - (CARPORT_BAYS - 1) / 2) * CARPORT_BAY, { glow: true });
    // The sliding gate at the far end
    b.box(0x111827, 0.12, 2.2, length * 0.6, 3.9, 0, 0);
    for (let i = 0; i < 14; i++) b.box(0x374151, 0.14, 2.2, 0.06, 3.9, 0, -length * 0.3 + i * (length * 0.6) / 13);
    carportGroup.add(b.build('carport frame', { roughness: 0.7 }));

    // Parked Cars under carport
    // The player's own vehicles are parked here when they come home (see parkCars)
    carportGroup.add(this.carportCars);

    carportGroup.name = 'carport';
    this.group.add(carportGroup);
    this.carport = carportGroup;
  }

  public update(delta: number, _time: number): void {
    this.animTime += delta;
    this.lights?.update(delta, InteractionDirector.get().player?.worldPosition() ?? null);
    const eye = (window as unknown as { game?: { cameraManager?: { camera?: THREE.Camera } } }).game?.cameraManager?.camera;
    if (eye && this.lids.length) {
      const under = eye.position.y - (this.group.position.y + this.storey * STOREY_H) < 2.6;
      if (under !== this.lidsShown) {
        this.lidsShown = under;
        for (const lid of this.lids) lid.visible = under;
      }
    }
    this.followStairs();
    if (eye && this.shell && this.plan) {
      const o = this.group.position;
      this.shell.look(this.group, this.storey, Math.abs(eye.position.x - o.x) < this.plan.width / 2 && Math.abs(eye.position.z - o.z) < this.plan.length / 2 && eye.position.y < 3.1);
    }

    // Sync mansion + show-home lamps to Lagos hour (game owns night; captures only setHour)
    {
      const sky = (typeof window !== 'undefined'
        ? (window as unknown as { game?: { world?: { skyEnvironment?: { currentHour?: number } } } }).game?.world?.skyEnvironment
        : null);
      const hour = sky?.currentHour;
      if (typeof hour === 'number') {
        const night = hour < 6 || hour >= 19;
        if (this.mansionNightApplied !== night) {
          this.mansionNightApplied = night;
          this.setMansionNight(night);
        }
      }
    }

    for (const blade of this.fanBlades) {
      blade.rotation.z += delta * 24;
    }

    this.life.update(delta);
    this.swingDoors(delta);
    HomeStaff.get().tick(delta, true);
    HomeRepairs.get().tick(delta, true);
    // The pets about the house; the plants checked now and then as they grow
    const me = InteractionDirector.get().player?.worldPosition();
    const o = this.group.position;
    Pets.get().update(delta, me ? new THREE.Vector3(me.x - o.x, 0, me.z - o.z) : null, (x, z) => this.life.nav.isFree(o.x + x, o.z + z), this.animTime);
    this.gardenTimer -= delta;
    if (this.gardenTimer <= 0) {
      this.gardenTimer = 5;
      this.refreshGarden();
    }

    for (const head of this.fanHeads) {
      head.rotation.y = Math.sin(this.animTime * 1.5) * 0.7;
    }

    for (const set of this.televisions()) set.update(delta);
  }
}
