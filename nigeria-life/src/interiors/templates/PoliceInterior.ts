import { POLICE_ROOM, dressPolice, furnishPolice, policeFloor } from '../places/PoliceDressing';
import { Fitting } from '../real/RoomKit';
import { dressFloorPbr } from '../../housing/real/RoomMaterials';
import { MallPlayer } from '../mall/MallCrowd';
import * as THREE from 'three';
import type { InteriorDefinition } from '../InteriorTypes';
import { InteriorPrefabs } from '../InteriorPrefabs';
import { InteriorNPCMesh } from '../InteriorNPCMesh';
import type { InteractiveObject } from '../../world/World';
import { NavGrid } from '../../interactions/NavGrid';

export class PoliceInterior {
  public group: THREE.Group;
  public interactiveList: InteractiveObject[] = [];
  public npcs: InteriorNPCMesh[] = [];
  public def: InteriorDefinition;
  public nav: NavGrid;

  constructor() {
    this.group = new THREE.Group();
    // Isolated coordinate area for the police station interior
    const origin = new THREE.Vector3(260, 0, 340);
    this.group.position.copy(origin);

    this.def = {
      id: 'interior_police',
      name: 'Lagos State Area Command Headquarters',
      type: 'police',
      tier: 'tier3_simulated',
      districtName: 'Lagos Central Command Zone',
      streetBuildingId: 'police-station',
      streetEntrance: new THREE.Vector3(-15.4, 0, 65), // Door outside in district
      streetExitRotation: 0,
      interiorOrigin: origin,
      playerSpawnOffset: new THREE.Vector3(0, 0, 9),
      exitDoorOffset: new THREE.Vector3(0, 0, 11),
      cameraOffset: new THREE.Vector3(0, 14, 18),
      ambientLightColor: 0xdbeafe,
      ambientLightIntensity: 1.28,
      rooms: [
        {
          id: 'police_charge_room',
          name: 'Main Charge Room & Holding Block',
          size: POLICE_ROOM,
          centerOffset: new THREE.Vector3(0, 0, 0),
          floorColor: 0x94a3b8, // Rugged grey police floor
          wallColor: 0x1e293b,  // Dark blue-slate official walls
        },
      ],
      stations: [
        {
          id: 'police_front_desk',
          name: 'Desk Sergeant Incident & Charge Counter',
          category: 'Police Services',
          description: 'Official charge counter. File incident reports, report traffic extortion, or verify warrants.',
          relativePosition: new THREE.Vector3(-4, 0, -4),
          actions: [
            {
              id: 'file_police_report',
              label: '📝 File Official Citizen Incident Report (₦500)',
              description: 'Report street theft, unauthorized extortion, or traffic incidents to the desk sergeant.',
              cost: 500,
              rewardCred: 20,
              dialogueResponse: '👮 Sgt. Danladi: "Report documented in the Lagos Area Command logbook! Reference Number: #NIG-8492. We take street security seriously. +20 Street Cred!"',
            },
            {
              id: 'police_clearance_cert',
              label: '📜 Obtain Official Police Character Clearance (₦3,500)',
              description: 'Official certificate required for high-tier corporate appointments and luxury estate tenancy.',
              cost: 3500,
              rewardCred: 30,
              itemReward: {
                id: 'police_clearance_cert',
                name: 'Nigeria Police Good Conduct Certificate',
                category: 'document',
                icon: '📜',
                description: 'Official stamped certificate of good conduct from the Inspector General CID registry.',
                price: 3500,
                usable: false,
              },
              dialogueResponse: '📜 Sgt. Danladi: "Fingerprint biometric scan passed with zero criminal record! Here is your stamped Certificate of Character Clearance. Doors are open for you across Lagos!"',
            },
          ],
        },
        {
          id: 'police_holding_cell',
          name: 'Detention Holding Cell Block & Bail Desk',
          category: 'Holding Cells',
          description: 'Reinforced steel bars holding detained suspects awaiting court arraignment.',
          relativePosition: new THREE.Vector3(6, 0, -5),
          actions: [
            {
              id: 'pay_bail_bond',
              label: '⚖️ Pay Citizen Bail Bond Release (₦5,000)',
              description: 'Post bail bond to release detained citizen Kazeem from the holding cell.',
              cost: 5000,
              rewardCred: 40,
              dialogueResponse: '⚖️ Sgt. Danladi: "Bail bond processed and signed! Suspect Kazeem has been released on good behavior. You have earned massive respect in the community (+40 Street Cred)!"',
            },
          ],
        },
      ],
      npcs: [
        {
          id: 'npc_sgt_danladi',
          name: 'Sgt. Danladi',
          role: 'Police_Sergeant',
          title: 'Desk Sergeant',
          relativePosition: new THREE.Vector3(-4, 0, -5.5),
          rotationY: 0,
          outfitColor: 0x09090b, // Dark police tactical black
          hasPoliceCap: true,
          dialogueGreeting: 'State your business citizen! We maintain law and order 24/7 across Lagos State.',
          actions: [],
        },
        {
          id: 'npc_constable_emeka',
          name: 'Constable Emeka',
          role: 'Police_Officer',
          title: 'Investigating Officer',
          relativePosition: new THREE.Vector3(-4, 0, 1.45),
          rotationY: 0,
          outfitColor: 0x1e3a8a, // Navy blue uniform
          hasPoliceCap: true,
          dialogueGreeting: 'Good day! All statements and citizen records are safely verified and logged here.',
          actions: [],
        },
        {
          id: 'npc_suspect_kazeem',
          name: 'Kazeem',
          role: 'Inmate',
          title: 'Detained Citizen',
          relativePosition: new THREE.Vector3(4.6, 0, -2.85), // At the bars, beside the gate
          rotationY: 0,
          outfitColor: 0xf97316, // Orange detention uniform
          dialogueGreeting: 'Bros abeg help me pay bail! They held me for driving one-way near Ikeja bus stop! Help a brother out!',
          actions: [],
        },
      ],
    };

    this.nav = new NavGrid(origin, POLICE_ROOM.width, POLICE_ROOM.length);
    // The room itself is built the first time it is needed (see ensureBuilt)
  }

