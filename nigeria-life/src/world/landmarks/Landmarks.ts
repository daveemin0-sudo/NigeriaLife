import * as THREE from 'three';
import type { InteractiveObject } from '../World';
import type { Obstruction, Rect } from '../plan/CityPlan';
import type { Landmark } from './Landmark';
import { PlaceActions } from '../../destinations/PlaceActions';
import { createStadium, type StadiumLandmark } from './Stadium';
import { createPort } from './Port';
import { createAirport, type AirportLandmark } from './Airport';
import { AIRPORT_KERB_AT, AIRPORT_ROAD_Z } from '../expressway/layout';

/** Where the Lagos airport's drawing goes: Ikeja, west of Ikorodu Road at Murtala Muhammed (drawn at -100, -125) */
export const LAGOS_AIRPORT = { x: -73, z: AIRPORT_ROAD_Z - 55 };
/** Its kerb, outside the terminal's front door, where the drawing put it at (-80, -101.2) */
export const LAGOS_AIRPORT_KERB = AIRPORT_KERB_AT;
import { createClub } from './Club';
import { JIBOWU_AT, STADIUM_AT } from '../mainland/MainlandLayout';
import { APAPA_PORT, LORRY_PARK } from '../west/WestLayout';
import { createMotorPark, type MotorParkLandmark } from './MotorPark';
import { createBuildingSite } from './BuildingSite';
import { CLUB } from '../../interiors/club/ClubService';
import type { StreetDoor } from '../Buildings';
import { QUILOX_AT } from '../south/SouthLayout';
import { INFILL } from '../south/SouthTown';

/** Beside where the CcHub stood on Broad Street: its neighbour still stands there */
const OLD_HUB_YARD: Rect = { minX: -32, maxX: -13, minZ: -46, maxZ: -30 };

/**
 * The great places of Lagos: the stadium, the port, the airport, the nightclub and the motor park. Each is
 * built from the building kit by its own maker, which can be called again for another city.
 */
export class Landmarks {
  public readonly group = new THREE.Group();
  public readonly stadium: StadiumLandmark;
  public readonly port: Landmark;
  public readonly airport: AirportLandmark;
  public readonly club: Landmark;
  public readonly motorPark: MotorParkLandmark;
  public readonly buildingSite: Landmark;
  public readonly list: Landmark[];
  public readonly interactiveList: InteractiveObject[] = [];
  /** Live game hour for landmarks that report open/shut from `status()` without waiting a frame */
  private hour: () => number = () => 12;

  constructor() {
    this.group.name = 'Landmarks';
    this.stadium = createStadium({
      id: 'surulere-stadium',
      name: 'National Stadium, Surulere',
      ...STADIUM_AT,
      teams: ['Eko United', 'Rivers Stars'],
      hour: () => this.hour(),
    });
    this.port = createPort({ id: 'apapa-port', name: 'Apapa Port', x: APAPA_PORT.x, z: APAPA_PORT.z, ship: 'MV EKO PRIDE', lorryPark: LORRY_PARK });
    // Murtala Muhammed, in Ikeja: behind its hall on Ikorodu Road, with its own road out to it
    this.airport = createAirport({
      ids: ['dest_lagos_airport', 'mma-airport'],
      city: 'lagos',
      x: LAGOS_AIRPORT.x,
      z: LAGOS_AIRPORT.z,
      ownDoor: true,
      approach: { alongZ: -70, toX: -42 },
      // Six kilometres from where a life starts: its parked cars are made in idle time once the game is playable
      carsLater: true,
    });
    // Quilox, on Ozumba Mbadiwe Avenue, Victoria Island
    this.club = createClub({ id: 'quilox-club', name: CLUB.name, ...QUILOX_AT, faces: 'north', hours: CLUB.hours, gateFee: CLUB.gateFee });
    // Jibowu Motor Park, on the east side of Ikorodu Road: where the coaches to Abuja and Port Harcourt leave from
    this.motorPark = createMotorPark({ id: 'jibowu-park', city: 'lagos', ...JIBOWU_AT, faces: 'west', apron: 5 });
    // The yard of the Eko Mega Plaza site on Broad Street, where the block work is done
    // Kept east of Broad Street's walkway (was minX≈10.2 and pinched the pavement with the roadside stall)
    this.buildingSite = createBuildingSite({ id: 'eko-plaza-site', name: 'Eko Mega Plaza site', x: 22.5, z: 64.3, siteCardId: 'construction-site' });
    this.list = [this.stadium, this.port, this.airport, this.club, this.motorPark, this.buildingSite];
    for (const landmark of this.list) {
      this.group.add(landmark.group);
      this.interactiveList.push(...landmark.interactive);
      PlaceActions.registerAll(landmark.actions);
    }
  }

  /** The ground they stand on, which the generated city leaves alone. */
  public zones(): Rect[] {
    return [...this.list.map((landmark) => landmark.zone), ...INFILL.map(({ minX, maxX, minZ, maxZ }) => ({ minX: minX - 3, maxX: maxX + 3, minZ: minZ - 1, maxZ: maxZ + 1 })), OLD_HUB_YARD];
  }

  public obstructions(): Obstruction[] {
    return this.list.flatMap((landmark) => landmark.obstructions);
  }

  public doors(): Array<{ name: string; x: number; z: number }> {
    return this.list.flatMap((landmark) => landmark.doors);
  }

  /** Doors that lead to a room inside. */
  public streetDoors(): StreetDoor[] {
    return this.list.flatMap((landmark) => landmark.streetDoors ?? []);
  }

  /** The middle of the landmark that any of these ids belongs to (its own id, or one of its gates). */
  public middleOf(ids: Array<string | undefined>): THREE.Vector3 | null {
    const landmark = this.list.find((one) => ids.includes(one.id) || one.interactive.some((thing) => ids.includes(thing.id)));
    if (!landmark) return null;
    return new THREE.Vector3((landmark.zone.minX + landmark.zone.maxX) / 2, 0, (landmark.zone.minZ + landmark.zone.maxZ) / 2);
  }

  /** Wire the sky clock so `status().open` matches `setHour` immediately. */
  public setClock(hour: () => number): void {
    this.hour = hour;
  }

  public update(delta: number, hour: number, player?: THREE.Vector3): void {
    for (const landmark of this.list) landmark.update?.(delta, hour, player);
  }

  /** What is going on at each of them, by id. */
  public status(): Record<string, Record<string, unknown>> {
    const out: Record<string, Record<string, unknown>> = {};
    for (const landmark of this.list) out[landmark.id] = landmark.status?.() ?? {};
    return out;
  }
}
