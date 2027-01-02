import { Talk } from '../interactions/Talk';
import { describeHours } from '../destinations/Hours';
import { Classes } from '../life/Classes';
import * as THREE from 'three';
import type { InteractiveObject, InteractionTarget, World } from '../world/World';
import { VendorUI } from './VendorUI';
import { STREET_VENDORS } from '../world/StreetVendors';
import { Player } from '../player/Player';
import type { CityId } from '../cities/CityTypes';
import type { DestinationDefinition, TransportOption } from '../destinations/DestinationTypes';
import { CharacterCreatorModal } from './CharacterCreator';
import { InventoryModal } from './InventoryModal';
import { ATMModal } from './ATMModal';
import { PhoneModal } from './PhoneModal';
import { EconomyModal } from './EconomyModal';
import { TravelModal } from './TravelModal';
import { InterStateModal } from './InterStateModal';
import { WorldMapUI } from './WorldMapUI';
import { BackendService } from '../backend/BackendService';
import type { PlayerAccount } from '../backend/types';
import { WorldDataManager } from '../world/data/WorldDataManager';
import type { MapBusiness, MapLandmark } from '../world/data/WorldDataTypes';
import { HouseDecorationSystem } from '../housing/HouseDecorationSystem';
import { SoundEngine } from '../audio/SoundEngine';
import { QuestManager } from '../quests/QuestManager';
import { QuestModal } from './QuestModal';
import type { StoryQuest } from '../quests/QuestTypes';
import { CloudSyncService } from '../backend/CloudSyncService';
import { NetworkManager } from '../multiplayer/NetworkManager';
import { OnlineAccount } from '../online/OnlineAccount';
import { settleGig } from '../online/checkedEarn';
import { showGameToast } from './GameToast';
import { UIStateManager } from './UIStateManager';
import { emitGameEvent } from '../game/GameEvents';
import { InteractionDirector } from '../interactions/InteractionDirector';
import { CITY_NAME } from '../realestate/PlotCatalogue';
import { LagosStreetLifeSystem } from '../world/LagosStreetLifeSystem';
import { DestinationRegistry } from '../destinations/DestinationRegistry';
import { PlaceActions, type PlaceHost } from '../destinations/PlaceActions';
import { Ties } from '../social/Ties';
import { RideService } from '../phone/services/RideService';
import { CASH_MACHINE } from '../world/kit/CashMachine';
import { esc } from './kit/html';
import { draw as drawStable } from './kit/StableView';
import { waveAt, greet, shakeHands, chatWith, gestureToward, cannotShakeHands, standingWith } from '../interactions/Social';
import { CareerMinigames } from '../jobs/CareerMinigames';
import { Dues } from '../life/Dues';
import { PerfReadout } from './PerfReadout';

/**
 * Short place label for the top HUD location pill so long names
 * ("Your duplex at 1 Banana Island", "Lekki Phase 1 Gated 4-Bed Duplex") do not crowd the need bars.
 */
export function shortHudPlace(name: string, maxLen = 22): string {
  let s = (name || '').replace(/\s+/g, ' ').trim();
  if (!s) return s;
  s = s.replace(/\s*\((?:rented|owned|purchased|leased)\)\s*/gi, ' ').trim();
  s = s.replace(/\s+at\s+\d+\s+.+$/i, '');
  s = s.replace(/\bGated\b/gi, '').replace(/\b\d+-Bed\b/gi, '');
  s = s.replace(/\s{2,}/g, ' ').trim();
  if (s.length <= maxLen) return s;
  const cut = s.split(/[·•|,–—]/)[0].trim();
  if (cut.length >= 8 && cut.length <= maxLen) return cut;
  const clipped = s.slice(0, Math.max(8, maxLen - 1)).replace(/\s+\S*$/, '').trimEnd();
  return (clipped || s.slice(0, maxLen - 1)).trimEnd() + '…';
}

/** Map landmarks that have no interior, matched to the street object where their activity happens */
const LANDMARK_STREET_SPOTS: Record<string, string> = {
  // Abuja
  aso_rock: 'aso-rock-lookout',
  national_mosque: 'abuja-mosque',
  ecumenical_centre: 'abuja-christian-centre',
  federal_secretariat: 'abuja-secretariat',
  utako_motor_park: 'abuja-interstate-hub',
  abuja_cab_rank: 'abuja-cab',
  abuja_airport: 'abuja-airport',
  savanna_bank_abuja: 'atm-savanna-bank-abuja',
  national_assembly: 'roadside-national-assembly',
  transcorp_hilton: 'roadside-transcorp-hilton',
  eagle_square: 'abuja-eagle-square',
  central_bank_abuja: 'roadside-cbn-abuja',
  millennium_tower: 'roadside-millennium-tower',
  wuse_market: 'roadside-wuse-market',
  jabi_lake_mall: 'roadside-jabi-lake-mall',
  jabi_lake_park: 'roadside-jabi-lake-park',
  jabi_lake_waterfront: 'roadside-jabi-lake-park',
  millennium_park: 'roadside-millennium-park',
  millennium_park_abuja: 'roadside-millennium-park',
  national_hospital_abuja: 'roadside-national-hospital-abuja',
  mile_one_market: 'roadside-mile-one-market',
  ph_mall: 'roadside-ph-mall',
  pleasure_park: 'roadside-pleasure-park',
  rivers_govt_house: 'roadside-rivers-govt-house',
  ph_waterfront: 'ph-waterfront',
  // Port Harcourt
  ph_refinery_hub: 'ph-refinery-complex',
  ph_airport_omagwa: 'ph-airport',
  bole_king_ph: 'ph-bole-king',
  uniport_campus: 'ph-uniport',
  waterlines_motor_park: 'ph-transit-hub',
  delta_bank_ph: 'atm-delta-bank-ph',
  // Lagos
  jibowu_motor_park: 'jibowu-park-tickets',
  quilox_vi: 'quilox-club',
  national_stadium: 'surulere-stadium',
  national_theatre: 'dest_lagos_national_theatre',
  apapa_port: 'apapa-port',
  nike_art_gallery: 'nike-art-gallery',
  computer_village: 'computer-village',
  cchub_yaba: 'yaba-cchub',
  lekki_bridge: 'lekki-bridge',
  eko_atlantic_tower: 'vi-tower',
};

export class HUD {
  /** Opens the Today panel (set by the game) */
  public onOpenToday: (() => void) | null = null;
  /** Opens the account Sign In / Create account overlay (set by the game) */
  public onOpenSignIn: ((mode: 'register' | 'login') => boolean) | null = null;
  private container: HTMLDivElement;
  private interactionCard: HTMLDivElement;
  private drivingHudEl!: HTMLDivElement;
  public proximityPromptEl: HTMLDivElement | null = null;
  public promptLabelEl: HTMLSpanElement | null = null;
  public currentInteractionTarget: InteractionTarget | null = null;
  public creatorModal!: CharacterCreatorModal;
  private inventoryModal!: InventoryModal;
  private atmModal!: ATMModal;
  public phoneModal!: PhoneModal;
  public economyModal!: EconomyModal;
  public travelModal!: TravelModal;
  public interstateModal!: InterStateModal;
  public worldMapUI!: WorldMapUI;
  public questModal!: QuestModal;
  private questManager: QuestManager;
  private player!: Player;
  private world?: World;
  private backend: BackendService;
  public currentActiveObject: InteractiveObject | null = null;

  public onExitVehicle?: () => void;
  /** The player's damaged car, if there is one to fix at the mechanic: what it costs, what is done, and the doing of it */
  public carRepair: (() => { car: string; cost: number; work: string; fix: () => void } | null) | null = null;
  /** The player greeted, shook hands with or chatted to this person */
  public onSpokenTo?: (id: string) => void;
  public onHonkVehicle?: () => void;
  /** A trafficator: -1 left, 1 right; the same again puts it off */
  public onSignal?: (side: -1 | 1) => void;
  public onAutoDrive?: () => void;
  public onRefuelVehicle?: () => void;
  /** Opens the pump at a filling station (or the nearest one's directions) */
  public onOpenPump?: (stationId?: string) => void;
  /** Opens another player's card (by their id) */
  public onOpenProfile?: (playerId: string) => void;
  /** A cab to a point in the city: the fare is taken and the ride is ridden */
  public onRideTo?: (point: THREE.Vector3, name: string, fare: number) => void;
  public onEnterVehicle?: (vehicleId: string) => void;
  public onEnterInterior?: (buildingId: string, comeOutAt?: THREE.Vector3) => void;
  /** Plays a trip to a place in a vehicle, then `arrived`; false if it cannot be played (set by the game) */
  public onJourney?: (dest: DestinationDefinition, transport: TransportOption, arrived: () => void) => boolean;
  /** Directions on the road to a place, for driving there yourself (set by the game); false if it cannot be done */
  public onDriveTo?: (name: string, at: THREE.Vector3) => boolean;
  /** Into another room of the building the player is in (up in a lift, through a room's door) */
  public onRideInterior?: (id: string, spawnAt: THREE.Vector3, spawnYaw: number) => void;
  /** Out of the room to a given point outside, not back the way the player came in */
  public onLeaveInteriorTo?: (comeOutAt: THREE.Vector3, facing?: number) => void;
  public onExitInterior?: () => void;
  /** Opens the buka's menu; a table number seats the player at that table */
  public onOpenBukaMenu?: (preferTable?: number) => void;
  public onShopAction?: (objectId: string) => void;
  public onVendorAction?: (objectId: string) => void;
  /** A plot of land's board was used: open what is known about that plot */
  /** The cell's card, when the player is the one in it: shown by the game, true if it did (src/life/Police.ts) */
  public onCellCard: (() => boolean) | null = null;
  /** Stopped at a checkpoint with no papers: the game arrests the player, true if it did */
  public onNoPapers: (() => boolean) | null = null;
  public onPlotAction?: (plotId: string) => void;
  /** Compound gate toggled */
  public onGateAction?: (plotId?: string) => void;
  /** A nearby place was pressed on the bar: walk there */
  public onWalkToPlace?: (place: InteractiveObject) => void;
  /** Walk to a point in the city by the streets; `then` runs on getting there */
  public onWalkTo?: (point: THREE.Vector3, then?: () => void) => void;
  /** The way on foot from where the player stands to a point in the city they are in */
  public wayTo?: (x: number, z: number) => { points: Array<{ x: number; z: number }>; metres: number } | null;
  /** Something wants the street camera somewhere in particular: a seat with a view, say */
  public onLookFrom?: (yaw: number, pitch: number, distance: number) => void;
  /** Stations inside buildings that are used by walking up and doing something with the hands or talking */
  private static readonly ACTED_OUT = /^(hosp_|police_|unilag_|airport_|bank_)/;
  private actingOut = false;
  /** Sitting down with someone: can it be done, and do it */
  public canSitWith?: (objectId: string) => boolean;
  public onSitWith?: (objectId: string) => void;
  /** Starts something at home: the id of the bed, sofa, fridge or drum that was used */
  public onHomeActivity?: (objectId: string) => void;
  public onNavigateMode?: (mode: 'street' | 'home' | 'map') => void;
  public onRotateCamera?: (deltaYaw: number) => void;
  public onResetCamera?: () => void;
  public onCycleCameraPreset?: () => string;
  public onOpenPhotoMode?: () => void;
  public onToggleShowcase?: () => void;
  /** Opens the music player */
  public onOpenMusic?: () => void;
  public currentNavMode: 'street' | 'home' | 'map' = 'street';

  /** Back to the street from the map (a ride starting is seen from the street, not behind the map) */
  public leaveMap(): void {
    this.currentNavMode = 'street';
    document.getElementById('nav-btn-map')?.classList.remove('active');
    this.worldMapUI.close();
    UIStateManager.getInstance().setMode('street');
    this.onNavigateMode?.('street');
  }

  constructor() {
    this.backend = BackendService.getInstance();
    this.inventoryModal = new InventoryModal();
    this.atmModal = new ATMModal();
    this.inventoryModal.onOpenATM = () => this.goToCashMachine();
    // At the bank's own machine, the player is seen taking the cash or feeding it in
    this.atmModal.onCashMoved = () => {
      if (this.world?.interiorManager.currentInterior?.type !== 'bank' || !this.player) return;
      InteractionDirector.get().perform({ id: 'atm cash', actor: this.player.actor, animation: { arms: 'reach' }, seconds: 0.9 });
    };
    this.phoneModal = new PhoneModal();
    this.phoneModal.onFastTravel = (pos, name) => {
      this.currentNavMode = 'street';
      this.worldMapUI.close();
      const radar = document.getElementById('street-radar-bar');
      if (radar) radar.style.display = 'flex';
      const decorBar = document.getElementById('house-decor-bar');
      if (decorBar) decorBar.style.display = 'none';
      this.player?.mesh.position.set(pos.x, pos.y, pos.z);
      this.showNotification(`📍 Arrived at your residence: ${name}!`);
      this.onNavigateMode?.('street');
    };
    this.economyModal = new EconomyModal();
    this.economyModal.onFastTravel = this.phoneModal.onFastTravel;
    this.travelModal = new TravelModal();
    this.interstateModal = new InterStateModal();
    this.worldMapUI = new WorldMapUI();
    this.questManager = QuestManager.getInstance();
    this.questModal = new QuestModal();

    this.container = document.createElement('div');
    this.container.id = 'hud-overlay';
    this.container.innerHTML = `
      <!-- Top Status Header (Viral Lagos Life Replica) -->
      <header class="hud-header">
        <!-- Top Left Badges (Match, Music, Gem Hunt & Mission Tracker) -->
        <div class="hud-top-left-badges">
          <div class="top-badge quest-badge" id="badge-super-eagles" title="Story Quests & Narrative Missions">
            <span class="badge-icon">🎯</span>
            <div class="badge-text">
              <span class="badge-title">Naija Story Quests</span>
              <span class="badge-sub">Multi-City Narrative</span>
            </div>
          </div>
          <div class="top-badge music-badge" id="badge-afrobeats" title="Play Afrobeats Radio">
            <span class="badge-icon">🎶</span>
            <div class="badge-text">
              <span class="badge-title">Play some music</span>
              <span class="badge-sub">+2 Mood Boost</span>
            </div>
          </div>
          <div class="top-badge gem-badge" id="badge-today" title="Today's hustle, the life ladder and your album">
            <span class="badge-icon">🔥</span>
            <div class="badge-text">
              <span class="badge-title">Today's hustle</span>
              <span class="badge-sub" id="badge-today-sub">Three hustles a day</span>
            </div>
          </div>

          <!-- HUD Active Mission Tracker Card (Track B3) -->
          <div class="hud-quest-tracker" id="hud-quest-tracker">
            <div class="quest-tracker-header" id="quest-tracker-click-header" title="Open Nigeria Story Quests & Missions">
              <span class="tracker-icon">🎯</span>
              <div class="tracker-title-box">
                <span class="tracker-arc" id="tracker-quest-arc">LAGOS ARC</span>
                <h5 class="tracker-title" id="tracker-quest-title">Ch. 1: Mainland Hustle</h5>
              </div>
              <button class="btn-tracker-toggle" id="btn-tracker-toggle" title="Minimize/Expand Tracker">▾</button>
            </div>
            <div class="tracker-body" id="tracker-body">
              <div class="tracker-objectives" id="tracker-objectives-list">
                <div class="tracker-obj-item">
                  <span class="obj-dot">○</span>
                  <span>Complete any street job shift or hustle minigame</span>
                </div>
              </div>
              <div class="tracker-reward-line">
                <span id="tracker-rewards-text">💰 ₦15,000 • ⭐ +20 Cred</span>
              </div>
            </div>
          </div>
        </div>

        <!-- Center Floating Pill Bar -->
        <div class="hud-center-pill-bar">
          <div class="pill-item time-pill" id="hud-time-pill" title="World Clock • Click the clock to toggle Real-Time (WAT) / Simulated time presets" style="cursor: pointer;">
            <button type="button" id="hud-weather-btn" class="hud-weather-btn" title="Weather • Click to cycle (sunny → rain → storm → harmattan). Or open with ?weather=rainy" aria-label="Cycle weather">
              <span id="hud-weather-icon">☀️</span>
              <span id="hud-weather-label" class="hud-weather-label">Sunny</span>
            </button>
            <span id="hud-clock-val">Wed 7 • 1:18 PM</span>
            <span id="hud-light-icon" class="hud-light-icon" data-light="on" title="NEPA light where you are">💡</span>
          </div>
          <div class="pill-item mood-pill" id="pill-mood" title="Current Character Mood">
            <span id="hud-mood-icon">😄</span>
            <span id="hud-mood-val">Very Happy</span>
          </div>
          <div class="hud-vitals-bar" id="hud-vitals-bar">
            <div class="vital-item vital-health" title="Health">
              <span class="vital-icon">❤️</span>
              <div class="vital-track"><div class="vital-fill" id="vital-fill-health" style="width: 100%;"></div></div>
              <span class="vital-val" id="vital-val-health">100%</span>
            </div>
            <div class="vital-item vital-energy" title="Energy">
              <span class="vital-icon">⚡</span>
              <div class="vital-track"><div class="vital-fill" id="vital-fill-energy" style="width: 100%;"></div></div>
              <span class="vital-val" id="vital-val-energy">100%</span>
            </div>
            <div class="vital-item vital-hunger" title="Hunger">
              <span class="vital-icon">🍗</span>
              <div class="vital-track"><div class="vital-fill" id="vital-fill-hunger" style="width: 80%;"></div></div>
              <span class="vital-val" id="vital-val-hunger">80%</span>
            </div>
            <div class="vital-item vital-cred" title="Street Cred">
              <span class="vital-icon">⭐</span>
              <div class="vital-track"><div class="vital-fill" id="vital-fill-cred" style="width: 25%;"></div></div>
              <span class="vital-val" id="vital-val-cred">25</span>
            </div>
          </div>
          <div class="pill-item online-pill" id="hud-online-pill" title="Toggle FPS & Render Stats [F3]" style="cursor: pointer;">
            <span>👥</span>
            <span>17.6m • <strong style="color: #4ade80;">🟢 85k online</strong></span>
          </div>
          <div class="pill-item perf-pill" id="hud-perf-pill" style="display: none; font-size: 11px; background: rgba(0,0,0,0.65); border: 1px solid rgba(56, 189, 248, 0.4); color: #38bdf8;">
            <span id="perf-fps">60 FPS</span> • <span id="perf-ms">16ms</span> • <span id="perf-draws">40 draws</span> • <span id="perf-speed">0m/s [IDLE]</span>
          </div>
          <button class="sound-toggle-btn" id="hud-sound-toggle" title="Toggle Afrobeats Radio">🔊</button>
          <div class="pill-item money-pill-large" id="pill-money-wrap">
            <span id="hud-money">₦25,000</span>
            <button class="btn-quick-deposit" id="btn-quick-topup" title="Go to the nearest cash machine to take cash out or pay it in">+</button>
          </div>
        </div>

        <!-- Studio Showcase Floating Trigger [F9] -->
        <button class="quality-showcase-floating-btn" id="hud-quality-showcase-btn" title="Realistic Character & Vehicle Studio Showcase [F9]" style="position: fixed; bottom: 84px; right: 20px; z-index: 999; cursor: pointer; background: linear-gradient(135deg, #0284c7, #0369a1); border: 1px solid #38bdf8; color: #ffffff; font-weight: 700; border-radius: 999px; padding: 6px 14px; font-size: 11px; display: inline-flex; align-items: center; gap: 6px; box-shadow: 0 4px 14px rgba(0,0,0,0.5);">
          <span>✨</span>
          <span>Showcase [F9]</span>
        </button>

        <!-- Top Right Mini District Indicator & Camera View Switcher -->
        <div class="hud-top-right-group">
          <button class="btn-camera-view-toggle" id="btn-camera-view-toggle" title="Switch Camera View [V] (Third-Person / Street / Isometric / Aerial)">
            <span>🎥</span>
            <span id="cam-preset-label">STREET</span>
          </button>
          <button class="btn-camera-view-toggle" id="btn-photo-mode-toggle" title="Photo Mode [P] • Snap & Grade Shots" style="border-color: rgba(56, 189, 248, 0.4); background: rgba(56, 189, 248, 0.15); color: #38bdf8;">
            <span>📸</span>
            <span>PHOTO</span>
          </button>
          <button class="btn-camera-view-toggle hud-cloud-pill" id="hud-btn-cloud-sync" title="Whether this life is saved to your account" style="border-color: rgba(34, 197, 94, 0.4); background: rgba(34, 197, 94, 0.15); color: #4ade80;">
            <span class="cloud-dot-live">🟢</span>
            <span id="hud-online-count">1 Online</span> • <span id="hud-cloud-status">Guest: sign up to keep your progress</span>
          </button>
          <div class="hud-location">
            <span class="flag">🇳🇬</span>
            <div class="loc-details">
              <span class="loc-name" id="hud-loc-name">Lagos Island</span>
              <span class="loc-sub" id="hud-loc-sub">Broad Street</span>
            </div>
          </div>
        </div>
      </header>

      <!-- Street Distance Radar (Appears during Street Walk) -->
      <div class="street-radar-bar" id="street-radar-bar">
        <div class="radar-header-pill">
          <span>📍</span>
          <span id="radar-loc-title">Nearby</span>
        </div>
        <div class="radar-pills-row" id="radar-pills"></div>
      </div>

      <!-- Aerial Map City Switcher Bar (Appears when Map is active) -->
      <div class="map-city-switcher" id="map-city-switcher" style="display: none;">
        <div class="city-switch-tabs">
          <button class="city-tab active" data-city="lagos">🏖️ Lagos</button>
          <button class="city-tab" data-city="abuja">⛰️ Abuja</button>
          <button class="city-tab" data-city="port_harcourt">🛢️ Port Harcourt</button>
        </div>
        <div class="map-filter-pills">
          <button class="map-filter-btn active" id="btn-walk-street">🚶 Walk Street</button>
          <button class="map-filter-btn" id="btn-open-interstate">✈️ Book Flights [M]</button>
        </div>
      </div>

      <!-- House Mode Toolbar (Buy mode on top-left, 88 Catalogue on bottom-center) (Screenshot 5) -->
      <div class="house-decor-bar" id="house-decor-bar" style="display: none;">
        <button class="house-buy-mode-btn" id="btn-house-buy-mode">Buy mode</button>
        <button class="house-catalogue-btn" id="btn-house-catalogue">
          <span style="font-size: 15px;">㗊</span>
          <span>Catalogue</span>
        </button>
      </div>

      <!-- Bottom Master Navigation Bar (Home | Buy | Map | Phone) -->
      <div class="bottom-master-nav">
        <button class="master-nav-item" id="nav-btn-home" title="Apartment Flat Interior">
          <span class="nav-icon"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 10.6L12 3.8l8.5 6.8"/><path d="M5.8 9.2V19a1.2 1.2 0 0 0 1.2 1.2h3.6v-5.6h2.8v5.6H17a1.2 1.2 0 0 0 1.2-1.2V9.2"/></svg></span>
          <span class="nav-label">Home</span>
        </button>
        <button class="master-nav-item" id="nav-btn-buy" title="Real Estate, Cars & Businesses">
          <span class="nav-icon"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5.2 8h13.6l-1 11.4a1.4 1.4 0 0 1-1.4 1.3H7.6a1.4 1.4 0 0 1-1.4-1.3z"/><path d="M8.8 10.5V7a3.2 3.2 0 0 1 6.4 0v3.5"/></svg></span>
          <span class="nav-label">Buy</span>
        </button>
        <button class="master-nav-item" id="nav-btn-map" title="Aerial City World Map">
          <span class="nav-icon"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4.5L3.8 6.6v13l5.2-2.1 6 2.1 5.2-2.1v-13L15 6.6z"/><path d="M9 4.5v13M15 6.6v13"/></svg></span>
          <span class="nav-label">Map</span>
        </button>
        <button class="master-nav-item" id="nav-btn-phone" title="Smartphone OS [Key P]">
          <span class="nav-icon"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6.5" y="2.8" width="11" height="18.4" rx="2.6"/><path d="M10.6 18h2.8"/></svg></span>
          <span class="nav-label">Phone</span>
          <span class="nav-badge">8</span>
        </button>
      </div>

      <!-- Bottom Guidance & Quick Emote Bar -->
      <footer class="hud-footer">
        <div class="emote-bar">
          <span class="emote-bar-title">Moves:</span>
          <button class="emote-btn" id="emote-zanku" title="Shortcut: Key 1">
            <span>🕺</span>
            <span>Zanku [1]</span>
          </button>
          <button class="emote-btn" id="emote-groove" title="Shortcut: Key 2">
            <span>🎶</span>
            <span>Afrobeats [2]</span>
          </button>
          <button class="emote-btn" id="emote-salute" title="Shortcut: Key 3">
            <span>🎖️</span>
            <span>Salute [3]</span>
          </button>
        </div>
      </footer>

      <!-- Floating Camera Orbit Controls (360° View) -->
      <div class="camera-rotate-widget" id="camera-rotate-widget">
        <button class="cam-rot-btn" id="btn-cam-left" title="Rotate View Left [Q] or Right-Click Drag">
          <span>↺</span>
          <span class="cam-btn-lbl">Q</span>
        </button>
        <button class="cam-rot-btn cam-center" id="btn-cam-reset" title="Reset Camera View [⊙]">
          <span>⊙</span>
        </button>
        <button class="cam-rot-btn" id="btn-cam-right" title="Rotate View Right [R] or Right-Click Drag">
          <span class="cam-btn-lbl">R</span>
          <span>↻</span>
        </button>
      </div>

      <!-- Interaction Modal / Card -->
      <div class="interaction-card" id="interaction-card" style="display: none;">
        <button class="card-close" id="card-close">&times;</button>
        <span class="card-tag" id="card-category">Food & Health</span>
        <h2 class="card-title" id="card-title">Mama Put Buka</h2>
        <p class="card-desc" id="card-desc">Hot Jollof rice, plantain, and pepper soup.</p>
        <div id="card-biz-meta" style="display: none; background: rgba(15, 23, 42, 0.7); border: 1px solid rgba(56, 189, 248, 0.3); border-radius: 8px; padding: 8px 12px; margin-bottom: 12px; font-size: 13px;">
          <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
            <span style="color: #94a3b8;">Status: <strong id="card-biz-status" style="color: #4ade80;">OPEN</strong></span>
            <span style="color: #94a3b8;">Owner: <strong id="card-biz-owner" style="color: #f8fafc;">NPC</strong></span>
          </div>
          <div style="display: flex; justify-content: space-between;">
            <span style="color: #94a3b8;">Daily Revenue: <strong id="card-biz-revenue" style="color: #fbbf24;">₦45,000</strong></span>
            <span style="color: #38bdf8; font-weight: 500;">Commercial Hub</span>
          </div>
        </div>
        <div class="card-actions">
          <button class="btn-primary" id="card-action-btn">Enter / Order</button>
          <button class="btn-secondary" id="card-biz-btn" style="display: none;">💼 View Business [E]</button>
        </div>
        <div class="card-social" id="card-social" style="display: none;">
          <span class="card-social-label" id="card-social-label">Stranger</span>
          <button class="card-social-btn" id="card-wave-btn" style="display: none;">👋 Wave</button>
          <button class="card-social-btn" id="card-greet-btn" style="display: none;">🙏 Greet</button>
          <button class="card-social-btn" id="card-shake-btn" style="display: none;">🤝 Shake hands</button>
          <button class="card-social-btn" id="card-chat-btn" style="display: none;">💬 Chat</button>
          <button class="card-social-btn" id="card-sit-btn" style="display: none;">🪑 Sit together</button>
          <button class="card-social-btn" id="card-block-btn" style="display: none;">🚫 Block</button>
          <button class="card-social-btn" id="card-report-btn" style="display: none;">⚑ Report</button>
        </div>
      </div>

      <!-- Driving HUD Widget (Speedometer & Controls) -->
      <div class="driving-hud-panel" id="driving-hud" style="display: none;">
        <div class="speedo-box">
          <span class="speedo-val" id="speedo-val">0</span>
          <span class="speedo-unit">KM/H</span>
          <span class="speedo-area" id="speedo-area"></span>
        </div>
        <div class="driving-meta-box">
          <h4 id="driving-veh-name">Danfo Minibus</h4>
          <span class="driving-hint">WASD / Arrows to drive • SPACE handbrake • V bonnet or chase view</span>
          <div class="driving-stats-strip" style="display: flex; gap: 10px; margin-top: 4px; font-size: 11px;">
            <span id="driving-fuel-pill" style="color: #4ade80; font-weight: 700;">⛽ <span id="driving-fuel-val">85%</span></span>
            <span id="driving-transit-pill" style="color: #facc15; font-weight: 700; display: none;">👥 <span id="driving-passengers-val">0/8</span> • <span id="driving-fares-val">₦0</span></span>
          </div>
        </div>
        <div class="driving-actions-bar">
          <button class="btn-hud-refuel" id="btn-drive-refuel" title="Refuel Fuel Tank [Key R]" style="background: #059669; color: #fff; border: 0; padding: 6px 12px; border-radius: 8px; font-weight: 700; cursor: pointer; font-size: 11px;">⛽ Refuel [R]</button>
          <button class="btn-hud-horn" id="btn-drive-auto" title="The car drives itself [Key K]">🚗 Auto [K]</button>
          <button class="btn-hud-horn sig-left" data-signal="-1" title="Left trafficator [Key <]">◀ [&lt;]</button>
          <button class="btn-hud-horn" id="btn-drive-horn" title="Honk Horn [Key H]">📢 Honk [H]</button>
          <button class="btn-hud-horn sig-right" data-signal="1" title="Right trafficator [Key >]">[&gt;] ▶</button>
          <button class="btn-hud-gate" id="btn-drive-gate" title="Open / Close Compound Gate [Key G / O]" style="display: none; background: #0284c7; color: #fff; border: 0; padding: 6px 12px; border-radius: 8px; font-weight: 700; cursor: pointer; font-size: 11px;">🚪 Open Gate [G]</button>
          <button class="btn-hud-exit-veh" id="btn-drive-exit" title="Exit Vehicle [Key F]">🚪 Exit [F]</button>
        </div>
        <div class="drive-seller-desk" id="driving-hawker-pill" hidden><span></span><button type="button" id="btn-traffic-water">pure water ₦100 [J]</button><button type="button" id="btn-traffic-gala">gala ₦250 [G]</button><button type="button" id="btn-traffic-no" aria-label="No, thank you">✕</button></div>
      </div>

      <!-- The place whose grounds the player is on: the way in, beside whatever else is close -->
      <button class="hud-enter-here" id="hud-enter-here" type="button" style="display: none;"></button>

      <!-- Contextual Interaction Proximity Prompt Pill -->
      <div class="hud-proximity-prompt" id="hud-proximity-prompt" style="display: none;">
        <span class="prompt-key-badge">E</span>
        <span class="prompt-label" id="hud-prompt-label">Enter Hospital</span>
      </div>
    `;

    document.body.appendChild(this.container);

    this.interactionCard = document.getElementById('interaction-card') as HTMLDivElement;
    this.drivingHudEl = document.getElementById('driving-hud') as HTMLDivElement;
    this.proximityPromptEl = document.getElementById('hud-proximity-prompt') as HTMLDivElement;
    this.promptLabelEl = document.getElementById('hud-prompt-label') as HTMLSpanElement;

    document.getElementById('btn-traffic-water')?.addEventListener('click', () => {
      LagosStreetLifeSystem.getInstance().buyFromWindowHawker('water');
    });
    document.getElementById('btn-traffic-gala')?.addEventListener('click', () => {
      LagosStreetLifeSystem.getInstance().buyFromWindowHawker('gala');
    });
    document.getElementById('btn-traffic-no')?.addEventListener('click', () => LagosStreetLifeSystem.getInstance().waveOffWindowHawker());
    document.getElementById('btn-drive-gate')?.addEventListener('click', () => {
      this.onGateAction?.();
    });

    document.getElementById('hud-enter-here')?.addEventListener('click', (event) => {
      event.stopPropagation();
      this.enterHereRun?.();
    });

    this.proximityPromptEl?.addEventListener('click', () => {
      this.executeCurrentInteraction();
    });

    const closeBtn = document.getElementById('card-close') as HTMLButtonElement;
    closeBtn.addEventListener('click', () => this.hideInteractionCard());

    const actionBtn = document.getElementById('card-action-btn') as HTMLButtonElement;
    actionBtn.addEventListener('click', () => this.handleCardAction());

    // Wave, greet, shake hands or chat with whoever this card is about; they answer in kind
    const social = (buttonId: string, kind: 'wave' | 'greet' | 'handshake' | 'chat') => {
      document.getElementById(buttonId)?.addEventListener('click', () => {
        const obj = this.currentActiveObject;
        this.hideInteractionCard();
        if (!obj) return;
        const me = this.player.actor;
        const person = InteractionDirector.get().actorFor(obj.id);

        if (!person) {
          // Another player online: the gesture is made here and they are told about it
          if (!obj.id.startsWith('remote_player_') || (kind !== 'wave' && kind !== 'greet')) return;
          const made = gestureToward(kind, me, obj.mesh.position.clone());
          if (made.ok) {
            NetworkManager.getInstance()?.sendSocial(obj.id.replace('remote_player_', ''), kind);
            Ties.get().grow(obj.id.replace('remote_player_', ''), obj.name, 4);
          }
          else this.showNotification('Finish what you are doing first.');
          return;
        }

        const interiors = this.world?.interiorManager;
        const inside = interiors?.isPlayerInside() ?? false;
        const options = { nav: inside ? interiors?.getActiveNav() ?? null : null, standAt: inside ? obj.interactionPoint : undefined };
        const result = kind === 'wave' ? waveAt(me, person)
          : kind === 'greet' ? greet(me, person)
          : kind === 'handshake' ? shakeHands(me, person, options)
          : chatWith(me, person, options);
        if (!result.ok) {
          this.showNotification(result.reason && result.reason !== 'busy' ? result.reason : 'Finish what you are doing first.');
        } else if (kind !== 'wave') this.onSpokenTo?.(obj.id);
      });
    };
    social('card-wave-btn', 'wave');
    social('card-greet-btn', 'greet');
    social('card-shake-btn', 'handshake');
    social('card-chat-btn', 'chat');

    // Another player online: stop hearing from them, or tell the game team about them
    const safety = (buttonId: string, run: (online: OnlineAccount, id: string, name: string) => Promise<string>) => {
      document.getElementById(buttonId)?.addEventListener('click', async () => {
        const obj = this.currentActiveObject;
        const online = OnlineAccount.get();
        this.hideInteractionCard();
        if (!obj || !online || !obj.id.startsWith('remote_player_')) return;
        this.showNotification(await run(online, obj.id.replace('remote_player_', ''), obj.name));
      });
    };
    safety('card-block-btn', async (online, id, name) => {
      const done = await online.block(id);
      if (!done.ok) return 'That did not go through. Try again.';
      NetworkManager.getInstance()?.blockLocally(id);
      return `You will not hear from ${name} again.`;
    });
    safety('card-report-btn', async (online, id, name) => {
      // What they said lately goes with the report, so the game team can see it
      const said = [...document.querySelectorAll('.chat-msg')]
        .map((el) => el.textContent?.replace(/\s+/g, ' ').trim() ?? '')
        .filter((line) => line.startsWith(`${name}:`))
        .slice(-10)
        .join(' / ');
      const done = await online.reportPlayer(id, 'Reported from their card', said);
      return done.ok ? `${name} has been reported. The game team will look at it.` : 'The report did not go through. Try again.';
    });

    document.getElementById('card-sit-btn')?.addEventListener('click', () => {
      const obj = this.currentActiveObject;
      this.hideInteractionCard();
      if (obj) this.onSitWith?.(obj.id);
    });

    const bizBtn = document.getElementById('card-biz-btn') as HTMLButtonElement;
    bizBtn.addEventListener('click', () => {
      const piece = this.currentActiveObject && PlaceActions.get(`${this.currentActiveObject.id}:move`);
      if (piece && this.player) {
        this.hideInteractionCard();
        piece.run(this.placeHost());
        return;
      }
      if (this.currentActiveObject) {
        const id = this.currentActiveObject.id;
        this.hideInteractionCard();
        // The estate office: the homes to let and for sale, as the phone lists them. Someone with
        // no home is shown what they can pay for now, cheapest first.
        if (id === 'villa-compound' || id === 'palm-view-flats') {
          const homeless = !this.backend.getData().properties.some((p) => p.status === 'owned' || p.status === 'rented' || p.status === 'purchased');
          this.phoneModal.openApp('property', homeless ? 'afford' : '');
        } else this.economyModal.open(id);
      }
    });

    // Subscribe to live backend updates
    this.backend.subscribe(this.onDataUpdate.bind(this));
  }

