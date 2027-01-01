import * as THREE from 'three';
import { outOfPerson, type PersonBody } from '../world/Bodies';
import { Activity } from '../life/Activity';
import { 
  type InteriorDefinition, 
  type InteriorType, 
  type GameLocationMode, 
  RENDER_LAYERS 
} from './InteriorTypes';
import { HospitalInterior } from './templates/HospitalInterior';
import { BankInterior } from './templates/BankInterior';
import { RestaurantInterior } from './templates/RestaurantInterior';
import { PoliceInterior } from './templates/PoliceInterior';
import { ResidentialInterior } from './templates/ResidentialInterior';
import { UNILAGInterior } from './templates/UNILAGInterior';
import { AirportInterior } from './templates/AirportInterior';
import { ShopInterior } from './templates/ShopInterior';
import { ClubInterior } from './templates/ClubInterior';
import { isOpen, closedNotice, type OpeningHours } from '../destinations/Hours';
import { showGameToast } from '../ui/GameToast';
import type { InteractiveObject, World } from '../world/World';
import type { Player } from '../player/Player';
import type { GameCamera } from '../game/Camera';
import type { HUD } from '../ui/HUD';
import { UIStateManager } from '../ui/UIStateManager';
import { DestinationRegistry } from '../destinations/DestinationRegistry';
import { InteractionDirector } from '../interactions/InteractionDirector';
import { Sequence, steps } from '../interactions/Sequence';
import type { HingedDoor } from '../interactions/Door';
import type { NavGrid } from '../interactions/NavGrid';
import type { StreetDoor } from '../world/Buildings';
import { RoomCutaway } from './RoomCutaway';
import { lightFloor } from './real/RoomShell';
import { roomKit } from './real/RoomKit';
import { PlaceInterior } from './places/PlaceInterior';
import { PLACE_SPECS } from './places/PlaceSpecs';
import { ROADSIDE, sideFront } from '../world/expressway/layout';
import { placeDoor } from '../world/expressway/PlaceFrame';
import { STOREY_H } from '../housing/HomePlan';

/** What an interior can optionally provide beyond its room and stations. */
interface InteriorTemplate {
  group: THREE.Group;
  def: InteriorDefinition;
  interactiveList: InteractiveObject[];
  update: (delta: number, time: number) => void;
  /** Floor map for routing characters around the furniture */
  nav?: NavGrid;
  /** Called as the player comes in, before the room is shown (to make it ready) */
  onPlayerArriving?: () => void;
  /** Resolves when what the room is furnished with has arrived, so its shaders are made before play, not in it */
  ready?: () => Promise<void>;
  /** True when the room holds other things than when its shaders were last made (a home is many homes) */
  rewarm?: () => boolean;
  /** Called once the player is inside, and when they have left */
  onPlayerEntered?: () => void;
  onPlayerLeft?: () => void;
  /** Where its door leads, when not out to the road (a hotel room to its corridor) */
  leadsTo?: (() => { id: string; spawnAt: THREE.Vector3; spawnYaw: number } | null) | null;
  /** In a two-storey home: the floor the player is on, and the floor they walk on there */
  storey?: number;
  activeFloor?: () => THREE.Mesh | null;
  /** The room's people as bodies on the floor (world coordinates), when it keeps its own crowd */
  peopleNear?: (x: number, z: number, range: number, out: PersonBody[]) => void;
  /** Its standing figures (staff at their counters, people about the room) */
  npcs?: Array<{ group: THREE.Object3D }>;
}

export interface EnterOptions {
  /** Where on the street the player returns to on leaving (default: where they stood on entering) */
  returnTo?: THREE.Vector3;
  returnYaw?: number;
  /** Where inside the player first appears (default: the interior's spawn point) */
  spawnAt?: THREE.Vector3;
  spawnYaw?: number;
  /** Runs once the player is standing inside, before the view fades back in */
  onPlaced?: () => void;
}

export interface ExitOptions {
  /** Where on the street the player first appears (default: the saved return position) */
  emergeAt?: THREE.Vector3;
  emergeYaw?: number;
  /** Runs once the player is standing on the street, before the view fades back in */
  onPlaced?: () => void;
}

export class InteriorManager {
  private static instance: InteriorManager | null = null;
  /** Compiles a room's shaders before it is shown, behind the door's fade (set by the game) */
  public static warm: ((group: THREE.Object3D) => Promise<void>) | null = null;
  /** Rooms whose shaders have been compiled */
  private warmed = new Set<string>();
  /** Rooms built on demand whose parts have been put on the rooms' render layer */
  private layered = new Set<string>();
  /** Why the player may not leave the room they are in (a locked cell), or null (set by the game) */
  public static holdIn: (() => string | null) | null = null;
  /** In a room, the fade gone: whatever was waiting for the player to arrive there goes ahead (set by the game) */
  public static entered: ((interiorId: string) => void) | null = null;
  public group: THREE.Group;

  // Interior Template Instances
  public hospital: HospitalInterior;
  public bank: BankInterior;
  public restaurant: RestaurantInterior;
  public police: PoliceInterior;
  public residence: ResidentialInterior;
  public unilag: UNILAGInterior;
  public airport: AirportInterior;
  public shop: ShopInterior;
  public club: ClubInterior;
  /** The time on the game's clock, 0 to 24, for places that keep hours */
  public clock: () => number = () => 12;
  /** Where the front of the home being lived in is, when it is a house of the player's own on their own land (set by the game); null for the flat behind the compound gate */
  public homeFront: (() => { inside: THREE.Vector3; outside: THREE.Vector3 } | null) | null = null;
  /** Every interior, in one list: adding a place means adding it here */
  private templates: InteriorTemplate[];
  /** The insides of the places along the expressway */
  public places: PlaceInterior[] = [];

