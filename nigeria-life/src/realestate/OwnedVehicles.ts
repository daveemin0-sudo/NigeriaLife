import { LAGOS_LAYOUT } from '../backend/LagosMoves';
import * as THREE from 'three';
import { DrivableVehicle } from '../world/DrivableVehicle';
import type { World, InteractiveObject } from '../world/World';
import { RENDER_LAYERS } from '../interiors/InteriorTypes';
import { AssetMarket } from './AssetMarket';
import { Garage, vehicleModel, tunedDrive, tuneKey } from './Garage';
import { Registry, MY_ID } from './Registry';
import type { VehicleRecord } from './types';
import { CITY_NAME, type PlotCity } from './PlotCatalogue';

/** Where a vehicle stands, as one string to compare: a vehicle with no city is in Lagos */
const placeKey = (at: { x: number; z: number; yaw: number; city?: string }) => `${at.city ?? 'lagos'}:${at.x},${at.z},${at.yaw}`;

/** How the game's small map is read as distance on a vehicle's clock: a hundred metres of map is a kilometre. */
const KM_PER_METRE = 0.01;

export interface DriverHooks {
  /** The vehicle the player is at the wheel of, if any */
  driving(): DrivableVehicle | null;
  /** Gets the player out of whatever they are driving, at once */
  getOut(): void;
  playerPosition(): THREE.Vector3;
  /** The city the player is in */
  city(): string;
  /** A clear spot at the kerb of the nearest road, facing along it the way the traffic goes on that side */
  kerbNear(x: number, z: number): { x: number; z: number; yaw: number } | null;
}

/**
 * Players' vehicles as things in the city. Every vehicle that has been parked somewhere is
 * seen there by everyone, with its owner's name on it. Only its owner can get in: the moment
 * a vehicle is sold, the seller is out of the seat and it is the buyer's to drive.
 *
 * Other players' vehicles are shown where they were last parked. They are not followed
 * while their owner is driving them.
 */
export class OwnedVehicles {
  private readonly garage = Garage.get();
  private readonly world: World;
  private readonly hooks: DriverHooks;
  /** `health`: how sound it was when its damage was last kept (a crash on the road is kept at once) */
  private readonly spawned = new Map<string, { vehicle: DrivableVehicle; card: InteractiveObject; last: THREE.Vector3; metres: number; ownerId: string; at: string; tune: string; health: number; saving?: number }>();
  private readonly market = AssetMarket.get();

  constructor(world: World, hooks: DriverHooks) {
    this.world = world;
    this.hooks = hooks;
    Registry.get().subscribe(() => this.sync());
    this.sync();
  }

  private instanceId = (vehicleId: string) => `veh-own-${vehicleId}`;

  /** The player's own vehicles, cars first, as models to stand in the carport at home */
  public myModels(): THREE.Object3D[] {
    const state = Registry.get().peek();
    const mine = Object.values(state.vehicles)
      .filter((record) => this.garage.ownerOf(record.id) === MY_ID)
      .map((record) => ({ record, model: vehicleModel(record.modelId) }))
      .filter((entry) => !!entry.model)
      .sort((a, b) => (b.model!.price ?? 0) - (a.model!.price ?? 0));
    return mine.map(({ record, model }) => {
      const vehicle = new DrivableVehicle({ id: `carport-${record.id}`, name: model!.name, type: model!.type, ...tunedDrive(model!.drive, record) }, new THREE.Vector3(), 0);
      // In the carport as it was left: dents and all
      vehicle.damage?.restore(record.damage);
      vehicle.mesh.traverse((child) => child.layers.set(RENDER_LAYERS.INTERIOR));
      return vehicle.mesh;
    });
  }

  /**
   * The player's dearest car (not an okada or a keke) in the city they are in, for their driver to
   * take them about in. A car parked in Lagos is not offered in Abuja; one never yet parked is
   * brought round wherever its owner is.
   */
  public ownCar(): { id: string; name: string; body: string; paint?: number } | null {
    const state = Registry.get().peek();
    const here = this.hooks.city();
    const cars = Object.values(state.vehicles)
      .filter((record) => this.garage.ownerOf(record.id) === MY_ID)
      .filter((record) => !record.parkedAt || (record.parkedAt.city ?? 'lagos') === here)
      .map((record) => ({ record, model: vehicleModel(record.modelId) }))
      .filter((entry) => !!entry.model && !['okada', 'keke', 'bike'].includes(String(entry.model.type)) && !!(entry.model.drive as { body?: string }).body)
      .sort((a, b) => (b.model!.price ?? 0) - (a.model!.price ?? 0));
    const best = cars[0];
    if (!best) return null;
    const drive = best.model!.drive as { body: string; paint?: number };
    return { id: best.record.id, name: best.model!.name, body: drive.body, paint: drive.paint };
  }

  /** Is this drivable one of the player's own, and if so which? */
  public vehicleIdOf(vehicle: DrivableVehicle | null): string | null {
    if (!vehicle) return null;
    for (const [id, entry] of this.spawned) if (entry.vehicle === vehicle) return id;
    return null;
  }

