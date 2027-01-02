import { BakedPeople } from '../graphics/people/BakedPeople';
import { showWelcomeBanner } from '../ui/WelcomeBanner';
import { Decks } from '../world/plan/Decks';
import { MallPlayer } from '../interiors/mall/IkejaMall';
import { Talk } from '../interactions/Talk';
import { MusicPlayer } from '../audio/MusicPlayer';
import { tickWater } from '../graphics/Water';
import { thisLoad } from '../app/LoadTimes';
import { SignInScreen } from '../ui/SignInScreen';
import * as THREE from 'three';
import { LookPreview } from '../ui/LookPreview';
import { HumanMeshBuilder } from '../graphics/HumanMeshBuilder';
import { Figure } from '../interiors/places/Worship';
import { BUS_STOPS } from '../world/population/CityPopulation';
import { RideHail } from '../jobs/RideHail';
import { RouteGuide } from '../world/RouteGuide';
import { Fridge } from '../housing/Fridge';
import * as LudoRules from '../games/Ludo';
import { Worship } from '../interiors/places/Worship';
import { HotelStay, HotelState, TownStay } from '../interiors/places/Hotel';
import { niconStay, NiconState } from '../interiors/places/NiconRooms';
import { Garden } from '../housing/Garden';
import { Pets } from '../housing/Pets';
import { Cases } from '../life/Cases';
import { Stories } from '../life/Stories';
import { NineKeys } from '../story/NineKeys';
import type { StoryHost } from '../story/Stage';
import { BrassTrail } from '../life/BrassTrail';
import { Sickness } from '../life/Sickness';
import { showStoryCall, showStoryEnd } from '../ui/StoryCall';
import { Nollywood } from '../film/Nollywood';
import { HomeStaff } from '../housing/HomeStaff';
import { HomePower } from '../housing/HomePower';
import { TradeDesk } from '../travel/TradeDesk';
import { motorParkTrade } from '../world/landmarks/MotorPark';
import { stepLaterAirportCars } from '../world/landmarks/Airport';
import { Police } from '../life/Police';
import { BusLine } from '../life/BusLine';
import { showKiosks } from '../life/Kiosks';
import { BRIBE, OFFENCES, type Custody } from '../life/Offences';
import { InteriorManager } from '../interiors/InteriorManager';
import * as Grid from '../life/Grid';
import * as HoursRules from '../destinations/Hours';
import { calendar as hoursCalendar } from '../destinations/Hours';
import { Dues, dayLabel, type DueEvent } from '../life/Dues';
import * as Tax from '../life/Tax';
import { QuitNotice } from '../housing/QuitNotice';
import { Spark } from '../social/Spark';
import { Owambe } from '../social/Owambe';
import { Studio } from '../music/Studio';
import { Marriage } from '../social/Marriage';
import { Chieftaincy } from '../social/Chieftaincy';
import { Motors } from '../vehicles/Motors';
import { CAR_SPECS, buildCarBody } from '../world/vehicles/CarBodyKit';
import { ShiftSkill } from '../jobs/ShiftSkill';
import { GistWorld } from '../phone/apps/gist';
import { GistTimes } from '../life/GistTimes';
import * as AyoRules from '../games/Ayo';
import * as WhotRules from '../games/Whot';
import { gameSession } from '../phone/apps/games';
import { onGameEvent } from './GameEvents';
import { celebrate } from '../interiors/club/Balling';
import { TodayPanel } from '../ui/TodayPanel';
import { Album } from '../life/Album';
import { Hustles } from '../life/Hustles';
import { Ladder, RUNGS } from '../life/Ladder';
import { Activity } from '../life/Activity';
import { World, type InteractiveObject } from '../world/World';
import { Player } from '../player/Player';
import { GameCamera } from './Camera';
import { InputManager } from './Input';
import { PointerScope } from './PointerScope';
import { HUD } from '../ui/HUD';
import { NetworkManager } from '../multiplayer/NetworkManager';
import { ChatBox } from '../ui/ChatBox';
import { FlightExperience } from '../transit/FlightExperience';
import { RoadRideExperience } from '../transit/RoadRideExperience';
import { CityRide } from '../transit/CityRide';
import { AirportInterior } from '../interiors/templates/AirportInterior';
import { RidePickup, PICKUP_LEAST_ROAD, PICKUP_REACH } from '../transit/RidePickup';
import { RideBar } from '../ui/RideBar';
import { createHumanForConfig } from '../player/HumanFromConfig';
import { TransitHUD } from '../transit/TransitHUD';
import type { FlightDetails, RideDetails } from '../transit/TransitTypes';
import { PhotoModeModal } from '../ui/PhotoModeModal';
import { ViewPicker, type ViewId } from '../ui/ViewPicker';
import { BackendService } from '../backend/BackendService';
import { showGameToast } from '../ui/GameToast';
import { UIStateManager } from '../ui/UIStateManager';
import { PlaceCard } from '../ui/PlaceCard';
import { setupCleanView } from '../ui/CleanView';
import { InteractionDirector } from '../interactions/InteractionDirector';
import { BukaOrderUI } from '../ui/BukaOrderUI';
import { ShopUI } from '../ui/ShopUI';
import { VendorUI } from '../ui/VendorUI';
import { SoundEngine } from '../audio/SoundEngine';
import { DestinationRegistry } from '../destinations/DestinationRegistry';
import { DeliveryService } from '../phone/services/DeliveryService';
import { MessageService } from '../phone/services/MessageService';
import { Market } from '../phone/services/Market';
import type { PhoneWorld } from '../phone/PhoneApp';
import { SelfMenu } from '../ui/SelfMenu';
import { Land } from '../realestate/Land';
import { BuildBar } from '../ui/BuildBar';
import { Garage } from '../realestate/Garage';
import { Deeds } from '../realestate/Deeds';
import { carryToServer, type Carried } from '../realestate/Carry';
import { VehicleSync } from '../multiplayer/VehicleSync';
import { ServerLink } from '../realestate/ServerLink';
import { OwnedVehicles } from '../realestate/OwnedVehicles';
import { MY_ID } from '../realestate/Registry';
import { PlotWorld, frontOf, towardStreet } from '../realestate/PlotWorld';
import { briefOf, briefOfBuilding } from '../housing/HomePlan';
import { STATIONS as RED_LINE, fareBetween } from '../world/expressway/RedLine';
import type { DestinationDefinition, TransportOption } from '../destinations/DestinationTypes';
import { AssetMarket } from '../realestate/AssetMarket';
import { Registry } from '../realestate/Registry';
import { zonesFor, grow, intersection, obstructionsUnder, validatePlan, type Rect, type Obstruction, type Violation } from '../world/plan/CityPlan';
import { LAGOS_DISTRICTS } from '../world/data/LagosMapData';
import { ABUJA_DISTRICTS } from '../world/data/AbujaMapData';
import { PH_DISTRICTS } from '../world/data/PortHarcourtMapData';
import { CITY_NAME, type PlotCity } from '../realestate/PlotCatalogue';
import { ActivityStatusUI } from '../ui/ActivityStatusUI';
import { emitGameEvent } from './GameEvents';
import type { CityId } from '../cities/CityTypes';
import { NIGERIA_CITIES_REGISTRY } from '../cities/CityRegistry';
import { abujaIdentity } from '../cities/AbujaDistricts';
import { phIdentity } from '../cities/PortHarcourtDistricts';
import type { SavedCityId } from '../backend/types';
import { WorldDataManager } from '../world/data/WorldDataManager';
import { HouseDecorationSystem, CATALOGUE_ITEMS, type PlacedItem } from '../housing/HouseDecorationSystem';
import { FlightService, AIRLINE, AIRPORTS, landingCity, type Booking, type FlightCity, type FlightStatus } from '../travel/Flights';
import { CoachService, MOTOR_PARKS, OPERATOR, type CoachCity, type CoachTicket } from '../travel/Coaches';
import { openAirportHall } from '../travel/AirportHall';
import { FurnishBar } from '../ui/FurnishBar';
import { StoreyButton } from '../ui/StoreyButton';
import { Racing } from '../racing/Racing';
import { MoneyRun } from '../games/MoneyRun';
import * as RaceRules from '../racing/RaceRules';
import { Bodies, bodyOf, outlineOf, type CarBody } from '../world/Bodies';
import { MusicSheet } from '../ui/MusicSheet';
import { FleetSheet } from '../ui/FleetSheet';
import { PumpSheet } from '../ui/PumpSheet';
import { ProfileSheet } from '../ui/ProfileSheet';
import { StateHouseSheet } from '../ui/StateHouseSheet';
import { PlaceLook, PlaceOpeners } from '../interiors/places/PlaceInterior';
import { Companies } from '../business/Companies';
import { EventClock, startedBetween } from '../interiors/places/LiveEvents';
import { PLACE_SPECS } from '../interiors/places/PlaceSpecs';
import { CompanyStaff } from '../business/CompanyStaff';
import { Convoys, ESCORTS, type EscortLevel } from '../world/convoy/Convoys';
import { RoadAccidents } from '../world/incidents/RoadAccidents';
import { laneWay, type RoadHooks } from '../world/incidents/RescueWay';
import type { PlaceHost } from '../destinations/PlaceActions';
import { EnterHere } from './EnterHere';
import { Supermarket, SUPERMARKET } from '../business/Supermarket';
import { vehicleModel, serviceCost, upgradeCost } from '../realestate/Garage';
import { Politics, Policies } from '../politics/Politics';
import { hawkerPrices } from '../world/StreetVendors';
import { petrolPolicy } from '../world/Fuel';
import { RideService } from '../phone/services/RideService';
import { myProfile } from '../social/Profile';
import { profileKey } from '../backend/Profile';
import { MiniMap } from '../ui/MiniMap';
import { GoToSheet, PlacesBeen, type GoToPlace, type GoToWay } from '../ui/GoToSheet';
import { roadAt, streetName } from '../world/Streets';
import { Shifts } from '../jobs/HandWork';
import { CareerShift } from '../jobs/CareerShift';
import { uniformFor } from '../jobs/Uniforms';
import { WORKPLACE } from '../interiors/places/PlaceJobs';
import { BAE_AT, ROLES, Ties } from '../social/Ties';
import type { RemotePlayer } from '../multiplayer/RemotePlayer';
import { FORECOURT, STATIONS, jerryCanShare, nearestStation, stationNear, type Station } from '../world/Fuel';
import { TopMenu } from '../ui/TopMenu';
import { Fleet, fleetColour, fleetModel } from '../assets/Fleet';
import { InterStateModal } from '../ui/InterStateModal';
import { FirstSteps, GUIDE_TARGETS, guideEnded, guideOver, guideWouldRun, keepGuideOver, type FirstStepsHost } from '../ui/FirstSteps';
import { elderCard, elderHello, elderMemory, talkToElder } from '../world/ChiefAlabi';
import { GuideMarker } from '../world/GuideMarker';
import { buildYacht } from '../world/expressway/FleetModels';
import { buildJet, registration } from '../world/expressway/PrivateJet';
import { MARINA } from '../world/expressway/Roadside';
import { FurnitureThumbs } from '../ui/FurnitureThumbs';
import { DriveControls } from '../ui/DriveControls';
import { StreetAmbience } from '../audio/StreetAmbience';
import { gestureToward } from '../interactions/Social';
import { StreetTalk } from '../social/street/StreetTalk';
import { CROSS_STREET_Z, MAIN_CORRIDOR_HALF, MAIN_ROAD, groundAt, onWater } from '../world/density/StreetLayout';
import { loadPerson, loadSelf } from '../graphics/people/real/RealPerson';
import { applyStreetLook, garmentMaterialsKept, loadSkinnedCharacter, playerGarments } from '../graphics/people/SkinnedCharacter';
import * as NpcWardrobe from '../world/population/NpcWardrobe';
import * as ClothingStyleApi from '../player/ClothingStyle';
import * as FashionDistricts from '../world/population/FashionDistricts';
import { CrowdWardrobe, NpcWardrobeStore } from '../world/population/CrowdWardrobe';
import { fabricUniforms } from '../graphics/people/GarmentFabrics';
import { printsHeld } from '../graphics/people/GarmentPrints';
import { Billboards } from '../world/expressway/Billboards';
import type { Zone } from '../world/plan/CityPlan';
import { EXPRESS, ROADSIDE, SIDE_ROADS } from '../world/expressway/layout';
import { carryLagosSpot } from '../backend/LagosMoves';
import { parseSavedAccount } from '../backend/SaveSchema';
import { placeMouth } from '../world/expressway/PlaceFrame';
import { kerbsFrom, RectIndex, wayIn, type KerbSet } from '../world/plan/Kerbs';
import { IKOYI_ROADS, estateRoads } from '../world/ikoyi/IkoyiLayout';
import { SOUTH_ROADS } from '../world/south/SouthLayout';
import { ABUJA_ROADS, mediansOf } from '../world/plan/GridRoads';
import { LEKKI, LEKKI_ROADS, TOLL_X } from '../world/lekki/LekkiLayout';
import { APAPA_GATE, WEST_ROADS } from '../world/west/WestLayout';
import { isRushHour } from '../world/StreetLife';
import { ResidentialInterior } from '../interiors/templates/ResidentialInterior';
import { standardOf } from '../housing/HomeStandard';
import { Television } from '../housing/Television';
import { Bets } from '../sport/Bets';
import { Adverts } from '../business/Adverts';
import { RichList } from '../life/RichList';
import * as LeagueRules from '../sport/League';
const leagueFixture = LeagueRules.fixture;
import { Employment } from '../jobs/Employment';
import { Solids } from '../world/plan/Solids';
import { LagosStreetLifeSystem } from '../world/LagosStreetLifeSystem';
import { GraphicsQuality, initialShadowFlag } from '../graphics/GraphicsQuality';
import { OnlineAccount } from '../online/OnlineAccount';
import { CloudSyncService } from '../backend/CloudSyncService';
import { Qualifications } from '../life/Qualifications';
import { Wayfinder, type Way } from '../world/plan/Wayfinder';
import { AutoDrive, type AutoHooks, type Divided } from '../world/AutoDrive';
import { ViewHint } from '../ui/ViewHint';
import { spotFor } from '../life/Kiosks';
import { AddressBook } from '../world/AddressBook';
import { ABUJA_AREAS } from '../cities/AbujaDistricts';
import { PH_AREAS } from '../cities/PortHarcourtDistricts';
import { LAGOS_AREAS, MORE_AREAS, PLACE_DOORS } from '../world/LagosAreas';
import { TrafficSpawner, contactShadowGeometry, contactShadowMaterial } from '../world/traffic/TrafficSpawner';
import { DrivableVehicle } from '../world/DrivableVehicle';
import { TyreMarks } from '../world/vehicles/TyreMarks';
import { showHornTag } from '../ui/HornTag';
import { buildingType } from '../realestate/BuildingCatalogue';
import { CharacterQualityTestScene } from '../world/CharacterQualityTestScene';
import { PerfReadout } from '../ui/PerfReadout';
import { StandIns } from '../graphics/people/StandIns';

/** How often the player's position, the time of day and their vitals are written to the save */
const AUTOSAVE_SECONDS = 5;

/** Where people live: no hawkers or conductors calling (the gardens of Ikoyi either side of Glover and MacPherson, and Banana Island) */
const QUIET_ESTATES = [{ minX: 285, maxX: 680, minZ: -550, maxZ: -80 }, { minX: 285, maxX: 860, minZ: -44, maxZ: 160 }, { minX: 400, maxX: 1115, minZ: -1115, maxZ: -650 }];

/** Broad Street's carriageway, away from the crossings at the Martins Street junction: not to be walked onto */
const NO_CROSSING = [
  { minX: -MAIN_ROAD.halfRoad + 0.2, maxX: MAIN_ROAD.halfRoad - 0.2, minZ: MAIN_ROAD.zMin + 2, maxZ: CROSS_STREET_Z - 9 },
  { minX: -MAIN_ROAD.halfRoad + 0.2, maxX: MAIN_ROAD.halfRoad - 0.2, minZ: CROSS_STREET_Z + 9, maxZ: MAIN_ROAD.zMax },
  // and the whole expressway north of the crossing at Nnamdi Azikiwe Street
  { minX: -EXPRESS.half + 0.2, maxX: EXPRESS.half - 0.2, minZ: EXPRESS.from, maxZ: EXPRESS.junction },
];

export class Game {
  public scene: THREE.Scene;
  public renderer: THREE.WebGLRenderer;
  /** Everyone made the old way, drawn as the character models */
  public standIns!: StandIns;
  public cameraManager: GameCamera;
  public world: World;
  public player: Player;
  public input: InputManager;
  public hud: HUD;
  public network: NetworkManager;
  public chatBox: ChatBox;
  public photoMode: PhotoModeModal;
  /** Directions on the road when driving yourself somewhere */
  public readonly routeGuide = new RouteGuide();
  /** The round map in the corner while driving */
  private readonly miniMap = new MiniMap();
  /** Going online with Eko Rides once the player is in the car brought round for it */
  private rideHailWhenIn = false;
  /** A new arrival stands by the compound gate. The street chrome stays hidden until they walk out. */
  private gateStart: { x: number; z: number } | null = null;
  /** The passenger who gets out at the end of a ride, walking off; and what they stand in */
  public riderOut: Figure | null = null;
  private readonly rideHailGroup = new THREE.Group();
  /** Driving for Eko Rides: people picked up at the bus stops and taken where they are going */
  public readonly rideHail = new RideHail({
    car: () => {
      const v = this.player.isDriving ? this.player.currentVehicle : null;
      if (!v || this.world.cityManager.currentCityId !== 'lagos' || this.world.interiorManager.isPlayerInside()) return null;
      return { x: v.mesh.position.x, z: v.mesh.position.z, speed: v.currentSpeed, yaw: v.mesh.rotation.y };
    },
    stops: () => {
      const places = DestinationRegistry.getInstance().getAllForCity('lagos');
      return BUS_STOPS.map((stop, index) => {
        const x = stop.side * (MAIN_ROAD.halfRoad - 1.8);
        const near = places.reduce<{ name: string; d: number } | null>((best, p) => {
          const d = Math.hypot(p.streetPosition.x - x, p.streetPosition.z - stop.z);
          return !best || d < best.d ? { name: p.name, d } : best;
        }, null);
        return { index, x, z: stop.z, name: near && near.d < 60 ? `the bus stop by ${near.name}` : 'the Broad Street bus stop' };
      });
    },
    waiting: (stop) => this.world.cityPopulation.waitingAt(stop),
    atStop: (x, z) => this.world.cityPopulation.stopAt(x, z),
    board: (stop, doorX, doorZ, onBoard) => this.world.cityPopulation.board(stop, doorX, doorZ, onBoard),
    places: () => DestinationRegistry.getInstance().getAllForCity('lagos').filter((d) => d.city === 'lagos').map((d) => ({ name: d.name, x: d.streetPosition.x, z: d.streetPosition.z })),
    guide: (to, name, arrived) => {
      const v = this.player.currentVehicle;
      const from = v ? v.mesh.position : this.player.position;
      return this.routeGuide.start(() => DrivableVehicle.roads?.() ?? null, from, to, name, () => arrived());
    },
    stopGuide: () => this.routeGuide.stop(),
    // On a game server the trip is the server's: started where the passenger got in, paid by it at the drop-off
    began: (from, to) => {
      const online = OnlineAccount.get();
      if (!online) return;
      this.rideOnServer = null;
      void online.request('/work/ride/start', { from, to }).then((started) => {
        this.rideOnServer = started?.ok ? String(started.ride) : null;
        if (!started?.ok) showGameToast(`Eko Rides: ${started?.reason ?? 'the server did not start this trip'}`, 'warning', 4500);
      });
    },
    pay: (amount, what) => {
      const online = OnlineAccount.get();
      if (!online) {
        BackendService.getInstance().performGig(amount, 0, what);
        return;
      }
      const ride = this.rideOnServer;
      this.rideOnServer = null;
      if (!ride) return;
      void online.request('/work/ride/finish', { ride, idem: `ride:${ride}` }).then((paid) => {
        if (paid?.wallet) BackendService.getInstance().applyServerWallet(paid.wallet);
        if (!paid?.ok) {
          showGameToast(`Eko Rides did not pay: ${paid?.reason ?? 'the server did not answer'}`, 'warning', 5000);
          return;
        }
        // On the statement, as the server paid it (not reported back)
        const backend = BackendService.getInstance();
        backend.settledByServer(() => backend.processTransaction({ type: 'JOB_SALARY', amount: paid.pay, description: what, source: 'wallet' }));
        if (paid.wallet) backend.applyServerWallet(paid.wallet);
      });
    },
    say: (text, kind) => showGameToast(text, kind, 4600),
    alight: (x, z, yaw) => {
      // Out on the right, the kerb side, and off along the pavement
      const rx = -Math.cos(yaw);
      const rz = Math.sin(yaw);
      if (!this.riderOut) {
        this.riderOut = new Figure(this.rideHailGroup, 'eko-rides-passenger', 'Passenger', { gender: 'female', username: '', outfitColor: 0x2563eb, outfit: 'casual_blouse', hairstyle: 'braids' }, [x, z], yaw);
      }
      const rider = this.riderOut;
      rider.root.visible = true;
      rider.place(x + rx * 1.2, z + rz * 1.2, Math.atan2(rx, rz));
      rider.walk([[x + rx * 3.2, z + rz * 3.2], [x + rx * 3.4 + Math.sin(yaw) * 4, z + rz * 3.4 + Math.cos(yaw) * 4]], () => {
        rider.say('Thank you o!', 2);
        rider.hold(2.2, () => { rider.root.visible = false; });
      });
    },
  });
  /** The View button and its sheet: the ways to look, turning, a photo, a clean screen */
  public viewPicker!: ViewPicker;
  public bukaUI!: BukaOrderUI;
  public shopUI!: ShopUI;
  public vendorUI!: VendorUI;
  /** What the phone's apps work with: rides, deliveries, messages and the market. They run whether or not the phone is open. */
  public rides = new RideService();
  /** The booked vehicle on its way up the street */
  public readonly rideAtKerb = new RidePickup();
  private rideBar: RideBar | null = null;
  public deliveries = new DeliveryService();
  public messages = new MessageService();
  public market = new Market();
  /** The menu that opens on a click on the player's own character */
  public selfMenu!: SelfMenu;
  /** Land, what is built on it, and buying and selling between players */
  public land = Land.get();
  public assetMarket = AssetMarket.get();
  public registry = Registry.get();
  public plotWorld!: PlotWorld;
  public buildBar!: BuildBar;
  public garage = Garage.get();
  public deeds = Deeds.get();
  public ownedVehicles!: OwnedVehicles;
  /** Vehicles other players are driving, kept moving in this game */
  public vehicleSync!: VehicleSync;
  /** What came with the player from this browser's own registry when they joined a world server, once that is known */
  public carried: Carried | null | undefined = undefined;
  private lastLandHour: number | null = null;
  /** Scripted interactions, exposed for the browser tests and for debugging in the console */
  public interactions = InteractionDirector.get();
  /** Game data the browser tests read, reachable the same way from a dev server and from a built game */
  public readonly modules = { groundAt, onWater, saves: { carryLagosSpot, parseSavedAccount }, Billboards, SkinnedCharacterApi: { applyStreetLook, loadPerson, loadSelf, loadSkinnedCharacter, playerGarments, garmentMaterialsKept, fabricUniforms, printsHeld, LookPreview }, NpcWardrobeApi: { ...NpcWardrobe, ...FashionDistricts, CrowdWardrobe, NpcWardrobeStore }, ClothingStyleApi, WorldDataManager, HouseDecorationSystem, CATALOGUE_ITEMS, SoundEngine, DestinationRegistry, zonesFor, ServerLink, OnlineAccount, CloudSyncService, Fleet, Qualifications, THREE, Activity, Hustles, Album, Ladder, GistTimes, Cases, Stories, BrassTrail, Sickness, Nollywood, HomeStaff, Spark, Owambe, Studio, Marriage, Chieftaincy, Motors, CAR_SPECS, buildCarBody, Garden, Pets, ShiftSkill, InteractionDirector, Worship, HotelStay, HotelState, niconStay, NiconState, TownStay, Fridge, Bodies, HumanMeshBuilder, Bets, League: LeagueRules, Adverts, RichList, Dues, QuitNotice, Tax, Employment, HomePower, Grid, LagosStreetLifeSystem, Hours: HoursRules, Police, BuildBar, TradeDesk, Shifts, Racing, RaceRules, MoneyRun, Games: { Ayo: AyoRules, Whot: WhotRules, Ludo: LudoRules, session: gameSession }, showGameToast, abujaIdentity, phIdentity };
  private lastStepDelta: number = 0;
  /** How much is drawn on this device (Phone › Life › Settings) */
  public graphics!: GraphicsQuality;
  public placeCard: PlaceCard;

  // In-Transit Simulations (In-Flight Airliner & First-Person Road Ride)
  public today!: TodayPanel;
  private lifeTimer = 0;
  public flightExperience: FlightExperience;
  /** Where the player is employed, and how much work they have done there */
  public jobs = Employment.get();
  public furnishBar!: FurnishBar;
  /** In a two-storey home: the way up or down */
  public storeyButton!: StoreyButton;
  /** Tickets and where each has got to */
  public flights = FlightService.get();
  public coaches = CoachService.get();
  /** The coach the player has just boarded is pulling out of its park: they go where it goes */
  private coachPullingOut: THREE.Object3D | null = null;
  private viewBeforeCoach: { pitch: number; distance: number } | null = null;
  public roadRideExperience: RoadRideExperience;
  public transitHUD: TransitHUD;
  public qualityShowcase: CharacterQualityTestScene;

  private clock: THREE.Clock;
  private savedStreetFog: THREE.Fog | THREE.FogExp2 | null = null;
  private frameCount: number = 0;
  private fpsTimer: number = 0;
  private currentFPS: number = 60;
  /** Frames drawn since the game started, counted by the wall clock (the device report's frame rate) */
  private framesDrawn = 0;
  private lastAutosaveAt: number = performance.now();
  /** The saved city has been stepped back into, so a save may record where the player is standing. */
  private placeRestored = false;
  private onJourneyCompleted: (() => void) | null = null;
  /** Where the current paid ride in a city was booked: "Turn back" sets the player down there */
  private ridePickup: { x: number; z: number; rotationY: number; name: string } | null = null;
  /** GPU context is gone — pause the loop until restored (or we reload at a lower quality). */
  private contextLost = false;
  /** How many times the GPU context has been lost this visit (repeat → drop quality and reload). */
  private contextLossCount = 0;
  private restoringBanner: HTMLDivElement | null = null;

  constructor() {
    // 1. Scene
    this.scene = new THREE.Scene();
    Spark.get();

    // 2. Camera Manager
    this.cameraManager = new GameCamera();
    this.cameraManager.restoreInsideView();
    // The camera starts behind the player, looking the way they face
    this.cameraManager.yaw = -Math.PI / 2 + Math.PI;

    // 3. Renderer (Phase 1: High-Fidelity Color & Tone Pipeline)
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    // Shadows are decided once before any lit shader compiles. Toggling later rebuilds every
    // material (multi-second freeze on phones). DeviceProfile / a stored choice set the flag;
    // live quality step-down never flips it — that waits for the next load.
    this.renderer.shadowMap.enabled = initialShadowFlag();
    // This version of three.js draws PCFSoftShadowMap as PCFShadowMap, and switches to it at the first shadow drawn:
    // asked for by its old name, every shader that takes a shadow was built twice (a third of them all, 7 seconds of loading)
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    // Checking each shader for errors on first use waits for it to finish compiling (on Windows,
    // through ANGLE, that stalls the game). Only while developing.
    this.renderer.debug.checkShaderErrors = !!import.meta.env.DEV;
    document.body.appendChild(this.renderer.domElement);
    PointerScope.init(this.renderer.domElement);
    this.bindWebGlLifecycle();

    // 4. World & Environment
    // Each account keeps its own hustles, ladder and album
    Activity.player = () => BackendService.getInstance().getData().id || 'local';
    this.world = new World(this.scene, this.renderer);
    // The terminal's departure boards keep the game's time
    AirportInterior.hourNow = () => this.world.skyEnvironment.currentHour;
    AirportInterior.playerAt = () => this.player?.position ?? null;
    MallPlayer.at = () => this.player?.position ?? null;
    Talk.cardOn = () => this.hud?.currentActiveObject?.id ?? null;
    Talk.cashScreen = () => this.hud.openCashScreen();
    Talk.useCard = (id) => {
      const o = this.world.interiorManager.getActiveInteractiveObjects().find((x) => x.id === id);
      if (!o) return;
      this.hud.showInteractionCard(o);
      document.getElementById('card-action-btn')?.click();
    };
    // People who greet the player who walks up to them: where the player is, a card to speak with, sir or ma
    Talk.playerAt = () => this.player?.position ?? null;
    Talk.withHost = (run) => this.hud?.withPlaceHost(run);
    Talk.woman = () => this.player?.config?.gender === 'female';
    Talk.hour = () => this.world?.skyEnvironment.currentHour ?? 12;
    Talk.rideTo = (point, name, fare) => this.hud?.onRideTo?.(point, name, Math.round(fare * RideService.fareFactor()));
    this.updateCameraColliders(this.world.cityManager.currentCityId);
    this.world.viewCamera = this.cameraManager.camera;

    // 5. Player Character
    this.player = new Player();
    this.standIns = new StandIns(this.scene, () => [this.player.mesh]);
    this.player.cameraManager = this.cameraManager;
    this.scene.add(this.player.mesh);

    // 6. UI / HUD
    this.hud = new HUD();
    setupCleanView();
    this.hud.init(this.player, this.world);
    this.hud.onOpenSignIn = (mode) => this.openSignIn(mode);
    this.hud.onRotateCamera = (deltaYaw: number) => {
      this.cameraManager.rotate(deltaYaw);
    };
    this.hud.onResetCamera = () => {
      this.cameraManager.resetOrientation();
    };
    this.hud.onCycleCameraPreset = () => {
      return this.cameraManager.cyclePreset();
    };

    // 6b. Cinematic Photo Studio Mode
    this.photoMode = new PhotoModeModal(this.cameraManager, this.renderer.domElement);
    this.hud.onOpenPhotoMode = () => {
      this.photoMode.open();
    };
    this.hud.phoneModal.onOpenPhotoMode = () => {
      this.photoMode.open();
    };

    this.viewPicker = new ViewPicker({
      preset: () => this.cameraManager.currentPreset as ViewId,
      inside: () => this.cameraManager.mode === 'interior',
      set: (view) => this.cameraManager.setPreset(view),
      rotate: (deltaYaw) => this.cameraManager.rotate(deltaYaw),
      reset: () => this.cameraManager.resetOrientation(),
      photo: () => this.photoMode.open(),
    });

    // 7. Input & Cursor Interaction
    this.input = new InputManager(
      this.cameraManager.camera,
      this.scene,
      this.player,
      this.world,
      this.hud,
      this.cameraManager
    );

    // 8. Vehicle Control Wiring
    this.hud.onEnterVehicle = (vehId: string) => {
      const v = this.world.vehicles.getVehicleById(vehId);
      if (v) this.walkToVehicleAndGetIn(v);
    };

    this.hud.onExitVehicle = () => {
      if (this.story?.playing) return;
      this.exitVehicle();
    };

    this.hud.onHonkVehicle = () => {
      if (this.player.isDriving && this.player.currentVehicle) {
        this.player.currentVehicle.honk();
        this.story?.running?.onHorn?.();
        const near = this.plotWorld.nearestGate(this.player.position.x, this.player.position.z, 25);
        if (near && !near.comp.open && HomeStaff.get().isHired('gateman')) {
          this.plotWorld.toggleGate(near.plotId);
          showGameToast('📢 🛡️ Musa Danjuma hears your horn: "Twale Oga! Gate is open!"', 'success', 3500);
        }
      }
    };

    this.hud.onGateAction = (plotId) => {
      let targetId = plotId;
      if (!targetId) {
        const near = this.plotWorld.nearestGate(this.player.position.x, this.player.position.z, 25);
        if (near) targetId = near.plotId;
      }
      if (targetId) {
        const opened = this.plotWorld.toggleGate(targetId);
        showGameToast(`🚪 Compound gate ${opened ? 'opening' : 'closing'}...`, 'info', 2500);
        if (opened && HomeStaff.get().isHired('gateman')) {
          showGameToast('🛡️ Musa Danjuma salutes: "Twale Oga! Gate is open!"', 'success', 3500);
        }
      }
    };

    this.input.onToggleGate = () => {
      const near = this.plotWorld.nearestGate(this.player.position.x, this.player.position.z, 25);
      if (near) {
        const opened = this.plotWorld.toggleGate(near.plotId);
        showGameToast(`🚪 ${near.comp.plot.name} gate ${opened ? 'opening' : 'closing'}...`, 'info', 2500);
        if (opened && HomeStaff.get().isHired('gateman')) {
          showGameToast('🛡️ Musa Danjuma salutes: "Twale Oga! Gate is open!"', 'success', 3500);
        }
        return true;
      }
      return false;
    };

    this.input.onToggleVehicle = () => {
      // In the story the bus is the scene: nobody gets out of it, or into anything else
      if (this.story?.playing) return;
      if (this.player.isDriving) {
        this.exitVehicle();
      } else {
        const v = this.world.vehicles.getNearestDrivableVehicle(this.player.position, 6.0);
        if (v) {
          this.walkToVehicleAndGetIn(v);
        }
      }
    };

    this.input.onHonkVehicle = () => {
      if (this.player.isDriving && this.player.currentVehicle) {
        this.player.currentVehicle.honk();
        this.story?.running?.onHorn?.();
      }
    };

    // The trafficators: the first time, what they are good for is said once
    let told = false;
    const signal = (side: -1 | 1) => {
      const car = this.player.isDriving ? this.player.currentVehicle : null;
      if (!car) return;
      car.putSignal(side);
      if (told || !car.signalling) return;
      told = true;
      showGameToast(`${side < 0 ? 'Left' : 'Right'} trafficator on. Horn, and the driver there will let you in.`, 'info', 3200);
    };
    this.input.onSignal = signal;
    this.hud.onSignal = signal;

    this.input.onBuyFromWindow = (item) => {
      const streetLife = LagosStreetLifeSystem.getInstance();
      if (this.player.isDriving && streetLife.isHawkerAtWindow) streetLife.buyFromWindowHawker(item);
    };

    // The pump: at a filling station, the player's vehicles and their tanks; far from one, with the tank dry, a jerry can
    const pumpSheet = new PumpSheet({
      rows: () => {
        const at = this.pumpAt;
        const driving = this.player.isDriving ? this.player.currentVehicle : null;
        const mine = this.ownedVehicles?.mine() ?? [];
        const rows = mine.map(({ vehicle }) => vehicle);
        if (driving && !rows.includes(driving)) rows.unshift(driving);
        return rows.map((v) => ({
          id: v.id,
          name: v.name.split(' · ')[0],
          type: v.type,
          fuel: v.fuel,
          here: !!at && v.city === at.city && Math.hypot(v.mesh.position.x - at.x, v.mesh.position.z - at.z) < FORECOURT + 8,
        }));
      },
      fill: (id, cost) => {
        const v = this.world.vehicles.drivableVehicles.find((x) => x.id === id) ?? (this.player.currentVehicle?.id === id ? this.player.currentVehicle : null);
        if (!v) return 'That vehicle is not here.';
        if (!BackendService.getInstance().pay(cost, `Fuel, ${v.name.split(' · ')[0]}`, 'TRAVEL_COST')) return `Filling up comes to ₦${cost.toLocaleString()}. You do not have it.`;
        v.fuel = 100;
        v.isLowFuelWarned = false;
        this.ownedVehicles?.fuelled(v);
        SoundEngine.getInstance().playTransactionSuccess();
        return null;
      },
      jerryCan: (cost) => {
        const v = this.player.currentVehicle;
        if (!v) return 'Get into the vehicle first.';
        if (!BackendService.getInstance().pay(cost, 'Jerry can of petrol, brought out', 'TRAVEL_COST')) return `The jerry can comes to ₦${cost.toLocaleString()}. You do not have it.`;
        v.fuel = Math.min(100, v.fuel + jerryCanShare(v.type));
        v.isLowFuelWarned = false;
        this.ownedVehicles?.fuelled(v);
        return null;
      },
    });
    this.pumpSheet = pumpSheet;
    const openPump = (stationId?: string) => {
      const city = this.world.cityManager.currentCityId;
      const here = this.player.isDriving && this.player.currentVehicle ? this.player.currentVehicle.mesh.position : this.player.position;
      const station = stationId ? STATIONS.find((s) => s.id === stationId) ?? null : stationNear(here.x, here.z, city);
      if (station) {
        this.pumpAt = station;
        pumpSheet.open(station.name);
        return;
      }
      this.pumpAt = null;
      const v = this.player.isDriving ? this.player.currentVehicle : null;
      if (v && v.fuel < 8) {
        pumpSheet.openJerryCan();
        return;
      }
      const near = nearestStation(here.x, here.z, city);
      showGameToast(near ? `⛽ No pump here. The nearest filling station is ${near.station.name}, ${Math.round(near.metres).toLocaleString()} m away.` : '⛽ There is no filling station near. When the tank is nearly empty, a jerry can can be brought to you.', 'info', 4800);
    };
    this.hud.onOpenPump = openPump;
    const refuelActiveVehicle = () => openPump();

    this.hud.onRefuelVehicle = refuelActiveVehicle;
    this.input.onRefuelVehicle = refuelActiveVehicle;

    // 9. Travel Modal Inter-District Arrival Warp
    this.hud.travelModal.onTravelArrived = (destId: string) => {
      if (destId === 'dest_lekki') {
        this.player.mesh.position.set(2680, 0, 302.6);
      } else if (destId === 'dest_oshodi') {
        this.player.mesh.position.set(-13, 0, -4868);
      } else if (destId === 'dest_vi') {
        this.player.mesh.position.set(9, 0, 400);
      } else if (destId === 'dest_ikeja') {
        this.player.mesh.position.set(13, 0, -5440);
      }
    };

    // 9b. Inter-State Flights & Cross-Country Travel (Lagos <-> Abuja FCT <-> Port Harcourt)
    this.hud.interstateModal.onInterStateTravelCompleted = (destId) => {
      this.arriveInCity(destId);
    };

    // 9b-2. Full 3D Commercial In-Flight & First-Person Road Ride Simulation (Nigeria Life Standard)
    this.flightExperience = new FlightExperience();
    // The flight is its own world, drawn instead of the city: the player sits in it as themselves
    this.flightExperience.passengerLook = () => createHumanForConfig(this.player.config);
    this.flightExperience.hour = () => this.world.skyEnvironment.currentHour;

    this.roadRideExperience = new RoadRideExperience();
    this.scene.add(this.roadRideExperience.group);
    this.scene.add(this.rideAtKerb.group);
    this.rideAtKerb.poseDriver = (delta) => this.roadRideExperience.poseDriver(delta);
    this.rideAtKerb.traffic = (x, z, range, out) => this.world.trafficSpawner.cars(x, z, range, out);
    this.rideAtKerb.makeRoom = (x, z, yaw, half) => this.world.trafficSpawner.makeRoom(x, z, yaw, half);
    this.rideBar = new RideBar(this.rides);
    // The player rides as themselves: their own figure sits in the back, or behind the okada man
    this.roadRideExperience.passengerLook = () => createHumanForConfig(this.player.config);
    // Cars use the live model in the player's real clothes; the baked figure is only a fallback
    this.roadRideExperience.passengerConfig = () => this.player.config;

    this.transitHUD = new TransitHUD();

    // Wire Transit HUD Camera Switches & Skips
    this.transitHUD.onSelectFlightCamera = (view) => {
      this.flightExperience.setCameraView(view);
      this.transitHUD.setFlightCameraActive(view);
    };

    this.transitHUD.onSelectRideCamera = (view) => {
      this.roadRideExperience.setCameraView(view);
      this.transitHUD.setRideCameraActive(view);
    };

    this.transitHUD.onSkipFlight = () => {
      this.flightExperience.skipFlight();
    };

    this.transitHUD.onSkipRide = () => {
      this.roadRideExperience.skipRide();
    };

    this.transitHUD.onTurnBackRide = () => {
      this.roadRideExperience.turnBack();
    };

    // Wire Flight Progression & Landing
    this.flightExperience.onFlightPhaseChanged = (phase, timeRemaining, announcement) => {
      this.transitHUD.updateFlightProgress(phase, timeRemaining, announcement);
    };

    this.flightExperience.onAnnouncement = (announcement) => {
      this.transitHUD.setAnnouncement(announcement);
    };
    this.flightExperience.onLive = (status, fraction) => this.transitHUD.setFlightLive(status, fraction);
    this.flightExperience.onServed = () => {
      Activity.emit({ kind: 'acted', id: 'served on a flight' });
      const be = BackendService.getInstance();
      const jet = this.flightExperience.currentFlight?.jet;
      be.modifyNeed('hunger', jet ? 40 : 25);
      be.modifyNeed('fun', jet ? 20 : 5);
      if (jet) {
        showGameToast(`🍽️ Lunch aboard "${jet.name}": jollof rice, grilled chicken and plantain. Hunger +40, Fun +20`, 'success', 4200);
        return;
      }
      showGameToast('🥤 The trolley reaches your row: a cold zobo and a hot meat pie on your tray. Hunger +25', 'success', 4200);
    };

    this.flightExperience.onFlightCompleted = (flight) => {
      this.transitHUD.hideFlightHUD();
      if (flight.jet) {
        this.landOwnJet(flight);
        return;
      }
      if (this.flights.status().state === 'boarded') {
        this.disembark(flight.destinationId);
        return;
      }

      // Launch Authentic Airport Road Ride into city center (Screenshot 1: G-Wagon in Port Harcourt/Lagos/Abuja)
      const destName = flight.destinationId === 'port_harcourt'
        ? 'Trans-Amadi Oil Base'
        : flight.destinationId === 'abuja'
        ? 'Three Arms Zone / Maitama'
        : 'Victoria Island / Marina';

      const rideDetails: RideDetails = {
        vehicleName: 'Mercedes G-Wagon',
        vehicleType: 'suv',
        originName: flight.destinationName,
        destinationName: destName,
        durationSeconds: 16,
        trafficCondition: 'Go-slow',
        weatherCondition: 'Sunny',
        destinationCityId: flight.destinationId,
      };

      this.roadRideExperience.startRide(rideDetails);
      this.transitHUD.showRideHUD(rideDetails);
    };

    // Wire Road Ride Arrival & City Activation
    this.roadRideExperience.onRideCompleted = (ride) => {
      this.world.carried = null;
      this.world.viewCamera = this.cameraManager.camera;
      this.transitHUD.hideRideHUD();
      this.world.setStreetModeVisibility(true);
      this.player.mesh.visible = true;

      this.arriveInCity(ride.destinationCityId);
      // A coach pulls in at the motor park of the city it was going to
      if (this.coaches.status().state === 'boarded') this.stepDownAtPark(ride.destinationCityId);

      const journeyCompleted = this.onJourneyCompleted;
      this.onJourneyCompleted = null;
      const pickup = this.roadRideExperience.endedBy === 'turnedBack' ? this.ridePickup : null;
      this.ridePickup = null;
      if (pickup) this.setDownAtPickup(pickup);
      else journeyCompleted?.();
      // Where the ride set the player down is saved now, not at the next autosave: a reload a moment
      // later must not find the spot the ride began from. And sent to the account at once, so even
      // clearing the browser straight after cannot bring back an older spot.
      this.saveWorldState();
      CloudSyncService.getInstance().saveNow();
    };

    // Wire InterState Modal to trigger the 3D Flight Experience
    this.hud.interstateModal.onStartTravelSimulation = (route, _fare, onCompleted) => {
      if (route.mode !== 'flight') {
        // A coach goes by road, all the way
        this.onJourneyCompleted = () => onCompleted(route.destinationId);
        this.saveArrivalInTransit(route.destinationId);
        this.world.setStreetModeVisibility(false);
        this.player.mesh.visible = false;
        const ride: RideDetails = {
          vehicleName: route.airlineOrOperator,
          vehicleType: 'suv',
          originName: route.departureStation,
          destinationName: route.arrivalStation,
          durationSeconds: 18,
          trafficCondition: 'Clear',
          weatherCondition: 'Sunny',
          destinationCityId: route.destinationId,
        };
        this.roadRideExperience.startRide(ride);
        this.transitHUD.showRideHUD(ride);
        return;
      }
      const destAirportNames: Record<string, { code: string; name: string }> = {
        lagos: { code: 'LOS', name: 'Murtala Muhammed Int. Airport (LOS)' },
        abuja: { code: 'ABV', name: 'Nnamdi Azikiwe Int. Airport (ABV)' },
        port_harcourt: { code: 'PHC', name: 'Port Harcourt Int. Airport Omagwa (PHC)' },
      };

      const currOrigin = this.hud.interstateModal.currentOriginCityId;
      const currCode = currOrigin === 'lagos' ? 'LOS' : currOrigin === 'abuja' ? 'ABV' : 'PHC';
      const currName = currOrigin === 'lagos' ? 'Lagos MMIA' : currOrigin === 'abuja' ? 'Abuja NAIA' : 'Port Harcourt Omagwa';
      const targetMeta = destAirportNames[route.destinationId] || { code: 'DEST', name: 'Destination Airport' };

      const flightDetails: FlightDetails = {
        flightCode: route.flightOrBusCode || 'NL 526',
        airlineName: route.airlineOrOperator || 'Nigeria Life Air',
        travelClass: 'Economy',
        tailNumber: '5N-LLD',
        originId: currOrigin,
        destinationId: route.destinationId,
        originCode: currCode,
        destinationCode: targetMeta.code,
        originName: currName,
        destinationName: targetMeta.name,
        durationSeconds: 22,
      };

      // The ticket is already paid for: if the game closes mid-journey, the player resumes at the destination
      this.saveArrivalInTransit(route.destinationId);

      // Temporarily hide street mode while in-flight
      this.world.setStreetModeVisibility(false);
      this.player.mesh.visible = false;

      this.flightExperience.startFlight(flightDetails);
      this.transitHUD.showFlightHUD(flightDetails);

      // Signal the modal once the road ride from the airport has finished
      this.onJourneyCompleted = () => onCompleted(route.destinationId);
    };

    // 9c. Camera Navigation Modes (Home Flat | Street Walk | Aerial World Map)
    this.hud.onNavigateMode = (mode: 'street' | 'home' | 'map') => {
      if (mode === 'home') {
        const inside = this.world.interiorManager.currentInterior;
        const homeHere = this.homeInThisCity();
        // Already at the home in this city: the Home button opens the catalogue
        if (inside?.type === 'residence' && homeHere) {
          UIStateManager.getInstance().setMode('interior');
          HouseDecorationSystem.getInstance().openCatalogueModal();
          return;
        }
        if (homeHere) {
          if (this.currentHome() !== homeHere) this.setHomeNow(homeHere);
          this.world.worldMap.deactivate();
          const home = this.homeProperty();
          const atDoor = home?.streetPosition
            ? new THREE.Vector3(home.streetPosition.x, 0, home.streetPosition.z)
            : undefined;
          void this.world.interiorManager.enterInterior('residence', this.player, this.cameraManager, this.hud, this.world, atDoor
            ? { returnTo: atDoor, returnYaw: 0 }
            : undefined);
          return;
        }
        const suite = this.hotelStayHere();
        if (suite) {
          void this.enterPlace(suite);
          return;
        }
        const away = this.homeSomewhereElse();
        if (away) {
          this.homeIsElsewhere(away.city, away.address);
          return;
        }
        if (!this.canGoHome()) return;
        return;
      }

      if (this.world.interiorManager.isPlayerInside()) {
        this.world.interiorManager.exitCurrentInterior(this.player, this.cameraManager, this.hud, this.world);
      }

      this.cameraManager.setMode(mode);
      this.cameraManager.setLayerMode(mode);

      if (mode === 'street') {
        this.world.skyEnvironment.mapView = false;
        if (this.savedStreetFog) {
          this.scene.fog = this.savedStreetFog;
        }
        this.world.worldMap.deactivate();
        this.world.setStreetModeVisibility(true);
        if (!this.player.isDriving) this.player.mesh.visible = true;
      } else if (mode === 'map') {
        if (this.scene.fog) {
          this.savedStreetFog = this.scene.fog;
        }
        // Keep FogExp2 instance with density = 0 rather than setting fog = null, so USE_FOG stays constant and 32 city shaders do not recompile
        this.world.skyEnvironment.mapView = true;
        if (this.scene.fog instanceof THREE.FogExp2) {
          this.scene.fog.density = 0;
        }
        this.world.setStreetModeVisibility(false);
        this.player.mesh.visible = false;
        this.world.worldMap.activate();
      }
    };

    // 9d. Street Distance Radar Fast Navigation
    // A place pressed on the bar of nearby places is walked to, not jumped to
    const tooFar = (x: number, z: number): boolean => {
      const away = Math.hypot(x - this.player.position.x, z - this.player.position.z);
      if (away < 260 || this.world.cityManager.currentCityId !== 'lagos' || this.wayOn(this.player.position.x, this.player.position.z, x, z)) return false;
      showGameToast('🛺 That is too far to walk from here. Take a ride from your phone or drive there.', 'info', 3600);
      return true;
    };
    this.hud.onWalkToPlace = (place) => { if (!tooFar(place.interactionPoint.x, place.interactionPoint.z)) this.input.approachAndInteract(place); };
    // Going somewhere on foot from the map is a walk by the streets, not a jump
    this.hud.onWalkTo = (point, then) => {
      // Waving back at someone, or anything else that can be broken off, gives way to the walk
      const actor = this.player.actor;
      if (actor.scripted && InteractionDirector.get().interrupt(actor) === 'locked') return;
      if (tooFar(point.x, point.z)) return;
      this.player.setDestination(new THREE.Vector3(point.x, 0, point.z), then);
    };
    this.hud.wayTo = (x, z) => this.wayTo(x, z);
    // The big map and the phone's Ride app look places up in the same book as "Where to?"
    this.hud.worldMapUI.addresses = {
      find: (text) => this.addresses.find(text, this.player.position, 10).filter((p) => !p.away).map((p) => this.addresses.destination(p)),
      mine: () => this.addresses.mine().filter((p) => !p.away).map((p) => this.addresses.destination(p)),
      areas: () => (this.world.cityManager.currentCityId === 'lagos' ? [...LAGOS_AREAS, ...MORE_AREAS] : []),
      at: (x, z) => { const a = this.addresses.at(x, z); return a && this.addresses.destination({ ...a, where: this.areaOf(a.x, a.z) }); },
    };
    this.rides.atlas = {
      find: (text) => this.addresses.find(text, this.player.position, 30).filter((p) => !p.away).map((p) => this.addresses.destination(p)),
      mine: () => this.addresses.mine().filter((p) => !p.away).map((p) => this.addresses.destination(p)),
      byId: (id) => this.addresses.byId(id),
    };

    // 9d-2. Into a place from anywhere on its grounds, or by touching its building
    const enterHere = new EnterHere({
      city: () => this.world.cityManager.currentCityId,
      objects: () => this.world.interactiveObjects,
      standing: (city) => this.standingIn(city),
      homes: () => {
        const city = this.world.cityManager.currentCityId;
        const plots = (this.land?.homes() ?? []).filter((plot) => plot.city === city).map((plot) => ({ id: plot.id, name: plot.name, rect: plot.rect, at: frontOf(plot), go: () => this.goHomeTo(plot.id) }));
        const flats = this.myHomes().filter((p) => (p.cityId || 'lagos') === city && p.streetPosition).map((p) => ({ id: p.id, name: p.name, rect: null, at: { x: p.streetPosition!.x, z: p.streetPosition!.z }, go: () => this.goHomeTo(p.id) }));
        return [...plots, ...flats];
      },
      enterLabel: (object) => this.hud.enterLabelOf(object),
      enter: (object) => this.hud.enterPlaceHere(object),
    });
    this.input.enterHere = enterHere;

    // 9d-3. A word with whoever is walking past
    this.cameraManager.leaves = (x, z) => this.world.realStreet.greens.some((t) => Math.abs(t.x - x) < 2.4 && Math.abs(t.z - z) < 2.4);
    this.world.streetAnimals.onFlush = (birds) => SoundEngine.getInstance().playFlutter(birds);
    this.streetTalk = this.input.streetTalk = new StreetTalk({
      crowd: this.world.cityPopulation,
      camera: this.cameraManager.camera,
      free: () => {
        const actor = this.player.actor;
        return !this.story?.playing && !this.player.isDriving && !actor.hold && !(actor.sequence && !actor.sequence.interruptible) && this.hud.currentNavMode !== 'map' && !this.world.interiorManager.isPlayerInside()
          && this.world.cityManager.currentCityId === 'lagos' && this.whereabouts() !== 'transit' && !UIStateManager.getInstance().isAnyModalOpen();
      },
      taken: () => !!this.player.actor.sequence || Talk.cardOn() !== null,
      player: () => ({ x: this.player.position.x, y: this.player.position.y, z: this.player.position.z, yaw: this.player.mesh.rotation.y, moving: this.player.isMoving }),
      face: (x, z, begin) => {
        const at = this.player.position, turn = Math.atan2(x - at.x, z - at.z) - this.player.mesh.rotation.y;
        this.player.mesh.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * 0.2;
        if (begin) this.cameraManager.lookPast(at, x, z);
      },
      walkTo: (x, z, then) => {
        if (this.player.actor.scripted && InteractionDirector.get().interrupt(this.player.actor) === 'locked') return;
        this.player.setDestination(new THREE.Vector3(x, 0, z), then);
      },
      closer: (on) => this.cameraManager.talkView(on),
      greetWith: (x, z) => void gestureToward('greet', this.player.actor, new THREE.Vector3(x, 0, z)),
      pat: (owner) => {
        // Down to a dog or a cat on the ground, which comes up to the hand; a hand out to a cat in somebody's arms
        const animals = this.world.streetAnimals, at = animals.petOf(owner) ?? this.world.cityPopulation.whereIs(owner);
        if (!at) return;
        const low = !!animals.petOf(owner);
        animals.come(owner, 4.5);
        InteractionDirector.get().perform({ id: 'pat', actor: this.player.actor, target: new THREE.Vector3(at.x, 0, at.z), animation: low ? { legs: 'kneel', arms: 'reach' } : { arms: 'reach' }, seconds: low ? 3.4 : 1.8 });
      },
      notice: (owner, seconds) => this.world.streetAnimals.notice(owner, seconds),
      say: (text, woman, id) => StreetAmbience.get().tell(text, woman, id),
      hush: () => StreetAmbience.get().hush(),
      company: (by) => BackendService.getInstance().modifyNeed('social', by),
      raining: () => this.world.weather.curRainIntensity > 0.15,
      places: () => this.world.interactiveObjects,
      number: (id, text) => {
        BackendService.getInstance().addMessage(id, { from: 'them', text, at: this.world.skyEnvironment.getFormattedTimeString() }, true);
        showGameToast('📱 Number saved in your Contacts.', 'success', 2600);
      },
    });
    this.input.onEnterFromCar = (ground) => {
      this.exitVehicle();
      ground.go();
    };

    // 9e. 3-Tier Interior Destination System (Hospital, Bank, Buka, Police, Residence)
    // The player walks in and out through the door wherever the place has one
    this.hud.onEnterInterior = (buildingId: string, comeOutAt?: THREE.Vector3) => {
      PerfReadout.get().recordTap(buildingId, 'enter-interior', buildingId);
      const target = this.world.interiorManager.getInteriorByBuildingId(buildingId);
      // A place gone into is one to come back to: it goes in the "Where to?" list
      if (target && !buildingId.startsWith('residence')) {
        const place = this.placesToGo().find((p) => p.id === buildingId || p.name === target.name);
        if (place) PlacesBeen.add(this.world.cityManager.currentCityId, place);
      }
      // "Enter" on a home's card on the map names the home: that one is gone into, and is home from now on
      if (buildingId.startsWith('residence:')) {
        const propId = buildingId.slice('residence:'.length);
        const prop = this.myHomes().find((p) => p.id === propId);
        if (!prop) return;
        const city = prop.cityId || 'lagos';
        if (city !== this.world.cityManager.currentCityId) {
          this.homeIsElsewhere(city, prop.location || prop.name);
          return;
        }
        this.setHomeNow(this.homeKey(prop.id));
        // Straight in, as the Home button goes (not a walk across town to some other door).
        // Come back out on that property's street so interior ↔ compound ↔ neighbourhood stay linked.
        this.world.worldMap.deactivate();
        const atDoor = prop.streetPosition
          ? new THREE.Vector3(prop.streetPosition.x, 0, prop.streetPosition.z)
          : undefined;
        void this.world.interiorManager.enterInterior('residence', this.player, this.cameraManager, this.hud, this.world, atDoor
          ? { returnTo: atDoor, returnYaw: 0 }
          : undefined);
        return;
      }
      if (target?.type === 'residence' && !this.homeInThisCity()) {
        const away = this.homeSomewhereElse();
        if (away) {
          this.homeIsElsewhere(away.city, away.address);
          return;
        }
        if (!this.canGoHome()) return;
      }
      // In through the gate of the compound: that compound's home if it is the player's, else a home of theirs that is not a built house
      if (target?.type === 'residence' && (buildingId === 'villa-compound' || buildingId === 'palm-view-flats')) {
        const doorHome = this.myHomes().find((p) => p.buildingId === buildingId);
        if (doorHome) this.setHomeNow(this.homeKey(doorHome.id));
        else if (this.isPlotHome(this.currentHome())) {
          const best = this.mainHome();
          if (best) this.setHomeNow(this.homeKey(best.id));
        }
      }
      if (comeOutAt) {
        // In by one way and out by another: from the apron into the terminal, and out at the kerb
        void this.world.interiorManager.enterInterior(buildingId, this.player, this.cameraManager, this.hud, this.world, { returnTo: comeOutAt, returnYaw: 0 });
        return;
      }
      this.world.interiorManager.enterThroughDoor(buildingId, this.player, this.cameraManager, this.hud, this.world);
    };
    // Chief Alabi answers a greeting with a conversation, and remembers it
    this.hud.onSpokenTo = (id) => {
      if (id === GUIDE_TARGETS.elder) this.talkToElder();
    };
    this.remindElder();
    // He calls out to someone he knows when they pass (not more than once in a few minutes)
    window.setInterval(() => {
      const known = elderMemory();
      if (!known || this.player.isDriving || this.world.cityManager.currentCityId !== 'lagos' || this.world.interiorManager.isPlayerInside()) return;
      const now = performance.now();
      if (now - this.elderCalledAt < 240_000 || document.getElementById('game-dialogue-overlay')) return;
      const elder = this.placeById(GUIDE_TARGETS.elder);
      if (!elder || Math.hypot(elder.interactionPoint.x - this.player.position.x, elder.interactionPoint.z - this.player.position.z) > 9) return;
      this.elderCalledAt = now;
      InteractionDirector.get().actorFor(GUIDE_TARGETS.elder)?.say(elderHello(known, this.playerName()), 3.2);
    }, 1500);
    this.hud.onRideInterior = (id, spawnAt, spawnYaw) => {
      const rooms = this.world.interiorManager;
      void rooms.enterInterior(id, this.player, this.cameraManager, this.hud, this.world, { returnTo: rooms.getStreetReturnPosition().clone(), returnYaw: rooms.getStreetReturnYaw(), spawnAt, spawnYaw });
    };
    this.hud.onLeaveInteriorTo = (comeOutAt, facing) => {
      void this.world.interiorManager.exitCurrentInterior(this.player, this.cameraManager, this.hud, this.world, { emergeAt: comeOutAt, emergeYaw: facing ?? 0 });
    };

    this.hud.onExitInterior = () => {
      const leavingHome = this.world.interiorManager.currentInterior?.type === 'residence';
      void this.world.interiorManager.leaveThroughDoor(this.player, this.cameraManager, this.hud, this.world).then(() => {
        // Home ↔ neighbourhood continuity: leaving a residence puts the player back on a live street
        if (leavingHome && !this.world.interiorManager.isPlayerInside()) {
          const city = this.world.cityManager.currentCityId;
          const where =
            city === 'abuja' ? 'Abuja'
              : city === 'port_harcourt' ? 'Port Harcourt'
                : 'your Lagos neighbourhood';
          showGameToast(`Back on the street in ${where}. Walk to shops, work, or open the map for destinations.`, 'info', 3800);
        }
      });
    };

    // 9e-2. The buka's menu and order status
    this.bukaUI = new BukaOrderUI(this.world.interiorManager.restaurant.service);
    this.hud.onOpenBukaMenu = (preferTable) => this.bukaUI.open(preferTable);
    const bukaService = this.world.interiorManager.restaurant.service;
    this.hud.canSitWith = (objectId) => this.world.interiorManager.currentInterior?.type === 'restaurant' && bukaService.canSitWith(objectId);
    this.hud.onSitWith = (objectId) => {
      const sat = bukaService.sitWith(objectId);
      if (!sat.ok && sat.reason) showGameToast(sat.reason, 'warning', 3600);
    };

    // 9e-2b. The supermarket's shelves, basket and till
    this.shopUI = new ShopUI(this.world.interiorManager.shop.service);
    this.hud.onShopAction = (objectId) => {
      if (objectId.startsWith('shop_shelf_')) this.shopUI.openShelf(objectId.replace('shop_shelf_', ''));
      else this.shopUI.openBasket();
    };

    // 9e-2c. Street sellers who hand over what is bought
    this.vendorUI = new VendorUI(() => this.player.actor);
    this.hud.onVendorAction = (objectId) => this.vendorUI.open(objectId);

    // 9e-3. Home life: bed, sofa and TV, fridge, bath
    const homeLife = this.world.interiorManager.residence.life;
    const homeStatus = new ActivityStatusUI('home-activity-status', () => homeLife.status(), () => homeLife.stop());
    homeLife.onChange = () => homeStatus.render();
    this.hud.onHomeActivity = (objectId) => {
      if (objectId === 'flat-bed') homeLife.sleep();
      else if (objectId === 'flat-tv') homeLife.watchTv();
      else if (objectId === 'flat-drum') homeLife.bathe();
      else if (objectId === 'flat-fridge') this.openFridge();
    };
    ResidentialInterior.openFridge = (item) => this.openFridge(item);
    InterStateModal.ownJets = () => Fleet.get().mine('jet').map((j) => ({ uid: j.uid, name: j.name }));
    InterStateModal.flyJet = (uid, to) => this.flyJetFrom(uid, to);
    DeliveryService.atHome = () => this.world.interiorManager.currentInterior?.type === 'residence' && this.homeInThisCity() !== null;

    // 9f. On-screen shortcuts to everything inside the current building
    this.placeCard = new PlaceCard({
      getPlace: () => {
        const interiors = this.world.interiorManager;
        return interiors.currentInterior
          ? { def: interiors.currentInterior, objects: interiors.getActiveInteractiveObjects() }
          : null;
      },
      goTo: (obj) => this.input.approachAndInteract(obj),
      leave: () => this.hud.onExitInterior?.(),
      // At home: furnish it from the catalogue
      extras: (def) => (def.type === 'residence' ? [{ id: 'decorate', icon: '🛋️', label: 'Decorate', run: () => HouseDecorationSystem.getInstance().openCatalogueModal() }] : []),
    });
    // From one room of a building into the next (the lift, a hotel room's door), the card follows
    Activity.get().on((event) => {
      if (event.kind === 'visited') window.setTimeout(() => { if (this.world.interiorManager.isPlayerInside()) this.placeCard.refresh(); }, 0);
    });

    // The music player, opened by its round button or the sound button
    const music = new MusicSheet();
    this.hud.onOpenMusic = () => music.open();

    // Driving with fingers: steering, pedals, horn and Get out, on touch screens
    // From the bonnet the horn is a small tag on the screen, not the bubble over the car (which would fill the view)
    DrivableVehicle.eyeOnTheBonnet = () => this.cameraManager.driveView === 'bonnet' && this.player.isDriving;
    DrivableVehicle.ownHorn = (text, seconds) => showHornTag(text, seconds);
    const drive = new DriveControls({
      keys: this.input.keys,
      steer: (amount) => {
        DrivableVehicle.touchSteer = amount;
      },
      speed: () => this.player.currentVehicle?.currentSpeed ?? 0,
      fuel: () => this.player.currentVehicle?.fuel ?? 0,
      honk: () => this.hud.onHonkVehicle?.(),
      signal: (side) => this.hud.onSignal?.(side),
      signalling: () => this.player.currentVehicle?.signalling ?? 0,
      getOut: () => this.hud.onExitVehicle?.(),
      refuel: () => this.hud.onRefuelVehicle?.(),
      music: () => SoundEngine.getInstance().toggleRadio(),
      goTo: () => this.goTo.open(),
      auto: () => this.toggleAuto(),
      autoOn: () => !!DrivableVehicle.auto,
      musicOn: () => SoundEngine.getInstance().isRadioActive(),
      view: () => {
        const view = this.cameraManager.toggleDriveView();
        showGameToast(view === 'bonnet' ? '📷 Bonnet view' : '📷 Chase view', 'info', 1600);
      },
    });
    UIStateManager.getInstance().onModeChange((mode) => {
      drive.show(mode === 'driving');
      this.miniMap.show(mode === 'driving');
    });
    this.driveControls = drive;
    this.miniMap.onTap = () => this.goTo.open();
    this.hud.streetAt = () => this.streetHere;

    // 10. Multiplayer & Street Chat. On a game server the player has an account there first: the
    // server holds their money from now on, and the city's players are reached through it
    const backend = BackendService.getInstance();
    const start = backend.getData();
    const online = OnlineAccount.start({ name: start.username, save: { cash: start.walletCash, bank: start.bank.balance } });
    if (online) {
      backend.authority = { report: (cash, bank, memo, idem) => online.report(cash, bank, memo, idem) };
      const sync = CloudSyncService.getInstance();
      sync.attach(online);
      backend.onSaved = () => sync.note();
      backend.holdSaves = () => online.leaving;
      // A guest signing up sends this life up. Signing in on another device brings that life here.
      online.onSwitch = async (mode) => {
        if (mode === 'upgrade') {
          await sync.pushNow();
          return;
        }
        const pulled = await sync.replaceFromServer();
        if (pulled) {
          online.leaving = true;
          window.location.reload();
        }
      };
      // The trait belongs to the account: the server's wins, and one picked here is kept there
      backend.onTraitChosen = (id) => void online.request('/me/trait', { trait: id }).then((r) => r.trait && backend.adoptTrait(r.trait));
      void online.ready.then(async (ok) => {
        if (!ok) return;
        // The account's player in the land register is bound before titles are matched, so a
        // second phone does not give the homes and businesses back and then have to be given them again.
        this.deeds.arm();
        void this.modules.Motors.get().syncOnline();
        const me = await online.request('/me');
        if (me.away?.note) showGameToast(String(me.away.note), 'success', 8000);
        if (me.trait) backend.adoptTrait(me.trait);
        else if (me.ok && backend.getTrait()) backend.onTraitChosen?.(backend.getTrait()!);
        // The first five minutes: over on the account is over on this device at once, and a guide
        // that ended here while the server could not be told (offline) is told to it now
        if (me.ok && (me.guide === 'done' || me.guide === 'skipped')) {
          if (this.firstSteps) this.firstSteps.dismiss(me.guide);
          else if (!guideOver()) keepGuideOver(me.guide);
        } else if (me.ok && me.guide === 'open') {
          const ended = guideEnded();
          if (ended) void online.request('/me/guide', { state: ended }).catch(() => undefined);
        }
      });
      online.on('wallet', (wallet) => backend.applyServerWallet(wallet));
      online.on('notice', (text) => showGameToast(String(text), 'warning', 5200));
      // A first visit, or a guest still: register a name of your own, or sign in from another phone
      void online.ready.then((ok) => {
        if (!ok || online.account?.kind !== 'guest') return;
        if (navigator.webdriver && !(window as unknown as { __signInOn?: boolean }).__signInOn) return;
        // A new player sees the city first: the guide asks for a name once they have earned something
        // worth keeping. A guest whose guide is over is asked here, as before.
        if (guideWouldRun(this.firstStepsHost())) return;
        this.openSignIn('register');
      });
      ServerLink.authorization = () => online.authorization;
      this.signInScreen = (mode, later) => {
        const screen = new SignInScreen({
          register: (u, p) => online.register(u, p),
          login: (u, p) => online.login(u, p),
          done: (typed, gender, isNew) => {
            const name = online.account?.name ?? typed;
            const cfg = this.player.config;
            if (gender && gender !== cfg.gender) {
              cfg.gender = gender;
              cfg.hair = undefined;
              cfg.beard = 'none';
            }
            cfg.name = name;
            this.player.applyCustomization(cfg);
            backend.updateUsername(name);
            showGameToast(isNew ? `🎉 Welcome to Lagos, @${name}! Make your look your own.` : `👋 Welcome back, @${name}.`, 'success', 5200);
            if (isNew) this.hud.creatorModal.open('look');
          },
          later,
          // The name they gave Chief Alabi, as a username (letters, numbers, _ and . only)
          suggest: () => {
            const name = this.playerName().replace(/\s+/g, '_').replace(/[^A-Za-z0-9_.]/g, '').slice(0, 16);
            return name.length >= 3 && name !== 'Bayo' ? name : '';
          },
        }, mode);
        screen.open();
      };
      // Every 20 s, how the game is running on this device (frame rate, screen, quality, whether
      // the player could move), so the game team can see what a real phone does. Nothing personal.
      let lastAt = this.player.position.clone();
      let walked = 0;
      let lastTouches = 0;
      let lastFrames = 0;
      let lastReport = performance.now();
      setInterval(() => {
        const here = this.player.position;
        walked += Math.hypot(here.x - lastAt.x, here.z - lastAt.z);
        lastAt = here.clone();
      }, 1000);
      setInterval(() => {
        // Not before the player is signed in (a slow phone can take a while)
        if (!online.authorization || !online.connected) return;
        const joystick = this.input.virtualJoystick;
        const info = this.renderer.info.render;
        const now = performance.now();
        const fps = (this.framesDrawn - lastFrames) / ((now - lastReport) / 1000);
        lastFrames = this.framesDrawn;
        lastReport = now;
        void online.request('/me/device', {
          fps: Math.round(fps * 10) / 10,
          quality: this.graphics?.level,
          pixelRatio: this.renderer.getPixelRatio(),
          deviceRatio: window.devicePixelRatio,
          screen: `${window.innerWidth}x${window.innerHeight}`,
          touch: joystick.isVisible,
          triangles: info.triangles,
          drawCalls: info.calls,
          mode: document.body.dataset.uiMode ?? '',
          walked: Math.round(walked),
          joystickTouches: joystick.touches - lastTouches,
          agent: navigator.userAgent.slice(0, 160),
        });
        walked = 0;
        lastTouches = joystick.touches;
      }, 20_000);
      Registry.onRefused = () => online.resync();
      online.on('signed-in', (event) => showGameToast(event.upgraded ? 'Your progress is kept on your email address now.' : `Signed in as ${event.account.name}.`, 'success'));
    }
    NetworkManager.city = () => this.world.cityManager.currentCityId;
    this.network = new NetworkManager(this.scene, this.player);
    this.chatBox = new ChatBox(this.network);
    this.network.setOnPlayerCount((count) => this.hud.updateOnlineCount(count));
    this.connectProfiles();
    this.connectGovernment();
    // A cab from the map to a place along the road: paid when the driver comes, ridden, and set down at the door
    this.hud.onRideTo = (point, name, fare) => {
      const city = this.world.cityManager.currentCityId;
      const destination = { name, streetPosition: point, city } as unknown as DestinationDefinition;
      const cab = { mode: 'taxi', label: 'Cab', icon: '🚕', fare, travelTimeSec: 60, description: '' } as TransportOption;
      const setDown = () => {
        this.player.stopMoving();
        this.player.mesh.position.set(point.x, 0, point.z);
        this.player.position.copy(this.player.mesh.position);
        this.cameraManager.snapToPlayer(this.player, 'street');
      };
      this.rides.journey(destination, cab, setDown, (done) => {
        const ride: RideDetails = { vehicleName: 'Taxi', vehicleType: 'taxi', originName: 'Here', destinationName: name, durationSeconds: 10, trafficCondition: 'Go-slow', weatherCondition: 'Sunny', destinationCityId: city as CityId };
        this.startRoadRide(ride, point, name, done);
      });
    };
    PlaceLook.apply = (look) => {
      const cfg = { ...this.player.config };
      if (look.hair) {
        cfg.hair = look.hair;
        cfg.headwear = 'none';
        cfg.headwearId = undefined;
      }
      if (look.beard && cfg.gender !== 'female') cfg.beard = look.beard;
      this.player.applyCustomization(cfg);
    };
    PlaceOpeners.open = (what, host) => {
      if (what.startsWith('app:')) {
        // "app:business" or, to a screen inside it, "app:business:b:biz_mama_put"
        const [app, ...route] = what.slice(4).split(':');
        this.hud.phoneModal.openApp(app, route.length ? route.join(':') : undefined);
      }
      else if (what === 'vote') this.stateHouse.open('polling');
      else if (what === 'house') this.stateHouse.open('house');
      else if (what === 'interstate') this.hud.interstateModal.open(this.world.cityManager.currentCityId);
      else if (what === 'bus-island') {
        if (this.world.cityManager.currentCityId !== 'lagos') { this.flyInstead('lagos'); return; }
        this.hud.onRideTo?.(new THREE.Vector3(9, 0, 40), 'Lagos Island (Broad Street)', Math.round(750 * RideService.fareFactor()));
      }
      else if (what === 'repair') this.offerRepairs();
      else if (what === 'airside') {
        if (this.world.cityManager.currentCityId !== 'lagos') { this.flyInstead('lagos'); return; }
        // From the hall on the road through to the airport: the terminal, out at its kerb when done
        const kerb = this.world.airportOf('lagos')?.kerb;
        const go = () => this.world.interiorManager.enterInterior('mma-airport', this.player, this.cameraManager, this.hud, this.world, kerb ? { returnTo: kerb.clone(), returnYaw: 0 } : undefined);
        const rooms = this.world.interiorManager;
        if (rooms.isPlayerInside()) void rooms.exitCurrentInterior(this.player, this.cameraManager, this.hud, this.world).then(() => void go());
        else void go();
      }
      else if (what === 'yachts' && host) {
        if (this.world.cityManager.currentCityId !== 'lagos') { this.flyInstead('lagos'); return; }
        this.world.expressway.roadside.yachtDesk(host);
      }
      else if (what === 'escort:escort' || what === 'escort:convoy') this.hireEscort(what.slice(7) as EscortLevel, host);
      else if (what === 'escort:cancel') {
        this.convoys?.escort.cancel();
        host?.say('🚨 Police escort team dismissed and stood down.', 'info');
      }
      else if (what === 'jets' && host) {
        if (this.world.cityManager.currentCityId !== 'lagos') { this.flyInstead('lagos'); return; }
        this.world.expressway.roadside.jetDesk(host);
      }
      else if (what.startsWith('ride:')) {
        // A cab to a place along the road (from the jobs list, say): out of any room first.
        // A Lagos roadside is only a cab while the player is in Lagos. A door in this city is a cab here.
        const id = what.slice(5);
        const here = this.world.cityManager.currentCityId;
        const lagosPlace = this.world.expressway.roadside.interactive.find((o) => o.id === id);
        const local = lagosPlace ? null : this.world.cityManager.thingsIn(here).find((o) => o.id === id);
        const place = here === 'lagos' ? lagosPlace : local;
        if (!place) {
          if (lagosPlace && here !== 'lagos') this.flyInstead('lagos');
          return;
        }
        const ride = () => this.hud.onRideTo?.(place.interactionPoint.clone(), place.name, Math.round(4500 * RideService.fareFactor()));
        const rooms = this.world.interiorManager;
        if (rooms.isPlayerInside()) void rooms.exitCurrentInterior(this.player, this.cameraManager, this.hud, this.world).then(ride);
        else ride();
      }
    };

    // 10b. The phone: its apps act on this game through the hooks below
    this.connectPhone();
    // The performance readout (off unless switched on in Settings › Graphics or with ?perf=1)
    PerfReadout.get().attach({
      renderer: this.renderer,
      city: () => this.world.cityManager.currentCityId,
      where: () => this.whereabouts(),
      coords: () => ({ x: this.player.position.x, z: this.player.position.z }),
      activity: () => (this.warming ? 'warming' : this.hud.currentNavMode === 'map' ? 'map' : this.flightExperience.isActive ? 'flight' : this.roadRideExperience.isActive ? 'ride' : this.whereabouts()),
    });
    this.connectSelfMenu();
    this.connectLand();

    // 10c. Day & Saturday Rent Tick
    HomeStaff.currentDay = () => this.world.skyEnvironment.day;
    this.world.skyEnvironment.onNewDay = (day: number) => {
      // Saturday rent and the week's loan instalment (src/life/Dues.ts)
      Dues.get().settleTo(day);
      // The close of yesterday, for every business: takings, wages, rent and tax
      this.companies.closeDay(day - 1);
      // Home staff paid every day from the bank
      void HomeStaff.get().onNewDay(day);
      void Marriage.get().onNewDay();
      void Chieftaincy.get().onNewDay();
    };
    this.connectCompanies();
    this.connectEvents();
    this.connectConvoys();

    // 11. Clock for delta-timed updates
    this.clock = new THREE.Clock();

    // 12. Window Resizing
    window.addEventListener('resize', this.onWindowResize.bind(this));

    // 12b. Resume where the player left off, then keep that position saved.
    // A first visit has no saved spot: they start on the pavement by their own gate, not in the crowd.
    this.restoreWorldState();
    // Preview / share links: ?weather=rainy&hour=18.4 override the saved sky for demos
    this.applyPreviewWorldParams();
    if (!BackendService.getInstance().getData().worldState) this.arriveAtTheGate();
    this.placeRestored = true;
    if (!OnlineAccount.get()) this.deeds.arm();
    this.connectDues();
    this.connectPower();
    this.connectPolice();
    InteriorManager.warm = (group) => this.warmShaders(6_000, group);
    this.connectLandLife();
    // Trade between cities: the desk knows where the player stands; a shed's card opens the Trade app
    const desk = TradeDesk.get();
    desk.where = () => (this.world.interiorManager.isPlayerInside() ? null : { city: this.world.cityManager.currentCityId, x: this.player.position.x, z: this.player.position.z });
    desk.today = () => this.world.skyEnvironment.day;
    motorParkTrade.open = () => {
      this.hud.phoneModal.open();
      this.hud.phoneModal.openApp('trade');
    };
    // Back after time away: what it took off the needs, in one line
    BackendService.getInstance().onAway = (changed) => {
      const words: Record<string, string> = { hunger: 'hungrier', energy: 'more tired', fun: 'more bored', social: 'lonelier', hygiene: 'less fresh', bladder: 'in need of the toilet' };
      const said = Object.entries(changed).filter(([, n]) => (n ?? 0) >= 3).map(([need, n]) => `${words[need]} (-${n})`);
      if (said.length) showGameToast(`While you were away you got ${said.join(', ')}. Time away never takes a need below a quarter.`, 'info', 7000);
    };
    window.addEventListener('pagehide', () => this.saveWorldState());
    document.addEventListener('visibilitychange', () => {
      // Out of sight (Chrome closed, another app on top): saved, and every sound held until the player is back
      const away = document.visibilityState === 'hidden';
      if (away) {
        this.saveWorldState();
        SoundEngine.getInstance().suspendAll();
      } else {
        SoundEngine.getInstance().resumeAll();
        // No jump in the game's clock for the time away
        this.clock.getDelta();
      }
      MusicPlayer.get().hold(away);
    });
    window.addEventListener('pagehide', () => SoundEngine.getInstance().suspendAll());
    // The game's music from the first tap (not in the automated tests)
    if (!navigator.webdriver) MusicPlayer.get().startWithTheGame();

    const loadNotice = BackendService.getInstance().loadNotice;
    if (loadNotice) {
      showGameToast(loadNotice, 'warning', 9000);
    }
    // A character from before traits, or one who has not picked yet: say where to pick one
    if (!BackendService.getInstance().getTrait() && !navigator.webdriver) {
      setTimeout(() => showGameToast('🧬 New: pick your trait in the Character Studio (Origin, Traits & Face). It changes your needs, skills and some prices, for good.', 'info', 8000), 6000);
    }

    // 12c. Character & Vehicle Quality Studio Showcase (Milestone A Acceptance Gate)
    this.qualityShowcase = new CharacterQualityTestScene();
    // Attached dynamically to scene only when opened to protect street rendering performance

    this.hud.onToggleShowcase = () => this.qualityShowcase.toggle(this);
    this.input.onToggleShowcase = () => this.qualityShowcase.toggle(this);

    if (typeof window !== 'undefined' && (window.location.search.includes('showcase') || window.location.hash.includes('showcase'))) {
      setTimeout(() => {
        this.qualityShowcase.open(this);
      }, 350);
    }

    // 13. Start Loop
    this.loop();
  }

  /**
   * Health has reached 0: the player collapses and comes round inside the nearest hospital in the city they
   * are in, treated, with health back at 50. Out of the car first (it stays parked where it stopped), and out of
   * any room first. The bill is owed, not taken: it is paid in person at the hospital's desk (BackendService.owe,
   * payHospitalBill), as every payment in the game is handed over where it is made. It used to move the player
   * to the middle of the map, (0, 0, 0), in any city, from inside a room or the driver's seat, leaving the car.
   */
  private collapsing = false;
  /** The game's sound (for tests and the console) */
  public get soundEngine(): SoundEngine {
    return SoundEngine.getInstance();
  }
  private collapse(cause: 'hunger' | 'injury'): void {
    if (this.collapsing) return;
    const why = cause === 'hunger' ? 'from hunger' : 'from your injuries';
    const owed = BackendService.getInstance().hospitalBill;
    const bill = `₦${owed.toLocaleString()}`;
    // On a flight or a ride: treated on arrival, nobody is moved
    if (this.whereabouts() === 'transit') {
      showGameToast(`🚑 You passed out ${why}. You were seen to on arrival and your health is back to 50%. Settle the ${bill} bill at a hospital desk.`, 'error', 6500);
      return;
    }
    this.collapsing = true;
    if (this.player.isDriving) this.exitVehicle();
    const rooms = this.world.interiorManager;
    const hospital = this.hospitalHere();
    const treated = (inside: boolean): void => {
      this.collapsing = false;
      this.saveWorldState();
      if (inside && hospital) {
        showGameToast(`🚑 You collapsed ${why} and were brought to ${hospital.name}. They treated you: health back to 50%. Settle the ${bill} bill at the desk.`, 'error', 7000);
      } else if (hospital) {
        showGameToast(`🚑 You collapsed ${why} and were brought to ${hospital.name}. Health back to 50%. Settle the ${bill} bill at the desk inside.`, 'error', 7000);
      } else {
        showGameToast(`🚑 You collapsed ${why}. You were treated where you were: health back to 50%. Settle the ${bill} bill at a hospital desk.`, 'error', 7000);
      }
    };
    // Into the hospital, through its own door (leaving it, they come out on its steps)
    const intoHospital = async (): Promise<void> => {
      if (!hospital) return treated(false);
      if (rooms.isPlayerInside()) {
        await rooms.exitCurrentInterior(this.player, this.cameraManager, this.hud, this.world, { emergeAt: hospital.at.clone(), emergeYaw: 0 });
        // Still inside (held in a cell): treated where they are
        if (rooms.isPlayerInside()) return treated(false);
      }
      this.player.stopMoving();
      const entered = await rooms.enterInterior(hospital.id, this.player, this.cameraManager, this.hud, this.world, { returnTo: hospital.at.clone(), returnYaw: 0 });
      if (!entered) {
        // A hospital with no room to go into: at its door
        this.player.mesh.position.set(hospital.at.x, 0, hospital.at.z);
        this.player.position.copy(this.player.mesh.position);
        this.cameraManager.snapToPlayer(this.player, 'street');
      }
      treated(entered);
    };
    intoHospital().catch(() => treated(false));
  }

  /** The door of the nearest hospital in the city the player is in, if it has one */
  private hospitalHere(): { id: string; name: string; at: THREE.Vector3 } | null {
    const me = this.player.position;
    let best: InteractiveObject | null = null;
    let bestDistance = Infinity;
    for (const o of this.world.interactiveObjects) {
      // The street's doors only: not a ward, a desk or a person inside one
      if (/^(interior_|hosp_)/.test(o.id) || !o.interactionPoint) continue;
      if (!/hospital|lasuth/i.test(`${o.name ?? ''} ${o.category ?? ''}`)) continue;
      // A door that leads into the hospital's room first (a place can have a sign-only marker beside its door)
      const leadsIn = !!this.world.interiorManager.getInteriorByBuildingId(o.id);
      const distance = Math.hypot(o.interactionPoint.x - me.x, o.interactionPoint.z - me.z) + (leadsIn ? 0 : 1e6);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = o;
      }
    }
    if (best) return { id: best.id, name: best.name, at: best.interactionPoint.clone() };
    // Lagos's general hospital from the places list, if its door is not among the street's things
    const dest = DestinationRegistry.getInstance().getAllForCity(this.world.cityManager.currentCityId).find((d) => d.interiorId === 'hospital');
    return dest ? { id: 'hospital', name: dest.name, at: new THREE.Vector3(dest.streetPosition.x, 0, dest.streetPosition.z) } : null;
  }

  /** Where the player is, as far as a driver, a rider or an ambulance is concerned. */
  private whereabouts(): 'street' | 'inside' | 'driving' | 'transit' {
    if (this.flightExperience.isActive || this.roadRideExperience.isActive) return 'transit';
    if (this.player.isDriving) return 'driving';
    if (this.world.interiorManager.isPlayerInside()) return 'inside';
    return 'street';
  }

  private connectPhone(): void {
    const sky = this.world.skyEnvironment;
    const cityNames: Record<string, string> = { lagos: 'Lagos', abuja: 'Abuja', port_harcourt: 'Port Harcourt' };
    const cityId = () => this.world.cityManager.currentCityId;
    const placeName = () => this.world.getDistrictAtPosition(this.player.position).name;

    const world: PhoneWorld = {
      clock: () => {
        const label = sky.getFormattedTimeString();
        const [date, time] = label.split(' • ');
        return { day: sky.day, hour: sky.currentHour, label, date, time: time ?? label };
      },
      weather: () => (this.world.weather.currentWeather === 'rainy' ? 'rainy' : 'sunny'),
      cityId,
      cityName: () => cityNames[cityId()] ?? cityId(),
      where: () => this.whereabouts(),
      placeName,
      goHome: (homeId) => {
        // A built house is a home of its own, and so is every flat or house rented or bought: that is the one gone into
        const chosen = homeId && this.land.livesIn(homeId) ? homeId : homeId && this.myHomes().some((p) => p.id === homeId) ? this.homeKey(homeId) : null;
        if (chosen && this.cityOfHome(chosen) !== cityId()) {
          this.homeIsElsewhere(this.cityOfHome(chosen), this.homeAddress(chosen));
          return;
        }
        if (chosen) this.setHomeNow(chosen);
        else if (homeId) {
          // Never some other house in its place: that one is not a home to go into (yet)
          showGameToast('That house is not ready to live in yet.', 'info', 3600);
          return;
        }
        // Inside another home: out of it first, then into the one chosen (Home there opens the catalogue)
        const rooms = this.world.interiorManager;
        if (rooms.currentInterior?.type === 'residence') {
          void Promise.resolve(rooms.exitCurrentInterior(this.player, this.cameraManager, this.hud, this.world)).then(() => document.getElementById('nav-btn-home')?.click());
          return;
        }
        document.getElementById('nav-btn-home')?.click();
      },
      openMap: () => document.getElementById('nav-btn-map')?.click(),
      openFlights: () => this.hud.interstateModal.open(cityId()),
      openCamera: () => this.photoMode.open(),
      openWardrobe: () => this.hud.openWardrobe(),
      openQuests: () => this.hud.questModal.open(),
      openBag: () => this.hud.openInventory(),
      ambulance: () => this.callAmbulance(),
      distanceTo: (x, z) => Math.hypot(this.player.position.x - x, this.player.position.z - z),
      showPlace: (x, z, name) => {
        this.hud.phoneModal.close();
        this.world.highlightStreetProperty({ x, y: 0, z }, name);
      },
      placeBuilding: (plotId, typeId) => this.buildBar.open(plotId, typeId),
      bringVehicle: (vehicleId) => {
        if (this.whereabouts() !== 'street') return 'It can be brought to you when you are standing on the street.';
        const blocked = this.ownedVehicles.bringRound(vehicleId);
        this.ownedVehicles.sync();
        if (!blocked) showGameToast('Your vehicle is at the kerb.', 'success', 3200);
        return blocked;
      },
      serviceVehicle: async (vehicleId) => {
        const record = this.garage.record(vehicleId);
        const model = record ? vehicleModel(record.modelId) : null;
        if (!record || !model) return 'That vehicle is not in your garage.';
        if (record.condition >= 99) return 'It is already in perfect shape.';
        const cost = serviceCost(model, record.condition);
        if (!BackendService.getInstance().pay(cost, `Full service, ${model.name} (Ladipo Auto)`, 'SHOP_PURCHASE')) return `The service is ₦${cost.toLocaleString()}. You do not have it.`;
        await this.garage.repair(vehicleId);
        this.ownedVehicles.sync();
        showGameToast(`🔧 Ladipo Auto collected your ${model.name}, serviced it and brought it back: 100% condition.`, 'success', 4600);
        return null;
      },
      upgradeVehicle: async (vehicleId, kind, value) => {
        const record = this.garage.record(vehicleId);
        const model = record ? vehicleModel(record.modelId) : null;
        if (!record || !model) return 'That vehicle is not in your garage.';
        const now = record.upgrades ?? {};
        if (kind === 'engine' && value !== (now.engine ?? 0) + 1) return 'Each stage of the tune comes after the one before.';
        if (kind === 'tyres' && now.tyres) return 'It already has performance tyres.';
        if (kind === 'paint' && now.paint === value) return 'It is already that colour.';
        const cost = upgradeCost(model, kind, kind === 'engine' ? value : 1);
        const what = kind === 'engine' ? `engine tune, stage ${value}` : kind === 'tyres' ? 'performance tyres' : 'a respray';
        if (!BackendService.getInstance().pay(cost, `Ladipo Auto: ${what}, ${model.name}`, 'SHOP_PURCHASE')) return `That is ₦${cost.toLocaleString()}. You do not have it.`;
        await this.garage.upgrade(vehicleId, kind === 'engine' ? { engine: value } : kind === 'tyres' ? { tyres: true } : { paint: value });
        this.ownedVehicles.sync();
        showGameToast(kind === 'engine' ? `⚙️ Stage ${value} tune on your ${model.name}: faster, quicker off the line.` : kind === 'tyres' ? `🚗 Performance tyres on your ${model.name}: it grips and turns in sharper.` : `🎨 Your ${model.name} is resprayed. Fresh!`, 'success', 4400);
        return null;
      },
      driveToMechanic: () => {
        if (cityId() !== 'lagos') {
          this.flyInstead('lagos');
          return 'Ladipo Auto Market is in Lagos. You go there by air or by coach.';
        }
        const ladipo = this.world.expressway.roadside.interactive.find((o) => o.id === 'roadside-ladipo-auto');
        if (!ladipo) return 'Ladipo Auto Market is not on this map.';
        this.hud.phoneModal.close();
        return this.driveTo('Ladipo Auto Market (the mechanics)', ladipo.interactionPoint.clone()) ? null : 'There is no way there by road from here.';
      },
      canDrive: () => this.player.isDriving || !!this.ownedVehicles.ownCar(),
      rideHail: () => ({ can: cityId() === 'lagos' && (this.player.isDriving || !!this.ownedVehicles.ownCar()), online: this.rideHail.online, line: this.rideHail.status() }),
      rideHailToggle: () => {
        if (this.rideHail.online) {
          this.rideHail.goOffline();
          return null;
        }
        if (!this.player.isDriving) {
          // Their own car to the kerb first, to get into
          const car = this.ownedVehicles.ownCar();
          if (!car) return 'You need a car to drive for Eko Rides. Buy one in the Garage app.';
          const blocked = this.ownedVehicles.bringRound(car.id);
          this.ownedVehicles.sync();
          if (blocked && !/driving it/.test(blocked)) return blocked;
          this.hud.phoneModal.close();
          this.rideHailWhenIn = true;
          showGameToast(`🚗 Your ${car.name} is at the kerb. Get in and you go online with Eko Rides.`, 'success', 4200);
          return null;
        }
        const reason = this.rideHail.goOnline();
        if (!reason) this.hud.phoneModal.close();
        return reason;
      },
      driveTo: (destinationId) => {
        const d = this.addresses.byId(destinationId);
        if (!d) return 'That place is not on the map.';
        if (d.city !== cityId()) {
          this.flyInstead(d.city);
          return `That is in ${cityNames[d.city] ?? d.city}. You go there by air or by coach.`;
        }
        this.hud.phoneModal.close();
        return this.driveTo(d.name, d.streetPosition) ? null : 'There is no way there by road from here.';
      },
      trainInfo: () => {
        if (cityId() !== 'lagos') return null;
        const line = this.world.expressway.redLine;
        const near = line.nearest(this.player.mesh.position);
        return {
          from: near.index,
          fromName: RED_LINE[near.index].name,
          far: near.metres > 60,
          metres: near.metres,
          stations: RED_LINE.map((st, i) => ({ name: st.name, fare: fareBetween(near.index, i), stops: Math.abs(i - near.index), nextMin: i === near.index ? 0 : Math.max(1, Math.ceil(line.nextAt(near.index, i > near.index ? 1 : -1) / 60)) })),
        };
      },
      takeTrain: (to) => {
        if (cityId() !== 'lagos') return 'The Red Line is in Lagos.';
        if (this.whereabouts() !== 'street') return 'Step outside first: the train leaves from the station on the street.';
        const line = this.world.expressway.redLine;
        const near = line.nearest(this.player.mesh.position);
        if (to === near.index || !RED_LINE[to]) return `You are at ${RED_LINE[near.index].name} already.`;
        const ride = () => this.hud.withPlaceHost((host) => line.take(host, near.index, to, near.side));
        this.hud.phoneModal.close();
        if (near.metres <= 60) {
          ride();
          return null;
        }
        // Far from the line: a keke to the nearest station's gate first, then the train from there
        const fare = 500;
        const station = RED_LINE[near.index].name;
        if (this.rides.funds() < fare) return `A keke to ${station} station is ₦${fare.toLocaleString()}, and you do not have it.`;
        const gate = line.gate(near.index, near.side);
        const destination = { name: `${station} station`, streetPosition: gate, city: 'lagos' } as unknown as DestinationDefinition;
        const keke = { mode: 'keke', label: 'Keke', icon: '🛺', fare, travelTimeSec: 60, description: '' } as TransportOption;
        this.rides.journey(destination, keke, () => {
          // Set down a few steps from the gate, facing it, then on to the train
          this.player.stopMoving();
          this.player.mesh.position.set(gate.x, 0, gate.z - 3);
          this.player.position.copy(this.player.mesh.position);
          this.player.mesh.rotation.y = 0;
          this.cameraManager.snapToPlayer(this.player, 'street');
          showGameToast(`🛺 At ${station} station. Tap your card at the gate.`, 'success', 3200);
          ride();
        });
        return null;
      },
    };

    this.rides.connect({
      where: () => this.whereabouts(),
      cityId,
      startJourney: (destination, vehicle, arrived) => {
        // A place in another city is flown to; a spot with no city named is here, in this one
        if (destination.city && destination.city !== cityId()) {
          this.flyInstead(destination.city);
          return;
        }
        const ride: RideDetails = {
          vehicleName: vehicle.label,
          vehicleType: vehicle.mode,
          originName: placeName(),
          destinationName: destination.name,
          durationSeconds: 9,
          trafficCondition: 'Go-slow',
          weatherCondition: 'Sunny',
          destinationCityId: cityId(),
          car: vehicle.mode === 'car' ? RideService.ownCar() ?? undefined : undefined,
        };
        this.startRoadRide(ride, this.setDownSpot(destination), destination.name, arrived);
      },
      // The vehicle itself comes up the road to the kerb nearest the player
      sendDriver: (vehicle) => {
        const here = this.player.position;
        const kerb = this.roadKerbNear(here.x, here.z, PICKUP_REACH, PICKUP_LEAST_ROAD);
        if (!kerb) return null;
        const room = this.roadBehind(kerb);
        const body = this.roadRideExperience.vehicleFor(vehicle.mode, vehicle.mode === 'car' ? RideService.ownCar() ?? undefined : undefined);
        const cruise = vehicle.mode === 'bike' ? 9.5 : vehicle.mode === 'keke' ? 7.5 : 9;
        // Turned to the kerb, so the player watches it come
        this.cameraManager.lookTowards(here, kerb.x, kerb.z);
        const seconds = this.rideAtKerb.start(body, kerb, room, cruise);
        this.roadRideExperience.seatDriver(body, vehicle.mode);
        return seconds;
      },
      driverEta: () => this.rideAtKerb.eta,
      walkToDriver: (inside) => {
        this.hud.phoneModal.close();
        const door = this.rideAtKerb.doorSpot();
        if (!door) return 0;
        const here = this.player.position;
        const metres = Math.hypot(door.x - here.x, door.z - here.z);
        const atDoor = () => {
          this.player.stopMoving();
          this.player.mesh.rotation.y = door.faceYaw;
          this.rideAtKerb.openDoor(inside);
        };
        if (metres < 0.9) atDoor();
        else this.player.setDestination(new THREE.Vector3(door.x, 0, door.z), atDoor);
        return metres / 1.2 + 3;
      },
      driverLeaves: () => this.rideAtKerb.release(),
      arriveAt: (destination) => {
        this.player.stopMoving();
        const spot = this.setDownSpot(destination);
        if (this.world.cityManager.currentCityId === 'lagos') {
          this.world.expressway.ensureChunksNear(spot.z);
        }
        this.player.mesh.position.set(spot.x, 0, spot.z);
        this.cameraManager.snapToPlayer(this.player, 'street');
        showGameToast(`You have arrived at ${destination.name}.`, 'success', 3600);
      },
    });
    this.deliveries.connect(() => this.whereabouts() === 'transit');
    this.messages.connect(() => sky.getFormattedTimeString());
    this.market.connect(() => sky.day * 24 + sky.currentHour);
    this.jobs.today = () => sky.day;
    const club = this.world.interiorManager.club.service;
    club.connect(() => sky.day * 24 + sky.currentHour);
    club.onClosingTime = () => {
      showGameToast('Closing time. The lights are up and everyone is going home.', 'info', 4200);
      this.world.interiorManager.leaveThroughDoor(this.player, this.cameraManager, this.hud, this.world);
    };

    this.hud.phoneModal.connect({ world, rides: this.rides, deliveries: this.deliveries, messages: this.messages, market: this.market });
  }

  /** Broad Street made from photographs, put in once the game is open (src/world/street/real) */
  public openRealStreet(): void {
    const strong = this.graphics?.level === 'high' || this.graphics?.level === 'balanced';
    this.world.openRealStreet(strong ? 'full' : 'phone', (group) => this.renderer.compileAsync(group, this.cameraManager.camera, this.scene));
  }

  /**
   * Compiles every shader the visible world needs before play starts, off the main thread where
   * the browser has parallel shader compiling. Without it each material is compiled the first
   * time it comes into view, and on a modest laptop that froze the game for seconds on Broad
   * Street. Gives up waiting after `ms` (the rest compile as they come into view).
   */
  public async warmShaders(ms: number, root: THREE.Object3D = this.scene): Promise<void> {
    const renderer = this.renderer;
    const camera = this.cameraManager.camera;
    const t0 = performance.now();
    const parallel = !!renderer.getContext().getExtension('KHR_parallel_shader_compile');
    // The sky's fog and reflections are part of every shader: they are put in place first, or every
    // shader is compiled again the moment the sky first applies its part of the day
    const sky = this.world.skyEnvironment;
    const seen = new Set<string>();
    let firstFrame = 0;
    this.warming = true;
    try {
      if (!this.scene.environment || !this.scene.fog) sky.applyMode(sky.getTimePeriodForHour(sky.currentHour));
      // At startup, skip hidden interior and ride groups (they are warmed incrementally in the idle queue)
      const skip = root === this.scene
        ? new Set<THREE.Object3D>([this.world.interiorManager.group, this.roadRideExperience.group])
        : undefined;
      const roots = root === this.scene ? [root] : [root, this.player.mesh];
      const shadowSeen = new Set<string>();
      const deadline = performance.now() + ms;
      // Twice: what finished loading while the first lot compiled (the street crowd's models) is compiled
      // in the second, rather than by the first frame
      for (let pass = 0; pass < 2 && performance.now() < deadline; pass++) {
        const shadows = renderer.shadowMap.enabled ? [] as THREE.Object3D[] : undefined;
        const copies = this.extractShaderStandIns(roots, seen, skip, shadows, shadowSeen);
        if (copies.length === 0 && !shadows?.length) break;
        const warmer = new THREE.Scene();
        for (const copy of copies) warmer.add(copy);
        const compiling: Promise<unknown>[] = [renderer.compileAsync(warmer, camera, this.scene)];
        if (shadows && shadows.length > 0) compiling.push(this.compileShadowShaders(shadows, camera));
        await Promise.race([Promise.all(compiling), new Promise((done) => setTimeout(done, Math.max(0, deadline - performance.now())))]);
      }
      // One ordinary frame, shadows and all, is drawn to the screen, so anything the stand-ins missed is made
      // now and not on the street. Its shadow shaders were compiled ahead with the rest (compileShadowShaders):
      // made here, by the frame itself, they held the splash still for 11 seconds on a slow phone. (Drawing the
      // frame into a small target instead built a second set of every shader: 6 seconds, measured. Drawing the
      // shadow map alone, outside a frame, left the graphics card pointed at it: every frame after was drawn
      // into the shadow map.)
      if (root === this.scene && renderer.shadowMap.enabled) {
        const ready = renderer.info.programs?.length ?? 0;
        renderer.shadowMap.needsUpdate = true;
        renderer.render(this.scene, camera);
        firstFrame = (renderer.info.programs?.length ?? 0) - ready;
      }
    } catch (error) {
      console.warn('[shaders] could not be compiled ahead', error);
    } finally {
      this.warming = false;
      // From now on the crowd's new poses are baked one at a time, not a dozen in one frame (BakedPeople.bakeGapMs)
      if (root === this.scene) BakedPeople.bakeGapMs = 40;
    }
    console.log(`[shaders] ${renderer.info.programs?.length ?? 0} programs ready, ${seen.size} materials warmed in ${Math.round(performance.now() - t0)} ms (parallel: ${parallel}; ${firstFrame} made by the first frame)`);
    if (root === this.scene) {
      this.idleQueueRunning = true;
      const waitPlayable = (): void => {
        if (thisLoad().stages.playable !== undefined) {
          this.idleQueueRunning = false;
          this.startIdleShaderQueue();
        } else {
          setTimeout(waitPlayable, 150);
        }
      };
      setTimeout(waitPlayable, 200);
    }
  }

  /**
   * Stand-ins for everything under the roots, one per material and kind of object, for compileAsync. Moving
   * people (skinned) are copied onto their own skeleton, so their shaders are made too. With `shadows`, a
   * stand-in for each kind of shadow the casters draw is added there, dressed as the shadow map dresses its
   * own depth material for them (WebGLShadowMap.getDepthMaterial), so the same shaders come out.
   */
  private extractShaderStandIns(
    roots: THREE.Object3D[],
    seen: Set<string>,
    skipGroups?: Set<THREE.Object3D>,
    shadows?: THREE.Object3D[],
    shadowSeen = new Set<string>()
  ): THREE.Object3D[] {
    const out: THREE.Object3D[] = [];
    const flip: Record<number, THREE.Side> = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide };
    const vsm = this.renderer.shadowMap.type === THREE.VSMShadowMap;
    const visit = (o: THREE.Object3D): void => {
      if (skipGroups?.has(o)) return;
      const mesh = o as THREE.Mesh;
      const sprite = (o as THREE.Sprite).isSprite;
      const skinned = (o as THREE.SkinnedMesh).isSkinnedMesh === true;
      const skeleton = skinned ? (o as THREE.SkinnedMesh).skeleton : undefined;
      if ((mesh.isMesh || (o as THREE.Points).isPoints || (o as THREE.Line).isLine || sprite) && (!skinned || skeleton)) {
        const instanced = (o as THREE.InstancedMesh).isInstancedMesh;
        const coloured = instanced && !!(o as THREE.InstancedMesh).instanceColor;
        const make = (material: THREE.Material): THREE.Object3D => {
          let copy: THREE.Object3D;
          if (sprite) copy = new THREE.Sprite(material as THREE.SpriteMaterial);
          else if (skinned) {
            const body = new THREE.SkinnedMesh(mesh.geometry, material);
            // Its bind matrix is given, so the shared skeleton is only read, never recalculated
            body.bind(skeleton!, (o as THREE.SkinnedMesh).bindMatrix);
            copy = body;
          } else if (instanced) {
            const many = new THREE.InstancedMesh(mesh.geometry, material, 1);
            if (coloured) many.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(3), 3);
            copy = many;
          } else copy = new (o.constructor as new (g: THREE.BufferGeometry, m: THREE.Material) => THREE.Object3D)(mesh.geometry, material);
          copy.frustumCulled = false;
          return copy;
        };
        for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
          if (!material) continue;
          const key = `${material.uuid}|${o.receiveShadow}|${instanced}|${coloured}|${o.type}`;
          if (!seen.has(key)) {
            seen.add(key);
            const copy = make(material);
            copy.receiveShadow = o.receiveShadow;
            copy.castShadow = o.castShadow;
            out.push(copy);
          }
          if (shadows && o.castShadow && mesh.isMesh) {
            const own = mesh.customDepthMaterial;
            const m = material as THREE.MeshStandardMaterial;
            const alphaTest = material.alphaToCoverage ? 0.5 : material.alphaTest;
            const side = material.shadowSide ?? (vsm ? material.side : flip[material.side]);
            const shadowKey = own
              ? `own|${own.uuid}|${instanced}|${coloured}|${o.type}`
              : `${side}|${!!m.map}|${!!m.alphaMap}|${alphaTest > 0}|${!!m.displacementMap && m.displacementScale !== 0}|${!!m.wireframe}|${instanced}|${coloured}|${o.type}`;
            if (!shadowSeen.has(shadowKey)) {
              shadowSeen.add(shadowKey);
              let depth: THREE.Material;
              if (own) depth = own;
              else {
                const d = new THREE.MeshDepthMaterial();
                d.side = side;
                d.map = m.map ?? null;
                d.alphaMap = m.alphaMap ?? null;
                d.alphaTest = alphaTest;
                d.displacementMap = m.displacementMap ?? null;
                d.displacementScale = m.displacementScale ?? 1;
                d.wireframe = m.wireframe ?? false;
                depth = d;
              }
              shadows.push(make(depth));
            }
          }
        }
      }
      for (const child of o.children) visit(child);
    };
    for (const r of roots) visit(r);
    return out;
  }

  /**
   * Compiles the shadow map's depth shaders ahead, in parallel like the rest. They are compiled as the
   * shadow map draws them, into a target rather than the screen (no tone mapping, linear colour) and with
   * no fog (it is drawn without the scene), or different shaders come out and the real ones are still
   * built in the first frame. The scene's lights stay: they are part of these shaders too.
   */
  private shadowTarget?: THREE.WebGLRenderTarget;
  private compileShadowShaders(standIns: THREE.Object3D[], camera: THREE.Camera): Promise<unknown> {
    const renderer = this.renderer;
    const scene = new THREE.Scene();
    for (const s of standIns) scene.add(s);
    this.shadowTarget ??= new THREE.WebGLRenderTarget(1, 1);
    const was = renderer.getRenderTarget();
    const fog = this.scene.fog;
    renderer.setRenderTarget(this.shadowTarget);
    this.scene.fog = null;
    try {
      // compileAsync sets every shader going at once, before it returns: the target and the fogless sky are
      // only needed until then
      return renderer.compileAsync(scene, camera, this.scene);
    } finally {
      this.scene.fog = fog;
      renderer.setRenderTarget(was);
    }
  }

  private idleShaderTasks: Array<() => Promise<void> | void> = [];
  private idleQueueRunning = false;

  /** True while background idle shader/asset preparation is still running. */
  public get idleWarming(): boolean {
    return this.idleQueueRunning || this.idleShaderTasks.length > 0;
  }

  private enqueueShaderBatches(
    standIns: THREE.Object3D[],
    camera: THREE.Camera,
    targetScene: THREE.Scene,
    batchSize = 6,
    onDone?: () => void
  ): void {
    if (standIns.length === 0) {
      if (onDone) this.idleShaderTasks.push(onDone);
      return;
    }
    for (let i = 0; i < standIns.length; i += batchSize) {
      const slice = standIns.slice(i, i + batchSize);
      const isLast = i + batchSize >= standIns.length;
      this.idleShaderTasks.push(async () => {
        const batch = new THREE.Scene();
        for (const item of slice) batch.add(item);
        await Promise.race([
          this.renderer.compileAsync(batch, camera, targetScene),
          new Promise((r) => setTimeout(r, 800)),
        ]);
        if (isLast && onDone) onDone();
      });
    }
  }

  private enqueueCityRideWarm(cityId: string): void {
    const rideSeen = new Set<string>();
    for (let step = 0; step < 4; step++) {
      this.idleShaderTasks.push(() => {
        const built = this.roadRideExperience.prepareIdleStep(cityId);
        if (!built) return;
        const standIns = this.extractShaderStandIns([built], rideSeen);
        this.enqueueShaderBatches(standIns, this.roadRideExperience.rideCamera, this.scene, 8);
      });
    }
  }

  /**
   * On a phone (Low and Very Low) the rides, the flight and the airport terminal are not built in the background
   * during play: each is one piece of work that cannot be split, measured at 0.5 to 0.7 s on a laptop, so 2 to 3 s
   * frozen on a phone, several times in the first minute, while a new player stands reading the welcome. They are
   * built when first needed instead: the terminal behind its door's fade, the ride and the flight as they start.
   * (The flight's cabin was rebuilt at the start anyway whenever the ticket names a seat.)
   */
  private buildTripsOnDemand = false;

  private startIdleShaderQueue(): void {
    const level = this.graphics?.level;
    this.buildTripsOnDemand = level === 'veryLow' || level === 'low';
    // 1. World Map materials (kept on every level: the first map open must not freeze)
    const mapSeen = new Set<string>();
    const mapStandIns = this.extractShaderStandIns([this.world.worldMap.renderer.group, this.world.routeLine.group], mapSeen);
    this.enqueueShaderBatches(mapStandIns, this.world.worldMap.mapCamera, this.scene, 8);

    // 2. Road Ride assets & shaders ( highway/coach + current city road & vehicles )
    if (this.buildTripsOnDemand) {
      // On a phone only the ride's small pieces (people, a keke, an okada...), one at a time
      const nextRidePiece = (): void => {
        this.idleShaderTasks.push(() => {
          if (this.roadRideExperience.prepareSmallIdleStep()) nextRidePiece();
        });
      };
      nextRidePiece();
    } else {
      const baseRideSeen = new Set<string>();
      const baseRideStandIns = this.extractShaderStandIns([this.roadRideExperience.group], baseRideSeen);
      this.enqueueShaderBatches(baseRideStandIns, this.roadRideExperience.rideCamera, this.scene, 8);
      this.enqueueCityRideWarm(this.world.cityManager.currentCityId);
    }

    // 3. Rooms are not warmed here: on a slow graphics chip a batch of them held the street still for seconds
    // at a time, and against stand-in lights the work was often not even used. Each room is warmed at its
    // own door, behind the fade and with its real lights (InteriorManager, step 7b).

    // 4. Flight experience assets & shaders
    const flightSeen = new Set<string>();
    for (let step = 0; step < (this.buildTripsOnDemand ? 0 : 3); step++) {
      this.idleShaderTasks.push(() => {
        const built = this.flightExperience.prepareIdleStep();
        if (!built) return;
        const standIns = this.extractShaderStandIns([built], flightSeen);
        this.enqueueShaderBatches(standIns, this.flightExperience.flightCamera, this.flightExperience.scene, 8);
      });
    }

    // 5. Staggered sidewalk crowd & deferred expressway chunks (built incrementally after playable)
    const scheduleDeferredCrowd = (): void => {
      this.idleShaderTasks.push(() => {
        if (this.world.npcs.prepareIdleStep(3)) scheduleDeferredCrowd();
      });
    };
    scheduleDeferredCrowd();

    const scheduleDeferredExpressway = (): void => {
      this.idleShaderTasks.push(() => {
        // On a phone only the road round the player: the rest is built as they come to it (it was all of the
        // road ahead of time, about 230 MB that most of a visit never looks at)
        if (this.world.expressway.prepareIdleStep(this.buildTripsOnDemand ? 1000 : Infinity)) scheduleDeferredExpressway();
      });
    };
    scheduleDeferredExpressway();

    // The cars in Murtala Muhammed's car parks: made a model at a time once the game can be played
    const airportCars = (): void => {
      if (stepLaterAirportCars()) this.idleShaderTasks.push(airportCars);
    };
    this.idleShaderTasks.push(airportCars);

    // The airport's terminal and the rooms built on demand (hospital, bank, buka and the rest): built one
    // at a time once the game can be played, before anyone goes in (or on the way in, behind the fade)
    if (!this.buildTripsOnDemand) {
      const buildRoom = (): void => {
        if (this.world.interiorManager.prepareIdleStep()) this.idleShaderTasks.push(buildRoom);
      };
      this.idleShaderTasks.push(buildRoom);
    }

    this.scheduleNextIdleShaderStep();
  }

  private scheduleNextIdleShaderStep(): void {
    if (this.idleQueueRunning || this.idleShaderTasks.length === 0) return;
    this.idleQueueRunning = true;
    setTimeout(() => void this.runNextIdleShaderStep(), 20);
  }

  private async runNextIdleShaderStep(): Promise<void> {
    if (this.idleShaderTasks.length === 0) {
      this.idleQueueRunning = false;
      return;
    }
    // Pause background preparation whenever gameplay is actively moving, driving, or transitioning
    const busy =
      this.warming ||
      this.player.isDriving ||
      this.player.isMoving ||
      this.world.interiorManager.busy ||
      // On a phone nothing of the street is built while its player is indoors: at home every stop on the way to
      // the fridge set it going again, and the next touch waited for it
      (this.buildTripsOnDemand && this.world.interiorManager.isPlayerInside()) ||
      this.flightExperience.isActive ||
      this.roadRideExperience.isActive ||
      this.world.worldMap.isActive;
    if (busy) {
      setTimeout(() => void this.runNextIdleShaderStep(), 100);
      return;
    }
    const task = this.idleShaderTasks.shift();
    try {
      if (task) await task();
    } catch (err) {
      console.warn('[idle-shaders] step skipped:', err);
    }
    if (this.idleShaderTasks.length > 0) {
      // (on a phone a few frames are drawn between one piece and the next, so a touch is answered)
      setTimeout(() => void this.runNextIdleShaderStep(), this.buildTripsOnDemand ? 120 : 15);
    } else {
      this.idleQueueRunning = false;
    }
  }

  /** The district a point of a city is in, or the nearest one */
  private districtAt(city: string, x: number, z: number): { id: string; name: string } {
    const districts: Record<string, typeof LAGOS_DISTRICTS> = { lagos: LAGOS_DISTRICTS, abuja: ABUJA_DISTRICTS, port_harcourt: PH_DISTRICTS };
    const list = districts[city] ?? LAGOS_DISTRICTS;
    const inside = list.find((d) => x >= d.bounds.minX && x <= d.bounds.maxX && z >= d.bounds.minZ && z <= d.bounds.maxZ);
    const district = inside ?? [...list].sort((a, b) => Math.hypot(a.center.x - x, a.center.z - z) - Math.hypot(b.center.x - x, b.center.z - z))[0];
    return { id: district.id, name: district.name };
  }

  /**
   * NEPA (src/life/Grid.ts): every area has light by its band's plan. The street the player is on
   * follows its area's; the home runs on NEPA, or the inverter or generator in it, or nothing
   * (src/housing/HomePower.ts); the clock pill shows which.
   */
  private connectPower(): void {
    const sky = this.world.skyEnvironment;
    // Opening days follow the game's calendar (src/destinations/Hours.ts)
    hoursCalendar.weekday = () => new Date(2026, 9, 7 + sky.day).getDay();
    const power = HomePower.get();
    power.clock = () => ({ day: sky.day, hour: sky.currentHour });
    power.homeId = () => this.currentHome();
    // The room and the clock pill change the moment the home's power does
    power.subscribe(() => this.showLight());
    power.where = () => {
      const id = this.currentHome();
      if (this.isPlotHome(id)) {
        const plot = this.land.plot(id);
        if (!plot) return null;
        const area = this.districtAt(plot.city, (plot.rect.minX + plot.rect.maxX) / 2, (plot.rect.minZ + plot.rect.maxZ) / 2).id;
        return { area, city: plot.city, own: Grid.bandOf(area, plot.city) === 'own' };
      }
      const home = this.homeProperty();
      if (!home) return null;
      const area = Grid.homeArea(home.districtId, home.location ?? '');
      // An estate that makes its own power says so on its particulars
      const own = Grid.bandOf(area, home.cityId) === 'own' || /zero power cuts|24\/7 microgrid|24\/7 .*power|full solar array/i.test((home.features ?? []).join(' '));
      // A rented room or self-contain: the compound's landlord runs a generator in the evening
      const compound = home.status === 'rented' && ['room', 'self_contain', 'selfcon', 'studio'].includes(String(home.type));
      return { area, city: home.cityId, own, compound };
    };
    // A business without a generator or solar loses half of what it would take while its area has no light
    BackendService.powerShare = (biz, hours) => {
      if (biz.upgrades.some((u) => u.purchased && /^upg_(solar|gen|coldchain)$/.test(u.id))) return 1;
      const city = biz.cityId ?? 'lagos';
      const at = biz.districtId ? null : this.world.interactiveObjects.find((o) => o.id === biz.buildingId)?.interactionPoint;
      const area = biz.districtId ?? (at ? this.districtAt(city, at.x, at.z).id : null);
      if (!area) return 1;
      const now = sky.day * 24 + sky.currentHour;
      const steps = Math.max(1, Math.ceil(hours));
      let lit = 0;
      for (let i = 0; i < steps; i++) {
        const t = now - (i * Math.max(hours, 1e-6)) / steps;
        const day = Math.floor(t / 24);
        if (Grid.hasLight(area, day, t - day * 24, city)) lit += 1;
      }
      return 0.5 + 0.5 * (lit / steps);
    };
    // A passenger's fare, online, is paid by the server for the stop the vehicle stands at
    const online = OnlineAccount.get();
    if (online) {
      DrivableVehicle.payFare = (stop, type, _fare, what) => {
        void online.request('/work/fare', { stop, vehicle: type, idem: `fare:${online.id ?? 'x'}:${Date.now()}` }).then((paid) => {
          const backend = BackendService.getInstance();
          if (!paid?.ok) {
            if (paid?.wallet) backend.applyServerWallet(paid.wallet);
            showGameToast(`The fare did not go through: ${paid?.reason ?? 'the server did not answer'}`, 'warning', 3500);
            return;
          }
          backend.settledByServer(() => backend.processTransaction({ type: 'JOB_SALARY', amount: paid.pay, description: what, source: 'wallet' }));
          if (paid.wallet) backend.applyServerWallet(paid.wallet);
        });
      };
    }
    LagosStreetLifeSystem.getInstance().lightHere = () => {
      if (this.world.interiorManager.isPlayerInside()) return null;
      const city = this.world.cityManager.currentCityId;
      const p = this.player.position;
      const district = this.districtAt(city, p.x, p.z);
      return { area: district.id, name: Grid.areaName(district.id), light: Grid.hasLight(district.id, sky.day, sky.currentHour, city) };
    };
  }

  /** The clock pill's light: NEPA where the player is, or what the home is running on */
  private showLight(): void {
    const el = document.getElementById('hud-light-icon');
    if (!el) return;
    const inside = this.world.interiorManager.currentInterior?.type === 'residence';
    let icon = '💡';
    let title = '';
    let blackout = false;
    if (inside) {
      const supply = HomePower.get().supply();
      icon = supply.source === 'none' ? '🕯️' : supply.source === 'inverter' ? '🔋' : supply.source === 'tiger' || supply.source === 'mikano' || supply.source === 'compound' ? '⛽' : '💡';
      title = HomePower.get().describe();
      blackout = supply.source === 'none';
    } else {
      const here = LagosStreetLifeSystem.getInstance().lightHere?.();
      if (here) {
        icon = here.light ? '💡' : '🕯️';
        const city = this.world.cityManager.currentCityId;
        const next = Grid.nextChange(here.area, this.world.skyEnvironment.day, this.world.skyEnvironment.currentHour, city);
        title = `${here.name}: ${Grid.bandWords(here.area, city)}. ${here.light ? 'NEPA has light' : 'No NEPA light'}${next ? ` until about ${Grid.hourWords(next.hour)}` : ''}.`;
      }
    }
    this.world.skyEnvironment.indoorBlackout = blackout;
    if (el.textContent !== icon) el.textContent = icon;
    if (el.title !== title) el.title = title;
    el.dataset.light = icon === '🕯️' ? 'off' : 'on';
  }

  /**
   * The police (src/life/Police.ts): stopped at the checkpoint with no papers, or caught after
   * speeding through it, the player is driven to the Area Command and locked in its cell for real
   * minutes. The cell's card offers bail, an envelope, or waiting; anyone online can pay the bail
   * from their Bank. The record it leaves keeps the vetting employers' doors shut.
   */
  private connectPolice(): void {
    const police = Police.get();
    const rooms = this.world.interiorManager;
    InteriorManager.holdIn = () => {
      const held = police.custody();
      if (held && rooms.currentInterior?.type === 'police') return `🔒 The cell is locked: ${this.timeLeft(held)} left, or bail of ₦${held.bail.toLocaleString()} (the cell's card).`;
      // On a shift: nobody walks out till it is done, unless they tell the one in charge
      const onCareer = CareerShift.lock();
      if (onCareer) return onCareer;
      const shift = Shifts.current;
      if (shift && rooms.isPlayerInside()) return `🦺 You are on shift (${shift.done} of ${shift.total} done). Finish it, or tell ${shift.boss} you are ending it.`;
      return null;
    };
    // The work clothes go on for a shift and come off when it ends
    Shifts.dress = (trade) => this.player.wearUniform(trade ? uniformFor(trade) : null);
    CareerShift.hooks = {
      backend: BackendService.getInstance(),
      interiorId: () => this.world.interiorManager.currentInterior?.id ?? null,
      street: () => (this.world.interiorManager.isPlayerInside() ? null : { x: this.player.position.x, z: this.player.position.z }),
      dress: (trade) => this.player.wearUniform(trade ? uniformFor(trade) : null),
      pose: (arms) => { this.player.actor.pose = { ...this.player.actor.pose, arms }; },
      still: () => !this.player.isMoving && !this.player.actor.busy,
      go: (post, name) => {
        // Every career post is in Lagos. From another city the way there is a flight or a coach.
        if (this.world.cityManager.currentCityId !== 'lagos') {
          this.flyInstead('lagos');
          return;
        }
        if (post.go) PlaceOpeners.open(`ride:roadside-${post.go}`);
        else if (post.outdoor) this.hud.onRideTo?.(new THREE.Vector3(post.outdoor.x, 0, post.outdoor.z), name, 1500);
      },
    };
    // Sent from the phone to work somewhere: on arrival, straight to whoever is in charge there
    InteriorManager.entered = (interiorId) => {
      const want = Shifts.arriving;
      if (!want) return;
      const key = WORKPLACE[want];
      // (the airport's work is in its own hall, not a roadside room)
      if (!key || (interiorId !== `interior_place_${key}` && !(key === 'mmia-terminal' && interiorId === 'interior_airport'))) return;
      Shifts.arriving = null;
      setTimeout(() => this.hud.runPlaceAction(`work_${key}_hire_${want}`), 700);
    };
    Employment.refusal = (employer) => police.refuses(employer.trade);
    police.onArrested = (custody, offence) => void this.takeToCell(custody, offence, false);
    police.onReleased = (why, by) => this.letOut(why, by);
    police.subscribe(() => this.showCustody());
    this.hud.onNoPapers = () => {
      void police.arrest('no-papers');
      return true;
    };
    this.hud.onCellCard = () => {
      const held = police.custody();
      if (!held) return false;
      this.hud.showDialogueModal({
        speakerName: 'Sgt. Danladi',
        speakerRole: 'Desk sergeant, Area Command',
        speakerAvatar: '🔒',
        dialogueText: `"${OFFENCES[held.offence]?.name ?? 'You know what you did'}. You will sit here ${this.timeLeft(held)} more, unless your bail of ₦${held.bail.toLocaleString()} is paid. Anyone can pay it for you."`,
        choices: [
          {
            id: 'cell_pay_bail',
            label: `Pay my bail · ₦${held.bail.toLocaleString()}`,
            badge: 'Bank, then cash',
            onSelect: () => {
              void police.payBail().then((paid) => { if (!paid.ok) showGameToast(paid.message, 'warning', 4500); });
            },
          },
          {
            id: 'cell_bribe',
            label: `Push ₦${BRIBE.toLocaleString()} through the bars`,
            badge: 'He may take it, or charge you',
            onSelect: () => {
              void police.bribe().then((tried) => showGameToast(tried.message, tried.ok && tried.taken ? 'success' : 'warning', 6000));
            },
          },
          { id: 'cell_wait', label: 'Sit and wait it out', badge: this.timeLeft(held), onSelect: () => undefined },
        ],
      });
      return true;
    };
    const online = OnlineAccount.get();
    const backInCell = () => {
      const held = police.custody();
      if (held) void this.takeToCell(held, held.offence, true);
    };
    if (online) void online.ready.then(() => police.sync()).then(backInCell);
    else backInCell();
  }

  private timeLeft(held: Custody): string {
    const s = Math.max(0, Math.ceil((held.until - Date.now()) / 1000));
    return s >= 60 ? `${Math.ceil(s / 60)} min` : `${s} s`;
  }

  /** Into the van and the cell. Back after a reload, the player is simply in the cell again. */
  private async takeToCell(custody: Custody, offence: string, back: boolean): Promise<void> {
    const rooms = this.world.interiorManager;
    const city = this.world.cityManager.currentCityId;
    const station = city === 'abuja' ? 'roadside-abuja-police' : city === 'port_harcourt' ? 'roadside-ph-police' : 'police';
    const stationName = city === 'abuja' ? 'FCT Police Command' : city === 'port_harcourt' ? 'Rivers State Police Command' : 'Area Command';
    if (!back) {
      this.hud.showDialogueModal({
        speakerName: 'Inspector Danjuma',
        speakerRole: `${stationName} joint patrol`,
        speakerAvatar: '🚔',
        soundType: 'general',
        dialogueText: `"You are under arrest for ${(OFFENCES[offence]?.name ?? 'an offence').toLowerCase()}. Into the van." ${this.timeLeft(custody)} in the cell at ${stationName}, or bail of ₦${custody.bail.toLocaleString()}.`,
      });
    }
    if (this.player.isDriving) this.exitVehicle();
    const here = rooms.currentInterior;
    const inThisStation = city === 'lagos' ? here?.type === 'police' : here?.id === `interior_place_${station.replace('roadside-', '')}` || here?.streetBuildingId === station;
    if (!inThisStation) {
      if (here) await rooms.exitCurrentInterior(this.player, this.cameraManager, this.hud, this.world);
      await rooms.enterInterior(station, this.player, this.cameraManager, this.hud, this.world);
    }
    const origin = rooms.currentInterior?.interiorOrigin;
    if (origin) {
      this.player.stopMoving();
      // Lagos Area Command keeps its cell. The other stations use a holding bench inside their own room.
      const cell = rooms.currentInterior?.type === 'police' ? { x: 6, z: -5.4 } : { x: 4, z: -4 };
      this.player.mesh.position.set(origin.x + cell.x, 0, origin.z + cell.z);
    }
    this.showCustody();
  }

  private letOut(why: 'served' | 'bail' | 'bribe' | 'bailed', by?: string): void {
    const rooms = this.world.interiorManager;
    const said = why === 'served'
      ? 'Time served. The sergeant unlocks the cell: "You are free to go. Stay out of trouble."'
      : why === 'bail'
        ? 'Bail paid. The sergeant unlocks the cell and hands back your things.'
        : why === 'bribe'
          ? 'The officer pockets the envelope and leaves the cell door open.'
          : `${by ?? 'Someone'} paid your bail. The cell door opens.`;
    showGameToast(`🔓 ${said}`, 'success', 6000);
    const origin = rooms.currentInterior?.interiorOrigin;
    if (rooms.currentInterior?.type === 'police' && origin) {
      this.player.stopMoving();
      this.player.mesh.position.set(origin.x, 0, origin.z + 5.5);
    }
    this.showCustody();
  }

  /** The strip across the top while the player is in the cell: time left and bail */
  private showCustody(): void {
    const held = Police.get().custody();
    let el = document.getElementById('custody-banner');
    if (!held) {
      el?.remove();
      return;
    }
    if (!el) {
      el = document.createElement('div');
      el.id = 'custody-banner';
      el.className = 'custody-banner';
      el.setAttribute('role', 'status');
      document.body.appendChild(el);
    }
    const city = this.world.cityManager.currentCityId;
    const stationName = city === 'abuja' ? 'FCT Police Command' : city === 'port_harcourt' ? 'Rivers State Police Command' : 'Area Command';
    const text = `🚔 In the cell at ${stationName} · ${this.timeLeft(held)} left · bail ₦${held.bail.toLocaleString()}`;
    if (el.textContent !== text) el.textContent = text;
  }

  /** Driving through the checkpoint at over 40 km/h: half the time a patrol van comes after the player */
  private checkpointPassAt = 0;
  private checkpointWarnedAt = 0;
  /** The Eko Rides trip the server has started, to be paid at the drop-off */
  private rideOnServer: string | null = null;
  /** Which city's kiosks are already on the street, so they are not rebuilt every frame */
  private kioskStamp = '';
  private watchCheckpoint(): void {
    if (this.story?.playing || !this.player.isDriving || Police.get().custody() || this.world.cityManager.currentCityId !== 'lagos') return;
    const point = this.world.interactiveObjects.find((o) => o.id === 'street-checkpoint')?.interactionPoint;
    if (!point) return;
    const p = this.player.position;
    const away = Math.hypot(p.x - point.x, p.z - point.z);
    const speed = Math.abs(this.player.currentVehicle?.currentSpeed ?? 0);
    // Through at up to 40 km/h is a wave-through. Faster than that the driver is told while there is still road to slow down in.
    const LIMIT = 40 / 3.6;
    if (Date.now() - this.checkpointPassAt < 120_000) return;
    if (away > 18) {
      if (away < 110 && speed > LIMIT && Date.now() - this.checkpointWarnedAt > 45_000) {
        this.checkpointWarnedAt = Date.now();
        showGameToast('🚧 Police checkpoint ahead. Slow to 40 km/h or they come after you.', 'warning', 4000);
      }
      return;
    }
    if (speed <= LIMIT) return;
    this.checkpointPassAt = Date.now();
    if (Math.random() < 0.5) {
      showGameToast('🚨 You ran the checkpoint. A patrol van pulls out behind you, siren going...', 'warning', 3500);
      setTimeout(() => void Police.get().arrest('ran-checkpoint'), 2500);
    } else {
      showGameToast('💨 You sped through the checkpoint. Nobody came after you, this time.', 'info', 3500);
    }
  }

  /**
   * Land that rises in value with the calendar, and omo-onile: in the neighbourhoods they work, a
   * family comes to the site before the first block and asks a foundation levy. Pay it, or report
   * them to the state's task force on land grabbers (they are run off, or come back asking double).
   */
  private connectLandLife(): void {
    Land.today = () => this.world.skyEnvironment.day;
    BuildBar.onLevy = (plot, cost, levy, again) => {
      this.hud.showDialogueModal({
        speakerName: `Chief of the ${levy.family} family`,
        speakerRole: `Omo-onile, ${plot.neighbourhood}`,
        speakerAvatar: '🪧',
        soundType: 'general',
        dialogueText: `Three men in agbada walk onto ${plot.name}: "This land is the ${levy.family} family's. Before you lay one block here, the foundation levy: ₦${levy.amount.toLocaleString()}.${levy.doubled ? ' You sent the task force after us. It is double now.' : ''}"`,
        choices: [
          {
            id: 'levy_pay',
            label: `Pay the levy · ₦${levy.amount.toLocaleString()}`,
            badge: 'Bank, then cash',
            onSelect: () => {
              const paid = this.land.payLevy(plot.id, cost);
              if (!paid.ok) return showGameToast(paid.reason ?? 'Not paid.', 'warning', 4500);
              showGameToast(`The ${levy.family} family take the money and go. Nobody will trouble this site again.`, 'success', 4500);
              again();
            },
          },
          {
            id: 'levy_report',
            label: 'Report them to the task force',
            badge: 'Lagos State Properties Protection Law',
            onSelect: () => {
              const told = this.land.reportLevy(plot.id, Math.random, cost);
              if (told.chased) {
                showGameToast('The task force come with a van. The family are run off the site and you can build in peace.', 'success', 5500);
                again();
              } else {
                showGameToast(`The family come back the next morning, more of them: the levy is ₦${(told.levy?.amount ?? levy.amount * 2).toLocaleString()} now.`, 'warning', 5500);
              }
            },
          },
          { id: 'levy_leave', label: 'Not now', onSelect: () => undefined },
        ],
      });
    };
  }

  /** Land plots, what stands on them, and the market they are traded in. */
  private connectLand(): void {
    const zones = new Map<string, ReturnType<typeof zonesFor>>();
    const near = new Map<string, Rect[]>();
    this.land.connect({
      districtAt: (city, x, z) => this.districtAt(city, x, z),
      zones: (city) => {
        if (!zones.has(city)) zones.set(city, zonesFor(city));
        return zones.get(city)!;
      },
      // What already stands beside a plot does not change, so it is worked out once for each plot
      buildingsNear: (city, rect) => {
        const key = `${city}:${rect.minX},${rect.minZ}`;
        let found = near.get(key);
        if (!found) {
          const around = grow(rect, 4);
          found = this.standingIn(city).filter((thing) => thing.structure && intersection(around, thing) && !intersection(rect, thing));
          near.set(key, found);
        }
        return found;
      },
    });

    this.plotWorld = new PlotWorld();
    this.scene.add(this.plotWorld.group);
    // No car is parked across a way in: the front of every plot (its gate and driveway, built on or
    // not), and every door and gate in the street (an estate home's, a shop's, a building's)
    const waysIn = [
      ...this.land.plots('lagos').map((plot) => frontOf(plot)),
      ...this.world.interactiveObjects.filter((o) => o.interactionPoint).map((o) => o.interactionPoint),
    ];
    this.world.trafficSpawner.clearParkingAt(waysIn);
    // Lagos plots come and go with the rest of Lagos; the other cities' plots are shown when the player is there
    const lagos = this.plotWorld.of('lagos');
    if (lagos.group) this.world.cityManager.addToLagos(lagos.group, lagos.cards);
    this.world.cityManager.onCityChanged = (city) => {
      this.plotWorld.showCity(city);
      // The player's vehicles parked here, if the city has only now been built
      this.ownedVehicles?.sync();
      for (const card of this.plotWorld.of(city as PlotCity).cards) {
        if (!this.world.interactiveObjects.includes(card)) this.world.interactiveObjects.push(card);
      }
      this.buildBar?.close();
    };
    this.plotWorld.showCity(this.world.cityManager.currentCityId);
    this.world.builtByPlayers.push(() => this.plotWorld.obstructions('lagos'));
    this.plotWorld.onGateChanged = () => {
      this.solidsByCity.clear();
      this.waysByCity.clear();
      this.kerbsByCity.clear();
    };
    BackendService.getInstance().addHomeCheck(() => this.land.hasHome());

    this.buildBar = new BuildBar(this.plotWorld);
    // While a building is being placed, a click on the plot moves it there instead of walking there
    this.input.onGroundClick = (point) => this.buildBar.moveTo(point.x, point.z);
    this.hud.onPlotAction = (plotId) => this.hud.phoneModal.openApp('land', `plot:${plotId}`);

    // Furnishing the home: a piece is put down where the player chooses, starting in front of them
    const decor = HouseDecorationSystem.getInstance();
    const home = this.world.interiorManager.residence;
    this.furnishBar = new FurnishBar();
    // A two-storey home: the floor button, and the walk up or down the stairs it asks for
    this.storeyButton = new StoreyButton();
    this.storeyButton.onGo = (storey) => {
      if (!home.goStorey(storey)) this.hud.showNotification('Finish what you are doing first.');
    };
    ResidentialInterior.onStorey = (storey, storeys) => {
      this.storeyButton.show(storey, storeys);
      // The bar of things to do: what is on this floor
      this.placeCard?.refreshIfShown();
    };
    decor.startAt = () => {
      const facing = this.player.mesh.rotation.y;
      return { x: this.player.position.x - home.group.position.x + Math.sin(facing) * 1.8, z: this.player.position.z - home.group.position.z + Math.cos(facing) * 1.8 };
    };
    this.input.onFloorClick = (point) =>
      this.world.interiorManager.currentInterior?.type === 'residence' && decor.moveTo(point.x - home.group.position.x, point.z - home.group.position.z);
    // What is on television is what is going on in the city
    Television.match = this.world.landmarks.stadium.match;
    Television.matchOn = () => this.world.landmarks.stadium.status?.().open === true;
    Television.clock = () => ({ day: this.world.skyEnvironment.day, hour: this.world.skyEnvironment.currentHour });
    // Otherwise the football channel has the league match on, the same one the betting app follows
    Television.league = () => {
      const now = Bets.get().now();
      if (now.match && now.phase === 'live') return { match: now.match.sim, line: '' };
      const next = leagueFixture(now.fixture.slot + 1);
      const wait = Math.max(0, Math.ceil((next.kickoff - Date.now()) / 1000));
      return { match: null, line: `League: ${next.home.name} v ${next.away.name} in ${Math.floor(wait / 60)}:${String(wait % 60).padStart(2, '0')}` };
    };
    // Bets placed earlier are paid at full time even before the phone is opened
    Bets.tell = (text) => showGameToast(text, 'success', 5200);
    Bets.get();
    // Billboards rented on Eko Ads go up on the expressway's boards
    Adverts.get();

    // Buildings, stalls, benches and poles are solid to someone on foot and to a vehicle being driven
    this.player.solids = () => this.solidsHere();
    // Living-city walkers steer around every solid (stalls, benches, poles and walls) via the Solids grid
    this.world.cityPopulation.solids = () => this.solidsHere();
    // Broad Street patrol NPCs use the same Solids so they slide along walls and props
    this.world.npcs.solids = () => this.solidsHere();
    this.player.wayfinder = (fromX, fromZ, toX, toZ) => this.wayOn(fromX, fromZ, toX, toZ);
    this.player.footbridge = () => this.world.cityManager.currentCityId === 'lagos';
    this.player.pavements = () => this.world.cityManager.currentCityId === 'lagos' && !this.world.interiorManager.isPlayerInside() && !this.world.interiorManager.busy;
    // Cars and bikes stand on Lagos's pavements and forecourts too (the other cities' ground is level)
    DrivableVehicle.ground = (x, z, y) => {
      const city = this.world.cityManager.currentCityId;
      return Math.max(city === 'lagos' ? groundAt(x, z) : 0, Decks.surfaceAt(city, x, z, y));
    };
    // Ramps and decks (the airport's departures road, the car parks' floors): driven up, held on
    DrivableVehicle.decks = {
      up: (x, z, y) => Decks.up(this.world.cityManager.currentCityId, x, z, y),
      canGo: (x, z, y) => Decks.canGo(this.world.cityManager.currentCityId, x, z, y),
    };
    // People and vehicles take up room: nobody walks or drives through them
    const onLagosStreet = () => this.world.cityManager.currentCityId === 'lagos' && !this.world.interiorManager.isPlayerInside() && !this.world.interiorManager.busy;
    const inTheStreet = () => !this.world.interiorManager.isPlayerInside() && !this.world.interiorManager.busy;
    Bodies.add({
      people: (x, z, range, out) => {
        out.length = 0;
        // In Abuja and Port Harcourt, their own people on their own pavements
        if (!onLagosStreet()) {
          if (inTheStreet()) this.world.cityManager.lifeHere()?.people(x, z, range, out);
          return;
        }
        this.world.cityPopulation.people(x, z, range, out);
        for (const npc of this.world.npcs.getPedestrianPositions()) {
          if (Math.abs(npc.x - x) <= range && Math.abs(npc.z - z) <= range) out.push({ x: npc.x, z: npc.z, r: 0.3 });
        }
      },
      cars: (x, z, range, out) => {
        if (onLagosStreet()) this.world.trafficSpawner.cars(x, z, range, out);
        else if (inTheStreet()) this.world.cityManager.lifeHere()?.cars(x, z, range, out);
        if (inTheStreet()) this.world.vehicles.cars(x, z, range, out, this.world.cityManager.currentCityId);
      },
    });
    DrivableVehicle.solids = () => this.solidsHere();
    DrivableVehicle.kerbs = () => this.kerbsHere();
    // A crash hurts the driver: health goes, and they are told where to be seen to
    DrivableVehicle.onKnock = (blow) => {
      this.cameraManager.shake(blow);
      this.story?.running?.onKnock?.(blow);
    };
    this.scene.add(DrivableVehicle.marks.group);
    TyreMarks.night = () => DrivableVehicle.night();
    DrivableVehicle.onSlide = (metres) => showGameToast(`🔥 Clean drift: ${metres} m!${metres > 60 ? ' You sabi drive.' : ''}`, 'success', 2200);
    DrivableVehicle.onDriverHurt = (by, blow) => {
      // (the story's knocks are the story's: they cost its passengers' nerves, not the player's health)
      if (this.story?.playing) return;
      const be = BackendService.getInstance();
      be.modifyNeed('health', -by);
      const left = Math.round(be.getData().stats.health);
      showGameToast(blow > 0.6
        ? `🤕 You are hurt badly: your chest hit the wheel (health ${left}%). Get to LASUTH, or at least the pharmacy.`
        : `🤕 The knock shook you (health ${left}%). A pharmacist can see to the bruises.`, 'warning', 5200);
    };
    // Someone knocked down by the player's car: thrown, the street's crowd round them, the ambulance, the police
    const accidents = new RoadAccidents({
      crowd: () => {
        if (this.world.interiorManager.isPlayerInside() || this.world.interiorManager.busy) return null;
        const lagos = this.world.cityManager.currentCityId === 'lagos';
        const crowd = lagos ? this.world.cityPopulation : this.world.cityManager.lifeHere()?.crowd ?? null;
        // Where the people stand: Lagos's own pavements; elsewhere the road, or the pavement's height
        if (crowd && !crowd.groundAt) crowd.groundAt = lagos ? groundAt : (x, z) => (DrivableVehicle.onRoad?.(x, z) ? 0 : null);
        return crowd;
      },
      player: () => this.player.position,
      driving: () => {
        const v = this.player.isDriving ? this.player.currentVehicle : null;
        return v ? { x: v.mesh.position.x, z: v.mesh.position.z, yaw: v.mesh.rotation.y } : null;
      },
      canDrive: (x, z) => (DrivableVehicle.onRoad?.(x, z) ?? true) && !(this.solidsHere()?.at(x, z, 1.1) ?? false) && !this.onMedian(x, z),
      roads: () => DrivableVehicle.roads?.() ?? null,
      divided: () => this.barrier(),
      night: () => DrivableVehicle.night(),
      hospitals: () => this.world.interactiveObjects.filter((o) => /^(hospital|healthcare)/i.test(o.category)).map((o) => ({ name: o.name, x: o.interactionPoint.x, z: o.interactionPoint.z })),
      ground: (x, z) => DrivableVehicle.ground?.(x, z, 0) ?? 0,
      toast: (text, kind, ms) => showGameToast(text, kind, ms),
      ask: (o) => this.hud.showDialogueModal({ speakerName: o.who, speakerRole: o.role, speakerAvatar: o.avatar, dialogueText: o.text, choices: o.choices, scene: true, soundType: 'medical' }),
      pay: (amount, what, type) => BackendService.getInstance().pay(amount, what, type),
      cred: (by) => BackendService.getInstance().addStreetCred(by),
      siren: (level) => SoundEngine.getInstance().playSiren(level),
      thud: () => SoundEngine.getInstance().playThud(),
      arrest: (offence) => Police.get().arrest(offence).then((held) => !!held),
    });
    this.accidents = accidents;
    this.scene.add(accidents.group);
    DrivableVehicle.onPersonHit = (car, box, speed) => !this.story?.playing && car === this.player.currentVehicle && accidents.hit(box, speed, car.mesh.position.y);
    // The mechanic fixes the car the player last drove, if it is hurt and not far off
    this.hud.carRepair = () => {
      const car = this.player.currentVehicle ?? this.lastDriven;
      const damage = car?.damage;
      if (!car || !damage?.damaged || car.mesh.position.distanceTo(this.player.position) > 60) return null;
      const work = [
        damage.bonnetOff ? 'a new bonnet' : null,
        damage.faces.front > 0.32 || damage.faces.rear > 0.32 ? 'new lamps' : null,
        'the dents beaten out',
        'a respray where it was scratched',
        damage.health < 0.55 ? 'the engine put right' : null,
      ].filter(Boolean).join(', ');
      return { car: car.name, cost: damage.repairCost, work, fix: () => { damage.repair(); car.hazards = false; this.ownedVehicles?.mended(car); } };
    };
    // Headlights and tail lights from dusk to dawn
    DrivableVehicle.night = () => { const h = this.world.skyEnvironment.currentHour; return h >= 18.5 || h < 6.3; };
    // The lagoon and the sea: a car is kept out, and one that gets in anyway sinks and its driver swims out
    DrivableVehicle.water = (x, z) => this.world.cityManager.currentCityId === 'lagos' && !this.world.interiorManager.isPlayerInside() && onWater(x, z);
    DrivableVehicle.onSunk = (car, land) => {
      if (this.player.currentVehicle === car) this.exitVehicle();
      this.player.mesh.position.set(land.x, groundAt(land.x, land.z), land.z);
      // Towed out by the recovery truck and left at the water's edge, beside the driver
      car.mesh.position.set(land.x + 2.5, 0, land.z);
      const fee = 20_000;
      const paid = BackendService.getInstance().spendCash(fee, 'Car recovered from the lagoon');
      showGameToast(paid
        ? `🌊 You climbed out and swam to the bank, soaked. The recovery truck pulled the car out: ₦${fee.toLocaleString()}.`
        : '🌊 You climbed out and swam to the bank, soaked. The recovery truck pulled the car out; you owe them.', 'warning', 6000);
    };
    // Jets and yachts: bought here, standing at the airfield and the marina, flown and sailed from there
    const fleet = Fleet.get();
    const fleetSheet = new FleetSheet();
    this.fleetSheet = fleetSheet;
    const roadside = this.world.expressway.roadside;
    roadside.hooks = {
      openApp: (app) => this.hud.phoneModal.openApp(app),
      openFleet: (kind) => fleetSheet.open(kind),
      mine: (kind) => fleet.mine(kind).map((c) => ({ uid: c.uid, label: c.name })),
      // From inside the yacht club or the terminal: out of the room first, then away
      fly: (uid, city) => this.outThen(() => this.flyJetFrom(uid, city as CityId)),
      cruise: (uid) => this.outThen(() => this.cruise(uid)),
      openPump: (station) => this.hud.onOpenPump?.(station),
      openStateHouse: (mode) => this.stateHouse.open(mode),
    };
    const showFleet = () => {
      const craft = (kind: 'jet' | 'yacht') => fleet.mine(kind).map((c) => ({ uid: c.uid, modelId: c.modelId, length: fleetModel(c.modelId)!.length, paint: fleetColour(c.colour), name: c.name }));
      roadside.showFleet(craft('jet'), craft('yacht'));
    };
    fleet.onChange(showFleet);
    showFleet();

    // Today: three hustles a day, the streak, the life ladder, the album and the season
    this.setUpLife();
    // The drop-down under the top bar: time, needs, money, and a tap to everything else
    new TopMenu({
      openToday: () => this.today.open('today'),
      today: () => { const h = Hustles.get(); return `🔥 ${h.streak}-day streak · ${h.doneToday}/3 done · ${Ladder.get().current.area}`; },
      clock: () => document.getElementById('hud-clock-val')?.textContent ?? '',
      city: () => document.getElementById('hud-loc-name')?.textContent ?? 'Lagos',
      openQuests: () => this.hud.questModal.open(),
      openMusic: () => this.hud.onOpenMusic?.(),
      openFleet: () => fleetSheet.open('mine'),
      openApp: (app) => this.hud.phoneModal.openApp(app),
      openMap: () => document.getElementById('nav-btn-map')?.click(),
      goTo: () => this.goTo.open(),
      cashMachine: () => this.hud.goToCashMachine(),
      musicPlaying: () => SoundEngine.getInstance().isRadioActive(),
      openStateHouse: () => this.stateHouse.open('view'),
      governor: () => this.politics.holder('governor')?.name ?? null,
    });
    // Pictures for the catalogue and for the jets and yachts come from one small renderer
    const furniture = (key: string) => HouseDecorationSystem.getInstance().createFurniture3DMesh(key);
    FurnitureThumbs.build = (key) => {
      if (!key.startsWith('fleet:')) return furniture(key);
      const [, id, colour] = key.split(':');
      const model = fleetModel(id)!;
      return model.kind === 'jet' ? buildJet(id, fleetColour(colour), 'NAIJA ONE', { stair: false, paintRows: 1024 }) : buildYacht(model.length, fleetColour(colour), 'NAIJA ONE');
    };
    // Only buildings and walls bring the chase camera in: passing a lamp post or a kiosk does not make it jump
    this.cameraManager.blocked = (x, z) => this.solidsHere()?.wallAt(x, z, 0.4) ?? false;
    this.cameraManager.insideBlocked = (x, z, low) => {
      const nav = this.world.interiorManager.isPlayerInside() ? this.world.interiorManager.getActiveNav() : null;
      if (!nav) return false;
      // Standing, the view is over a desk or a bench: only what is as tall as a person brings it in
      return (low ? null : this.world.interiorManager.cutaway.tallAt(x, z)) ?? !nav.isFree(x, z);
    };
    // Broad Street is crossed on foot at the junction's zebra crossings or over the footbridge, nowhere else
    let toldAt = 0;
    this.player.mayNotStep = (fromX, fromZ, toX, toZ) => {
      if (this.player.isDriving || this.world.cityManager.currentCityId !== 'lagos' || this.world.interiorManager.isPlayerInside()) return false;
      // Half a metre of grace at the ends of the crossing, along the road: the way found across it keeps to it within a cell
      const barred = (x: number, z: number) => NO_CROSSING.some((r) => x > r.minX && x < r.maxX && z > r.minZ + 0.5 && z < r.maxZ - 0.5);
      if (!barred(toX, toZ) || barred(fromX, fromZ)) return false;
      if (performance.now() - toldAt > 4000) {
        toldAt = performance.now();
        showGameToast('🚦 Lagos drivers no dey slow! Use the pedestrian bridge, or the zebra crossing at the junction.', 'warning', 3600);
      }
      return true;
    };
    DrivableVehicle.loadSettings();
    this.graphics = new GraphicsQuality(
      {
        renderer: this.renderer,
        sun: this.world.skyEnvironment.sunLight,
        scene: this.scene,
        crowd: this.world.cityPopulation,
        resized: () => this.applyDrawingSize(),
        onLevel: ({ smokeEvery, districtDraw, trafficDraw, wetMetalnessMax }) => {
          this.world.smokeEvery = smokeEvery;
          this.world.districtDrawDistance = districtDraw;
          this.world.trafficSpawner.drawDistance = trafficDraw;
          for (const city of [this.world.cityManager.abujaCity, this.world.cityManager.portHarcourtCity]) {
            if (city?.life?.traffic) city.life.traffic.drawDistance = trafficDraw;
          }
          this.world.weather.wetMetalnessMax = wetMetalnessMax;
          // Cars' contact shadows: the only thing grounding them where there is no sun shadow, so darker there
          contactShadowMaterial().opacity = this.renderer.shadowMap.enabled ? 0.32 : 0.58;
        },
        tell: (text) => showGameToast(text, 'info', 7000),
      },
      { sessionShadows: this.renderer.shadowMap.enabled }
    );
    // Keep the sun's cast flag aligned with the session shadow lock
    this.world.skyEnvironment.sunLight.castShadow = this.renderer.shadowMap.enabled;
    this.world.weather.wetMetalnessMax = this.graphics.wetMetalnessMax;
    this.applyDrawingSize();
    // The queues at Broad Street's bus stops are who a danfo or keke picks up
    const crowd = this.world.cityPopulation;
    DrivableVehicle.busStops = {
      stopAt: (x, z) => (this.world.cityManager.currentCityId === 'lagos' ? crowd.stopAt(x, z) : -1),
      board: (stop, doorX, doorZ, onBoard) => crowd.board(stop, doorX, doorZ, onBoard),
    };
    DrivableVehicle.makeWay = (x, z, dirX, dirZ, range, halfWidth) => (this.world.cityManager.currentCityId === 'lagos' ? crowd.scatter(x, z, dirX, dirZ, range, halfWidth) : 0);
    DrivableVehicle.hootTraffic = (x, z, dirX, dirZ, range, halfWidth) =>
      (this.world.cityManager.currentCityId === 'lagos' ? this.world.trafficSpawner : this.world.cityManager.lifeHere()?.traffic)?.hoot(x, z, dirX, dirZ, range, halfWidth) ?? 0;
    DrivableVehicle.askIn = (x, z, dirX, dirZ, side, speed) =>
      (this.world.cityManager.currentCityId === 'lagos' ? this.world.trafficSpawner : this.world.cityManager.lifeHere()?.traffic)?.askIn(x, z, dirX, dirZ, side, speed) ?? false;
    const roadsByCity = new Map<string, ReturnType<typeof zonesFor>>();
    const carriageways = new Map<string, RectIndex<ReturnType<typeof zonesFor>[number]>>();
    // The roads a car drives on: the city's streets, and in Lagos Banana Island's estate roads too
    DrivableVehicle.roads = () => {
      const city = this.world.cityManager.currentCityId;
      let roads = roadsByCity.get(city);
      if (!roads) roadsByCity.set(city, (roads = city === 'lagos' ? [...zonesFor(city), ...estateRoads()] : zonesFor(city)));
      return roads;
    };
    // The road a car keeps to at speed: any carriageway of the city (they overlap at junctions), and
    // the mouth of a road where it meets another across that one's pavement (a T-junction)
    DrivableVehicle.onRoad = (x, z) => {
      const roads = DrivableVehicle.roads?.();
      if (!roads) return true;
      const city = this.world.cityManager.currentCityId;
      let index = carriageways.get(city);
      if (!index) carriageways.set(city, (index = new RectIndex(roads.filter((zone) => zone.kind === 'carriageway'))));
      return index.has(x, z) || !!this.kerbsHere()?.inMouth(x, z);
    };
    // What players build on their plots is solid too: when that changes, the list is made again
    this.registry.subscribe((state) => {
      const built = Object.keys(state.buildings).sort().join(',');
      if (built === this.builtOnPlots) return;
      this.builtOnPlots = built;
      this.solidsByCity.clear();
      this.kerbsByCity.clear();
      this.waysByCity.clear();
    });

    // Flying: the hall is the same room in every city, and the flight starts at the aircraft door
    const hereCity = () => this.world.cityManager.currentCityId as FlightCity;
    openAirportHall({
      city: hereCity,
      apronDoor: () => this.world.airportOf(hereCity())?.apron.door ?? null,
      kerb: () => this.world.airportOf(hereCity())?.kerb ?? null,
      townDrop: () => {
        const spawn = NIGERIA_CITIES_REGISTRY[hereCity()]?.spawn;
        return spawn ? new THREE.Vector3(spawn.x, 0, spawn.z) : null;
      },
    });
    this.flights.onBoarded = (booking) => this.depart(booking);
    this.coaches.onBoarded = (ticket) => this.departByCoach(ticket);
    this.nameAirportHall(hereCity());
    this.hud.onLookFrom = (yaw, pitch, distance) => {
      this.cameraManager.yaw = yaw;
      this.cameraManager.pitch = pitch;
      this.cameraManager.distance = distance;
    };

    // The player's own vehicles are in the city only while the registry says they are theirs
    this.ownedVehicles = new OwnedVehicles(this.world, {
      driving: () => (this.player.isDriving ? this.player.currentVehicle : null),
      getOut: () => {
        this.exitVehicle();
        showGameToast('This vehicle is no longer yours.', 'warning', 3600);
      },
      playerPosition: () => this.player.position,
      city: () => this.world.cityManager.currentCityId,
      kerbNear: (x, z) => this.kerbNear(x, z),
    });
    this.vehicleSync = new VehicleSync(this.world.vehicles, this.network, () => (this.player.isDriving ? this.player.currentVehicle : null));
    this.ownedVehicles.movingElsewhere = (vehicle) => this.vehicleSync.driverOf(vehicle) !== null;
    // The home is furnished as what the player rents or owns, and their own vehicles stand in its carport
    ResidentialInterior.homeId = () => this.currentHome();
    // A generator bought for a house the player built stands in that house's compound, on the street
    ResidentialInterior.onYard = () => this.syncCompoundGenerators();
    ResidentialInterior.standardNow = () => {
      const data = BackendService.getInstance().getData();
      const plotId = this.currentHome();
      if (this.isPlotHome(plotId)) {
        // A house the player built: as grand as the house
        const type = buildingType(this.land.building(plotId)?.typeId ?? '');
        return type?.id === 'duplex' ? 'luxury' : 'comfortable';
      }
      // As grand as this home, not the grandest the player has
      const home = this.homeProperty();
      return standardOf(home ? [home] : data.properties, data.id, false);
    };
    ResidentialInterior.carsOwned = () => this.ownedVehicles.myModels();
    // Your own car, your driver at the wheel: a ride that costs nothing
    // Your own car where it is parked; your driver's Camry in Lagos, where he lives
    RideService.ownCar = () => this.ownedVehicles.ownCar() ?? (HomeStaff.get().isHired('driver') && this.world.cityManager.currentCityId === 'lagos' ? { name: 'Camry (Sunday)', body: 'camry', paint: 0x0f172a } : null);
    RideService.driverName = () => (HomeStaff.get().isHired('driver') ? 'Sunday Okafor' : null);
    this.hud.worldMapUI.ownOption = (dest) => RideService.ownOption(dest);
    this.hud.onJourney = (dest, transport, arrived) => this.rides.journey(dest, transport, arrived);
    // Driving yourself: the way along the streets drawn on the road
    this.scene.add(this.routeGuide.group);
    this.routeGuide.divided = () => this.dividedRoad();
    this.routeGuide.onFoot = () => !this.player.isDriving;
    this.routeGuide.onArrived = (name) => showGameToast(`🏁 You have arrived at ${name}.`, 'success', 4200);
    // Street racing on the long roads (the Racing app): raced in the player's own car
    Racing.get().hooks = {
      scene: this.scene,
      car: () => {
        const v = this.player.isDriving ? this.player.currentVehicle : null;
        if (!v || !this.ownedVehicles.vehicleIdOf(v)) return null;
        return { x: v.mesh.position.x, z: v.mesh.position.z, yaw: v.mesh.rotation.y, speed: v.currentSpeed, name: v.name };
      },
      driveTo: (name, x, z) => this.driveTo(name, new THREE.Vector3(x, 0, z)),
      stopGuide: () => this.routeGuide.stop(),
      city: () => this.world.cityManager.currentCityId,
      away: () => this.whereabouts() === 'inside' || this.whereabouts() === 'transit',
    };
    // The money run on each city's main street: a barrow of cash pushed against the clock
    MoneyRun.get().hooks = {
      scene: this.scene,
      player: this.player,
      city: () => this.world.cityManager.currentCityId,
      away: () => this.whereabouts() === 'inside' || this.whereabouts() === 'transit',
      solids: () => this.solidsHere(),
    };
    this.hud.worldMapUI.driveOption = () => (this.player.isDriving || this.ownedVehicles.ownCar()
      ? { mode: 'drive', label: 'Drive yourself', icon: '🧭', fare: 0, travelTimeSec: 60, description: 'You at the wheel; arrows on the road show the way' }
      : null);
    this.hud.onDriveTo = (name, at) => !this.onATrip() && this.driveTo(name, at);
    this.routeGuide.onCancelled = () => {
      DrivableVehicle.auto = null;
      this.rideHail.guideCancelled();
    };
    this.routeGuide.onAuto = () => this.toggleAuto();
    this.hud.onAutoDrive = () => this.toggleAuto();
    this.input.onAutoDrive = () => this.toggleAuto();
    DrivableVehicle.autoOver = (arrived) => showGameToast(arrived ? '🏁 Here we are. Auto drive is off.' : '🚗 You have the wheel.', arrived ? 'success' : 'info', 2600);
    this.scene.add(this.rideHailGroup);
    // The look editor's studio pictures are taken with the game's renderer
    LookPreview.renderer = this.renderer;
    // Out of a house of their own by its own front door, onto its own street
    this.world.interiorManager.homeFront = () => {
      const plotId = this.currentHome();
      const plot = this.isPlotHome(plotId) ? this.land.plot(plotId) : null;
      // A flat or house rented or bought: out at its own place on the street, where that is open ground
      if (!plot) {
        const home = this.homeProperty();
        if (!home || home.cityId !== this.world.cityManager.currentCityId) return null;
        const solids = this.solidsIn(home.cityId);
        const at = new THREE.Vector3(home.streetPosition.x, 0, home.streetPosition.z);
        if (solids?.at(at.x, at.z, 0.4)) return null;
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2;
          const out = at.clone().add(new THREE.Vector3(Math.sin(a) * 1.6, 0, Math.cos(a) * 1.6));
          if (!solids?.at(out.x, out.z, 0.4)) return { inside: at, outside: out };
        }
        return null;
      }
      if (plot.city !== this.world.cityManager.currentCityId) return null;
      const front = frontOf(plot);
      const { dx, dz } = towardStreet(plot);
      return { inside: front.clone().add(new THREE.Vector3(-dx * 0.4, 0, -dz * 0.4)), outside: front.clone().add(new THREE.Vector3(dx * 1.6, 0, dz * 1.6)) };
    };
    ResidentialInterior.homeName = () => {
      const plotId = this.currentHome();
      if (this.isPlotHome(plotId)) {
        const plot = this.land.plot(plotId);
        const type = buildingType(this.land.building(plotId)?.typeId ?? '');
        return plot ? { name: `Your ${(type?.name ?? 'house').toLowerCase()} at ${plot.name}`, area: plot.neighbourhood } : null;
      }
      const home = this.homeProperty();
      this.homeShown = home?.id ?? null;
      return home ? { name: home.status === 'rented' ? `${home.name} (rented)` : home.name, area: home.location ?? '' } : null;
    };
    // A rented home the landlord has served a quit notice on has it pinned inside the front door
    ResidentialInterior.noticeNow = () => {
      if (this.isPlotHome(this.currentHome())) return null;
      const home = this.homeProperty();
      if (!home || home.status !== 'rented') return null;
      const lease = Dues.get().leaseOf(home.id);
      return lease && lease.deadline !== null ? lease : null;
    };
    // The plan of the home: a self-contain is one room, a five-bedroom has five bedrooms
    ResidentialInterior.briefNow = () => {
      const plotId = this.currentHome();
      if (this.isPlotHome(plotId)) return briefOfBuilding(this.land.building(plotId)?.typeId ?? '');
      return briefOf(this.homeProperty());
    };
    ResidentialInterior.onSettled = (message) => showGameToast(`📦 ${message}`, 'info', 7000);
    void this.assetMarket.introduce(this.player.config.name);

    // On a world server: bring along the land and vehicles owned in this browser
    void carryToServer().then((carried) => {
      this.carried = carried;
      if (!carried) return;
      const parts: string[] = [];
      if (carried.plots.length) parts.push(`${carried.plots.length} plot${carried.plots.length === 1 ? '' : 's'} of land`);
      if (carried.vehicles) parts.push(`${carried.vehicles} vehicle${carried.vehicles === 1 ? '' : 's'}`);
      if (parts.length) showGameToast(`${parts.join(' and ')} came with you to this server.`, 'success', 5200);
      if (carried.stayed.length) {
        const names = carried.stayed.map((id) => this.land.plot(id)?.name ?? id).join(', ');
        showGameToast(`${names} already ${carried.stayed.length === 1 ? 'has' : 'have'} an owner on this server, so ${carried.stayed.length === 1 ? 'it stays' : 'they stay'} in this browser.`, 'warning', 6400);
      }
    });
  }

  /** On the raised middle of an avenue there, where no ambulance drives */
  private onMedian(x: number, z: number): boolean {
    return [...this.medians().near({ minX: x, maxX: x, minZ: z, maxZ: z })].some((r) => x > r.minX - 0.3 && x < r.maxX + 0.3 && z > r.minZ && z < r.maxZ);
  }
  /** The long road and the gaps in its barrier, for an ambulance to turn through */
  private barrier() {
    return this.world.cityManager.currentCityId === 'lagos' ? { from: EXPRESS.from, to: EXPRESS.junction, half: EXPRESS.half, gaps: EXPRESS.uTurns, ring: { z: EXPRESS.ring.z, r: (EXPRESS.ring.island + EXPRESS.ring.road) / 2 } } : null;
  }

  /** What stands on the ground in a city: the full survey for Lagos, the landmarks for the others. */
  public standingIn(city: string): Obstruction[] {
    if (city === 'lagos') return this.world.standingOnTheGround();
    const instance = city === 'abuja' ? this.world.cityManager.abujaCity : this.world.cityManager.portHarcourtCity;
    const out = instance ? obstructionsUnder(instance.group, CITY_NAME[city as PlotCity] ?? city) : [];
    if (instance?.airport) out.push(...instance.airport.obstructions);
    if (instance?.motorPark) out.push(...instance.motorPark.obstructions);
    if (instance?.standing) out.push(...instance.standing);
    out.push(...this.plotWorld.obstructions(city as PlotCity));
    return out;
  }

  /** Checks a city against its plan: roads clear, walkways passable, nothing overlapping, every door reachable. */
  public validateCity(city: string, extra: Obstruction[] = []): Violation[] {
    if (city === 'lagos') return this.world.validateCityPlan(extra);
    const instance = city === 'abuja' ? this.world.cityManager.abujaCity : this.world.cityManager.portHarcourtCity;
    // The steps and the apron door are inside the airport's fence, reached through the terminal: its way in is the kerb
    const airside = new Set(instance?.airport?.interactive ?? []);
    const doors = (instance?.interactiveList ?? []).filter((item) => !airside.has(item)).map((item) => ({ name: item.name, x: item.interactionPoint.x, z: item.interactionPoint.z }));
    if (instance?.airport) doors.push(...instance.airport.doors);
    if (instance?.motorPark) doors.push(...instance.motorPark.doors);
    for (const destination of DestinationRegistry.getInstance().getAll()) {
      if (destination.city !== city) continue;
      // Map pins that are not yet built as places you can walk into are not city-plan doors
      if (!destination.isEnterable && !destination.interiorId) continue;
      doors.push({ name: destination.name, x: destination.streetPosition.x, z: destination.streetPosition.z });
    }
    const zones = zonesFor(city);
    const walk = zones.find((zone) => zone.kind === 'walkway');
    return validatePlan({
      zones,
      obstructions: [...this.standingIn(city), ...extra],
      doors,
      start: walk ? { x: (walk.minX + walk.maxX) / 2, z: 0 } : { x: 0, z: 0 },
    });
  }

  /** Clicking your own character opens a menu of who you are and what you can do where you stand. */
  private connectSelfMenu(): void {
    const actor = this.player.actor;
    const interiors = this.world.interiorManager;
    const director = InteractionDirector.get();
    const nearbyVehicle = () => (this.whereabouts() === 'street' ? this.world.vehicles.getNearestDrivableVehicle(this.player.position, 6.0) : null);

    this.selfMenu = new SelfMenu({
      name: () => this.player.config.name,
      where: () => this.whereabouts(),
      locked: () => interiors.busy || (actor.sequence !== null && !actor.sequence.interruptible),
      interior: () => interiors.currentInterior?.type ?? null,
      vehicleNearby: () => nearbyVehicle()?.name ?? null,
      seated: () => actor.hold !== null,
      standUp: () => actor.hold?.release(),
      openWardrobe: () => this.hud.openWardrobe(),
      openProfile: () => this.profileSheet.open(null),
      openBag: () => this.hud.openInventory(),
      openPhone: (app) => (app ? this.hud.phoneModal.openApp(app) : this.hud.phoneModal.open()),
      openQuests: () => this.hud.questModal.open(),
      emote: (kind) => {
        if (kind === 'wave' || kind === 'greet') {
          // To nobody in particular: the same gesture a wave at someone uses, without the someone
          director.perform({ id: kind, actor, animation: { arms: kind }, seconds: kind === 'wave' ? 1.9 : 1.5 });
          return;
        }
        if (director.interrupt(actor) === 'locked') return;
        this.player.stopMoving();
        this.player.playEmote(kind, kind === 'salute' ? 3.0 : 4.0);
        this.network.syncEmote(kind);
      },
      getIntoVehicle: () => {
        const vehicle = nearbyVehicle();
        if (vehicle) this.walkToVehicleAndGetIn(vehicle);
      },
      // In a duplex the bed is upstairs and the sofa down: up or down the stairs first
      sleep: () => interiors.residence.onFloorOf('flat-bed', () => interiors.residence.life.sleep()),
      sitOnSofa: () => interiors.residence.onFloorOf('flat-tv', () => interiors.residence.life.watchTv()),
      sitAtTable: () => this.bukaUI.open(),
    });
    this.input.onSelfClicked = (screen) => {
      if (UIStateManager.getInstance().isAnyModalOpen() || this.hud.currentNavMode === 'map') return;
      this.hud.hideInteractionCard();
      this.selfMenu.open(screen);
    };
  }

  /** An ambulance takes the player to the hospital in this city and they are treated on arrival. The bill goes on credit if it cannot be paid. It never leaves the city. */
  private callAmbulance(): boolean {
    const where = this.whereabouts();
    if (where === 'transit' || where === 'driving' || this.world.interiorManager.busy) return false;
    const city = this.world.cityManager.currentCityId;
    const hospital = city === 'lagos' ? 'hospital' : city === 'abuja' ? 'roadside-national-hospital-abuja' : 'roadside-upth';
    const backend = BackendService.getInstance();
    // Treated first; the ambulance and the treatment are paid for at the hospital's desk
    backend.owe(3500);
    backend.treatEmergency();
    this.world.worldMap.deactivate();
    void this.world.interiorManager.enterInterior(hospital, this.player, this.cameraManager, this.hud, this.world);
    const ward = city === 'lagos' ? 'St. Nicholas' : city === 'abuja' ? 'the National Hospital' : 'UPTH';
    showGameToast(`The ambulance brought you to ${ward} and you have been treated. Settle the ₦${backend.hospitalBill.toLocaleString()} bill at the desk.`, 'success', 6000);
    return true;
  }

  /** Home is somewhere the player owns or rents. Without one, says so and stays put. */
  /** The home the player last chose to go into: 'main' (the flat rented or bought) or a built house's plot */
  private homeNow: string | null = null;

  /** The home they go into now: the one they chose if it is still theirs, else the flat, else a house they built */
  /**
   * Directions to drive yourself somewhere: from the car if the player is in it, else their own
   * car is brought to the kerb and the arrows start from there. False if there is no way by road.
   */
  public driveTo(name: string, at: THREE.Vector3): boolean {
    const roads = () => DrivableVehicle.roads?.() ?? null;
    if (!this.player.isDriving) {
      const car = this.ownedVehicles.ownCar();
      if (!car) {
        showGameToast('You need a car of your own to drive there. Buy one in the Garage app.', 'warning', 3600);
        return false;
      }
      const blocked = this.ownedVehicles.bringRound(car.id);
      this.ownedVehicles.sync();
      if (blocked && !/driving it/.test(blocked)) {
        showGameToast(blocked, 'warning', 3600);
        return false;
      }
      showGameToast(`🚗 Your ${car.name} is at the kerb. Get in and follow the arrows on the road.`, 'success', 4200);
    }
    const from = this.player.isDriving && this.player.currentVehicle ? this.player.currentVehicle.mesh.position : this.player.position;
    if (!this.routeGuide.start(roads, from, { x: at.x, z: at.z }, name)) {
      showGameToast(`No way to ${name} by road from here.`, 'warning', 3200);
      return false;
    }
    if (this.autoWanted && this.player.isDriving) this.toggleAuto();
    this.autoWanted = false;
    return true;
  }

  /** The fridge that was opened: what is in it to take out and eat, stocking it from the bag, ordering more */
  private openFridge(item?: PlacedItem): void {
    const residence = this.world.interiorManager.residence;
    const place = residence.mealFor(item);
    if (!place) {
      showGameToast('There is no fridge here to take food from.', 'warning', 3200);
      return;
    }
    const homeLife = residence.life;
    const fridge = Fridge.get();
    const inside = fridge.contents();
    const bag = fridge.inBag();
    const inBag = bag.reduce((n, i) => n + i.quantity, 0);
    const eat = (id?: string) => {
      const ate = homeLife.eatFromFridge(id, place);
      if (!ate.ok && ate.reason) showGameToast(ate.reason, 'warning', 3600);
    };
    this.hud.showDialogueModal({
      speakerName: 'Your fridge',
      speakerRole: inside.length ? `${fridge.count()} thing${fridge.count() === 1 ? '' : 's'} inside` : 'Empty',
      speakerAvatar: '🧊',
      dialogueText: inside.length
        ? (place.seat ? 'What will you eat? Take it out, sit down and eat it.' : 'What will you eat? Take it out and eat it here.')
        : inBag ? 'Nothing in it yet. Put the food from your bag in, or order groceries: delivered here, they go straight in.' : 'Nothing in it yet. Order groceries on your phone: delivered here, they go straight into the fridge.',
      choices: [
        ...inside.map((item) => ({ id: `fridge-${item.id}`, label: `${item.icon} ${item.name}`, badge: `×${item.quantity}`, onSelect: () => eat(item.id) })),
        ...(inBag ? [{ id: 'fridge-stock', label: '🧺 Put the food from your bag in the fridge', badge: `${inBag}`, onSelect: () => { const n = fridge.stockFromBag(); showGameToast(`🧊 ${n} thing${n === 1 ? '' : 's'} into the fridge.`, 'success', 2800); } }] : []),
        { id: 'fridge-order', label: '🛒 Order groceries', onSelect: () => { this.hud.phoneModal.open(); this.hud.phoneModal.openApp('shopping'); } },
        { id: 'fridge-close', label: 'Close the fridge', onSelect: () => undefined },
      ],
    });
  }


  /**
   * Rent and loan instalments, settled on the calendar (src/life/Dues.ts): days gone by while the
   * game was shut are settled now (on a game server, once its balance is in), then each midnight.
   */
  private connectDues(): void {
    const dues = Dues.get();
    const backend = BackendService.getInstance();
    dues.today = () => this.world.skyEnvironment.day;
    backend.dayNow = dues.today;
    dues.onSettled = (events) => this.showDues(events);
    // Put out while at home: out through the front door
    dues.onEvicted = (propId) => {
      const rooms = this.world.interiorManager;
      // The flat they are standing in (it is no longer theirs by now, so it is the one they went into)
      if (rooms.currentInterior?.type === 'residence' && this.homeShown === propId) {
        void rooms.exitCurrentInterior(this.player, this.cameraManager, this.hud, this.world);
      }
    };
    MessageService.addContacts(() => dues.contacts().map((c) => ({ ...c, standing: 'acquaintance' as const })));
    MessageService.addReplies((id) => dues.replyTo(id));
    const online = OnlineAccount.get();
    if (online) void online.ready.then(() => dues.settleTo());
    else dues.settleTo();
  }

  /** What the week's dues did: a line on the screen, and the landlord at the door if the player was put out */
  private showDues(events: DueEvent[]): void {
    const naira = (n: number) => `₦${Math.round(n).toLocaleString()}`;
    const evicted = events.find((e) => e.kind === 'evicted');
    if (evicted) {
      this.hud.showDialogueModal({
        speakerName: 'Alhaji Lateef',
        speakerRole: `Landlord, ${evicted.name}`,
        speakerAvatar: '🔒',
        dialogueText: `You were given a week and the rent never came. The locks on ${evicted.name} have been changed and I have your key. The caution fee covers the ${naira(evicted.owed)} you owed. Find another place.`,
      });
    }
    const lines = events.flatMap((e) => {
      if (e.kind === 'rent-paid') return [`🏠 Rent ${naira(e.amount)} paid for ${e.name}`];
      if (e.kind === 'rent-missed') return [`📜 Rent not paid on ${e.name}: quit notice, pay ${naira(e.owed)} before ${dayLabel(e.deadline)}`];
      if (e.kind === 'instalment-paid') return [`📄 ${e.lender} took this week's ${naira(e.amount)} (${naira(e.left)} left)`];
      if (e.kind === 'instalment-missed') return [`⚠️ ${e.lender} instalment missed${e.fee ? `, late fee ${naira(e.fee)}` : ''}`];
      if (e.kind === 'loan-cleared') return [`✅ Loan from ${e.lender} cleared`];
      return [];
    });
    if (lines.length) showGameToast(lines.slice(-3).join(' · '), events.some((e) => e.kind === 'rent-missed' || e.kind === 'instalment-missed') ? 'warning' : 'info', 7000);
  }

  /** The flat or house the player lives in: one they own before one they rent, then the bigger, then the dearer */
  private mainHome() {
    const data = BackendService.getInstance().getData();
    const homes = data.properties.filter((p) => p.ownerId === data.id && (p.status === 'owned' || p.status === 'rented') && !['office', 'shop', 'business', 'warehouse', 'land', 'commercial'].includes(String(p.type)));
    homes.sort((a, b) => Number(b.status === 'owned') - Number(a.status === 'owned') || (b.bedrooms ?? 0) - (a.bedrooms ?? 0) || (b.purchasePrice ?? 0) - (a.purchasePrice ?? 0));
    return homes[0] ?? null;
  }

  /** The flat or house the home was laid out as when the player went in (a rented or bought one) */
  private homeShown: string | null = null;

  /** The flats and houses the player rents or owns, each a home of its own */
  private myHomes() {
    const data = BackendService.getInstance().getData();
    return data.properties.filter((p) => p.ownerId === data.id && (p.status === 'owned' || p.status === 'rented') && !['office', 'shop', 'business', 'warehouse', 'land', 'commercial'].includes(String(p.type)));
  }

  /**
   * The home that keeps the old single home's things (its furniture, its fridge, its plan). Before
   * every property was a home of its own there was one, 'main', laid out as the best of them: that
   * property keeps the name 'main', so what was furnished there is still there. Chosen once and kept.
   */
  private legacyMain: string | null | undefined = undefined;
  private legacyMainHome(): string | null {
    if (this.legacyMain !== undefined) return this.legacyMain;
    const key = profileKey('nl_home_main_v1');
    try {
      const saved = localStorage.getItem(key);
      if (saved !== null) return (this.legacyMain = saved || null);
    } catch {
      // No storage: worked out again each visit
    }
    const best = this.mainHome();
    // Nothing yet: the first home the player has will be it
    if (!best) return null;
    this.legacyMain = best.id;
    try {
      localStorage.setItem(key, best.id);
    } catch {
      // As above
    }
    return this.legacyMain;
  }

  /** The id a property's home goes by: its furniture, fridge and plan are kept under it */
  private homeKey(propId: string): string {
    return propId === this.legacyMainHome() ? 'main' : `prop:${propId}`;
  }

  /** Where to stand at the door of the place named, if one with that name is close to `near` */
  private doorOf(name: string, near: { x: number; z: number }, maxDistance = 28): THREE.Vector3 | null {
    const wanted = name.toLowerCase();
    const words = wanted.replace(/\([^)]*\)/g, ' ').split(/[^a-z0-9]+/).filter((w) => w.length > 3 && !['international', 'street', 'road', 'centre', 'center'].includes(w));
    let best: THREE.Vector3 | null = null;
    let bestDistance = maxDistance;
    for (const o of this.world.interactiveObjects) {
      const at = o.interactionPoint;
      const own = (o.name ?? '').toLowerCase();
      if (!at || !own) continue;
      const same = own === wanted || (words.length > 0 && words.filter((w) => own.includes(w)).length >= Math.min(2, words.length));
      if (!same) continue;
      const distance = Math.hypot(at.x - near.x, at.z - near.z);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = at;
      }
    }
    return best;
  }

  /** What the first-steps guide reads and does */
  public firstStepsHost(): FirstStepsHost {
    const backend = BackendService.getInstance();
    const lagos = () => this.world.cityManager.currentCityId === 'lagos';
    const centre = (id: string): THREE.Vector3 | null => {
      const o = lagos() ? this.placeById(id) : null;
      if (!o) return null;
      // People are pointed at over their heads; a door or a gate at the spot in front of it
      const person = id === GUIDE_TARGETS.elder || id === GUIDE_TARGETS.suya || id === GUIDE_TARGETS.port || id === GUIDE_TARGETS.site;
      return person && o.mesh ? o.mesh.getWorldPosition(new THREE.Vector3()).setY(0) : o.interactionPoint.clone().setY(0);
    };
    return {
      position: () => this.player.position,
      timesPaid: () => backend.getData().career.completedGigs,
      hasHome: () => this.myHomes().length > 0 || this.land.hasHome(),
      employed: (employer) => Employment.get().isEmployed(employer),
      siteOpen: () => this.world.landmarks.buildingSite?.status?.().open !== false,
      where: (id) => centre(id),
      walkTo: (id) => {
        const o = lagos() ? this.placeById(id) : null;
        if (!o) return;
        const at = o.interactionPoint;
        const far = Math.hypot(at.x - this.player.position.x, at.z - this.player.position.z);
        if (far < 220 || this.whereabouts() !== 'street') return this.input.approachAndInteract(o);
        // Across the harbour: the foreman's keke fetches hands from Broad Street, and takes nothing for it; it takes them back to town as well
        const port = id === GUIDE_TARGETS.port || id === GUIDE_TARGETS.portBay;
        const gate = port ? new THREE.Vector3(APAPA_GATE.x - 3, 0, APAPA_GATE.z) : new THREE.Vector3(at.x, 0, at.z);
        const destination = { name: port ? 'Apapa Port' : o.name, streetPosition: gate, city: 'lagos' } as unknown as DestinationDefinition;
        const keke = { mode: 'keke', label: 'Port keke', icon: '🛺', fare: 0, travelTimeSec: 60, description: '' } as TransportOption;
        this.rides.journey(destination, keke, () => {
          this.player.stopMoving();
          this.player.mesh.position.set(gate.x, 0, gate.z);
          this.player.position.copy(this.player.mesh.position);
          if (port) this.player.mesh.rotation.y = Math.PI / 2;
          this.cameraManager.snapToPlayer(this.player, 'street');
          showGameToast(port ? '🛺 At the port gate. Foreman Sunday is inside, by the loading bay.' : `🛺 You are there: ${o.name}.`, 'success', 3600);
        });
      },
      mark: (id) => {
        if (!this.guideMarker) this.guideMarker = new GuideMarker(this.world.scene);
        this.guideMarker.point(id ? () => centre(id) : null);
      },
      bearing: (id) => {
        const at = centre(id);
        if (!at) return null;
        const look = this.cameraManager.camera.getWorldDirection(new THREE.Vector3());
        const dx = at.x - this.player.position.x;
        const dz = at.z - this.player.position.z;
        // Ahead on the screen is where the camera looks along the ground; its right is (-z, x) of that
        return (Math.atan2(dx * -look.z + dz * look.x, dx * look.x + dz * look.z) * 180) / Math.PI;
      },
      working: () => this.world.landmarks.buildingSite?.status?.().working === true || this.world.landmarks.port?.status?.().bay === 'loading',
      windowOpen: () => UIStateManager.getInstance().isAnyModalOpen(),
      lookingAtRooms: () => this.hud.phoneModal.isOpen && this.hud.phoneModal.currentAppId === 'property',
      seeRooms: () => this.hud.phoneModal.openApp('property', 'afford'),
      metElder: () => elderMemory() !== null,
      elderCalls: (text) => InteractionDirector.get().actorFor(GUIDE_TARGETS.elder)?.say(text, 3.2),
      guest: () => {
        const online = OnlineAccount.get();
        if (!online || !online.account) return null;
        return online.account.kind === 'guest';
      },
      signUp: (later) => {
        if (!this.openSignIn('register', later)) later();
      },
      say: (text) => showGameToast(text, 'success', 8000),
      touch: () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches,
      ended: (how) => {
        const online = OnlineAccount.get();
        if (online) void online.request('/me/guide', { state: how }).catch(() => undefined);
      },
    };
  }

  /**
   * The first five minutes, for a life that is new or part-way through them (once; nothing for a
   * life under way). With a game server, its word comes first: an account whose guide is over
   * (finished or skipped on any device) never sees it, not even for a moment while its save loads.
   */
  /** Nine Keys, the story. Made when it is first asked for */
  public story: NineKeys | null = null;

  /** It is played out on the streets of Lagos */
  public canStartStory(): boolean {
    return !this.story?.playing && this.world.cityManager.currentCityId === 'lagos' && this.whereabouts() === 'street' && !Police.get().custody();
  }

  /** Plays the story from where it was left (or from a mission); the guide's first steps come after it for a new life */
  public startStory(from?: number): boolean {
    if (!this.canStartStory()) return false;
    if (this.player.isDriving) this.exitVehicle();
    this.hud.phoneModal.close();
    this.story ??= new NineKeys(this.storyHost());
    this.story.begin(() => this.startFirstSteps(), from);
    return true;
  }

  /** What the story may do to the game */
  private storyHost(): StoryHost {
    const sound = SoundEngine.getInstance();
    const music = MusicPlayer.get();
    const sky = this.world.skyEnvironment;
    const roads: RoadHooks = {
      roads: () => DrivableVehicle.roads?.() ?? null,
      canDrive: (x, z) => (DrivableVehicle.onRoad?.(x, z) ?? true) && !(this.solidsHere()?.at(x, z, 1.1) ?? false) && !this.onMedian(x, z),
      divided: () => this.barrier(),
      hospitals: () => [],
    };
    /** The player's own clock and music, given back when the story ends */
    let clock: { mode: typeof sky.clockMode; hour: number } | null = null;
    let held = 0;
    /** How fast the bus was going when it was held */
    let rolling: number | null = null;
    let played: { song: string | null; playing: boolean; auto: string | null } | null = null;
    const autoplay = 'nl_music_autoplay';
    return {
      scene: this.world.scene,
      camera: () => this.cameraManager.camera,
      release: () => this.cameraManager.snapToPlayer(this.player, 'street'),
      keys: this.input.keys,
      player: () => this.player.position,
      stand: (x, z, yaw) => {
        if (this.player.isDriving) this.exitVehicle();
        this.player.mesh.position.set(x, groundAt(x, z), z);
        this.player.mesh.rotation.y = yaw;
        this.player.mesh.visible = true;
      },
      name: () => this.player.config.name || BackendService.getInstance().getData().username || 'JJC',
      board: (car) => {
        if (this.player.isDriving) this.exitVehicle();
        this.enterVehicle(car);
        this.cameraManager.snapToPlayer(this.player, 'street');
      },
      getOut: () => { if (this.player.isDriving) this.exitVehicle(); },
      addCar: (car) => this.world.vehicles.addDrivable(car),
      removeCar: (car) => {
        this.world.vehicles.removeDrivable(car);
        if (this.lastDriven === car) this.lastDriven = null;
      },
      roads,
      bodies: (x, z, range, out) => { for (const car of Bodies.carsNear(x, z, range)) out.push(car); },
      way: (from, to) => laneWay(roads, from, to),
      ground: groundAt,
      clearLane: (fixed, from, to) => this.world.trafficSpawner.clearStretch(fixed, from, to),
      thin: (from, to, more) => this.world.trafficSpawner.thinStretch(1, from, to, more ? 26 : 14, more ? 2 : 1),
      hurry: (share) => { this.world.trafficSpawner.hurry = share; },
      calm: (share, now) => {
        this.world.calm = share;
        if (now) this.world.trafficSpawner.recount();
      },
      hour: (hour) => {
        if (hour !== null) {
          clock ??= { mode: sky.clockMode, hour: sky.currentHour };
          held = hour;
          sky.setHour(hour);
        } else if (clock) {
          sky.setHour(clock.hour);
          sky.setClockMode(clock.mode);
          clock = null;
        }
      },
      door: (id) => {
        const p = this.world.interactiveObjects.find((o) => o.id === id)?.interactionPoint;
        return p ? { x: p.x, z: p.z } : null;
      },
      pay: (amount, why) => { BackendService.getInstance().processTransaction({ type: 'QUEST_REWARD', amount, description: why }); },
      shake: (blow) => this.cameraManager.shake(blow),
      sound: {
        crash: (hard) => sound.crash(hard),
        horn: (kind) => sound.playVehicleHorn(kind),
        thud: () => sound.playThud(),
        good: () => sound.playTransactionSuccess(),
        door: (open) => sound.door(open, true),
      },
      music: (song) => {
        played ??= { song: music.current?.id ?? null, playing: music.playing, auto: localStorage.getItem(autoplay) };
        // Somebody who turned the music off meant it
        if (song && played.auto !== '0') void music.play(song);
        else if (music.playing) music.pause();
      },
      done: () => {
        if (!played) return;
        const was = played;
        played = null;
        if (was.playing && was.song) void music.play(was.song);
        else if (music.playing) music.pause();
        if (was.auto === null) localStorage.removeItem(autoplay);
        else localStorage.setItem(autoplay, was.auto);
      },
      hold: (on) => {
        const bus = this.player.currentVehicle;
        if (on) {
          for (const key of Object.keys(this.input.keys)) this.input.keys[key] = false;
          if (bus) {
            rolling ??= bus.currentSpeed;
            bus.currentSpeed = 0;
          }
        } else {
          if (bus && rolling !== null) bus.currentSpeed = rolling;
          rolling = null;
        }
      },
      picture: () => this.pictureNow(),
      drawing: () => !this.warming,
      frame: () => { if (clock && Math.abs(sky.currentHour - held) > 0.05) sky.setHour(held); },
    };
  }

  /** What the camera sees now, drawn once into a picture of its own */
  private pictureNow(): HTMLCanvasElement | null {
    const from = this.renderer.domElement;
    // (what was drawn is gone from the glass once a frame is over: drawn again, and copied in the same breath)
    this.render();
    const k = Math.min(1, 1000 / Math.max(from.width, from.height));
    const out = document.createElement('canvas');
    out.width = Math.round(from.width * k);
    out.height = Math.round(from.height * k);
    out.getContext('2d')?.drawImage(from, 0, 0, out.width, out.height);
    return out;
  }

  public startFirstSteps(): void {
    if (this.firstSteps || this.firstStepsWaiting) return;
    const online = OnlineAccount.get();
    // Over on this device (if the server could not be told at the time, it is told when it next answers)
    if (guideOver()) return;
    if (!online) {
      this.firstSteps = FirstSteps.begin(this.firstStepsHost());
      return;
    }
    this.firstStepsWaiting = true;
    // No answer in a few seconds (no server, a slow line): the guide runs on this device's word
    const late = new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 6000));
    const asked = online.ready.then(async (ok) => {
      if (!ok) return null;
      const me = await online.request('/me');
      if (!me?.ok) return null;
      // The account's newer copy is being loaded onto this device: nothing is shown before it is
      if (await CloudSyncService.getInstance().decided) return 'loading';
      return String(me.guide ?? 'open');
    }).catch(() => null);
    void Promise.race([asked, late]).then((said) => {
      this.firstStepsWaiting = false;
      if (online.leaving || said === 'loading') return;
      if (said === 'done' || said === 'skipped') {
        keepGuideOver(said);
        return;
      }
      if (!this.firstSteps && !guideOver()) this.firstSteps = FirstSteps.begin(this.firstStepsHost());
      // A life already under way from before the guide was kept on the server: it is past it, for good
      if (!this.firstSteps && said === 'open' && !guideOver()) {
        keepGuideOver('done');
        void online.request('/me/guide', { state: 'done' }).catch(() => undefined);
      }
    });
    // An answer that came after the wait still counts: over on the account is over here
    void asked.then((said) => {
      if (said === 'done' || said === 'skipped') this.firstSteps?.dismiss(said);
    });
  }

  /** The sign-up or sign-in screen (from the title, the guide, or a guest's visit) */
  public openSignIn(mode: 'register' | 'login', later?: () => void): boolean {
    if (!this.signInScreen) return false;
    this.signInScreen(mode, later);
    return true;
  }

  private signInScreen: ((mode: 'register' | 'login', later?: () => void) => void) | null = null;
  private firstSteps: FirstSteps | null = null;
  private firstStepsWaiting = false;
  private guideMarker: GuideMarker | null = null;
  /** When Chief Alabi last called out to, or spoke with, the player */
  private elderCalledAt = -Infinity;

  /** The guide, for tests */
  public get guide(): FirstSteps | null {
    return this.firstSteps;
  }

  /** A person or door in this city by its interactive id */
  private placeById(id: string) {
    return this.world.interactiveObjects.find((o) => o.id === id) ?? null;
  }

  /** The player's name as the street knows it */
  private playerName(): string {
    return this.player.config.name || BackendService.getInstance().getData().username || 'my child';
  }

  /**
   * Stories (src/life/Stories.ts): the caller rings, the player goes by car, cab or on foot behind
   * the marker, the person waits inside the place, and the talk is close up. Under the browser tests
   * the calls do not ring by themselves (a suite that tests them turns that on).
   */
  private connectStories(pay: (amount: number, why: string) => void, quiet: boolean): void {
    const html = (t: string) => t.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!).replace(/\n\n/g, '<br><br>');
    const door = (key: string) => this.placeById(`roadside-${key}`);
    const stories = Stories.get();
    stories.autoRing = !quiet;
    stories.hooks = {
      nineKeys: (from) => this.startStory(from),
      pay,
      tell: (text) => showGameToast(text, 'info', 4200),
      today: () => Hustles.today(),
      ring: (line, _ep, n, accept, decline) => showStoryCall({ name: line.caller.name, avatar: line.caller.avatar, sub: `${line.title} · Episode ${n + 1}`, accept, decline }),
      ask: (q) => {
        let chosen = false;
        this.hud.showDialogueModal({
          speakerName: q.who, speakerRole: q.role, speakerAvatar: q.avatar, dialogueText: html(q.text), scene: q.scene,
          choices: q.choices.map((c, i) => ({ id: 'story-' + i, label: c.label, badge: c.note, onSelect: () => { chosen = true; c.pick(); } })),
          // Walked away from the talk: the view goes back out (the person still waits)
          onConfirm: () => window.setTimeout(() => { if (!chosen) Stories.talking = false; }, 0),
        });
      },
      endCard: (line, ep, n, text, amount, next) => showStoryEnd({ icon: line.icon, kind: `${line.kind} · Episode ${n + 1}`, title: ep.title, line: text, pay: amount, next }),
      drive: (key, name) => {
        const d = door(key);
        return !!d && this.driveTo(name, new THREE.Vector3(d.interactionPoint.x, 0, d.interactionPoint.z));
      },
      cab: (key) => PlaceOpeners.open(`ride:roadside-${key}`),
      mark: (key) => {
        if (!this.guideMarker) this.guideMarker = new GuideMarker(this.world.scene);
        const d = key ? door(key) : null;
        this.guideMarker.point(d ? () => new THREE.Vector3(d.interactionPoint.x, 0, d.interactionPoint.z) : null);
      },
      free: () => !this.story?.playing && !this.player.isDriving && !this.hud.phoneModal.isOpen && !this.world.interiorManager.busy
        && !document.getElementById('game-dialogue-overlay') && !document.getElementById('nl-story-end') && !this.player.actor?.busy,
      warm: (id, name, by) => Ties.get().grow(id, name, by),
      placeName: (key) => this.world.interiorManager.places.find((p) => p.spec.key === key)?.spec.name ?? key,
    };
  }

  /** Malaria and typhoid (src/life/Sickness.ts): caught by how the player lives, mended in person */
  private connectSickness(quiet: boolean): void {
    const be = BackendService.getInstance();
    const sick = Sickness.get();
    sick.catching = !quiet;
    be.sickNote = () => sick.workNote;
    sick.hooks = {
      today: () => Hustles.today(),
      hour: () => this.world.skyEnvironment.currentHour,
      raining: () => this.world.weather.currentWeather === 'rainy',
      stats: () => { const s = be.getData().stats; return { health: s.health, energy: s.energy, hygiene: s.hygiene ?? 100 }; },
      awayFromHome: () => this.world.interiorManager.currentInterior?.type !== 'residence',
      asleep: () => this.world.interiorManager.isPlayerInside(),
      drain: (need, by) => be.modifyNeed(need, -by),
      restore: (need, by) => be.modifyNeed(need, by),
      charge: (amount, why) => be.pay(amount, why, 'MEDICAL_BILL'),
      tell: (text, tone = 'info') => showGameToast(text, tone, 4200),
      ask: (q) => this.hud.showDialogueModal({
        speakerName: q.who, speakerRole: q.role, speakerAvatar: q.avatar, dialogueText: q.text,
        choices: q.choices.map((c, i) => ({ id: 'sick-' + i, label: c.label, badge: c.note, onSelect: c.pick })),
      }),
      roll: () => Math.random(),
    };
  }

  /** The Eko Brass Trail (src/life/BrassTrail.ts): coins by the landmarks, picked up on foot */
  private connectTrail(pay: (amount: number, why: string) => void): void {
    const door = (key: string) => (this.world.cityManager.currentCityId === 'lagos' ? this.placeById(`roadside-${key}`) : null);
    BrassTrail.get().hooks = {
      today: () => Hustles.today(),
      where: (key) => {
        const d = door(key);
        if (!d) return null;
        // Out from the building: from its middle to where one stands at its door
        const mid = d.mesh.getWorldPosition(new THREE.Vector3());
        const ox = d.interactionPoint.x - mid.x;
        const oz = d.interactionPoint.z - mid.z;
        const len = Math.hypot(ox, oz) || 1;
        return { x: d.interactionPoint.x, z: d.interactionPoint.z, ox: ox / len, oz: oz / len };
      },
      name: (key) => this.world.interiorManager.places.find((p) => p.spec.key === key)?.spec.name ?? key,
      player: () => ({ x: this.player.position.x, z: this.player.position.z }),
      onFoot: () => this.whereabouts() === 'street' && this.world.cityManager.currentCityId === 'lagos',
      scene: () => this.world.scene,
      pickUp: (at, done) => {
        const actor = this.player.actor;
        const took = actor ? InteractionDirector.get().perform({
          id: 'pick up a brass coin', actor, point: new THREE.Vector3(at.x - 0.6, 0, at.z), target: new THREE.Vector3(at.x, 0, at.z),
          animation: { arms: 'reach' }, seconds: 1.1, effectAt: 0.7, ifStuck: 'snap', effect: done,
        }) : null;
        if (!took?.ok) done();
      },
      pay,
      packs: (n, why) => Album.get().addPacks(n, why),
      tell: (text) => showGameToast(text, 'success', 4200),
      mark: (at) => {
        if (!this.guideMarker) this.guideMarker = new GuideMarker(this.world.scene);
        this.guideMarker.point(at ? () => new THREE.Vector3(at.x, 0, at.z) : null);
      },
    };
  }

  /** Chief Alabi: the card says what he remembers of the player */
  private remindElder(): void {
    const elder = this.placeById(GUIDE_TARGETS.elder);
    if (elder) elder.description = elderCard(elderMemory(), this.playerName());
  }

  /** After a greeting, a handshake or a chat with Chief Alabi, the conversation (the gesture plays first) */
  public talkToElder(): void {
    this.elderCalledAt = performance.now();
    const backend = BackendService.getInstance();
    const host = this.firstStepsHost();
    let typed = '';
    window.setTimeout(() => talkToElder({
      name: () => this.playerName(),
      typedName: () => typed,
      rename: (name) => {
        const cfg = this.player.config;
        cfg.name = name;
        this.player.applyCustomization(cfg);
        backend.updateUsername(name);
        return name;
      },
      siteOpen: () => host.siteOpen(),
      timesPaid: () => host.timesPaid(),
      hasHome: () => host.hasHome(),
      warm: (by) => Ties.get().grow(GUIDE_TARGETS.elder, 'Chief Alabi', by),
      speak: (text, replies, onClose, askName) => {
        let chosen = false;
        this.hud.showDialogueModal({
          speakerName: 'Chief Alabi',
          speakerRole: 'Elder of Broad Street',
          speakerAvatar: '👴🏾',
          dialogueText: text,
          choices: replies.length ? replies.map((r, i) => ({ id: 'elder-' + i, label: r.label, onSelect: () => { chosen = true; r.run(); } })) : undefined,
          nameField: askName ? { onType: (value) => { typed = value; } } : undefined,
          onConfirm: () => window.setTimeout(() => { if (!chosen) onClose?.(); }, 0),
        });

      },
    }, () => this.remindElder()), 1400);
  }

  /** A house the player built on their land (its plot's id), as opposed to a flat or house rented or bought */
  private isPlotHome(id: string): boolean {
    return id !== 'main' && !id.startsWith('prop:');
  }

  /** Generators of the house the player is in, stood in its compound. A flat has no compound of its own. */
  private syncCompoundGenerators(): void {
    const id = this.currentHome();
    if (!this.isPlotHome(id)) return;
    const decor = HouseDecorationSystem.getInstance();
    if (decor.homeId !== id) return;
    const types = decor.placed
      .filter((item) => item.modelType === 'generator_big' || item.modelType === 'generator_small')
      .map((item) => item.modelType)
      .sort((a, b) => Number(b === 'generator_big') - Number(a === 'generator_big'));
    this.plotWorld.setCompoundGenerators(id, types.map((model) => decor.createFurniture3DMesh(model)));
  }

  /** The flat or house the player is at home in now, if it is one rented or bought (not a built house) */
  private homeProperty() {
    const id = this.currentHome();
    if (this.isPlotHome(id)) return null;
    const propId = id === 'main' ? this.legacyMainHome() : id.slice('prop:'.length);
    return this.myHomes().find((p) => p.id === propId) ?? null;
  }

  /** The home gone into is home from now on: the Home button goes back to it, after a reload too */
  private setHomeNow(id: string): void {
    this.homeNow = id;
    try {
      localStorage.setItem(profileKey('nl_home_now_v1'), id);
    } catch {
      // Kept for this visit
    }
  }

  private currentHome(): string {
    if (this.homeNow === null) {
      try {
        this.homeNow = localStorage.getItem(profileKey('nl_home_now_v1'));
      } catch {
        this.homeNow = null;
      }
    }
    const homes = this.myHomes();
    const held = this.homeNow;
    // The one last gone into, while it is still theirs
    if (held) {
      if (this.isPlotHome(held)) {
        if (this.land.livesIn(held)) return held;
      } else {
        const propId = held === 'main' ? this.legacyMainHome() : held.slice('prop:'.length);
        if (homes.some((p) => p.id === propId)) return held;
      }
    }
    // Else the old home if it is still theirs, else the best they have, else a house they built
    const legacy = this.legacyMainHome();
    if (legacy && homes.some((p) => p.id === legacy)) return 'main';
    const best = this.mainHome();
    if (best) return this.homeKey(best.id);
    return this.land.homes()[0]?.id ?? 'main';
  }

  private cityLabel(id: string): string {
    return (CITY_NAME as Record<string, string>)[id] ?? id;
  }

  /** A place in another city is reached by a flight, a coach, or the player's own jet. This opens that choice. */
  private flyInstead(otherCity: string): void {
    const there = this.cityLabel(otherCity);
    const here = this.cityLabel(this.world.cityManager.currentCityId);
    this.hud.showDialogueModal({
      speakerName: there,
      speakerRole: 'Another city',
      speakerAvatar: '✈️',
      dialogueText: `That is in ${there}. You are in ${here}. You go there by air or by coach.`,
      choices: [
        { id: 'fly', label: `Fly or take the coach to ${there}`, onSelect: () => this.hud.interstateModal.open(this.world.cityManager.currentCityId) },
        { id: 'stay', label: 'Stay here', onSelect: () => undefined },
      ],
    });
  }

  /** Which city a home is in. A plot carries its city; a flat or house does too. An old home with none recorded is in Lagos. */
  private cityOfHome(id: string): string {
    if (this.isPlotHome(id)) return this.land.plot(id)?.city ?? 'lagos';
    const propId = id === 'main' ? this.legacyMainHome() : id.startsWith('prop:') ? id.slice('prop:'.length) : id;
    return this.myHomes().find((p) => p.id === propId)?.cityId || 'lagos';
  }

  private homeAddress(id: string): string {
    if (this.isPlotHome(id)) {
      const plot = this.land.plot(id);
      return plot ? `${plot.name}, ${plot.street}` : 'your house';
    }
    const propId = id === 'main' ? this.legacyMainHome() : id.startsWith('prop:') ? id.slice('prop:'.length) : id;
    const prop = this.myHomes().find((p) => p.id === propId);
    return prop?.location || prop?.name || 'your house';
  }

  private ownsHome(id: string): boolean {
    if (!id) return false;
    if (this.isPlotHome(id)) return this.land.livesIn(id);
    const propId = id === 'main' ? this.legacyMainHome() : id.startsWith('prop:') ? id.slice('prop:'.length) : id;
    return !!propId && this.myHomes().some((p) => p.id === propId);
  }

  /** A home in the city the player is standing in: the one they last chose, else any flat, house or plot here. */
  private homeInThisCity(): string | null {
    const here = this.world.cityManager.currentCityId;
    const current = this.currentHome();
    if (this.ownsHome(current) && this.cityOfHome(current) === here) return current;
    for (const prop of this.myHomes()) {
      if ((prop.cityId || 'lagos') === here) return this.homeKey(prop.id);
    }
    for (const plot of this.land.homes()) {
      if (plot.city === here) return plot.id;
    }
    return null;
  }

  /** A home that is not in this city, so Home can say where it is. */
  private homeSomewhereElse(): { city: string; address: string } | null {
    const here = this.world.cityManager.currentCityId;
    const current = this.currentHome();
    if (this.ownsHome(current) && this.cityOfHome(current) !== here) return { city: this.cityOfHome(current), address: this.homeAddress(current) };
    for (const prop of this.myHomes()) {
      const city = prop.cityId || 'lagos';
      if (city !== here) return { city, address: prop.location || prop.name };
    }
    for (const plot of this.land.homes()) {
      if (plot.city !== here) return { city: plot.city, address: `${plot.name}, ${plot.street}` };
    }
    return null;
  }

  /** A hotel room the player has checked into in this city. Home goes there. */
  private hotelStayHere(): string | null {
    const here = this.world.cityManager.currentCityId;
    if (here === 'lagos') {
      const nicon = niconStay.current();
      if (nicon) return nicon.room > 900 ? 'interior_place_nicon-hotel-suite' : 'interior_place_nicon-hotel-room';
      return HotelStay.get().current() ? 'interior_place_eko-grand-suite' : null;
    }
    return TownStay.get(`${here}-town-hotel`).current() ? `interior_place_${here}-town-suite` : null;
  }

  private hotelLobbyId(): string {
    const here = this.world.cityManager.currentCityId;
    return here === 'lagos' ? 'roadside-eko-grand-hotel' : `roadside-${here}-town-hotel`;
  }

  /** Into a room, out of whatever room they are in first. */
  private async enterPlace(id: string): Promise<void> {
    const rooms = this.world.interiorManager;
    this.world.worldMap.deactivate();
    if (rooms.isPlayerInside()) await rooms.exitCurrentInterior(this.player, this.cameraManager, this.hud, this.world);
    await rooms.enterInterior(id, this.player, this.cameraManager, this.hud, this.world);
  }

  private enterHotelHere(): void {
    void this.enterPlace(this.hotelLobbyId());
  }

  /** The only home is in another city. Fly back, or take a room where they stand. */
  private homeIsElsewhere(city: string, address: string): void {
    const there = this.cityLabel(city);
    this.hud.currentNavMode = 'street';
    document.getElementById('nav-btn-home')?.classList.remove('active');
    this.hud.showDialogueModal({
      speakerName: 'Your home',
      speakerRole: there,
      speakerAvatar: '🏠',
      dialogueText: `Your home is in ${there} (${address}). Fly back, or check into a hotel here.`,
      choices: [
        { id: 'fly', label: 'Fly back', onSelect: () => this.hud.interstateModal.open(this.world.cityManager.currentCityId) },
        { id: 'hotel', label: 'Check into a hotel here', onSelect: () => this.enterHotelHere() },
        { id: 'stay', label: 'Stay here', onSelect: () => undefined },
      ],
    });
  }

  private canGoHome(): boolean {
    if (BackendService.getInstance().hasHome()) return true;
    this.hud.currentNavMode = 'street';
    document.getElementById('nav-btn-home')?.classList.remove('active');
    if (UIStateManager.getInstance().isMode('house')) {
      UIStateManager.getInstance().setMode(this.world.interiorManager.isPlayerInside() ? 'interior' : 'street');
    }
    const evicted = Dues.get().recentlyEvicted();
    if (evicted) {
      this.hud.showDialogueModal({
        speakerName: 'Alhaji Lateef',
        speakerRole: `Landlord, ${evicted.name}`,
        speakerAvatar: '🔒',
        dialogueText: `The locks on ${evicted.name} were changed on ${dayLabel(evicted.day)}, when the rent was still not paid. Your key no longer opens it. Find another place in Houses on your phone. Or check into a hotel here.`,
        choices: [
          { id: 'hotel', label: 'Check into a hotel here', onSelect: () => this.enterHotelHere() },
          { id: 'stay', label: 'Not now', onSelect: () => undefined },
        ],
      });
      return false;
    }
    this.hud.showDialogueModal({
      speakerName: 'No home yet',
      speakerRole: 'Housing',
      speakerAvatar: '🔑',
      dialogueText: 'You do not own or rent a place yet. Open Houses on your phone to rent or buy one, then come back. Or check into a hotel here.',
      choices: [
        { id: 'hotel', label: 'Check into a hotel here', onSelect: () => this.enterHotelHere() },
        { id: 'stay', label: 'Not now', onSelect: () => undefined },
      ],
    });
    return false;
  }

  /** Into one of the player's own homes, from wherever they stand on its ground; out again at the same spot */
  private goHomeTo(homeId: string): void {
    const chosen = this.land.livesIn(homeId) ? homeId : this.myHomes().some((p) => p.id === homeId) ? this.homeKey(homeId) : null;
    if (!chosen) {
      showGameToast('That house is not ready to live in yet.', 'info', 3600);
      return;
    }
    this.setHomeNow(chosen);
    void this.world.interiorManager.enterInterior('residence', this.player, this.cameraManager, this.hud, this.world, { returnTo: this.player.position.clone().setY(0), returnYaw: this.player.mesh.rotation.y });
  }

  private ambienceClock: number | undefined;
  /** Talking to people in the street */
  public streetTalk: StreetTalk | null = null;
  public fleetSheet!: FleetSheet;
  public profileSheet!: ProfileSheet;
  public stateHouse!: StateHouseSheet;

  /** At Ladipo: each of the player's vehicles, what it needs, and a full repair for the price of the work */
  private offerRepairs(): void {
    const garage = this.garage;
    const mine = garage.mine().filter((r) => r.condition < 99);
    if (!mine.length) {
      showGameToast('🔧 "Your motors dey kampe. Nothing to fix." The mechanic waves you off.', 'info', 4000);
      return;
    }
    this.hud.showDialogueModal({
      speakerName: 'Oga Mechanic',
      speakerRole: 'Ladipo Auto Market',
      speakerAvatar: '🔧',
      dialogueText: 'Which one we dey fix? I go do am like new.',
      choices: mine.map((r) => {
        // At the market itself, a little under the collected service
        const model = vehicleModel(r.modelId);
        const cost = model ? Math.round((serviceCost(model, r.condition) * 0.85) / 5000) * 5000 : Math.round((100 - r.condition) * 5000);
        const name = model?.name ?? 'Vehicle';
        return {
          id: r.id,
          label: `${name} · ${Math.round(r.condition)}% condition`,
          badge: `₦${cost.toLocaleString()}`,
          onSelect: () => {
            if (!BackendService.getInstance().pay(cost, `Repair at Ladipo, ${name}`, 'SHOP_PURCHASE')) {
              showGameToast(`The repair is ₦${cost.toLocaleString()}. You do not have it.`, 'warning', 3600);
              return;
            }
            void garage.repair(r.id).then(() => showGameToast(`🔧 Your ${name} is like new: 100% condition.`, 'success', 4000));
          },
        };
      }),
    });
  }
  public readonly politics = Politics.get();
  public readonly companies = Companies.get();
  public readonly supermarket = Supermarket.get();
  public companyStaff: CompanyStaff | null = null;

  /** The governor's convoy on its runs, and the player's own when they have hired one */
  public convoys: Convoys | null = null;
  /** People knocked down by the player's car, and the ambulances and police that come */
  public accidents: RoadAccidents | null = null;
  private connectConvoys(): void {
    const convoys = new Convoys();
    this.convoys = convoys;
    convoys.say = (text) => { if (!this.travelling() && !this.world.interiorManager.isPlayerInside()) showGameToast(text, 'warning', 5000); };
    convoys.siren = (level) => SoundEngine.getInstance().playSiren(level);
    this.scene.add(convoys.group);
    this.world.cityManager.addToLagos(convoys.group, []);
    // A hired convoy clears the road: nothing pulling over for it stops the player's car
    DrivableVehicle.clearsTraffic = () => this.player.isDriving && convoys.escort.active(this.world.skyEnvironment.day);
  }

  private moveConvoys(delta: number): void {
    const convoys = this.convoys;
    if (!convoys) return;
    const sky = this.world.skyEnvironment;
    const vehicle = this.player.isDriving ? this.player.currentVehicle : null;
    convoys.update(delta, {
      hour: sky.currentHour,
      day: sky.day,
      player: this.player.position,
      driving: vehicle ? { x: vehicle.mesh.position.x, z: vehicle.mesh.position.z, yaw: vehicle.mesh.rotation.y } : null,
      inLagos: this.world.cityManager.currentCityId === 'lagos' && !this.world.interiorManager.isPlayerInside(),
    });
    // The ambulances on their way to someone knocked down, and away again, pull the traffic aside too
    const accidents = this.accidents;
    accidents?.update(delta);
    this.world.trafficSpawner.sirens = accidents?.sirens.length ? [...convoys.sirens, ...accidents.sirens] : convoys.sirens;
  }

  /** A police escort or a full convoy, hired at the Police Command: paid once, for its days */
  private hireEscort(level: EscortLevel, host?: PlaceHost): void {
    const offer = ESCORTS[level];
    const convoys = this.convoys;
    if (!convoys) return;
    const day = this.world.skyEnvironment.day;
    if (convoys.escort.active(day) && convoys.escort.level === level) {
      host?.say(`Your ${offer.name.toLowerCase().replace(/^a /, '')} is with you till the end of day ${convoys.escort.until + 1}.`, 'info');
      return;
    }
    const command = `${this.cityLabel(this.world.cityManager.currentCityId)} Police Command`;
    if (!BackendService.getInstance().pay(offer.price, `${offer.name}, ${command}`, 'SHOP_PURCHASE')) {
      host?.say(`That is ₦${offer.price.toLocaleString()}. You do not have it.`, 'warning');
      return;
    }
    convoys.escort.set(level, day + offer.days - 1);
    host?.say(`${offer.name} is yours for ${offer.days} days. They will follow you whenever you drive, sirens on.`, 'success');
  }

  /** The venues' timetable runs on the game's clock, and the player hears when a show comes on */
  private eventsSeen: { day: number; hour: number } | null = null;
  private connectEvents(): void {
    const sky = this.world.skyEnvironment;
    EventClock.now = () => ({ day: sky.day, hour: sky.currentHour });
  }

  /** On a flight or a road ride: what is happening on the street is not told */
  private travelling(): boolean {
    return this.flightExperience.isActive || this.roadRideExperience.isActive;
  }

  private tellEvents(): void {
    const now = EventClock.now();
    const was = this.eventsSeen;
    this.eventsSeen = now;
    if (!was || this.world.cityManager.currentCityId !== 'lagos' || this.travelling()) return;
    for (const event of startedBetween(was.day, was.hour, now.day, now.hour)) {
      const venue = PLACE_SPECS.find((spec) => spec.key === event.venue)?.name ?? event.venue;
      showGameToast(`🔴 LIVE now at ${venue}: ${event.title}. See What’s on in your phone.`, 'info', 6000);
    }
  }

  /** Does something out in the street: if the player is in a room, they come out of it first */
  private outThen(then: () => void): void {
    const rooms = this.world.interiorManager;
    if (rooms.isPlayerInside()) void rooms.exitCurrentInterior(this.player, this.cameraManager, this.hud, this.world).then(then);
    else then();
  }

  /** The businesses the player owns, run as companies: staff and branches lift the takings, and each day closes with a report */
  private connectCompanies(): void {
    const companies = this.companies;
    const sky = this.world.skyEnvironment;
    companies.today = () => sky.day;
    companies.dayName = (day) => new Date(2026, 9, 7 + day).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
    // Staff and branches lift a business's takings, and so do its adverts on the expressway
    BackendService.takings = (biz, own) => companies.perCycle(biz, own) * Adverts.get().lift(biz.id);
    BackendService.onTakings = (id, amount) => companies.took(id, amount);
    // A day's luck for each business; a test browser leaves it out unless the test turns it on
    Companies.luckOn = () => !navigator.webdriver || !!(window as unknown as { __luckOn?: boolean }).__luckOn;
    // The supermarket takes what customers buy off its shelves, which its stackers keep filled
    BackendService.sales = (biz, cycles) => (biz.id === SUPERMARKET ? Supermarket.get().trade(cycles, companies.lift(biz.id), companies.count(biz.id, 'stacker')) : null);
    companies.onReports = (reports) => {
      reports.forEach(({ business, report }, i) => {
        const line = `📊 ${business.name}, ${companies.dayName(report.day)}: took ₦${report.takings.toLocaleString()} · wages ₦${report.wages.toLocaleString()}${report.rent ? ` · rent ₦${report.rent.toLocaleString()}` : ''} · tax ₦${report.tax.toLocaleString()} · ${report.profit >= 0 ? 'profit' : 'loss'} ₦${Math.abs(report.profit).toLocaleString()}${report.banked ? ` · ₦${report.banked.toLocaleString()} banked by the manager` : ''}${report.event ? `. ${report.event}` : ''}${report.note ? `. ${report.note}` : ''}`;
        setTimeout(() => showGameToast(line, report.note ? 'warning' : 'info', 7000), i * 1500);
      });
    };
    const lagos = this.world.cityManager;
    this.companyStaff = new CompanyStaff({
      find: (id) => this.world.interactiveObjects.find((o) => o.id === id),
      add: (o) => lagos.addLagosInteractive(o),
      remove: (o) => lagos.removeLagosInteractive(o),
      hour: () => sky.currentHour,
    });
    this.scene.add(this.companyStaff.group);
    lagos.addToLagos(this.companyStaff.group, []);
  }

  /** The government the players elect: its laws in force for everyone, its house to visit, its polling unit */
  private connectGovernment(): void {
    Employment.payBoost = Policies.pay;
    BackendService.revenueBoost = Policies.business;
    RideService.fareFactor = Policies.transport;
    hawkerPrices.factor = Policies.hawkers;
    petrolPolicy.factor = Policies.petrol;
    const politics = this.politics;
    this.stateHouse = new StateHouseSheet({
      name: () => this.player.config.name,
      knownPlayers: () => [...this.network.remotePlayers.values()].map((r) => ({ id: r.id, name: r.name })),
    });
    // Each new week the votes are counted, by whichever game sees the week turn first
    void politics.refresh();
    window.setInterval(() => void politics.refresh(), 60_000);
  }
  /** The player's ties with other players (closeness, family, bae, jobs) */
  public readonly profileTies = Ties.get();

  /**
   * Players to one another: each shows a card and a CV made from their own records; they chat,
   * become family or bae, and hire one another for jobs that are paid when done.
   */
  private connectProfiles(): void {
    const net = this.network;
    const ties = Ties.get();
    NetworkManager.profile = () => myProfile(net.localId, { skin: this.player.config.skinTone });
    const doing = (r: RemotePlayer) => (r.driving ? 'driving' : r.seated ? 'sitting down' : r.isMoving ? 'walking about' : 'hanging out');
    const sheet = new ProfileSheet({
      me: () => ({ id: net.localId, profile: myProfile(net.localId, { skin: this.player.config.skinTone }) }),
      other: (id) => {
        const r = net.remotePlayers.get(id);
        if (!r) return null;
        const place = r.place ? this.world.interiorManager.nameOfPlace(r.place) ?? 'a building' : null;
        const where = place ? `Here at ${place}` : `On ${this.world.getDistrictAtPosition(r.mesh.position).sub || 'the street'}`;
        return { name: r.name, profile: r.profile, where: `${where} · ${doing(r)}` };
      },
      sendMessage: (toId, text) => net.sendDirectMessage(toId, text),
      sendTie: (toId, kind) => net.sendTie(toId, kind),
      sendOffer: (offer) => net.sendOffer(offer),
      sendOfferUpdate: (toId, id, state, rating) => net.sendOfferUpdate(toId, id, state, rating),
      pay: (toId, amount, memo) => {
        const sent = net.sendTransfer(toId, amount, memo, 'bank');
        return sent.success ? null : sent.message;
      },
      openLook: () => this.hud.openWardrobe(),
    });
    this.profileSheet = sheet;
    this.hud.onOpenProfile = (id) => sheet.open(id);
    const nameOf = (id: string, fallback: string) => net.remotePlayers.get(id)?.name ?? fallback;
    net.onTie = (fromId, fromName, kind) => {
      if (kind === 'family_ask') sheet.ask(fromId, fromName, 'family');
      else if (kind === 'bae_ask') {
        // A bae is asked only by someone close enough; otherwise it is turned down for them
        if (ties.closeness(fromId) >= BAE_AT || ties.bae()?.id === fromId) sheet.ask(fromId, fromName, 'bae');
        else net.sendTie(fromId, 'bae_no');
      } else if (kind === 'family_yes') {
        ties.addFamily(fromId, fromName);
        showGameToast(`👪 @${fromName} said yes: you are family now.`, 'success', 4000);
      } else if (kind === 'bae_yes') {
        ties.setBae(fromId, fromName);
        showGameToast(`💘 @${fromName} said yes!`, 'success', 4000);
      } else {
        showGameToast(`@${fromName} said not now.`, 'info', 3200);
      }
    };
    net.onOffer = (offer) => {
      ties.keep(offer);
      showGameToast(`🧰 @${offer.employerName} wants to hire you: ${ROLES.find((r) => r.id === offer.role)?.name}, ₦${offer.fee.toLocaleString()}.`, 'info', 5000);
      sheet.offered(offer);
    };
    net.onOfferUpdate = (id, fromId, state, rating) => {
      const offer = ties.offer(id);
      // Only the other side of the job can move it on
      if (!offer || (fromId !== offer.employerId && fromId !== offer.workerId)) return;
      const moved = ties.advance(id, state, rating);
      if (!moved) return;
      const who = nameOf(fromId, fromId === offer.workerId ? offer.workerName : offer.employerName);
      if (state === 'accepted') showGameToast(`🧰 @${who} took the job.`, 'success', 3600);
      else if (state === 'declined') showGameToast(`@${who} turned the job down.`, 'info', 3600);
      else if (state === 'done') {
        showGameToast(`✅ @${who} says the job is done. Pay them in My hustle.`, 'success', 5000);
        sheet.openJobs();
      } else if (state === 'paid') {
        ties.grow(fromId, who, 8);
        showGameToast(`⭐ @${who} paid ₦${offer.fee.toLocaleString()} and rated you ★${moved.rating ?? '-'}.`, 'success', 5000);
        net.broadcastProfile();
      }
    };
  }
  public pumpSheet!: PumpSheet;
  /** The filling station whose pump is open */
  private pumpAt: Station | null = null;
  /** A jet taking off or a yacht out on the lagoon, with the player aboard */
  private ride: { craft: THREE.Group; t: number; total: number; deck: number; hidden: boolean; view?: { distance: number; pitch: number }; path: (p: number) => { x: number; y: number; z: number; dx: number; dz: number; pitch: number }; end: () => void } | null = null;

  /** The player going up the stair into their own jet: from its foot to the door, then away */
  private boarding: { craft: THREE.Group; t: number; view: { distance: number; pitch: number }; end: () => void } | null = null;

  private stepBoarding(delta: number): void {
    const b = this.boarding;
    if (!b) return;
    b.t += delta;
    const data = b.craft.userData as { boarding: THREE.Vector3; door: THREE.Vector3; length: number };
    const foot = b.craft.localToWorld(data.boarding.clone());
    const door = b.craft.localToWorld(data.door.clone());
    const out = foot.clone().sub(door).setY(0).normalize();
    const start = foot.clone().addScaledVector(out, 3.2);
    const across = 1.9, up = 2.6;
    const p = b.t < across ? start.lerp(foot, b.t / across) : foot.clone().lerp(door, Math.min(1, (b.t - across) / up));
    this.player.actor.scripted = true;
    this.player.mesh.position.copy(p);
    this.player.position.copy(p);
    this.player.mesh.rotation.y = Math.atan2(-out.x, -out.z);
    if (b.t < across + up) this.player.walkOnTheSpot(delta);
    else this.player.mesh.visible = false;
    // Seen from ahead of the wing, back far enough for the whole jet
    this.cameraManager.distance = Math.max(11, data.length * 0.72);
    this.cameraManager.pitch = 0.2;
    if (b.t < across + up + 0.9) return;
    this.boarding = null;
    this.player.actor.scripted = false;
    this.player.mesh.position.set(start.x, 0, start.z);
    this.player.position.copy(this.player.mesh.position);
    this.cameraManager.distance = b.view.distance;
    this.cameraManager.pitch = b.view.pitch;
    b.end();
  }

  /** Moves the craft along its way and keeps the player aboard; nothing else moves them meanwhile */
  private stepRide(delta: number): void {
    const ride = this.ride;
    if (!ride) return;
    ride.t += delta;
    const p = Math.min(1, ride.t / ride.total);
    const at = ride.path(p);
    ride.craft.position.set(at.x, at.y, at.z);
    ride.craft.quaternion.setFromEuler(new THREE.Euler(0, Math.atan2(-at.dz, at.dx), at.pitch, 'YZX'));
    this.player.stopMoving();
    this.player.mesh.position.set(at.x, at.y + ride.deck, at.z);
    this.player.position.copy(this.player.mesh.position);
    this.player.mesh.rotation.y = Math.atan2(at.dx, at.dz);
    // The camera stands well back and above, so the whole craft is in view
    if (!ride.view) {
      ride.view = { distance: this.cameraManager.distance, pitch: this.cameraManager.pitch };
      this.cameraManager.distance = Math.max(14, (ride.craft.userData.length as number) * 1.1);
      this.cameraManager.pitch = 0.42;
    }
    // Behind the craft, swinging round with it
    const behind = Math.atan2(at.dx, at.dz) + Math.PI;
    const turn = Math.atan2(Math.sin(behind - this.cameraManager.yaw), Math.cos(behind - this.cameraManager.yaw));
    this.cameraManager.yaw += turn * Math.min(1, delta * 2);
    if (p >= 1) {
      this.ride = null;
      this.player.mesh.visible = true;
      this.cameraManager.distance = ride.view.distance;
      this.cameraManager.pitch = ride.view.pitch;
      ride.end();
    }
  }

  /**
   * The player's own jet from wherever they are: up its stair at the airfield in Lagos, or from the
   * apron in Abuja or Port Harcourt, where the crew has brought her in. Then the whole flight, from
   * her own cabin or seen from outside, down to the other city's apron.
   */
  private flyJetFrom(uid: string, to: CityId): void {
    const here = this.world.cityManager.currentCityId;
    const owned = Fleet.get().mine('jet').find((c) => c.uid === uid);
    const from = AIRPORTS[here as FlightCity], there = AIRPORTS[to as FlightCity];
    if (!owned || !from || !there || to === here || this.ride || this.boarding || this.flightExperience.isActive) return;
    const fuel = to === 'abuja' || here === 'abuja' ? 2_500_000 : 2_000_000;
    const paid = BackendService.getInstance().processTransaction({ type: 'TRAVEL_COST', amount: fuel, description: `Fuel and crew, "${owned.name}" to ${there.city}` });
    if (!paid.success) {
      showGameToast(`Fuel and crew come to ₦${fuel.toLocaleString()}. You do not have it.`, 'warning', 4000);
      return;
    }
    const away = () => {
      const details: FlightDetails = {
        flightCode: `"${owned.name}"`,
        airlineName: owned.name,
        travelClass: 'Your jet',
        tailNumber: registration(owned.name),
        originId: here,
        destinationId: to,
        originCode: from.code,
        destinationCode: there.code,
        originName: here === 'lagos' ? 'Eko Executive Airfield' : from.name,
        destinationName: there.name,
        durationSeconds: 120,
        jet: { uid, modelId: owned.modelId, paint: fleetColour(owned.colour), name: owned.name, to: there.city },
      };
      // The fuel is paid and the player is aboard: if the game closes now, they still arrive
      this.saveArrivalInTransit(to);
      InteractionDirector.get().forceFree(this.player.actor);
      this.player.stopMoving();
      this.hud.hideInteractionCard();
      this.world.setStreetModeVisibility(false);
      this.player.mesh.visible = false;
      this.flightExperience.startFlight(details);
      this.transitHUD.showFlightHUD(details);
    };
    const craft = here === 'lagos' ? this.world.expressway.roadside.craft.get(uid) : undefined;
    if (!craft?.userData.boarding) {
      if (this.world.interiorManager.isPlayerInside()) void this.world.interiorManager.exitCurrentInterior(this.player, this.cameraManager, this.hud, this.world);
      showGameToast(`✈️ Your crew has "${owned.name}" on the apron, ready to go to ${there.city}.`, 'info', 3600);
      window.setTimeout(away, 900);
      return;
    }
    showGameToast(`✈️ "${owned.name}" is fuelled and waiting. Welcome aboard.`, 'info', 4000);
    this.player.stopMoving();
    this.hud.hideInteractionCard();
    this.boarding = { craft, t: 0, view: { distance: this.cameraManager.distance, pitch: this.cameraManager.pitch }, end: away };
    // From ahead of the stair, looking back along her side
    const out = craft.localToWorld((craft.userData.boarding as THREE.Vector3).clone()).sub(craft.localToWorld((craft.userData.door as THREE.Vector3).clone()));
    const nose = new THREE.Vector3(1, 0, 0).applyQuaternion(craft.quaternion);
    this.cameraManager.yaw = Math.atan2(out.x + nose.x * Math.abs(out.length()) * 0.55, out.z + nose.z * Math.abs(out.length()) * 0.55);
  }

  /** Down: the player steps out beside their jet in Lagos, or on the apron of the city they came to */
  private landOwnJet(flight: FlightDetails): void {
    const jet = flight.jet!;
    this.world.setStreetModeVisibility(true);
    this.player.mesh.visible = true;
    this.arriveInCity(flight.destinationId);
    const craft = flight.destinationId === 'lagos' ? this.world.expressway.roadside.craft.get(jet.uid) : undefined;
    const there = AIRPORTS[flight.destinationId as FlightCity]?.city ?? flight.destinationName;
    if (craft?.userData.boarding) {
      const foot = craft.localToWorld((craft.userData.boarding as THREE.Vector3).clone());
      this.player.stopMoving();
      this.player.mesh.position.set(foot.x, 0, foot.z);
      this.player.position.copy(this.player.mesh.position);
      this.cameraManager.snapToPlayer(this.player, 'street');
      showGameToast(`🛬 "${jet.name}" is home. You are on your own apron in Lagos.`, 'success', 5000);
    } else {
      this.standOnApron(flight.destinationId);
      // Clear of the airliner that works that stand, most of the way to the terminal's door
      const apron = this.world.airportOf(flight.destinationId)?.apron;
      if (apron) {
        this.player.mesh.position.lerpVectors(apron.door, apron.steps, 0.4).setY(0);
        this.player.position.copy(this.player.mesh.position);
        this.cameraManager.snapToPlayer(this.player, 'street');
      }
      showGameToast(`🛬 "${jet.name}" has landed you in ${there}. She will be ready when you want to go.`, 'success', 6000);
    }
    this.saveWorldState();
    CloudSyncService.getInstance().saveNow();
  }

  /** Takes the player out on the lagoon in their own yacht, round and back to the berth */
  private cruise(uid: string): void {
    if (this.world.cityManager.currentCityId !== 'lagos') {
      this.flyInstead('lagos');
      return;
    }
    const craft = this.world.expressway.roadside.craft.get(uid);
    const owned = Fleet.get().mine('yacht').find((c) => c.uid === uid);
    if (!craft || !owned || this.ride || this.boarding) return;
    const home = (craft.userData.home as THREE.Vector3).clone();
    const length = (craft.userData.length as number) ?? 15;
    const centre = { x: 280, z: -1760 };
    const radius = 190;
    const into = { x: centre.x, z: centre.z + radius };
    const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
    showGameToast(`🛥️ All aboard "${owned.name}"! Out on the lagoon.`, 'info', 3500);
    this.ride = {
      craft, t: 0, total: 42, deck: (craft.userData.top as number) ?? 2, hidden: false,
      path: (p) => {
        if (p < 0.12) {
          const t = p / 0.12;
          return { x: lerp(home.x, into.x, t), y: home.y, z: lerp(home.z, into.z, t), dx: into.x - home.x, dz: into.z - home.z, pitch: 0 };
        }
        if (p < 0.88) {
          const a = ((p - 0.12) / 0.76) * Math.PI * 2;
          return { x: centre.x + Math.sin(a) * radius, y: home.y + Math.sin(a * 6) * 0.08, z: centre.z + Math.cos(a) * radius, dx: Math.cos(a), dz: -Math.sin(a), pitch: Math.sin(a * 5) * 0.02 };
        }
        const t = (p - 0.88) / 0.12;
        return { x: lerp(into.x, home.x, t), y: home.y, z: lerp(into.z, home.z, t), dx: home.x - into.x, dz: home.z - into.z, pitch: 0 };
      },
      end: () => {
        craft.position.copy(home);
        craft.rotation.set(0, 0, 0);
        this.player.mesh.position.set(home.x - length * 0.2, 0, MARINA.pierZ);
        this.player.position.copy(this.player.mesh.position);
        const backend = BackendService.getInstance();
        backend.modifyNeed('fun', 40);
        backend.modifyNeed('social', 25);
        showGameToast(`What a ride! Sunset on the lagoon in "${owned.name}". Fun +40, Social +25.`, 'success', 5000);
      },
    };
  }
  private lastDrivenZ: number | null = null;
  private lastDrivenX = 0;
  private rushToldAt = -1;

  /**
   * Driving: the toll is paid passing the gate to Lekki (either way), and at rush hour whoever goes
   * up the expressway is told what they are in for.
   */
  private onTheExpressway(): void {
    const car = this.player.isDriving ? this.player.currentVehicle : null;
    if (!car || this.world.cityManager.currentCityId !== 'lagos') {
      this.lastDrivenZ = null;
      return;
    }
    const z = car.mesh.position.z;
    const x = car.mesh.position.x;
    const before = this.lastDrivenZ;
    const beforeX = this.lastDrivenX;
    this.lastDrivenZ = z;
    this.lastDrivenX = x;
    if (before === null) return;
    if ((beforeX - TOLL_X) * (x - TOLL_X) < 0 && Math.abs(z - LEKKI.z) < LEKKI.half + 4) {
      const toll = Math.round(400 * Policies.toll());
      if (toll === 0) showGameToast('🛣️ No toll this week: the Senator made the roads toll-free.', 'info', 3200);
      else {
        const paid = BackendService.getInstance().processTransaction({ type: 'TRAVEL_COST', amount: toll, description: 'Lekki toll plaza (eTag)' });
        showGameToast(paid.success ? `🛣️ Toll ₦${toll} paid by eTag. Safe journey!` : '🛣️ eTag empty: the toll could not be paid. Top up soon o.', paid.success ? 'info' : 'warning', 3200);
      }
    }
    if (Math.abs(x) > EXPRESS.half + 2) return;
    // Entering the expressway at rush hour
    if (before > MAIN_ROAD.zMin && z <= MAIN_ROAD.zMin && isRushHour(this.world.skyEnvironment.currentHour) && this.world.skyEnvironment.day !== this.rushToldAt) {
      this.rushToldAt = this.world.skyEnvironment.day;
      showGameToast('🚗 Rush hour! Third Mainland is packed. Na Lagos be this: hold your patience.', 'warning', 4200);
    }
  }
  private solidsByCity = new Map<string, Solids>();
  private waysByCity = new Map<string, Wayfinder>();
  private builtOnPlots = '';

  /** Finds the way on foot in the city the player is in. Nothing while they are indoors. */
  public waysHere(): Wayfinder | null {
    const solids = this.solidsHere();
    if (!solids) return null;
    const city = this.world.cityManager.currentCityId;
    // A car left standing somewhere new (one the player drove and parked) changes the ways round it
    const standing = city === 'lagos' ? this.standingCars().map((car) => `${Math.round(car.x)},${Math.round(car.z)}`).join(';') : '';
    if (standing !== this.carsStanding) {
      this.carsStanding = standing;
      this.waysByCity.delete('lagos');
    }
    let ways = this.waysByCity.get(city);
    if (!ways) {
      // Abuja and Port Harcourt are whole planned cities: their ground in metre squares, the other cities' maps let go
      const ground = city === 'abuja' ? { minX: -580, maxX: 580, minZ: -280, maxZ: 800, cell: 1 } : city === 'port_harcourt' ? { minX: -570, maxX: 560, minZ: -290, maxZ: 570, cell: 1 } : undefined;
      if (ground) for (const other of [...this.waysByCity.keys()]) if (other !== 'lagos') this.waysByCity.delete(other);
      ways = new Wayfinder(city === 'lagos' ? new Solids([...this.standingIn(city), ...this.world.streetLamps(), ...this.parkedCars()]) : solids, zonesFor(city), city === 'lagos' ? NO_CROSSING : [], ground);
      this.waysByCity.set(city, ways);
    }
    return ways;
  }

  private carsStanding = '';

  /** The cars that can be driven, standing in Lagos with nobody at the wheel */
  private standingCars(): CarBody[] {
    return this.world.vehicles.drivableVehicles
      .filter((v) => v.city === 'lagos' && !v.driver)
      .map((v) => ({ ...bodyOf(v.mesh, { x: 0, z: 0, yaw: 0, halfWidth: 0, halfLength: 0 }) }));
  }

  /** Cars that are parked for good in Lagos, as rectangles on the ground: walks are planned round them */
  private parkedCars(): Obstruction[] {
    const cars: CarBody[] = [];
    this.world.trafficSpawner.cars(0, 0, 1000, cars);
    const parked = cars.filter((car) => car.parked).map((car) => ({ ...car }));
    for (const group of this.world.vehicles.parkedVehicles) parked.push({ ...bodyOf(group, { x: 0, z: 0, yaw: 0, halfWidth: 0, halfLength: 0 }) });
    parked.push(...this.standingCars());
    return parked.map((car, index) => ({ ...this.groundOfCar(car), owner: `Parked car #${index}` }));
  }

  /** The ground a car takes, as a rectangle */
  private groundOfCar(car: CarBody): Obstruction {
    const c = Math.abs(Math.cos(car.yaw));
    const s = Math.abs(Math.sin(car.yaw));
    const hx = car.halfWidth * c + car.halfLength * s;
    const hz = car.halfWidth * s + car.halfLength * c;
    return { owner: 'Parked car', structure: false, height: 1.5, minX: car.x - hx, maxX: car.x + hx, minZ: car.z - hz, maxZ: car.z + hz };
  }

  /** The way on foot from where the player stands to a point in the city they are in. */
  public wayTo(x: number, z: number): Way | null {
    const from = this.player.position;
    return this.wayOn(from.x, from.z, x, z);
  }

  /** The ground about somebody walking in a part of Lagos away from Broad Street, and when it was looked over */
  private waysAbout: { ways: Wayfinder; x: number; z: number; at: number; solids: number } | null = null;

  /**
   * A way on foot. The middle of Lagos is mapped once; everywhere else (Victoria Island, Ikoyi, Lekki, the
   * mainland) the hundred metres round whoever is walking are looked over as they set off, and kept a moment.
   */
  public wayOn(fromX: number, fromZ: number, toX: number, toZ: number): Way | null {
    const near = (x: number, z: number) => Math.max(Math.abs(x), Math.abs(z)) < 158;
    if (this.world.cityManager.currentCityId !== 'lagos' || (near(fromX, fromZ) && near(toX, toZ))) return this.waysHere()?.route(fromX, fromZ, toX, toZ) ?? null;
    const solids = this.solidsHere();
    const REACH = 110;
    if (!solids || Math.max(Math.abs(toX - fromX), Math.abs(toZ - fromZ)) > REACH - 6) return null;
    let about = this.waysAbout;
    const inIt = (x: number, z: number, edge: number) => about && Math.abs(x - about.x) < REACH - edge && Math.abs(z - about.z) < REACH - edge;
    if (!about || !inIt(fromX, fromZ, 25) || !inIt(toX, toZ, 6) || solids.count !== about.solids || performance.now() - about.at > 8000) {
      const ground = { minX: fromX - REACH, maxX: fromX + REACH, minZ: fromZ - REACH, maxZ: fromZ + REACH, cell: 0.5 };
      const here = (r: { minX: number; maxX: number; minZ: number; maxZ: number }) => r.maxX > ground.minX && r.minX < ground.maxX && r.maxZ > ground.minZ && r.minZ < ground.maxZ;
      const cars: CarBody[] = [];
      this.world.trafficSpawner.cars(fromX, fromZ, REACH, cars);
      const standing = [...cars.filter((car) => car.parked), ...this.standingCars()].map((car) => this.groundOfCar(car));
      about = this.waysAbout = { ways: new Wayfinder(new Solids([...solids.all.filter(here).map((r) => ({ ...r, owner: '', structure: !!r.wall, height: r.wall ? 4 : 1.5 })), ...standing.filter(here)]), zonesFor('lagos').filter(here), NO_CROSSING, ground), x: fromX, z: fromZ, at: performance.now(), solids: solids.count };
    }
    return about.ways.route(fromX, fromZ, toX, toZ);
  }

  /**
   * What cannot be walked or driven through where the player is: the buildings, walls and
   * fences of the city they are in, from the same list the city plan is checked against.
   * Nothing while they are indoors, where rooms have floor maps of their own.
   */
  /**
   * A clear spot at the kerb of the road nearest (x, z), on that side of it, facing the way
   * traffic drives there (Nigeria drives on the right). Null if no road is within 40 m.
   */
  public kerbNear(x: number, z: number): { x: number; z: number; yaw: number } | null {
    // If the player is in or near their compound, deliver directly into their private compound parking bay
    const plotId = this.currentHome();
    if (plotId && this.isPlotHome(plotId)) {
      const comp = this.plotWorld.compounds.get(plotId);
      if (comp && comp.drawing.parkingBays?.length) {
        const dist = Math.hypot(x - comp.drawing.centre.x, z - comp.drawing.centre.z);
        if (dist <= 40) {
          const freeBay = comp.drawing.parkingBays.find((bay) => !this.world.vehicles.drivableVehicles.some((v) => Math.hypot(v.mesh.position.x - bay.x, v.mesh.position.z - bay.z) < 2.0)) ?? comp.drawing.parkingBays[0];
          return { x: freeBay.x, z: freeBay.z, yaw: freeBay.yaw };
        }
      }
    }
    return this.roadKerbNear(x, z);
  }

  /** How many metres of this road run back from a kerb spot, the way traffic comes to it */
  private roadBehind(kerb: { x: number; z: number; yaw: number }): number {
    let most = 0;
    for (const road of DrivableVehicle.roads?.() ?? []) {
      if (road.kind !== 'carriageway' || kerb.x < road.minX || kerb.x > road.maxX || kerb.z < road.minZ || kerb.z > road.maxZ) continue;
      const room = road.axis === 'z'
        ? (Math.cos(kerb.yaw) > 0 ? kerb.z - road.minZ : road.maxZ - kerb.z)
        : (Math.sin(kerb.yaw) > 0 ? kerb.x - road.minX : road.maxX - kerb.x);
      most = Math.max(most, room - 3);
    }
    return most;
  }

  /** The kerb of the road nearest a point, with room to pull up, facing the way the traffic goes there */
  private roadKerbNear(x: number, z: number, reach = 40, roomBehind = 0): { x: number; z: number; yaw: number } | null {
    const roads = DrivableVehicle.roads?.() ?? [];
    const solids = this.solidsHere();
    const inset = 1.6;
    let best: { x: number; z: number; yaw: number; d: number } | null = null;
    for (const road of roads) {
      if (road.kind !== 'carriageway') continue;
      const clampTo = (v: number, lo: number, hi: number) => Math.min(hi - 3, Math.max(lo + 3, v));
      // Along the road as near the player as it goes, then try a few steps either way for a clear spot
      for (const shift of [0, 5, -5, 10, -10, 15, -15, 20, -20]) {
        let spot: { x: number; z: number; yaw: number };
        if (road.axis === 'z') {
          const east = x >= (road.minX + road.maxX) / 2;
          spot = { x: east ? road.maxX - inset : road.minX + inset, z: clampTo(z + shift, road.minZ, road.maxZ), yaw: east ? Math.PI : 0 };
        } else {
          const south = z >= (road.minZ + road.maxZ) / 2;
          spot = { x: clampTo(x + shift, road.minX, road.maxX), z: south ? road.maxZ - inset : road.minZ + inset, yaw: south ? Math.PI / 2 : -Math.PI / 2 };
        }
        if (solids?.at(spot.x, spot.z, 1.2)) continue;
        const carAtSpot = this.world.vehicles.drivableVehicles.some((v) => Math.hypot(v.mesh.position.x - spot.x, v.mesh.position.z - spot.z) < 4.2);
        if (carAtSpot) continue;
        // A vehicle coming to it needs that much road to come along
        if (roomBehind > 0 && this.roadBehind(spot) < roomBehind) continue;
        const d = Math.hypot(spot.x - x, spot.z - z);
        if (d <= reach && (!best || d < best.d)) best = { ...spot, d };
        break;
      }
    }
    return best ? { x: best.x, z: best.z, yaw: best.yaw } : null;
  }

  public solidsHere(): Solids | null {
    if (this.world.interiorManager.isPlayerInside() || this.world.interiorManager.busy) return null;
    return this.solidsIn(this.world.cityManager.currentCityId);
  }

  /** What is solid in a city's streets, whether or not the player is out in them */
  private solidsIn(city: string): Solids | null {
    let solids = this.solidsByCity.get(city);
    const expressway = this.world.expressway.obstructions;
    if (!solids) {
      solids = new Solids(city === 'lagos' ? [...this.standingIn(city), ...this.world.streetLamps()] : this.standingIn(city));
      this.solidsByCity.set(city, solids);
      if (city === 'lagos') this.expresswaySolids = expressway.length;
    } else if (city === 'lagos' && expressway.length > this.expresswaySolids) {
      // Stretches of the expressway built since (the bridge over the lagoon among them): their parapets,
      // barrier, buildings and booths stop a car too. Gathered once at the start, they were driven through.
      solids.add(expressway.slice(this.expresswaySolids));
      this.expresswaySolids = expressway.length;
    }
    // The road to Epe comes and goes with the player
    if (city === 'lagos') {
      this.world.lekki.keep(solids);
      this.world.west.keep(solids);
    }
    return solids;
  }

  /** How many of the expressway's solids the Lagos solids hold */
  private expresswaySolids = 0;
  /** How many of the expressway's pavements the Lagos kerbs were made with */
  private expresswayPavements = 0;

  private kerbsByCity = new Map<string, KerbSet>();
  private lekkiKerbs = 0;

  /** The pavements a driven car may not go onto, where the player is (none indoors) */
  public kerbsHere(): KerbSet | null {
    if (this.world.interiorManager.isPlayerInside() || this.world.interiorManager.busy) return null;
    const city = this.world.cityManager.currentCityId;
    let kerbs = this.kerbsByCity.get(city);
    // The expressway's pavements are laid as each stretch is built: made again when more have been
    if (kerbs && city === 'lagos' && this.world.expressway.pavements.length !== this.expresswayPavements) kerbs = undefined;
    // The forecourts along the road to Epe come with its lengths: their ways in are opened as they do
    if (kerbs && city === 'lagos' && this.world.lekki.version + this.world.west.version !== this.lekkiKerbs) {
      this.lekkiKerbs = this.world.lekki.version + this.world.west.version;
      kerbs.open([...this.world.lekki.mouths(), ...this.world.west.mouths()]);
    }
    if (!kerbs) {
      if (city === 'lagos') this.lekkiKerbs = this.world.lekki.version + this.world.west.version;
      if (city === 'lagos') this.expresswayPavements = this.world.expressway.pavements.length;
      this.kerbsByCity.set(city, (kerbs = this.kerbsIn(city)));
    }
    return kerbs;
  }

  /**
   * Every pavement of a city's streets (and in Lagos the expressway's), and the ways across them
   * made for vehicles: the gate of each plot and compound, the motor park's gate, and in Lagos the
   * filling station and the mechanic on Broad Street, the side roads off the expressway, and the
   * fronts of its places that take cars (filling stations, the motor dealers, the airfield, the
   * marina, the airport, the interchange). Lay-bys are already cut out of the expressway's pavements.
   */
  private kerbsIn(city: string): KerbSet {
    const extra: Rect[] = [];
    const ways: Rect[] = [];
    if (city === 'lagos') {
      extra.push(...this.world.expressway.pavements);
      const H = EXPRESS.half;
      const W = EXPRESS.walk;
      const across = (side: number, z0: number, z1: number): Rect => (side < 0 ? { minX: -(H + W + 4), maxX: -H + 0.5, minZ: z0, maxZ: z1 } : { minX: H - 0.5, maxX: H + W + 4, minZ: z0, maxZ: z1 });
      const takesCars = /^station-|motors|auto|airfield|marina|terminal|interchange|mall|hotel|village|police|lasuth|chop-express|chevron|estate-1004|bonny-camp|lekki-phase-1|chrisland-school|greensprings-school/;
      // (from its own street's kerb where it stands elsewhere, to 4 m in)
      for (const place of ROADSIDE) if (takesCars.test(place.id)) ways.push(place.at ? placeMouth(place) : across(place.side, place.z - place.length / 2, place.z + place.length / 2));
      for (const road of SIDE_ROADS) ways.push(across(road.side, road.z - road.half - 2, road.z + road.half + 2));
      // The forecourts of the offices in Victoria Island and Ikoyi, and Quilox's car park
      ways.push(...this.world.south.mouths(), ...this.world.ikoyi.mouths(), ...this.world.lekki.mouths(), ...this.world.west.mouths());
      // Broad Street: the NaijaPetro forecourt (its pad 18 m along the road) and God's Grace Auto Works
      ways.push(wayIn(-13.5, 78.2, 1, 0, 17), wayIn(-13.5, 109, 1, 0, 10));
    }
    const park = this.world.motorParkOf(city);
    if (park) ways.push(wayIn(park.gate.x, park.gate.z, park.leaves.x, park.leaves.z, park.gate.half * 2));
    // Every plot: through its gate where a compound stands, else across the middle of its front
    for (const plot of this.land.plots(city)) {
      const { dx, dz } = towardStreet(plot);
      const gate = this.plotWorld.compounds.get(plot.id)?.drawing.centre ?? frontOf(plot);
      ways.push(wayIn(gate.x, gate.z, dx, dz, 5.5, 14, 3));
    }
    return kerbsFrom(zonesFor(city), extra, ways, city === 'lagos' ? estateRoads() : []);
  }

  /** The hall inside is one room: it carries the name of the airport of the city it is entered from. */
  private nameAirportHall(city: string): void {
    const airport = AIRPORTS[city as FlightCity];
    if (!airport) return;
    const hall = this.world.interiorManager.airport.def;
    hall.name = `${airport.name} (${airport.code})`;
    // It is in the city it is entered from, not always in Ikeja
    hall.districtName = city === 'lagos' ? 'Ikeja Aviation Corridor' : `${airport.city} airport`;
  }

  /** The passenger is through the aircraft door: doors close and the flight goes. */
  private depart(booking: Booking): void {
    const route = booking.route;
    const from = AIRPORTS[route.from];
    const to = AIRPORTS[route.to];
    const details: FlightDetails = {
      flightCode: route.flight,
      airlineName: AIRLINE,
      travelClass: `Economy · seat ${booking.seat}`,
      tailNumber: '5N-NLA',
      originId: route.from,
      destinationId: route.to,
      originCode: from.code,
      destinationCode: to.code,
      originName: from.name,
      destinationName: to.name,
      durationSeconds: 120,
    };
    // The fare is paid and the passenger is aboard: if the game closes now, they still arrive
    this.saveArrivalInTransit(route.to);
    InteractionDirector.get().forceFree(this.player.actor);
    this.player.stopMoving();
    this.player.mesh.position.y = 0;
    this.hud.hideInteractionCard();
    this.world.setStreetModeVisibility(false);
    this.player.mesh.visible = false;
    this.flightExperience.startFlight(details);
    this.transitHUD.showFlightHUD(details);
  }

  /** The passenger is up the steps of the coach: it pulls out of the park with them on it, and takes the road. */
  private departByCoach(ticket: CoachTicket): void {
    const route = ticket.route;
    // The fare is paid and the passenger is aboard: if the game closes now, they still arrive
    this.saveArrivalInTransit(route.to);
    InteractionDirector.get().forceFree(this.player.actor);
    this.player.stopMoving();
    this.hud.hideInteractionCard();
    this.player.mesh.visible = false;
    const takeTheRoad = () => {
      this.coachPullingOut = null;
      this.world.setStreetModeVisibility(false);
      const ride: RideDetails = {
        vehicleName: `${OPERATOR} coach ${route.coach}`,
        vehicleType: 'coach',
        originName: MOTOR_PARKS[route.from].name,
        destinationName: MOTOR_PARKS[route.to].name,
        durationSeconds: 20,
        trafficCondition: 'Clear',
        weatherCondition: 'Sunny',
        destinationCityId: route.to,
      };
      this.roadRideExperience.startRide(ride);
      this.transitHUD.showRideHUD(ride);
    };
    const park = this.world.motorParkOf(route.from);
    if (!park) {
      takeTheRoad();
      return;
    }
    this.coachPullingOut = park.coach;
    // Seen from the back of the yard, over the coach, as it goes out through the gate
    this.viewBeforeCoach = { pitch: this.cameraManager.pitch, distance: this.cameraManager.distance };
    this.cameraManager.yaw = Math.atan2(-park.leaves.x, -park.leaves.z);
    this.cameraManager.pitch = 0.5;
    this.cameraManager.distance = 24;
    park.sendOff(takeTheRoad);
  }

  /** While the coach pulls out, its passenger is where it is, so the view goes out through the gate with it. */
  private rideOutOfThePark(): void {
    if (!this.coachPullingOut) return;
    const at = this.coachPullingOut.getWorldPosition(new THREE.Vector3());
    this.player.mesh.position.set(at.x, 0, at.z);
    this.player.position.copy(this.player.mesh.position);
  }

  /** Pulled in: the player gets down beside the coach in the motor park of the city they have come to. */
  private stepDownAtPark(cityId: string): void {
    const park = this.world.motorParkOf(cityId);
    const ridden = this.coaches.arrive();
    if (park) {
      park.receive();
      this.player.stopMoving();
      this.player.mesh.position.set(park.setDown.x, 0, park.setDown.z);
      this.player.position.copy(this.player.mesh.position);
      this.player.mesh.rotation.y = park.setDownFacing;
      // From behind them, looking at the gate, as near as they had the view before they set off
      this.cameraManager.yaw = Math.atan2(-park.leaves.x, -park.leaves.z);
      if (this.viewBeforeCoach) {
        this.cameraManager.pitch = this.viewBeforeCoach.pitch;
        this.cameraManager.distance = this.viewBeforeCoach.distance;
        this.viewBeforeCoach = null;
      }
      this.cameraManager.snapToPlayer(this.player, 'street');
    }
    this.saveWorldState();
    CloudSyncService.getInstance().saveNow();
    const there = MOTOR_PARKS[cityId as CoachCity];
    if (ridden && there) {
      showWelcomeBanner(cityId, `${ridden.route.coach} has pulled in at ${there.name}. The gate to the street is ahead.`);
    }
  }

  /** The daily hustle, the ladder and the album: what they pay, and how they tell the player */
  private setUpLife(): void {
    const be = BackendService.getInstance();
    const pay = (amount: number, why: string) => {
      if (amount <= 0) return;
      be.processTransaction({ type: 'QUEST_REWARD', amount, description: why });
      SoundEngine.getInstance().playTransactionSuccess();
    };
    const tell = (text: string, big?: { title: string; sub: string }) => {
      showGameToast(text, 'success', 4200);
      if (big) celebrate(big.title, big.sub);
    };
    // Under the browser tests these pay nothing, so suites that count money exactly stay exact;
    // a suite that tests them turns them on (tests/e2e/lib.mjs `life: true`)
    const quiet = navigator.webdriver && !(window as unknown as { __lifeOn?: boolean }).__lifeOn;
    // The Rich List counts everything the player owns, at what it cost
    RichList.worth = () => {
      const data = be.getData();
      return {
        money: data.walletCash + data.bank.balance,
        businesses: data.businesses.filter((b) => b.owned).reduce((sum, b) => sum + (b.purchasePrice ?? 0), 0),
        land: this.land.myPlots().reduce((sum, p) => sum + (p.statePrice ?? 0), 0),
        vehicles: this.garage.mine().reduce((sum, v) => sum + (vehicleModel(v.modelId)?.price ?? 0), 0),
        homes: data.properties.filter((p) => p.status === 'owned' || p.status === 'purchased').reduce((sum, p) => sum + (p.purchasePrice ?? 0), 0),
        investments: Object.values(data.investments ?? {}).reduce((sum, i) => sum + (i.spent ?? 0), 0),
      };
    };
    if (!quiet) Hustles.get().hooks = { pay, tell, rung: () => Ladder.get().rung, pack: (n, why) => Album.get().addPacks(n, why) };
    if (!quiet) Album.get().hooks = { pay, tell };
    // Online a rung's reward is the server's: paid once, in order, to someone it has seen earn
    const ladderPay = (amount: number, why: string) => {
      const online = OnlineAccount.get();
      const rung = RUNGS.find((r) => why.endsWith(r.area));
      if (!online || !rung) return pay(amount, why);
      void online.request('/money/ladder', { rung: rung.n }).then((paid) => {
        if (paid?.wallet) be.applyServerWallet(paid.wallet);
        if (!paid?.ok) return showGameToast(paid?.reason ?? 'The ladder reward did not go through.', 'info', 6000);
        if (paid.replay) return;
        be.settledByServer(() => be.processTransaction({ type: 'QUEST_REWARD', amount: paid.pay, description: why }));
        if (paid.wallet) be.applyServerWallet(paid.wallet);
        SoundEngine.getInstance().playTransactionSuccess();
      });
    };
    if (!quiet) Ladder.get().hooks = {
      pay: ladderPay,
      tell,
      facts: () => {
        const data = be.getData();
        const owned = data.businesses.filter((b) => b.owned);
        const plots = this.land.myPlots();
        return {
          worth: data.walletCash + data.bank.balance + owned.reduce((sum, b) => sum + (b.purchasePrice ?? 0), 0),
          vehicles: this.garage.mine().length,
          businesses: owned.length,
          renting: data.properties.some((p) => p.status === 'rented' && p.ownerId === data.id) || this.land.homes().length > 0,
          builtHomes: plots.filter((p) => !!this.land.building(p.id)).length,
          plots: plots.length,
          craft: Fleet.get().mine('jet').length + Fleet.get().mine('yacht').length,
        };
      },
    };
    onGameEvent((type, data) => {
      if (type === 'arrive_city' && data?.city) Activity.emit({ kind: 'city', city: data.city });
    });
    // The paper: its riddle pays, its gossip names the player
    if (!quiet) GistTimes.get().hooks = { pay, tell: (text) => tell(text), name: () => be.getData().username || 'you' };
    else GistTimes.get();
    GistWorld.governor = () => this.politics.holder('governor')?.name ?? null;
    // Naija Detective: cases solved round the city
    if (!quiet) Cases.get().hooks = { pay, tell, today: () => Hustles.today() };
    else Cases.get().hooks = { pay: () => undefined, tell: () => undefined, today: () => Hustles.today() };
    this.connectStories(quiet ? () => undefined : pay, quiet);
    this.connectTrail(quiet ? () => undefined : pay);
    this.connectSickness(quiet);
    this.today = new TodayPanel();
    // A planter or a pet home sold: what grew there, or lived there, goes with it
    HouseDecorationSystem.onSold = (uid) => { Garden.get().forget(uid); Pets.get().forget(uid); };
    this.hud.onOpenToday = () => this.today.open('today');
    const badge = () => {
      const h = Hustles.get();
      const sub = document.getElementById('badge-today-sub');
      if (sub) sub.textContent = `🔥 ${h.streak} · ${h.doneToday}/3 done${Album.get().packs ? ` · 🃏 ${Album.get().packs}` : ''}`;
    };
    Hustles.get().subscribe(badge);
    Album.get().subscribe(badge);
    badge();
  }

  /** Where the flight has got to, as its passenger's ticket records it. */
  private trackFlight(): void {
    if (!this.flightExperience.isActive || this.flights.status().state !== 'boarded') return;
    const { stage } = this.flightExperience.progress();
    const status: FlightStatus = stage === 'gate' ? 'Boarding closed'
      : stage === 'pushback' || stage === 'taxi' ? 'Taxiing'
      : stage === 'takeoff' || stage === 'climb' ? 'Taking off'
      : stage === 'cruise' ? 'In flight'
      : stage === 'descent' ? 'Approaching'
      : 'Landing';
    this.flights.setStatus(status);
  }

  /** Landed: the player gets off at the foot of the steps on the destination's apron. */
  private disembark(cityId: CityId): void {
    this.world.setStreetModeVisibility(true);
    this.player.mesh.visible = true;
    // Ibadan is a day-trip hop until that city is playable: land back at Murtala Muhammed.
    const apron = landingCity(cityId as FlightCity);
    this.arriveInCity(apron);
    this.standOnApron(apron);
    const flown = this.flights.arrive();
    this.saveWorldState();
    CloudSyncService.getInstance().saveNow();
    if (flown && cityId === 'ibadan') {
      showGameToast(`${flown.route.flight} day trip to Ibadan is done. Back at Murtala Muhammed — the terminal is ahead.`, 'success', 6200);
    } else {
      const airport = AIRPORTS[apron];
      if (flown && airport) {
        showWelcomeBanner(apron, `${flown.route.flight} has landed at ${airport.name}. The terminal is ahead: go through it for the street.`);
      }
    }
    const journeyCompleted = this.onJourneyCompleted;
    this.onJourneyCompleted = null;
    journeyCompleted?.();
  }

  /** Puts the player at the foot of the aircraft steps, with the aircraft that brought them on the stand. */
  private standOnApron(cityId: string): void {
    const airport = this.world.airportOf(cityId);
    if (!airport) return;
    airport.receive();
    this.player.stopMoving();
    this.player.mesh.position.set(airport.apron.steps.x, 0, airport.apron.steps.z);
    this.player.position.copy(this.player.mesh.position);
    // Facing the terminal
    this.player.mesh.rotation.y = 0;
    // Seen from the open apron, with the aircraft behind them
    this.cameraManager.yaw = -Math.PI / 2;
    this.cameraManager.snapToPlayer(this.player, 'street');
  }

  private isSavedCity(cityId: string): cityId is SavedCityId {
    return cityId === 'lagos' || cityId === 'abuja' || cityId === 'port_harcourt';
  }

  /** Keep the camera's building & vehicle wall-check groups aligned with the active city. */
  private updateCameraColliders(cityId: CityId): void {
    this.cameraManager.collisionObjects = cityId === 'lagos'
      ? [
          this.world.buildings.group,
          this.world.districts.group,
          this.world.landmarks.group,
          this.world.vehicles.group,
          this.world.trafficSpawner.group,
        ]
      : this.world.cityManager.getCameraColliders(cityId);
  }

  /** Switches the world to a city the player has just travelled to, and reports the arrival. */
  private arriveInCity(cityId: CityId): void {
    this.hud.interstateModal.currentOriginCityId = cityId;
    this.nameAirportHall(cityId);
    if (this.world.cityManager.currentCityId === cityId) return;
    // A vehicle stays in the city it was left in: nobody arrives by air or coach still at its wheel
    if (this.player.isDriving) this.exitVehicle();
    // The way to a place in the city left behind is no use in this one
    this.routeGuide.stop();

    this.world.cityManager.switchCity(cityId, this.player, (newObjs) => {
      this.world.interactiveObjects = newObjs;
    });
    this.updateCameraColliders(cityId);
    if (!this.buildTripsOnDemand) this.enqueueCityRideWarm(cityId);
    this.scheduleNextIdleShaderStep();
    emitGameEvent('arrive_city', { city: cityId });
    this.saveWorldState();
  }

  /**
   * Where a ride to this place sets the player down: the place you booked on the map.
   * Prefer map only when the entrance also sits by the pin (Abuja avenue drift). Lagos
   * roadside remaps keep street+entrance together on the expressway while an old city-map
   * pin may still linger — never prefer that stale pin over the remapped door.
   */
  private setDownSpot(destination: DestinationDefinition): { x: number; z: number } {
    const street = destination.streetPosition;
    const map = destination.mapPosition;
    const entrance = destination.entrance?.position;
    const mapDrift = map ? Math.hypot(map.x - street.x, map.z - street.z) : 0;
    const entranceNearMap = !!(map && entrance && Math.hypot(entrance.x - map.x, entrance.z - map.z) <= 40);
    const base = mapDrift > 40 && entranceNearMap && map ? map : street;
    const near = entrance && Math.hypot(entrance.x - base.x, entrance.z - base.z) <= 40 ? entrance : base;
    const door = this.doorOf(destination.name, near, 28);
    return { x: door?.x ?? near.x, z: door?.z ?? near.z };
  }

  /**
   * Plays a paid ride within this city. Before it starts, the save already holds where it sets down,
   * so a reload on the way (Chrome closing the tab on a phone short of memory) opens the game there:
   * the ride is not lost and nothing is paid twice. Saves are held while it plays; `arrived` puts the
   * player down and the arrival is saved again at once.
   */
  private startRoadRide(ride: RideDetails, spot: { x: number; z: number }, name: string, arrived: () => void): void {
    // Seen from the street, not behind an open map
    if (this.world.worldMap.isActive || this.hud.currentNavMode === 'map') this.hud.leaveMap();
    this.hud.phoneModal.close();
    // Where it was booked, for "Turn back"
    const here = this.player.position;
    const from = this.world.getDistrictAtPosition(here).name;
    this.ridePickup = { x: here.x, z: here.z, rotationY: this.player.mesh.rotation.y, name: from };
    this.saveRideInTransit(spot, name);
    CloudSyncService.getInstance().saveNow();
    this.onJourneyCompleted = arrived;
    // Along the city's own streets where it has them laid out with their traffic; elsewhere down a road of its own
    const along = this.world.cityManager.currentCityId === 'lagos' && ride.destinationCityId === 'lagos' ? this.alongTheStreets(ride, spot) : null;
    if (!along) this.world.setStreetModeVisibility(false);
    // The street's traffic and people are drawn for whoever looks: from the vehicle, for as long as the ride lasts
    if (along) this.world.viewCamera = this.roadRideExperience.rideCamera;
    this.player.mesh.visible = false;
    this.roadRideExperience.startRide(ride, along);
    this.transitHUD.showRideHUD(ride, { turnBackTo: from });
  }

  /** The ride through the real streets, the one riding carried along where the vehicle is; null where no road joins the two places */
  private alongTheStreets(ride: RideDetails, spot: { x: number; z: number }): CityRide | null {
    const [kind, size] = ride.vehicleType === 'keke' ? ['keke', { w: 1.3, l: 2.7 }] as const
      : ride.vehicleType === 'bike' || ride.vehicleType === 'okada' ? ['okada', { w: 0.8, l: 2.1 }] as const
      : ['sedan', { w: 1.8, l: 4.5 }] as const;
    return CityRide.plan({
      ...this.autoHooks(),
      ground: (x, z, y) => DrivableVehicle.ground?.(x, z, y) ?? 0,
      makeRoom: (x, z, yaw, half) => this.world.trafficSpawner.makeRoom(x, z, yaw, half),
      carry: (at, yaw, body) => {
        this.world.carried = body;
        this.player.mesh.position.copy(at);
        this.player.mesh.rotation.y = yaw;
        this.player.position.copy(at);
      },
    }, this.player.position, spot, kind, size);
  }

  /** Turned back: set down where the ride was booked. The fare stays paid, as the button said. */
  private setDownAtPickup(pickup: { x: number; z: number; rotationY: number; name: string }): void {
    this.player.stopMoving();
    this.player.mesh.position.set(pickup.x, 0, pickup.z);
    this.player.position.copy(this.player.mesh.position);
    this.player.mesh.rotation.y = pickup.rotationY;
    this.cameraManager.snapToPlayer(this.player, 'street');
    this.rides.endTrip();
    showGameToast(`You turned back to ${pickup.name}. The fare is not refunded.`, 'info', 4200);
  }

  private saveRideInTransit(spot: { x: number; z: number }, name: string): void {
    if (!this.placeRestored) return;
    const cityId = this.world.cityManager.currentCityId;
    if (!this.isSavedCity(cityId)) return;
    BackendService.getInstance().saveWorldState({
      cityId,
      x: Number(spot.x.toFixed(2)),
      z: Number(spot.z.toFixed(2)),
      rotationY: Number(this.player.mesh.rotation.y.toFixed(2)),
      hour: Number(this.world.skyEnvironment.currentHour.toFixed(3)),
      day: this.world.skyEnvironment.day,
      weather: this.world.weather.currentWeather,
      clockMode: this.world.skyEnvironment.clockMode,
      rideTo: name,
    });
  }

  private saveArrivalInTransit(cityId: CityId): void {
    // Day-trip hops (Ibadan) resume on the Lagos apron.
    const landIn = landingCity(cityId as FlightCity);
    if (!this.isSavedCity(landIn)) return;
    // Sent to the account at once (below), as well as kept on this device
    queueMicrotask(() => CloudSyncService.getInstance().saveNow());
    BackendService.getInstance().saveWorldState({
      cityId: landIn,
      x: 0,
      z: 10,
      rotationY: 0,
      hour: this.world.skyEnvironment.currentHour,
      day: this.world.skyEnvironment.day,
      inTransit: true,
    });
  }

  /**
   * A first visit. Stand on the west pavement, a few steps north of the compound gate,
   * looking south toward the street. The quest card, nearby places, moves and chat stay
   * hidden until the player walks out. One prompt still appears when they reach the gate.
   */
  private arriveAtTheGate(): void {
    const door = this.world.buildings.placeDoors.find((d) => d.buildingId === 'villa-compound');
    if (!door) return;
    const x = door.outside.x;
    // North of the gate, on the same pavement, past the barbershop door so nothing is already in reach
    let z = door.outside.z + 4;
    const spots = this.world.interactiveObjects;
    for (let step = 4; step <= 28; step += 1) {
      const tryZ = door.outside.z + step;
      const clear = spots.every((o) => Math.hypot(o.interactionPoint.x - x, o.interactionPoint.z - tryZ) > 7.5);
      if (clear) {
        z = tryZ;
        break;
      }
    }
    this.player.stopMoving();
    this.player.mesh.position.set(x, 0, z);
    this.player.mesh.rotation.y = Math.PI;
    this.cameraManager.snapToPlayer(this.player, 'street');
    this.gateStart = { x, z };
    document.body.classList.add('lx-arrive');
    showGameToast('Broad Street, Lagos Island. You have just arrived in Lagos.', 'info', 4200);
  }

  /** The quiet arrival is over once they have walked out, or gone inside. */
  private settleArrival(): void {
    if (!this.gateStart) return;
    const walked = Math.hypot(this.player.position.x - this.gateStart.x, this.player.position.z - this.gateStart.z);
    if (walked > 8 || this.world.interiorManager.isPlayerInside()) {
      document.body.classList.remove('lx-arrive');
      this.gateStart = null;
    }
  }

  /** Records the player's city, street position and the time of day in the saved game. */
  public saveWorldState(): void {
    // The story's bridge is not where they live: they are put back where they were when it ends
    if (this.story?.playing) return;
    // Not until the saved city has been stepped back into. The boot spawn would otherwise overwrite it.
    if (!this.placeRestored) return;
    // Mid-journey or while boarding/pulling out, the destination was already saved when the ticket was bought
    if (
      this.flightExperience.isActive ||
      this.roadRideExperience.isActive ||
      this.coachPullingOut !== null ||
      this.boarding !== null ||
      this.coaches.status().state === 'boarded' ||
      this.flights.status().state === 'boarded'
    ) return;

    const cityId = this.world.cityManager.currentCityId;
    if (!this.isSavedCity(cityId)) return;

    // Indoors or at the wheel, the place to come back to is the street door or the vehicle
    const interiors = this.world.interiorManager;
    const spot = interiors.isPlayerInside()
      ? interiors.getStreetReturnPosition()
      : this.player.isDriving && this.player.currentVehicle
      ? this.player.currentVehicle.mesh.position
      : this.player.position;

    BackendService.getInstance().saveWorldState({
      cityId,
      x: Number(spot.x.toFixed(2)),
      z: Number(spot.z.toFixed(2)),
      rotationY: Number(this.player.mesh.rotation.y.toFixed(2)),
      hour: Number(this.world.skyEnvironment.currentHour.toFixed(3)),
      day: this.world.skyEnvironment.day,
      weather: this.world.weather.currentWeather,
      clockMode: this.world.skyEnvironment.clockMode,
    });
  }

  private restoreWorldState(): void {
    this.placeRestored = true;
    const saved = BackendService.getInstance().getData().worldState;
    if (!saved) return;

    if (saved.clockMode === 'SIMULATED_TIME') {
      this.world.skyEnvironment.setDay(saved.day);
      this.world.skyEnvironment.setHour(saved.hour);
      this.world.skyEnvironment.clockMode = 'SIMULATED_TIME';
    } else {
      // Default to REAL_TIME (Africa/Lagos UTC+1 WAT)
      this.world.skyEnvironment.setClockMode('REAL_TIME');
    }
    if (saved.weather) {
      this.world.weather.setWeather(saved.weather as any);
      this.hud.updateWeatherButton(saved.weather);
    }

    const coachState = this.coaches.status();
    const flightState = this.flights.status();
    if (saved.inTransit || coachState.state === 'boarded' || flightState.state === 'boarded') {
      const rawDest = (saved.inTransit ? saved.cityId : (coachState.to ?? flightState.to)) as CityId;
      const destCity = rawDest ? landingCity(rawDest as FlightCity) : null;
      if (destCity) {
        // The game closed during a paid journey: finish it
        this.arriveInCity(destCity);
        // A flight that was in the air has landed: its passenger is on the apron, ticket used
        if (flightState.state === 'boarded') {
          this.standOnApron(destCity);
          this.flights.arrive();
          this.saveWorldState();
        } else if (coachState.state === 'boarded') {
          // A coach that was on the road has pulled in: its passenger is in the motor park, ticket used
          this.stepDownAtPark(destCity);
        }
        return;
      }
    }

    if (saved.cityId !== this.world.cityManager.currentCityId) {
      this.world.cityManager.switchCity(saved.cityId, this.player, (newObjs) => {
        this.world.interactiveObjects = newObjs;
      });
      this.updateCameraColliders(saved.cityId);
      this.hud.interstateModal.currentOriginCityId = saved.cityId;
    }
    this.player.mesh.position.set(saved.x, 0, saved.z);
    this.player.mesh.rotation.y = saved.rotationY;
    this.cameraManager.snapToPlayer(this.player, 'street');
    if (saved.rideTo) {
      // The game closed during a paid ride in this city: it finished, and the player is there
      showGameToast(`You have arrived at ${saved.rideTo}.`, 'success', 4200);
      this.saveWorldState();
      CloudSyncService.getInstance().saveNow();
    }
  }

  /** Deep-link weather / hour for Vercel previews and share links (wins over save). */
  private applyPreviewWorldParams(): void {
    try {
      const params = new URLSearchParams(window.location.search);
      const weather = params.get('weather');
      if (weather) {
        this.world.weather.setWeather(weather as any, true);
        this.hud.updateWeatherButton(this.world.weather.currentWeather);
      }
      const hourRaw = params.get('hour');
      if (hourRaw != null && hourRaw !== '') {
        const hour = Number.parseFloat(hourRaw);
        if (Number.isFinite(hour)) {
          this.world.skyEnvironment.clockMode = 'SIMULATED_TIME';
          this.world.skyEnvironment.setHour(hour);
          this.world.roads.setLampIntensityForHour(hour);
        }
      }
    } catch {
      // Ignore bad query strings
    }
  }

  /** Getting in is seen: the player walks round to the driver's door, reaches for it, and is then at the wheel. */
  private walkToVehicleAndGetIn(vehicle: any): void {
    if (this.player.isDriving) return;
    const actor = this.player.actor;
    const director = InteractionDirector.get();
    if (director.interrupt(actor) === 'locked') return;
    this.player.stopMoving();

    const door = new THREE.Vector3(-2.2, 0, 0)
      .applyAxisAngle(new THREE.Vector3(0, 1, 0), vehicle.mesh.rotation.y)
      .add(vehicle.mesh.position)
      .setY(0);
    const started = director.perform({
      id: 'get in vehicle',
      actor,
      point: door,
      target: () => vehicle.mesh.position,
      speed: 6.5,
      ifStuck: 'snap',
      animation: { arms: 'reach' },
      seconds: 0.6,
      // At the very end, so nothing is still directing the body once it is in the seat
      effectAt: 1,
      requires: () => (vehicle.driver || this.vehicleSync?.driverOf(vehicle) ? 'Someone is already driving that.' : this.ownedVehicles?.cannotDrive(vehicle) ?? null),
      effect: () => this.enterVehicle(vehicle),
    });
    if (!started.ok && started.reason && started.reason !== 'busy') showGameToast(started.reason, 'warning');
  }

  /** What a vehicle that drives itself sees of the street */
  private autoHooks(): AutoHooks {
    return {
      roads: () => DrivableVehicle.roads?.() ?? null,
      bodies: (x, z, range, out) => {
        out.push(...Bodies.carsNear(x, z, range));
        // People on the pavement are not in its way
        for (const p of Bodies.peopleNear(x, z, range)) if (DrivableVehicle.onRoad?.(p.x, p.z) ?? true) out.push({ x: p.x, z: p.z, yaw: 0, halfWidth: p.r, halfLength: p.r });
      },
      onRoad: (x, z) => (DrivableVehicle.onRoad?.(x, z) ?? true) && ![...this.medians().near({ minX: x, maxX: x, minZ: z, maxZ: z })].some((r) => x > r.minX - 0.3 && x < r.maxX + 0.3 && z > r.minZ && z < r.maxZ),
      divided: () => this.dividedRoad(),
      limitAt: (x, z) => {
        const point = this.world.cityManager.currentCityId === 'lagos' ? this.world.interactiveObjects.find((o) => o.id === 'street-checkpoint')?.interactionPoint : null;
        return point && Math.hypot(x - point.x, z - point.z) < 45 ? 8.5 : Infinity;
      },
      // The road to Epe past the toll gate is as fast as its traffic
      cruiseAt: (x, z) => (this.world.cityManager.currentCityId === 'lagos' && x > TOLL_X + 60 && Math.abs(z - LEKKI.z) < LEKKI.half ? 22 : 13.5),
      lightAhead: (x, z, yaw) => (this.world.cityManager.currentCityId === 'lagos' ? this.world.trafficSpawner : this.world.cityManager.lifeHere()?.traffic)?.lightAhead(x, z, yaw) ?? Infinity,
    };
  }

  /** The car drives itself where the directions lead; without any, the map opens to choose a place */
  private toggleAuto(): void {
    if (!this.player.isDriving || !this.player.currentVehicle) return;
    if (DrivableVehicle.auto) {
      DrivableVehicle.auto = null;
      showGameToast('🚗 You have the wheel.', 'info', 2000);
      return;
    }
    if (!this.routeGuide.active) {
      this.autoWanted = true;
      showGameToast('🚗 Choose where the car should take you, then Drive there.', 'info', 4200);
      document.getElementById('nav-btn-map')?.click();
      return;
    }
    TrafficSpawner.playerSignal = () => (this.player.isDriving ? this.player.currentVehicle?.signalling ?? 0 : 0);
    TrafficSpawner.playerYields = () => DrivableVehicle.auto?.yielding ?? false;
    const auto = new AutoDrive(this.autoHooks());
    auto.take(this.routeGuide.way, this.player.currentVehicle?.mesh.position);
    DrivableVehicle.auto = auto;
    showGameToast(`🚗 Auto drive to ${this.routeGuide.destination}. Touch the wheel or a pedal to take over.`, 'success', 4200);
  }
  /** The long road with a barrier down its middle: where it runs and where a car may turn back */
  private dividedRoad(): Divided | null {
    return this.world.cityManager.currentCityId === 'lagos' ? { from: EXPRESS.from, to: EXPRESS.junction, half: EXPRESS.half, gaps: EXPRESS.uTurns, ring: { z: EXPRESS.ring.z, r: (EXPRESS.ring.island + EXPRESS.ring.road) / 2 } } : null;
  }

  // ------------------------------------------------------------------ Which street, and where to?
  private driveControls: DriveControls | null = null;
  /** The street the player is on, '' off the streets; looked up four times a second */
  private streetHere = '';
  private streetClock = 0;

  private tellStreet(delta: number): void {
    this.streetClock -= delta;
    if (this.streetClock > 0) return;
    this.streetClock = 0.25;
    const car = this.player.isDriving ? this.player.currentVehicle : null;
    const at = car?.mesh.position ?? this.player.position;
    const name = streetName(DrivableVehicle.roads?.() ?? [], at.x, at.z, car ? car.mesh.rotation.y : null, car ? 12 : 20, this.world.cityManager.currentCityId);
    const area = this.world.getDistrictAtPosition(at as THREE.Vector3);
    this.streetHere = name || area.sub;
    // ("Ikorodu Road, Ikeja" under "Ikorodu Road" says it twice)
    const where = area.name === this.streetHere ? area.sub : area.name.replace(`${this.streetHere}, `, '');
    // On the way somewhere, how far is left stands in place of the area
    if (car) this.driveControls?.onStreet(this.streetHere, this.routeGuide.active ? this.routeGuide.trip : where);
    else this.hud.updateLocation(this.streetHere, where);
  }

  /** "Where to?": one tap from the wheel or the menu */
  private readonly goTo = new GoToSheet({
    city: () => this.world.cityManager.currentCityId,
    at: () => this.player.currentVehicle?.mesh.position ?? this.player.position,
    home: () => {
      const front = this.world.interiorManager.homeFront?.()?.outside;
      return front ? { id: 'home', name: 'Home', icon: '🏠', x: front.x, z: front.z, where: this.homeAddress(this.currentHome()).replace(/^(.*), \D+$/, '$1') } : null;
    },
    places: () => this.placesToGo(),
    mine: () => this.addresses.mine(),
    near: () => { const p = this.standingAt(); return this.addresses.near(p.x, p.z); },
    find: (text) => this.addresses.find(text, this.standingAt()),
    street: (place) => this.addresses.whereOf(place),
    ways: (place) => this.waysTo(place),
    go: (place, way) => this.setOffFor(place, way),
    going: () => this.routeGuide.destination,
    stop: () => { this.routeGuide.stop(); this.routeGuide.onCancelled?.(); },
    openMap: () => document.getElementById('nav-btn-map')?.click(),
  });

  private standingAt(): { x: number; z: number } {
    return this.player.currentVehicle?.mesh.position ?? this.player.position;
  }

  /** Everywhere in this city by name or address, for "Where to?", the big map and the Ride app */
  public readonly addresses = new AddressBook({
    city: () => this.world.cityManager.currentCityId,
    // (Allen Avenue and Awolowo Way are built with Ikorodu Road, and are not in the plan's own list)
    roads: () => [...(DrivableVehicle.roads?.() ?? []), ...(this.world.cityManager.currentCityId === 'lagos' ? SIDE_ROADS.filter((r) => !r.goesOn).map((r): Zone => {
      const [a, b] = [r.side * EXPRESS.half, r.side * (EXPRESS.half + EXPRESS.walk + r.length)];
      return { id: `${r.id}:road`, kind: 'carriageway', street: r.name, axis: 'x', clear: 0, minX: Math.min(a, b), maxX: Math.max(a, b), minZ: r.z - r.half, maxZ: r.z + r.half };
    }) : [])],
    places: () => this.placesToGo(),
    given: () => {
      const city = this.world.cityManager.currentCityId;
      const plots = this.land.plots(city).map((p) => { const at = frontOf(p); return { name: p.name, x: at.x, z: at.z, rect: p.rect }; });
      const estate = city === 'lagos' ? this.world.interactiveObjects.filter((o) => o.interactionPoint && o.id.startsWith('estate-house-')).map((o) => ({ name: o.name, x: o.interactionPoint.x, z: o.interactionPoint.z })) : [];
      return [...plots, ...estate];
    },
    plots: () => this.land.plots(this.world.cityManager.currentCityId).map((p) => {
      const at = frontOf(p);
      return { id: p.id, name: p.name, icon: '📍', x: at.x, z: at.z, where: `${this.land.askingPrice(p.id) === null ? 'A plot' : 'Land for sale'}, ${this.areaOf(at.x, at.z)}` };
    }),
    mine: () => this.whatIsMine(),
    area: (x, z) => this.areaOf(x, z),
    buildings: (x, z, reach) => (this.solidsIn(this.world.cityManager.currentCityId)?.all ?? [])
      .filter((s) => s.wall && Math.min(s.maxX - s.minX, s.maxZ - s.minZ) > 4.5 && s.minX < x + reach && s.maxX > x - reach && s.minZ < z + reach && s.maxZ > z - reach)
      .map((s) => ({ x: (s.minX + s.maxX) / 2, z: (s.minZ + s.maxZ) / 2 })),
    version: () => `${this.registry.peek().rev}|${this.myHomes().length}|${this.world.interiorManager.isPlayerInside()}`,
  });

  private areaOf(x: number, z: number): string {
    const { name, sub } = this.world.placeNameAt(new THREE.Vector3(x, 0, z));
    return this.world.cityManager.currentCityId === 'lagos' ? name : sub.split(' · ')[0];
  }

  /** The houses, the land and the businesses that are the player's, with where each is: this city's first */
  private whatIsMine(): GoToPlace[] {
    const here = this.world.cityManager.currentCityId;
    const state = this.registry.peek();
    const out: GoToPlace[] = [];
    const put = (city: string, id: string, name: string, icon: string, what: string, x: number, z: number) => {
      const away = city === here ? undefined : city;
      out.push({ id, name, icon, x, z, away, where: `${what}, ${away ? this.cityLabel(city) : this.areaOf(x, z)}` });
    };
    for (const city of Object.keys(CITY_NAME)) for (const plot of this.land.plots(city)) {
      const lives = this.land.livesIn(plot.id);
      if (!lives && state.titles[`plot:${plot.id}`]?.ownerId !== MY_ID) continue;
      const type = state.buildings[plot.id] ? buildingType(state.buildings[plot.id].typeId) : null;
      const at = frontOf(plot);
      put(city, plot.id, plot.name, type?.icon ?? '🟩', `Your ${type ? type.name.toLowerCase() : 'land'}`, at.x, at.z);
    }
    for (const p of this.myHomes()) if (p.streetPosition) put(p.cityId || 'lagos', p.id, p.name, '🏠', p.status === 'rented' ? 'You rent it' : 'Your home', p.streetPosition.x, p.streetPosition.z);
    for (const b of BackendService.getInstance().getData().businesses) {
      // (where its kiosk is drawn: a position kept in an old save can be from before the map was laid out again)
      const at = b.owned && b.id.startsWith('reg_') ? spotFor(b.cityId || 'lagos', b.districtId ?? '') ?? b.streetPosition : undefined;
      if (at) put(b.cityId || 'lagos', b.id, b.name, '💼', 'Your business', at.x, at.z);
    }
    return out.sort((a, b) => Number(!!a.away) - Number(!!b.away));
  }

  /** On foot and a walk of some minutes off: the ways there, each with what it costs */
  private waysTo(place: GoToPlace): GoToWay[] {
    const from = this.standingAt();
    if (this.player.isDriving || this.whereabouts() !== 'street' || Math.hypot(place.x - from.x, place.z - from.z) < 250) return [];
    const to = this.addresses.destination(place);
    const fare = (n: number) => (n ? `₦${n.toLocaleString()}` : 'Free');
    const car = this.ownedVehicles.ownCar();
    return [
      { id: 'walk', icon: '🚶', name: 'Walk, follow the arrows', cost: 'Free' },
      ...(car ? [{ id: 'drive', icon: '🚗', name: `Drive your ${car.name}, follow the arrows`, cost: 'Free' }] : []),
      ...(['danfo', 'keke', 'taxi'] as const).flatMap((mode) => to.transportAvailability.filter((t) => t.mode === mode).map((t) => ({ id: mode, icon: t.icon, name: t.label, cost: fare(t.fare) }))),
    ];
  }

  private setOffFor(place: GoToPlace, way?: string): void {
    if (place.away) return this.flyInstead(place.away);
    const to = this.addresses.destination(place);
    const ride = to.transportAvailability.find((t) => t.mode === way);
    if (way === 'drive') {
      if (!this.onATrip()) this.driveTo(place.name, new THREE.Vector3(place.x, 0, place.z));
    } else if (way && way !== 'walk' && ride) this.hud.worldMapUI.onTravelWithTransport?.(to, ride, false);
    else return this.showTheWay(place);
    PlacesBeen.add(this.world.cityManager.currentCityId, place);
  }

  private placesToGo(): GoToPlace[] {
    const city = this.world.cityManager.currentCityId;
    const out: GoToPlace[] = city === 'lagos' ? [...LAGOS_AREAS, ...MORE_AREAS].map((a) => ({ ...a })) : (city === 'abuja' ? ABUJA_AREAS : PH_AREAS).map((a) => {
      // (from the middle of the district to the road nearest it)
      const road = roadAt(DrivableVehicle.roads?.() ?? [], a.x, a.z, null, 400);
      const at = road ? { x: Math.max(road.minX, Math.min(road.maxX, road.axis === 'z' ? (road.minX + road.maxX) / 2 : a.x)), z: Math.max(road.minZ, Math.min(road.maxZ, road.axis === 'x' ? (road.minZ + road.maxZ) / 2 : a.z)) } : a;
      return { id: `area-${a.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, name: a.name, icon: '🏘️', ...at };
    });
    const seen = new Set(out.map((p) => p.name));
    const add = (p: GoToPlace) => { if (!seen.has(p.name)) { seen.add(p.name); out.push(p); } };
    const things = this.world.interactiveObjects;
    for (const d of DestinationRegistry.getInstance().getAllForCity(city)) {
      // Where it really stands on the street, as the door the player would walk up to
      const door = things.find((o) => o.id === d.id)?.interactionPoint ?? d.streetPosition;
      add({ id: d.id, name: d.name, icon: d.mapIcon || '📍', x: door.x, z: door.z });
    }
    if (city === 'lagos') for (const o of things) if (o.interactionPoint && PLACE_DOORS.test(o.id)) add({ id: o.id, name: o.name, icon: '📍', x: o.interactionPoint.x, z: o.interactionPoint.z });
    return out;
  }

  /** With an Eko Rides passenger the directions are to where the passenger is going, and stay so */
  private onATrip(): boolean {
    if (!['pickup', 'boarding', 'riding'].includes(this.rideHail.where)) return false;
    showGameToast(`Finish the trip with ${this.rideHail.current?.who ?? 'your passenger'} first.`, 'info', 3200);
    return true;
  }

  /** The way to a place from where the player is: at the wheel by car, else on foot along the same streets */
  private showTheWay(place: GoToPlace): void {
    if (this.onATrip()) return;
    const at = new THREE.Vector3(place.x, 0, place.z);
    const ok = this.player.isDriving ? this.driveTo(place.name, at) : this.routeGuide.start(() => DrivableVehicle.roads?.() ?? null, this.player.position, at, place.name);
    if (!ok && !this.player.isDriving) showGameToast(`No way to ${place.name} by road from here.`, 'warning', 3200);
    if (ok && place.id !== 'home') PlacesBeen.add(this.world.cityManager.currentCityId, place);
  }

  private autoWanted = false;
  private raised: { city: string; medians: RectIndex<ReturnType<typeof mediansOf>[number]> } | null = null;
  /** The raised medians of the city's avenues: a car on auto drive keeps off them */
  private medians(): RectIndex<ReturnType<typeof mediansOf>[number]> {
    const city = this.world.cityManager.currentCityId;
    if (this.raised?.city !== city) this.raised = { city, medians: new RectIndex([city === 'lagos' ? [...IKOYI_ROADS, ...SOUTH_ROADS] : city === 'abuja' ? ABUJA_ROADS : [], ...(city === 'lagos' ? [...LEKKI_ROADS, ...WEST_ROADS] : [])].flatMap(mediansOf)) };
    return this.raised.medians;
  }

  /** The soft dark patch on the road under the car being driven (see contactShadowTexture) */
  private carContact: THREE.Mesh | null = null;
  private driftTold = false;
  /** Once, the first time they are driving at a fair speed: how to slide the car */
  private tellAboutDrifting(car: DrivableVehicle): void {
    if (this.driftTold || car.currentSpeed < 14 || /okada|keke|bicycle/.test(String(car.type))) return;
    this.driftTold = true;
    try {
      if (localStorage.getItem('nigerialife.drift_told')) return;
      localStorage.setItem('nigerialife.drift_told', '1');
    } catch {
      // A browser that keeps nothing: told once each time the game is opened
    }
    const touch = window.matchMedia?.('(pointer: coarse)').matches;
    showGameToast(touch ? '🔥 Hold DRIFT and steer into a bend to slide the car.' : '🔥 Hold Space and steer into a bend to slide the car.', 'info', 4500);
  }

  private placeCarContact(): void {
    const car = this.player.isDriving ? this.player.currentVehicle : null;
    if (!car || /bicycle/.test(String(car.type))) {
      if (this.carContact) this.carContact.visible = false;
      return;
    }
    if (!this.carContact) {
      this.carContact = new THREE.Mesh(contactShadowGeometry(), contactShadowMaterial());
      this.carContact.name = 'driven car contact shadow';
      this.carContact.renderOrder = 1;
      this.scene.add(this.carContact);
    }
    const o = outlineOf(car.mesh);
    const p = car.mesh.position;
    const yaw = car.mesh.rotation.y;
    this.carContact.visible = true;
    // Under the middle of the car's outline, on the ground it stands on (the body may dip and lean above it)
    this.carContact.position.set(p.x + o.cx * Math.cos(yaw) + o.cz * Math.sin(yaw), p.y, p.z - o.cx * Math.sin(yaw) + o.cz * Math.cos(yaw));
    this.carContact.rotation.y = yaw;
    this.carContact.scale.set(o.w * 1.15, 1, o.l * 1.06);
  }

  private enterVehicle(vehicle: any): void {
    // The door: opened, got in, shut (a bike or a keke has none)
    const doors = !/okada|keke|bicycle/.test(String(vehicle.type));
    if (doors) {
      SoundEngine.getInstance().door(true);
      window.setTimeout(() => SoundEngine.getInstance().door(false, /suv|gwagon|truck|danfo/.test(String(vehicle.type))), 450);
    }
    vehicle.enter(this.player);
    this.player.isDriving = true;
    this.player.currentVehicle = vehicle;
    this.hud.showDrivingHUD(vehicle.name);
    UIStateManager.getInstance().setMode('driving');
    ViewHint.offer(this.cameraManager.driveView);
    emitGameEvent('drive', { city: this.world.cityManager.currentCityId });
  }

  /** The car the player last got out of (the mechanic fixes it) */
  private lastDriven: DrivableVehicle | null = null;

  private exitVehicle(): void {
    if (this.player.isDriving && this.player.currentVehicle) {
      const left = this.player.currentVehicle;
      this.lastDriven = left;
      SoundEngine.getInstance().tyresOff();
      if (!/okada|keke|bicycle/.test(String(left.type))) {
        SoundEngine.getInstance().door(true);
        window.setTimeout(() => SoundEngine.getInstance().door(false, /suv|gwagon|truck|danfo/.test(String(left.type))), 500);
      }
      this.ownedVehicles?.leftVehicle(left);
      // Got out of it: its button stays the one shown while the player is beside it, even with
      // someone or something else a step nearer, so getting straight back in is one tap
      this.input.prefer(this.world.vehicles.cardBy(left) ?? this.world.interactiveObjects.find((o) => o.id === left.id) ?? null);
      DrivableVehicle.auto = null;
      this.autoWanted = false;
      const exitPos = this.player.currentVehicle.exit();
      this.player.mesh.position.copy(exitPos);
      this.player.mesh.visible = true;
      this.player.isDriving = false;
      this.player.currentVehicle = null;
      this.hud.hideDrivingHUD();
      ViewHint.done();
      // The seller at the window goes with the car
      LagosStreetLifeSystem.getInstance().updateTrafficHawker(0, 0, false);
      UIStateManager.getInstance().setMode('street');
    }
  }

  private onWindowResize(): void {
    this.cameraManager.handleResize();
    this.world.worldMap.handleResize();
    this.flightExperience.handleResize();
    this.roadRideExperience.handleResize();
    this.applyDrawingSize();
  }

  /**
   * Drawing buffer follows GraphicsQuality render scale + height cap (Low ≈ 720p).
   * CSS size stays full-window so UI layout is unchanged.
   */
  private applyDrawingSize(): void {
    const cssW = window.innerWidth;
    const cssH = window.innerHeight;
    const size = this.graphics?.drawingSize(cssW, cssH) ?? { width: cssW, height: cssH };
    this.renderer.setSize(size.width, size.height, false);
    const canvas = this.renderer.domElement;
    canvas.style.width = `${cssW}px`;
    canvas.style.height = `${cssH}px`;
  }

  private loop = (): void => {
    requestAnimationFrame(this.loop);
    if (this.contextLost) {
      // Keep the RAF alive; do not step or draw until the GPU context is back
      this.clock.getDelta();
      return;
    }
    const rawDelta = this.clock.getDelta();
    this.graphics?.watch(rawDelta);
    // Cap maximum delta to prevent excessive steps after browser tab backgrounding
    const clampedDelta = Math.min(rawDelta, 0.15);
    // One step a frame. A long frame used to run the whole step twice (half the time each) to keep
    // walking and driving smooth, but that doubled every system's work (traffic, crowd, sky, the
    // phone, the HUD) exactly on the slow phones that could least afford it, and made their frames
    // longer still. Now only the motion that needs short steps splits a long frame itself: the
    // player's body (Player.update) and the car being driven (DrivableVehicle.update).
    this.step(clampedDelta);
    // Not drawn while the shaders are compiling in the background: drawing would wait for each one
    if (!this.warming) this.render();
  };

  /** webglcontextlost / restored: pause, save, restore in place; repeat failure drops quality and reloads. */
  private bindWebGlLifecycle(): void {
    const canvas = this.renderer.domElement;
    canvas.addEventListener('webglcontextlost', (event) => {
      event.preventDefault();
      this.onWebGlContextLost();
    });
    canvas.addEventListener('webglcontextrestored', () => {
      void this.onWebGlContextRestored();
    });
  }

  private onWebGlContextLost(): void {
    this.contextLost = true;
    this.contextLossCount += 1;
    try {
      this.saveWorldState();
    } catch {
      /* best effort */
    }
    try {
      SoundEngine.getInstance().suspendAll();
    } catch {
      /* ignore */
    }
    this.showRestoringBanner();
  }

  private async onWebGlContextRestored(): Promise<void> {
    // Repeated losses: drop one quality level and reload into the same save
    if (this.contextLossCount >= 2) {
      this.dropQualityAndReload();
      return;
    }
    try {
      if (this.graphics) {
        // Re-apply the locked session level (will not flip shadowMap.enabled)
        this.graphics.apply(this.graphics.level);
        this.applyDrawingSize();
      } else {
        this.renderer.setSize(window.innerWidth, window.innerHeight, false);
      }
      this.renderer.shadowMap.needsUpdate = true;
      // Recompile a short warm pass so the first frames after restore do not stall
      await this.warmShaders(4_000);
      this.contextLost = false;
      this.hideRestoringBanner();
      this.clock.getDelta();
      try {
        SoundEngine.getInstance().resumeAll();
      } catch {
        /* ignore */
      }
    } catch (err) {
      console.warn('[webgl] context restore failed', err);
      this.dropQualityAndReload();
    }
  }

  private showRestoringBanner(): void {
    if (this.restoringBanner) return;
    const el = document.createElement('div');
    el.id = 'nl-restoring';
    el.setAttribute('role', 'status');
    el.textContent = 'Restoring…';
    el.style.cssText =
      'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:2147483000;padding:12px 18px;border-radius:12px;background:rgba(15,26,20,.92);color:#fff;font:700 14px/1.2 system-ui,sans-serif;pointer-events:none;';
    document.body.appendChild(el);
    this.restoringBanner = el;
  }

  private hideRestoringBanner(): void {
    this.restoringBanner?.remove();
    this.restoringBanner = null;
  }

  /** Persist a lower quality for the next load and reload so the same save continues. */
  private dropQualityAndReload(): void {
    const order: Array<'high' | 'balanced' | 'low' | 'veryLow'> = ['high', 'balanced', 'low', 'veryLow'];
    try {
      const key = 'nigerialife.graphics';
      let saved: { level?: string; chosen?: boolean; userScale?: number; shadows?: boolean } = {};
      try {
        saved = JSON.parse(localStorage.getItem(key) || '{}') || {};
      } catch {
        saved = {};
      }
      const current = (this.graphics?.level || saved.level || 'balanced') as 'high' | 'balanced' | 'low' | 'veryLow';
      const idx = Math.min(order.length - 1, Math.max(0, order.indexOf(current)) + 1);
      const next = order[idx];
      const shadows = next !== 'veryLow';
      localStorage.setItem(
        key,
        JSON.stringify({
          level: next,
          chosen: false,
          userScale: typeof saved.userScale === 'number' ? saved.userScale : 1,
          shadows,
        })
      );
    } catch {
      /* ignore */
    }
    try {
      this.saveWorldState();
    } catch {
      /* ignore */
    }
    this.showRestoringBanner();
    location.reload();
  }

  /**
   * Nothing is drawn while shaders are being compiled ahead (warmShaders). True from the start: the
   * first frame used to be drawn as the game was made, before the warm-up, and drawing waits for each
   * shader in turn (8 of the 30 seconds of loading, measured). The warm-up builds them side by side.
   */
  private warming = true;

  /**
   * Runs the game forward by some seconds of game time without drawing every frame.
   * For automated tests, so a scene that takes a minute to play out does not take a minute
   * to check (and still plays out on a machine too slow to render it in real time).
   */
  public async advance(seconds: number, frame: number = 1 / 30): Promise<void> {
    const frames = Math.ceil(seconds / frame);
    for (let i = 0; i < frames; i++) {
      this.step(frame);
      // Let promise continuations (a sequence finishing, a door opening) run between frames
      await Promise.resolve();
    }
    this.clock.getDelta();
  }

  /** One frame of game logic. */
  private step(delta: number): void {
    if (this.qualityShowcase && this.qualityShowcase.isActive) {
      this.qualityShowcase.update(delta, this);
      this.lastStepDelta = delta;
      return;
    }

    // Update Player Movement & Walking Cycle (frozen in Photo Mode so player can pose)
    if (this.cameraManager.mode === 'photo') {
      this.player.update(delta, {});
    } else {
      this.player.update(delta, this.input.keys);
    }

    // Scripted interactions: doors, sitting, serving, eating, waving
    InteractionDirector.get().update(delta);
    // Riding in a jet or a yacht of one's own
    this.stepRide(delta);
    this.stepBoarding(delta);

    // Drivers on the way, riders with orders, replies to messages
    this.rides.update(delta);
    this.rideAtKerb.update(delta);
    this.world.trafficSpawner.guest = this.rideAtKerb.body;
    this.rideBar?.update();

    // Building work goes on by the world's clock whoever is playing: once a second, show how far it has got,
    // pay any rent that is nearly due and clear any tenancy that has run out
    const landSecond = Math.floor(performance.now() / 1000);
    if (landSecond !== this.lastLandHour) {
      this.lastLandHour = landSecond;
      this.plotWorld.refresh();
      void this.land.keepUp();
      // A vehicle someone else was driving is put where they parked it once they have stopped
      this.ownedVehicles.sync();
      this.hud.refreshNearby(this.player.position.x, this.player.position.z);
    }
    this.ownedVehicles.update();
    this.vehicleSync.update(delta);
    CareerShift.tick();
    this.deliveries.update(delta);
    this.messages.update(delta);
    Nollywood.get().tick(delta);
    {
      const plotId = this.currentHome();
      const post = this.isPlotHome(plotId) ? this.plotWorld.compounds.get(plotId)?.drawing.post ?? null : null;
      HomeStaff.get().syncStreetGateman(post ? this.plotWorld.group : null, post);
    }
    HomeStaff.get().tick(delta, this.world.interiorManager.isPlayerInside() && this.world.interiorManager.currentInterior?.id === 'interior_residence');
    Studio.get().tick(delta);
    Marriage.get().tick(delta);
    this.plotWorld.tick(delta);
    if (this.player.isDriving) {
      const near = this.plotWorld.nearestGate(this.player.position.x, this.player.position.z, 25);
      this.hud.updateGateButton(!!near, near?.comp.open);
    } else {
      this.hud.updateGateButton(false);
    }

    // Update Camera Follow (moved in closer while the player is seated)
    const playerActor = this.player.actor;
    this.cameraManager.setCloseUp(playerActor.hold !== null || (playerActor.busy && playerActor.sequence?.closeUp === true) || Stories.talking);
    // At the wheel the view is placed after the car has moved this frame (below). Placed here it sat where
    // the car was a frame ago: at speed, on a phone's uneven frames, the car jumped back and forth in the view.
    const viewAfterTheCar = this.player.isDriving && !!this.player.currentVehicle;
    if (!viewAfterTheCar) {
      this.cameraManager.update(this.player, delta);
      this.viewPicker.update();
    }
    if (this.world.interiorManager.isPlayerInside()) {
      this.world.interiorManager.updateCutaway(delta, this.cameraManager.camera, this.player);
    }

    // Update Transit Simulations (Flight & Road Ride)
    this.flightExperience.update(delta);
    this.trackFlight();
    this.roadRideExperience.update(delta);
    // Eko Rides: online once they are in the car they asked for; then requests, pickups, drop-offs
    if (this.rideHailWhenIn && this.player.isDriving) {
      this.rideHailWhenIn = false;
      this.rideHail.goOnline();
    }
    this.rideHail.update(delta);
    this.riderOut?.tick(delta);
    // A street race: the lights, the gates, the racers
    Racing.get().update(delta);
    MoneyRun.get().update(delta);
    // The arrows on the road for the stretch ahead (hidden indoors and on a ride)
    if (this.routeGuide.active) {
      if (DrivableVehicle.auto && this.routeGuide.way.length > 1) DrivableVehicle.auto.take(this.routeGuide.way, this.player.currentVehicle?.mesh.position);
      this.routeGuide.showAuto(this.player.isDriving, !!DrivableVehicle.auto, DrivableVehicle.auto?.why ?? '');
      const outside = !this.world.interiorManager.isPlayerInside() && this.whereabouts() !== 'transit';
      this.routeGuide.group.visible = outside;
      const at = this.player.isDriving ? this.player.currentVehicle : null;
      if (outside) this.routeGuide.update(delta, at?.mesh.position ?? this.player.position, at ? at.mesh.rotation.y : null);
    }

    // Update World (Vehicles, Traffic, NPCs, Weather, Districts) with keys & player position
    // The sound of the street around the player: crowd, traffic, horns and voices
    if (this.ambienceClock === undefined || (this.ambienceClock += delta) > 0.5) {
      this.ambienceClock = 0;
      const at = this.player.position;
      const outside = !this.world.interiorManager.isPlayerInside() && this.hud.currentNavMode !== 'map';
      const cityId = this.world.cityManager.currentCityId;
      const peopleNear = outside ? Bodies.peopleNear(at.x, at.z, 20).length : 0;
      const stallSpots = this.world.cityDensity?.fabric?.stallSpots ?? [];
      const nearStall = stallSpots.some((s) => {
        const dx = s.x - at.x;
        const dz = s.z - at.z;
        return dx * dx + dz * dz < 14 * 14;
      });
      // Lagos: umbrella stalls; other cities: a dense kerb crowd reads as market activity
      const marketNear = outside && (nearStall || (cityId !== 'lagos' && peopleNear >= 12));
      StreetAmbience.get().update(0.5, {
        outside,
        // Broad Street and its pavements, or moving traffic on a main road: never an estate (Banana Island, the GRA)
        onMainRoad: outside && !QUIET_ESTATES.some((r) => at.x > r.minX && at.x < r.maxX && at.z > r.minZ && at.z < r.maxZ)
          && ((cityId === 'lagos' && Math.abs(at.x) < MAIN_CORRIDOR_HALF + 3 && at.z > MAIN_ROAD.zMin - 15 && at.z < MAIN_ROAD.zMax + 15)
            || Bodies.carsNear(at.x, at.z, 25).filter((car) => !car.parked).length >= 6),
        driving: this.player.isDriving,
        people: peopleNear,
        cars: outside ? Bodies.carsNear(at.x, at.z, 30).length : 0,
        hour: this.world.skyEnvironment.currentHour,
        cityId,
        marketNear,
        rain: this.world.weather.curRainIntensity,
      });
    }

    this.onTheExpressway();

    // Walkers step round the player, or round the vehicle the player is driving
    const avoid = this.world.cityPopulation.avoid;
    avoid.length = 0;
    const driven = this.player.isDriving ? this.player.currentVehicle : null;
    if (driven) avoid.push({ x: driven.mesh.position.x, z: driven.mesh.position.z, r: 2.4 });
    else if (!this.world.interiorManager.isPlayerInside()) avoid.push({ x: this.player.position.x, z: this.player.position.z, r: 0.35 });
    // And round whoever the player has stopped
    const held = this.streetTalk?.talkingAt();
    if (held) avoid.push({ x: held.x, z: held.z, r: 0.3 });
    if (this.story?.running) for (const at of this.story.running.standing()) avoid.push(at);
    const cityNow = this.world.cityManager.currentCityId;
    const books = BackendService.getInstance().getData().businesses;
    const stamp = `${cityNow}:${books.filter((b) => b.owned && b.id.startsWith('reg_')).map((b) => b.id).join(',')}`;
    if (stamp !== this.kioskStamp) {
      this.kioskStamp = stamp;
      showKiosks(this.world.scene, cityNow, books);
    }
    const line = BusLine.get();
    line.draw(this.world.scene, `${cityNow}:${line.buses().map((b) => b.id).join(',')}`, this.world.skyEnvironment.currentHour);
    this.world.update(delta, this.input.keys, this.player.position, this.player);
    this.guideMarker?.update(delta, this.player.position, this.player.isDriving || this.world.interiorManager.isPlayerInside());
    if (viewAfterTheCar) {
      this.cameraManager.update(this.player, delta);
      this.viewPicker.update();
    }
    // The story, once everything has moved: in a scene the view is its own
    this.story?.update(delta);
    this.world.agamas.update(delta, this.player.position);
    this.streetTalk?.update(delta);
    if (!this.world.interiorManager.isPlayerInside()) this.world.lagoon.update(delta, this.player.position);
    this.world.expressway.redLine.update(delta, this.player.position, !this.world.interiorManager.isPlayerInside() && this.world.cityManager.currentCityId === 'lagos');
    this.lifeTimer -= delta;
    if (this.lifeTimer <= 0) {
      this.lifeTimer = 2;
      Ladder.get().check();
      // The home's light: fuel burned, batteries charged, and the house told when it changes
      HomePower.get().tick();
      this.showLight();
      // The cell: time served lets the player out; speeding past the checkpoint may bring a patrol van
      Police.get().tick();
      this.showCustody();
      this.watchCheckpoint();
    }
    this.companyStaff?.update();
    this.tellEvents();
    this.moveConvoys(delta);
    // After the world has moved the coach: its passenger is exactly where it is
    this.rideOutOfThePark();

    // Update Player Vitals (Hunger / Energy / Health Needs Loop)
    const vitalsResult = BackendService.getInstance().updateVitals(
      // (nobody goes hungry, or faints, in the middle of the story)
      this.story?.playing ? 0 : delta,
      this.player.isSprinting,
      this.player.isDriving
    );
    if (vitalsResult.starvedWarning) {
      showGameToast('⚠️ Hunger is low! Stop by Mama Put or order QuickChop before you faint.', 'warning');
    }
    if (vitalsResult.bladderWarning) {
      showGameToast('🚽 You need the toilet! There is one at home, and at most places you can go into.', 'warning');
    }
    if (vitalsResult.bladderAccident) {
      showGameToast('😳 You could not hold it any longer. Hygiene ruined: go and wash.', 'error');
    }
    if (vitalsResult.collapsed) this.collapse(BackendService.getInstance().lastCollapseCause);

    this.settleArrival();

    // Dynamic District Location Tracker in HUD (only when outdoors in street mode)
    if (!this.world.interiorManager.isPlayerInside() && !this.flightExperience.isActive && !this.roadRideExperience.isActive) {
      this.tellStreet(delta);
    }

    // The contact shadow under the car the player is driving (traffic's are drawn by the traffic)
    this.placeCarContact();
    DrivableVehicle.marks.update(delta);

    // The engine of what the player is driving: heard while at the wheel, quiet once out of it
    if (this.player.isDriving && this.player.currentVehicle) {
      const car = this.player.currentVehicle;
      SoundEngine.getInstance().engine(car.type, Math.abs(car.currentSpeed) / Math.max(1, car.config.maxSpeed), car.throttle);
      SoundEngine.getInstance().tyres(car.squeal);
      this.tellAboutDrifting(car);
    } else if (SoundEngine.getInstance().engineOn) {
      SoundEngine.getInstance().engineOff();
    }

    // Update Driving HUD Speedometer & Vehicle Simulation Metrics
    if (this.player.isDriving && this.player.currentVehicle) {
      const v = this.player.currentVehicle;
      // The minimap round the car, the way ahead on it when the arrows are showing it
      const car = this.player.currentVehicle;
      if (car) this.miniMap.update(car.mesh.position.x, car.mesh.position.z, car.mesh.rotation.y, DrivableVehicle.roads?.() ?? [], Racing.get().lineAhead() ?? this.routeGuide.shown, this.routeGuide.turnAt);
      this.hud.updateDrivingHUD(
        v.currentSpeed,
        v.fuel,
        v.passengers,
        v.maxPassengers,
        v.totalFaresCollected,
        v.isCommercialTransit
      );
    }

    // Autosave position, time of day and vitals (wall-clock time, so a slow frame rate does not delay it)
    const nowMs = performance.now();
    if (nowMs - this.lastAutosaveAt >= AUTOSAVE_SECONDS * 1000) {
      this.lastAutosaveAt = nowMs;
      this.saveWorldState();
    }

    // Update Multiplayer networking & remote players
    this.network.update(delta);

    // Update Input cursor animations
    this.input.update(delta);

    // Keep the map's place pins over their buildings
    if (this.hud.currentNavMode === 'map') {
      this.hud.worldMapUI.updatePins(this.world.worldMap.mapCamera);
      const map = this.world.worldMap;
      const lagosMap = map.showingRealWorld && map.renderer.currentCityId === 'lagos';
      this.hud.worldMapUI.updateRail(lagosMap, map.focus, lagosMap && this.world.cityManager.currentCityId === 'lagos' ? this.player.position : null, map.reach);
    }

    // Ripples move on every water surface
    tickWater(delta);

    // Everyone else made the old way (shops, rooms, guests, staff, riders) drawn as the character models
    if (this.hud.currentNavMode !== 'map' && !this.flightExperience.isActive) {
      const riding = this.roadRideExperience.isActive;
      const camera = riding ? this.roadRideExperience.rideCamera : this.cameraManager.camera;
      this.standIns.update(delta, camera, riding ? camera.position : this.player.position);
    }

    this.lastStepDelta = delta;
  }

  private render(): void {
    const delta = this.lastStepDelta;

    // Render Scene with active presentation camera (Isometric World Map vs In-Flight vs Road Ride vs 3D Game Camera)
    if (this.hud.currentNavMode === 'map') {
      this.renderer.render(this.scene, this.world.worldMap.mapCamera);
    } else if (this.flightExperience.isActive) {
      this.renderer.render(this.flightExperience.scene, this.flightExperience.flightCamera);
    } else if (this.roadRideExperience.isActive) {
      this.renderer.render(this.scene, this.roadRideExperience.rideCamera);
    } else {
      this.renderer.render(this.scene, this.cameraManager.camera);
    }

    // Performance Diagnostics Calculation
    this.framesDrawn++;
    this.frameCount++;
    this.fpsTimer += delta;
    if (this.fpsTimer >= 0.5) {
      this.currentFPS = Math.round(this.frameCount / this.fpsTimer);
      this.frameCount = 0;
      this.fpsTimer = 0;

      const fpsEl = document.getElementById('perf-fps');
      const msEl = document.getElementById('perf-ms');
      const drawEl = document.getElementById('perf-draws');
      const speedEl = document.getElementById('perf-speed');
      if (fpsEl) fpsEl.textContent = `${this.currentFPS} FPS`;
      if (msEl) msEl.textContent = `${(delta * 1000).toFixed(1)}ms`;
      if (drawEl) drawEl.textContent = `${this.renderer.info.render.calls} draws (${(this.renderer.info.render.triangles / 1000).toFixed(0)}k tris)`;
      if (speedEl) {
        const pSpeed = this.player.isMoving
          ? `${this.player.speed.toFixed(1)}m/s [${this.player.isSprinting ? 'RUN' : 'WALK'}]`
          : '0m/s [IDLE]';
        speedEl.textContent = pSpeed;
      }
    }
  }
}