  private onDataUpdate(data: PlayerAccount): void {
    const moneyEl = document.getElementById('hud-money');
    if (moneyEl) {
      {
        // Top bar shows what the player can spend (cash + bank). Pocket-only ₦0 with a full
        // bank looked like a display bug on phone; title still splits cash vs bank.
        const cash = data.walletCash ?? 0;
        const bank = data.bank?.balance ?? 0;
        const naira = cash + bank;
        const usd = data.walletUsd ?? 0;
        const gbp = data.walletGbp ?? 0;
        const hard = [usd > 0 ? `$${usd.toLocaleString()}` : '', gbp > 0 ? `£${gbp.toLocaleString()}` : ''].filter(Boolean).join(' · ');
        moneyEl.textContent = hard ? `₦${naira.toLocaleString()} · ${hard}` : `₦${naira.toLocaleString()}`;
        moneyEl.title = `Cash ₦${cash.toLocaleString()} · Bank ₦${bank.toLocaleString()}`;
      }
    }

    const health = Math.round(data.stats.health ?? 100);
    const energy = Math.round(data.stats.energy);
    const hunger = Math.round(data.stats.hunger);
    const cred = Math.round(data.stats.streetCred);

    const hFill = document.getElementById('vital-fill-health');
    const hVal = document.getElementById('vital-val-health');
    if (hFill && hVal) {
      hFill.style.width = `${health}%`;
      hVal.textContent = `${health}%`;
      hFill.parentElement?.classList.toggle('vital-critical', health < 25);
    }

    const eFill = document.getElementById('vital-fill-energy');
    const eVal = document.getElementById('vital-val-energy');
    if (eFill && eVal) {
      eFill.style.width = `${energy}%`;
      eVal.textContent = `${energy}%`;
      eFill.parentElement?.classList.toggle('vital-critical', energy < 20);
    }

    const huFill = document.getElementById('vital-fill-hunger');
    const huVal = document.getElementById('vital-val-hunger');
    if (huFill && huVal) {
      huFill.style.width = `${hunger}%`;
      huVal.textContent = `${hunger}%`;
      huFill.parentElement?.classList.toggle('vital-critical', hunger < 20);
    }

    const cFill = document.getElementById('vital-fill-cred');
    const cVal = document.getElementById('vital-val-cred');
    if (cFill && cVal) {
      cFill.style.width = `${cred}%`;
      cVal.textContent = `${cred}`;
    }

    // Dynamic Mood
    const moodIcon = document.getElementById('hud-mood-icon');
    const moodVal = document.getElementById('hud-mood-val');
    if (moodIcon && moodVal) {
      if (hunger <= 0 || health < 30) {
        moodIcon.textContent = '😫';
        moodVal.textContent = 'Starving';
      } else if (hunger < 25) {
        moodIcon.textContent = '🤤';
        moodVal.textContent = 'Hungry';
      } else if (energy < 20) {
        moodIcon.textContent = '😴';
        moodVal.textContent = 'Exhausted';
      } else if (energy > 75 && hunger > 70) {
        moodIcon.textContent = '🔥';
        moodVal.textContent = 'Odogwu Fresh';
      } else {
        moodIcon.textContent = '😄';
        moodVal.textContent = 'Very Happy';
      }
    }
  }