  public isOut(vehicleId: string): boolean {
    return this.spawned.has(vehicleId);
  }

  /** Why the player may not drive this, or null if they may. The city's own vehicles are for anyone. */
  public cannotDrive(vehicle: DrivableVehicle): string | null {
    const id = this.vehicleIdOf(vehicle);
    if (!id) return null;
    const owner = this.garage.ownerOf(id);
    return owner === MY_ID ? null : `That belongs to ${this.market.nameOf(owner)}. Only its owner can drive it.`;
  }

  /** Set by the game: is this vehicle being driven from another game right now? */
  public movingElsewhere: (vehicle: DrivableVehicle) => boolean = () => false;

  /** Makes the world match the registry: every parked vehicle is where it was left, under its owner's name. */
  public sync(): void {
    const state = Registry.get().peek();
    const parked = new Map(Object.values(state.vehicles).filter((record) => record.parkedAt).map((record) => [record.id, record]));
    for (const [id, entry] of Array.from(this.spawned)) {
      const veh = state.vehicles[id];
      const record = parked.get(id);
      const owner = this.garage.ownerOf(id);
      const driving = this.hooks.driving() === entry.vehicle;
      // Sold from under its driver: out of the seat at once
      if (driving && owner !== MY_ID) this.hooks.getOut();
      const where = record?.parkedAt ? placeKey(record.parkedAt) : '';
      // Gone, changed hands, or parked somewhere else by its owner: take it away, and put it back below if it is still about
      const away = this.movingElsewhere(entry.vehicle);
      // Work done on it (a tune, tyres, a respray): built again as it now is, if nobody is at the wheel
      const retuned = !!veh && !driving && tuneKey(veh) !== entry.tune;
      if (!veh || retuned || owner !== entry.ownerId || (owner !== MY_ID && !driving && !away && (!record || where !== entry.at))) {
        this.world.removeVehicle(entry.vehicle, entry.card);
        this.spawned.delete(id);
        continue;
      }
      // Put right at the mechanic while it stood here: it is whole again
      if (!driving && !entry.saving && !veh.damage && entry.vehicle.damage?.damaged) {
        entry.vehicle.damage.repair();
        entry.vehicle.hazards = false;
      }
      entry.card.description = this.describe(veh, owner === MY_ID);
    }
    for (const record of parked.values()) {
      // In a city nobody has been to yet: it waits for the city. Putting the car there would build all of
      // Abuja, out of sight, as the game starts in Lagos (75 MB and its pictures, for one parked car)
      if (!this.world.cityManager.isBuilt(record.parkedAt!.city ?? 'lagos')) continue;
      if (!this.spawned.has(record.id)) this.put(record, record.parkedAt!.x, record.parkedAt!.z, record.parkedAt!.yaw);
    }
  }

  private put(record: VehicleRecord, x: number, z: number, yaw: number): void {
    const model = vehicleModel(record.modelId);
    if (!model) return;
    const ownerId = this.garage.ownerOf(record.id) ?? '';
    const mine = ownerId === MY_ID;
    const vehicle = new DrivableVehicle({ id: this.instanceId(record.id), name: `${model.name} · ${record.plate}`, type: model.type, ...tunedDrive(model.drive, record) }, new THREE.Vector3(x, 0, z), yaw);
    vehicle.city = record.parkedAt?.city ?? 'lagos';
    vehicle.fuel = record.fuel ?? 85;
    // Still dented, scratched and smoking from the last crash, until a mechanic puts it right
    vehicle.damage?.restore(record.damage);
    vehicle.mesh.traverse((child) => child.layers.set(RENDER_LAYERS.STREET));
    const card: InteractiveObject = {
      mesh: vehicle.mesh,
      id: vehicle.id,
      name: vehicle.name,
      category: mine ? 'Your vehicle' : `Vehicle of ${this.market.nameOf(ownerId)}`,
      description: this.describe(record, mine, ownerId),
      interactionPoint: new THREE.Vector3(x + 1.8, 0, z),
    };
    this.world.addVehicle(vehicle, card, vehicle.city);
    this.spawned.set(record.id, { vehicle, card, last: vehicle.mesh.position.clone(), metres: 0, ownerId, at: placeKey(record.parkedAt ?? { x, z, yaw }), tune: tuneKey(record), health: vehicle.damage?.health ?? 1 });
  }

  /** What its card says: the clock, its condition, and any crash damage still on it */
  private describe(record: VehicleRecord, mine: boolean, ownerId = this.garage.ownerOf(record.id) ?? ''): string {
    if (!mine) return `This belongs to ${this.market.nameOf(ownerId)}. Only its owner can drive it.`;
    const crash = record.damage
      ? ` Still smashed from a crash${record.damage.bonnetOff ? ', the bonnet gone' : ''}: take it to a mechanic.`
      : '';
    return `Yours. ${Math.round(record.mileage)} km on the clock, condition ${Math.round(record.condition)}%.${crash}`;
  }