  private readonly stands = { counter: new THREE.Group(), cell: new THREE.Group() };
  private readonly fitting = new Fitting(() => this.group, (parts) => furnishPolice(parts, this.stands));
  /** The furniture is put in as the player comes, behind the fade */
  public ready(): Promise<void> { return this.fitting.ready(); }
  public rewarm(): boolean { return this.fitting.rewarm(); }

  private isBuilt = false;
  /**
   * Builds the room the first time it is needed: on the way in (behind the fade), or in the game's idle
   * time on a phone that has it to spare. Built with the city, every room was a share of a phone's start.
   */
  public ensureBuilt(): boolean {
    if (this.isBuilt) return false;
    this.isBuilt = true;
    this.build3DInterior();
    return true;
  }

  /** Where each is stood at from: the public's side of a counter, the hall's side of the bars */
  private standAt(id: string): THREE.Vector3 {
    // (somebody held in the cell uses its card, and talks to who is in there, from the inside)
    const [me, o] = [MallPlayer.at(), this.group.position];
    if (/cell|kazeem/.test(id) && me && Math.abs(me.x - o.x - 6) < 3.2 && Math.abs(me.z - o.z + 5) < 2.7) return new THREE.Vector3(o.x + 6, 0, o.z - 4.3);
    const [x, z] = ({ police_front_desk: [-4, -2.8], npc_sgt_danladi: [-3.3, -2.8], npc_constable_emeka: [-4, 3.35], police_holding_cell: [6, -1.6], npc_suspect_kazeem: [4.6, -1.6] } as Record<string, [number, number]>)[id];
    return new THREE.Vector3(this.group.position.x + x, 0, this.group.position.z + z);
  }

  private build3DInterior(): void {
    // 1. Room structure
    // 19 m across, white walls over a navy dado, a tiled floor (see PoliceDressing)
    const room = InteriorPrefabs.createRoom(POLICE_ROOM.width, POLICE_ROOM.length, POLICE_ROOM.height, 0xffffff, 0xf1f5f9, { band: false });
    this.group.add(room);
    const floor = room.getObjectByName('interior_floor_mesh') as THREE.Mesh | undefined;
    if (floor) dressFloorPbr(floor.material as THREE.MeshStandardMaterial, 'ceramic tiles', POLICE_ROOM.width, POLICE_ROOM.length);

    // 2. Ceiling lights: their light only (the fittings would hang in the air over the cut-away view)

    // 3. Exit Door
    const exitDoor = InteriorPrefabs.createExitDoor(new THREE.Vector3(0, 0, 11), Math.PI);
    this.group.add(exitDoor);

    this.interactiveList.push({
      mesh: exitDoor,
      id: 'interior_exit_door',
      name: 'Police Command Exit Door',
      category: 'Exit to Street',
      description: 'Double security doors opening back onto Lagos streets.',
      interactionPoint: new THREE.Vector3(this.group.position.x, 0, this.group.position.z + 10),
    });

    // 4. The stations (their furniture comes with ready()), what hangs on the walls, and the floor everything takes
    const { counter: frontDesk, cell } = this.stands;
    frontDesk.position.set(-4, 0, -4);
    cell.position.set(6, 0, -5);
    this.group.add(frontDesk, cell);
    dressPolice(this.group);
    for (const [x, z, hw, hl] of policeFloor()) this.nav.blockRect(x, z, hw, hl);
    // (somebody held in the cell stands in the middle of it)
    this.nav.clearRect(6, -5 + 1.5, 0.6, 0.6);

    // 5. Build NPCs
    const standAt = (id: string) => this.standAt(id);
    for (const npcDef of this.def.npcs) {
      const npcMesh = new InteriorNPCMesh(npcDef);
      this.npcs.push(npcMesh);
      this.group.add(npcMesh.group);

      this.interactiveList.push({
        mesh: npcMesh.group,
        id: `interior_npc_${npcDef.id}`,
        name: `${npcDef.name} (${npcDef.title})`,
        category: 'Police Personnel',
        description: npcDef.dialogueGreeting,
        get interactionPoint() { return standAt(npcDef.id); },
      });
    }

    // 6. Register Station Interactive Objects with their actual furniture meshes
    for (const station of this.def.stations) {
      let stationMesh: THREE.Object3D = frontDesk;
      if (station.id === 'police_front_desk') stationMesh = frontDesk;
      else if (station.id === 'police_holding_cell') stationMesh = cell;

      this.interactiveList.push({
        mesh: stationMesh,
        id: station.id,
        name: station.name,
        category: station.category,
        description: station.description,
        get interactionPoint() { return standAt(station.id); },
      });
    }
  }

  public update(delta: number, time: number): void {
    for (const npc of this.npcs) {
      npc.update(delta, time);
    }
  }
}