  public init(player: Player, world?: World): void {
    this.player = player;
    this.world = world;
    if (world) this.economyModal.setWorld(world);
    this.creatorModal = new CharacterCreatorModal(player);

    const uiState = UIStateManager.getInstance();
    uiState.registerModal('character-creator', {
      id: 'character-creator',
      close: () => this.creatorModal.close(),
      isOpen: () => this.creatorModal.isOpen,
    });
    uiState.registerModal('inventory', {
      id: 'inventory',
      close: () => this.inventoryModal.close(),
      isOpen: () => this.inventoryModal.isOpen,
    });
    uiState.registerModal('atm', {
      id: 'atm',
      close: () => this.atmModal.close(),
      isOpen: () => this.atmModal.isOpen,
    });
    uiState.registerModal('economy', {
      id: 'economy',
      close: () => this.economyModal.close(),
      isOpen: () => this.economyModal.isOpen,
    });
    uiState.registerModal('travel', {
      id: 'travel',
      close: () => this.travelModal.close(),
      isOpen: () => this.travelModal.isOpen,
    });
    uiState.registerModal('interstate', {
      id: 'interstate',
      close: () => this.interstateModal.close(),
      isOpen: () => this.interstateModal.isOpen,
    });
    uiState.registerModal('phone', {
      id: 'phone',
      close: () => this.phoneModal.close(),
      isOpen: () => this.phoneModal.isOpen,
    });
    uiState.registerModal('quest', {
      id: 'quest',
      close: () => this.questModal.close(),
      isOpen: () => this.questModal.isOpen,
    });
    uiState.registerModal('house-catalogue', {
      id: 'house-catalogue',
      close: () => HouseDecorationSystem.getInstance().closeCatalogueModal(),
      isOpen: () => HouseDecorationSystem.getInstance().isCatalogueOpen(),
    });

    document.getElementById('open-wardrobe-btn')?.addEventListener('click', () => {
      this.creatorModal.toggle();
    });

    document.getElementById('open-inventory-btn')?.addEventListener('click', () => {
      this.inventoryModal.toggle();
    });

    document.getElementById('open-atm-btn')?.addEventListener('click', () => {
      this.goToCashMachine();
    });

    document.getElementById('open-phone-btn')?.addEventListener('click', () => {
      this.phoneModal.toggle();
    });

    document.getElementById('open-econ-btn')?.addEventListener('click', () => {
      this.economyModal.toggle();
    });

    document.getElementById('open-travel-btn')?.addEventListener('click', () => {
      this.travelModal.toggle();
    });

    document.getElementById('open-interstate-btn')?.addEventListener('click', () => {
      this.interstateModal.toggle(this.world?.cityManager.currentCityId);
    });

    document.getElementById('hud-weather-btn')?.addEventListener('click', (e) => {
      e.stopPropagation(); // don't also cycle the world clock
      e.preventDefault();
      if (!this.world) return;
      const newW = this.world.weather.cycleWeather();
      this.updateWeatherButton(newW);
      showGameToast(`🌦️ ${this.world.weather.getWeatherLabel()}`, 'info', 2800);
    });

    document.getElementById('btn-drive-exit')?.addEventListener('click', () => {
      this.onExitVehicle?.();
    });

    document.getElementById('btn-drive-auto')?.addEventListener('click', () => this.onAutoDrive?.());
    document.getElementById('btn-drive-horn')?.addEventListener('click', () => {
      this.onHonkVehicle?.();
    });

    document.querySelectorAll<HTMLElement>('#driving-hud [data-signal]').forEach((b) => b.addEventListener('click', () => this.onSignal?.(b.dataset.signal === '-1' ? -1 : 1)));

    document.getElementById('btn-drive-refuel')?.addEventListener('click', () => {
      this.onRefuelVehicle?.();
    });

    // Emote buttons
    document.getElementById('emote-zanku')?.addEventListener('click', () => {
      this.player.playEmote('zanku', 4.0);
    });

    document.getElementById('emote-groove')?.addEventListener('click', () => {
      this.player.playEmote('groove', 4.0);
    });

    document.getElementById('emote-salute')?.addEventListener('click', () => {
      this.player.playEmote('salute', 3.0);
    });

    // Camera Orbit & View Controls
    document.getElementById('btn-cam-left')?.addEventListener('click', () => {
      this.onRotateCamera?.(Math.PI / 4);
    });

    document.getElementById('btn-cam-right')?.addEventListener('click', () => {
      this.onRotateCamera?.(-Math.PI / 4);
    });

    document.getElementById('btn-cam-reset')?.addEventListener('click', () => {
      this.onResetCamera?.();
    });

    document.getElementById('btn-camera-view-toggle')?.addEventListener('click', () => {
      if (this.onCycleCameraPreset) {
        const next = this.onCycleCameraPreset();
        const names: Record<string, string> = {
          close: '3RD PERSON',
          street: 'STREET',
          isometric: 'ISOMETRIC',
          aerial: 'AERIAL',
          eye: 'INSIDE VIEW',
        };
        const lbl = document.getElementById('cam-preset-label');
        if (lbl) lbl.textContent = names[next] || next.toUpperCase();
        this.showNotification(`📷 Camera View: ${names[next] || next}`);
      }
    });

    document.getElementById('btn-photo-mode-toggle')?.addEventListener('click', () => {
      this.onOpenPhotoMode?.();
    });

    // The music: the sound button and the music badge open the music player
    const toggleRadioFn = () => {
      if (this.onOpenMusic) {
        this.onOpenMusic();
        return;
      }
      SoundEngine.getInstance().toggleRadio();
    };

    document.getElementById('hud-sound-toggle')?.addEventListener('click', toggleRadioFn);
    document.getElementById('badge-afrobeats')?.addEventListener('click', toggleRadioFn);

    // Performance Diagnostics Toggle (Click or F3)
    const togglePerfFn = () => {
      const perfPill = document.getElementById('hud-perf-pill');
      if (perfPill) {
        const isHidden = perfPill.style.display === 'none';
        perfPill.style.display = isHidden ? 'flex' : 'none';
        this.showNotification(isHidden ? '📊 Performance Diagnostics: ON' : '📊 Performance Diagnostics: OFF');
      }
    };
    document.getElementById('hud-online-pill')?.addEventListener('click', togglePerfFn);
    window.addEventListener('keydown', (e) => {
      if (e.key === 'F3') {
        e.preventDefault();
        togglePerfFn();
      }
    });

    document.getElementById('hud-quality-showcase-btn')?.addEventListener('click', () => {
      this.onToggleShowcase?.();
    });

    // Bottom Master Navigation Bar (Home, Buy, Map, Phone)
    const navHomeBtn = document.getElementById('nav-btn-home');
    const navBuyBtn = document.getElementById('nav-btn-buy');
    const navMapBtn = document.getElementById('nav-btn-map');
    const navPhoneBtn = document.getElementById('nav-btn-phone');

    const updateNavActive = (activeId: string) => {
      [navHomeBtn, navBuyBtn, navMapBtn, navPhoneBtn].forEach((btn) => btn?.classList.remove('active'));
      if (activeId) document.getElementById(activeId)?.classList.add('active');
    };

    navHomeBtn?.addEventListener('click', () => {
      this.currentNavMode = 'home';
      updateNavActive('nav-btn-home');
      this.worldMapUI.close();
      UIStateManager.getInstance().setMode('house');
      this.onNavigateMode?.('home');
    });

    navBuyBtn?.addEventListener('click', () => {
      this.economyModal.toggle();
    });

    navMapBtn?.addEventListener('click', () => {
      this.currentNavMode = 'map';
      updateNavActive('nav-btn-map');
      // The map always opens on the city the player is standing in
      const here = this.world?.cityManager.currentCityId;
      if (here) this.viewCityOnMap(here, true);
      this.worldMapUI.open();
      this.onNavigateMode?.('map');
    });

    navPhoneBtn?.addEventListener('click', () => {
      this.phoneModal.toggle();
    });

    document.getElementById('btn-walk-street')?.addEventListener('click', () => {
      this.currentNavMode = 'street';
      updateNavActive('');
      this.worldMapUI.close();
      UIStateManager.getInstance().setMode('street');
      this.onNavigateMode?.('street');
    });

    // Wire House Decor Bar buttons
    document.getElementById('btn-house-catalogue')?.addEventListener('click', () => {
      HouseDecorationSystem.getInstance().openCatalogueModal();
    });

    document.getElementById('btn-house-buy-mode')?.addEventListener('click', (e) => {
      const btn = e.currentTarget as HTMLElement;
      const decor = HouseDecorationSystem.getInstance();
      decor.isBuyMode = !decor.isBuyMode;
      btn.classList.toggle('active', decor.isBuyMode);
      btn.textContent = decor.isBuyMode ? 'Exit Buy mode' : 'Buy mode';
      this.showNotification(decor.isBuyMode ? '🛋️ Buy Mode Active: Open Catalogue to place items' : 'Live Resident Mode');
    });

    // Wire WorldMapUI event handlers
    this.worldMapUI.onCloseMap = () => {
      this.currentNavMode = 'street';
      updateNavActive('');
      UIStateManager.getInstance().setMode('street');
      this.onNavigateMode?.('street');
    };

    const backToTheStreet = () => {
      this.currentNavMode = 'street';
      updateNavActive('');
      this.worldMapUI.close();
      UIStateManager.getInstance().setMode('street');
      this.onNavigateMode?.('street');
    };
    // Nothing on the map of another city can be gone to from here: that is a flight or a coach
    const inAnotherCity = (): boolean => {
      const here = this.world?.cityManager.currentCityId;
      if (!here || here === this.mapCity) return false;
      // The place card already offers the flight. A second dialogue would cover that button.
      if (document.getElementById('btn-card-interstate')) return true;
      const names: Record<string, string> = CITY_NAME;
      const there = names[this.mapCity] ?? this.mapCity;
      const from = names[here] ?? here;
      this.showDialogueModal({
        speakerName: there,
        speakerRole: 'Another city',
        speakerAvatar: '✈️',
        dialogueText: `That is in ${there}. You are in ${from}. You go there by air or by coach.`,
        choices: [
          { id: 'fly', label: `Fly or take the coach to ${there}`, onSelect: () => this.interstateModal.open(here) },
          { id: 'stay', label: 'Stay here', onSelect: () => undefined },
        ],
      });
      return true;
    };
    /** Sets off on foot from the map: the map is put away and the player walks there by the streets. */
    const walkFromMap = (point: THREE.Vector3, name: string, then?: () => void) => {
      backToTheStreet();
      const way = this.wayTo?.(point.x, point.z);
      this.onWalkTo?.(point, then);
      this.showNotification(way ? `🚶 Walking to ${name}: ${Math.round(way.metres)} m.` : `🚶 Walking to ${name}.`);
    };

    // The places along the expressway: a pin each, and a cab there (too far to walk)
    const ROAD_ICONS: Record<string, string> = {
      'sankofa-motors': '🚗', 'redemption-cathedral': '⛪', 'central-mosque': '🕌', 'lagoon-beach': '🏖️', 'lagoon-marina': '🛥️', 'private-airfield': '🛩️',
      'shopwell-mall': '🛍️', 'eko-grand-hotel': '🏨', 'police-command': '👮', 'nis-passport': '🛂', 'abuja-passport': '🛂', 'ph-passport': '🛂', 'consular-visa': '🧾', 'port-health': '💛', 'bureau-fx': '💱', 'efcc-office': '🏛️', 'ikeja-golf': '⛳', 'government-house': '🏛️',
      'marina-towers': '🏢', 'freedom-park': '🎭', 'ivory-rooftop': '🍸', 'the-library': '📚', 'i-fitness': '🏋️', 'balogun-market': '🧺', 'amala-shitta': '🍲',
      'viewing-centre': '⚽', 'polling-unit': '🗳️', 'afrika-shrine': '🎷', 'lekki-conservation': '🌳', 'dangote-refinery': '🛢️', 'radio-house': '📻',
      'station-island': '⛽', 'station-bridge': '⛽', 'station-mainland': '⛽', 'station-ikeja': '⛽',
      'computer-village': '📱', 'ikeja-city-mall': '🛍️', 'allen-lounge': '🍾', 'oshodi-interchange': '🚌', lasuth: '🏥', 'ladipo-auto': '🔧',
      'ikeja-gra': '🏡', 'naija-fresh': '🛒', 'chop-express': '🍗', 'allen-salon': '💈', 'allen-suya': '🍢', 'allen-bank': '🏦', 'awolowo-fashion': '🧵', 'awolowo-pharmacy': '💊', 'awolowo-school': '💻', 'faith-arena': '⛪', 'mmia-terminal': '✈️',
    };
    const ROAD_KIND: Record<string, 'transit' | 'food' | 'work' | 'civic' | 'other'> = {
      'amala-shitta': 'food', 'balogun-market': 'food', 'viewing-centre': 'food', 'ivory-rooftop': 'food', 'the-library': 'food', 'shopwell-mall': 'food',
      'marina-towers': 'work', 'dangote-refinery': 'work', 'radio-house': 'work', 'sankofa-motors': 'work',
      'police-command': 'civic', 'nis-passport': 'civic', 'abuja-passport': 'civic', 'ph-passport': 'civic', 'consular-visa': 'civic', 'port-health': 'civic', 'bureau-fx': 'civic', 'efcc-office': 'civic', 'government-house': 'civic', 'polling-unit': 'civic', 'redemption-cathedral': 'civic', 'central-mosque': 'civic',
      'station-island': 'transit', 'station-bridge': 'transit', 'station-mainland': 'transit', 'private-airfield': 'transit', 'lagoon-marina': 'transit',
      'station-ikeja': 'transit', 'oshodi-interchange': 'transit', 'mmia-terminal': 'transit', 'chop-express': 'food', 'naija-fresh': 'food', 'allen-suya': 'food', 'allen-salon': 'work', 'allen-bank': 'civic', 'awolowo-fashion': 'work', 'awolowo-pharmacy': 'civic', 'awolowo-school': 'work', 'allen-lounge': 'food', 'ikeja-city-mall': 'food',
      'computer-village': 'work', 'ladipo-auto': 'work', lasuth: 'civic', 'faith-arena': 'civic',
    };
    this.worldMapUI.extraPins = () => {
      if (!this.world) return [];
      if (this.mapCity === 'lagos') {
        return this.world.expressway.roadside.interactive.map((o) => {
          const key = o.id.replace('roadside-', '');
          return { id: o.id, name: o.name, icon: ROAD_ICONS[key] ?? '📍', x: o.interactionPoint.x, z: o.interactionPoint.z, category: ROAD_KIND[key] ?? 'other', city: 'lagos' };
        });
      }
      const icon: Record<string, string> = { Shop: '🛒', Office: '🏢', Hotel: '🏨', Bank: '🏦', Market: '🧺' };
      const kind: Record<string, 'food' | 'work' | 'civic' | 'other'> = { Shop: 'food', Office: 'work', Hotel: 'other', Bank: 'civic', Market: 'food' };
      return this.world.cityManager.thingsIn(this.mapCity)
        .filter((o) => o.id.startsWith(`door-${this.mapCity}-`))
        .map((o) => ({ id: o.id, name: o.name, icon: icon[o.category] ?? '📍', x: o.interactionPoint.x, z: o.interactionPoint.z, category: kind[o.category] ?? 'other', city: this.mapCity, where: o.description }));
    };
    // Every place along the roads is on the record too: found by name in the map's search and the phone's Ride list
    const ROAD_CATEGORY: Record<string, DestinationDefinition['category']> = { food: 'Restaurant', transit: 'Transit', civic: 'Civic', work: 'Civic', other: 'Culture' };
    const registerRoadside = () => {
      const registry = DestinationRegistry.getInstance();
      const taxi = registry.getDefaultTransportOptions().filter((t) => t.mode === 'taxi' || t.mode === 'bike');
      for (const o of this.world?.expressway.roadside.interactive ?? []) {
        if (registry.getById(o.id) || registry.getAllForCity('lagos').some((d) => d.name === o.name)) continue;
        const key = o.id.replace('roadside-', '');
        const at = o.interactionPoint.clone();
        const category: DestinationDefinition['category'] = /hotel/.test(key) ? 'Hotel' : /cathedral|mosque|church|arena/.test(key) ? 'Church' : /beach/.test(key) ? 'Beach' : /bank/.test(key) ? 'Bank' : /terminal|airfield/.test(key) ? 'Airport' : /lasuth|pharmacy/.test(key) ? 'Healthcare' : /mall|mart|fresh|market|village/.test(key) ? 'Market' : ROAD_CATEGORY[ROAD_KIND[key] ?? 'other'];
        registry.register({
          id: o.id, aliases: [key], name: o.name, category, city: 'lagos', district: 'expressway', districtName: o.category,
          mapPosition: at.clone(), mapVisualType: 'roadside', mapIcon: ROAD_ICONS[key] ?? '📍', exteriorType: 'roadside',
          streetPosition: at.clone(), entrance: { position: at.clone(), promptLabel: o.name, triggerRadius: 3 }, interiorId: '',
          transportAvailability: [{ mode: 'walk', label: 'Walk on Foot', icon: '🚶', fare: 0, travelTimeSec: 60, description: 'A long walk along the road.' }, ...taxi],
          npcPopulation: [], activities: [], services: [o.category], destinationDescription: o.description, shortDescription: o.description, isEnterable: false,
        });
      }
    };
    registerRoadside();
    this.worldMapUI.onFocusPoint = (x, z) => this.world?.worldMap.focusOn(x, z);
    this.worldMapUI.nameAt = (x, z) => this.world?.placeNameAt(new THREE.Vector3(x, 0, z), 'lagos').name ?? 'Lagos';
    this.worldMapUI.onRailTo = (z, x) => this.world?.worldMap.glideTo(z, x);
    this.worldMapUI.onPickExtra = (id) => {
      const place = this.world?.expressway.roadside.interactive.find((o) => o.id === id)
        ?? this.world?.cityManager.thingsIn(this.mapCity).find((o) => o.id === id);
      if (!place || inAnotherCity()) return;
      const metres = Math.round(Math.hypot(place.interactionPoint.x - this.player.position.x, place.interactionPoint.z - this.player.position.z));
      const fare = Math.round(4500 * RideService.fareFactor());
      const dest = DestinationRegistry.getInstance().getById(id);
      const drive = dest ? this.worldMapUI.driveOption?.(dest) : null;
      this.showDialogueModal({
        speakerName: place.name,
        speakerRole: `${place.category} · along the road`,
        speakerAvatar: ROAD_ICONS[id.replace('roadside-', '')] ?? '📍',
        dialogueText: `${place.description} About ${(metres / 1000).toFixed(1)} km from you.`,
        choices: [
          ...(drive ? [{ id: 'drive', label: '🧭 Drive yourself: arrows on the road', badge: 'Free', onSelect: () => {
            backToTheStreet();
            if (!this.onDriveTo?.(place.name, place.interactionPoint.clone())) return;
            this.worldMapUI.close();
            UIStateManager.getInstance().setMode(this.player.isDriving ? 'driving' : 'street');
            this.onNavigateMode?.('street');
          } }] : []),
          { id: 'cab', label: `🚕 Take a cab there`, badge: `₦${fare.toLocaleString()}`, onSelect: () => { backToTheStreet(); this.onRideTo?.(place.interactionPoint.clone(), place.name, fare); } },
          ...(metres < 1500 ? [{ id: 'walk', label: '🚶 Walk there', badge: 'Free', onSelect: () => walkFromMap(place.interactionPoint.clone(), place.name) }] : []),
          { id: 'look', label: 'Just looking', onSelect: () => {} },
        ],
      });
    };

    this.worldMapUI.onTravelToDistrict = (district) => {
      if (inAnotherCity()) return;
      walkFromMap(district.streetSpawnPoint, district.name);
    };

    this.worldMapUI.onTravelWithTransport = (dest, transport, enterInside) => {
      if (inAnotherCity()) return false;
      const hereNow = this.world?.cityManager.currentCityId;
      if (hereNow && dest.city && dest.city !== hereNow) {
        this.interstateModal.open(hereNow);
        return false;
      }
      const spotId = LANDMARK_STREET_SPOTS[dest.id] ?? dest.aliases?.map((a) => LANDMARK_STREET_SPOTS[a]).find(Boolean);
      const spot = spotId ? this.world?.interactiveObjects.find((o) => o.id === spotId) : null;
      const targetPos = (!dest.isEnterable && spot) ? spot.interactionPoint : dest.streetPosition;

      // On foot is on foot: the player walks there, and goes in at the door if that was asked for
      if (transport.mode === 'walk') {
        walkFromMap(targetPos, dest.name, () => {
          this.updateLocation(dest.name, `${dest.category} • ${dest.districtName}`);
          if (enterInside && dest.isEnterable) {
            this.onEnterInterior?.(dest.interiorId);
          } else if (spot) {
            this.showInteractionCard(spot);
          } else {
            this.showNotification(`🚶 You are at ${dest.name}.${dest.isEnterable ? ' Press [E] to go in.' : ''}`);
          }
        });
        return true;
      }
      // Your own car: there has to be one
      if (transport.mode === 'car' && !this.onJourney) return false;
      // At the wheel themselves: the way is shown on the road
      if (transport.mode === 'drive') {
        if (!this.onDriveTo?.(dest.name, targetPos)) return false;
        this.currentNavMode = 'street';
        updateNavActive('');
        this.worldMapUI.close();
        UIStateManager.getInstance().setMode(this.player.isDriving ? 'driving' : 'street');
        this.onNavigateMode?.('street');
        return true;
      }

      // 3. Put down right outside the destination's entrance, then either walk straight in or wait at the door
      const arrive = () => {
        this.player.mesh.position.copy(targetPos);
        this.player.position.copy(targetPos);
        this.player.mesh.rotation.y = 0;
        this.player.stopMoving();
        this.updateLocation(dest.name, `${dest.category} • ${dest.districtName}`);
        if (enterInside && dest.isEnterable) {
          setTimeout(() => this.onEnterInterior?.(dest.interiorId), 50);
        } else if (spot) {
          this.showInteractionCard(spot);
        } else {
          this.showNotification(`${transport.icon} Arrived via ${transport.label} at ${dest.name}!${dest.isEnterable ? ' Press [E] to enter.' : ''}`);
        }
      };
      // An okada, a keke, a cab or the player's own car comes to the kerb and is paid for on getting in
      const ridden = ['bike', 'keke', 'taxi', 'car'].includes(transport.mode) && !!this.onJourney;
      if (ridden) {
        if (!this.onJourney!(dest, transport, arrive)) return false;
        if (transport.fare > 0) emitGameEvent('drive', { city: this.world?.cityManager.currentCityId });
      }

      // 1. If transport requires fare, it is paid from the wallet, and what that lacks from the bank, as a cab is
      if (!ridden && transport.fare > 0) {
        const success = this.backend.pay(
          transport.fare,
          `Transport (${transport.label}) to ${dest.name}`,
          'TRAVEL_COST'
        );
        if (!success) {
          this.showDialogueModal({
            speakerName: transport.label,
            speakerRole: 'Transit Booking Terminal',
            speakerAvatar: '⚠️',
            dialogueText: `Insufficient cash (₦${transport.fare.toLocaleString()}) for ${transport.label}! You can walk on foot for free.`,
          });
          return false;
        }
        emitGameEvent('drive', { city: this.world?.cityManager.currentCityId });
      }

      // 2. Return to street mode
      this.currentNavMode = 'street';
      updateNavActive('');
      this.worldMapUI.close();
      UIStateManager.getInstance().setMode('street');
      this.onNavigateMode?.('street');
      if (!ridden) arrive();
      return true;
    };

    // Places with no interior of their own: arrive at the spot on the street where their activity is
    this.worldMapUI.onTravelToLandmark = (lm) => {
      if (inAnotherCity()) return;
      const spot = this.world?.interactiveObjects.find((o) => o.id === LANDMARK_STREET_SPOTS[lm.id]);
      const district = WorldDataManager.getInstance().getDistrictById(lm.districtId);
      if (!spot && !district) return;
      const arriveAt = spot ? spot.interactionPoint : district!.streetSpawnPoint;
      walkFromMap(arriveAt, lm.name, () => {
        if (spot) this.showInteractionCard(spot);
        else this.showNotification(`📍 You are in ${district!.name}, near ${lm.name}.`);
      });
    };

    // The card of a place on the map: how far it is on foot, with the way drawn along the streets
    const doorOf = (lm: MapLandmark): THREE.Vector3 | null => {
      const destination = this.worldMapUI.placeOf(lm.id);
      if (destination) return destination.streetPosition;
      const spot = this.world?.interactiveObjects.find((o) => o.id === LANDMARK_STREET_SPOTS[lm.id]);
      return spot?.interactionPoint ?? WorldDataManager.getInstance().getDistrictById(lm.districtId)?.streetSpawnPoint ?? null;
    };
    this.worldMapUI.standing = () => ({ here: this.world?.cityManager.currentCityId ?? this.mapCity, viewing: this.mapCity });
    this.worldMapUI.wayTo = (lm) => {
      const door = doorOf(lm);
      const way = door ? this.wayTo?.(door.x, door.z) ?? null : null;
      const line = way ? [{ x: this.player.position.x, z: this.player.position.z }, ...way.points] : null;
      this.world?.showRoute(line);
      // The whole way in view, clear of the card that stands at the side of a wide screen
      if (line && this.world?.worldMap.showingRealWorld) {
        const xs = line.map((point) => point.x);
        const zs = line.map((point) => point.z);
        this.world.worldMap.frame(Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs), window.innerWidth >= 1000 ? 430 / window.innerWidth : 0);
      }
      return way ? { metres: way.metres } : null;
    };
    this.worldMapUI.onCardClosed = () => this.world?.showRoute(null);
    this.worldMapUI.onFocus = (lm) => {
      // Where there is a way to it, the way is what is brought into view (see wayTo); otherwise the place itself
      const here = this.world?.cityManager.currentCityId === this.mapCity;
      if (here && this.world?.worldMap.showingRealWorld && doorOf(lm)) return;
      const at = this.worldMapUI.locate?.(lm) ?? lm.position;
      this.world?.worldMap.focusOn(at.x, at.z);
    };

    this.worldMapUI.onInterstateTravel = () => {
      // The ticket is bought in the city the player is standing in, not the city they are looking at
      const here = this.world?.cityManager.currentCityId;
      if (here) this.interstateModal.open(here);
    };

    this.worldMapUI.onSelectDistrictFromChips = (districtId) => {
      this.world?.worldMap.focusOnDistrict(districtId);
    };

    this.worldMapUI.onSwitchCityTab = (cityId) => this.viewCityOnMap(cityId);
    // On the map of the real city, a pin stands over the real place: the door a ride would drop you at
    this.worldMapUI.locate = (lm, cityId = this.mapCity) => {
      if (!this.world) return null;
      const spot = LANDMARK_STREET_SPOTS[lm.id];
      if (cityId !== 'lagos') return this.world.cityManager.thingsIn(cityId).find((o) => o.id === spot)?.interactionPoint ?? null;
      const destination = DestinationRegistry.getInstance().getById(lm.id);
      // A place the size of a stadium is pinned in its middle; anything else at its door
      const middle = this.world.landmarks.middleOf([lm.id, spot, destination?.id, ...(destination?.aliases ?? [])]);
      if (middle) return middle;
      if (destination) return destination.streetPosition;
      return this.world.cityManager.thingsIn('lagos').find((o) => o.id === spot)?.interactionPoint ?? null;
    };
    // Put away, the map goes back to the city the player is in
    this.worldMapUI.onClosed = () => {
      const here = this.world?.cityManager.currentCityId;
      if (here && this.mapCity !== here) this.viewCityOnMap(here, true);
    };

    this.worldMapUI.onTravelToProperty = (prop) => {
      if (inAnotherCity()) return;
      this.world?.highlightStreetProperty(prop.streetPosition, prop.name);
      walkFromMap(prop.streetPosition, prop.name);
    };

    this.worldMapUI.onPropertyUpdated = () => {
      this.world?.worldMap.renderer.refreshPropertyMarkers();
    };

    this.worldMapUI.onOpenEconomy = (propId) => {
      this.economyModal.open(propId);
    };

    this.worldMapUI.onEnterInterior = (buildingId) => {
      this.currentNavMode = 'street';
      updateNavActive('');
      this.worldMapUI.close();
      const radar = document.getElementById('street-radar-bar');
      if (radar) radar.style.display = 'flex';
      this.onNavigateMode?.('street');
      setTimeout(() => {
        this.onEnterInterior?.(buildingId);
      }, 50);
    };

    if (this.world) {
      this.world.worldMap.locate = (lm) => this.worldMapUI.locate?.(lm) ?? null;

      this.world.worldMap.onPickGround = (x, z) => this.worldMapUI.pickGround(x, z);

      this.world.worldMap.onHoverItem = (item, screenPos) => {
        this.worldMapUI.showHoverTooltip(item, screenPos);
      };

      this.world.worldMap.onSelectItem = (event) => {
        if (event.type === 'district') {
          this.worldMapUI.showDistrictDetails(event.item as any);
        } else if (event.type === 'landmark') {
          this.worldMapUI.showLandmarkDetails(event.item as any);
        } else if (event.type === 'property') {
          this.worldMapUI.showPropertyDetails(event.item as any);
        }
      };
    }

    document.getElementById('btn-open-interstate')?.addEventListener('click', () => {
      this.interstateModal.toggle(this.world?.cityManager.currentCityId);
    });

    // The save pill: guests get the Sign In overlay; signed-in players open account Settings
    document.getElementById('hud-btn-cloud-sync')?.addEventListener('click', () => {
      const online = OnlineAccount.get();
      const guest = !online?.account || online.account.kind === 'guest' || !online.account.verified;
      if (guest) {
        if (this.onOpenSignIn?.('login')) return;
        // No world server yet: Sign In needs one — send them to Settings to Connect first
        showGameToast('Connect to a world server in Settings, then sign in to keep this life.', 'info', 4500);
      }
      this.phoneModal.open();
      this.phoneModal.openApp('settings');
    });

    CloudSyncService.getInstance().subscribe((info) => {
      const cloudStatusEl = document.getElementById('hud-cloud-status');
      if (cloudStatusEl) cloudStatusEl.textContent = info.label;
    });

    // City tabs inside aerial map view
    document.querySelectorAll('.city-tab').forEach((tab) => {
      tab.addEventListener('click', (e) => {
        document.querySelectorAll('.city-tab').forEach((t) => t.classList.remove('active'));
        const target = e.currentTarget as HTMLElement;
        target.classList.add('active');
        const city = target.getAttribute('data-city') as CityId;
        if (city) this.viewCityOnMap(city);
      });
    });

    // Top left badges & Story Quest Tracker
    document.getElementById('badge-super-eagles')?.addEventListener('click', () => {
      this.questModal.open();
    });

    document.getElementById('quest-tracker-click-header')?.addEventListener('click', () => {
      this.questModal.open();
    });

    document.getElementById('btn-tracker-toggle')?.addEventListener('click', (e) => {
      e.stopPropagation();
      const body = document.getElementById('tracker-body');
      const btn = document.getElementById('btn-tracker-toggle');
      if (body) {
        // As it is on screen now: on a small screen it starts closed without anyone having closed it
        const isCollapsed = getComputedStyle(body).display === 'none';
        body.style.display = isCollapsed ? 'block' : 'none';
        if (btn) btn.textContent = isCollapsed ? '▾' : '▸';
      }
    });

    // Wire quest manager updates & initialize tracker
    this.questManager.subscribe((activeQuest) => {
      this.onQuestUpdate(activeQuest);
    });
    this.onQuestUpdate(this.questManager.getActiveQuest());

    document.getElementById('badge-afrobeats')?.addEventListener('click', () => {
      this.player.playEmote('groove', 5.0);
      this.showDialogueModal({
        speakerName: 'Lagos Sound City',
        speakerRole: 'Afrobeats FM 99.9',
        speakerAvatar: '🎶',
        soundType: 'cheer',
        dialogueText: 'Now Blasting: Asake - "Amapiano" & Burna Boy - "City Boys" 🎧 Lagos energy turned to maximum! Mood boosted!',
        rewards: { energy: 20 },
      });
    });

    // Today's hustle: the streak, the three hustles, the ladder and the album
    document.getElementById('badge-today')?.addEventListener('click', () => this.onOpenToday?.());

    // The places nearby: pressing one walks the player to it
    document.getElementById('radar-pills')?.addEventListener('click', (e) => {
      const pill = (e.target as HTMLElement).closest('.radar-pill');
      const place = this.world?.interactiveObjects.find((o) => o.id === pill?.getAttribute('data-place'));
      if (place) this.onWalkToPlace?.(place);
    });

    // Quick ATM topup button
    document.getElementById('btn-quick-topup')?.addEventListener('click', () => {
      this.goToCashMachine();
    });

    // Sound toggle button
    document.getElementById('hud-sound-toggle')?.addEventListener('click', (e) => {
      const btn = e.currentTarget as HTMLElement;
      if (btn.textContent === '🔊') {
        btn.textContent = '🔈';
      } else {
        btn.textContent = '🔊';
      }
    });

    // Time-of-day & Clock Mode click cycle (Real-Time WAT <-> Simulated Morning / Midday / Golden Hour / Night)
    document.getElementById('hud-time-pill')?.addEventListener('click', () => {
      const res = this.world?.skyEnvironment.cycleWorldClock();
      if (res) {
        showGameToast(`⏱️ ${res.label}`, 'info', 3000);
      }
    });

