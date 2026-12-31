import { setWindowPower } from '../materials/WindowPictures';
import { SoundEngine } from '../audio/SoundEngine';
import { BackendService } from '../backend/BackendService';
import { settleGig } from '../online/checkedEarn';
import { showGameToast } from '../ui/GameToast';

/** News of the street: not while the player is talking with someone, whose words it would be written over */
const streetNews: typeof showGameToast = (...news) => {
  if (!document.body.classList.contains('street-talking')) showGameToast(...news);
};
import type { Roads } from './Roads';
import type { Districts } from './Districts';
import type { CityDensityManager } from './density/CityDensityManager';
import type { AtmosphereManager } from './AtmosphereManager';
import type { InteractiveObject } from './World';

export interface HawkerGoods {
  waterPrice: number;
  galaPrice: number;
}

/**
 * LagosStreetLifeSystem
 * The living soul of Lagos streets:
 * 1. NEPA grid blackouts & power restoration ("UP NEPA!") with generator mechanics
 * 2. In-traffic street hawkers approaching car windows in go-slow
 * 3. Danfo conductor shouting routes, collecting fares, and slapping the bus roof
 * 4. Agbero road checkpoint / terminus levy interactions
 */
export class LagosStreetLifeSystem {
  private static instance: LagosStreetLifeSystem;

  // NEPA & Generator Grid State
  public isNepaOn: boolean = true;
  public isGeneratorRunning: boolean = false;
  /**
   * The area the player is standing in and whether NEPA gives it light now, by its plan
   * (src/life/Grid.ts); null inside a building (set by the game). The street follows it.
   */
  public lightHere: (() => { area: string; name: string; light: boolean } | null) | null = null;
  private lightCheck = 0;
  private areaNow = '';
  /** Light switched by hand (the settings), held for a while before the plan takes over again */
  private heldUntil = 0;
  private roadsRef: Roads | null = null;
  private districtsRef: Districts | null = null;
  private densityRef: CityDensityManager | null = null;
  public atmosphereRef: AtmosphereManager | null = null;

  // In-Traffic Hawker State
  public isHawkerAtWindow: boolean = false;
  private trafficWaitTimer: number = 0;

  // Agbero Checkpoint State
  private lastAgberoInteractionTime: number = 0;
  public agberoObject: InteractiveObject | null = null;
  public generatorObject: InteractiveObject | null = null;

  private conductorPhrases = [
    'CMS! CMS! Marina straight! Enter with your 100 naira change!',
    'Obalende direct! No five hundred naira note o!',
    'Wole pelu change e! One seat left for front!',
    'Drop, drop! Conductor hold am!',
    'Broad Street express! Oya enter fast!',
    'Lekki toll gate straight! Jump inside!',
  ];

  private constructor() {}

  public static getInstance(): LagosStreetLifeSystem {
    if (!LagosStreetLifeSystem.instance) {
      LagosStreetLifeSystem.instance = new LagosStreetLifeSystem();
    }
    return LagosStreetLifeSystem.instance;
  }

  public registerSystems(
    roads: Roads,
    districts: Districts,
    density: CityDensityManager,
    atmosphere: AtmosphereManager
  ): void {
    this.roadsRef = roads;
    this.districtsRef = districts;
    this.densityRef = density;
    this.atmosphereRef = atmosphere;
  }

  // =========================================================================
  // 1. NEPA GRID BLACKOUT & GENERATOR ENGINE ("UP NEPA!")
  // =========================================================================
  /** `walkedInto`: the player came into an area already without light, so nothing trips and nobody shouts */
  public triggerNepaBlackout(walkedInto?: string): void {
    if (!this.isNepaOn) return;
    this.isNepaOn = false;

    // 1. Audio: Explosive transformer trip
    if (!walkedInto) SoundEngine.getInstance().playTransformerTrip();

    // 2. Shut off streetlights
    setWindowPower(false);
    if (this.roadsRef) {
      this.roadsRef.powered = false; // the clock sets the lamps every frame, so it must know
      this.roadsRef.setLampGlow(0);
      for (const mat of this.roadsRef.streetBulbMaterials) {
        mat.emissiveIntensity = 0.02;
      }
    }

    // 3. Extinguish building window light
    if (this.densityRef) {
      this.densityRef.setNightLighting('morning'); // Shuts down window emissives
    }

    if (walkedInto) streetNews(`🕯️ No NEPA light in ${walkedInto} right now. Generators are humming.`, 'info', 3500);
    else streetNews(`⚡ NEPA has struck${this.areaNow ? ` in ${this.areaName}` : ''}! "Ahhhh! NEPA na bastard! Who off light?!"`, 'warning', 4500);

    // 4. After 2.5 seconds, private shop generators cough and kick in
    setTimeout(() => {
      if (!this.isNepaOn) {
        this.isGeneratorRunning = true;
        SoundEngine.getInstance().playGeneratorPull();
        streetNews('💨 "I pass my neighbor" Tiger generator roaring to life outside Bet9ja!', 'info', 3500);
      }
    }, 2400);
  }

