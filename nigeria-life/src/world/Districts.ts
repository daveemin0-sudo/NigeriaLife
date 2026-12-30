import { CCHUB_AT, CCHUB_DOOR, UNILAG_AT, UNILAG_DOOR } from './mainland/MainlandLayout';
import * as THREE from 'three';
import { EKO_TOWER } from './south/SouthLayout';
import { AJAH_SITE } from './lekki/LekkiLayout';
import type { InteractiveObject } from './World';
import { createColorCanvasTexture } from '../utils/TextureUtils';
import { markStillGroup } from '../graphics/StillMatrices';
import { dressBuilding } from './FacadeKit';
import { Builder, signBoard } from './kit/ArchKit';
import { plantPalm, type TreeAt } from './kit/Trees';

export class Districts {
  public group: THREE.Group;
  public interactiveList: InteractiveObject[] = [];

  private animTime: number = 0;

  // Generator smoke
  private smokeParticles: THREE.Mesh[] = [];

  // Market stalls
  private marketStallUmbrellas: THREE.Mesh[] = [];
  private marketFabricRolls: THREE.Mesh[] = [];
  private cullZones: Array<{ group: THREE.Object3D; cx: number; cz: number; reach: number }> = [];
  private smokeTick = 0;

  public setNightLighting(period: string): void {
    const isNight = period === 'night';
    for (const umbrella of this.marketStallUmbrellas) {
      if (isNight) {
        umbrella.position.y = 1.6;
        umbrella.scale.set(0.18, 0.85, 0.18);
      } else {
        umbrella.position.y = 3.2;
        umbrella.scale.set(1, 1, 1);
      }
    }
    for (const fabric of this.marketFabricRolls) {
      fabric.visible = !isNight;
    }
  }

  constructor() {
    this.group = new THREE.Group();

    // 1. Build Victoria Island & Eko Atlantic Waterfront (South)
    this.buildVictoriaIsland();

    // 2. The phone plaza by Nnamdi Azikiwe Street
    this.buildPhonePlaza();

    // 3. The buka across the road from it
    this.buildIslandBuka();

    // 5. Build Yaba Tech Corridor & CcHub Innovation Hub (Central)
    this.buildYabaTechStrip();

    // 5b. Build University of Lagos (UNILAG) Akoka Campus & Senate Gates
    this.buildUnilagCampus();

    // 6, 7. The stadium and the airport are landmarks of their own now: see world/landmarks

    // 8. Build Ajah Peninsula Developing Residential Estate (Far East)
    this.buildAjahDevelopingEstate();

    // 9. Build Lagos Island CMS Marina & Balogun Fabric Market (Central South)
    this.buildMarinaBalogunMarket();

    // 10. Build General Hospital & Police Station Destinations
    this.buildGeneralHospital();
    this.buildPoliceStation();


    // 11. District Connecting Roads & Billboards
    this.buildDistrictBillboards();

    // Precompute bounding spheres for whole-group distance culling and mark static district groups still
    const box = new THREE.Box3();
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    const animated = new Set<THREE.Object3D>([
      ...this.smokeParticles,
      ...this.marketStallUmbrellas,
      ...this.marketFabricRolls,
    ]);
    for (const child of this.group.children) {
      box.setFromObject(child);
      if (!box.isEmpty()) {
        box.getCenter(center);
        box.getSize(size);
        this.cullZones.push({
          group: child,
          cx: center.x,
          cz: center.z,
          reach: Math.hypot(size.x, size.z) * 0.5,
        });
      }
      let hasAnimated = false;
      child.traverse((o) => { if (animated.has(o)) hasAnimated = true; });
      if (!hasAnimated) markStillGroup(child);
    }
  }

