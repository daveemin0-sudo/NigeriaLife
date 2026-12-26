import * as THREE from 'three';
import type { InteriorDefinition } from '../InteriorTypes';
import { InteriorPrefabs } from '../InteriorPrefabs';
import { InteriorNPCMesh } from '../InteriorNPCMesh';
import type { InteractiveObject } from '../../world/World';
import { NavGrid } from '../../interactions/NavGrid';
import { Kit, M, signMesh, type SignStyle } from '../airport/TerminalKit';
import { MallCrowd, MallPlayer } from '../mall/MallCrowd';
import { addSeats, type Seat } from '../places/PlaceSeats';
import type { PlaceInterior } from '../places/PlaceInterior';
import { PlaceActions, type PlaceHost } from '../../destinations/PlaceActions';
import { Greeters, Talk, sir } from '../../interactions/Talk';

export class BankInterior {
  public group: THREE.Group;
  public interactiveList: InteractiveObject[] = [];
  public npcs: InteriorNPCMesh[] = [];
  public def: InteriorDefinition;
  public nav: NavGrid;

  constructor() {
    this.group = new THREE.Group();
    // Isolated coordinate area for the bank interior
    const origin = new THREE.Vector3(260, 0, 140);
    this.group.position.copy(origin);

    this.def = {
      id: 'interior_bank',
      name: 'Eko Commercial Bank & Wealth Hub',
      type: 'bank',
      tier: 'tier3_simulated',
      districtName: 'Broad Street Commercial Core',
      streetBuildingId: 'lagos-bank',
      streetEntrance: new THREE.Vector3(8.5, 0, -22), // Outside door coordinate
      streetExitRotation: 0,
      interiorOrigin: origin,
      playerSpawnOffset: new THREE.Vector3(0, 0, 9),
      exitDoorOffset: new THREE.Vector3(0, 0, 11),
      cameraOffset: new THREE.Vector3(0, 14, 18),
      ambientLightColor: 0xfef3c7,
      ambientLightIntensity: 1.25,
      rooms: [
        {
          id: 'bank_banking_hall',
          name: 'Main Banking Hall & Wealth Management',
          size: { width: 24, length: 22, height: 4.5 },
          centerOffset: new THREE.Vector3(0, 0, 0),
          floorColor: 0xf1f5f9, // Polished granite flooring
          wallColor: 0x0f172a,  // Corporate obsidian & gold trim
        },
      ],
      stations: [
        {
          id: 'bank_atm_station',
          name: '24/7 Fast ATM Terminal',
          category: 'ATM Banking',
          description: 'Instant cash dispenser and automated note validator.',
          relativePosition: new THREE.Vector3(-7, 0, 2),
          actions: [
            {
              id: 'bank_atm_quick_withdraw',
              label: '🏧 Withdraw ₦10,000 Cash from Bank Balance',
              description: 'Dispenses pristine crisp polymer notes directly into your wallet.',
              rewardCash: 10000,
              dialogueResponse: '🏧 *Whirring sound of cash dispenser* ₦10,000 dispensed! Thank you for banking with Eko Commercial Bank.',
            },
            {
              id: 'bank_atm_deposit',
              label: '💵 Deposit ₦5,000 Cash into Savings Balance',
              description: 'Insert cash into envelope slot to credit your bank account.',
              cost: 5000,
              dialogueResponse: '💵 Note validator accepted ₦5,000 deposit. Bank account balance credited successfully!',
            },
          ],
        },
        {
          id: 'bank_teller_station',
          name: 'Teller Counter #1 - Cash Services',
          category: 'Teller Desk',
          description: 'Dedicated cashier window for bulk cash processing and foreign currency exchange.',
          relativePosition: new THREE.Vector3(0, 0, -6),
          actions: [
            {
              id: 'bank_teller_exchange',
              label: '💱 Foreign Remittance & Diaspora Wire Pickup (₦25,000)',
              description: 'Claim incoming western union / wire transfer from abroad.',
              rewardCash: 25000,
              rewardCred: 15,
              dialogueResponse: '💱 Teller Ngozi: "Wire verification confirmed! ₦25,000 cash paid over the counter. Have a wonderful day!"',
            },
          ],
        },
        {
          id: 'bank_manager_desk',
          name: 'Branch Manager - Executive Loan & SME Suite',
          category: 'Commercial Loans',
          description: 'Consultation with the branch manager for capital financing and investment assets.',
          relativePosition: new THREE.Vector3(7, 0, -5),
          actions: [
            {
              id: 'bank_apply_sme_loan',
              label: '💼 Apply for Lagos SME Business Loan (+₦50,000 Capital)',
              description: 'Approved commercial credit facility for purchasing inventory, tools, or real estate.',
              rewardCash: 50000,
              rewardCred: 30,
              dialogueResponse: '💼 Manager Bankole: "Congratulations! Your business proposal and street credit check out. ₦50,000 business loan disbursed into your account!"',
            },
            {
              id: 'bank_open_premium_account',
              label: '📈 Open High-Yield Platinum Savings Account (₦10,000)',
              description: 'Upgrades bank standing and unlocks exclusive financial services.',
              cost: 10000,
              rewardCred: 25,
              itemReward: {
                id: 'platinum_debit_card',
                name: 'Eko Platinum Mastercard',
                category: 'luxury',
                icon: '💳',
                description: 'Prestige black obsidian bank card with zero ATM fees across Nigeria.',
                price: 10000,
                usable: false,
              },
              dialogueResponse: '💳 Manager Bankole: "Welcome to Eko Platinum Wealth! Here is your Black Titanium card. Your daily transaction limits have been quadrupled!"',
            },
          ],
        },
      ],
      npcs: [
        {
          id: 'npc_bank_security',
          name: 'Officer Musa',
          role: 'Security',
          title: 'Head of Bank Security',
          relativePosition: new THREE.Vector3(-2, 0, 7),
          rotationY: Math.PI,
          outfitColor: 0x1e293b, // Dark security uniform
          dialogueGreeting: 'Welcome to Eko Bank Sah! Please walk through the metal detector. Keep all mobile phones on silent.',
          actions: [],
        },
        {
          id: 'npc_bank_teller',
          name: 'Ngozi',
          role: 'Teller',
          title: 'Senior Cashier & Teller',
          relativePosition: new THREE.Vector3(0, 0, -6.85),
          rotationY: 0,
          outfitColor: 0x0284c7, // Corporate bank blue blazer
          dialogueGreeting: 'Good day! How may I assist your deposits or withdrawals today?',
          actions: [],
        },
        {
          id: 'npc_bank_teller_2',
          name: 'Chiamaka',
          role: 'Teller',
          title: 'Teller · Counter 1',
          relativePosition: new THREE.Vector3(-3, 0, -6.85),
          rotationY: 0,
          outfitColor: 0x0284c7,
          dialogueGreeting: 'Good day! Deposit or withdrawal?',
          actions: [],
        },
        {
          id: 'npc_bank_teller_3',
          name: 'Ibrahim',
          role: 'Teller',
          title: 'Teller · Counter 3',
          relativePosition: new THREE.Vector3(3, 0, -6.85),
          rotationY: 0,
          outfitColor: 0x0284c7,
          hasTie: true,
          dialogueGreeting: 'Next customer, please!',
          actions: [],
        },
        {
          id: 'npc_bank_service',
          name: 'Mrs Adeola',
          role: 'Customer service',
          title: 'Customer Service Officer',
          relativePosition: new THREE.Vector3(-8.6, 0, -5.85),
          rotationY: 0,
          outfitColor: 0x0f172a,
          dialogueGreeting: 'Good day! Account opening, BVN, ATM cards: sit down, let me help you.',
          actions: [],
        },
        {
          id: 'npc_bank_manager',
          name: 'Mr. Bankole',
          role: 'Bank_Manager',
          title: 'Branch Director',
          relativePosition: new THREE.Vector3(7, 0, -6.2),
          rotationY: 0,
          outfitColor: 0x09090b, // Tailored 3-piece business suit
          hasTie: true,
          dialogueGreeting: 'Good day esteemed client! Looking to expand your businesses or secure enterprise loans?',
          actions: [],
        },
      ],
    };

    this.nav = new NavGrid(origin, 24, 22);
    // The room itself is built the first time it is needed (see ensureBuilt)
    this.greeters = new Greeters([
      { id: 'bank_teller_station', x: 0, z: -4.9, radius: 1.1, open: (host: PlaceHost) => host.ask({
        who: 'Ngozi', role: 'Teller · Counter 2', text: `Good day, ${sir()}! Welcome to Eko Commercial Bank. How may I help you today? Deposit, withdrawal or a transfer from abroad?`,
        choices: [
          { label: 'Deposit or withdraw cash over the counter', note: 'Your account', pick: () => Talk.cashScreen() },
          { label: 'Pick up a transfer from abroad', note: 'Once a day', pick: () => Talk.useCard('bank_teller_station') },
          { label: 'Ask about opening an account', note: 'Customer service', pick: () => host.say('"Mrs Adeola at customer service will open it for you: bring your ID and BVN."', 'info') },
        ],
      }) },
      { id: 'bank_manager_desk', x: 7, z: -3.3, radius: 1.0, open: (host: PlaceHost) => host.ask({
        who: 'Mr. Bankole', role: 'Branch Manager', text: `Good day, ${sir()}, sit down. What can the bank do for your business today?`,
        choices: [
          { label: 'Talk about a loan or a premium account', note: 'The manager\'s desk', pick: () => Talk.useCard('bank_manager_desk') },
        ],
      }) },
    ], this.group.position);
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

  private greeters: Greeters;

  private build3DInterior(): void {
    // 1. The hall: polished stone underfoot, wood-panelled walls, light from fittings out of sight
    const room = InteriorPrefabs.createRoom(24, 22, 4.5, 0xf1f5f9, 0x1e293b);
    this.group.add(room);
    const floor = room.getObjectByName('interior_floor_mesh') as THREE.Mesh | undefined;
    if (floor) {
      const uv = (floor.geometry as THREE.BufferGeometry).getAttribute('uv') as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * 24) / 2.4, (uv.getY(i) * 22) / 2.4);
      uv.needsUpdate = true;
      floor.material = M.floor;
    }
    for (const [x, z] of [[0, -4], [-6, 4], [6, 4]] as const) {
      const light = new THREE.PointLight(0xfff1d6, 1.6, 16, 1.2);
      light.position.set(x, 4.0, z);
      this.group.add(light);
    }