  public restoreNepaPower(period: string = 'night', walkedInto?: string): void {
    if (this.isNepaOn) return;
    this.isNepaOn = true;
    this.isGeneratorRunning = false;

    // 1. Audio: Power grid surge & contactor snap
    if (!walkedInto) SoundEngine.getInstance().playNepaRestored();

    // 2. Restore streetlights
    setWindowPower(true);
    if (this.roadsRef) {
      this.roadsRef.powered = true;
      this.roadsRef.setNightLighting(period);
    }

    // 3. Restore building windows
    if (this.densityRef) {
      this.densityRef.setNightLighting(period);
    }
    if (this.districtsRef) {
      this.districtsRef.setNightLighting(period);
    }

    if (!walkedInto) streetNews(`🎉 UP NEPAAAA! Light don come back${this.areaNow ? ` in ${this.areaName}` : ''}! The whole street is rejoicing!`, 'success', 5000);
  }

  private areaName = '';

  /** From the settings: switched by hand, and held so for ten minutes */
  public toggleNepaPower(period: string = 'night'): boolean {
    this.heldUntil = Date.now() + 10 * 60_000;
    if (this.isNepaOn) {
      this.triggerNepaBlackout();
    } else {
      this.restoreNepaPower(period);
    }
    return this.isNepaOn;
  }

  /** Player manually pulls the recoil cord on the Bet9ja Tiger generator */
  public pullGeneratorCord(): boolean {
    SoundEngine.getInstance().playGeneratorPull();
    const backend = BackendService.getInstance();

    if (!this.isNepaOn) {
      void (async () => {
        const paid = await settleGig('street:generator', 0);
        if (paid && !paid.ok) {
          showGameToast(paid.clockedIn ? '⚡ The cord is set. Pull it again in a moment, once it will catch.' : paid.reason, paid.clockedIn ? 'info' : 'warning', 3500);
          return;
        }
        this.isGeneratorRunning = true;
        if (paid === null) backend.addCash(2500, 'Generator Starting Assistance');
        backend.addStreetCred(12);
        const amount = paid && paid.ok ? paid.pay : 2500;
        showGameToast(`⚡ Vrr-chug-chug! You started the Tiger generator! Bet9ja & Mama Put rewarded you ₦${amount.toLocaleString()} + 12 Cred!`, 'success', 4500);
      })();
      return true;
    } else {
      showGameToast('🔌 NEPA light is currently ON. Tiger TG950 generator is safely on standby.', 'info', 3000);
      return false;
    }
  }

  // =========================================================================
  // 2. DANFO CONDUCTOR ROOF SLAP & ROUTE SHOUTING
  // =========================================================================
  public triggerConductorShout(customPhrase?: string): string {
    const phrase = customPhrase || this.conductorPhrases[Math.floor(Math.random() * this.conductorPhrases.length)];
    SoundEngine.getInstance().playConductorSlap();
    streetNews(`📢 Conductor: "${phrase}"`, 'info', 3200);
    return phrase;
  }

  // =========================================================================
  // 3. IN-TRAFFIC WINDOW HAWKER (Pure Water & Beef Gala)
  // =========================================================================
  /**
   * One line of plain words at the driver's window, never a card: what is for sale, or what was just
   * bought. Null when there is nothing to say.
   */
  public get windowLine(): { text: string; selling: boolean } | null {
    if (performance.now() < this.toldUntil) return { text: this.told, selling: false };
    return this.isHawkerAtWindow ? { text: 'Chidi:', selling: true } : null;
  }

  private told = '';
  private toldUntil = 0;
  /** Seconds the seller has stood at the window, and until none comes again */
  private atWindowFor = 0;
  private sellerRests = 0;

  private tell(text: string): void {
    this.told = text;
    this.toldUntil = performance.now() + 2200;
  }

  /** "No, thank you": he goes at once, and nobody else comes for a good while */
  public waveOffWindowHawker(): void {
    this.isHawkerAtWindow = false;
    this.toldUntil = 0;
    this.sellerRests = 180;
  }

