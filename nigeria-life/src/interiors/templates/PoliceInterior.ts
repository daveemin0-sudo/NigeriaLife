import { POLICE_ROOM, dressPolice } from '../places/PoliceDressing';
import { Builder } from '../../world/kit/ArchKit';
import { dressFloorPbr } from '../../housing/real/RoomMaterials';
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
          relativePosition: new THREE.Vector3(-4, 0, 2),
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
          relativePosition: new THREE.Vector3(6, 0, -5),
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

  private build3DInterior(): void {
    // 1. Room structure
    // 19 m across, white walls over a navy dado, a tiled floor (see PoliceDressing)
    const room = InteriorPrefabs.createRoom(POLICE_ROOM.width, POLICE_ROOM.length, POLICE_ROOM.height, 0xffffff, 0xf1f5f9);
    this.group.add(room);
    const floor = room.getObjectByName('interior_floor_mesh') as THREE.Mesh | undefined;
    if (floor) dressFloorPbr(floor.material as THREE.MeshStandardMaterial, 'ceramic tiles', POLICE_ROOM.width, POLICE_ROOM.length);

    // 2. Ceiling lights: their light only (the fittings would hang in the air over the cut-away view)
    for (const at of [new THREE.Vector3(-4, 4.2, -4), new THREE.Vector3(6, 4.2, -4), new THREE.Vector3(0, 4.2, 5)]) {
      const lamp = InteriorPrefabs.createCeilingLight(at, 0xdbeafe);
      lamp.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.visible = false; });
      this.group.add(lamp);
    }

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

    // 4. Stations & Props
    // Desk Sergeant Front Counter
    const frontDesk = InteriorPrefabs.createPoliceFrontDesk(new THREE.Vector3(-4, 0, -4), 0);
    this.group.add(frontDesk);

    // Investigating Officer Desk
    const invDesk = InteriorPrefabs.createDoctorDesk(new THREE.Vector3(-4, 0, 2), 0);
    this.group.add(invDesk);

    // Holding Cell Block with Steel Iron Bars
    const cell = InteriorPrefabs.createHoldingCell(new THREE.Vector3(6, 0, -5), 6.5, 5.5);
    this.group.add(cell);

    // Wanted Posters Board
    // On the back wall, where the view sees it (the side walls are cut down to the dado)
    const wantedBoard = InteriorPrefabs.createWantedBoard(new THREE.Vector3(-6.6, 0, -10.3), 0);
    this.group.add(wantedBoard);

    // Waiting Bench for citizens
    const bench = InteriorPrefabs.createWaitingChairs(new THREE.Vector3(0, 0, 5), 4);
    this.group.add(bench);

    // Second waiting row + barrier posts (station foyer feels used)
    const bench2 = InteriorPrefabs.createWaitingChairs(new THREE.Vector3(3.5, 0, 7.2), 3);
    this.group.add(bench2);
    const postMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, metalness: 0.4, roughness: 0.45 });
    for (const x of [-1.5, 1.5]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 1.1, 10), postMat);
      post.position.set(x, 0.55, 3.2);
      this.group.add(post);
    }
    const tape = new THREE.Mesh(
      new THREE.BoxGeometry(3.0, 0.04, 0.04),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 }),
    );
    tape.position.set(0, 1.0, 3.2);
    this.group.add(tape);

    // Charge book / statement stack on the front desk
    const book = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.08, 0.35),
      new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.7 }),
    );
    book.position.set(-3.2, 1.15, -4.1);
    this.group.add(book);
    const papers = new THREE.Mesh(
      new THREE.BoxGeometry(0.35, 0.04, 0.28),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.9 }),
    );
    papers.position.set(-3.2, 1.22, -4.1);
    this.group.add(papers);

    // The motto, the notices, the roster, the cabinets, the desks' things, exhibits and the rest
    const dress = new Builder().around(0, 0);
    dressPolice(dress, this.group);
    for (const part of dress.buildRoom('police dressing', POLICE_ROOM.width, POLICE_ROOM.length, { roughness: 0.6 })) this.group.add(part);

    // Nigerian Flag & Police Shield on back wall
    const flagGroup = new THREE.Group();
    flagGroup.position.set(0, 3.2, -10.8);
    for (let f = 0; f < 3; f++) {
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.8, 1.6, 0.05),
        new THREE.MeshStandardMaterial({ color: f === 1 ? 0xffffff : 0x16a34a, roughness: 0.5 })
      );
      stripe.position.set(-0.8 + f * 0.8, 0, 0);
      flagGroup.add(stripe);
    }
    this.group.add(flagGroup);

    this.nav.blockRect(-4, -4, 2.25, 0.8);
    this.nav.blockRect(-4, 2, 1.2, 0.8);
    this.nav.blockRect(6, -5, 3.25, 2.75);
    this.nav.blockRect(-6.6, -10.3, 1.7, 0.45);
    this.nav.blockRect(0, 5, 1.8, 0.35);
    this.nav.blockRect(3.5, 7.2, 1.35, 0.35);
    this.nav.blockRect(-1.5, 3.2, 0.1, 0.1);
    this.nav.blockRect(1.5, 3.2, 0.1, 0.1);
    this.nav.blockRect(5.15, -10.5, 1.45, 0.3);
    this.nav.blockRect(-7.8, 6.6, 0.85, 0.45);
    this.nav.blockRect(-8.6, 9.0, 0.25, 0.25);
    this.nav.clearRect(0, 9, 0.8, 0.8);
    this.nav.clearRect(-4, -4 + 1.2, 0.5, 0.5);
    this.nav.clearRect(6, -5 + 1.5, 0.6, 0.6);

    // 5. Build NPCs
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
        interactionPoint: new THREE.Vector3(
          this.group.position.x + npcDef.relativePosition.x,
          0,
          this.group.position.z + npcDef.relativePosition.z + 1.2
        ),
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
        interactionPoint: new THREE.Vector3(
          this.group.position.x + station.relativePosition.x,
          0,
          this.group.position.z + station.relativePosition.z
        ),
      });
    }
  }

  public update(delta: number, time: number): void {
    for (const npc of this.npcs) {
      npc.update(delta, time);
    }
  }
}