  // Active state
  public locationMode: GameLocationMode = 'street';
  public currentInterior: InteriorDefinition | null = null;
  private streetReturnPosition: THREE.Vector3 = new THREE.Vector3(0, 0, 5);
  private streetReturnRotation: number = 0;
  private isTransitioning: boolean = false;
  private animTime: number = 0;
  /** Street doors that lead into an interior, by interior type */
  private streetDoors = new Map<InteriorType, StreetDoor>();
  /** True from the moment the player commits to a doorway until they are through it */
  private usingDoor: boolean = false;
  /** Soft fill light from each room's ambientLightColor / ambientLightIntensity (was unused metadata) */
  private roomAmbient: THREE.AmbientLight | null = null;
  /** How bright the lamps of the room gone into are (1: an office); null where a room is lit in its own way */
  public roomLight: number | null = null;
  private readonly floorsLit = new WeakSet<THREE.Object3D>();
  /** Keeps the player in view indoors: lowers outer walls and fades whatever else is in the way */
  public readonly cutaway = new RoomCutaway();
  /** The last clear floor the player stood on indoors, to put them back when they walk into furniture */
  private lastClearSpot: THREE.Vector3 | null = null;

  public static getInstance(): InteriorManager {
    if (!InteriorManager.instance) {
      InteriorManager.instance = new InteriorManager();
    }
    return InteriorManager.instance;
  }

  constructor() {
    InteriorManager.instance = this;
    this.group = new THREE.Group();
    this.group.name = 'interior_world_layer';

    // Instantiate all simulated destinations
    this.hospital = new HospitalInterior();
    this.bank = new BankInterior();
    this.restaurant = new RestaurantInterior();
    this.police = new PoliceInterior();
    this.residence = new ResidentialInterior();
    this.unilag = new UNILAGInterior();
    this.airport = new AirportInterior();
    this.shop = new ShopInterior();
    this.club = new ClubInterior();
    // The places along the expressway, gone into: each its own room, out at its own door on the road
    this.places = PLACE_SPECS.map((spec, i) => {
      const place = ROADSIDE.find((p) => p.id === spec.key);
      // Along the expressway, or on a side street off it
      const side = sideFront(spec.key);
      const out = spec.comeOut
        ? new THREE.Vector3(spec.comeOut[0], spec.comeOut[1], spec.comeOut[2])
        : place ? new THREE.Vector3(placeDoor(place).x, 0, placeDoor(place).z) : side ? new THREE.Vector3(side.x, 0, side.standZ) : new THREE.Vector3();
      return new PlaceInterior(spec, new THREE.Vector3(-3000, 0, 1000 + i * 70), out);
    });
    this.templates = [
      this.hospital, this.bank, this.restaurant, this.police,
      this.residence, this.unilag, this.airport, this.shop, this.club,
      ...this.places,
    ];

    // All interiors are hidden by default until specifically entered
    for (const template of this.templates) {
      template.group.visible = false;
      this.group.add(template.group);
    }

    // Each room stands on its own plot of ground, which is all the camera sees around it.
    // Open-air places bring their own horizon skirts — a green lawn disc reads as a void platform.
    for (const template of this.templates) {
      if (!template.def.openAir) template.group.add(this.createGroundPlot());
    }

    // Tag entire interior group with INTERIOR layer
    this.group.traverse((child) => {
      child.layers.set(RENDER_LAYERS.INTERIOR);
    });
    // Hidden while on street; enabled dynamically when entering an interior
    this.group.visible = false;
  }

  /**
   * A place built later than the rest (the roadside places, the airport) built now if it never was,
   * and drawn with the rooms either way (built early, it may not be yet)
   */
  private ready(template: InteriorTemplate | null | undefined): void {
    const lazy = template as { ensureBuilt?: () => boolean; group: THREE.Group; def: InteriorDefinition } | undefined;
    if (!lazy?.ensureBuilt) return;
    const fresh = lazy.ensureBuilt();
    if (fresh || !this.layered.has(lazy.def.id)) {
      lazy.group.traverse((child) => child.layers.set(RENDER_LAYERS.INTERIOR));
      this.layered.add(lazy.def.id);
    }
  }

  /**
   * Builds one room that is built on demand (the airport's terminal first, then the hospital, bank and the
   * rest) in the game's idle time, once it can be played. False when there is nothing left to build.
   */
  public prepareIdleStep(): boolean {
    const next = [this.airport, ...this.templates].find((t) => {
      const lazy = t as { ensureBuilt?: () => boolean };
      return !!lazy.ensureBuilt && !this.layered.has(t.def.id);
    });
    if (!next) return false;
    this.ready(next);
    return true;
  }

  /** Built interior templates that have not yet had their shaders warmed, for the background idle queue. */
  public getIdleWarmTargets(): Array<{ id: string; group: THREE.Group }> {
    const out: Array<{ id: string; group: THREE.Group }> = [];
    for (const t of this.templates) {
      if (this.warmed.has(t.def.id)) continue;
      // Skip unbuilt lazy roadside places until they are built
      const lazy = t as { ensureBuilt?: () => boolean };
      if (lazy.ensureBuilt && t.group.children.length <= 1) continue;
      out.push({ id: t.def.id, group: t.group });
    }
    return out;
  }

  public markWarmed(id: string): void {
    this.warmed.add(id);
  }

  /**
   * Get all interactive objects across all active interiors.
   */
  public getAllInteractiveObjects(): InteractiveObject[] {
    return this.templates.flatMap((template) => template.interactiveList);
  }

  /**
   * Get interactive objects for only the currently active interior.
   */
  public getActiveInteractiveObjects(): InteractiveObject[] {
    const template = this.getActiveTemplate();
    if (!template) return [];
    // In a two-storey home only what is on the player's floor can be reached
    if (template.storey === undefined) return template.interactiveList;
    const floor = template.storey;
    return template.interactiveList.filter((o) => (o.storey ?? 0) === floor);
  }