  public updateTrafficHawker(delta: number, speedMps: number, isDriving: boolean): void {
    this.sellerRests = Math.max(0, this.sellerRests - delta);
    // Gone the moment the car moves off
    if (!isDriving || Math.abs(speedMps) >= 2.2) {
      if (this.isHawkerAtWindow) this.sellerRests = Math.max(this.sellerRests, 45);
      this.isHawkerAtWindow = false;
      this.trafficWaitTimer = 0;
      return;
    }
    if (this.isHawkerAtWindow) {
      // Nobody buying: he moves on to the next car
      this.atWindowFor += delta;
      if (this.atWindowFor > 8) {
        this.isHawkerAtWindow = false;
        this.sellerRests = Math.max(this.sellerRests, 90);
      }
      return;
    }
    // Crawling in go-slow (under 8 km/h)
    this.trafficWaitTimer += delta;
    if (this.trafficWaitTimer >= 1.6 && this.sellerRests <= 0) {
      this.isHawkerAtWindow = true;
      this.atWindowFor = 0;
    }
  }

  public buyFromWindowHawker(itemType: 'water' | 'gala'): boolean {
    const backend = BackendService.getInstance();
    const data = backend.getData();

    if (itemType === 'water') {
      const price = 100;
      if (data.walletCash < price) {
        this.tell('Your money no reach ₦100 for pure water.');
        return false;
      }
      backend.spendCash(price, 'Pure Water from Traffic Hawker', 'FOOD_PURCHASE');
      backend.addStreetCred(1);
      SoundEngine.getInstance().playTransactionSuccess();
      backend.addItem({
        id: 'water_sachet',
        name: 'Chilled Pure Water Sachet',
        category: 'food',
        icon: '💧',
        description: 'Cold sachet water bought in Lagos go-slow.',
        price: 100,
        usable: true,
        energyRestore: 15,
      }, 1);
      this.atWindowFor = 4;
      this.tell('Pure water in your bag, ₦100 paid.');
      return true;
    } else {
      const price = 250;
      if (data.walletCash < price) {
        this.tell('Your money no reach ₦250 for gala.');
        return false;
      }
      backend.spendCash(price, 'Beef Gala from Traffic Hawker', 'FOOD_PURCHASE');
      backend.addStreetCred(1);
      SoundEngine.getInstance().playTransactionSuccess();
      backend.addItem({
        id: 'gala_snack',
        name: 'Beef Gala Sausage Roll',
        category: 'food',
        icon: '🌭',
        description: 'The legendary King of highway and street snacks.',
        price: 250,
        usable: true,
        energyRestore: 25,
      }, 1);
      this.atWindowFor = 4;
      this.tell('Gala in your bag, ₦250 paid.');
      return true;
    }
  }

  // =========================================================================
  // 4. AGBERO ROAD CHECKPOINT ENCOUNTER
  // =========================================================================
  public handleAgberoToll(action: 'settle' | 'evade'): void {
    const backend = BackendService.getInstance();
    const now = Date.now();
    if (now - this.lastAgberoInteractionTime < 5000) return;
    this.lastAgberoInteractionTime = now;

    if (action === 'settle') {
      const fee = 200;
      const data = backend.getData();
      if (data.walletCash >= fee) {
        backend.spendCash(fee, 'Agbero Terminal Dues', 'TRAVEL_COST');
        backend.addStreetCred(5);
        SoundEngine.getInstance().playConductorSlap();
        showGameToast('🤝 Paid ₦200 loading dues! Agbero: "Clear road for Chairman! +5 Cred"', 'success', 3800);
      } else {
        showGameToast('Agbero: "You no get ₦200?! Oya park your motor one side!"', 'warning', 3200);
      }
    } else {
      // Zoom past
      SoundEngine.getInstance().playVehicleHorn('danfo');
      showGameToast('💨 You sped past the checkpoint! Agbero: "Weyrey driver! You go meet me for next roundabout!"', 'info', 4000);
    }
  }

  // =========================================================================
  // MAIN UPDATE LOOP
  // =========================================================================
  public update(delta: number, currentPeriod: string): void {
    // NEPA's plan for the area the player is in, looked at every two seconds
    this.lightCheck -= delta;
    if (this.lightCheck > 0 || Date.now() < this.heldUntil) return;
    this.lightCheck = 2;
    const here = this.lightHere?.();
    if (!here) return;
    // Arriving in an area (or starting the game in one) is not the moment its light changed
    const walked = here.area !== this.areaNow;
    this.areaNow = here.area;
    this.areaName = here.name;
    if (here.light && !this.isNepaOn) this.restoreNepaPower(currentPeriod, walked ? here.name : undefined);
    else if (!here.light && this.isNepaOn) this.triggerNepaBlackout(walked ? here.name : undefined);
  }
}