    // 2. The exit door
    const exitDoor = InteriorPrefabs.createExitDoor(new THREE.Vector3(0, 0, 11), Math.PI);
    this.group.add(exitDoor);
    this.interactiveList.push({
      mesh: exitDoor,
      id: 'interior_exit_door',
      name: 'Bank Main Exit Door',
      category: 'Exit to Street',
      description: 'Through the security doors and out to Broad Street.',
      interactionPoint: new THREE.Vector3(this.group.position.x, 0, this.group.position.z + 10),
    });

    const k = new Kit();
    const signs = new THREE.Group();
    signs.name = 'bank signs';
    const sign = (lines: string[], w: number, h: number, x: number, y: number, z: number, yaw = 0, style: SignStyle = { bg: '#0f172a', fg: '#facc15', density: 130 }) => {
      const s = signMesh(lines, w, h, style);
      s.position.set(x, y, z);
      s.rotation.y = yaw;
      signs.add(s);
    };

    // 3. The security doors: a glass capsule one person passes at a time, the guard beside it
    for (const side of [-1, 1]) {
      k.box(M.glass, 0.04, 2.3, 1.2, side * 0.55, 0, 7.5);
      k.box(M.metalDark, 0.08, 2.4, 0.08, side * 0.55, 0, 6.9).box(M.metalDark, 0.08, 2.4, 0.08, side * 0.55, 0, 8.1);
    }
    k.cyl(M.metalDark, 0.75, 0.75, 0.14, 0, 2.3, 7.5, 20);
    k.box(new THREE.MeshBasicMaterial({ color: 0x22c55e }), 0.12, 0.06, 0.04, 0, 2.2, 8.1);
    for (const side of [-1, 1]) {
      k.box(M.glass, 3.6, 2.4, 0.04, side * 2.6, 0, 7.5);
      k.box(M.metalDark, 3.6, 0.1, 0.1, side * 2.6, 2.4, 7.5);
    }
    this.nav.blockRect(-2.6, 7.5, 2.05, 0.1);
    this.nav.blockRect(2.6, 7.5, 2.05, 0.1);
    this.nav.blockRect(-0.6, 7.5, 0.06, 0.6);
    this.nav.blockRect(0.6, 7.5, 0.06, 0.6);