    // Camera Orbit Controls Buttons
    document.getElementById('btn-cam-left')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.onRotateCamera?.(Math.PI / 4); // 45 degrees left
    });

    document.getElementById('btn-cam-right')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.onRotateCamera?.(-Math.PI / 4); // 45 degrees right
    });

    document.getElementById('btn-cam-reset')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.onResetCamera?.();
    });

    // Keyboard Hotkeys
    window.addEventListener('keydown', (e) => {
      // Letters typed into any field (a one-line box, a post, a list) are words, not hotkeys
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable) return;

      if (e.key.toLowerCase() === 'c') {
        this.creatorModal.toggle();
      } else if (e.key.toLowerCase() === 'i') {
        this.inventoryModal.toggle();
      } else if (e.key.toLowerCase() === 'b') {
        this.goToCashMachine();
      } else if (e.key.toLowerCase() === 'p') {
        this.phoneModal.toggle();
      } else if (e.key.toLowerCase() === 'e') {
        if (this.currentInteractionTarget) {
          e.preventDefault();
          this.executeCurrentInteraction();
        } else if (this.interactionCard && this.interactionCard.style.display !== 'none' && this.currentActiveObject) {
          e.preventDefault();
          this.handleCardAction();
        } else {
          this.economyModal.toggle();
        }
      } else if (e.key.toLowerCase() === 'q') {
        this.questModal.toggle();
      } else if (e.key.toLowerCase() === 't') {
        this.travelModal.toggle();
      } else if (e.key.toLowerCase() === 'm') {
        this.interstateModal.toggle(this.world?.cityManager.currentCityId);
      } else if (e.key.toLowerCase() === 'r' && e.shiftKey) {
        // Shift+R cycles weather (R alone is reserved for driving / other uses)
        e.preventDefault();
        if (this.world) {
          const newW = this.world.weather.cycleWeather();
          this.updateWeatherButton(newW);
          showGameToast(`🌦️ ${this.world.weather.getWeatherLabel()}`, 'info', 2800);
        }
      } else if (e.key === '1') {
        this.player.playEmote('zanku', 4.0);
      } else if (e.key === '2') {
        this.player.playEmote('groove', 4.0);
      } else if (e.key === '3') {
        this.player.playEmote('salute', 3.0);
      } else if (e.key === 'Escape') {
        this.hideInteractionCard();
        this.creatorModal.close();
        this.inventoryModal.close();
        this.atmModal.close();
        this.phoneModal.close();
        this.economyModal.close();
        this.travelModal.close();
        this.interstateModal.close();
        this.questModal.close();
      }
    });
  }

  /** Opens the bag, the wardrobe and the other screens the HUD owns, for anything that needs to (the phone, the player's own menu). */
  public openInventory(): void {
    this.inventoryModal.open();
  }

  public openWardrobe(): void {
    if (!this.creatorModal.isOpen) this.creatorModal.toggle();
  }

  public openAtm(): void {
    this.atmModal.open();
  }

  /**
   * Cash is taken out and paid in at a cash machine, not wherever the player happens to be.
   * Standing at one, its screen comes up. Anywhere else, the player is told where the
   * nearest is and sets off for it.
   */
  public goToCashMachine(): void {
    if (!this.world || !this.player) return;
    if (this.player.isDriving) {
      showGameToast('Get out of the vehicle first: a cash machine is used on foot.', 'info', 3200);
      return;
    }
    const interiors = this.world.interiorManager;
    const inside = interiors.isPlayerInside();
    const from = this.player.position;
    // Indoors, the only machine is the one in the banking hall; in the street, the ones in walls
    const machines = inside
      ? this.world.interactiveObjects.filter((o) => o.id === 'bank_atm_station' && interiors.currentInterior?.type === 'bank')
      : this.world.interactiveObjects.filter((o) => o.id.startsWith(CASH_MACHINE));
    if (machines.length === 0) {
      showGameToast(inside ? 'There is no cash machine in here. There are machines in the street, and in the banking hall.' : 'There is no cash machine in this part of town.', 'info', 3600);
      return;
    }
    const far = (o: InteractiveObject) => Math.hypot(o.interactionPoint.x - from.x, o.interactionPoint.z - from.z);
    const nearest = machines.reduce((best, one) => (far(one) < far(best) ? one : best));
    if (far(nearest) <= 2.8) {
      if (inside) this.showInteractionCard(nearest);
      else this.atmModal.open();
      return;
    }
    const way = inside ? null : this.wayTo?.(nearest.interactionPoint.x, nearest.interactionPoint.z);
    showGameToast(`The nearest ${nearest.name.charAt(0).toLowerCase()}${nearest.name.slice(1)} is ${Math.round(way?.metres ?? far(nearest))} m away. Walking there.`, 'info', 3600);
    this.onWalkToPlace?.(nearest);
  }

  public setProximityTarget(target: InteractionTarget | null): void {
    this.currentInteractionTarget = target;
    if (!this.proximityPromptEl || !this.promptLabelEl) return;

    if (!target) {
      this.proximityPromptEl.style.display = 'none';
      return;
    }

    // On a phone the prompt is the one action button: it says what it does with a picture too
    const icon: Record<InteractionTarget['action'], string> = {
      'enter-interior': '🏠', 'exit-interior': '🚪', 'enter-vehicle': '🚗', interact: '👆', inspect: '🔍', trade: '🛒', talk: '💬', use: '👆',
    };
    this.promptLabelEl.textContent = `${icon[target.action] ?? ''} ${target.label}`.trim();
    this.proximityPromptEl.classList.toggle('is-exit', target.action === 'exit-interior');
    this.proximityPromptEl.style.display = 'flex';
  }

  private enterHereRun: (() => void) | null = null;
  private enterHereLabel = '';

  /** The second button: into the place the player is at, while the first is for something else close by (or they are at the wheel) */
  public setEnterHere(to: { label: string; home: boolean; icon?: string; run: () => void } | null): void {
    this.enterHereRun = to?.run ?? null;
    const label = to ? `${to.icon ? `${to.icon} ` : to.label.startsWith('🔒') ? '' : to.home ? '🏠 ' : '🚪 '}${to.label}` : '';
    if (label === this.enterHereLabel) return;
    this.enterHereLabel = label;
    const el = document.getElementById('hud-enter-here');
    if (!el) return;
    el.textContent = label;
    el.style.display = label ? 'block' : 'none';
  }

  /** Goes into a place (or does what is done at it), coming out again where the player stands now */
  public enterPlaceHere(obj: InteractiveObject): void {
    this.hideInteractionCard();
    this.questManager.triggerEvent('interact_object', { objectId: obj.id });
    const here = this.player.position.clone().setY(0);
    // At its own door they go in by the door; from anywhere else on its grounds, straight in and out again there
    const atDoor = Math.hypot(here.x - obj.interactionPoint.x, here.z - obj.interactionPoint.z) < 4;
    const action = PlaceActions.get(obj.id);
    if (action) {
      Talk.actedAt = performance.now();
      const host = this.placeHost();
      // The airport's terminal lets people out at its own kerb; any other place, where they came in from
      action.run(atDoor ? host : { ...host, enter: (id, out) => host.enter(id, id === 'airport' ? out : here) });
      return;
    }
    const dest = DestinationRegistry.getInstance().getById(obj.id);
    if (dest?.isEnterable) {
      this.onEnterInterior?.(dest.interiorId);
      return;
    }
    if (obj.id === 'villa-compound' || obj.id === 'palm-view-flats') {
      this.onEnterInterior?.(obj.id);
      return;
    }
    this.currentActiveObject = obj;
    this.handleCardAction();
  }

  /** What the button of a place says, if it is one that is gone into: null for a thing that is only used */
  public enterLabelOf(obj: InteractiveObject): string | null {
    const label = this.openEnterLabel(obj);
    if (!label || !this.world) return label;
    // A place that keeps hours says so when it is shut
    const id = DestinationRegistry.getInstance().getById(obj.id)?.interiorId ?? obj.id;
    if (this.world.interiorManager.isOpenNow(id)) return label;
    // With its hours, so the player knows when to come back
    const hours = this.world.interiorManager.hoursOfDoor(id);
    return `🔒 ${label.replace(/^Enter /, '')} is closed${hours ? ` (${describeHours(hours)})` : ''}`;
  }

  private openEnterLabel(obj: InteractiveObject): string | null {
    const short = obj.name.replace(/^\p{Extended_Pictographic}\uFE0F?\s*/u, '').split(/ · |, /)[0];
    const dest = DestinationRegistry.getInstance().getById(obj.id);
    if (dest?.isEnterable) return `Enter ${dest.name}`;
    if (/^(mama-put|lagos-bank|lagos-hospital|unilag-campus|mma-airport|police-station|supermarket|barber-shop|villa-compound|palm-view-flats)$/.test(obj.id)) return `Enter ${short}`;
    const action = PlaceActions.get(obj.id);
    if (!action || !/^(roadside-|door-|abuja-|port_harcourt-)/.test(obj.id)) return null;
    return /go inside|^\S+ (go in|into|onto|up to)/i.test(action.label()) ? `Enter ${short}` : `${short}: ${action.label().replace(/^\p{Extended_Pictographic}\uFE0F?\s*/u, '')}`;
  }

  public executeCurrentInteraction(): void {
    if (!this.currentInteractionTarget) return;
    const target = this.currentInteractionTarget;
    console.log(`[Interaction] executing: ${target.id}`);
    if (target.run) {
      this.setProximityTarget(null);
      this.hideInteractionCard();
      target.run();
      return;
    }

    if (target.action === 'enter-interior') {
      const interiorId = target.interiorId || target.id;
      this.setProximityTarget(null);
      this.hideInteractionCard();
      this.onEnterInterior?.(interiorId);
    } else if (target.action === 'exit-interior') {
      this.setProximityTarget(null);
      this.hideInteractionCard();
      this.onExitInterior?.();
    } else if (target.action === 'enter-vehicle') {
      this.setProximityTarget(null);
      this.hideInteractionCard();
      this.onEnterVehicle?.(target.id);
    } else {
      this.showInteractionCard(target.interactiveObject);
    }
  }

  public updateLocation(name: string, sub: string): void {
    const nameEl = document.getElementById('hud-loc-name');
    const subEl = document.getElementById('hud-loc-sub');
    const short = shortHudPlace(name);
    const shortSub = shortHudPlace(sub, 28);
    if (nameEl) {
      if (nameEl.textContent !== short) nameEl.textContent = short;
      nameEl.title = name;
    }
    if (subEl) {
      if (subEl.textContent !== shortSub) subEl.textContent = shortSub;
      subEl.title = sub;
    }
  }

  public updateWeatherButton(type: string): void {
    const iconEl = document.getElementById('hud-weather-icon');
    const labelEl = document.getElementById('hud-weather-label');
    const btn = document.getElementById('hud-weather-btn') as HTMLButtonElement | null;
    const icons: Record<string, string> = {
      sunny: '☀️',
      clear: '☀️',
      partly_cloudy: '⛅',
      overcast: '☁️',
      rainy: '🌧️',
      thunderstorm: '⛈️',
      harmattan: '🌫️',
    };
    const labels: Record<string, string> = {
      sunny: 'Sunny',
      clear: 'Clear',
      partly_cloudy: 'Partly Cloudy',
      overcast: 'Overcast',
      rainy: 'Rainy',
      thunderstorm: 'Thunderstorm',
      harmattan: 'Harmattan',
    };
    const label = labels[type] || type;
    if (iconEl) iconEl.textContent = icons[type] || '☀️';
    if (labelEl) labelEl.textContent = label;
    if (btn) btn.title = `Weather: ${label} • Click to cycle (or Shift+R). Preview: ?weather=rainy`;
  }

  public onQuestUpdate(quest: StoryQuest | null): void {
    const trackerEl = document.getElementById('hud-quest-tracker');
    if (!trackerEl) return;

    if (!quest) {
      trackerEl.style.display = 'none';
      return;
    }

    trackerEl.style.display = 'flex';
    const arcEl = document.getElementById('tracker-quest-arc');
    const titleEl = document.getElementById('tracker-quest-title');
    const objListEl = document.getElementById('tracker-objectives-list');
    const rewardsEl = document.getElementById('tracker-rewards-text');

    if (arcEl) arcEl.textContent = `${quest.city.toUpperCase().replace('_', ' ')} ARC • ${quest.arcName}`;
    if (titleEl) titleEl.textContent = `Ch. ${quest.chapterNumber}: ${quest.title}`;

    if (objListEl) {
      objListEl.innerHTML = quest.objectives
        .map((obj) => {
          const countStr = obj.targetCount && obj.targetCount > 1 
            ? ` (${obj.currentCount || 0}/${obj.targetCount})` 
            : '';
          const checkIcon = obj.isCompleted ? '✅' : '○';
          const completedClass = obj.isCompleted ? 'obj-done' : '';
          return `
            <div class="tracker-obj-item ${completedClass}">
              <span class="obj-dot">${checkIcon}</span>
              <span>${obj.description}${countStr}</span>
            </div>
          `;
        })
        .join('');
    }

    if (rewardsEl) {
      let rew = `💰 ₦${quest.rewards.cash.toLocaleString()} • ⭐ +${quest.rewards.streetCred} Cred`;
      if (quest.rewards.careerXp) {
        rew += ` • 💼 +${quest.rewards.careerXp} XP`;
      }
      if (quest.rewards.itemReward) {
        rew += ` • ${quest.rewards.itemReward.icon} ${quest.rewards.itemReward.name}`;
      }
      rewardsEl.textContent = rew;
    }
  }

  /**
   * Fills the bar of nearby places from where the player is standing: the nearest real places
   * in the city they are in, with how far each is. Called about once a second.
   */
  public refreshNearby(x: number, z: number): void {
    const row = document.getElementById('radar-pills');
    const title = document.getElementById('radar-loc-title');
    if (!row || !this.world) return;
    const short = (name: string) => name.split(/[&(,·]/)[0].trim();
    const seen = new Set<string>();
    const people = new Set(this.world.npcs.interactiveList);
    const near = this.world.interactiveObjects
      // Places, not people, vehicles, plots of land or the airside of an airport
      .filter((o) => !o.moving && !people.has(o) && !/^(npc-|veh-|plot_|remote_player_|interior_)/.test(o.id) && !o.category.includes('·') && o.mesh.visible)
      .map((o) => ({ o, name: short(o.name), metres: Math.hypot(o.interactionPoint.x - x, o.interactionPoint.z - z) }))
      .sort((a, b) => a.metres - b.metres)
      .filter((place) => (seen.has(place.name) ? false : !!seen.add(place.name)))
      .slice(0, 5);
    const city = (CITY_NAME as Record<string, string>)[this.world.cityManager.currentCityId] ?? '';
    if (title) title.textContent = near.length ? `${city} · near ${near[0].name}` : city;
    // To the nearest five metres, so the bar is not redrawn at every step
    drawStable(row, near.map((place) => `<button class="radar-pill" data-place="${esc(place.o.id)}">${esc(place.name)} · ${Math.max(5, Math.round(place.metres / 5) * 5)} m</button>`).join(''));
  }

  /** Which city the map is showing, which need not be the one the player is in */
  private mapCity = 'lagos';

  /**
   * Puts another city's map up. Looking at a map is free and moves nobody: the player stays in
   * the city they are in, and gets to another one by paying for a flight or a coach.
   */
  private viewCityOnMap(cityId: string, quietly = false): void {
    if (!this.world) return;
    const here = this.world.cityManager.currentCityId;
    if (this.mapCity !== cityId) this.world.worldMap.switchCity(cityId);
    this.mapCity = cityId;
    this.world.worldMap.renderer.playerIsHere = cityId === here;
    this.worldMapUI.updateCityHeader(cityId);
    this.worldMapUI.markCityTabs(cityId, here);
    document.querySelectorAll('.city-tab').forEach((tab) => tab.classList.toggle('active', tab.getAttribute('data-city') === cityId));
    if (!quietly && cityId !== here) {
      const names: Record<string, string> = CITY_NAME;
      showGameToast(`This is the map of ${names[cityId] ?? cityId}. You are in ${names[here] ?? here}: book a flight or a coach to go there.`, 'info', 3800);
    }
  }

  public showInteractionCard(obj: InteractiveObject): void {
    this.currentActiveObject = obj;
    PerfReadout.get().recordTap(obj.name || obj.id, obj.category || 'card', obj.id);
    const categoryEl = document.getElementById('card-category')!;
    const titleEl = document.getElementById('card-title')!;
    const descEl = document.getElementById('card-desc')!;
    const btnEl = document.getElementById('card-action-btn')!;
    const bizBtn = document.getElementById('card-biz-btn') as HTMLButtonElement;

    categoryEl.textContent = obj.category;
    titleEl.textContent = obj.name;
    descEl.textContent = obj.description;

    const bizMeta = document.getElementById('card-biz-meta');
    const bizStatus = document.getElementById('card-biz-status');
    const bizOwner = document.getElementById('card-biz-owner');
    const bizRev = document.getElementById('card-biz-revenue');

    const businesses = WorldDataManager.getInstance().getBusinesses();
    const matchedBiz = businesses.find((b: MapBusiness) =>
      b.id === obj.id ||
      (obj.id === 'mama-put' && b.id === 'biz_mama_put') ||
      (obj.id === 'bet-shop' && b.id === 'biz_bet9ja') ||
      (obj.id === 'yaba-cchub' && b.id === 'biz_yaba_cchub') ||
      ((obj.id === 'phone-plaza' || obj.id === 'slot-gadgets') && b.id === 'biz_otigba_gadgets') ||
      (obj.id === 'iya-moria-buka' && b.id === 'biz_surulere_buka') ||
      ((obj.id === 'vi-lounge' || obj.id === 'quilox-club') && b.id === 'biz_quilox') ||
      (obj.id === 'pharmacy' && b.id === 'biz_lekki_clinic') ||
      (obj.id === 'mechanic' && b.id === 'biz_gods_grace_mechanic') ||
      (obj.id === 'fuel-station' && b.id === 'biz_oando_station') ||
      (obj.id === 'vi-tower' && b.id === 'biz_eko_atlantic_fin')
    );

    if (matchedBiz && bizMeta && bizStatus && bizOwner && bizRev) {
      bizMeta.style.display = 'block';
      bizStatus.textContent = matchedBiz.status.toUpperCase();
      bizOwner.textContent = matchedBiz.ownerId || 'NPC';
      bizRev.textContent = `₦${matchedBiz.income.toLocaleString()}`;
    } else if (bizMeta) {
      bizMeta.style.display = 'none';
    }

    const ownAction = PlaceActions.get(obj.id);
    if (ownAction) {
      // The place says for itself what can be done here (a ticket booth, a loading bay, a bar)
      btnEl.textContent = ownAction.label();
      bizBtn.style.display = 'none';
    } else if (obj.id === 'mama-put') {
      btnEl.textContent = '🍲 Enter Buka & Mama Put [E]';
      bizBtn.textContent = '💼 Business Office';
      bizBtn.style.display = 'inline-block';
    } else if (obj.id === 'lagos-bank') {
      btnEl.textContent = '🏦 Enter Bank & Wealth Hub [E]';
      bizBtn.textContent = '🏧 Instant ATM';
      bizBtn.style.display = 'inline-block';
    } else if (obj.id === 'lagos-hospital' || obj.id === 'dest_lagos_hospital') {
      btnEl.textContent = '🏥 Enter St. Nicholas General Hospital [E]';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'unilag-campus' || obj.id === 'dest_lagos_unilag') {
      btnEl.textContent = '🎓 Enter University of Lagos (UNILAG) [E]';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'mma-airport' || obj.id === 'dest_lagos_airport') {
      btnEl.textContent = '✈️ Enter Murtala Muhammed Intl Airport (LOS) [E]';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'police-station' || obj.id === 'dest_lagos_police') {
      btnEl.textContent = '👮 Enter Area Command Police Station [E]';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'interior_exit_door') {
      btnEl.textContent = `${obj.exitLabel ?? '🚪 Exit to Street'} [E]`;
      bizBtn.style.display = 'none';
    } else if (obj.id === 'hosp_reception') {
      // An emergency bill owed is settled here first
      const owed = this.backend.hospitalBill;
      btnEl.textContent = owed > 0 ? `🧾 Settle your emergency bill (₦${owed.toLocaleString()})` : '📋 Register & Check Vitals (₦500)';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'hosp_doctor_desk') {
      btnEl.textContent = '🩺 Full Medical Diagnosis & Treatment (₦2,500)';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'hosp_ward_bed') {
      btnEl.textContent = '🛏️ Rest on Clinical Ward Bed (Full Recovery)';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'hosp_pharmacy') {
      btnEl.textContent = '💊 Buy Coartem Malaria Medicine (₦1,800)';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'unilag_lecture_podium') {
      btnEl.textContent = '📚 Attend Faculty Lecture (+30 Knowledge)';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'unilag_library_desk') {
      btnEl.textContent = '📖 Yakubu Gowon Library Deep Study (+40 Knowledge)';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'unilag_admin_portal') {
      btnEl.textContent = '📝 Register Semester Courses & Print Docket (₦1,000)';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'unilag_quad_gist') {
      btnEl.textContent = '💬 Student Quad Social Gist (+25 Social, +20 Energy)';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'airport_checkin_desk') {
      btnEl.textContent = '🧳 FAAN Check-in & Baggage Weighing (₦1,500)';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'airport_security_gate') {
      btnEl.textContent = '🛂 Biometric Security & Metal Detector Screening';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'airport_flight_abuja' || obj.id === 'airport_flight_ph') {
      btnEl.textContent = `✈️ ${obj.name} · tickets at the desk`;
      bizBtn.style.display = 'none';
    } else if (obj.id === 'airport_vip_lounge') {
      btnEl.textContent = '🥂 NigeriaLife Air Executive VIP Lounge Access (₦5,000)';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'airport_baggage_carousel') {
      btnEl.textContent = '🧳 Claim Checked Travel Luggage';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'bank_atm_station') {
      btnEl.textContent = '🏧 Withdraw ₦10,000 Cash';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'bank_teller_station') {
      btnEl.textContent = '💱 Foreign Remittance Wire Pickup (+₦25,000)';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'bank_manager_desk') {
      btnEl.textContent = '💼 Apply for Lagos SME Loan (+₦50,000)';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'buka_food_counter' || obj.id === 'interior_npc_npc_mama_nkechi') {
      btnEl.textContent = '📋 See the menu';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'buka_table_vip') {
      btnEl.textContent = '🪑 Sit here & order';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'interior_npc_npc_waiter_segun') {
      btnEl.textContent = '📋 Ask Segun for the menu';
      bizBtn.style.display = 'none';
    } else if (obj.id.startsWith('shop_shelf_')) {
      btnEl.textContent = '🛒 See what is on this shelf';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'shop_checkout' || obj.id === 'interior_npc_npc_shop_cashier') {
      btnEl.textContent = '🧾 Basket & pay';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'supermarket') {
      btnEl.textContent = '🛒 Enter Everyday Supermarket [E]';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'police_front_desk') {
      btnEl.textContent = '📝 Area Command Desk & Clearance Services [E]';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'police_holding_cell') {
      btnEl.textContent = '⚖️ Detention Cell & Citizen Bail Bond [E]';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'street-checkpoint') {
      btnEl.textContent = '🛑 Approach Highway & Police Checkpoint [E]';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'flat-workstation') {
      btnEl.textContent = '💻 Complete Remote Tech Sprint (+₦12,000)';
      bizBtn.style.display = 'none';
    } else if (obj.id.startsWith('interior_npc_')) {
      btnEl.textContent = `💬 Gist & Consult ${obj.name}`;
      bizBtn.style.display = 'none';
    } else if (obj.id === 'bet-shop') {
      btnEl.textContent = '⚽ Place Match Ticket (₦1,000)';
      bizBtn.textContent = '💼 POS & NaijaBet Mega Hub [E]';
      bizBtn.style.display = 'inline-block';
    } else if (obj.id === 'villa-compound' || obj.id === 'palm-view-flats') {
      btnEl.textContent = '🏠 Enter Apartment / Residence [E]';
      bizBtn.textContent = '🏡 Victoria Estate Property Office [E]';
      bizBtn.style.display = 'inline-block';
    } else if (obj.id.startsWith('veh-')) {
      btnEl.textContent = '🚗 Board & Drive [F]';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'danfo-stop') {
      btnEl.textContent = '🗺️ Lagos Inter-City Danfo Transit [T]';
      bizBtn.textContent = '🚌 Transport Fleet Management [E]';
      bizBtn.style.display = 'inline-block';
    } else if (obj.id === 'vi-tower') {
      btnEl.textContent = '🏢 Enter Corporate Penthouse Reception';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'vi-lounge' || obj.id === 'quilox-club') {
      btnEl.textContent = '🍾 Order Dom Pérignon & VIP Table with Sparklers (₦25,000)';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'iya-moria-buka') {
      btnEl.textContent = '🍲 Order Hot Amala Dudu + Abula & Goat Meat (₦2,000)';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'nepa-generator') {
      btnEl.textContent = '⚡ Pull Starter Cord & Pour ₦1,200 Fuel ("UP NEPA!")';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'phone-plaza') {
      btnEl.textContent = '🔌 Buy 20,000mAh Power Bank & Cable (₦5,000)';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'lekki-bridge') {
      btnEl.textContent = '🌉 Pay Lekki-Ikoyi Toll & Cross Bridge (₦500)';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'nike-art-gallery') {
      btnEl.textContent = '🎨 Purchase Handcrafted Adire Art (₦12,000)';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'aso-rock-lookout') {
      btnEl.textContent = '⛰️ Admire Geological Monolith & Presidential Lookout';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'abuja-mosque') {
      btnEl.textContent = '🕌 Tour National Mosque Architecture';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'abuja-christian-centre') {
      btnEl.textContent = '⛪ Visit National Christian Centre Sanctuary';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'abuja-secretariat') {
      btnEl.textContent = '📜 Federal Government Procurement & Contracts';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'abuja-cab') {
      btnEl.textContent = '🚕 Board Federal Green Cab to Maitama (₦800)';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'abuja-interstate-hub') {
      btnEl.textContent = '✈️ Book Flight / Luxury Coach to Lagos [M]';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'flat-tv') {
      btnEl.textContent = '📺 Sit down & watch the match';
      this.pieceButton(obj.id, bizBtn);
    } else if (obj.id === 'flat-bed') {
      btnEl.textContent = '🛏️ Lie down & sleep';
      this.pieceButton(obj.id, bizBtn);
    } else if (obj.id === 'flat-drum') {
      btnEl.textContent = '🚿 Take a bucket bath';
      this.pieceButton(obj.id, bizBtn);
    } else if (obj.id === 'flat-fridge') {
      btnEl.textContent = '🧊 Open the fridge';
      this.pieceButton(obj.id, bizBtn);
    } else if (obj.id === 'flat-sofa') {
      btnEl.textContent = '🛋️ Relax on Living Room Sofa (Energy +30%)';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'flat-pet') {
      btnEl.textContent = '🐕 Pet Bingo & Feed Biscuit (Mood Boost +40%)';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'npc-hawker') {
      btnEl.textContent = '🥤 Buy Pure Water & Gala (₦200)';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'npc-conductor') {
      btnEl.textContent = '🚌 Board Danfo Shuttle (₦300)';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'npc-punter') {
      btnEl.textContent = '💬 Gist with Segun (NaijaBet)';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'pharmacy') {
      btnEl.textContent = '💊 Buy Medicine & First Aid (₦1,500)';
      bizBtn.textContent = '💼 Pharmacy Enterprise [E]';
      bizBtn.style.display = 'inline-block';
    } else if (obj.id === 'slot-gadgets') {
      btnEl.textContent = '📱 Buy 20,000mAh Power Bank & Charger (₦8,500)';
      bizBtn.textContent = '💼 Slot Tech Enterprise [E]';
      bizBtn.style.display = 'inline-block';
    } else if (obj.id === 'barber-shop') {
      btnEl.textContent = '💈 Go inside Lagos Barbers';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'fuel-station') {
      btnEl.textContent = '⛽ The pump';
      bizBtn.textContent = '💼 NaijaPetro Forecourt Franchise [E]';
      bizBtn.style.display = 'inline-block';
    } else if (obj.id === 'mechanic') {
      const job = this.carRepair?.();
      btnEl.textContent = job ? `🔧 Fix your ${job.car} (₦${job.cost.toLocaleString()})` : '🔧 Tune Up Engine & Vehicle Overhaul (₦6,000)';
      bizBtn.textContent = "💼 God's Grace Workshop [E]";
      bizBtn.style.display = 'inline-block';
    } else if (obj.id === 'construction-site') {
      btnEl.textContent = '👷 Work Construction Day Shift (+₦6,500 Cash)';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'palm-view-flats') {
      btnEl.textContent = '🏠 Enter Palm View Residence';
      bizBtn.textContent = '🏡 Palm View Property Office [E]';
      bizBtn.style.display = 'inline-block';
    } else if (obj.id === 'npc-suya') {
      btnEl.textContent = '🥩 Buy Hot Spicy Beef Suya & Onions (₦1,500)';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'npc-emeka') {
      btnEl.textContent = '📱 Screen & Battery Phone Diagnostic (₦3,000)';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'npc-mechanic') {
      btnEl.textContent = '🛠️ Work Mechanic Apprentice Shift (+₦4,000 Gig)';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'npc-warden') {
      btnEl.textContent = '👮 Ask for Lagos Traffic & Safety Directions';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'npc-chief') {
      btnEl.textContent = '👑 Greet Elder with Respect ("E nle o, Kabiyesi!")';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'npc-aunty') {
      btnEl.textContent = '👗 Buy Premium Hollandais Wax Fabric (₦18,000)';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'npc-banker') {
      btnEl.textContent = '📈 Invest in 90-Day Federal Treasury Bills (₦50,000)';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'yaba-cchub') {
      btnEl.textContent = '💻 Join Tech Hackathon & Remote Sprint (+₦15,000)';
      bizBtn.textContent = '🚀 Co-Creation Tech Incubator [E]';
      bizBtn.style.display = 'inline-block';
    } else if (obj.id === 'mma-airport') {
      btnEl.textContent = '✈️ Book Interstate Flight to Abuja / Port Harcourt [M]';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'ajah-estate') {
      btnEl.textContent = '👷 Work Construction Framing Shift (+₦8,500 Cash)';
      bizBtn.textContent = '🏡 Ajah Peninsula Properties [E]';
      bizBtn.style.display = 'inline-block';
    } else if (obj.id === 'balogun-market') {
      btnEl.textContent = '👗 Buy Wholesale Ankara Fabric Bale (₦6,000)';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'flat-bed') {
      btnEl.textContent = '🛏️ Sleep in Bed & Deep Rest (100% Energy & Health)';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'flat-drum') {
      btnEl.textContent = '🚿 Fetch Water & Bath from Drum (+30 Energy, +20 Health)';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'flat-pet') {
      btnEl.textContent = '🐶 Pet Bingo the Dog (+15 Mood, +5 Cred)';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'prop-tiger-generator') {
      btnEl.textContent = '⚡ Pull Recoil Starter (Start Generator / Power Shops)';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'npc-agbero') {
      btnEl.textContent = '🧢 Settle Loading Dues (₦200) / Greet Chairman';
      bizBtn.style.display = 'none';
    } else if (obj.id.startsWith('remote_player_')) {
      btnEl.textContent = '👤 See their card · chat, hire, CV';
      bizBtn.style.display = 'none';
    } else if (obj.id === 'community-elder') {
      // An elder is greeted: he answers with a conversation (src/world/ChiefAlabi.ts)
      btnEl.textContent = '🙏 Greet Chief Alabi';
      bizBtn.style.display = 'none';
    } else {
      btnEl.textContent = 'Have a look';
      bizBtn.style.display = 'none';
    }

    if (VendorUI.sells(obj.id)) {
      btnEl.textContent = `🛍️ See what ${STREET_VENDORS[obj.id].name} is selling`;
      bizBtn.style.display = 'none';
    }
    if (obj.id.startsWith('plot_')) {
      btnEl.textContent = '📋 About this plot';
      bizBtn.style.display = 'none';
    }
    if (obj.id.startsWith('gate_')) {
      btnEl.textContent = '🚪 Open / Close Compound Gate';
      bizBtn.style.display = 'none';
    }

    // Anyone the interaction system can direct can be waved at, greeted, spoken to; another player can be waved at and greeted
    const person = InteractionDirector.get().actorFor(obj.id);
    const otherPlayer = obj.id.startsWith('remote_player_');
    const show = (buttonId: string, on: boolean) => {
      const button = document.getElementById(buttonId);
      if (button) button.style.display = on ? 'inline-block' : 'none';
    };
    show('card-wave-btn', !!person || otherPlayer);
    show('card-greet-btn', !!person || otherPlayer);
    show('card-shake-btn', !!person && cannotShakeHands(this.player.actor, person, { nav: this.world?.interiorManager.isPlayerInside() ? this.world.interiorManager.getActiveNav() : null }) === null);
    show('card-chat-btn', !!person);
    show('card-sit-btn', this.canSitWith?.(obj.id) ?? false);
    show('card-block-btn', otherPlayer && !!OnlineAccount.get());
    show('card-report-btn', otherPlayer && !!OnlineAccount.get());
    const socialRow = document.getElementById('card-social');
    if (socialRow) socialRow.style.display = person || otherPlayer ? 'flex' : 'none';
    const standingLabel = document.getElementById('card-social-label');
    if (standingLabel) {
      const standing = person ? standingWith(person) : 'stranger';
      standingLabel.textContent = otherPlayer ? 'Player' : standing === 'friend' ? 'Friend' : standing === 'acquaintance' ? 'Knows you' : 'Stranger';
      standingLabel.dataset.standing = standing;
    }

    this.interactionCard.style.display = 'block';
    UIStateManager.getInstance().setCardOpen(true);
  }

  public showDrivingHUD(vehicleName: string): void {
    if (this.drivingHudEl) {
      this.drivingHudEl.style.display = 'flex';
      const nameEl = document.getElementById('driving-veh-name');
      if (nameEl) nameEl.textContent = vehicleName;
    }
  }

  public hideDrivingHUD(): void {
    if (this.drivingHudEl) {
      this.drivingHudEl.style.display = 'none';
    }
  }

  public updateGateButton(visible: boolean, open?: boolean, label?: string): void {
    const btn = document.getElementById('btn-drive-gate') as HTMLButtonElement | null;
    if (!btn) return;
    if (!visible) {
      btn.style.display = 'none';
      return;
    }
    btn.style.display = 'inline-block';
    btn.textContent = label ?? (open ? '🚪 Close Gate [G]' : '🚪 Open Gate [G]');
    btn.style.background = open ? '#d97706' : '#059669';
  }

  private areaShownAt = 0;
  /** The name of the street at a spot, for the line under the speed */
  public streetAt?: () => string;

  public updateDrivingHUD(
    speedMps: number,
    fuel?: number,
    passengers?: number,
    maxPassengers?: number,
    fares?: number,
    isCommercial?: boolean
  ): void {
    const speedValEl = document.getElementById('speedo-val');
    if (speedValEl) {
      const kmh = Math.round(Math.abs(speedMps) * 3.6);
      speedValEl.textContent = kmh.toString();
    }
    // Where the car is, under the speed: the area's name, looked up twice a second
    const now = performance.now();
    if (now - this.areaShownAt > 500 && this.world && this.player) {
      this.areaShownAt = now;
      const area = document.getElementById('speedo-area');
      if (area) area.textContent = this.streetAt?.() || this.world.getDistrictAtPosition(this.player.position).name;
    }
    if (fuel !== undefined) {
      const fuelValEl = document.getElementById('driving-fuel-val');
      if (fuelValEl) {
        fuelValEl.textContent = `${Math.round(fuel)}%`;
        fuelValEl.style.color = fuel < 20 ? '#ef4444' : fuel < 45 ? '#facc15' : '#4ade80';
      }
    }
    const transitPill = document.getElementById('driving-transit-pill');
    if (transitPill) {
      if (isCommercial) {
        transitPill.style.display = 'inline-block';
        const passValEl = document.getElementById('driving-passengers-val');
        if (passValEl) passValEl.textContent = `${passengers ?? 0}/${maxPassengers ?? 8}`;
        const faresValEl = document.getElementById('driving-fares-val');
        if (faresValEl) faresValEl.textContent = `₦${(fares ?? 0).toLocaleString()}`;
      } else {
        transitPill.style.display = 'none';
      }
    }
    const hawkerPill = document.getElementById('driving-hawker-pill');
    if (hawkerPill) {
      // One line of plain words, never a card
      const line = LagosStreetLifeSystem.getInstance().windowLine;
      if (hawkerPill.hidden === !!line) hawkerPill.hidden = !line;
      if (line) {
        hawkerPill.classList.toggle('is-told', !line.selling);
        const words = hawkerPill.firstElementChild!;
        if (words.textContent !== line.text) words.textContent = line.text;
      }
    }
  }

  public updateOnlineCount(count: number): void {
    const onlineEl = document.getElementById('hud-online-count');
    if (onlineEl) {
      onlineEl.textContent = `${count} Online`;
    }
  }

  public showDialogueModal(options: {
    speakerName: string;
    speakerRole?: string;
    speakerAvatar?: string;
    dialogueText: string;
    soundType?: 'cash' | 'medical' | 'aviation' | 'academic' | 'general' | 'win' | 'cheer' | 'tech';
    rewards?: {
      cash?: number;
      health?: number;
      energy?: number;
      streetCred?: number;
      knowledge?: number;
      item?: {
        name: string;
        icon: string;
        category?: string;
      };
    };
    choices?: Array<{
      id: string;
      label: string;
      badge?: string;
      onSelect: () => void;
    }>;
    /** Under the speech: a text field for the player to type a name (Chief Alabi's first meeting) */
    nameField?: { onType: (value: string) => void };
    /** A scene in the world (a story talk): the world stays clear, the sheet sits at the bottom */
    scene?: boolean;
    onConfirm?: () => void;
  }): void {
    // Play Web Audio chime for video game feedback
    this.playAudioChime(options.soundType || 'general');

    // Remove any existing dialog modal
    const existing = document.getElementById('game-dialogue-overlay');
    if (existing) existing.remove();

    const overlay = document.createElement('div');
    overlay.id = 'game-dialogue-overlay';
    overlay.className = options.scene ? 'game-dialogue-overlay dialogue-scene' : 'game-dialogue-overlay';

    let rewardsHtml = '';
    if (options.rewards) {
      if (options.rewards.cash) {
        rewardsHtml += `<div class="dialogue-reward-pill reward-cash">💵 +₦${options.rewards.cash.toLocaleString()} Cash</div>`;
      }
      if (options.rewards.health) {
        rewardsHtml += `<div class="dialogue-reward-pill reward-health">💚 +${options.rewards.health}% Health</div>`;
      }
      if (options.rewards.energy) {
        rewardsHtml += `<div class="dialogue-reward-pill reward-energy">⚡ +${options.rewards.energy}% Energy</div>`;
      }
      if (options.rewards.streetCred) {
        rewardsHtml += `<div class="dialogue-reward-pill reward-cred">⭐ +${options.rewards.streetCred} Street Cred</div>`;
      }
      if (options.rewards.knowledge) {
        rewardsHtml += `<div class="dialogue-reward-pill reward-knowledge">📚 +${options.rewards.knowledge} Knowledge</div>`;
      }
      if (options.rewards.item) {
        rewardsHtml += `<div class="dialogue-reward-pill reward-item">${options.rewards.item.icon} ${options.rewards.item.name}</div>`;
      }
    }

    const hasChoices = Boolean(options.choices && options.choices.length > 0);
    let choicesHtml = '';
    if (hasChoices) {
      choicesHtml = `
        <div class="dialogue-choices-row" id="dialogue-choices-row">
          ${options.choices!.map((c, idx) => `
            <button class="dialogue-choice-btn" data-choice-index="${idx}">
              <div class="choice-left">
                <span class="choice-num">[${idx + 1}]</span>
                <span class="choice-label">${c.label}</span>
              </div>
              ${c.badge ? `<span class="choice-badge">${c.badge}</span>` : ''}
            </button>
          `).join('')}
        </div>
        <div class="dialogue-choices-hint">Press 1-${options.choices!.length} or click an option above • [ESC] to dismiss</div>
      `;
    }

    overlay.innerHTML = `
      <div class="game-dialogue-card">
        <div class="dialogue-card-header">
          <div class="dialogue-avatar-box">${options.speakerAvatar || '💬'}</div>
          <div class="dialogue-speaker-meta">
            <span class="dialogue-speaker-name">${options.speakerName}</span>
            <span class="dialogue-speaker-role">${options.speakerRole || 'Lagos Citizen'}</span>
          </div>
        </div>
        <div class="dialogue-speech-box">
          "${options.dialogueText}"
        </div>
        ${options.nameField ? `<label class="dialogue-name-row"><span>Tell him your name</span><input id="dialogue-name-input" type="text" maxlength="16" autocomplete="off" autocapitalize="words" spellcheck="false" placeholder="Your name" /></label>` : ''}
        ${rewardsHtml ? `<div class="dialogue-rewards-row">${rewardsHtml}</div>` : ''}
        ${choicesHtml}
        ${!hasChoices ? `
          <button class="dialogue-confirm-btn" id="dialogue-confirm-btn">
            <span>Oya Continue [E]</span>
            <span>✨</span>
          </button>
        ` : ''}
      </div>
    `;

    document.body.appendChild(overlay);
    if (options.nameField) {
      const input = overlay.querySelector('#dialogue-name-input') as HTMLInputElement | null;
      if (input) {
        input.addEventListener('input', () => options.nameField!.onType(input.value));
        // Typing a name is typing, not walking or picking reply 1, 2 or 3
        for (const type of ['keydown', 'keyup', 'keypress'] as const) input.addEventListener(type, (e) => e.stopPropagation());
      }
    }
    UIStateManager.getInstance().registerModal('dialogue', {
      id: 'dialogue',
      close: () => close(),
      isOpen: () => Boolean(document.getElementById('game-dialogue-overlay')),
    });
    UIStateManager.getInstance().pushModal('dialogue');

    const close = () => {
      window.removeEventListener('keydown', handleKey);
      overlay.remove();
      UIStateManager.getInstance().popModal('dialogue');
      options.onConfirm?.();
    };

    const handleKey = (e: KeyboardEvent) => {
      if (hasChoices) {
        const num = parseInt(e.key, 10);
        if (!isNaN(num) && num >= 1 && num <= options.choices!.length) {
          e.preventDefault();
          const selected = options.choices![num - 1];
          close();
          selected.onSelect();
          return;
        }
        if (e.key === 'Escape') {
          e.preventDefault();
          close();
          return;
        }
      } else {
        // Don't dismiss while the player is typing their name
        if (options.nameField && (e.target as HTMLElement | null)?.id === 'dialogue-name-input') {
          if (e.key === 'Enter' || e.key === 'Escape') {
            e.preventDefault();
            close();
          }
          return;
        }
        if (e.key === 'e' || e.key === 'E' || e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
          e.preventDefault();
          close();
        }
      }
    };

    window.addEventListener('keydown', handleKey);
    if (hasChoices) {
      overlay.querySelectorAll('.dialogue-choice-btn').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const idx = parseInt((btn as HTMLElement).dataset.choiceIndex || '0', 10);
          const selected = options.choices![idx];
          close();
          if (selected) {
            selected.onSelect();
          }
        });
      });
    } else {
      overlay.querySelector('#dialogue-confirm-btn')?.addEventListener('click', close);
    }
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) close();
    });
  }

  private playAudioChime(type: string): void {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      if (type === 'cash') {
        osc.frequency.setValueAtTime(987.77, now);
        osc.frequency.setValueAtTime(1318.51, now + 0.08);
        gain.gain.setValueAtTime(0.2, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
        osc.start(now);
        osc.stop(now + 0.35);
      } else if (type === 'medical') {
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.exponentialRampToValueAtTime(1046.50, now + 0.25);
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
        osc.start(now);
        osc.stop(now + 0.45);
      } else if (type === 'aviation') {
        osc.frequency.setValueAtTime(739.99, now);
        osc.frequency.setValueAtTime(554.37, now + 0.12);
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
        osc.start(now);
        osc.stop(now + 0.5);
      } else if (type === 'academic') {
        osc.frequency.setValueAtTime(659.25, now);
        osc.frequency.setValueAtTime(880.00, now + 0.1);
        gain.gain.setValueAtTime(0.16, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
        osc.start(now);
        osc.stop(now + 0.4);
      } else if (type === 'tech') {
        osc.type = 'square';
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.1);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
        osc.start(now);
        osc.stop(now + 0.3);
      } else {
        osc.frequency.setValueAtTime(587.33, now);
        osc.frequency.setValueAtTime(880.00, now + 0.08);
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
        osc.start(now);
        osc.stop(now + 0.3);
      }
    } catch {
      // AudioContext fallback
    }
  }

  public hideInteractionCard(): void {
    this.interactionCard.style.display = 'none';
    this.currentActiveObject = null;
    UIStateManager.getInstance().setCardOpen(false);
  }

  /**
   * Things done at a desk, a machine or a counter are seen to be done: the player walks up,
   * faces it and uses it, and what it does happens part-way through. Returns true if that
   * has been started (or cannot be, because the player is half-way through a door).
   */
  private actOut(obj: InteractiveObject): boolean {
    const interiors = this.world?.interiorManager;
    if (!interiors?.isPlayerInside() || !this.player) return false;
    const actor = this.player.actor;
    const director = InteractionDirector.get();
    if (director.interrupt(actor) === 'locked') return true;

    const target = obj.mesh.getWorldPosition(new THREE.Vector3());
    const facing = Math.hypot(target.x - obj.interactionPoint.x, target.z - obj.interactionPoint.z) > 0.4 ? target : undefined;
    const withHands = /atm|bed|cell|gate|podium|portal/.test(obj.id);
    this.hideInteractionCard();
    return director.perform({
      id: `use ${obj.id}`,
      actor,
      point: obj.interactionPoint,
      target: facing,
      nav: interiors.getActiveNav(),
      ifStuck: 'snap',
      speed: 5,
      animation: { arms: withHands ? 'reach' : 'talk' },
      seconds: withHands ? 0.9 : 1.2,
      effectAt: 0.6,
      effect: () => {
        this.currentActiveObject = obj;
        this.actingOut = true;
        try {
          this.handleCardAction();
        } finally {
          this.actingOut = false;
          if (this.interactionCard.style.display === 'none') this.currentActiveObject = null;
        }
      },
    }).ok;
  }

  /** Things in the street whose button takes the player somewhere (through a door, into a vehicle) and so has a way of its own of being walked to */
  private static readonly GOES_SOMEWHERE = /^(mama-put|lagos-bank|lagos-hospital|dest_|unilag-campus|mma-airport|police-station|supermarket|villa-compound|palm-view-flats|barber-shop|veh-|danfo-stop)/;

  /**
   * In the street, a thing is walked up to and used with a word or a hand before anything
   * comes of it: the barber is spoken to before the haircut is paid for, the pump is reached
   * for before the petrol is. What it does then is whatever its card always did, and lands
   * part-way through the gesture. Returns true if the action has been taken in hand.
   */
  private actOutInStreet(obj: InteractiveObject): boolean {
    if (!this.world || !this.player) return false;
    if (this.world.interiorManager.isPlayerInside() || this.player.isDriving) return false;
    const id = obj.id;
    // Places that say for themselves what is done there, people selling hand to hand, plots and other players have their own ways
    if (PlaceActions.get(id) || VendorUI.sells(id) || id.startsWith('plot_') || id.startsWith('remote_player_') || HUD.GOES_SOMEWHERE.test(id)) return false;
    const actor = this.player.actor;
    const director = InteractionDirector.get();
    if (director.interrupt(actor) === 'locked') return true;

    const target = obj.mesh.getWorldPosition(new THREE.Vector3());
    const facing = Math.hypot(target.x - obj.interactionPoint.x, target.z - obj.interactionPoint.z) > 0.4 ? target : undefined;
    // Someone is spoken to; a thing is reached for
    const spokenTo = id.startsWith('npc-') || obj.moving === true;
    this.hideInteractionCard();
    return director.perform({
      id: `use ${id}`,
      actor,
      point: obj.interactionPoint,
      target: facing,
      ifStuck: 'snap',
      speed: 5,
      animation: { arms: spokenTo ? 'talk' : 'reach' },
      seconds: 1.2,
      effectAt: 0.6,
      effect: () => {
        this.currentActiveObject = obj;
        this.actingOut = true;
        try {
          this.handleCardAction();
        } finally {
          this.actingOut = false;
          if (this.interactionCard.style.display === 'none') this.currentActiveObject = null;
        }
      },
    }).ok;
  }

  /** A piece of furniture whose card is for using it shows moving, storing and selling on the second button */
  private pieceButton(id: string, bizBtn: HTMLButtonElement): void {
    const piece = PlaceActions.get(`${id}:move`);
    bizBtn.style.display = piece ? 'inline-block' : 'none';
    if (piece) bizBtn.textContent = piece.label();
  }

  /** What a place's own action is given to work with: the player, their money, the director, ways to speak and ask */
  /** Does something with the helper a place's own actions are given (the train from its gate) */
  public withPlaceHost(run: (host: PlaceHost) => void): void {
    run(this.placeHost());
  }

  private placeHost(): PlaceHost {
    return {
        actor: this.player.actor,
        backend: this.backend,
        director: InteractionDirector.get(),
        say: (text, kind = 'info') => showGameToast(text, kind, 3600),
        look: (yaw, pitch, distance) => this.onLookFrom?.(yaw, pitch, distance),
        hour: () => this.world?.skyEnvironment.currentHour ?? 12,
        ask: (question) => this.showDialogueModal({
          speakerName: question.who,
          speakerRole: question.role,
          dialogueText: question.text,
          choices: question.choices.map((choice, index) => ({ id: `choice_${index}`, label: choice.label, badge: choice.note, onSelect: choice.pick })),
        }),
        emote: (name, seconds) => this.player.playEmote(name, seconds),
        enter: (buildingId, comeOutAt) => this.onEnterInterior?.(buildingId, comeOutAt),
        leave: (comeOutAt, facing) => this.onLeaveInteriorTo?.(comeOutAt, facing),
        cashMachine: () => this.atmModal.open(),
        ride: (id, spawnAt, spawnYaw) => this.onRideInterior?.(id, spawnAt, spawnYaw),
      };
  }

  /**
   * A one-off gig. Offline, the browser pays `offlinePay`. Online, the server clocks the player
   * in and pays its own figure on the next call, and this browser does not name an amount.
   */
  private paidGig(gigId: string, energy: number, cred: number, offlinePay: number, title: string, speaker: string, avatar: string, line: string): void {
    void (async () => {
      const paid = await settleGig(gigId, energy);
      const give = (amount: number) => {
        this.backend.addStreetCred(cred);
        this.showDialogueModal({
          speakerName: speaker,
          speakerRole: title,
          speakerAvatar: avatar,
          soundType: 'cash',
          dialogueText: `${line} Earned ₦${amount.toLocaleString()} cash. Energy -${energy}%.`,
          rewards: { cash: amount, streetCred: cred },
        });
      };
      if (paid === null) {
        const gig = this.backend.performGig(offlinePay, energy, title);
        if (gig.success) give(offlinePay);
        else this.showDialogueModal({ speakerName: speaker, speakerRole: title, speakerAvatar: '⚠️', dialogueText: gig.message });
        return;
      }
      if (paid.ok) give(paid.pay);
      else this.showDialogueModal({ speakerName: speaker, speakerRole: title, speakerAvatar: '⚠️', dialogueText: paid.reason });
    })();
  }

  /** Uses a place's own card by its id, as a click on it would (false if there is no such card) */
  public runPlaceAction(id: string): boolean {
    const action = PlaceActions.get(id);
    if (!action || !this.player) return false;
    this.hideInteractionCard();
    Talk.actedAt = performance.now();
    action.run(this.placeHost());
    return true;
  }

  /** The player's account, to pay cash in or take it out (the ATM's screen; a teller opens it too) */
  public openCashScreen(): void {
    this.hideInteractionCard();
    this.atmModal.open();
  }

  private handleCardAction(): void {
    if (!this.currentActiveObject) return;
    const id = this.currentActiveObject.id;
    if (id === 'community-elder') {
      // Greet when the arms are free; always open his conversation even if a walk just ended
      const obj = this.currentActiveObject;
      this.hideInteractionCard();
      if (!obj) return;
      const person = InteractionDirector.get().actorFor(obj.id);
      if (person && this.player?.actor) greet(this.player.actor, person);
      this.onSpokenTo?.(obj.id);
      return;
    }
    if (!this.actingOut && HUD.ACTED_OUT.test(id) && this.actOut(this.currentActiveObject)) return;
    if (!this.actingOut && this.actOutInStreet(this.currentActiveObject)) return;
    this.questManager.triggerEvent('interact_object', { objectId: id });

    const ownAction = PlaceActions.get(id);
    if (ownAction && this.player) {
      // Acted out where it happens: the card goes and the player walks to it
      this.hideInteractionCard();
      Talk.actedAt = performance.now();
      ownAction.run(this.placeHost());
      return;
    }

    if (VendorUI.sells(id)) {
      // Bought hand to hand in the street; the list only starts it
      this.hideInteractionCard();
      this.onVendorAction?.(id);
      return;
    }

    if (id === 'prop-tiger-generator') {
      this.hideInteractionCard();
      LagosStreetLifeSystem.getInstance().pullGeneratorCord();
      return;
    }

    if (id === 'npc-agbero') {
      this.hideInteractionCard();
      this.showDialogueModal({
        speakerName: 'Alaye (Terminus Chairman)',
        speakerRole: 'Street Authority & Transport Union',
        speakerAvatar: '🧢',
        soundType: 'general',
        dialogueText: '"Driver! Weekend loading levy ₦200! Settle the boys or park your motor one side! Chairman dey loyal to who dey loyal!"',
        choices: [
          {
            id: 'settle_levy',
            label: 'Settle Chairman Loading Dues (₦200)',
            badge: '-₦200 • +5 Cred',
            onSelect: () => LagosStreetLifeSystem.getInstance().handleAgberoToll('settle'),
          },
          {
            id: 'evade_checkpoint',
            label: 'Zoom Past with Aggressive Horn [F]',
            badge: 'Speed Run',
            onSelect: () => LagosStreetLifeSystem.getInstance().handleAgberoToll('evade'),
          },
          {
            id: 'street_gist',
            label: 'Greet Chairman with Respect ("Chairman, your boys dey greet!")',
            badge: '+1 Cred',
            onSelect: () => {
              SoundEngine.getInstance().playConductorSlap();
              this.backend.addStreetCred(1);
              showGameToast('Alaye: "Ah, my brother! You get sense well well! Safe movement!"', 'success', 3500);
            },
          },
        ],
      });
      return;
    }

    if (id.startsWith('plot_')) {
      this.hideInteractionCard();
      this.onPlotAction?.(id.slice(5));
      return;
    }
    if (id.startsWith('gate_')) {
      this.hideInteractionCard();
      this.onGateAction?.(id.slice(5));
      return;
    }

    if (id.startsWith('remote_player_') && this.onOpenProfile) {
      this.hideInteractionCard();
      this.onOpenProfile(id.replace('remote_player_', ''));
      return;
    }
    if (id.startsWith('remote_player_')) {
      this.hideInteractionCard();
      const rawId = id.replace('remote_player_', '');
      const net = NetworkManager.getInstance();
      const citizenName = this.currentActiveObject?.name || `@${rawId.substring(0, 8)}`;

      this.showDialogueModal({
        speakerName: citizenName,
        speakerRole: 'Lagos Island Citizen (Online)',
        speakerAvatar: '🇳🇬',
        soundType: 'general',
        dialogueText: `You approach ${citizenName} strolling along Broad Street! How do you want to interact?`,
        choices: [
          {
            id: 'wire_gift',
            label: 'Send ₦1,000 EkoPay Cash Gift',
            badge: '₦1,000 Wire',
            onSelect: () => {
              if (net) {
                const sent = net.sendP2PTransfer(rawId, 1000, 'Street Cash Gift');
                if (!sent.success) showGameToast(sent.message, 'warning');
              } else {
                showGameToast('Network unavailable.', 'warning');
              }
            },
          },
          {
            id: 'wire_big_gift',
            label: 'Send ₦5,000 Big Boy VIP Cash Gift',
            badge: '₦5,000 Wire',
            onSelect: () => {
              if (net) {
                const sent = net.sendP2PTransfer(rawId, 5000, 'VIP Respect Wire');
                if (!sent.success) showGameToast(sent.message, 'warning');
              } else {
                showGameToast('Network unavailable.', 'warning');
              }
            },
          },
          {
            id: 'sync_dance',
            label: 'Perform Synchronized Zanku Dance',
            badge: 'Zanku Emote',
            onSelect: () => {
              this.player.playEmote('zanku', 4.0);
              if (net) {
                net.syncEmote('zanku');
              }
              showGameToast(`🔥 Busting Zanku dance moves with ${citizenName}!`, 'success');
            },
          },
          {
            id: 'salute_peer',
            label: 'Give Respectful Military Salute',
            badge: 'Salute',
            onSelect: () => {
              this.player.playEmote('salute', 3.0);
              if (net) {
                net.syncEmote('salute');
              }
              showGameToast(`🎖️ Saluted ${citizenName}! Respect acknowledged.`, 'info');
            },
          },
          {
            id: 'send_chat',
            label: 'Send Quick Gist ("How far boss!")',
            badge: 'Quick Chat',
            onSelect: () => {
              if (net) {
                net.sendChatMessage(`How far, @${citizenName}! Safe journey across Lagos!`);
                showGameToast(`💬 Chat broadcasted to ${citizenName}!`, 'info');
              }
            },
          },
        ],
      });
      return;
    }

    if (id === 'mama-put') {
      this.hideInteractionCard();
      this.onEnterInterior?.('restaurant');
      return;
    } else if (id === 'lagos-bank') {
      this.hideInteractionCard();
      this.onEnterInterior?.('bank');
      return;
    } else if (id === 'lagos-hospital' || id === 'dest_lagos_hospital') {
      this.hideInteractionCard();
      this.onEnterInterior?.('hospital');
      return;
    } else if (id === 'unilag-campus' || id === 'dest_lagos_unilag') {
      this.hideInteractionCard();
      this.onEnterInterior?.('university');
      return;
    } else if (id === 'mma-airport' || id === 'dest_lagos_airport') {
      this.hideInteractionCard();
      this.onEnterInterior?.('airport');
      return;
    } else if (id === 'police-station' || id === 'dest_lagos_police') {
      this.hideInteractionCard();
      this.onEnterInterior?.('police');
      return;
    } else if (id === 'supermarket') {
      this.hideInteractionCard();
      this.onEnterInterior?.('shop');
      return;
    } else if (id.startsWith('shop_shelf_') || id === 'shop_checkout' || id === 'interior_npc_npc_shop_cashier') {
      // Shopping is acted out in the shop: basket, shelves, till. The sheet only asks for it.
      this.hideInteractionCard();
      this.onShopAction?.(id);
      return;
    } else if (id === 'villa-compound' || id === 'palm-view-flats') {
      this.hideInteractionCard();
      this.onEnterInterior?.(id);
      return;
    } else if (id === 'interior_exit_door') {
      this.hideInteractionCard();
      this.onExitInterior?.();
      return;
    } else if (id === 'flat-bed' || id === 'flat-tv' || id === 'flat-drum' || id === 'flat-fridge') {
      // Acted out in the room: lie down, sit, reach into the fridge, bathe
      this.hideInteractionCard();
      this.onHomeActivity?.(id);
      return;
    } else if (id === 'flat-pet') {
      this.backend.addStreetCred(5);
      this.player.playEmote('groove', 3.0);
      this.showDialogueModal({
        speakerName: 'Bingo the Dog',
        speakerRole: 'Faithful Nigerian Companion',
        speakerAvatar: '🐶',
        soundType: 'cheer',
        dialogueText: 'Woof woof! Bingo wags his tail happily and nuzzles your palm! Your mood surges to maximum joy.',
        rewards: { streetCred: 5, energy: 10 },
      });
      return;
    } else if (id === 'hosp_reception' && this.backend.hospitalBill > 0) {
      // The emergency bill (a collapse, an ambulance), handed over at the desk
      const owed = this.backend.hospitalBill;
      const paid = this.backend.payHospitalBill('St. Nicholas Hospital');
      this.showDialogueModal({
        speakerName: 'Nurse Chidinma',
        speakerRole: 'Senior Triage Nurse • St. Nicholas Hospital',
        speakerAvatar: paid ? '🧾' : '⚠️',
        soundType: paid ? 'medical' : undefined,
        dialogueText: paid
          ? `₦${owed.toLocaleString()} received for your emergency treatment. Here is your receipt. Take care of yourself o.`
          : `Your emergency bill is ₦${owed.toLocaleString()}, and you do not have it on you. It stays on your file: come back and settle it when you can.`,
      });
      return;
    } else if (id === 'hosp_reception') {
      const success = this.backend.spendCash(500, 'Hospital Triage Registration');
      if (success) {
        this.backend.restoreHealth(20);
        this.showDialogueModal({
          speakerName: 'Nurse Chidinma',
          speakerRole: 'Senior Triage Nurse • St. Nicholas Hospital',
          speakerAvatar: '🩺',
          soundType: 'medical',
          dialogueText: 'Registration complete! Blood pressure 120/80. Doctor Adeleke is waiting in Consultation Room 1.',
          rewards: { health: 20 },
        });
      } else {
        this.showDialogueModal({
          speakerName: 'Hospital Triage Desk',
          speakerRole: 'Patient Admissions',
          speakerAvatar: '⚠️',
          dialogueText: 'Need ₦500 cash for hospital patient vitals registration!',
        });
      }
      return;
    } else if (id === 'hosp_doctor_desk') {
      const success = this.backend.spendCash(2500, 'Doctor Adeleke Medical Consultation');
      if (success) {
        this.backend.restoreHealth(100);
        this.backend.restoreEnergy(50);
        this.backend.addStreetCred(10);
        this.showDialogueModal({
          speakerName: 'Dr. Adeleke',
          speakerRole: 'Chief Medical Consultant • St. Nicholas Hospital',
          speakerAvatar: '👨‍⚕️',
          soundType: 'medical',
          dialogueText: 'Your diagnosis is looking good! Administered a high-potency vitamin injection. Health fully restored to 100%!',
          rewards: { health: 100, energy: 50, streetCred: 10 },
        });
      } else {
        this.showDialogueModal({
          speakerName: 'Consultation Desk',
          speakerRole: 'Dr. Adeleke Office',
          speakerAvatar: '⚠️',
          dialogueText: 'Need ₦2,500 cash for full clinical medical consultation!',
        });
      }
      return;
    } else if (id === 'hosp_ward_bed') {
      this.backend.restoreHealth(100);
      this.backend.restoreEnergy(100);
      this.showDialogueModal({
        speakerName: 'Ward Recovery Attendant',
        speakerRole: 'Clinical Inpatient Ward',
        speakerAvatar: '🛏️',
        soundType: 'medical',
        dialogueText: 'You rest peacefully on the medical bed. The saline drip cleanses your system. 100% Health & Energy restored!',
        rewards: { health: 100, energy: 100 },
      });
      return;
    } else if (id === 'hosp_pharmacy') {
      const success = this.backend.spendCash(1800, 'Coartem Malaria Pack');
      if (success) {
        this.backend.addItem({
          id: `coartem_${Date.now()}`,
          name: 'Coartem Malaria Dose',
          category: 'medicine',
          icon: '💊',
          description: 'Gold standard fast-acting anti-malarial blister pack.',
          price: 1800,
          usable: true,
          energyRestore: 40,
        });
        this.showDialogueModal({
          speakerName: 'Pharm. Kemi',
          speakerRole: 'Dispensary Lead • St. Nicholas Central Pharmacy',
          speakerAvatar: '💊',
          soundType: 'medical',
          dialogueText: 'Here is your Coartem dose! Added to your bag. Take two tablets twice daily with water.',
          rewards: { item: { name: 'Coartem Malaria Pack', icon: '💊', category: 'medicine' } },
        });
      } else {
        this.showDialogueModal({
          speakerName: 'Dispensary Counter',
          speakerRole: 'Pharmacy',
          speakerAvatar: '⚠️',
          dialogueText: 'Need ₦1,800 cash for Coartem malaria medicine!',
        });
      }
      return;
    } else if (id === 'unilag_lecture_podium') {
      // A real class: a course chosen, a lesson sat through at a desk, a question at the end
      const hall = this.world?.interiorManager.unilag.group;
      if (hall && this.player) {
        Classes.choose(this.placeHost(), hall);
        return;
      }
      this.backend.addStreetCred(15);
      this.backend.restoreEnergy(10);
      this.showDialogueModal({
        speakerName: 'Prof. Balogun',
        speakerRole: 'Faculty of Science • UNILAG Akoka',
        speakerAvatar: '📚',
        soundType: 'academic',
        dialogueText: 'Excellent question from the hall! Attendance recorded on the department register. Great Akokite! +30 Academic Knowledge!',
        rewards: { knowledge: 30, streetCred: 15, energy: 10 },
      });
      return;
    } else if (id === 'unilag_library_desk') {
      this.backend.addStreetCred(20);
      this.backend.restoreEnergy(10);
      this.showDialogueModal({
        speakerName: 'Yakubu Gowon Archives',
        speakerRole: 'UNILAG Central Library',
        speakerAvatar: '📖',
        soundType: 'academic',
        dialogueText: 'You immerse yourself in the Law & Engineering journals in Yakubu Gowon Library. Academic research mastery unlocked!',
        rewards: { knowledge: 40, streetCred: 20, energy: 10 },
      });
      return;
    } else if (id === 'unilag_admin_portal') {
      const success = this.backend.spendCash(1000, 'Semester Course Registration & Docket Printing');
      if (success) {
        this.backend.addItem({
          id: `unilag_docket_${Date.now()}`,
          name: 'UNILAG Stamped Examination Docket',
          category: 'document',
          icon: '📄',
          description: 'Official verified course registration docket signed by the Faculty Dean.',
          price: 1000,
          usable: false,
        });
        this.backend.addStreetCred(10);
        this.showDialogueModal({
          speakerName: 'Academic Affairs Officer',
          speakerRole: 'Senate Building Portal Desk',
          speakerAvatar: '📝',
          soundType: 'academic',
          dialogueText: 'Courses submitted successfully! Here is your verified exam docket for the semester. Added to your inventory!',
          rewards: { streetCred: 10, item: { name: 'UNILAG Examination Docket', icon: '📄', category: 'document' } },
        });
      } else {
        this.showDialogueModal({
          speakerName: 'Portal Admin',
          speakerRole: 'Course Registration',
          speakerAvatar: '⚠️',
          dialogueText: 'Need ₦1,000 cash for faculty docket printing and exam clearance!',
        });
      }
      return;
    } else if (id === 'unilag_quad_gist') {
      this.backend.restoreEnergy(30);
      this.backend.addStreetCred(15);
      this.showDialogueModal({
        speakerName: 'Comrade Femi & Chidinma',
        speakerRole: 'Student Union Quad',
        speakerAvatar: '💬',
        soundType: 'cheer',
        dialogueText: 'Guy, no dulling! Unilag life na cruise plus focus. You share roasted suya and sweet vibes at the love garden!',
        rewards: { energy: 30, streetCred: 15 },
      });
      return;
    } else if (id === 'airport_checkin_desk') {
      const success = this.backend.spendCash(1500, 'FAAN Checked Luggage Handling');
      if (success) {
        this.backend.addItem({
          id: `boarding_pass_${Date.now()}`,
          name: 'First Class Boarding Pass (LOS)',
          category: 'document',
          icon: '🎫',
          description: 'Official FAAN priority boarding pass for interstate domestic departures.',
          price: 1500,
          usable: true,
          energyRestore: 10,
        });
        this.showDialogueModal({
          speakerName: 'FAAN Check-in Staff',
          speakerRole: 'Wazobia Air Concourse Desk • MMA2 Terminal',
          speakerAvatar: '🧳',
          soundType: 'aviation',
          dialogueText: 'Baggage tag 073-LOS tagged priority! Here is your boarding pass. Please proceed directly to screening.',
          rewards: { item: { name: 'First Class Boarding Pass (LOS)', icon: '🎫', category: 'document' } },
        });
      } else {
        this.showDialogueModal({
          speakerName: 'Terminal Desk',
          speakerRole: 'FAAN Baggage Handling',
          speakerAvatar: '⚠️',
          dialogueText: 'Need ₦1,500 cash for FAAN priority luggage check-in!',
        });
      }
      return;
    } else if (id === 'airport_security_gate') {
      this.backend.addStreetCred(10);
      this.showDialogueModal({
        speakerName: 'Officer Ngozi',
        speakerRole: 'FAAN Aviation Security Commander',
        speakerAvatar: '🛂',
        soundType: 'aviation',
        dialogueText: 'Metal detector clear! Biometrics matched with NIMC database. Have a safe journey, welcome to Lagos airside!',
        rewards: { streetCred: 10 },
      });
      return;
    } else if (id === 'airport_flight_abuja' || id === 'airport_flight_ph') {
      // Real boarding is the Flights path (desk → check-in → security → apron). Gates only open that door.
      this.showDialogueModal({
        speakerName: 'NigeriaLife Air',
        speakerRole: id === 'airport_flight_abuja' ? 'Gate 1' : 'Gate 2',
        speakerAvatar: '✈️',
        dialogueText: `${id === 'airport_flight_abuja' ? 'Gate 1' : 'Gate 2'}. Buy your ticket at the desk, then check in and clear security. The coach from the motor park is cheaper if you are watching your purse.`,
      });
      return;
    } else if (id === 'airport_vip_lounge') {
      const success = this.backend.spendCash(5000, 'VIP Concourse Lounge Pass');
      if (success) {
        this.backend.restoreHealth(100);
        this.backend.restoreEnergy(100);
        this.backend.addStreetCred(25);
        this.showDialogueModal({
          speakerName: 'NigeriaLife Air VIP Host',
          speakerRole: 'MMA2 Concourse Lounge',
          speakerAvatar: '🥂',
          soundType: 'win',
          dialogueText: 'Welcome to the executive lounge! Chilled vintage drinks, AC, high-speed Wi-Fi and gourmet snacks served. 100% Health & Energy restored!',
          rewards: { health: 100, energy: 100, streetCred: 25 },
        });
      } else {
        this.showDialogueModal({
          speakerName: 'VIP Lounge Concierge',
          speakerRole: 'Executive Suite',
          speakerAvatar: '⚠️',
          dialogueText: 'Need ₦5,000 cash for VIP lounge access!',
        });
      }
      return;
    } else if (id === 'airport_baggage_carousel') {
      this.backend.restoreEnergy(20);
      this.backend.addStreetCred(10);
      this.showDialogueModal({
        speakerName: 'Baggage Services Officer',
        speakerRole: 'Arrivals Luggage Reclaim • Carousel 1',
        speakerAvatar: '🧳',
        soundType: 'aviation',
        dialogueText: 'Luggage collected from Carousel 1! Personal bags verified and cleared. Curbside doors to the street are right ahead.',
        rewards: { streetCred: 10, energy: 20 },
      });
      return;
    } else if (id === 'bank_atm_station') {
      // The branch ATM is the player's own account: it moves their money, it does not create any
      this.hideInteractionCard();
      this.atmModal.open();
      return;
    } else if (id === 'bank_teller_station') {
      const claim = this.backend.claimTimedPayout('diaspora_remittance', 25000, 'Diaspora Remittance Pickup', 24 * 60 * 60 * 1000);
      if (claim.success) {
        this.backend.addStreetCred(15);
        this.showDialogueModal({
          speakerName: 'Teller Ngozi',
          speakerRole: 'Foreign Remittance Desk',
          speakerAvatar: '💱',
          soundType: 'cash',
          dialogueText: 'Diaspora foreign wire transfer verified! ₦25,000 cash paid over the counter. Street Cred +15!',
          rewards: { cash: 25000, streetCred: 15 },
        });
      } else {
        const hours = Math.max(1, Math.ceil(claim.waitMs / 3600000));
        this.showDialogueModal({
          speakerName: 'Teller Ngozi',
          speakerRole: 'Foreign Remittance Desk',
          speakerAvatar: '💱',
          dialogueText: `No wire is waiting for you right now. Your family abroad sends one a day; check back in about ${hours} hour${hours === 1 ? '' : 's'}.`,
        });
      }
      return;
    } else if (id === 'bank_manager_desk') {
      const loan = this.backend.getData().activeLoan;
      if (loan) {
        const repaid = this.backend.repayLoan();
        if (repaid.success) {
          this.backend.addStreetCred(30);
        }
        this.showDialogueModal({
          speakerName: 'Manager Bankole',
          speakerRole: 'Branch Manager • Eko Commercial Bank',
          speakerAvatar: repaid.success ? '💼' : '⚠️',
          soundType: repaid.success ? 'cash' : undefined,
          dialogueText: repaid.success
            ? `${repaid.message} Your credit record is clean and you may borrow again. Street Cred +30!`
            : `${repaid.message} Come back with the full amount in your wallet or bank account.`,
          rewards: repaid.success ? { streetCred: 30 } : undefined,
        });
      } else {
        // The bank lends more to someone who has cleared a loan without missing a week (src/life/Dues.ts)
        const offer = Dues.get().bankOffer();
        const borrowed = this.backend.takeLoan('Eko Commercial Bank', offer.principal, offer.repay);
        const weekly = Math.round(offer.repay / 8);
        this.showDialogueModal({
          speakerName: 'Manager Bankole',
          speakerRole: 'Branch Manager • Eko Commercial Bank',
          speakerAvatar: borrowed.success ? '💼' : '⚠️',
          soundType: borrowed.success ? 'cash' : undefined,
          dialogueText: borrowed.success
            ? `Lagos SME Business Loan approved! ${borrowed.message} ₦${weekly.toLocaleString()} comes out of your account every week for eight weeks; a week missed costs a late fee. Pay off the rest at this desk or in the Bank app whenever you like.`
            : borrowed.message,
          rewards: borrowed.success ? { cash: offer.principal } : undefined,
        });
      }
      return;
    } else if (id === 'buka_food_counter' || id === 'interior_npc_npc_mama_nkechi' || id === 'interior_npc_npc_waiter_segun') {
      // Ordering is acted out in the room: seat, cook, waiter, plate. The menu only starts it.
      this.hideInteractionCard();
      this.onOpenBukaMenu?.();
      return;
    } else if (id === 'buka_table_vip') {
      this.hideInteractionCard();
      this.onOpenBukaMenu?.(0);
      return;
    } else if (id === 'street-checkpoint') {
      this.hideInteractionCard();
      const data = this.backend.getData();
      const hasPapers = data.inventory.some((i: any) => i.category === 'document' || i.id.includes('docket') || i.id.includes('clearance'));
      this.showDialogueModal({
        speakerName: 'Inspector Danjuma & LASTMA Team',
        speakerRole: 'Federal Highway & Area Command Joint Patrol',
        speakerAvatar: '👮‍♂️',
        soundType: 'general',
        dialogueText: 'Stop there! Turn off ignition and present yourself! Routine vehicle particulars and security verification. Show me your roadworthiness particulars now!',
        choices: [
          {
            id: 'checkpoint_papers',
            label: hasPapers || data.stats.streetCred >= 25 ? 'Present Valid Particulars & Road Clearance' : 'Present Expired Papers & Plead Goodwill',
            badge: hasPapers || data.stats.streetCred >= 25 ? 'Clearance Verified' : 'Risk Warning',
            onSelect: () => {
              if (hasPapers || data.stats.streetCred >= 25) {
                this.backend.addStreetCred(20);
                this.backend.restoreEnergy(15);
                this.showDialogueModal({
                  speakerName: 'Inspector Danjuma',
                  speakerRole: 'Highway Joint Patrol Commander',
                  speakerAvatar: '🎖️',
                  soundType: 'win',
                  dialogueText: 'Inspector salutes! "Everything intact and certified! Your roadworthiness is clean. Respect to law-abiding citizens! Move on oga!"',
                  rewards: { streetCred: 20, energy: 15 },
                });
              } else {
                // No papers and nobody who knows you: taken to Area Command (src/life/Police.ts)
                if (this.onNoPapers?.()) return;
                this.backend.addStreetCred(5);
                this.showDialogueModal({
                  speakerName: 'Inspector Danjuma',
                  speakerRole: 'Highway Patrol',
                  speakerAvatar: '⚠️',
                  soundType: 'general',
                  dialogueText: 'Inspector shakes head: "Your particulars are incomplete! Because you cooperated calmly, we give you a warning citation today. Go to the Area Command and get your papers right!"',
                  rewards: { streetCred: 5 },
                });
              }
            },
          },
          {
            id: 'checkpoint_pure_water',
            label: 'Offer ₦500 "Pure Water & Cold Minerals" Goodwill',
            badge: '₦500 Cash',
            onSelect: () => {
              const success = this.backend.spendCash(500, 'Checkpoint Pure Water Goodwill');
              if (success) {
                this.backend.addStreetCred(15);
                this.showDialogueModal({
                  speakerName: 'Inspector Danjuma & Corporal',
                  speakerRole: 'Joint Patrol Checkpoint',
                  speakerAvatar: '🧃',
                  soundType: 'cash',
                  dialogueText: 'Officers burst into hearty smiles: "Hahaha, oga you be real man of the people! You respect the uniform and understand the Lagos heat! Safe journey, road is clear for you!"',
                  rewards: { streetCred: 15 },
                });
              } else {
                this.showDialogueModal({
                  speakerName: 'Inspector Danjuma',
                  speakerRole: 'Joint Patrol Checkpoint',
                  speakerAvatar: '⚠️',
                  dialogueText: 'Inspector frowns: "You don\'t even have ₦500 for pure water in your pockets! Park by the curb and sort yourself out!"',
                });
              }
            },
          },
          {
            id: 'checkpoint_vip',
            label: 'Flash VIP & Area Commander Connection',
            badge: 'Requires 40+ Cred',
            onSelect: () => {
              if (data.stats.streetCred >= 40) {
                this.backend.addStreetCred(35);
                this.backend.restoreEnergy(20);
                this.player.playEmote('salute', 2.5);
                this.showDialogueModal({
                  speakerName: 'Inspector Danjuma',
                  speakerRole: 'Joint Patrol Checkpoint',
                  speakerAvatar: '🎖️',
                  soundType: 'win',
                  dialogueText: 'Inspector instantly snaps to attention! "Ah! Big Boss! We didn\'t recognize your convoy! Sgt. Danladi spoke highly of your goodwill at Area Command! Highway is yours, sir!"',
                  rewards: { streetCred: 35, energy: 20 },
                });
              } else {
                this.backend.addStreetCred(-5);
                this.showDialogueModal({
                  speakerName: 'Inspector Danjuma',
                  speakerRole: 'Joint Patrol Checkpoint',
                  speakerAvatar: '😠',
                  soundType: 'general',
                  dialogueText: 'Inspector scowls: "Who be your VIP?! Which connection?! Stop dropping names that don\'t know you! Show your papers or pay citation!"',
                });
              }
            },
          },
        ],
      });
      return;
    } else if (id === 'police_front_desk') {
      this.hideInteractionCard();
      this.showDialogueModal({
        speakerName: 'Sgt. Danladi',
        speakerRole: 'Lagos State Area Command Desk Sergeant',
        speakerAvatar: '👮',
        soundType: 'general',
        dialogueText: 'Welcome to Lagos State Area Command Headquarters. We operate 24/7 for citizen safety and order. State your official business citizen!',
        choices: [
          {
            id: 'pfd_incident_report',
            label: 'File Official Citizen Incident Report',
            badge: '₦500 Admin Fee',
            onSelect: () => {
              const success = this.backend.spendCash(500, 'Citizen Incident Report Documentation');
              if (success) {
                this.backend.addStreetCred(25);
                this.backend.restoreEnergy(10);
                this.showDialogueModal({
                  speakerName: 'Sgt. Danladi',
                  speakerRole: 'Desk Sergeant',
                  speakerAvatar: '📝',
                  soundType: 'general',
                  dialogueText: 'Report documented in the Area Command master logbook! Reference Number: #NIG-8492. Official stamp applied. +25 Street Cred!',
                  rewards: { streetCred: 25, energy: 10 },
                });
              } else {
                this.showDialogueModal({
                  speakerName: 'Sgt. Danladi',
                  speakerRole: 'Desk Sergeant',
                  speakerAvatar: '⚠️',
                  dialogueText: '₦500 administrative documentation fee required for formal incident logging.',
                });
              }
            },
          },
          {
            id: 'pfd_clearance_cert',
            label: 'Obtain Official Police Character Clearance (CID)',
            badge: '₦3,500 Fee',
            onSelect: () => {
              const success = this.backend.spendCash(3500, 'CID Character Clearance Certificate');
              if (success) {
                this.backend.addItem({
                  id: `police_clearance_${Date.now()}`,
                  name: 'Nigeria Police Good Conduct Certificate',
                  category: 'document',
                  icon: '📜',
                  description: 'Official stamped certificate of good conduct from the Inspector General CID registry.',
                  price: 3500,
                  usable: false,
                });
                this.backend.addStreetCred(40);
                this.showDialogueModal({
                  speakerName: 'Sgt. Danladi',
                  speakerRole: 'Desk Sergeant',
                  speakerAvatar: '📜',
                  soundType: 'win',
                  dialogueText: 'Fingerprint biometrics verified against national criminal registry. Zero priors! Here is your official stamped Certificate of Character Clearance! Added to inventory!',
                  rewards: { streetCred: 40, item: { name: 'Police Character Clearance Certificate', icon: '📜', category: 'document' } },
                });
              } else {
                this.showDialogueModal({
                  speakerName: 'Sgt. Danladi',
                  speakerRole: 'Desk Sergeant',
                  speakerAvatar: '⚠️',
                  dialogueText: '₦3,500 required for official CID biometric fingerprinting and document sealing.',
                });
              }
            },
          },
          {
            id: 'pfd_security_gist',
            label: 'Inquire About Neighborhood Safety & Checkpoints',
            badge: 'Free Guidance',
            onSelect: () => {
              this.backend.addStreetCred(10);
              this.showDialogueModal({
                speakerName: 'Sgt. Danladi',
                speakerRole: 'Desk Sergeant',
                speakerAvatar: '💡',
                soundType: 'academic',
                dialogueText: '"Tip for navigating Lagos: Always keep valid vehicle registration, driver\'s license, or student dockets. At night checkpoints, turn on your cabin interior light so officers can see inside. Law and order protects everyone!"',
                rewards: { streetCred: 10, knowledge: 20 },
              });
            },
          },
        ],
      });
      return;
    } else if (id === 'police_holding_cell') {
      this.hideInteractionCard();
      // The player's own cell, when they are in it (src/life/Police.ts)
      if (this.onCellCard?.()) return;
      this.showDialogueModal({
        speakerName: 'Detention Cell Block & Detainee Kazeem',
        speakerRole: 'Area Command Holding Cell Block',
        speakerAvatar: '⚖️',
        soundType: 'general',
        dialogueText: 'Inside the holding cell, Kazeem clutches the steel bars: "Bros abeg help me! They arrested me for driving one-way near Ikeja bus stop! My mother is waiting for me at home!"',
        choices: [
          {
            id: 'cell_bail_kazeem',
            label: 'Post Citizen Bail Bond for Kazeem',
            badge: '₦5,000 Cash',
            onSelect: () => {
              const success = this.backend.spendCash(5000, 'Citizen Bail Bond for Kazeem');
              if (success) {
                this.backend.addStreetCred(50);
                this.backend.restoreEnergy(20);
                this.backend.addItem({
                  id: `lucky_charm_${Date.now()}`,
                  name: 'Kazeem\'s Hustler Lucky Charm',
                  category: 'luxury',
                  icon: '🧿',
                  description: 'A beaded Yoruba good-luck wristband given by grateful citizen Kazeem.',
                  price: 2500,
                  usable: true,
                  energyRestore: 25,
                });
                this.showDialogueModal({
                  speakerName: 'Kazeem & Sgt. Danladi',
                  speakerRole: 'Holding Cell Release',
                  speakerAvatar: '🎉',
                  soundType: 'win',
                  dialogueText: 'Cell door clangs open! Kazeem kneels in tears of joy: "Boss! May your pocket never run dry! Take this lucky wristband my grandmother blessed for me! I swear I will never enter one-way again!"',
                  rewards: { streetCred: 50, energy: 20, item: { name: 'Kazeem\'s Hustler Lucky Charm', icon: '🧿', category: 'luxury' } },
                });
              } else {
                this.showDialogueModal({
                  speakerName: 'Holding Cell Sergeant',
                  speakerRole: 'Detention Block',
                  speakerAvatar: '⚠️',
                  dialogueText: 'Need ₦5,000 cash to satisfy official bail bond recognizance!',
                });
              }
            },
          },
          {
            id: 'cell_give_food',
            label: 'Buy Gala & Cold Water for Detainees',
            badge: '₦500 Cash',
            onSelect: () => {
              const success = this.backend.spendCash(500, 'Detainee Refreshment');
              if (success) {
                this.backend.addStreetCred(20);
                this.backend.restoreEnergy(10);
                this.showDialogueModal({
                  speakerName: 'Detainee Kazeem',
                  speakerRole: 'Holding Cell',
                  speakerAvatar: '🙏',
                  soundType: 'cheer',
                  dialogueText: 'Kazeem gratefully sips the chilled water and shares the snack: "Thank you my brother! Human kindness is rare in this city. God go surely promote your hustle!"',
                  rewards: { streetCred: 20, energy: 10 },
                });
              } else {
                this.showDialogueModal({
                  speakerName: 'Holding Cell Guard',
                  speakerRole: 'Detention Block',
                  speakerAvatar: '⚠️',
                  dialogueText: 'Need ₦500 cash for canteen refreshment.',
                });
              }
            },
          },
          {
            id: 'cell_leave',
            label: 'Step Back from Holding Cell',
            badge: 'Leave',
            onSelect: () => {
              this.hideInteractionCard();
            },
          },
        ],
      });
      return;
    } else if (id === 'interior_npc_npc_sgt_danladi') {
      this.hideInteractionCard();
      this.showDialogueModal({
        speakerName: 'Sgt. Danladi',
        speakerRole: 'Lagos State Area Command Desk Sergeant',
        speakerAvatar: '👮‍♂️',
        soundType: 'general',
        dialogueText: '"Lagos is peaceful when everyone respects the law. We coordinate with LASTMA, highway patrols, and local community vigilantes across all districts."',
        choices: [
          {
            id: 'danladi_tips',
            label: 'Ask for advice on road safety & checkpoint etiquette',
            badge: '+15 Knowledge',
            onSelect: () => {
              this.backend.addStreetCred(15);
              this.showDialogueModal({
                speakerName: 'Sgt. Danladi',
                speakerRole: 'Desk Sergeant',
                speakerAvatar: '💡',
                soundType: 'academic',
                dialogueText: '"Never argue aggressively with an armed officer on highway patrol. Keep your composure, show your valid particulars, and speak with dignity. Professionalism opens doors across Nigeria."',
                rewards: { knowledge: 15, streetCred: 10 },
              });
            },
          },
          {
            id: 'danladi_welfare',
            label: 'Contribute to Station Welfare & Generator Fuel Fund',
            badge: '₦2,000 Cash',
            onSelect: () => {
              const success = this.backend.spendCash(2000, 'Station Welfare Contribution');
              if (success) {
                this.backend.addStreetCred(35);
                this.showDialogueModal({
                  speakerName: 'Sgt. Danladi',
                  speakerRole: 'Desk Sergeant',
                  speakerAvatar: '🤝',
                  soundType: 'win',
                  dialogueText: '"May God bless your pocket immensely! With fuel in our patrol generator, we can process night emergency cases without blackout. You are a true partner in security!"',
                  rewards: { streetCred: 35 },
                });
              } else {
                this.showDialogueModal({
                  speakerName: 'Sgt. Danladi',
                  speakerRole: 'Desk Sergeant',
                  speakerAvatar: '⚠️',
                  dialogueText: 'Need ₦2,000 cash for station generator fuel contribution.',
                });
              }
            },
          },
        ],
      });
      return;
    } else if (id === 'interior_npc_npc_constable_emeka') {
      this.hideInteractionCard();
      this.showDialogueModal({
        speakerName: 'Constable Emeka',
        speakerRole: 'Investigating Officer • Lagos Area Command',
        speakerAvatar: '👮',
        soundType: 'general',
        dialogueText: '"Good day citizen! I handle fingerprint records and lost item investigations. Anything we can assist you with?"',
        choices: [
          {
            id: 'emeka_lost_items',
            label: 'Inquire About Lost & Found Property Registry',
            badge: '+10 Knowledge',
            onSelect: () => {
              this.backend.addStreetCred(10);
              this.showDialogueModal({
                speakerName: 'Constable Emeka',
                speakerRole: 'Investigating Officer',
                speakerAvatar: '📂',
                soundType: 'general',
                dialogueText: '"If you ever lose a wallet or phone in a yellow Danfo or Keke, come report here immediately with the bus route and registration. We often recover property through the transport unions!"',
                rewards: { streetCred: 10, knowledge: 15 },
              });
            },
          },
          {
            id: 'emeka_drink',
            label: 'Gift Chilled Malta Drink to Officer on Duty',
            badge: '₦400 Cash',
            onSelect: () => {
              const success = this.backend.spendCash(400, 'Malta for Constable Emeka');
              if (success) {
                this.backend.addStreetCred(20);
                this.showDialogueModal({
                  speakerName: 'Constable Emeka',
                  speakerRole: 'Investigating Officer',
                  speakerAvatar: '🥤',
                  soundType: 'cheer',
                  dialogueText: '"Ah, chilled Malta in this hot afternoon! Thank you my brother! You have a good heart. Whenever you pass by this station, you are always welcome!"',
                  rewards: { streetCred: 20 },
                });
              } else {
                this.showDialogueModal({
                  speakerName: 'Constable Emeka',
                  speakerRole: 'Investigating Officer',
                  speakerAvatar: '⚠️',
                  dialogueText: 'Need ₦400 cash for chilled drink.',
                });
              }
            },
          },
        ],
      });
      return;
    } else if (id === 'interior_npc_npc_suspect_kazeem') {
      this.hideInteractionCard();
      this.showDialogueModal({
        speakerName: 'Detainee Kazeem',
        speakerRole: 'Detained Citizen • Cell Block 1',
        speakerAvatar: '😢',
        soundType: 'general',
        dialogueText: '"Bros, please talk to Sgt. Danladi at the desk or use the bail terminal to get me out! ₦5,000 bail bond will set me free. My family is anxious at home!"',
        choices: [
          {
            id: 'kazeem_bail_direct',
            label: 'Pay ₦5,000 Bail Bond for Kazeem immediately',
            badge: '₦5,000 Cash',
            onSelect: () => {
              const success = this.backend.spendCash(5000, 'Citizen Bail Bond for Kazeem');
              if (success) {
                this.backend.addStreetCred(50);
                this.backend.restoreEnergy(20);
                this.backend.addItem({
                  id: `lucky_charm_${Date.now()}`,
                  name: 'Kazeem\'s Hustler Lucky Charm',
                  category: 'luxury',
                  icon: '🧿',
                  description: 'A beaded Yoruba good-luck wristband given by grateful citizen Kazeem.',
                  price: 2500,
                  usable: true,
                  energyRestore: 25,
                });
                this.showDialogueModal({
                  speakerName: 'Kazeem & Sgt. Danladi',
                  speakerRole: 'Holding Cell Release',
                  speakerAvatar: '🎉',
                  soundType: 'win',
                  dialogueText: 'Cell door clangs open! Kazeem kneels in tears of joy: "Boss! May your pocket never run dry! Take this lucky wristband! I swear I will never enter one-way again!"',
                  rewards: { streetCred: 50, energy: 20, item: { name: 'Kazeem\'s Hustler Lucky Charm', icon: '🧿', category: 'luxury' } },
                });
              } else {
                this.showDialogueModal({
                  speakerName: 'Holding Cell Sergeant',
                  speakerRole: 'Detention Block',
                  speakerAvatar: '⚠️',
                  dialogueText: 'Need ₦5,000 cash to satisfy official bail bond recognizance!',
                });
              }
            },
          },
          {
            id: 'kazeem_comfort',
            label: 'Console Kazeem and promise to return soon',
            badge: 'Console',
            onSelect: () => {
              this.backend.addStreetCred(5);
              this.showDialogueModal({
                speakerName: 'Kazeem',
                speakerRole: 'Holding Cell',
                speakerAvatar: '🙏',
                soundType: 'general',
                dialogueText: '"Thank you boss! Please don\'t forget me here! May God bless you!"',
                rewards: { streetCred: 5 },
              });
            },
          },
        ],
      });
      return;
    } else if (id === 'flat-workstation') {
      void this.paidGig('hud:remote', 25, 20, 12000, 'Remote Tech Sprint', 'Senior Engineering Manager', '💻', 'Pull request approved and merged!');
      return;
    } else if (id.startsWith('interior_npc_')) {
      this.showDialogueModal({
        speakerName: this.currentActiveObject.name,
        speakerRole: this.currentActiveObject.category || 'Resident / Staff',
        speakerAvatar: '💬',
        soundType: 'general',
        dialogueText: this.currentActiveObject.description,
      });
      return;
    } else if (id === 'bet-shop') {
      const online = OnlineAccount.get();
      if (online) {
        void (async () => {
          const idem = `nb:${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
          const result = await online.request('/money/naibet', { idem });
          if (!result.ok) {
            this.showDialogueModal({ speakerName: 'NaijaBet Cashier', speakerRole: 'Ticket Payout Terminal', speakerAvatar: '⚠️', dialogueText: result.reason ?? 'The cashier could not take that ticket.' });
            return;
          }
          if (result.won) {
            this.backend.addStreetCred(10);
            this.showDialogueModal({
              speakerName: 'NaijaBet Cashier',
              speakerRole: 'Ticket Payout Terminal',
              speakerAvatar: '🎉',
              soundType: 'win',
              dialogueText: `BOOM! Your 5-game accumulator came through! Won ₦${(result.pay ?? 0).toLocaleString()} cash! Oya celebration!`,
              rewards: { cash: result.pay ?? 0, streetCred: 10 },
            });
          } else {
            this.backend.addItem({
              id: `ticket_${Date.now()}`,
              name: 'Weekend Match Slip',
              category: 'document',
              icon: '🎫',
              description: 'Arsenal vs Chelsea accumulator ticket. Fingers crossed!',
              price: 1000,
              usable: false,
            });
            this.showDialogueModal({
              speakerName: 'Segun (Odds Guru)',
              speakerRole: 'NaijaBet Regular',
              speakerAvatar: '⚽',
              soundType: 'general',
              dialogueText: 'Ticket placed! Added to your bag. May your odds favor you this weekend!',
            });
          }
        })();
        return;
      }
      const success = this.backend.spendCash(1000, 'NaijaBet 5-Game Ticket');
      if (success) {
        // 6% of ₦15,000 on a ₦1,000 ticket: the house keeps an edge, so betting is not an income
        const won = Math.random() < 0.06;
        if (won) {
          const winAmount = 15000;
          this.backend.addCash(winAmount, 'NaijaBet Accumulator Win', 'WINNINGS');
          this.backend.addStreetCred(10);
          this.showDialogueModal({
            speakerName: 'NaijaBet Cashier',
            speakerRole: 'Ticket Payout Terminal',
            speakerAvatar: '🎉',
            soundType: 'win',
            dialogueText: `BOOM! Your 5-game accumulator came through! Won ₦${winAmount.toLocaleString()} cash! Oya celebration!`,
            rewards: { cash: winAmount, streetCred: 10 },
          });
        } else {
          this.backend.addItem({
            id: `ticket_${Date.now()}`,
            name: 'Weekend Match Slip',
            category: 'document',
            icon: '🎫',
            description: 'Arsenal vs Chelsea accumulator ticket. Fingers crossed!',
            price: 1000,
            usable: false,
          });
          this.showDialogueModal({
            speakerName: 'Segun (Odds Guru)',
            speakerRole: 'NaijaBet Regular',
            speakerAvatar: '⚽',
            soundType: 'general',
            dialogueText: 'Ticket placed! Added to your bag. May your odds favor you this weekend!',
            rewards: { item: { name: 'Weekend Match Slip', icon: '🎫' } },
          });
        }
      } else {
        this.showDialogueModal({
          speakerName: 'NaijaBet Counter',
          speakerRole: 'Booking Cashier',
          speakerAvatar: '⚠️',
          dialogueText: 'Not enough cash! ₦1,000 needed to book your accumulator slip.',
        });
      }
    } else if (id.startsWith('veh-')) {
      this.hideInteractionCard();
      this.onEnterVehicle?.(id);
      return;
    } else if (id === 'danfo-stop') {
      this.hideInteractionCard();
      this.travelModal.open();
      return;
    } else if (id === 'npc-conductor') {
      const fare = 300;
      const success = this.backend.spendCash(fare, 'Danfo Bus Fare', 'TRAVEL_COST');
      if (success) {
        emitGameEvent('drive');
        this.backend.addStreetCred(5);
        if (this.player) {
          this.player.mesh.position.set(-8.5, 0, -55);
        }
        this.showDialogueModal({
          speakerName: 'Danfo Conductor',
          speakerRole: 'CMS / Obalende Route',
          speakerAvatar: '🚌',
          soundType: 'cheer',
          dialogueText: `Paid ₦${fare} fare! Conductor shouts: "Tejuosho Junction drop off! Oya alight, next passenger enter!" You commuted swiftly across Broad Street.`,
          rewards: { streetCred: 5 },
        });
      } else {
        this.showDialogueModal({
          speakerName: 'Danfo Conductor',
          speakerRole: 'Transit Conductor',
          speakerAvatar: '⚠️',
          dialogueText: '"Hold your ₦300 exact change first before entering my motor!"',
        });
      }
    } else if (id === 'villa-compound') {
      const villa = this.backend.getData().properties.find((p) => p.buildingId === 'villa-compound' || p.id === 'prop_villa_estate');
      const isTenant = villa ? (villa.status === 'owned' || villa.status === 'rented' || villa.status === 'purchased') : false;
      if (isTenant && this.world) {
        const isOpen = this.world.buildings.toggleCompoundGate();
        this.showDialogueModal({
          speakerName: 'Estate Security Gate',
          speakerRole: 'Compound Access',
          speakerAvatar: '🚪',
          soundType: 'general',
          dialogueText: isOpen ? 'Compound gate opened! You can walk into the estate courtyard.' : 'Compound gate closed and secured.',
        });
      } else {
        this.showDialogueModal({
          speakerName: 'Estate Gateman',
          speakerRole: 'Palm View Compound Security',
          speakerAvatar: '🔔',
          soundType: 'general',
          dialogueText: 'Good day Sah! If you want to lease or buy this duplex, check the Estate Office [E]!',
        });
      }
    } else if (id === 'vi-tower') {
      this.showDialogueModal({
        speakerName: 'Corporate Concierge',
        speakerRole: 'Eko Atlantic Financial Tower',
        speakerAvatar: '🏢',
        soundType: 'general',
        dialogueText: 'Welcome to the Financial District! Top-tier investments, private equity desks, and crypto fintechs are based here.',
      });
    } else if (id === 'vi-lounge' || id === 'quilox-club') {
      const success = this.backend.spendCash(25000, 'Quilox Dom Pérignon & VIP Sparklers Table');
      if (success) {
        this.backend.restoreEnergy(100);
        this.backend.addStreetCred(35);
        this.backend.addItem({
          id: `dom_perignon_${Date.now()}`,
          name: 'Dom Pérignon Vintage Champagne',
          category: 'food',
          icon: '🍾',
          description: 'Vintage French champagne served with blazing sparklers on Victoria Island.',
          price: 65000,
          usable: true,
          energyRestore: 50,
        });
        this.player?.playEmote('groove', 5.0);
        this.showDialogueModal({
          speakerName: 'Quilox VIP Host',
          speakerRole: 'Victoria Island Nightclub',
          speakerAvatar: '🍾',
          soundType: 'win',
          dialogueText: 'QUILOX VIP TABLE IS LIT! Bottle sparklers flaming, DJ spinning Wizkid & Burna Boy, Dom Pérignon poured! You are officially balling!',
          rewards: { energy: 100, streetCred: 35, item: { name: 'Dom Pérignon Vintage Champagne', icon: '🍾' } },
        });
      } else {
        this.showDialogueModal({
          speakerName: 'Quilox VIP Bouncer',
          speakerRole: 'VIP Table Reservations',
          speakerAvatar: '⚠️',
          dialogueText: 'Need ₦25,000 cash for Quilox VIP Table & champagne! Go to the ATM to withdraw funds.',
        });
      }
    } else if (id === 'iya-moria-buka') {
      const success = this.backend.spendCash(2000, 'Hot Amala Dudu + Abula & Goat Meat', 'FOOD_PURCHASE');
      if (success) {
        this.backend.consumeFood('Hot Amala Dudu & Goat Meat', 85, 60, 30);
        this.backend.addStreetCred(15);
        this.backend.addItem({
          id: `amala_takeaway_${Date.now()}`,
          name: 'Amala Takeaway Wrap',
          category: 'food',
          icon: '🍲',
          description: 'Steaming hot yam flour amala with ewedu, gbegiri, and spicy goat meat.',
          price: 2000,
          usable: true,
          energyRestore: 60,
        });
        this.showDialogueModal({
          speakerName: 'Iya Moria',
          speakerRole: 'Traditional Buka Matron',
          speakerAvatar: '🍲',
          soundType: 'cheer',
          dialogueText: 'OYA CHOP AMALA! Steaming hot Amala Dudu served with yellow Gbegiri, green Ewedu & tender Goat Meat! 100% Energy restored!',
          rewards: { energy: 100, streetCred: 15, item: { name: 'Amala Takeaway Wrap', icon: '🍲' } },
        });
      } else {
        this.showDialogueModal({
          speakerName: 'Buka Cashier',
          speakerRole: 'Buka Counter',
          speakerAvatar: '⚠️',
          dialogueText: 'Need ₦2,000 cash for hot Amala & Goat Meat platter!',
        });
      }
    } else if (id === 'nepa-generator') {
      const success = this.backend.spendCash(1200, '5L Mobil Petrol for Tiger Generator');
      if (success) {
        this.backend.restoreEnergy(20);
        this.backend.addStreetCred(20);
        this.showDialogueModal({
          speakerName: 'Tiger Gen Station',
          speakerRole: 'Market Power Hub',
          speakerAvatar: '⚡',
          soundType: 'win',
          dialogueText: '*KPA-KPA-KPA-VROOOOM!* Tiger generator cranked up! Blue smoke puffs and the entire market roars: "UP NEPA! OYA LIGHT DON ENTER!"',
          rewards: { energy: 20, streetCred: 20 },
        });
      } else {
        this.showDialogueModal({
          speakerName: 'Fuel Point Attendant',
          speakerRole: 'Generator Fuel Hub',
          speakerAvatar: '⚠️',
          dialogueText: 'Need ₦1,200 cash for 5 litres of generator petrol!',
        });
      }
    } else if (id === 'phone-plaza') {
      const success = this.backend.spendCash(5000, '20,000mAh Power Bank');
      if (success) {
        this.backend.addStreetCred(10);
        this.backend.addItem({
          id: `powerbank_${Date.now()}`,
          name: '20,000mAh Fast Power Bank',
          category: 'tool',
          icon: '🔋',
          description: 'Heavy-duty power bank with fast-charging cables for uninterrupted Lagos hustle.',
          price: 5000,
          usable: false,
        });
        this.showDialogueModal({
          speakerName: 'Phone Plaza Vendor',
          speakerRole: 'Azikiwe Phone Plaza',
          speakerAvatar: '🔋',
          soundType: 'tech',
          dialogueText: '20,000mAh Power Bank tested and packed! Added to your bag. Never get stranded on 1% battery again!',
          rewards: { streetCred: 10, item: { name: '20,000mAh Fast Power Bank', icon: '🔋', category: 'tool' } },
        });
      } else {
        this.showDialogueModal({
          speakerName: 'Phone Plaza Vendor',
          speakerRole: 'Azikiwe Phone Plaza',
          speakerAvatar: '⚠️',
          dialogueText: 'Need ₦5,000 cash for the 20,000mAh fast-charge power bank!',
        });
      }
    } else if (id === 'lekki-bridge') {
      const success = this.backend.spendCash(500, 'Lekki Toll Transit');
      if (success) {
        this.backend.addStreetCred(5);
        this.showDialogueModal({
          speakerName: 'LCC Toll Attendant',
          speakerRole: 'Lekki-Ikoyi Link Bridge',
          speakerAvatar: '🌉',
          soundType: 'cash',
          dialogueText: 'Toll barrier lifted! Green light: "Welcome to Lekki Phase 1 & Admiralty Way!" Smooth cruising!',
          rewards: { streetCred: 5 },
        });
      } else {
        this.showDialogueModal({
          speakerName: 'LCC Toll Booth',
          speakerRole: 'Toll Gate',
          speakerAvatar: '⚠️',
          dialogueText: 'Need ₦500 cash for bridge toll fee!',
        });
      }
    } else if (id === 'nike-art-gallery') {
      const success = this.backend.spendCash(12000, 'Handmade Nike Art Adire Batik');
      if (success) {
        this.backend.addStreetCred(35);
        this.backend.addItem({
          id: `adire_art_${Date.now()}`,
          name: 'Nike Art Adire Batik Masterpiece',
          category: 'document',
          icon: '🎨',
          description: 'Indigo-dyed handcrafted textile artwork from Nike Art Gallery.',
          price: 25000,
          usable: false,
        });
        this.showDialogueModal({
          speakerName: 'Chief Nike Okundaye',
          speakerRole: 'Founder • Nike Art Gallery',
          speakerAvatar: '🎨',
          soundType: 'win',
          dialogueText: 'Exquisite masterpiece! Authentic handcrafted Osogbo indigo Adire Batik textile artwork added to your bag! Street Cred +35!',
          rewards: { streetCred: 35, item: { name: 'Nike Art Adire Batik Masterpiece', icon: '🎨', category: 'document' } },
        });
      } else {
        this.showDialogueModal({
          speakerName: 'Gallery Curator',
          speakerRole: 'Art Sales Desk',
          speakerAvatar: '⚠️',
          dialogueText: 'Need ₦12,000 cash for the master handcrafted batik artwork!',
        });
      }
    } else if (id === 'yaba-cchub') {
      this.showDialogueModal({
        speakerName: 'CcHub Incubator Lead',
        speakerRole: '6th Floor Innovation Hub • Yaba',
        speakerAvatar: '💻',
        soundType: 'tech',
        dialogueText: 'Welcome to CcHub Yaba! Ready to build high-throughput fintech APIs or ship a production sprint?',
        choices: [
          {
            id: 'cchub-sprint-minigame',
            label: '💻 Launch FinTech Code Sprint Minigame (+₦26,000)',
            onSelect: () => {
              const ov = document.getElementById('game-dialogue-overlay');
              if (ov) ov.remove();
              CareerMinigames.get().openTechHubMinigame();
            },
          },
          {
            id: 'cchub-instant-hackathon',
            label: '⚡ Fast Hackathon Shift (₦15,000)',
            onSelect: () => {
              const ov = document.getElementById('game-dialogue-overlay');
              if (ov) ov.remove();
              void this.paidGig('hud:hackathon', 30, 25, 15000, 'CcHub Hackathon Sprint', 'CcHub Incubator Lead', '💻', 'CCHUB HACKATHON DELIVERED! You pulled an all-night code sprint at Herbert Macaulay Way.');
            },
          },
        ],
      });
    } else if (id === 'mma-airport') {
      this.hideInteractionCard();
      this.interstateModal.toggle(this.world?.cityManager.currentCityId);
      return;
    } else if (id === 'ajah-estate') {
      void this.paidGig('hud:ajah', 25, 10, 8500, 'Ajah Site Labour', 'Site Foreman Sunday', '👷', 'AJAH SITE LABOUR COMPLETED! Mixed mortar, hoisted hollow blocks, and finished framing.');
    } else if (id === 'balogun-market') {
      const success = this.backend.spendCash(6000, 'Wholesale Ankara Bundle');
      if (success) {
        this.backend.addStreetCred(20);
        this.backend.addItem({
          id: `ankara_bundle_${Date.now()}`,
          name: 'Balogun Luxury Ankara Fabric Bale',
          category: 'document',
          icon: '👗',
          description: 'High-grade 6-yard Dutch Wax print direct from Balogun wholesale merchants.',
          price: 14000,
          usable: false,
        });
        this.showDialogueModal({
          speakerName: 'Alhaja Kudirat',
          speakerRole: 'Balogun Wholesale Merchant',
          speakerAvatar: '👗',
          soundType: 'win',
          dialogueText: 'BALOGUN MARKET WHOLESALE! Bought 6 yards of vibrant premium Ankara wax fabric for ₦6,000! Added to your inventory!',
          rewards: { streetCred: 20, item: { name: 'Balogun Luxury Ankara Fabric Bale', icon: '👗', category: 'document' } },
        });
      } else {
        this.showDialogueModal({
          speakerName: 'Balogun Market Stall',
          speakerRole: 'Wholesale Fabric Merchant',
          speakerAvatar: '⚠️',
          dialogueText: 'Need ₦6,000 cash for wholesale fabric bundle!',
        });
      }
    } else if (id === 'npc-punter') {
      this.showDialogueModal({
        speakerName: 'Segun (Odds Guru)',
        speakerRole: 'NaijaBet Regular',
        speakerAvatar: '🗣️',
        soundType: 'general',
        dialogueText: 'Guy, always play over 1.5 goals o! Don\'t play straight win, this league is crazy!',
      });
    } else if (id === 'aso-rock-lookout') {
      const success = this.backend.spendCash(1500, 'Aso Rock Souvenir Plaque');
      if (success) {
        this.backend.restoreEnergy(30);
        this.backend.addStreetCred(20);
        this.backend.addItem({
          id: `aso_rock_plaque_${Date.now()}`,
          name: 'Aso Rock Presidential Plaque',
          category: 'document',
          icon: '⛰️',
          description: 'Official commemorative stone souvenir plaque of the Aso Rock Monolith & Three Arms Zone.',
          price: 3500,
          usable: false,
        });
        this.showDialogueModal({
          speakerName: 'Protocol Officer',
          speakerRole: 'Three Arms Zone Lookout',
          speakerAvatar: '⛰️',
          soundType: 'win',
          dialogueText: 'Stood at the pinnacle of power! Aso Rock Presidential Plaque purchased and added to bag. Capital Street Cred +20!',
          rewards: { energy: 30, streetCred: 20, item: { name: 'Aso Rock Presidential Plaque', icon: '⛰️', category: 'document' } },
        });
      } else {
        this.showDialogueModal({
          speakerName: 'Souvenir Stand',
          speakerRole: 'Aso Rock Lookout',
          speakerAvatar: '⚠️',
          dialogueText: 'Need ₦1,500 cash for the commemorative souvenir plaque!',
        });
      }
    } else if (id === 'abuja-mosque') {
      const success = this.backend.spendCash(500, 'Mosque Visit & Chilled Zobo');
      if (success) {
        this.backend.restoreEnergy(60);
        this.backend.addStreetCred(15);
        this.backend.addItem({
          id: `abuja_zobo_${Date.now()}`,
          name: 'Abuja Spiced Zobo Drink',
          category: 'food',
          icon: '🧃',
          description: 'Chilled hibiscus tea with ginger, clove, and pineapple.',
          price: 500,
          usable: true,
          energyRestore: 35,
        });
        this.showDialogueModal({
          speakerName: 'Ustaz Ahmed',
          speakerRole: 'National Mosque Hospitality',
          speakerAvatar: '🕌',
          soundType: 'general',
          dialogueText: 'Visited the magnificent National Mosque! Chilled spiced Zobo drink acquired, energy refreshed, Street Cred +15!',
          rewards: { energy: 60, streetCred: 15, item: { name: 'Abuja Spiced Zobo Drink', icon: '🧃', category: 'food' } },
        });
      } else {
        this.showDialogueModal({
          speakerName: 'Visitor Welcome Stall',
          speakerRole: 'National Mosque',
          speakerAvatar: '⚠️',
          dialogueText: 'Need ₦500 for the visitor pack & zobo!',
        });
      }
    } else if (id === 'abuja-christian-centre') {
      const success = this.backend.spendCash(500, 'Ecumenical Fellowship Offering');
      if (success) {
        this.backend.restoreEnergy(60);
        this.backend.addStreetCred(15);
        this.backend.addItem({
          id: `unity_hymnal_${Date.now()}`,
          name: 'National Unity Hymnal & Medallion',
          category: 'document',
          icon: '📖',
          description: 'Commemorative unity hymnal from the National Christian Centre.',
          price: 1000,
          usable: false,
        });
        this.showDialogueModal({
          speakerName: 'Sanctuary Host',
          speakerRole: 'National Christian Centre',
          speakerAvatar: '⛪',
          soundType: 'general',
          dialogueText: 'Admired the neo-gothic spire and pipe organ at National Christian Centre! Blessed with peaceful spirit and Street Cred +15!',
          rewards: { energy: 60, streetCred: 15, item: { name: 'National Unity Hymnal & Medallion', icon: '📖', category: 'document' } },
        });
      } else {
        this.showDialogueModal({
          speakerName: 'Sanctuary Desk',
          speakerRole: 'National Christian Centre',
          speakerAvatar: '⚠️',
          dialogueText: 'Need ₦500 cash offering!',
        });
      }
    } else if (id === 'abuja-secretariat') {
      const success = this.backend.spendCash(5000, 'Federal Government Tender Form');
      if (success) {
        this.backend.addStreetCred(50);
        this.backend.addItem({
          id: `fgn_cert_${Date.now()}`,
          name: 'Official Federal Contractor Certificate',
          category: 'document',
          icon: '📜',
          description: 'Registered Bureau of Public Procurement (BPP) Federal Contractor Certificate #FGN-2026.',
          price: 15000,
          usable: false,
        });
        this.showDialogueModal({
          speakerName: 'Federal Tender Director',
          speakerRole: 'Bureau of Public Procurement (BPP)',
          speakerAvatar: '📜',
          soundType: 'win',
          dialogueText: 'Official Federal Contractor registration submitted! Verified BPP Certificate issued to bag. Capital Street Cred +50!',
          rewards: { streetCred: 50, item: { name: 'Official Federal Contractor Certificate', icon: '📜', category: 'document' } },
        });
      } else {
        this.showDialogueModal({
          speakerName: 'Procurement Registry',
          speakerRole: 'Federal Secretariat',
          speakerAvatar: '⚠️',
          dialogueText: 'Need ₦5,000 cash for the federal procurement registration documentation!',
        });
      }
    } else if (id === 'abuja-cab') {
      const success = this.backend.spendCash(800, 'Federal Green Cab Fare', 'TRAVEL_COST');
      if (success) {
        emitGameEvent('drive', { city: 'abuja' });
        this.backend.addStreetCred(5);
        if (this.player) {
          this.player.mesh.position.z -= 30;
        }
        this.showDialogueModal({
          speakerName: 'Malam Garba',
          speakerRole: 'Federal Green Cab Driver',
          speakerAvatar: '🚕',
          soundType: 'cash',
          dialogueText: 'Green Cab dropped you off smoothly by Shehu Shagari Way & Maitama Junction! "Oga drop here! Well done sir!"',
          rewards: { streetCred: 5 },
        });
      } else {
        this.showDialogueModal({
          speakerName: 'Green Cab Driver',
          speakerRole: 'Abuja Taxi Rank',
          speakerAvatar: '⚠️',
          dialogueText: 'Need ₦800 cash for green cab fare!',
        });
      }
    } else if (id === 'abuja-interstate-hub') {
      this.hideInteractionCard();
      this.interstateModal.open('abuja');
      return;
    } else if (id === 'mma-airport') {
      this.hideInteractionCard();
      this.interstateModal.open('lagos');
      return;
    } else if (id === 'flat-tv') {
      this.backend.restoreEnergy(25);
      this.backend.addStreetCred(10);
      this.player?.playEmote('groove', 4.0);
      this.showDialogueModal({
        speakerName: 'SuperSport Naija',
        speakerRole: 'Living Room TV',
        speakerAvatar: '📺',
        soundType: 'cheer',
        dialogueText: 'GOOOOAL! Osimhen scores for Super Eagles! 🦅 The whole flat erupts in wild celebration! Energy +25, Mood: Electric!',
        rewards: { energy: 25, streetCred: 10 },
      });
    } else if (id === 'flat-bed') {
      this.backend.restAtHome();
      this.showDialogueModal({
        speakerName: 'Bedroom Sanctuary',
        speakerRole: 'Rest & Recovery',
        speakerAvatar: '🛏️',
        soundType: 'win',
        dialogueText: 'Sweet dreams! You slept peacefully under the ceiling fan. Energy & Health fully restored to 100%!',
        rewards: { energy: 100 },
      });
    } else if (id === 'flat-drum') {
      this.backend.restoreEnergy(40);
      this.showDialogueModal({
        speakerName: 'Lagos Bathroom Ritual',
        speakerRole: 'Blue Drum & Red Bowl',
        speakerAvatar: '🪣',
        soundType: 'cheer',
        dialogueText: 'SPLASH! Cold water bath from the iconic blue drum with red bowl! You feel super clean, fresh and sharp! Energy +40%!',
        rewards: { energy: 40 },
      });
    } else if (id === 'flat-sofa') {
      this.backend.restoreEnergy(30);
      this.showDialogueModal({
        speakerName: 'Living Room Lounge',
        speakerRole: 'Couch Relaxation',
        speakerAvatar: '🛋️',
        soundType: 'general',
        dialogueText: 'Chilled out on the living room sofa enjoying cold malt drink. Energy +30%!',
        rewards: { energy: 30 },
      });
    } else if (id === 'pharmacy') {
      const success = this.backend.spendCash(1500, 'Yaba Pharmacy First Aid & Coartem');
      if (success) {
        this.backend.restoreEnergy(50);
        this.backend.addItem({
          id: `first_aid_${Date.now()}`,
          name: 'First Aid Kit & Coartem',
          category: 'tool',
          icon: '💊',
          description: 'Emergency medical health kit with anti-malaria tablets and vitamins.',
          price: 2500,
          usable: true,
          energyRestore: 50,
        });
        this.showDialogueModal({
          speakerName: 'Pharm. Toyin',
          speakerRole: 'Yaba Central Pharmacy',
          speakerAvatar: '💊',
          soundType: 'medical',
          dialogueText: 'Yaba Central Pharmacy: Quality medications dispensed! Energy boosted +50% and First Aid Kit added to your bag!',
          rewards: { energy: 50, item: { name: 'First Aid Kit & Coartem', icon: '💊', category: 'tool' } },
        });
      } else {
        this.showDialogueModal({
          speakerName: 'Pharmacy Counter',
          speakerRole: 'Medicine Dispensary',
          speakerAvatar: '⚠️',
          dialogueText: 'Need ₦1,500 cash for pharmacy medications!',
        });
      }
    } else if (id === 'slot-gadgets') {
      const success = this.backend.spendCash(8500, 'Slot 20,000mAh Power Bank & Charger');
      if (success) {
        this.backend.addStreetCred(15);
        this.backend.addItem({
          id: `powerbank_slot_${Date.now()}`,
          name: 'Slot 20,000mAh Dual-Port Power Bank',
          category: 'gadget',
          icon: '🔋',
          description: 'High-capacity fast-charging power bank with braided nylon cables.',
          price: 12000,
          usable: false,
        });
        this.showDialogueModal({
          speakerName: 'Slot Sales Team',
          speakerRole: 'Slot Systems Ikeja',
          speakerAvatar: '📱',
          soundType: 'tech',
          dialogueText: 'Slot Gadgets: High-capacity power bank & fast charger purchased! Added to bag. Street Cred +15!',
          rewards: { streetCred: 15, item: { name: 'Slot 20,000mAh Dual-Port Power Bank', icon: '🔋', category: 'gadget' } },
        });
      } else {
        this.showDialogueModal({
          speakerName: 'Slot Sales Desk',
          speakerRole: 'Slot Systems',
          speakerAvatar: '⚠️',
          dialogueText: 'Need ₦8,500 cash for the power bank & charger!',
        });
      }
    } else if (id === 'barber-shop') {
      this.hideInteractionCard();
      this.onEnterInterior?.('barber-shop');
    } else if (id === 'fuel-station') {
      this.onOpenPump?.('fuel-station');
    } else if (id === 'mechanic' && this.carRepair?.()) {
      // A car that has been in a crash: panel beating, a bonnet, lamps, priced by how bad it is
      const job = this.carRepair()!;
      if (this.backend.spendCash(job.cost, `Panel beating & repairs: ${job.car}`)) {
        job.fix();
        this.showDialogueModal({
          speakerName: 'Master Tayo',
          speakerRole: "God's Grace Auto Works",
          speakerAvatar: '🔧',
          soundType: 'win',
          dialogueText: `Your ${job.car} don come back like new: ${job.work}. ₦${job.cost.toLocaleString()} paid.`,
        });
      } else {
        this.showDialogueModal({
          speakerName: 'Master Tayo',
          speakerRole: "God's Grace Auto Works",
          speakerAvatar: '🔧',
          dialogueText: `That ${job.car} needs ${job.work}. It is ₦${job.cost.toLocaleString()}; come back when you have it.`,
        });
      }
    } else if (id === 'mechanic') {
      const success = this.backend.spendCash(6000, 'Vehicle Tune Up & Oil Change');
      if (success) {
        this.backend.addStreetCred(20);
        this.backend.addItem({
          id: `engine_oil_${Date.now()}`,
          name: 'Castrol High-Grade Engine Oil',
          category: 'tool',
          icon: '🛢️',
          description: 'High-viscosity synthetic lubricant for vehicle engine overhaul.',
          price: 6000,
          usable: true,
        });
        this.showDialogueModal({
          speakerName: 'Master Tayo',
          speakerRole: "God's Grace Auto Works",
          speakerAvatar: '🔧',
          soundType: 'win',
          dialogueText: "God's Grace Auto Works: Engine serviced, spark plugs cleaned, and fresh engine oil poured! Vehicle running at peak performance!",
          rewards: { streetCred: 20, item: { name: 'Castrol High-Grade Engine Oil', icon: '🛢️', category: 'tool' } },
        });
      } else {
        this.showDialogueModal({
          speakerName: 'Workshop Office',
          speakerRole: "God's Grace Auto Works",
          speakerAvatar: '⚠️',
          dialogueText: 'Need ₦6,000 cash for vehicle service!',
        });
      }
    } else if (id === 'construction-site') {
      void this.paidGig('hud:construction', 25, 10, 6500, 'Construction Site Day Shift', 'Site Supervisor Sunday', '👷', 'Tough day shift completed! Carried sandcrete blocks and mixed concrete.');
    } else if (id === 'palm-view-flats') {
      this.hideInteractionCard();
      this.economyModal.open('palm-view-flats');
      return;
    } else if (id === 'npc-suya') {
      const success = this.backend.spendCash(1500, 'Hot Spicy Beef Suya', 'FOOD_PURCHASE');
      if (success) {
        emitGameEvent('eat');
        this.backend.restoreEnergy(60);
        this.backend.addItem({
          id: `suya_wrap_${Date.now()}`,
          name: 'Spicy Beef Suya Wrap',
          category: 'food',
          icon: '🥩',
          description: 'Charcoal-grilled Nigerian beef suya coated in fragrant yaji spice and sliced onions.',
          price: 1500,
          usable: true,
          energyRestore: 60,
        });
        this.showDialogueModal({
          speakerName: 'Mallam Bisi',
          speakerRole: 'Suya Grill Master',
          speakerAvatar: '🥩',
          soundType: 'cheer',
          dialogueText: 'Gaskiya! Fresh hot suya wrapped with extra yaji pepper and sliced onions! Oya enjoy!',
          rewards: { energy: 60, item: { name: 'Spicy Beef Suya Wrap', icon: '🥩', category: 'food' } },
        });
      } else {
        this.showDialogueModal({
          speakerName: 'Mallam Bisi',
          speakerRole: 'Suya Spot',
          speakerAvatar: '⚠️',
          dialogueText: 'Need ₦1,500 cash for hot suya!',
        });
      }
    } else if (id === 'npc-emeka') {
      const success = this.backend.spendCash(3000, 'Phone Calibration & 5G SIM');
      if (success) {
        this.backend.addStreetCred(10);
        this.backend.addItem({
          id: `naijacom_sim_${Date.now()}`,
          name: '5G NaijaCom High-Speed Data SIM',
          category: 'gadget',
          icon: '📶',
          description: 'High-speed broadband SIM card with 10GB pre-loaded data bundle.',
          price: 3000,
          usable: false,
        });
        this.showDialogueModal({
          speakerName: 'Emeka Phone Tech',
          speakerRole: 'Broad Street Electronics',
          speakerAvatar: '📱',
          soundType: 'tech',
          dialogueText: 'Phone charging port cleaned, firmware flashed, and 5G NaijaCom data SIM activated!',
          rewards: { streetCred: 10, item: { name: '5G NaijaCom High-Speed Data SIM', icon: '📶', category: 'gadget' } },
        });
      } else {
        this.showDialogueModal({
          speakerName: 'Emeka Phone Tech',
          speakerRole: 'Electronics Booth',
          speakerAvatar: '⚠️',
          dialogueText: 'Need ₦3,000 cash for phone service & 5G SIM!',
        });
      }
    } else if (id === 'npc-mechanic') {
      void this.paidGig('hud:workshop', 15, 10, 4000, 'Auto Workshop Gig', 'Master Tayo', '🛠️', 'Good job boy! You helped align the alternator belt and brake pads.');
    } else if (id === 'npc-warden') {
      this.backend.addStreetCred(10);
      this.player?.playEmote('salute', 3.0);
      this.showDialogueModal({
        speakerName: 'Sgt. Bello',
        speakerRole: 'LASTMA Traffic Commander',
        speakerAvatar: '👮',
        soundType: 'general',
        dialogueText: 'Always obey traffic signals and cross at zebra lines! Broad Street traffic flows smoothly when citizens stay sharp! Street Cred +10!',
        rewards: { streetCred: 10 },
        choices: [
          {
            id: 'lastma-minigame-opt',
            label: '🚦 Take Traffic Control Shift (LASTMA Minigame)',
            onSelect: () => {
              const ov = document.getElementById('game-dialogue-overlay');
              if (ov) ov.remove();
              CareerMinigames.get().openLastmaMinigame();
            },
          },
          {
            id: 'lastma-salute-opt',
            label: '🎖️ Understood, Commander!',
            onSelect: () => {
              const ov = document.getElementById('game-dialogue-overlay');
              if (ov) ov.remove();
            },
          },
        ],
      });
    } else if (id === 'npc-chief') {
      this.backend.addStreetCred(25);
      this.player?.playEmote('salute', 3.0);
      this.showDialogueModal({
        speakerName: 'Chief Alabi',
        speakerRole: 'Elders Council • Island Dignitary',
        speakerAvatar: '👑',
        soundType: 'win',
        dialogueText: 'God bless you my child! In Lagos, integrity, perseverance and courage will open doors that ordinary money cannot open. Respect +25!',
        rewards: { streetCred: 25 },
      });
    } else if (id === 'npc-aunty') {
      const success = this.backend.spendCash(18000, 'Original Hollandais Wax Fabric');
      if (success) {
        this.backend.addStreetCred(30);
        this.backend.addItem({
          id: `ankara_hollandais_${Date.now()}`,
          name: 'Original Hollandais Wax Fabric (6 Yards)',
          category: 'document',
          icon: '👗',
          description: 'Prestigious Dutch wax cotton fabric with vibrant gold and indigo peacock motifs.',
          price: 25000,
          usable: false,
        });
        this.showDialogueModal({
          speakerName: 'Mama Nkechi',
          speakerRole: 'Balogun Luxury Fabrics',
          speakerAvatar: '👗',
          soundType: 'win',
          dialogueText: 'Original Vlisco Hollandais Dutch Wax! You have great taste my customer! Street Cred +30!',
          rewards: { streetCred: 30, item: { name: 'Original Hollandais Wax Fabric (6 Yards)', icon: '👗', category: 'document' } },
        });
      } else {
        this.showDialogueModal({
          speakerName: 'Mama Nkechi',
          speakerRole: 'Fabric Shop',
          speakerAvatar: '⚠️',
          dialogueText: 'Need ₦18,000 cash for authentic Hollandais wax fabric!',
        });
      }
    } else if (id === 'npc-banker') {
      const cost = 50000;
      const paid = this.backend.pay(cost, '90-Day FGN Treasury Bill');
      if (paid) {
        this.backend.addStreetCred(40);
        this.backend.addItem({
          id: `tbill_${Date.now()}`,
          name: '90-Day FGN Treasury Bill Note (18.5% ROI)',
          category: 'document',
          icon: '📈',
          description: 'Official Central Bank sovereign security yielding 18.5% annual risk-free return.',
          price: 59250,
          usable: false,
        });
        this.showDialogueModal({
          speakerName: 'Tunde Bankole',
          speakerRole: 'Investment VP • Eko Commercial Bank',
          speakerAvatar: '📈',
          soundType: 'win',
          dialogueText: 'Treasury bill registered with CSCS clearing depository! You will earn guaranteed 18.5% sovereign yield upon maturity! Street Cred +40!',
          rewards: { streetCred: 40, item: { name: '90-Day FGN Treasury Bill Note (18.5% ROI)', icon: '📈', category: 'document' } },
        });
      } else {
        this.showDialogueModal({
          speakerName: 'Tunde Bankole',
          speakerRole: 'Investment Banking VP',
          speakerAvatar: '⚠️',
          dialogueText: 'Need ₦50,000 in cash or bank balance to purchase Treasury Bills!',
        });
      }
    }

    this.hideInteractionCard();
  }

  public showNotification(msg: string): void {
    let toast = document.getElementById('hud-floating-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'hud-floating-toast';
      toast.style.cssText = `
        position: fixed;
        top: 84px;
        left: 50%;
        transform: translateX(-50%);
        background: rgba(15, 23, 42, 0.92);
        backdrop-filter: blur(12px);
        border: 1px solid rgba(56, 189, 248, 0.5);
        color: #f8fafc;
        padding: 10px 22px;
        border-radius: 999px;
        font-family: inherit;
        font-size: 14px;
        font-weight: 700;
        letter-spacing: 0.3px;
        box-shadow: 0 10px 30px rgba(0, 0, 0, 0.4), 0 0 20px rgba(56, 189, 248, 0.3);
        z-index: 9999;
        pointer-events: none;
        transition: opacity 0.3s ease, transform 0.3s ease;
      `;
      document.body.appendChild(toast);
    }
    toast.textContent = msg;
    toast.style.opacity = '1';
    toast.style.transform = 'translateX(-50%) translateY(0)';

    if ((this as any)._toastTimeout) {
      clearTimeout((this as any)._toastTimeout);
    }
    (this as any)._toastTimeout = setTimeout(() => {
      if (toast) {
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(-50%) translateY(-10px)';
      }
    }, 2800);
  }
}