  // =========================================================================
  // 1. EKO ATLANTIC'S CORPORATE TOWER (over the creek: see south/)
  // =========================================================================
  private buildVictoriaIsland(): void {
    const viGroup = new THREE.Group();
    // Eko Atlantic High-Rise Glass Skyscraper, its front to Eko Boulevard on the north
    const towerGroup = new THREE.Group();
    viGroup.position.set(EKO_TOWER.x, 0, EKO_TOWER.z);
    viGroup.rotation.y = Math.PI / 2;

    const towerGeo = new THREE.BoxGeometry(16, 38, 16);
    const towerMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.15,
      metalness: 0.9,
    });
    const tower = new THREE.Mesh(towerGeo, towerMat);
    tower.position.y = 19;
    tower.castShadow = true;
    towerGroup.add(tower);

    // Vertical Blue LED strip accents
    for (let x of [-8.1, 8.1]) {
      const ledGeo = new THREE.BoxGeometry(0.25, 36, 0.4);
      const ledMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
      const led = new THREE.Mesh(ledGeo, ledMat);
      led.position.set(x, 19, 0);
      towerGroup.add(led);
    }

    // Helipad on rooftop
    const helipadGeo = new THREE.CylinderGeometry(5.5, 5.5, 0.4, 24);
    const helipadMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 });
    const helipad = new THREE.Mesh(helipadGeo, helipadMat);
    helipad.position.y = 38.2;
    towerGroup.add(helipad);
    dressBuilding(towerGroup, { style: 'office', facing: Math.PI / 2, floors: 11, accent: 0x3f4b55, trim: 0xc3cbd0, curtainWall: 6, glass: 0xb08a80, flatRoof: false, clear: [{ from: 0, to: 3.4, side: 'front', at: 0, half: 2 }] });

    // Helipad "H" letter mark
    const hGeo = new THREE.PlaneGeometry(3.5, 3.5);
    const hMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide });
    const hMesh = new THREE.Mesh(hGeo, hMat);
    hMesh.rotation.x = -Math.PI / 2;
    hMesh.position.y = 38.45;
    towerGroup.add(hMesh);

    viGroup.add(towerGroup);

    this.interactiveList.push({
      mesh: towerGroup,
      id: 'vi-tower',
      name: 'Eko Atlantic Corporate Tower',
      category: 'Eko Atlantic Landmark',
      description: 'Ultra-modern 30-floor glass monolith housing venture funds, crypto desks, and multinational oil firms.',
      interactionPoint: new THREE.Vector3(EKO_TOWER.x, 0, EKO_TOWER.z - 11),
    });

    this.group.add(viGroup);
  }

  // =========================================================================
  // 2. THE PHONE PLAZA ON NNAMDI AZIKIWE STREET (North: Z -60 to -140)
  // =========================================================================
  private buildPhonePlaza(): void {
    const cvGroup = new THREE.Group();
    cvGroup.position.set(0, 0, -95);

    // The plaza
    const plazaGroup = new THREE.Group();
    plazaGroup.position.set(22, 0, 0);

    const plazaGeo = new THREE.BoxGeometry(15, 9, 18);
    const plazaMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5 });
    const plaza = new THREE.Mesh(plazaGeo, plazaMat);
    plaza.position.y = 4.5;
    plazaGroup.add(plaza);

    // Colorful Tech Storefront signs (Yellow MTN, Red Airtel, Green Glo)
    const brandColors = [0xfacc15, 0xdc2626, 0x16a34a, 0x2563eb];
    for (let i = 0; i < 4; i++) {
      const bannerGeo = new THREE.BoxGeometry(0.3, 1.4, 3.6);
      const bannerMat = new THREE.MeshBasicMaterial({ color: brandColors[i] });
      const banner = new THREE.Mesh(bannerGeo, bannerMat);
      banner.position.set(-7.6, 6.8, -6 + i * 4);
      plazaGroup.add(banner);
    }
    dressBuilding(plazaGroup, { style: 'office', facing: -Math.PI / 2, floors: 3, accent: 0xdc2626, trim: 0x94a3b8, frontBays: 6, shopfronts: 5, clear: [{ from: 5.9, to: 7.7, side: 'front' }] });

    // Street Gadget Repair Kiosks & Umbrellas
    for (let k of [-5, 4]) {
      const umbrellaGeo = new THREE.ConeGeometry(2.2, 0.9, 8);
      const umbrellaMat = new THREE.MeshStandardMaterial({ color: 0xf97316 });
      const umbrella = new THREE.Mesh(umbrellaGeo, umbrellaMat);
      umbrella.position.set(-11, 2.9, k);
      plazaGroup.add(umbrella);

      const tableGeo = new THREE.BoxGeometry(1.8, 1.1, 1.4);
      const tableMat = new THREE.MeshStandardMaterial({ color: 0x475569 });
      const table = new THREE.Mesh(tableGeo, tableMat);
      table.position.set(-11, 0.55, k);
      plazaGroup.add(table);
    }

    // Soundproof Generator Set outside with exhaust pipe
    const genGeo = new THREE.BoxGeometry(2.4, 1.6, 1.8);
    const genMat = new THREE.MeshStandardMaterial({ color: 0x15803d });
    const gen = new THREE.Mesh(genGeo, genMat);
    gen.position.set(-9.5, 0.8, -10);
    plazaGroup.add(gen);

    // Exhaust pipe with smoke particle spawn
    const pipeGeo = new THREE.CylinderGeometry(0.08, 0.08, 1.2, 8);
    const pipe = new THREE.Mesh(pipeGeo, new THREE.MeshStandardMaterial({ color: 0x1f2937 }));
    pipe.position.set(-8.8, 1.8, -10);
    plazaGroup.add(pipe);

    // Visual smoke particles
    for (let s = 0; s < 3; s++) {
      const smokeGeo = new THREE.DodecahedronGeometry(0.18 + s * 0.08);
      const smokeMat = new THREE.MeshBasicMaterial({
        color: 0x64748b,
        transparent: true,
        opacity: 0.45 - s * 0.1,
      });
      const smoke = new THREE.Mesh(smokeGeo, smokeMat);
      smoke.position.set(-8.8, 2.3 + s * 0.35, -10);
      this.smokeParticles.push(smoke);
      plazaGroup.add(smoke);
    }

    cvGroup.add(plazaGroup);

    this.interactiveList.push({
      mesh: plazaGroup,
      id: 'phone-plaza',
      name: 'Azikiwe Phone Plaza',
      category: 'Electronics & Repairs',
      description: 'Three floors of phones on Lagos Island: repairs, power banks, chargers and laptop parts.',
      interactionPoint: new THREE.Vector3(12, 0, -95),
    });

    this.interactiveList.push({
      mesh: gen,
      id: 'nepa-generator',
      name: 'Tiger "I Pass My Neighbor" Generator & Fuel Keg',
      category: 'Essential Power & Backup',
      description: 'When NEPA takes light at the plaza, pull the starter cord and pour ₦1,200 fuel to keep the hustle glowing!',
      interactionPoint: new THREE.Vector3(12.5, 0, -105),
    });

    this.group.add(cvGroup);
  }

  // =========================================================================
  // 3. A BUKA ON LAGOS ISLAND (Z -85)
  // =========================================================================
  private buildIslandBuka(): void {
    const amalaGroup = new THREE.Group();
    amalaGroup.position.set(-24, 0, -85);

    // Rustic ochre yellow buka building
    const bukaGeo = new THREE.BoxGeometry(14, 5.5, 12);
    const bukaMat = new THREE.MeshStandardMaterial({ color: 0xca8a04, roughness: 0.8 });
    const buka = new THREE.Mesh(bukaGeo, bukaMat);
    buka.position.y = 2.75;
    buka.castShadow = true;
    amalaGroup.add(buka);

    // Green corrugated roof
    const roofGeo = new THREE.ConeGeometry(11, 2.8, 4);
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.5 });
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.y = 6.8;
    roof.rotation.y = Math.PI / 4;
    amalaGroup.add(roof);

    // Signboard
    const signGeo = new THREE.BoxGeometry(9.5, 1.4, 0.3);
    const signMat = new THREE.MeshBasicMaterial({ color: 0x166534 });
    const sign = new THREE.Mesh(signGeo, signMat);
    sign.position.set(0, 4.4, 6.15);
    amalaGroup.add(sign);
    // Its name on the side the street sees
    const nameBoard = signBoard(['IYA MORIA BUKA', 'Amala · Gbegiri · Ewedu · Goat meat'], 9.5, 1.4, '#166534', '#fef08a');
    nameBoard.position.set(7.12, 4.35, 0);
    nameBoard.rotation.y = Math.PI / 2;
    amalaGroup.add(nameBoard);
    dressBuilding(amalaGroup, { style: 'eatery', facing: Math.PI / 2, floors: 2, accent: 0x7c2d12, trim: 0xfde68a, frontBays: 4, flatRoof: false, clear: [{ from: 3.5, to: 5.3, side: 'front' }, { from: 3.5, to: 5.3, side: 'left' }] });

    // Steaming black earthenware pot for hot Amala & Abula
    const potGeo = new THREE.CylinderGeometry(0.8, 0.6, 1.2, 16);
    const potMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.9 });
    const pot = new THREE.Mesh(potGeo, potMat);
    pot.position.set(4, 0.6, 7);
    amalaGroup.add(pot);

    // Steam particles rising from the hot buka pot
    for (let p = 0; p < 4; p++) {
      const steamGeo = new THREE.DodecahedronGeometry(0.15 + p * 0.06);
      const steamMat = new THREE.MeshBasicMaterial({
        color: 0xf1f5f9,
        transparent: true,
        opacity: 0.5 - p * 0.1,
      });
      const steam = new THREE.Mesh(steamGeo, steamMat);
      steam.position.set(4, 1.3 + p * 0.3, 7);
      this.smokeParticles.push(steam);
      amalaGroup.add(steam);
    }

    // Traditional wooden dining benches
    for (let bz of [-2, 2]) {
      const benchGeo = new THREE.BoxGeometry(4.5, 0.45, 0.8);
      const benchMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.8 });
      const bench = new THREE.Mesh(benchGeo, benchMat);
      bench.position.set(-2, 0.25, 7 + bz);
      amalaGroup.add(bench);
    }

    this.group.add(amalaGroup);

    this.interactiveList.push({
      mesh: amalaGroup,
      id: 'iya-moria-buka',
      name: 'Iya Moria Buka',
      category: 'Authentic Nigerian Buka',
      description: 'Steaming hot Amala dudu, rich Gbegiri, fresh Ewedu, tender goat meat, and assorted beef (Orisirisi).',
      interactionPoint: new THREE.Vector3(-16, 0, -85),
    });
  }

  // =========================================================================
  // 5. YABA TECH STRIP & CCHUB INNOVATION INCUBATOR (Central: X -15, Z -25)
  // =========================================================================
  private buildYabaTechStrip(): void {
    const yabaGroup = new THREE.Group();
    // Its front wall on the building line, clear of the pavement and of the university gate beside it
    yabaGroup.position.set(CCHUB_AT.x, 0, CCHUB_AT.z);

    // Modern 3-story CcHub Glass Incubator
    const hubGroup = new THREE.Group();
    hubGroup.position.set(0, 0, 0);

    const hubGeo = new THREE.BoxGeometry(15, 11, 14);
    const hubMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.2,
      metalness: 0.8,
    });
    const hub = new THREE.Mesh(hubGeo, hubMat);
    hub.position.y = 5.5;
    hub.castShadow = true;
    hubGroup.add(hub);

    // Vibrant Tech Stripes (Orange & Purple)
    const orangeStripe = new THREE.Mesh(
      new THREE.BoxGeometry(15.2, 0.8, 14.2),
      new THREE.MeshBasicMaterial({ color: 0xf97316 })
    );
    orangeStripe.position.y = 4.0;
    hubGroup.add(orangeStripe);

    const purpleStripe = new THREE.Mesh(
      new THREE.BoxGeometry(15.2, 0.8, 14.2),
      new THREE.MeshBasicMaterial({ color: 0xa855f7 })
    );
    purpleStripe.position.y = 7.5;
    hubGroup.add(purpleStripe);

    // Rooftop Solar Photovoltaic Panels
    for (let rx of [-4, 0, 4]) {
      const panel = new THREE.Mesh(
        new THREE.BoxGeometry(2.8, 0.2, 8),
        new THREE.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.9, roughness: 0.1 })
      );
      panel.position.set(rx, 11.2, 0);
      panel.rotation.x = 0.15;
      hubGroup.add(panel);
    }
    // Its name over the door, on the side the road sees
    const name = signBoard(['CcHUB', 'Co-Creation Hub · Yaba'], 6.4, 1.7, '#f97316', '#ffffff');
    name.position.set(7.95, 5.75, 0);
    name.rotation.y = Math.PI / 2;
    hubGroup.add(name);
    dressBuilding(hubGroup, { style: 'office', facing: Math.PI / 2, floors: 3, accent: 0xf97316, trim: 0x475569, frontBays: 5, flatRoof: false });

    // Street developer hackathon workbench with outdoor chairs
    const desk = new THREE.Mesh(
      new THREE.BoxGeometry(3.5, 0.9, 1.4),
      new THREE.MeshStandardMaterial({ color: 0x475569 })
    );
    desk.position.set(0, 0.45, 8.5);
    hubGroup.add(desk);

    // Laptop mockups
    for (let lx of [-0.8, 0.8]) {
      const laptop = new THREE.Mesh(
        new THREE.BoxGeometry(0.6, 0.08, 0.4),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.8 })
      );
      laptop.position.set(lx, 0.94, 8.5);
      hubGroup.add(laptop);
    }

    yabaGroup.add(hubGroup);

    this.interactiveList.push({
      mesh: hubGroup,
      id: 'yaba-cchub',
      name: 'Co-Creation Hub (CcHub) & Tech Incubator',
      category: 'Yaba Tech Corridor',
      description: 'The Silicon Valley of West Africa. Silicon Valley venture funds, hackathons, and high-paying remote tech engineering sprints.',
      interactionPoint: new THREE.Vector3(CCHUB_DOOR.x, 0, CCHUB_DOOR.z),
    });

    this.group.add(yabaGroup);
  }

  // =========================================================================
  // 5b. UNIVERSITY OF LAGOS (UNILAG) AKOKA MAIN GATE & CAMPUS (Central: X -15, Z -32)
  // =========================================================================
  private buildUnilagCampus(): void {
    const campusGroup = new THREE.Group();
    campusGroup.position.set(UNILAG_AT.x, 0, UNILAG_AT.z);
    // Its gate looks west, onto the road
    campusGroup.rotation.y = -Math.PI / 2;

    // 1. Senate Monolith in Background
    const senateGeo = new THREE.BoxGeometry(16, 22, 10);
    const senateMat = new THREE.MeshStandardMaterial({
      color: 0x064e3b, // Deep collegiate UNILAG emerald green
      roughness: 0.35,
      metalness: 0.25,
    });
    const senate = new THREE.Mesh(senateGeo, senateMat);
    // Across the forecourt behind the gate
    senate.position.set(0, 11, -30);
    senate.castShadow = true;
    campusGroup.add(senate);

    // The drive from the gate, the space before the Senate building, and the lawns beside them
    const grounds = new Builder();
    grounds.ground(0x3f3f46, 7, 23, 0, 0.022, -7).ground(0xbdb5a8, 24, 7, 0, 0.021, -21.5);
    for (const side of [-1, 1]) grounds.ground(0x6f8f45, 15, 17, side * 11.2, 0.018, -9.2).ground(0x6f8f45, 7, 24, side * 15.8, 0.018, -30);
    [[-14, -8], [14, -8], [-15, -17], [15, -17]].forEach(([x, z], n) => plantPalm(grounds, x, z, n + 23));
    campusGroup.add(grounds.build('campus grounds', { roughness: 0.95, scattered: true }));

    // The campus fence: a low wall with green railings, from the gate round to the back of the grounds
    const fence = new Builder();
    const run = (x0: number, x1: number, z0: number, z1: number) => {
      const [w, d] = [Math.max(0.24, x1 - x0), Math.max(0.24, z1 - z0)];
      const [x, z] = [(x0 + x1) / 2, (z0 + z1) / 2];
      fence.box(0xe5dcc8, w, 0.8, d, x, 0, z).box(0x065f46, Math.max(0.06, w - 0.1), 0.07, Math.max(0.06, d - 0.1), x, 1.25, z).box(0x065f46, Math.max(0.06, w - 0.1), 0.07, Math.max(0.06, d - 0.1), x, 1.95, z);
      const long = Math.max(x1 - x0, z1 - z0);
      const n = Math.round(long / 0.6);
      for (let i = 0; i <= n; i++) fence.box(0x065f46, 0.05, 1.3, 0.05, x0 + ((x1 - x0) * i) / n, 0.8, z0 + ((z1 - z0) * i) / n);
    };
    run(-19.3, -6.9, 0, 0);
    run(6.9, 19.3, 0, 0);
    for (const x of [-19.3, 19.3]) run(x, x, -42, 0);
    campusGroup.add(fence.build('campus fence', { roughness: 0.8 }));

    // Senate Roof Gold Cap & Finial
    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(16.5, 1.2, 10.5),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.8, roughness: 0.2 })
    );
    cap.position.set(0, 22.6, -30);
    campusGroup.add(cap);
    dressBuilding(campusGroup, { style: 'office', facing: 0, floors: 7, accent: 0xf59e0b, trim: 0xd1d5db, frontBays: 4, flatRoof: false });

    // 2. Iconic Arched Campus Entrance Gate
    const gateGroup = new THREE.Group();
    gateGroup.position.set(0, 0, 0);

    // Dual Ochre Pillars
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.5 });
    for (const px of [-6, 6]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.6, 7.5, 1.6), pillarMat);
      pillar.position.set(px, 3.75, 0);
      pillar.castShadow = true;
      gateGroup.add(pillar);

      // Gold Pyramid Cap on Pillars
      const pCap = new THREE.Mesh(
        new THREE.ConeGeometry(1.4, 1.2, 4),
        new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.6 })
      );
      pCap.position.set(px, 8.1, 0);
      pCap.rotation.y = Math.PI / 4;
      gateGroup.add(pCap);
    }

    // Curved Overhead Arch Span
    const archMat = new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.4 });
    const arch = new THREE.Mesh(new THREE.BoxGeometry(13.6, 1.4, 2.0), archMat);
    arch.position.set(0, 7.2, 0);
    gateGroup.add(arch);

    // Signboard across the Arch
    const sign = this.createNamedSignMesh(
      'UNIVERSITY OF LAGOS (UNILAG)',
      'AKOKA CAMPUS GATE • UNIVERSITY OF FIRST CHOICE',
      '#064e3b',
      '#ffffff',
      12.8,
      1.2
    );
    sign.position.set(0, 7.2, 1.1);
    gateGroup.add(sign);

    // Security Gatehouse Guard Booth
    const booth = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 3.0, 2.4),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
    );
    // Behind the fence, beside the way in
    booth.position.set(-8.2, 1.5, -1.6);
    gateGroup.add(booth);

    // Security Boom Barrier
    const barrier = new THREE.Mesh(
      new THREE.BoxGeometry(7.0, 0.15, 0.15),
      new THREE.MeshBasicMaterial({ color: 0xef4444 })
    );
    barrier.position.set(-1.7, 1.0, -0.2);
    gateGroup.add(barrier);

    // Campus Boulevard Palm Trees
    const boulevard = new Builder();
    [-8, 8].forEach((tx, n) => plantPalm(boulevard, tx, -4, n + 11));
    const lining = boulevard.build('campus palms', { roughness: 0.8, scattered: true });
    lining.userData.trees = [-8, 8].map((x): TreeAt => ({ kind: 'palm', x, z: -4, size: 1 }));
    gateGroup.add(lining);

    campusGroup.add(gateGroup);
    this.group.add(campusGroup);

    // Register interactive destination object
    this.interactiveList.push({
      mesh: gateGroup,
      id: 'dest_lagos_unilag',
      name: 'University of Lagos (UNILAG)',
      category: 'University & Research Hub',
      description: 'Premier Nigerian federal research university. Enter for faculty lectures, library research, course registration, and campus life.',
      interactionPoint: new THREE.Vector3(UNILAG_DOOR.x, 0, UNILAG_DOOR.z),
    });

    // Also register alias
    this.interactiveList.push({
      mesh: gateGroup,
      id: 'unilag-campus',
      name: 'University of Lagos (UNILAG)',
      category: 'University & Research Hub',
      description: 'Premier Nigerian federal research university. Enter for faculty lectures, library research, course registration, and campus life.',
      interactionPoint: new THREE.Vector3(UNILAG_DOOR.x, 0, UNILAG_DOOR.z),
    });
  }

  // =========================================================================
  // 8. AJAH PENINSULA DEVELOPING RESIDENTIAL ESTATE (East: X +90, Z +25)
  // =========================================================================
  private buildAjahDevelopingEstate(): void {
    const ajahGroup = new THREE.Group();
    // On the road into Ajah
    ajahGroup.position.set(AJAH_SITE.x, 0, AJAH_SITE.z);

    const estateGroup = new THREE.Group();

    // Developing modern duplex structure with timber rafters
    const houseGeo = new THREE.BoxGeometry(12, 7.5, 12);
    const houseMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.9 });
    const house = new THREE.Mesh(houseGeo, houseMat);
    house.position.y = 3.75;
    estateGroup.add(house);

    // Exposed red timber trusses on roof
    for (let z = -5; z <= 5; z += 2.5) {
      const truss = new THREE.Mesh(
        new THREE.BoxGeometry(12.4, 0.25, 0.25),
        new THREE.MeshStandardMaterial({ color: 0x92400e })
      );
      truss.position.set(0, 8.2, z);
      estateGroup.add(truss);
    }

    // Concrete Hollow Block stacks
    for (let bx of [-8, -8]) {
      const blockStack = new THREE.Mesh(
        new THREE.BoxGeometry(2.4, 1.8, 1.6),
        new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.95 })
      );
      blockStack.position.set(bx, 0.9, 7);
      estateGroup.add(blockStack);
    }

    // Dangote Cement Bags on pallet
    const cementStack = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 1.2, 1.5),
      new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.7 })
    );
    cementStack.position.set(-5, 0.6, 7.5);
    estateGroup.add(cementStack);

    // Red Construction Sand Mound
    const sandMound = new THREE.Mesh(
      new THREE.ConeGeometry(2.4, 1.6, 12),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.95 })
    );
    sandMound.position.set(7, 0.8, 7.5);
    estateGroup.add(sandMound);

    ajahGroup.add(estateGroup);

    this.interactiveList.push({
      mesh: estateGroup,
      id: 'ajah-estate',
      name: 'Crown Luxury Estate Construction Site',
      category: 'Ajah Peninsula Developments',
      description: 'Fast-developing luxury duplexes on the Lekki-Epe expressway. Lucrative building artisan gigs and off-plan real estate investment.',
      interactionPoint: new THREE.Vector3(AJAH_SITE.x, 0, AJAH_SITE.z - 13),
    });

    this.group.add(ajahGroup);
  }

  // =========================================================================
  // 9. MARINA CMS & BALOGUN WHOLESALE FABRIC MARKET (South-Central: X +15, Z +45)
  // =========================================================================
  private buildMarinaBalogunMarket(): void {
    const marinaGroup = new THREE.Group();
    marinaGroup.position.set(15, 0, 45);

    const marketGroup = new THREE.Group();

    // Historic CMS Stone Tower
    const towerGeo = new THREE.BoxGeometry(6, 18, 6);
    const towerMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.8 });
    const tower = new THREE.Mesh(towerGeo, towerMat);
    // Behind the market stalls, well back from Broad Street
    tower.position.set(13, 9, 0);
    marketGroup.add(tower);

    const steepleGeo = new THREE.ConeGeometry(3.5, 6, 4);
    const steepleMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.5 });
    const steeple = new THREE.Mesh(steepleGeo, steepleMat);
    steeple.position.set(13, 21, 0);
    steeple.rotation.y = Math.PI / 4;
    marketGroup.add(steeple);
    dressBuilding(marketGroup, { style: 'office', facing: -Math.PI / 2, floors: 5, accent: 0x57534e, trim: 0xa8a29e, frontBays: 2, flatRoof: false });

    // Vibrant Balogun Market Umbrellas & Fabric Stalls
    const umbrellaColors = [0xef4444, 0xf59e0b, 0x10b981, 0x3b82f6];
    for (let i = 0; i < 4; i++) {
      const px = 2 + (i % 2) * 5;
      const pz = -3 + Math.floor(i / 2) * 6;

      const umbrella = new THREE.Mesh(
        new THREE.ConeGeometry(2.4, 0.9, 8),
        new THREE.MeshStandardMaterial({ color: umbrellaColors[i], roughness: 0.6 })
      );
      umbrella.position.set(px, 3.2, pz);
      marketGroup.add(umbrella);
      this.marketStallUmbrellas.push(umbrella);

      const stallTable = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 1.2, 1.6),
        new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.8 })
      );
      stallTable.position.set(px, 0.6, pz);
      marketGroup.add(stallTable);

      // Colorful Ankara fabric rolls on table
      const fabric = new THREE.Mesh(
        new THREE.BoxGeometry(1.8, 0.5, 1.2),
        new THREE.MeshStandardMaterial({ color: umbrellaColors[(i + 1) % 4] })
      );
      fabric.position.set(px, 1.45, pz);
      marketGroup.add(fabric);
      this.marketFabricRolls.push(fabric);
    }

    marinaGroup.add(marketGroup);

    this.interactiveList.push({
      mesh: marketGroup,
      id: 'balogun-market',
      name: 'CMS Marina & Balogun Wholesale Market',
      category: 'Lagos Island Heritage Trading',
      description: 'Lagos Island’s legendary commercial powerhouse. Wholesale lace, vibrant Dutch Wax Ankara, and high-frequency commerce.',
      interactionPoint: new THREE.Vector3(15, 0, 40),
    });

    this.group.add(marinaGroup);
  }

  // =========================================================================
  // 10. GENERAL HOSPITAL & EMERGENCY CLINIC (East: clear of Broad Street's 2 m walkway)
  // =========================================================================
  private buildGeneralHospital(): void {
    const hospGroup = new THREE.Group();
    // Was at x=18 with a 16 m façade → minX 10, which pinched the east pavement shut.
    hospGroup.position.set(22, 0, 75);

    // Multi-story hospital modern medical complex
    const mainGeo = new THREE.BoxGeometry(16, 12, 14);
    const mainMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.2 });
    const mainBuilding = new THREE.Mesh(mainGeo, mainMat);
    mainBuilding.position.y = 6;
    mainBuilding.castShadow = true;
    hospGroup.add(mainBuilding);

    // Blue glass clinical windows
    const windowBand = new THREE.Mesh(
      new THREE.BoxGeometry(16.2, 1.8, 14.2),
      new THREE.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.8, roughness: 0.1 })
    );
    windowBand.position.y = 7.5;
    hospGroup.add(windowBand);

    // Red Cross Hospital Emblem on front facade
    const crossGroup = new THREE.Group();
    crossGroup.position.set(-8.15, 8.5, 0);
    crossGroup.rotation.y = -Math.PI / 2;
    const barV = new THREE.Mesh(new THREE.BoxGeometry(0.8, 3.2, 0.1), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
    const barH = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.8, 0.1), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
    crossGroup.add(barV);
    crossGroup.add(barH);
    hospGroup.add(crossGroup);

    // Entrance Canopy & Red Emergency Driveway
    const canopy = new THREE.Mesh(
      new THREE.BoxGeometry(6, 0.6, 6),
      new THREE.MeshStandardMaterial({ color: 0x0284c7 })
    );
    canopy.position.set(-6, 3.6, 0);
    hospGroup.add(canopy);
    dressBuilding(hospGroup, {
      style: 'office', facing: -Math.PI / 2, floors: 4, accent: 0x0284c7, trim: 0xe2e8f0, frontBays: 5, openGround: true,
      clear: [{ from: 6.5, to: 8.5 }, { from: 6.5, to: 10.3, side: 'front', half: 1.8 }],
    });

    // High-contrast Hospital Emergency Signboard
    const hospSign = this.createNamedSignMesh(
      'ST. NICHOLAS GENERAL HOSPITAL',
      'ACCIDENT, EMERGENCY & CLINICAL WARDS • 24/7 PHARMACY',
      '#0284c7',
      '#ffffff',
      7.5,
      1.2
    );
    hospSign.position.set(-6, 4.3, 3.1);
    hospGroup.add(hospSign);

    this.group.add(hospGroup);

    this.interactiveList.push({
      mesh: hospGroup,
      id: 'dest_lagos_hospital',
      name: 'St. Nicholas Lagos General Hospital',
      category: 'Healthcare & Emergency',
      description: 'Lagos Island premier medical centre. Enter for doctor consultation, treatments, medical checkups, and pharmacy.',
      interactionPoint: new THREE.Vector3(12.8, 0, 75),
    });

    this.interactiveList.push({
      mesh: hospGroup,
      id: 'lagos-hospital',
      name: 'St. Nicholas Lagos General Hospital',
      category: 'Healthcare & Emergency',
      description: 'Lagos Island premier medical centre. Enter for doctor consultation, treatments, medical checkups, and pharmacy.',
      interactionPoint: new THREE.Vector3(12.8, 0, 75),
    });
  }

  // =========================================================================
  // 11. AREA COMMAND POLICE HEADQUARTERS (West South: X -25, Z 65)
  // =========================================================================
  private buildPoliceStation(): void {
    const policeGroup = new THREE.Group();
    policeGroup.position.set(-25, 0, 65);

    // Fortress-style tactical police headquarters
    const stationGeo = new THREE.BoxGeometry(15, 9, 14);
    const stationMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });
    const station = new THREE.Mesh(stationGeo, stationMat);
    station.position.y = 4.5;
    station.castShadow = true;
    policeGroup.add(station);

    // Navy & gold police facade stripes
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(15.2, 1.2, 14.2),
      new THREE.MeshBasicMaterial({ color: 0x1e3a8a })
    );
    stripe.position.y = 6.2;
    policeGroup.add(stripe);

    // Communication antenna tower on roof
    const antenna = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.15, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8 })
    );
    antenna.position.set(4, 14, -4);
    policeGroup.add(antenna);

    // Blinking red beacon on antenna top
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.25, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xef4444 })
    );
    beacon.position.set(4, 19, -4);
    policeGroup.add(beacon);

    // Nigeria Police Crest Board
    const crest = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 2.2, 3.8),
      new THREE.MeshStandardMaterial({ color: 0x09090b })
    );
    crest.position.set(7.6, 5.5, 0);
    policeGroup.add(crest);
    dressBuilding(policeGroup, { style: 'office', facing: Math.PI / 2, floors: 3, accent: 0xfacc15, trim: 0x94a3b8, frontBays: 5, clear: [{ from: 5.5, to: 6.9 }, { from: 4.2, to: 6.8, side: 'front', half: 2.1 }] });

    this.group.add(policeGroup);

    this.interactiveList.push({
      mesh: policeGroup,
      id: 'police-station',
      name: 'Lagos State Area Command Police Station',
      category: 'Law Enforcement & Security',
      description: 'Lagos Command Headquarters. Enter for desk sergeant reports, bail bonds, citizen clearances, and holding cell.',
      interactionPoint: new THREE.Vector3(-15.4, 0, 65),
    });
  }

  // =========================================================================
  // 12. CONNECTING ROADS & NAIJA LED BILLBOARDS
  // =========================================================================
  private buildDistrictBillboards(): void {
    // Giant Lagos LED Digital Billboards
    this.createBillboard(new THREE.Vector3(12, 0, 50), 0, 'NIGERIALIFE AIR', 'Lagos · Abuja · Port Harcourt', 0x1e3a8a);
    this.createBillboard(new THREE.Vector3(-12, 0, -50), Math.PI, 'GIANT CEMENT', 'Building the Giant of Africa', 0xb91c1c);
    this.createBillboard(new THREE.Vector3(38, 0, 12), -Math.PI / 2, 'NAIJACOM 5G', 'Everywhere You Hustle', 0xfacc15);
  }

  private createBillboard(pos: THREE.Vector3, rotY: number, brand: string, tag: string, colorHex: number): void {
    const bbGroup = new THREE.Group();
    bbGroup.position.copy(pos);
    bbGroup.rotation.y = rotY;

    // Pillar
    const poleGeo = new THREE.CylinderGeometry(0.4, 0.45, 9, 12);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.5 });
    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.position.y = 4.5;
    bbGroup.add(pole);

    // Board canvas texture
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = `#${colorHex.toString(16).padStart(6, '0')}`;
    ctx.fillRect(0, 0, 512, 256);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(brand, 256, 110);

    ctx.font = '24px sans-serif';
    ctx.fillStyle = '#f1f5f9';
    ctx.fillText(tag, 256, 170);

    const texture = createColorCanvasTexture(canvas);
    const boardGeo = new THREE.BoxGeometry(8, 4, 0.4);
    const boardMat = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.3 });
    const board = new THREE.Mesh(boardGeo, boardMat);
    board.position.y = 10.5;
    bbGroup.add(board);

    this.group.add(bbGroup);
  }

  private createNamedSignMesh(
    title: string,
    sub: string,
    bgColor: string,
    textColor: string,
    width: number,
    height: number
  ): THREE.Mesh {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;

    // Background
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, 1024, 256);

    // Decorative contrast border
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 12;
    ctx.strokeRect(6, 6, 1012, 244);

    // Main Title
    ctx.fillStyle = textColor;
    ctx.font = 'bold 50px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(title, 512, 108);

    // Subtitle
    ctx.font = 'bold 28px sans-serif';
    ctx.fillStyle = textColor === '#ffffff' ? '#cbd5e1' : '#334155';
    ctx.fillText(sub, 512, 182);

    const texture = createColorCanvasTexture(canvas);
    const boardGeo = new THREE.BoxGeometry(width, height, 0.2);
    const boardMat = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.3 });
    return new THREE.Mesh(boardGeo, boardMat);
  }

  /** Restores all district groups visible when viewing the aerial world map. */
  public showAllZones(): void {
    for (const z of this.cullZones) z.group.visible = true;
  }

  public update(delta: number, playerPos?: THREE.Vector3, drawDistance = 420, smokeEvery = 1): void {
    this.animTime += delta;

    if (playerPos) {
      for (let i = 0; i < this.cullZones.length; i++) {
        const z = this.cullZones[i];
        const maxDist = z.reach + drawDistance;
        const dx = playerPos.x - z.cx;
        const dz = playerPos.z - z.cz;
        z.group.visible = dx * dx + dz * dz <= maxDist * maxDist;
      }
    }

    // Ocean ripple effect

    // Generator smoke pulse (throttled on low-end quality)
    this.smokeTick++;
    if (this.smokeTick >= smokeEvery) {
      const step = delta * this.smokeTick;
      this.smokeTick = 0;
      for (let i = 0; i < this.smokeParticles.length; i++) {
        const sp = this.smokeParticles[i];
        sp.position.y += step * 0.4;
        if (sp.position.y > 3.8) {
          sp.position.y = 2.2;
        }
      }
    }
  }
}