    // 4. The teller line: a long counter under bulletproof glass, three windows, the tellers' desks behind
    k.soft(M.woodDark, 8.8, 1.05, 0.8, 0, 0, -6, 0.04);
    k.box(M.floorDark, 8.9, 0.05, 0.9, 0, 1.05, -6);
    k.box(M.glass, 8.8, 1.35, 0.03, 0, 1.1, -6.3);
    for (const x of [-1.5, 1.5]) k.box(M.metalDark, 0.06, 1.4, 0.06, x, 1.1, -6.3);
    for (const [i, x] of [-3, 0, 3].entries()) {
      k.box(M.metalDark, 0.5, 0.04, 0.3, x, 1.1, -5.85);
      k.box(M.screen, 0.45, 0.32, 0.04, x - 0.3, 1.1, -6.6, Math.PI);
      k.box(M.solid, 0.18, 0.12, 0.2, x + 0.35, 1.1, -6.6);
      sign([`${i + 1}`], 0.35, 0.35, x, 2.65, -6.32, 0, { bg: '#0f172a', fg: '#facc15', density: 200 });
      k.box(M.wood, 1.6, 0.05, 0.7, x, 0.74, -7.6);
      k.box(M.metalDark, 1.5, 0.72, 0.62, x, 0, -7.6);
    }
    this.nav.blockRect(0, -6, 4.45, 0.45);
    this.nav.blockRect(0, -7.6, 4.0, 0.36);
    // The queue: brass posts and a red rope, the ticket machine and the board calling numbers
    for (let i = 0; i < 6; i++) {
      const x = -2.5 + i;
      k.cyl(M.yellow, 0.04, 0.05, 1.0, x, 0, -3.2, 10).cyl(M.yellow, 0.16, 0.17, 0.03, x, 0, -3.2, 14);
      if (i < 5) k.box(M.red, 0.96, 0.04, 0.04, x + 0.5, 0.88, -3.2);
    }
    this.nav.blockRect(0, -3.2, 2.55, 0.08);
    k.soft(M.solid, 0.6, 1.3, 0.45, 5.6, 0, 3.4, 0.05).box(M.screen, 0.4, 0.3, 0.03, 5.6, 1.0, 3.18);
    this.nav.blockRect(5.6, 3.4, 0.35, 0.3);
    sign(['NOW SERVING', 'A-023 → Counter 2 · A-024 → Counter 1'], 3.4, 0.7, 0, 3.15, -6.33, 0, { bg: '#111827', fg: '#22c55e', density: 140 });