  /**
   * Get the active interior Three.js Group.
   */
  public getActiveInteriorGroup(): THREE.Group | null {
    return this.getActiveTemplate()?.group ?? null;
  }

  /**
   * Retrieve the active floor mesh for input raycasting.
   */
  public getActiveFloorMesh(): THREE.Mesh | null {
    const own = this.getActiveTemplate()?.activeFloor?.();
    if (own) return own;
    const activeGroup = this.getActiveInteriorGroup();
    if (!activeGroup) return null;
    const floor = activeGroup.getObjectByName('interior_floor_mesh');
    return (floor as THREE.Mesh) || null;
  }

  /**
   * Find interior definition matching a street building ID or interior ID.
   */
  public getInteriorByBuildingId(id: string): InteriorDefinition | null {
    const list = this.templates.map((template) => template.def);

    // A door registered under its own id goes to its own room, before any looser match ("command" has "mma" in it)
    const exact = list.find((item) => item.streetBuildingId === id || item.id === id);
    if (exact) return exact;
    const cleanId = id.toLowerCase();
    const match = list.find((item) => 
      item.streetBuildingId === id ||
      item.id === id ||
      item.type === cleanId ||
      (id === 'hospital' && item.type === 'hospital') ||
      (id === 'st_nicholas_hospital' && item.type === 'hospital') ||
      (id === 'lagos-hospital' && item.type === 'hospital') ||
      (id === 'bank' && item.type === 'bank') ||
      (id === 'lagos-bank' && item.type === 'bank') ||
      (id === 'restaurant' && item.type === 'restaurant') ||
      (id === 'buka' && item.type === 'restaurant') ||
      (id === 'mama-put' && item.type === 'restaurant') ||
      (id === 'mama_put_buka' && item.type === 'restaurant') ||
      (id === 'chop-life' && item.type === 'restaurant') ||
      ((id === 'supermarket' || id === 'everyday_supermarket' || id === 'dest_lagos_supermarket') && item.type === 'shop') ||
      (id === 'police' && item.type === 'police') ||
      (id === 'police-station' && item.type === 'police') ||
      (id === 'residence' && item.type === 'residence') ||
      (id === 'home' && item.type === 'residence') ||
      ((id === 'villa-compound' || id === 'palm-view-flats' || id === 'residential-compound') && item.type === 'residence') ||
      ((cleanId.includes('unilag') || cleanId.includes('university') || id === 'unilag-campus' || id === 'dest_lagos_unilag') && item.type === 'university') ||
      ((cleanId.includes('airport') || cleanId.includes('mma') || id === 'mma-airport' || id === 'airport_los' || id === 'dest_lagos_airport') && item.type === 'airport')
    );

    return match || null;
  }

  /**
   * Enter a simulated interior destination with a cinematic transition.
   */
  public async enterInterior(
    typeOrId: InteriorType | string,
    player: Player,
    cameraManager: GameCamera,
    hud: HUD,
    world: World,
    options: EnterOptions = {}
  ): Promise<boolean> {
    // (the rooms' furniture is asked for at once, so that it is here by the time the screen is dark)
    void roomKit();
    if (this.isTransitioning) return false;
    const target = this.getInteriorByBuildingId(typeOrId);
    if (!target) return false;
    // Held in a cell: nowhere else until let out
    const held = this.currentInterior && this.currentInterior.type !== target.type ? InteriorManager.holdIn?.() : null;
    if (held) {
      showGameToast(held, 'warning', 4000);
      return false;
    }
    if (this.turnedAway(target)) return false;

    this.isTransitioning = true;

    // Whatever the player was in the middle of ends here
    if (this.currentInterior) this.getActiveTemplate()?.onPlayerLeft?.();
    InteractionDirector.get().forceFree(player.actor);

    // 1. Save street return position and rotation right outside the door. Going from one room
    // straight into another (the Home button pressed inside a hotel) leaves it as it was: where
    // they stand now is inside, and coming out there would be into empty sky.
    if (options.returnTo || !this.currentInterior) {
      this.streetReturnPosition.copy(options.returnTo ?? player.position);
      this.streetReturnRotation = options.returnYaw ?? player.mesh.rotation.y;
    }

    // 2. Start cinematic fade to black
    await this.setFadeOverlay(1);

    // 3. Update game location state. A place built later than the rest is built the first time it is gone into (behind the fade)
    this.ready(this.templates.find((t) => t.def.id === target.id));
    this.locationMode = 'interior';
    this.currentInterior = target;
    Activity.emit({ kind: 'visited', place: target.id, name: target.name });
    this.getActiveTemplate()?.onPlayerArriving?.();
    UIStateManager.getInstance().setMode('interior');
    console.log(`[Interior] entered: ${target.id}`);

    // 4. HIDE the entire outdoor street world
    world.setStreetModeVisibility(false);

    // 5. Isolate interior rendering: show ONLY target interior group
    this.group.visible = true;
    for (const template of this.templates) {
      template.group.visible = template.def === target;
    }

    // 6. Teleport player character mesh into interior coordinates
    const spawnPos = options.spawnAt ?? target.interiorOrigin.clone().add(target.playerSpawnOffset);
    player.mesh.position.copy(spawnPos);
    player.position.copy(spawnPos);
    player.mesh.rotation.y = options.spawnYaw ?? Math.PI; // In through the door (at +z), facing the room
    player.stopMoving();
    this.lastClearSpot = null;
    // If the spawn sits inside furniture, step to the nearest clear floor
    {
      const nav = this.getActiveTemplate()?.nav;
      if (nav && !nav.isFree(spawnPos.x, spawnPos.z)) {
        const clear = nav.closestFree(spawnPos);
        player.mesh.position.x = clear.x;
        player.mesh.position.z = clear.z;
        player.position.copy(player.mesh.position);
        this.lastClearSpot = clear.clone();
      } else if (nav) {
        this.lastClearSpot = spawnPos.clone().setY(0);
      }
    }
    this.getActiveTemplate()?.onPlayerEntered?.();

    // 7. Activate dedicated interior camera and layer filter, framed on this room
    const shell = this.getActiveShell();
    const shellSize = shell?.userData.size as { width: number; length: number } | undefined;
    const room = target.rooms[0];
    cameraManager.frameRoom(
      target.interiorOrigin,
      shellSize?.width ?? room.size.width,
      shellSize?.length ?? room.size.length,
      shell?.userData.view as { width: number; length: number } | undefined,
      { openAir: !!target.openAir, home: target.type === 'residence' },
    );
    cameraManager.setMode('interior');
    cameraManager.setLayerMode('interior');
    cameraManager.snapToPlayer(player, 'interior');
    const activeGroup = this.getActiveInteriorGroup();
    // (a room's furniture is put in first, so that the cutaway knows of it)
    await this.getActiveTemplate()?.ready?.();
    // Open-air places have no walls — cutaway would only hide scenery
    if (activeGroup && !target.openAir) {
      this.cutaway.attach(activeGroup, target.interiorOrigin, target.type === 'residence');
      this.cutaway.update(0, cameraManager.camera, player.position, true);
    }

    // 7b. If the idle queue has not warmed this room yet, compile its shaders now (after camera layers & cutaway are set)
    const template = this.getActiveTemplate();
    if ((!this.warmed.has(target.id) || template?.rewarm?.()) && InteriorManager.warm) {
      this.warmed.add(target.id);
      const shown = this.getActiveInteriorGroup();
      if (shown) await InteriorManager.warm(shown);
    }

    // 7a. The light on the floor, now that everything stands on it
    const floor = this.getActiveFloorMesh();
    if (floor && shell?.getObjectByName('inside view ceiling') && !this.floorsLit.has(floor)) {
      this.floorsLit.add(floor);
      const [nav, o] = [this.getActiveNav(), target.interiorOrigin];
      lightFloor(floor, shell.userData.size, nav ? (x, z) => !nav.isFree(o.x + x, o.z + z) : undefined);
    }

    // 7c. Apply the room's ambient fill (defs already declare colour + intensity)
    this.applyRoomAmbient(target);

    // 8. Update HUD location badge and banner
    const placeKind = target.openAir ? 'Outdoors' : 'Interior';
    hud.updateLocation(target.name, `${placeKind} • ${target.districtName}`);
    // The place's own name and where it is, not a generic line
    this.showInteriorBanner(target.name, target.districtName || 'Lagos');

    // 9. Fade back in
    options.onPlaced?.();
    await this.setFadeOverlay(0);
    this.isTransitioning = false;
    InteriorManager.entered?.(target.id);

    return true;
  }

