import { dado } from '../real/Dado';
import { Fitting, assemble, type Put } from '../real/RoomKit';
import { buildRealFurniture } from '../../housing/real/RealFurniture';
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
          gender: 'male',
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
          gender: 'female',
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

  private readonly fitting = new Fitting(() => this.group, furnishBank);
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

  private greeters: Greeters;

  private build3DInterior(): void {
    // 1. The hall: polished stone underfoot, wood-panelled walls, light from fittings out of sight
    const room = InteriorPrefabs.createRoom(24, 22, 4.5, 0xf1f5f9, 0xd9d3c6, { band: false });
    this.group.add(room);
    const floor = room.getObjectByName('interior_floor_mesh') as THREE.Mesh | undefined;
    if (floor) {
      const uv = (floor.geometry as THREE.BufferGeometry).getAttribute('uv') as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * 24) / 2.4, (uv.getY(i) * 22) / 2.4);
      uv.needsUpdate = true;
      floor.material = M.floor;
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
    for (const [i, x] of [-3, 0, 3].entries()) {
      sign([`${i + 1}`], 0.35, 0.35, x, 2.65, -6.32, 0, { bg: '#0f172a', fg: '#facc15', density: 200 });
    }
    this.nav.blockRect(0, -6, 4.45, 0.45);
    this.nav.blockRect(0, -7.6, 4.0, 0.36);
    // The queue: brass posts and a red rope, the ticket machine and the board calling numbers
    this.nav.blockRect(0, -3.2, 2.55, 0.08);
    this.nav.blockRect(5.6, 3.4, 0.35, 0.3);
    sign(['NOW SERVING', 'A-023 → Counter 2 · A-024 → Counter 1'], 2.3, 0.5, 1.5, 2.84, -6.33, 0, { bg: '#111827', fg: '#22c55e', density: 180 });
    // (the bank's name stands on the line's steel, before the screen and the windows' numbers and not behind them)
    for (const x of [-2.2, 2.2]) k.box(M.metalDark, 0.05, 0.9, 0.04, x, 2.5, -6.36);

    // 5. The back wall: wood panels, the bank's name, the flag, the clocks and today's rates
    this.group.add(dado(11.8, 10.8, { from: [104, 66, 40], to: [92, 57, 34], grout: '#3a2416', tile: 0.9, height: 1.8, door: 0.9 }));
    // (the wall's face is at -10.8: hung any further back, they were inside it)
    sign(['EKO COMMERCIAL BANK', 'Broad Street Branch'], 5.6, 0.8, 0, 3.6, -6.33, 0, { bg: '#0f172a', fg: '#facc15', density: 120, accent: '#d4af37' });
    for (const [i, city] of ['LAGOS', 'LONDON', 'NEW YORK'].entries()) {
      sign([city], 0.7, 0.16, 2.6 + i * 0.8, 2.48, -10.77, 0, { bg: '#1e293b', fg: '#ffffff', density: 200 });
    }
    sign(['TODAY\'S RATES', 'USD ₦1,550 · GBP ₦1,960 · EUR ₦1,690'], 3.2, 0.64, -6.9, 2.2, -10.77, 0, { bg: '#0f172a', fg: '#ffffff', density: 140 });
    // The vault door in the corner
    // 6. The ATMs, along the left wall, lit
    for (const z of [2, -1]) {
      this.nav.blockRect(-11.5, z, 0.45, 0.45);
    }
    sign(['ATM GALLERY · 24 HOURS'], 2.6, 0.45, -11.77, 2.5, 0.5, Math.PI / 2);

    // 7. Customer service desks on the left: account opening, BVN, cards
    for (const x of [-8.6, -5.8]) {
      this.nav.blockRect(x, -5.0, 1.05, 0.45);
    }
    this.nav.blockRect(-9.15, -3.85, 0.3, 0.3);
    this.nav.blockRect(-5.8, -4.2, 0.3, 0.3);
    sign(['CUSTOMER SERVICE', 'Accounts · BVN · Cards'], 3.6, 0.6, -6.9, 2.95, -10.77);

    // 8. The manager's office: glass on two sides, his desk, chairs for the client, a sofa
    k.box(M.glass, 0.04, 2.6, 8.4, 4.6, 0, -6.8);
    k.box(M.glass, 3.8, 2.6, 0.04, 6.5, 0, -2.6).box(M.glass, 2.1, 2.6, 0.04, 10.85, 0, -2.6);
    for (const x of [4.6, 8.4, 9.8]) k.box(M.metalDark, 0.07, 2.7, 0.07, x, 0, -2.6);
    this.nav.blockRect(4.6, -6.8, 0.06, 4.2);
    this.nav.blockRect(6.5, -2.6, 1.9, 0.06);
    this.nav.blockRect(10.85, -2.6, 1.05, 0.06);
    this.nav.blockRect(7, -5.2, 1.1, 0.5);
    for (const x of [6.45, 7.55]) {
      this.nav.blockRect(x, -4.1, 0.28, 0.28);
    }
    this.nav.blockRect(10.4, -10.25, 1.15, 0.45);
    this.nav.blockRect(5.45, -10.45, 0.5, 0.33);
    sign(['BRANCH MANAGER'], 2, 0.4, 6.5, 2.85, -2.62, 0, { bg: '#0f172a', fg: '#ffffff', density: 160 });

    // 9. The waiting benches facing the tellers, padded, each place sat on
    const seats: Seat[] = [];
    for (const z of [1.3, 2.9]) {
      this.nav.blockRect(0, z + 0.05, 3.0, 0.32);
      for (let i = 0; i < 8; i++) seats.push({ x: -2.6 + i * 0.74, z, yaw: Math.PI, top: 0.48, group: `bench_${z}` });
    }

    // 10. Plants by the door
    for (const x of [-9.5, 9.5]) {
      const plant = buildRealFurniture('pachira_aquatica');
      if (plant) { plant.position.set(x, 0, 9.4); this.group.add(plant); }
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
      emptyHanded: true,
      nodes: [[0, 9.6], [0, 6.0], [-4.6, 4.8], [4.6, 4.8], [-4.6, -4.2], [3.7, -4.2], [-9.4, 0.5], [-7.2, -2.9]],
      links: [[0, 1], [1, 2], [1, 3], [2, 4], [3, 5], [4, 5], [2, 6], [4, 7], [6, 7]],
      doors: [0],
      spots: [
        { x: -3, z: -5.0, yaw: Math.PI, group: 'shop', till: [-3, -4.1], stay: [6, 10], mode: 'talk', node: 4 },
        { x: 3, z: -5.0, yaw: Math.PI, group: 'shop', till: [3, -4.1], stay: [6, 10], mode: 'talk', node: 5 },
        { x: 5.6, z: 4.0, yaw: Math.PI, group: 'shop', stay: [3, 5] },
        { x: -10.4, z: 2, yaw: -Math.PI / 2, group: 'mall', stay: [5, 9] },
        { x: -10.4, z: -1, yaw: -Math.PI / 2, group: 'mall', stay: [5, 9] },
        { x: -8.2, z: -4.05, yaw: Math.PI - 0.2, group: 'mall', stay: [8, 14], mode: 'talk' },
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
}const S = Math.PI / 2;
/** The bank's furniture (tools/rooms/rooms.mjs): the tellers' line, desks, seats, the queue's posts, cash machines, the vault */
function furnishBank(parts: Map<string, THREE.BufferGeometry>): THREE.Object3D[] {
  const low: Put[] = [
    ['padseats', 0, 1.3, 0], ['padseats', 0, 2.9, 0], ['ticket', 5.6, 3.4],
    ...[0, 1, 2, 3, 4, 5].map((i): Put => ['queue', -2.5 + i, -3.2]), ...[0, 1, 2, 3, 4].map((i): Put => ['belt', -2 + i, -3.2, 0, 0, [0.333, 1, 1]]),
    ...[-3, 0, 3].flatMap((x): Put[] => [['tellerdesk', x, -7.6], ['computer', x - 0.15, -7.65, Math.PI, 0.78]]),
    ...[-8.6, -5.8].flatMap((x): Put[] => [['desk', x, -5.0], ['computer', x + 0.4, -4.95, 0, 0.768], ['papers', x - 0.55, -4.95, 0.1, 0.768, [1, 0.6, 1]], ['pens', x - 0.1, -4.85, 0, 0.768], ['officechair', x < -7 ? -9.15 : x, x < -7 ? -3.85 : -4.2, x < -7 ? Math.PI - 0.5 : Math.PI]]),
    ['desk', 7, -5.2, 0, 0, [1.15, 1, 1.12]], ['computer', 6.45, -5.15, 0, 0.768], ['papers', 7.6, -5.2, 0.2, 0.768, [1, 0.5, 1]], ['pens', 7.2, -5.0, 0, 0.768], ['phone', 7.25, -5.35, Math.PI, 0.768],
    ['officechair', 7.9, -6.35, 0.5], ['officechair', 6.45, -4.1, Math.PI], ['officechair', 7.55, -4.1, Math.PI], ['sofa', 10.4, -10.25], ['cabinet', 5.2, -10.45], ['cabinet', 5.7, -10.45],
  ];
  return [
    assemble(parts, 'bank floor', low), assemble(parts, 'tellers', [['teller', 0, -6]]),
    assemble(parts, 'cash machines', [['atm', -11.45, 2, S], ['atm', -11.45, -1, S]]),
    assemble(parts, 'back wall', [['vault', -10.35, -10.87, 0, 2.0], ['flag', -4.6, -10.4], ['flag', 1.3, -10.4], ...[0, 1, 2].map((i): Put => ['clock', 2.6 + i * 0.8, -10.8, 0, 2.84, 1.15])]),
  ];
}