    // 5. The back wall: wood panels, the bank's name, the flag, the clocks and today's rates
    k.box(M.wood, 23.6, 2.6, 0.06, 0, 0.6, -10.9);
    sign(['EKO COMMERCIAL BANK', 'Broad Street Branch'], 6.5, 0.9, 0, 3.6, -10.84, 0, { bg: '#0f172a', fg: '#facc15', density: 120, accent: '#d4af37' });
    for (let f = 0; f < 3; f++) k.box(f === 1 ? M.solid : M.green, 0.6, 1.2, 0.04, -5.6 + f * 0.6, 2.4, -10.84);
    for (const [i, city] of ['LAGOS', 'LONDON', 'NEW YORK'].entries()) {
      k.cyl(M.solid, 0.28, 0.28, 0.04, 3.6 + i * 0.9, 2.9, -10.85, 20, Math.PI / 2);
      sign([city], 0.7, 0.16, 3.6 + i * 0.9, 2.45, -10.84, 0, { bg: '#1e293b', fg: '#ffffff', density: 200 });
    }
    sign(['TODAY\'S RATES', 'USD ₦1,550 · GBP ₦1,960 · EUR ₦1,690'], 3.2, 0.7, -8.5, 1.7, -10.84, 0, { bg: '#0f172a', fg: '#ffffff', density: 140 });
    // The vault door in the corner
    k.cyl(new THREE.MeshStandardMaterial({ color: 0xb8860b, metalness: 0.9, roughness: 0.25 }), 1.1, 1.1, 0.25, -9.5, 2.0, -10.8, 28, Math.PI / 2);
    for (let i = 0; i < 4; i++) k.box(M.steel, 0.9, 0.08, 0.08, -9.5, 2.0, -10.6, (i * Math.PI) / 4);