  /**
   * Exit the current interior and return to street mode right outside the building door.
   */
  public async exitCurrentInterior(
    player: Player,
    cameraManager: GameCamera,
    hud: HUD,
    world: World,
    options: ExitOptions = {}
  ): Promise<void> {
    if (this.isTransitioning || !this.currentInterior) return;
    const held = InteriorManager.holdIn?.();
    if (held) {
      showGameToast(held, 'warning', 4000);
      return;
    }
    this.isTransitioning = true;

    // Leaving ends whatever the player was doing inside (a meal, a seat, an order)
    this.getActiveTemplate()?.onPlayerLeft?.();
    InteractionDirector.get().forceFree(player.actor);
    this.getActiveDoor()?.set(false);

    const exitedName = this.currentInterior.name;
    const exitedId = this.currentInterior.id;
    console.log(`[Interior] exited: ${exitedId}`);

    // 1. Start cinematic fade to black
    await this.setFadeOverlay(1);

    // 2. Hide all interior groups, with every wall and fitting back as it was
    this.cutaway.detach();
    this.clearRoomAmbient();
    for (const template of this.templates) {
      template.group.visible = false;
    }
    this.group.visible = false;

    // 3. RESTORE outdoor street world visibility
    world.setStreetModeVisibility(true);

    // 4. Return player character to exact outside entry coordinate and rotation
    player.mesh.position.copy(options.emergeAt ?? this.streetReturnPosition);
    player.position.copy(player.mesh.position);
    player.mesh.rotation.y = options.emergeYaw ?? this.streetReturnRotation;
    player.stopMoving();

    // 5. Restore street camera and layers
    cameraManager.setMode('street');
    cameraManager.setLayerMode('street');
    cameraManager.snapToPlayer(player, 'street');

    // 6. Update state
    this.currentInterior = null;
    this.locationMode = 'street';
    UIStateManager.getInstance().setMode('street');

    // 7. Restore district name in HUD
    const district = world.getDistrictAtPosition(player.position);
    hud.updateLocation(district.name, district.sub);
    this.showInteriorBanner(district.name, `Out of ${exitedName}`);

    // 8. Fade back in
    options.onPlaced?.();
    await this.setFadeOverlay(0);
    this.isTransitioning = false;
  }

  // =========================================================================
  // DOORS: the same walk-in / walk-out for every place that has one
  // =========================================================================

  /** What a building is called, by the id a player inside it is said to be in */
  public nameOfPlace(id: string): string | null {
    const t = this.templates.find((x) => x.def.id === id || x.def.streetBuildingId === id || x.def.type === id);
    return t?.def.name ?? null;
  }