  /**
   * Has a vehicle brought to the kerb beside the player. Returns why it cannot be, or null.
   * A vehicle is one machine: bringing it here takes it from wherever it was.
   */
  public bringRound(vehicleId: string): string | null {
    const record = this.garage.mine().find((entry) => entry.id === vehicleId);
    if (!record) return 'That vehicle is not yours.';
    const existing = this.spawned.get(vehicleId);
    if (existing && this.hooks.driving() === existing.vehicle) return 'You are driving it.';
    const player = this.hooks.playerPosition();
    const city = this.hooks.city();
    // A vehicle is brought round in the city it stands in; one never yet parked is delivered wherever its owner is
    const parkedIn = record.parkedAt ? record.parkedAt.city ?? 'lagos' : null;
    if (parkedIn && parkedIn !== city) {
      return `It is parked in ${CITY_NAME[parkedIn as PlotCity] ?? parkedIn}. A vehicle can only be brought round in the city it is in.`;
    }
    // At the kerb of the road nearest the player, on their side, facing the way the traffic goes there
    const kerb = this.hooks.kerbNear(player.x, player.z);
    if (!kerb) return 'There is no road near enough here to bring it to.';
    const { x, z, yaw } = kerb;
    if (existing) {
      this.world.removeVehicle(existing.vehicle, existing.card);
      this.spawned.delete(vehicleId);
    }
    const at = { x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, yaw: Math.round(yaw * 100) / 100, city, map: LAGOS_LAYOUT };
    record.parkedAt = at;
    const peek = Registry.get().peek();
    if (peek.vehicles[vehicleId]) peek.vehicles[vehicleId].parkedAt = at;
    this.put({ ...record, parkedAt: at }, at.x, at.z, at.yaw);
    void this.garage.addMileage(vehicleId, 0, at);
    return null;
  }

  /** Counts the distance the player drives in their own vehicles, and keeps a crash the moment it happens. */
  public update(): void {
    for (const [id, entry] of this.spawned) {
      const at = entry.vehicle.mesh.position;
      if (this.hooks.driving() === entry.vehicle) {
        entry.metres += Math.hypot(at.x - entry.last.x, at.z - entry.last.z);
        // Crashed: kept now, so the dents are there even if the game is closed with the player still at the wheel
        const health = entry.vehicle.damage?.health ?? 1;
        if (Math.abs(health - entry.health) > 0.01) {
          entry.health = health;
          this.keepDamage(id, entry);
        }
      }
      entry.last.copy(at);
      entry.card.interactionPoint.set(at.x + 1.8, 0, at.z);
    }
  }

  /** The player has got out: what was driven goes on the clock, and the vehicle stays where it was left. */
  public leftVehicle(vehicle: DrivableVehicle): void {
    const id = this.vehicleIdOf(vehicle);
    const entry = id ? this.spawned.get(id) : null;
    if (!id || !entry) return;
    const kilometres = entry.metres * KM_PER_METRE;
    entry.metres = 0;
    const at = { x: Math.round(vehicle.mesh.position.x * 10) / 10, z: Math.round(vehicle.mesh.position.z * 10) / 10, yaw: Math.round(vehicle.mesh.rotation.y * 100) / 100, city: vehicle.city };
    entry.at = placeKey(at);
    void this.garage.addMileage(id, kilometres, at);
    void this.garage.setFuel(id, vehicle.fuel);
    // Dents and all, as it was left: still on it next time
    this.keepDamage(id, entry);
  }

  /** Until it is written down the record still says whole, and a whole record would have the car put right */
  private keepDamage(id: string, entry: { vehicle: DrivableVehicle; saving?: number }): void {
    entry.saving = (entry.saving ?? 0) + 1;
    void this.garage.setDamage(id, entry.vehicle.damage?.state() ?? null).finally(() => (entry.saving = (entry.saving ?? 1) - 1));
  }

  /** The mechanic has put one of the player's vehicles right where it stands: kept as whole */
  public mended(vehicle: DrivableVehicle): void {
    const id = this.vehicleIdOf(vehicle);
    if (!id) return;
    const entry = this.spawned.get(id);
    if (entry) entry.health = 1;
    void this.garage.setDamage(id, null);
  }

  /** The player's own vehicles that are out in the world, with the drivable standing for each */
  public mine(): Array<{ id: string; vehicle: DrivableVehicle }> {
    const out: Array<{ id: string; vehicle: DrivableVehicle }> = [];
    for (const [id, entry] of this.spawned) if (entry.ownerId === MY_ID) out.push({ id, vehicle: entry.vehicle });
    return out;
  }

  /** A vehicle's tank has been filled: kept with its record */
  public fuelled(vehicle: DrivableVehicle): void {
    const id = this.vehicleIdOf(vehicle);
    if (id) void this.garage.setFuel(id, vehicle.fuel);
  }
}