    // 6. The ATMs, along the left wall, lit
    for (const z of [2, -1]) {
      k.box(M.metal, 0.75, 1.75, 0.7, -11.5, 0, z, Math.PI / 2);
      k.box(M.screen, 0.02, 0.32, 0.4, -11.13, 1.15, z);
      k.box(new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.4 }), 0.03, 0.4, 0.7, -11.12, 1.5, z);
      this.nav.blockRect(-11.5, z, 0.45, 0.45);
    }
    sign(['ATM GALLERY · 24 HOURS'], 2.6, 0.45, -11.94, 2.5, 0.5, Math.PI / 2);

    // 7. Customer service desks on the left: account opening, BVN, cards
    for (const x of [-8.6, -5.8]) {
      k.soft(M.solid, 2.0, 0.78, 0.8, x, 0, -5.0, 0.05).box(M.screen, 0.45, 0.3, 0.03, x + 0.3, 0.78, -5.3, Math.PI);
      k.soft(M.leather, 0.48, 0.07, 0.46, x, 0.4, -3.9, 0.05).box(M.leather, 0.46, 0.45, 0.05, x, 0.46, -3.68);
      this.nav.blockRect(x, -5.0, 1.05, 0.45);
    }
    sign(['CUSTOMER SERVICE', 'Accounts · BVN · Cards'], 3.6, 0.6, -7.2, 2.9, -10.84);

    // 8. The manager's office: glass on two sides, his desk, chairs for the client, a sofa
    k.box(M.glass, 0.04, 2.6, 8.4, 4.6, 0, -6.8);
    k.box(M.glass, 3.8, 2.6, 0.04, 6.5, 0, -2.6).box(M.glass, 2.1, 2.6, 0.04, 10.85, 0, -2.6);
    for (const x of [4.6, 8.4, 9.8]) k.box(M.metalDark, 0.07, 2.7, 0.07, x, 0, -2.6);
    this.nav.blockRect(4.6, -6.8, 0.06, 4.2);
    this.nav.blockRect(6.5, -2.6, 1.9, 0.06);
    this.nav.blockRect(10.85, -2.6, 1.05, 0.06);
    k.box(M.woodDark, 2.2, 0.06, 0.95, 7, 0.75, -5.2).box(M.woodDark, 2.1, 0.74, 0.85, 7, 0, -5.2);
    k.box(M.screen, 0.5, 0.33, 0.03, 6.6, 0.81, -5.5).box(M.solid, 0.25, 0.02, 0.32, 7.5, 0.81, -5.1);
    this.nav.blockRect(7, -5.2, 1.1, 0.5);
    k.soft(M.leather, 0.6, 0.1, 0.55, 7, 0.45, -6.3, 0.06).box(M.leather, 0.6, 0.75, 0.08, 7, 0.5, -6.62);
    for (const x of [6.45, 7.55]) {
      k.soft(M.leatherTan, 0.5, 0.08, 0.48, x, 0.42, -4.2, 0.05).box(M.leatherTan, 0.48, 0.48, 0.06, x, 0.48, -3.97);
      this.nav.blockRect(x, -4.2, 0.24, 0.24);
    }
    k.soft(M.leather, 2.2, 0.42, 0.85, 10.6, 0, -9.8, 0.08).box(M.leather, 2.2, 0.45, 0.2, 10.6, 0.42, -10.15);
    this.nav.blockRect(10.6, -9.8, 1.1, 0.45);
    sign(['BRANCH MANAGER'], 2, 0.4, 6.5, 2.85, -2.62, 0, { bg: '#0f172a', fg: '#ffffff', density: 160 });

    // 9. The waiting benches facing the tellers, padded, each place sat on
    const seats: Seat[] = [];
    for (const z of [1.3, 2.9]) {
      k.soft(M.leather, 6.0, 0.12, 0.55, 0, 0.36, z, 0.05).box(M.leather, 6.0, 0.5, 0.08, 0, 0.45, z + 0.27, 0, 0.1);
      for (const x of [-2.8, 0, 2.8]) k.box(M.chrome, 0.06, 0.36, 0.5, x, 0, z);
      this.nav.blockRect(0, z + 0.05, 3.0, 0.32);
      for (let i = 0; i < 8; i++) seats.push({ x: -2.6 + i * 0.74, z, yaw: Math.PI, top: 0.48, group: `bench_${z}` });
    }

    // 10. Plants by the door
    for (const x of [-9.5, 9.5]) {
      k.cyl(M.plantPot, 0.3, 0.24, 0.55, x, 0, 9.4, 14);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        k.box(i % 2 ? M.leafLight : M.leaf, 0.12, 0.9, 0.45, x + Math.sin(a) * 0.2, 0.55, 9.4 + Math.cos(a) * 0.2, a, 0.6);
      }
      this.nav.blockRect(x, 9.4, 0.35, 0.35);
    }
    this.group.add(k.build('bank hall'), signs);
    this.nav.clearRect(0, 9, 0.8, 0.8);
    this.nav.clearRect(0, 7.5, 0.45, 0.5);

    // 11. Its people
    for (const npcDef of this.def.npcs) {
      const npcMesh = new InteriorNPCMesh(npcDef);
      this.npcs.push(npcMesh);
      this.group.add(npcMesh.group);
      const ahead = this.group.position.clone().add(npcDef.relativePosition).add(new THREE.Vector3(Math.sin(npcDef.rotationY) * 1.2, 0, Math.cos(npcDef.rotationY) * 1.2));
      this.interactiveList.push({
        mesh: npcMesh.group,
        id: `interior_npc_${npcDef.id}`,
        name: `${npcDef.name} (${npcDef.title})`,
        category: 'Bank Staff',
        description: npcDef.dialogueGreeting,
        interactionPoint: this.nav.closestFree(ahead),
      });
    }

    // 12. The stations, stood at from the floor in front of each
    const STAND: Record<string, [number, number]> = { bank_teller_station: [0, -4.9], bank_atm_station: [-10.5, 2], bank_manager_desk: [7, -3.3] };
    for (const station of this.def.stations) {
      const [sx, sz] = STAND[station.id] ?? [station.relativePosition.x, station.relativePosition.z];
      const marker = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.6, 1.2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
      marker.position.set(station.relativePosition.x, 0.8, station.relativePosition.z);
      this.group.add(marker);
      this.interactiveList.push({
        mesh: marker,
        id: station.id,
        name: station.name,
        category: station.category,
        description: station.description,
        interactionPoint: new THREE.Vector3(this.group.position.x + sx, 0, this.group.position.z + sz),
      });
    }

    // 13. Sitting on the benches; customers queuing, waiting, at the ATMs
    const self = this;
    const asRoom = {
      spec: { key: 'bank' },
      group: this.group,
      interactiveList: this.interactiveList,
      nav: this.nav,
      at: (x: number, z: number) => new THREE.Vector3(self.group.position.x + x, 0, self.group.position.z + z),
      addCard(card: { id: string; name: string; description: string; at: [number, number]; stand: [number, number]; label: () => string; run: (host: PlaceHost) => void }) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.6, 1.2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
        m.position.set(card.at[0], 0.8, card.at[1]);
        self.group.add(m);
        self.interactiveList.push({ mesh: m, id: card.id, name: card.name, category: self.def.name, description: card.description, interactionPoint: this.at(card.stand[0], card.stand[1]) });
        PlaceActions.register(card.id, { label: card.label, run: card.run });
      },
    };
    const crowdSeats = seats.filter((_, i) => i % 3 !== 1);
    addSeats(asRoom as unknown as PlaceInterior, seats.filter((s) => !crowdSeats.includes(s)), { name: '🪑 Waiting bench', description: 'Sit and wait for your number.' });
    this.crowd = new MallCrowd({
      nodes: [[0, 9.6], [0, 6.0], [-4.6, 4.8], [4.6, 4.8], [-4.6, -4.2], [3.7, -4.2], [-9.4, 0.5], [-7.2, -3.2]],
      links: [[0, 1], [1, 2], [1, 3], [2, 4], [3, 5], [4, 5], [2, 6], [4, 7], [6, 7]],
      doors: [0],
      spots: [
        { x: -3, z: -5.0, yaw: Math.PI, group: 'shop', till: [-3, -4.1], stay: [6, 10], mode: 'talk', node: 4 },
        { x: 3, z: -5.0, yaw: Math.PI, group: 'shop', till: [3, -4.1], stay: [6, 10], mode: 'talk', node: 5 },
        { x: 5.6, z: 4.0, yaw: Math.PI, group: 'shop', stay: [3, 5] },
        { x: -10.4, z: 2, yaw: -Math.PI / 2, group: 'mall', stay: [5, 9] },
        { x: -10.4, z: -1, yaw: -Math.PI / 2, group: 'mall', stay: [5, 9] },
        { x: -8.6, z: -3.85, yaw: Math.PI, group: 'mall', stay: [8, 14], mode: 'talk' },
      ],
      seats: crowdSeats.map((s) => ({ x: s.x, z: s.z, yaw: s.yaw, y: 0 })),
      shoppers: 3,
      walkers: 2,
      playerAt: () => MallPlayer.at(),
      origin: this.group.position,
    });
    this.group.add(this.crowd.group);
  }

  private crowd: MallCrowd | null = null;

  /** The customers as bodies the player cannot walk through (world coordinates) */
  public peopleNear(x: number, z: number, range: number, out: Array<{ x: number; z: number; r: number }>): void {
    if (!this.crowd) return;
    const o = this.group.position;
    const from = out.length;
    this.crowd.peopleNear(x - o.x, z - o.z, range, out);
    for (let i = from; i < out.length; i++) {
      out[i].x += o.x;
      out[i].z += o.z;
    }
  }

  public update(delta: number, time: number): void {
    for (const npc of this.npcs) {
      npc.update(delta, time);
    }
    this.crowd?.update(delta);
    this.greeters.tick(delta);
  }
}