  /** Soft fill from the room definition so interiors are not only ceiling spots. */
  private applyRoomAmbient(def: InteriorDefinition): void {
    if (!this.roomAmbient) {
      this.roomAmbient = new THREE.AmbientLight(0xffffff, 0);
      this.roomAmbient.layers.enable(RENDER_LAYERS.INTERIOR);
      this.group.add(this.roomAmbient);
    }
    this.roomAmbient.color.setHex(def.ambientLightColor ?? 0xfff7ed);
    // A room with a finished shell is lit from all round (real/RoomLight.ts); this is what is left for the others
    const shell = this.getActiveShell();
    const lit = !def.openAir && !!shell?.getObjectByName('inside view ceiling');
    this.roomLight = lit ? (shell?.getObjectByName('ceiling lamps')?.userData.dim as number | undefined) ?? 1 : null;
    this.roomAmbient.intensity = lit ? 0.12 : def.ambientLightIntensity ?? 0.9;
    this.roomAmbient.visible = true;
  }

  private clearRoomAmbient(): void {
    if (this.roomAmbient) this.roomAmbient.visible = false;
    this.roomLight = null;
  }

  private getActiveTemplate(): InteriorTemplate | null {
    if (!this.currentInterior) return null;
    // By the room itself: many places share a type (every place along the expressway is an 'office')
    return this.templates.find((template) => template.def === this.currentInterior) ?? this.templateFor(this.currentInterior.type);
  }

  private templateFor(type: InteriorType): InteriorTemplate | null {
    return this.templates.find((template) => template.def.type === type) ?? null;
  }

  /** Floor map of the current room, if it has one, for walking around the furniture. */
  public getActiveNav(): NavGrid | null {
    return this.getActiveTemplate()?.nav ?? null;
  }

  private doorOf(template: InteriorTemplate | null): { door: HingedDoor; position: THREE.Vector3; outward: THREE.Vector3 } | null {
    const doorGroup = template?.group.getObjectByName('interior_exit_door');
    const door = doorGroup?.userData.door as HingedDoor | undefined;
    if (!template || !doorGroup || !door) return null;
    const yaw = doorGroup.rotation.y;
    return {
      door,
      position: template.def.interiorOrigin.clone().add(doorGroup.position).setY(0),
      // The door faces the room, so "out" is behind it
      outward: new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)),
    };
  }

  private getActiveDoor(): HingedDoor | null {
    return this.doorOf(this.getActiveTemplate())?.door ?? null;
  }

  /** Links a door on the street to the interior behind it. */
  /** A place that keeps hours cannot be gone into outside them, whichever way the player comes. Says so, and returns true. */
  private turnedAway(target: InteriorDefinition): boolean {
    const hours = this.hoursOf(target);
    if (!hours || isOpen(hours, this.clock())) return false;
    showGameToast(closedNotice(target.name, hours, this.clock()), 'info', 3600);
    return true;
  }

  /** When a room can be gone into: what the record of places says for the place it is the inside of. */
  private hoursOf(target: InteriorDefinition): OpeningHours | undefined {
    return DestinationRegistry.getInstance().getAll().find((place) => place.interiorId === target.type)?.hours ?? target.hours;
  }

  /**
   * The hours a street door keeps, for planning ahead (the crowd's days): null when no room is
   * behind it, undefined when it never shuts. The same record `turnedAway` reads.
   */
  public hoursOfDoor(id: string): OpeningHours | undefined | null {
    const target = this.getInteriorByBuildingId(id);
    return target ? this.hoursOf(target) : null;
  }

  /** Is this place open now? (Places that keep no hours always are.) */
  public isOpenNow(typeOrId: InteriorType | string): boolean {
    const target = this.getInteriorByBuildingId(typeOrId);
    const hours = target ? this.hoursOf(target) : undefined;
    return !hours || isOpen(hours, this.clock());
  }

  public registerStreetDoor(streetDoor: StreetDoor): void {
    const target = this.getInteriorByBuildingId(streetDoor.buildingId);
    if (!target) return;
    this.streetDoors.set(target.type, streetDoor);
    // The door is the one place this building is entered from: the interior's street entrance
    // and the map's arrival point both follow it
    target.streetEntrance.copy(streetDoor.outside);
    const destination = DestinationRegistry.getInstance().getById(streetDoor.buildingId);
    if (destination) {
      destination.streetPosition.copy(streetDoor.outside);
      destination.entrance.position.copy(streetDoor.outside);
    }
  }

  /**
   * Enter a place the way a person does: walk up to its door, open it, and walk through.
   * Places whose street building has no modelled door yet fall back to the plain transition.
   */
  public async enterThroughDoor(
    typeOrId: InteriorType | string,
    player: Player,
    cameraManager: GameCamera,
    hud: HUD,
    world: World
  ): Promise<boolean> {
    if (this.isTransitioning || this.usingDoor) return false;
    const target = this.getInteriorByBuildingId(typeOrId);
    if (!target) return false;
    if (this.turnedAway(target)) return false;

    const street = this.streetDoors.get(target.type);
    // From round the back or across its yard they are let straight in, and come out at the door
    if (street && !this.isPlayerInside() && !player.isDriving) {
      const far = player.position.distanceTo(street.outside);
      if (far > 14 && far < 60) return this.enterInterior(typeOrId, player, cameraManager, hud, world, { returnTo: street.outside.clone(), returnYaw: Math.atan2(street.outside.x - street.inside.x, street.outside.z - street.inside.z) });
    }
    if (!street || this.isPlayerInside() || player.isDriving) {
      return this.enterInterior(typeOrId, player, cameraManager, hud, world);
    }

    const director = InteractionDirector.get();
    const actor = player.actor;
    if (director.interrupt(actor) === 'locked') return false;
    this.usingDoor = true;

    try {
      // Arriving from across town (a map trip) starts on the pavement in front of the door
      if (player.position.distanceTo(street.outside) > 30) {
        player.mesh.position.set(street.outside.x, 0, street.outside.z);
      }
      player.stopMoving();

      const walkIn = new Sequence('enter by street door', [actor]).locked().add(
        steps.walk(actor, street.outside, { ifStuck: 'snap' }),
        steps.face(actor, street.inside),
        steps.animate(actor, { arms: 'reach' }, 0.5, [{ at: 0.45, run: () => street.door.open() }]),
        steps.until('door open', () => street.door.isOpen, 2, 'continue'),
        steps.slide(actor, street.inside, 0.9, { legs: 'walk', arms: 'swing' })
      );
      if (!director.run(walkIn) || (await walkIn.finished) !== 'done') {
        street.door.close();
        return false;
      }

      const template = this.templates.find((t) => t.def === target) ?? this.templateFor(target.type);
      // Its door is part of what is built: built first if it never was
      this.ready(template);
      const inner = this.doorOf(template);
      const doorway = inner ? inner.position.clone().addScaledVector(inner.outward, -0.4) : undefined;
      const facingIn = inner ? Math.atan2(-inner.outward.x, -inner.outward.z) : undefined;
      inner?.door.set(true);

      // Step into the room as the view fades in, and let the door close behind
      const spawn = target.interiorOrigin.clone().add(target.playerSpawnOffset);
      const stepIn = new Sequence('step inside', [actor]).locked().add(
        steps.slide(actor, spawn, 0.9, { legs: 'walk', arms: 'swing' }),
        steps.call('close door', () => inner?.door.close())
      );
      let steppingIn = false;

      const entered = await this.enterInterior(typeOrId, player, cameraManager, hud, world, {
        returnTo: street.outside,
        returnYaw: Math.atan2(street.outside.x - street.inside.x, street.outside.z - street.inside.z),
        spawnAt: doorway,
        spawnYaw: facingIn,
        onPlaced: () => { steppingIn = director.run(stepIn); },
      });
      street.door.set(false);
      if (!entered) {
        inner?.door.set(false);
        player.mesh.position.set(street.outside.x, 0, street.outside.z);
        return false;
      }
      if (steppingIn) await stepIn.finished;
      inner?.door.close();
      return true;
    } finally {
      this.usingDoor = false;
    }
  }

  /**
   * Leave the current place through its door: walk to it, open it, walk out, and come out
   * of the same door on the street that the player went in by.
   */
  public async leaveThroughDoor(
    player: Player,
    cameraManager: GameCamera,
    hud: HUD,
    world: World
  ): Promise<void> {
    if (this.isTransitioning || this.usingDoor || !this.currentInterior) return;
    const interior = this.currentInterior;
    const template = this.getActiveTemplate();
    const inner = this.doorOf(template);
    const director = InteractionDirector.get();
    const actor = player.actor;

    if (!inner) {
      await this.exitCurrentInterior(player, cameraManager, hud, world);
      return;
    }

    // Finish getting up from a seat (or whatever was going on) before heading for the door
    if (director.interrupt(actor) === 'locked') {
      await actor.sequence?.finished;
      if (this.currentInterior !== interior || this.isTransitioning || this.usingDoor) return;
    }
    player.stopMoving();

    // The walk across the room can be abandoned; the doorway itself cannot
    const insideSpot = inner.position.clone().addScaledVector(inner.outward, -1.3);
    const approach = new Sequence('walk to exit door', [actor]).add(
      steps.walk(actor, insideSpot, { nav: template?.nav, ifStuck: 'snap' })
    );
    if (!director.run(approach) || (await approach.finished) !== 'done') return;
    if (this.currentInterior !== interior || this.isTransitioning || this.usingDoor) return;

    this.usingDoor = true;
    try {
      const outsideSpot = inner.position.clone().addScaledVector(inner.outward, 1.1);
      const walkOut = new Sequence('leave by door', [actor]).locked().add(
        steps.face(actor, outsideSpot),
        steps.animate(actor, { arms: 'reach' }, 0.5, [{ at: 0.45, run: () => inner.door.open() }]),
        steps.until('door open', () => inner.door.isOpen, 2, 'continue'),
        steps.slide(actor, outsideSpot, 0.9, { legs: 'walk', arms: 'swing' })
      );
      if (!director.run(walkOut) || (await walkOut.finished) !== 'done') {
        inner.door.close();
        return;
      }

      // Through a door that opens on another room of the same building: into that room
      const next = template?.leadsTo?.();
      if (next) {
        inner.door.set(false);
        this.usingDoor = false;
        await this.enterInterior(next.id, player, cameraManager, hud, world, { returnTo: this.streetReturnPosition.clone(), returnYaw: this.streetReturnRotation, spawnAt: next.spawnAt, spawnYaw: next.spawnYaw });
        return;
      }

      // Came home by the Home button (or from another room), not through a door on the street:
      // out at the front of their own house when it is one, else at the compound gate
      const yawFrom = (a: THREE.Vector3, b: THREE.Vector3) => Math.atan2(b.x - a.x, b.z - a.z);
      const street = this.streetDoors.get(interior.type);
      const cameIn = !!street && this.streetReturnPosition.distanceTo(street.outside) < 8;
      const front = !cameIn && interior.type === 'residence' ? this.homeFront?.() ?? null : null;
      if (front) {
        const toPavement = new Sequence('step out of the house', [actor]).locked().add(steps.slide(actor, front.outside.clone(), 0.9, { legs: 'walk', arms: 'swing' }));
        let walking = false;
        await this.exitCurrentInterior(player, cameraManager, hud, world, {
          emergeAt: front.inside,
          emergeYaw: yawFrom(front.inside, front.outside),
          onPlaced: () => { walking = director.run(toPavement); },
        });
        inner.door.set(false);
        if (walking) await toPavement.finished;
        return;
      }
      if (!street) {
        await this.exitCurrentInterior(player, cameraManager, hud, world);
        inner.door.set(false);
        return;
      }

      // Come out of the street door as the view fades in, and let it close behind
      street.door.set(true);
      const stepTo = cameIn ? this.streetReturnPosition.clone() : street.outside.clone();
      const stepYaw = cameIn ? this.streetReturnRotation : yawFrom(street.inside, street.outside);
      const stepOut = new Sequence('step out to street', [actor]).locked().add(
        steps.slide(actor, stepTo, 0.9, { legs: 'walk', arms: 'swing' }),
        steps.call('close door', () => street.door.close())
      );
      let steppingOut = false;
      await this.exitCurrentInterior(player, cameraManager, hud, world, {
        emergeAt: street.inside,
        emergeYaw: stepYaw,
        onPlaced: () => { steppingOut = director.run(stepOut); },
      });
      inner.door.set(false);
      if (steppingOut) await stepOut.finished;
      street.door.close();
    } finally {
      this.usingDoor = false;
    }
  }

  /** Part-way through a door or a fade: wait for it before starting another transition. */
  public get busy(): boolean {
    return this.isTransitioning || this.usingDoor;
  }

  public isPlayerInside(): boolean {
    return this.locationMode === 'interior' && this.currentInterior !== null;
  }

  private createGroundPlot(): THREE.Group {
    const plot = new THREE.Group();
    plot.name = 'interior_ground_plot';

    // Wide enough to fill the view at the lowest camera angle
    const lawn = new THREE.Mesh(
      new THREE.CircleGeometry(220, 48),
      new THREE.MeshBasicMaterial({ color: 0xa9c4a1 })
    );
    lawn.rotation.x = -Math.PI / 2;
    lawn.position.y = -0.45;
    plot.add(lawn);

    // A paved apron so the building does not look like it floats on the grass
    const apron = new THREE.Mesh(
      new THREE.CircleGeometry(30, 48),
      new THREE.MeshBasicMaterial({ color: 0xc9d6c2 })
    );
    apron.rotation.x = -Math.PI / 2;
    apron.position.y = -0.43;
    plot.add(apron);

    return plot;
  }

  private getActiveShell(): THREE.Object3D | null {
    const g = this.getActiveInteriorGroup();
    if (!g) return null;
    return g.getObjectByName('interior_room_shell')
      ?? g.getObjectByName('interior_open_ground')
      ?? null;
  }

  /** True when the active place is open air (beach, park) — outdoor sky, no room shell. */
  public isOpenAir(): boolean {
    return !!this.currentInterior?.openAir;
  }

  /**
   * Keeps the view into the room clear however the player turns the camera: outer walls on
   * the camera's side are lowered, and anything tall between the camera and the player fades.
   */
  public updateCutaway(delta: number, camera: THREE.Camera, player: Player): void {
    if (!this.currentInterior) return;
    if (this.currentInterior.openAir) return;
    this.cutaway.update(delta, camera, player.position);
    this.updateCeiling(camera);
  }

  /**
   * Rooms are seen from above, so they have no ceiling. With the camera down inside the room
   * (the inside view) a ceiling is put over it, at the height of its walls.
   */
  private readonly ceilingLook: { group: THREE.Object3D | null; at: number; size?: { width: number; length: number }; ceiling?: THREE.Mesh } = { group: null, at: 0 };
  private updateCeiling(camera: THREE.Camera): void {
    const template = this.getActiveTemplate();
    const def = this.currentInterior;
    if (!template || !def) return;
    // The room's shell and its ceiling are looked up by name: a search of every object in the room, so done
    // again only when the room changes or every two seconds (a home is rebuilt when it is furnished), not each frame
    const now = performance.now();
    const look = this.ceilingLook;
    if (look.group !== template.group || now - look.at > 2000 || (look.ceiling && !look.ceiling.parent)) {
      look.group = template.group;
      look.at = now;
      look.size = this.getActiveShell()?.userData.size as { width: number; length: number } | undefined;
      look.ceiling = template.group.getObjectByName('inside view ceiling') as THREE.Mesh | undefined;
    }
    const shell = look.size;
    const room = def.rooms[0];
    const width = shell?.width ?? room.size.width;
    const length = shell?.length ?? room.size.length;
    const height = room.size.height ?? 3.2;
    let ceiling = look.ceiling;
    const o = def.interiorOrigin;
    // Upstairs in a two-storey home the ceiling is a storey higher in the house, which is lowered by as much
    const base = (template.storey ?? 0) * STOREY_H;
    const inside = Math.abs(camera.position.x - o.x) < width / 2 && Math.abs(camera.position.z - o.z) < length / 2 && camera.position.y < height;
    if (!inside) {
      if (ceiling) ceiling.visible = false;
      return;
    }
    if (!ceiling) {
      ceiling = new THREE.Mesh(new THREE.PlaneGeometry(width, length), new THREE.MeshStandardMaterial({ color: 0xf5f5f0, roughness: 0.9 }));
      ceiling.name = 'inside view ceiling';
      // Facing down into the room
      ceiling.rotation.x = Math.PI / 2;
      ceiling.position.set(0, height, 0);
      ceiling.layers.set(RENDER_LAYERS.INTERIOR);
      template.group.add(ceiling);
      look.ceiling = ceiling;
    }
    ceiling.position.y = height + base;
    ceiling.visible = true;
  }

  /** Which way the player faces on coming back out to the street */
  public getStreetReturnYaw(): number {
    return this.streetReturnRotation;
  }

  /** Where the player returns to on the street when they leave the current interior. */
  public getStreetReturnPosition(): THREE.Vector3 {
    return this.streetReturnPosition;
  }

  public update(delta: number, player?: Player): void {
    if (!this.isPlayerInside() || !this.currentInterior) return;

    this.animTime += delta;
    if (this.roomLight !== null && this.currentInterior.lampsNow) this.roomLight = this.currentInterior.lampsNow();

    // Only update animations and NPCs of the active interior
    this.getActiveTemplate()?.update(delta, this.animTime);

    // Keep player inside interior room boundaries (not while a doorway sequence walks them out, nor on a walk
    // the floor map laid out: its way may pass closer to a wall than this, and would never arrive)
    if (player && !this.usingDoor && !(player.actor.scripted && this.getActiveNav()) && this.currentInterior.rooms.length > 0) {
      const origin = this.currentInterior.interiorOrigin;
      const room = this.currentInterior.rooms[0];
      const halfW = room.size.width / 2 - 0.8;
      const halfL = room.size.length / 2 - 0.8;
      const minX = origin.x - halfW;
      const maxX = origin.x + halfW;
      const minZ = origin.z - halfL;
      const maxZ = origin.z + halfL;

      player.mesh.position.x = THREE.MathUtils.clamp(player.mesh.position.x, minX, maxX);
      // Open-air beach swim zones reach a little past the back edge
      const place = this.getActiveTemplate() as {
        constrainOpenAirPlayer?: (p: THREE.Vector3) => number;
        group?: THREE.Group;
      } | null;
      const hasSwim = !!(this.currentInterior.openAir && place?.group?.userData?.swimZone);
      player.mesh.position.z = THREE.MathUtils.clamp(player.mesh.position.z, hasSwim ? minZ - 6 : minZ, maxZ);
      // Open-air beach: keep them out of deep water past the buoy line; lower body in shallows
      if (hasSwim && place?.constrainOpenAirPlayer) {
        place.constrainOpenAirPlayer(player.mesh.position);
      }
      player.position.copy(player.mesh.position);
    }

    if (player && !this.usingDoor) this.keepOffFurniture(player);
  }

  /**
   * Walking about freely in a room with a floor map, the player cannot pass through its
   * furniture: a step into something solid slides along it, or is not taken.
   * Scripted actions (sitting on a chair, lying on a bed) go where they need to.
   */
  private keepOffFurniture(player: Player): void {
    this.keepOffPeople(player);
    const nav = this.getActiveNav();
    if (!nav) return;
    const spot = player.mesh.position;
    if (player.actor.scripted || nav.isFree(spot.x, spot.z)) {
      if (nav.isFree(spot.x, spot.z)) (this.lastClearSpot ??= new THREE.Vector3()).set(spot.x, 0, spot.z);
      return;
    }
    const last = this.lastClearSpot;
    if (!last || Math.hypot(spot.x - last.x, spot.z - last.z) > 1.5) {
      // Put down somewhere solid (stood up from a seat, or moved here by something else): step to the nearest floor
      const clear = nav.closestFree(spot);
      spot.x = clear.x;
      spot.z = clear.z;
    } else if (nav.isFree(spot.x, last.z)) {
      spot.z = last.z;
    } else if (nav.isFree(last.x, spot.z)) {
      spot.x = last.x;
    } else {
      spot.x = last.x;
      spot.z = last.z;
    }
    if (nav.isFree(spot.x, spot.z)) (this.lastClearSpot ??= new THREE.Vector3()).set(spot.x, 0, spot.z);
    player.position.copy(spot);
  }

  private readonly bodies: PersonBody[] = [];
  private readonly bodyAt = new THREE.Vector3();

  /**
   * Walking about freely in a room, the player does not pass through people: the staff at their
   * counters, and the room's own crowd if it keeps one. A step into someone is moved out round them.
   * Scripted actions (sitting down beside someone, being served) go where they need to.
   */
  private keepOffPeople(player: Player): void {
    if (player.actor.scripted) return;
    const template = this.getActiveTemplate();
    if (!template) return;
    const spot = player.mesh.position;
    const out = this.bodies;
    out.length = 0;
    template.peopleNear?.(spot.x, spot.z, 1.5, out);
    for (const npc of template.npcs ?? []) {
      if (!npc.group.visible) continue;
      npc.group.getWorldPosition(this.bodyAt);
      if (Math.abs(this.bodyAt.x - spot.x) < 1.5 && Math.abs(this.bodyAt.z - spot.z) < 1.5) out.push({ x: this.bodyAt.x, z: this.bodyAt.z, r: 0.28 });
    }
    if (!out.length) return;
    for (let pass = 0; pass < 2; pass++) {
      let moved = false;
      for (const body of out) {
        const free = outOfPerson(spot.x, spot.z, 0.28, body);
        if (free) {
          spot.x = free.x;
          spot.z = free.z;
          moved = true;
        }
      }
      if (!moved) break;
    }
    player.position.copy(spot);
  }

  private setFadeOverlay(opacity: number): Promise<void> {
    return new Promise((resolve) => {
      let overlay = document.getElementById('interior-fade-overlay');
      if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'interior-fade-overlay';
        document.body.appendChild(overlay);
      }
      overlay.style.opacity = opacity.toString();
      setTimeout(resolve, 280);
    });
  }

  private showInteriorBanner(title: string, subtitle: string): void {
    let banner = document.getElementById('interior-transition-banner');
    if (!banner) {
      banner = document.createElement('div');
      banner.id = 'interior-transition-banner';
      banner.style.cssText = `
        position: fixed;
        top: 80px;
        left: 50%;
        transform: translateX(-50%);
        background: rgba(15, 23, 42, 0.95);
        border: 1px solid #38bdf8;
        box-shadow: 0 10px 25px rgba(0, 0, 0, 0.6), 0 0 15px rgba(56, 189, 248, 0.4);
        padding: 12px 24px;
        border-radius: 12px;
        color: #ffffff;
        font-family: var(--nl-text-font);
        text-align: center;
        z-index: 9999;
        pointer-events: none;
        transition: opacity 0.5s ease;
      `;
      document.body.appendChild(banner);
    }

    banner.innerHTML = `
      <div style="font-size: 16px; font-weight: 800; color: #38bdf8; letter-spacing: 0.5px;">📍 ${title}</div>
      <div style="font-size: 12px; color: #94a3b8; margin-top: 4px;">${subtitle}</div>
    `;
    banner.style.opacity = '1';

    setTimeout(() => {
      if (banner) banner.style.opacity = '0';
    }, 3500);
  }
}
