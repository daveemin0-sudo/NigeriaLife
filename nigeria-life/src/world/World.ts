import { outlineOf } from './Bodies';
import { LekkiGate, LekkiRoad } from './lekki/Lekki';
import { WestGate, WestRoad } from './west/West';
import { EKO_ROAD, WEST_ROADS, inWest, westArea, westLengthOf } from './west/WestLayout';
import { LEKKI, LEKKI_LINK, LEKKI_ROADS, areaAt, inLekki, lekkiShops, lengthOf } from './lekki/LekkiLayout';
import type { Passing } from './street/real/RealBlocks';
import { BananaIsland } from './ikoyi/Banana';
import { Ikoyi, ikoyiParking } from './ikoyi/Ikoyi';
import { FALOMO_BRIDGE, IKOYI_ROADS, estateRoads, ikoyiShops, ikoyiWalks, inIkoyi, streetNear } from './ikoyi/IkoyiLayout';
import * as THREE from 'three';
import { SUYA_STAND } from './street/StreetStalls';
import { Agamas } from '../life/Agamas';
import { Lagoon } from './expressway/Lagoon';
import { Roads } from './Roads';
import { Buildings } from './Buildings';
import { Vehicles } from './Vehicles';
import { NPCs } from './NPCs';
import { Districts } from './Districts';
import { WeatherSystem } from './WeatherSystem';
import { CityManager } from '../cities/CityManager';
import { SkyEnvironmentManager } from './SkyEnvironmentManager';
import { AtmosphereManager } from './AtmosphereManager';
import { bareEarth, openGround } from '../materials/OpenGround';
import { MaterialLibrary } from '../materials/MaterialLibrary';
import { markStillGroup } from '../graphics/StillMatrices';
import { LagosStreetLifeSystem } from './LagosStreetLifeSystem';
import { CityDensityManager } from './density/CityDensityManager';
import { TrafficSpawner } from './traffic/TrafficSpawner';
import { CityPopulation } from './population/CityPopulation';
import { StreetAnimals } from './animals/StreetAnimals';
import { BakedPeople } from '../graphics/people/BakedPeople';
import { Expressway } from './expressway/Expressway';
import { South } from './south/South';
import type { Quarter } from './quarters/Quarter';
import { CREEK_BRIDGE, SOUTH_LAND, inTheSouth, southShops, southStreet, southWalks } from './south/SouthLayout';
import { EXPRESS, SIDE_ROADS, metresUp } from './expressway/layout';
import { STADIUM_AT, mainlandArea } from './mainland/MainlandLayout';
import { sideParking } from './expressway/SideStreets';
import { skyOnWater } from '../graphics/Water';
import { MAIN_CORRIDOR_HALF, MAIN_ROAD, groundAt, onWater } from './density/StreetLayout';
import { WorldMap } from './map/WorldMap';
import { castPeopleFrom } from '../graphics/PersonShadow';
import { shareAbroad } from './StreetLife';
import { leaveTheStreet } from './street/real/StreetSun';
import { nextFrame } from './street/real/StreetSurfaces';
import { RealStreet, STRETCH, covers } from './street/real/RealStreet';
import { RouteLine } from './map/RouteLine';
import type { WayPoint } from './plan/Wayfinder';
import { WorldDataManager } from './data/WorldDataManager';
import { InteriorManager } from '../interiors/InteriorManager';
import { RENDER_LAYERS } from '../interiors/InteriorTypes';
import { Landmarks } from './landmarks/Landmarks';
import type { AirportLandmark } from './landmarks/Airport';
import type { MotorParkLandmark } from './landmarks/MotorPark';
import { DecemberLights } from './street/DecemberLights';
import { wireStallTrade } from './street/StallTrade';
import { wireMoneyRun } from '../games/MoneyRun';
import { RoadSigns } from './street/RoadSigns';
import { lagosZones, obstructionsUnder, obstructionsOf, validatePlan, type Obstruction, type PlanInput, type Violation } from './plan/CityPlan';
import { DestinationRegistry } from '../destinations/DestinationRegistry';
import { LAGOS_PLOTS } from '../realestate/PlotCatalogue';
import { DrivableVehicle } from './DrivableVehicle';
import { abujaWhere } from '../cities/AbujaDistricts';
import { phWhere } from '../cities/PortHarcourtDistricts';

export interface InteractiveObject {
  mesh: THREE.Object3D;
  id: string;
  name: string;
  category: string;
  description: string;
  interactionPoint: THREE.Vector3;
  /** Walks about: a door or a desk the player is standing at takes the prompt before someone passing by */
  moving?: boolean;
  /** A way out that does not lead to the street (a hotel room's door to its corridor): what its button says */
  exitLabel?: string;
  /** In a two-storey home, the floor it is on (0 the ground floor): only reached from that floor */
  storey?: number;
}

export interface InteractionTarget {
  id: string;
  name: string;
  category: string;
  label: string;
  action: 'enter-interior' | 'exit-interior' | 'enter-vehicle' | 'interact' | 'inspect' | 'trade' | 'talk' | 'use';
  distance: number;
  interactionPoint: THREE.Vector3;
  interactiveObject: InteractiveObject;
  interiorId?: string;
  type?: string;
  /** Goes straight in (a place whose grounds the player is on) */
  run?: () => void;
}

export class World {
  public scene: THREE.Scene;
  public groundMesh!: THREE.Mesh;
  public interactiveObjects: InteractiveObject[] = [];

  public roads: Roads;
  public buildings: Buildings;
  public vehicles: Vehicles;
  public npcs: NPCs;
  public districts: Districts;
  /** The stadium, the port and the airport */
  public landmarks: Landmarks;
  public interiorManager: InteriorManager;
  public weather: WeatherSystem;
  public atmosphere: AtmosphereManager;
  public cityManager: CityManager;
  public skyEnvironment: SkyEnvironmentManager;

  // Visual Scale, Density, and Population extensions
  public cityDensity: CityDensityManager;
  public trafficSpawner: TrafficSpawner;
  /** Fewer cars and people about than the hour would have (the story's scenes): 1 as usual */
  public calm = 1;
  /** The festive lights over Broad Street, in their season */
  public december!: DecemberLights;
  public estate!: BananaIsland;
  public ikoyi!: Ikoyi;
  /** The road to Epe: the lengths of it near the player */
  public lekki!: LekkiRoad<Passing>;
  public lekkiGate!: LekkiGate;
  public westGate!: WestGate;
  public west!: WestRoad<Passing>;
  public expressway!: Expressway;
  /** Over the bridge at the other end of Broad Street: Victoria Island and Eko Atlantic */
  public south!: South;
  public agamas!: Agamas;
  public streetAnimals!: StreetAnimals;
  public lagoon!: Lagoon;
  public cityPopulation: CityPopulation;
  public worldMap: WorldMap;
  /** The way to a place picked on the map, drawn along the streets */
  public routeLine = new RouteLine();
  public dataManager: WorldDataManager;

  /** Gameplay camera, used to cull the instanced crowd and traffic to what is on screen */
  public viewCamera?: THREE.Camera;
  public districtDrawDistance = 420;
  public smokeEvery = 1;
  private viewFrustum = new THREE.Frustum();
  private viewMatrix = new THREE.Matrix4();

  public sunLight!: THREE.DirectionalLight;
  public hemiLight!: THREE.HemisphereLight;

  constructor(scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
    this.scene = scene;
    this.dataManager = WorldDataManager.getInstance();

    // 0. Procedural Sky Shader, PMREM Reflections, Sun & Fog
    this.skyEnvironment = new SkyEnvironmentManager(this.scene, renderer);
    this.sunLight = this.skyEnvironment.sunLight;
    this.hemiLight = this.skyEnvironment.hemiLight;

    this.createGround();

    // 1. Atmosphere & Weather Systems
    this.atmosphere = new AtmosphereManager(this.scene);
    this.weather = new WeatherSystem(this.scene);
    this.weather.registerLights(this.sunLight, this.hemiLight);
    this.weather.registerAtmosphere(this.atmosphere);
    this.weather.registerSkyEnvironment(this.skyEnvironment);

    // 2. Roads Network & Street Furniture
    this.roads = new Roads();
    // Clear of the footbridges, the junction and the lamps
    DecemberLights.today = () => this.skyEnvironment.day;
    this.december = new DecemberLights('LAGOS', { x: 0, at: [-98, -84, -48, -18, -5, 13, 44, 58, 72, 86, 113], greet: [58, -18], half: 13.3, height: 7.9 });
    this.roads.group.add(this.december.group);
    this.scene.add(this.roads.group);
    markStillGroup(this.roads.group);
    this.weather.registerRoadMaterial(this.roads.asphaltMat);
    this.weather.registerRoadMaterial(MaterialLibrary.getInstance().sidewalkMaterial);
    // Materials layer: walls/roofs/glass respond to rain without wiping texture colour
    {
      const mats = MaterialLibrary.getInstance();
      this.weather.registerSurfaceMaterial(mats.wallPlasterCream, 0.42, 0.1);
      this.weather.registerSurfaceMaterial(mats.wallPlasterOchre, 0.42, 0.1);
      this.weather.registerSurfaceMaterial(mats.wallPlasterDistressedWhite, 0.4, 0.1);
      this.weather.registerSurfaceMaterial(mats.wallPlasterTeal, 0.42, 0.1);
      this.weather.registerSurfaceMaterial(mats.concreteTrimMaterial, 0.35, 0.12);
      this.weather.registerSurfaceMaterial(mats.corrugatedRoofRusty, 0.28, 0.55);
      this.weather.registerSurfaceMaterial(mats.corrugatedRoofSilver, 0.18, 0.8);
      this.weather.registerSurfaceMaterial(mats.glassReflectiveMaterial, 0.04, 0.95);
    }
    this.roads.setNightLighting(this.skyEnvironment.currentPeriod);
    this.skyEnvironment.onPeriodChange = (period) => {
      this.roads.setNightLighting(period);
      this.districts.setNightLighting(period);
      this.cityDensity.setNightLighting(period);
    };

    // 3. Lagos Architectural Buildings
    this.buildings = new Buildings();
    this.scene.add(this.buildings.group);

    // 4. Vehicles (Drivable Danfo, Keke, SUV + Traffic)
    this.vehicles = new Vehicles();
    this.scene.add(this.vehicles.group);

    // 5. Pedestrian NPCs & Street Vendors
    this.npcs = new NPCs();
    this.scene.add(this.npcs.group);

    // 6. Lagos Expansion Multi-Districts (VI, Computer Village, Lekki Bridge)
    this.districts = new Districts();
    this.districts.setNightLighting(this.skyEnvironment.currentPeriod);
    this.scene.add(this.districts.group);

    // 6b. Dense Lagos Island city fabric: side streets, instanced tenements, plazas and towers.
    // Built after the hand-made buildings and districts so it can fill in around them.
    this.landmarks = new Landmarks();
    this.scene.add(this.landmarks.group);
    this.cityDensity = new CityDensityManager([this.buildings.group, this.districts.group], LAGOS_PLOTS.map((plot) => plot.rect), this.landmarks.zones());
    this.cityDensity.setNightLighting(this.skyEnvironment.currentPeriod);
    this.scene.add(this.cityDensity.group);

    // 6c. Instanced go-slow traffic on Broad Street & Martins Street, parked cars on back streets
    // Nobody leaves a car in the mouth of a junction, where every turn has to go round it
    const roads = lagosZones().filter((r) => r.kind === 'carriageway');
    const inMouth = (p: { x: number; z: number; yaw: number }) => {
      const across = Math.abs(Math.cos(p.yaw)) > 0.7 ? 'x' : 'z';
      return roads.some((r) => r.axis === across && p.x > r.minX - (across === 'z' ? 7 : 0) && p.x < r.maxX + (across === 'z' ? 7 : 0) && p.z > r.minZ - (across === 'x' ? 7 : 0) && p.z < r.maxZ + (across === 'x' ? 7 : 0));
    };
    this.trafficSpawner = new TrafficSpawner(this.vehicles, [...this.cityDensity.fabric.parkingSpots, ...sideParking(), ...ikoyiParking()].filter((p) => !inMouth(p)));
    this.scene.add(this.trafficSpawner.group);

    // 6d. Instanced street crowd (walkers, bus-stop queues, stall traders)
    this.cityPopulation = new CityPopulation([...this.cityDensity.fabric.walkRuns, ...southWalks(), ...ikoyiWalks()], this.cityDensity.fabric.stallSpots);
    this.scene.add(this.cityPopulation.group);
    // Dogs and cats out with their people, and the birds and butterflies
    this.cityPopulation.withPets = true;
    this.streetAnimals = new StreetAnimals({
      height: groundAt,
      solid: (x, z, r) => this.cityPopulation.solids?.()?.at(x, z, r) ?? false,
      at: (x, z) => ((DrivableVehicle.onRoad?.(x, z) ?? true) || onWater(x, z) || (this.cityPopulation.solids?.()?.at(x, z, 0.4) ?? true) ? null : groundAt(x, z)),
    });
    this.scene.add(this.streetAnimals.group);
    // Shoppers on Broad Street: the doors they can actually walk into
    const shopDoors = ['mama-put', 'barber-shop', 'supermarket', 'victory-phones']
      .map((id) => this.buildings.interactiveList.find((o) => o.id === id))
      .filter((o): o is NonNullable<typeof o> => !!o)
      .map((o) => ({ x: o.interactionPoint.x, z: o.interactionPoint.z }));
    this.cityPopulation.giveErrands(shopDoors);
    // The crowd reads the lights the traffic keeps, and the traffic stops for whoever is crossing
    this.cityPopulation.walkTime = (group) => this.trafficSpawner.walkTime(group);
    this.trafficSpawner.walkers = this.cityPopulation.onRoad;

    // Broad Street carries on north as the expressway, over the lagoon to the mainland
    this.expressway = new Expressway();
    this.scene.add(this.expressway.group);
    // At its other end the bridge over the creek, Victoria Island and Eko Atlantic
    this.south = new South();
    this.expressway.group.add(this.south.group);
    // Agamas doing push-ups on the walls along it, to be caught for the album
    this.agamas = new Agamas();
    this.expressway.group.add(this.agamas.group);
    // East of the island Ikoyi, and over its causeway Banana Island: its avenue and closes, each house with its owner at home or away
    this.ikoyi = new Ikoyi();
    this.estate = new BananaIsland();
    this.expressway.group.add(this.ikoyi.group, this.estate.group);
    // East of Victoria Island the toll gate, the bridge from Ikoyi, and the road on to Epe
    this.lekkiGate = new LekkiGate();
    this.lekki = new LekkiRoad();
    this.westGate = new WestGate();
    this.west = new WestRoad();
    this.expressway.group.add(this.lekkiGate.group, this.lekki.group, this.westGate.group, this.west.group);
    // The lagoon under the bridge: boats about, Makoko on its stilts, a canoe from the jetty
    this.lagoon = new Lagoon();
    this.expressway.group.add(this.lagoon.group);

    // (The first build's apartment stood at the start of the expressway: it is gone. The home is
    // the residence among the interiors, with its own cards.)

    // 8. 3-Tier Interior & Activity Destination Engine (Hospital, Bank, Buka, Police, Residence)
    this.interiorManager = InteriorManager.getInstance();
    this.scene.add(this.interiorManager.group);
    for (const streetDoor of [...this.buildings.placeDoors, ...this.landmarks.streetDoors()]) {
      this.interiorManager.registerStreetDoor(streetDoor);
    }
    // Places that keep hours are shut outside them
    this.interiorManager.clock = () => this.skyEnvironment.currentHour;
    this.landmarks.setClock(() => this.skyEnvironment.currentHour);

    // 9. Dedicated Isometric World Map Presentation Layer
    this.worldMap = new WorldMap(this.scene);
    this.scene.add(this.routeLine.group);
    // The map of Lagos is Lagos: its real streets, seen from above
    // The map of every city is that city, seen from above
    this.worldMap.useRealWorld = () => true;
    this.worldMap.onRealWorld = (on, cityId) => this.showCityUnderMap(on, cityId);

    // Combine all clickable interactive objects across starter zone, districts, apartment, and simulated interiors
    this.interactiveObjects = [
      ...this.buildings.interactiveList,
      ...this.npcs.interactiveList,
      ...this.vehicles.interactiveList,
      ...this.districts.interactiveList,
      ...this.landmarks.interactiveList,
      ...this.interiorManager.getAllInteractiveObjects(),
      // The places along the expressway
      ...this.expressway.roadside.interactive,
      ...this.estate.interactive,
      ...this.lekkiGate.interactive,
      ...this.westGate.interactive,
      ...this.agamas.interactive,
      ...this.lagoon.interactive,
      // The Red Line's gates at the foot of each station's stairs
      ...this.expressway.redLine.interactive,
      // The lay-by benches built so far
      ...this.expressway.benches,
    ];
    // Lay-by benches built later, as the expressway is built further out, join the rest
    this.expressway.onInteractive = (o) => this.interactiveObjects.push(o);

    // Stage 3: the crowd's people get their days. Their destinations are these doors, keeping the
    // hours the doors keep; the stalls go up when their traders arrive and are packed away at dusk.
    this.cityPopulation.onStall = (i, open) => this.cityDensity.fabric.setStallOpen(i, open);
    this.cityDensity.fabric.stallsKept = true;
    if (this.cityDensity.fabric.stallSet) this.cityDensity.fabric.stallSet.group.visible = true;
    this.cityPopulation.giveLives(
      'lagos',
      this.interactiveObjects
        .filter((o) => o.interactionPoint.y < 1.5 && !o.moving)
        .map((o) => ({ id: o.id, name: o.name, category: o.category, x: o.interactionPoint.x, z: o.interactionPoint.z })),
      (id) => this.interiorManager.hoursOfDoor(id),
      // Nothing built across a straight walk (the pavements are joined over open ground and side roads)
      (() => {
        const solids = this.standingOnTheGround().filter((o) => o.maxZ - o.minZ < 200 && o.maxX - o.minX < 200);
        return (x1: number, z1: number, x2: number, z2: number) => {
          const steps = Math.max(1, Math.ceil(Math.hypot(x2 - x1, z2 - z1) / 0.5));
          for (let k = 0; k <= steps; k++) {
            const x = x1 + ((x2 - x1) * k) / steps;
            const z = z1 + ((z2 - z1) * k) / steps;
            for (const o of solids) if (x > o.minX - 0.2 && x < o.maxX + 0.2 && z > o.minZ - 0.2 && z < o.maxZ + 0.2) return false;
          }
          return true;
        };
      })(),
      // Over a road with traffic, or so near one that looking both ways never finds a gap (the
      // unlit-road rule asks for nothing moving within 14 m): gone round, not waited at
      (x1, z1, x2, z2) => this.trafficSpawner.crossesTraffic(x1, z1, x2, z2) || this.trafficSpawner.trafficNear((x1 + x2) / 2, (z1 + z2) / 2, 14)
    );
    // Roadside stalls: buy sachet water, akara, suya when the trader has the umbrella up
    {
      const fabric = this.cityDensity.fabric;
      const stallCards = wireStallTrade({
        cityId: 'lagos',
        spots: fabric.stallSpots,
        isOpen: (i) => fabric.isStallOpen(i),
        parent: fabric.group,
      });
      this.interactiveObjects.push(...stallCards);
      this.interactiveObjects.push(...wireMoneyRun('lagos', fabric.group));
    }

    if (this.atmosphere.generatorMesh) {
      this.interactiveObjects.push({
        mesh: this.atmosphere.generatorMesh,
        id: 'prop-tiger-generator',
        name: 'Tiger TG950 ("I Pass My Neighbor")',
        category: 'Power Equipment',
        description: 'Classic Tiger 2-stroke generator outside Bet9ja. Pull the recoil starter cord when NEPA takes light to power the shops.',
        interactionPoint: new THREE.Vector3(8.5, 0.28, 24.0),
      });
    }

    // Register living street system
    LagosStreetLifeSystem.getInstance().registerSystems(
      this.roads,
      this.districts,
      this.cityDensity,
      this.atmosphere
    );

    // Broad Street as it really looks, fetched while the game opens and put in the drawn one's place
    this.realStreet = new RealStreet(renderer);
    this.scene.add(this.realStreet.group);
    this.builtByPlayers.push(() => this.realStreet.obstructions());

    // The green signs over the road before the big junctions
    this.roadSigns = new RoadSigns(lagosZones());
    this.scene.add(this.roadSigns.group);
    this.builtByPlayers.push(() => this.roadSigns.obstructions());

    // 10. Multi-City Nigerian Architecture Manager (Lagos, Abuja FCT, etc.)
    this.cityManager = new CityManager(this.scene);
    this.cityManager.registerSunLight(this.sunLight);
    this.cityManager.registerLagosInteractive(this.interactiveObjects);
    this.cityManager.registerLagosGroups([
      this.roads.group,
      this.buildings.group,
      this.cityDensity.group,
      this.vehicles.group,
      this.trafficSpawner.group,
      this.npcs.group,
      this.cityPopulation.group,
      this.streetAnimals.group,
      this.districts.group,
      this.landmarks.group,
      this.atmosphere.group,
      this.groundMesh,
      this.realStreet.group,
      this.roadSigns.group,
      this.expressway.group,
    ]);
    // Rooms are behind doors in every city: they are not part of Lagos, and are not put away with it
    this.cityManager.rooms = this.interiorManager.group;
    for (const life of [this.vehicles.group, this.trafficSpawner.group, this.npcs.group, this.cityPopulation.group, this.streetAnimals.group, this.atmosphere.group]) this.cityManager.lagosLife.add(life);

    // Layer separation: Tag street objects to STREET layer
    const streetObjects = [
      this.expressway.group,
      this.roads.group,
      this.buildings.group,
      this.cityDensity.group,
      this.vehicles.group,
      this.trafficSpawner.group,
      this.npcs.group,
      this.cityPopulation.group,
      this.districts.group,
      this.landmarks.group,
      this.atmosphere.group,
      this.groundMesh,
    ];
    for (const obj of streetObjects) {
      obj.traverse((child) => child.layers.set(RENDER_LAYERS.STREET));
    }

    // Tag Interior objects to INTERIOR layer
    this.interiorManager.group.traverse((child) => child.layers.set(RENDER_LAYERS.INTERIOR));
  }

  // =========================================================================
  // THE CITY PLAN
  // =========================================================================

  /** The motor park of a city, once that city has been put up. */
  public motorParkOf(city: string): MotorParkLandmark | null {
    this.cityManager.ensure(city);
    if (city === 'lagos') return this.landmarks.motorPark;
    if (city === 'abuja') return this.cityManager.abujaCity?.motorPark ?? null;
    if (city === 'port_harcourt') return this.cityManager.portHarcourtCity?.motorPark ?? null;
    return null;
  }

  /** The airport of a city, once that city has been put up. */
  public airportOf(city: string): AirportLandmark | null {
    this.cityManager.ensure(city);
    if (city === 'lagos') return this.landmarks.airport;
    if (city === 'abuja') return this.cityManager.abujaCity?.airport ?? null;
    if (city === 'port_harcourt') return this.cityManager.portHarcourtCity?.airport ?? null;
    return null;
  }

  /** A vehicle joins the city: it can be seen, walked up to and driven. */
  /** A vehicle standing in a city: drawn with that city and clickable there. */
  public addVehicle(vehicle: DrivableVehicle, card: InteractiveObject, city: string = 'lagos'): void {
    vehicle.city = city;
    if (city === 'lagos') {
      this.vehicles.addDrivable(vehicle);
      this.cityManager.addLagosInteractive(card);
      return;
    }
    this.cityManager.ensure(city);
    this.vehicles.addDrivable(vehicle, this.vehiclesIn(city));
    this.cityManager.thingsIn(city).push(card);
  }

  /**
   * Where the vehicles parked in a city other than Lagos are drawn: beside that city's own group,
   * not inside it, so they are not taken for buildings when the city's solids are worked out.
   * Shown whenever the city is (see the start of update).
   */
  private vehicleHolders = new Map<string, THREE.Group>();
  private vehiclesIn(city: string): THREE.Group {
    let holder = this.vehicleHolders.get(city);
    if (!holder) {
      holder = new THREE.Group();
      holder.name = `vehicles in ${city}`;
      this.scene.add(holder);
      this.vehicleHolders.set(city, holder);
    }
    return holder;
  }

  public removeVehicle(vehicle: DrivableVehicle, card: InteractiveObject): void {
    this.vehicles.removeDrivable(vehicle);
    // (only the cities there are: looking through the others' lists would build them)
    for (const city of this.cityManager.builtCities()) {
      const list = this.cityManager.thingsIn(city);
      const at = list.indexOf(card);
      if (at >= 0) list.splice(at, 1);
    }
  }

  public roadSigns!: RoadSigns;
  public realStreet: RealStreet;
  /** Fetches the real Broad Street and puts it in. Whatever goes wrong, the drawn one is still there */
  public openRealStreet(detail: 'phone' | 'full', compile: (group: THREE.Object3D) => Promise<unknown>): void {
    // (the animals come once the street is up: nothing waits for them)
    this.wantsStreet = () => void this.fetchRealStreet(detail, compile).finally(() => this.streetAnimals.open(compile));
  }
  /** Set until it has been asked for: somebody who starts in Abuja does not pay for it */
  private wantsStreet: (() => void) | null = null;

  private async fetchRealStreet(detail: 'phone' | 'full', compile: (group: THREE.Object3D) => Promise<unknown>): Promise<void> {
    try {
      this.realStreet.group.visible = false;
      await this.realStreet.load(detail);
      await compile(this.realStreet.group);
      if (this.realStreet.sky) this.skyEnvironment.usePhotoSky(this.realStreet.sky);
      await nextFrame();
      this.realStreet.group.visible = this.roads.group.visible;
      const glow = this.roads.streetGlowMaterial;
      if (this.cityDensity.fabric.stallSet) this.cityDensity.fabric.stallSet.elsewhere = covers;
      this.realStreet.replace(
        [this.roads.group, this.buildings.group, this.cityDensity.group, this.atmosphere.group, this.districts.group],
        // These stay: they smoke, are bought from or are started, and the new street has none of its own
        (o) => (o as THREE.Mesh).material === glow || o.userData.streetLife === 'moving' || ['checkpoint', 'suya grill', 'generator'].includes(o.name)
      );
    } catch (e) {
      this.realStreet.failed = true;
      console.warn('Broad Street stays as drawn:', e);
      return;
    }
    // Then the streets round it
    try {
      const { fabric } = this.cityDensity;
      const trees: THREE.Object3D[] = [];
      for (const root of [this.buildings.group, this.districts.group, this.landmarks.group]) root.traverse((o) => void (o.userData.trees && trees.push(o)));
      await this.realStreet.openCity(fabric, { bodies: [...this.expressway.bodies(), ...this.quarters().flatMap((q) => q.bodies())], trees: [...this.expressway.trees(), ...this.quarters().flatMap((q) => q.trees().map(({ tree, at }) => ({ ...tree, at })))], houses: this.quarters().flatMap((q) => q.villas()), smart: (x, z) => (inLekki(x, z) ? areaAt(x).smart ?? 0 : inIkoyi(x, z) ? 0.86 : inTheSouth(z) && x < 1100 ? 0.8 : 0), shops: (x, z) => lekkiShops(x, z) ?? (inTheSouth(z) && x < 1100 ? southShops(x, z) : ikoyiShops(x, z) ?? Expressway.shopsAt(x, z)) }, trees, detail, compile);
      for (const old of [...trees, ...fabric.houses, ...fabric.paved, ...this.roads.paved]) {
        old.visible = false;
        old.userData.redrawn = true;
      }
      const lib = MaterialLibrary.getInstance();
      const plaster = new Map<THREE.Material, THREE.Color>([
        [lib.wallPlasterCream, new THREE.Color(0xd9cba9)],
        [lib.wallPlasterOchre, new THREE.Color(0xc99f74)],
        [lib.wallPlasterDistressedWhite, new THREE.Color(0xcfc4ad)],
        [lib.wallPlasterTeal, new THREE.Color(0xb98468)],
      ]);
      const rest = [this.roads.group, this.buildings.group, this.cityDensity.group, this.districts.group, this.landmarks.group, this.atmosphere.group];
      const plots = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), bareEarth());
      plots.receiveShadow = true;
      // (and the rough grass out at Lekki, which is not there yet)
      const bush = new THREE.Mesh(plots.geometry, openGround('bush'));
      bush.receiveShadow = true;
      await this.realStreet.wear([...rest, this.expressway.group, this.groundMesh, plots, bush], detail, plaster, compile);
      this.realStreet.openRoad(this.expressway);
      // The building sites drawn before stay as what is solid and what is tapped
      for (const root of [this.buildings.group, this.landmarks.group]) root.traverse((o) => {
        if (!o.userData.siteDrawn) return;
        o.visible = false;
        o.userData.redrawn = true;
      });
      this.lagoon.wear(this.realStreet.surface());
      for (const quarter of this.quarters()) await this.realStreet.openQuarter(quarter);
      this.west.dresser = this.lekki.dresser = { open: (q, seed, paint) => this.realStreet.openStretch(q, seed, paint), close: (it) => this.realStreet.closeStretch(it) };
      await this.realStreet.shadeCity(rest, detail);
    } catch (e) {
      console.warn('The rest of Lagos stays as drawn:', e);
    }
  }

  /** The quarters off the long road, each drawn round the player only */
  private quarters(): Quarter[] {
    return [this.south, this.ikoyi, this.estate, this.lekkiGate, this.westGate];
  }

  /** Other things that stand in the city and answer to the plan: what players have built on their land. */
  public builtByPlayers: Array<() => Obstruction[]> = [];

  /** Everything standing on the ground in Lagos: landmarks, generated streets, stalls, street furniture and players' buildings. */
  public standingOnTheGround(): Obstruction[] {
    const named = (list: InteractiveObject[], fallback: string) => (child: THREE.Object3D, index: number) => {
      let found: string | null = null;
      for (const item of list) {
        let node: THREE.Object3D | null = item.mesh;
        while (node && node !== child) node = node.parent;
        if (node === child) {
          found = item.name;
          break;
        }
      }
      return found ?? (child.name || `${fallback} #${index} near (${Math.round(child.position.x)}, ${Math.round(child.position.z)})`);
    };

    const out: Obstruction[] = [];
    out.push(...obstructionsUnder(this.buildings.group, 'Building', named(this.buildings.interactiveList, 'Building')));
    // A district is a group of buildings: each of its children is one thing
    this.districts.group.children.forEach((district, d) => {
      out.push(...obstructionsUnder(district, `District ${d}`, (child, index) => {
        const viaList = named(this.districts.interactiveList, '')(child, index);
        return viaList.startsWith(' #') ? `${district.name || `District ${d}`} part ${index} near (${Math.round(district.position.x + child.position.x)}, ${Math.round(district.position.z + child.position.z)})` : viaList;
      }));
    });
    // Street furniture placed by hand: booths, generator cages, bins, signs, the footbridge
    this.cityDensity.group.updateWorldMatrix(true, true);
    out.push(...obstructionsOf(this.cityDensity.group.children.filter((child) => child !== this.cityDensity.fabric.group), 'Street furniture'));
    out.push(...obstructionsUnder(this.roads.group, 'Road furniture'));

    // The generated streets know their own footprints
    this.cityDensity.fabric.footprints.forEach((lot, index) => {
      out.push({ owner: `Generated building #${index}`, structure: true, height: lot.height, minX: lot.minX, maxX: lot.maxX, minZ: lot.minZ, maxZ: lot.maxZ });
    });
    this.cityDensity.fabric.stallBoxes.forEach((stall, index) => {
      out.push({ owner: `Roadside stall #${index}`, structure: false, height: 1.1, ...stall });
    });
    // The suya drum and its board by the kerb, turned along the road
    out.push({ owner: 'Suya grill', structure: false, height: 1, minX: SUYA_STAND.x - 0.28, maxX: SUYA_STAND.x + 0.28, minZ: SUYA_STAND.z - 0.6, maxZ: SUYA_STAND.z + 1.1 });
    // The stadium, the port and the airport say for themselves what they put on the ground
    out.push(...this.landmarks.obstructions());
    out.push(...this.expressway.obstructions);
    for (const quarter of this.quarters()) out.push(...quarter.obstructions);
    for (const source of this.builtByPlayers) out.push(...source());
    return out;
  }

  /** The street lamps: thin, so the plan leaves them out, but nobody walks through one */
  public streetLamps(): Array<Obstruction & { pole: true }> {
    return this.cityDensity.fabric.poles.map((pole, index) => ({ owner: `Street lamp #${index}`, structure: false, height: 6.4, pole: true as const, minX: pole.x - 0.08, maxX: pole.x + 0.08, minZ: pole.z - 0.08, maxZ: pole.z + 0.08 }));
  }

  /** What the plan is checked against: the streets, what stands in the city, and the doors people must reach. */
  public planInput(extra: Obstruction[] = []): PlanInput {
    const doors: PlanInput['doors'] = this.buildings.placeDoors.map((door) => ({ name: `Door of ${door.buildingId}`, x: door.outside.x, z: door.outside.z }));
    for (const destination of DestinationRegistry.getInstance().getAll()) {
      if (destination.city !== 'lagos') continue;
      doors.push({ name: destination.name, x: destination.streetPosition.x, z: destination.streetPosition.z });
    }
    doors.push(...this.landmarks.doors());
    return {
      zones: lagosZones(),
      obstructions: [...this.standingOnTheGround(), ...extra],
      doors,
      start: { x: 10, z: 0 },
      roadGaps: this.cityDensity.fabric.roadGaps,
    };
  }

  /** Checks the whole of Lagos against the city plan. An empty list is a clean bill. */
  public validateCityPlan(extra: Obstruction[] = []): Violation[] {
    return validatePlan(this.planInput(extra));
  }

  private createGround(): void {
    // Large terrain base covering broad st and all expanded districts
    const groundGeo = new THREE.PlaneGeometry(320, 320);
    const groundMat = this.createUrbanGroundMaterial();
    this.groundMesh = new THREE.Mesh(groundGeo, groundMat);
    this.groundMesh.rotation.x = -Math.PI / 2;
    this.groundMesh.position.y = 0;
    this.groundMesh.receiveShadow = true;
    this.scene.add(this.groundMesh);
  }

  /**
   * Lagos Island is built-up edge to edge: the terrain between plots is worn concrete
   * and packed laterite, not lawn.
   */
  private createUrbanGroundMaterial(): THREE.MeshStandardMaterial {
    const S = 256;
    const canvas = document.createElement('canvas');
    canvas.width = S;
    canvas.height = S;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#9b8f80';
    ctx.fillRect(0, 0, S, S);

    // Deterministic speckle: laterite dust, oil stains and patched concrete
    let seed = 1337;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const tones = ['#a8876a', '#8a8177', '#b09a82', '#7d766c', '#a39582'];
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = tones[Math.floor(rand() * tones.length)];
      ctx.globalAlpha = 0.12 + rand() * 0.2;
      const r = 2 + rand() * 14;
      ctx.fillRect(rand() * S, rand() * S, r, r * (0.5 + rand()));
    }
    ctx.globalAlpha = 1;

    const map = new THREE.CanvasTexture(canvas);
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(36, 36);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;

    const ground = new THREE.MeshStandardMaterial({ map, roughness: 0.97, metalness: 0 });
    ground.name = 'open ground';
    return ground;
  }

  /**
   * Brings what stands still in Lagos into view for the map (ground, roads, buildings,
   * landmarks), or puts it away again. People and traffic stay out of it.
   */
  public showCityUnderMap(on: boolean, cityId: string = this.cityManager.currentCityId): void {
    this.cityManager.show(on ? cityId : null, false);
    if (on && cityId === 'lagos') this.districts.showAllZones();
    this.routeLine.group.visible = on && this.routeLine.points.length > 0;
    this.skyEnvironment.mapView = on;
    if (on && this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.density = 0;
    }
  }

  /** Draws the way to a place on the map of the real city (its first point is where it starts), or takes it away. */
  public showRoute(points: WayPoint[] | null): void {
    this.routeLine.set(points);
    this.routeLine.group.visible = this.routeLine.points.length > 0 && this.worldMap.showingRealWorld;
  }

  /**
   * Shows the street of the city the player is in, or puts every street away (indoors, on a
   * journey, behind the map). It used to show Lagos whatever city the player was in.
   */
  /** How big what carries the player is (a paid ride along the streets), for the traffic to keep clear of */
  public carried: { w: number; l: number } | null = null;

  public setStreetModeVisibility(visible: boolean): void {
    this.cityManager.show(visible ? this.cityManager.currentCityId : null, true);
  }

  public getDistrictAtPosition(pos: THREE.Vector3): { name: string; sub: string } {
    // If player is inside a simulated 3-Tier Interior, display that interior's name
    if (this.interiorManager.isPlayerInside() && this.interiorManager.currentInterior) {
      const cur = this.interiorManager.currentInterior;
      return {
        name: cur.name,
        sub: `${cur.openAir ? 'Outdoors' : 'Interior'} • ${cur.districtName}`,
      };
    }
    return this.placeNameAt(pos);
  }

  /** What a spot out of doors in the city is called, wherever the player is */
  public placeNameAt(pos: THREE.Vector3, city = this.cityManager.currentCityId): { name: string; sub: string } {
    // Abuja: the avenue or street the player is on, and the district round it
    if (city === 'abuja') return abujaWhere(pos.x, pos.z);

    // Port Harcourt: its own districts, never Lagos's (the loaded map data may be another city's)
    if (city === 'port_harcourt') return phWhere(pos.x, pos.z);
    if (city !== 'lagos') {
      this.expressway.skyline.group.visible = false;
      return { name: city.charAt(0).toUpperCase() + city.slice(1), sub: 'City centre' };
    }

    if (inWest(pos.x, pos.z)) return { name: westArea(pos.z).name, sub: streetNear(WEST_ROADS[westLengthOf(pos.z)], pos.x, pos.z, 30)?.name ?? WEST_ROADS[westLengthOf(pos.z)][0].name };
    if (streetNear([EKO_ROAD], pos.x, pos.z)) return { name: EKO_ROAD.name, sub: 'Lagos Harbour' };
    if (inLekki(pos.x, pos.z)) return { name: areaAt(pos.x).name, sub: streetNear(LEKKI_ROADS[lengthOf(pos.x)], pos.x, pos.z, 30)?.name ?? LEKKI.name };
    if (streetNear([LEKKI_LINK], pos.x, pos.z)) return { name: LEKKI_LINK.name, sub: 'Lagos Lagoon' };
    // East of the island: Ikoyi by the street they are on, and Banana Island by its close
    const east = inIkoyi(pos.x, pos.z);
    if (east === 'banana') {
      const road = estateRoads().find((r) => pos.x > r.minX - 16 && pos.x < r.maxX + 16 && pos.z > r.minZ - 16 && pos.z < r.maxZ + 16 && !r.id.startsWith('estate:avenue'));
      return { name: 'Banana Island', sub: streetNear(IKOYI_ROADS, pos.x, pos.z, 30)?.name ?? road?.street ?? 'Banana Island Avenue' };
    }
    if (east === 'ikoyi') return { name: 'Ikoyi', sub: streetNear(IKOYI_ROADS, pos.x, pos.z, 45)?.name ?? 'Off Bourdillon Road' };

    // North of the island's last buildings: the expressway, over the lagoon to the mainland
    if (pos.z < -165) {
      if (pos.z < EXPRESS.lagoonFrom) {
        // On the mainland: by the area, and the street in it
        const street = SIDE_ROADS.find((r) => Math.sign(pos.x) === r.side && Math.abs(pos.x) > EXPRESS.half + EXPRESS.walk && Math.abs(pos.z - r.z) < r.half + 22);
        if (street) return { name: street.area, sub: street.name };
        if (pos.x < -EXPRESS.half - EXPRESS.walk && Math.abs(pos.z - STADIUM_AT.z) < 30) return { name: 'Surulere', sub: 'National Stadium' };
        const area = mainlandArea(metresUp(pos.z));
        return { name: area.name, sub: pos.z < EXPRESS.ring.z + 150 ? 'The roundabout' : 'Ikorodu Road' };
      }
      const stretch = pos.z > EXPRESS.lagoonTo ? 'Island approach' : 'Bridge over the lagoon';
      return { name: 'Third Mainland Expressway', sub: stretch };
    }

    // Over the creek: the bridge, then Victoria Island and Eko Atlantic, by the street they are on
    if (inTheSouth(pos.z) && (Math.abs(pos.x) < 14 || pos.z > CREEK_BRIDGE.shoreNorth)) {
      if (pos.z < CREEK_BRIDGE.shoreSouth) return { name: Math.abs(pos.x - FALOMO_BRIDGE.x) < 20 ? FALOMO_BRIDGE.name : CREEK_BRIDGE.name, sub: 'Five Cowries Creek' };
      const street = southStreet(pos.x, pos.z, 30);
      const eko = pos.z > SOUTH_LAND[1].minZ;
      return { name: eko ? 'Eko Atlantic' : 'Victoria Island', sub: street?.name ?? (eko ? 'By the ocean' : pos.z > 690 ? 'Ocean beach' : 'Off Adeola Odeku Street') };
    }

    // Broad Street and its pavements are Lagos Island from the bridge to Nnamdi Azikiwe Street,
    // whatever box on the map lies over that stretch of it
    if (Math.abs(pos.x) <= MAIN_CORRIDOR_HALF + 2) return { name: 'Lagos Island', sub: pos.z < MAIN_ROAD.zMin ? 'Nnamdi Azikiwe Street' : 'Broad Street' };

    // Lagos districts, asked of Lagos by name
    const district = this.dataManager.districtIn('lagos', pos);
    if (district) {
      return { name: district.name, sub: district.subtitle };
    }

    return { name: 'Lagos Island', sub: 'Broad Street' };
  }

  public update(delta: number, keys: Record<string, boolean> = {}, playerPos?: THREE.Vector3, player?: any): void {
    // Vehicles parked in another city are drawn exactly when that city is
    for (const [city, holder] of this.vehicleHolders) {
      const group = city === 'abuja' ? this.cityManager.abujaCity?.group : this.cityManager.portHarcourtCity?.group;
      holder.visible = !!group?.visible;
    }
    // Update Atmospheric Sky, Sun shadow camera follow & Time-of-Day (rooms keep their lights on)
    // Open-air places (beach, park) keep outdoor sky — not room fill lighting
    const inside = this.interiorManager.isPlayerInside() && !this.interiorManager.isOpenAir();
    this.skyEnvironment.indoors = inside;
    // Residences skip the forced hemi≥1.55 / exposure≥1.08 fill; bank/airport/school keep it
    this.skyEnvironment.indoorResidence = inside
      && this.interiorManager.currentInterior?.type === 'residence';
    this.skyEnvironment.roomLight = this.interiorManager.roomLight;
    this.skyEnvironment.update(delta, playerPos);
    // Continuous dusk→dawn street lamps + window glow (sells night immersion without PointLights)
    this.roads.setLampIntensityForHour(this.skyEnvironment.currentHour);
    const hour = this.skyEnvironment.currentHour;
    castPeopleFrom(this.sunLight, inside ? 0 : THREE.MathUtils.clamp(Math.min(hour - 6.3, 18.7 - hour) / 0.8, 0, 1), this.realStreet.renderer.shadowMap.enabled);
    if (this.wantsStreet && this.roads.group.visible) {
      const fetchIt = this.wantsStreet;
      this.wantsStreet = null;
      fetchIt();
    }
    if (!inside && this.roads.group.visible) this.realStreet.update(this.sunLight, hour, this.worldMap.showingRealWorld ? new THREE.Vector3(this.worldMap.focus.x, 0, this.worldMap.focus.z) : playerPos);
    else leaveTheStreet();
    if (!inside && playerPos) this.roadSigns.update(delta, playerPos);
    // On the real street the air is as hazy as it is there, and what lies past its ends is seen through it
    const near = this.realStreet.ready && this.realStreet.group.visible && playerPos && !inside
      ? 1 - THREE.MathUtils.smoothstep(Math.max(Math.abs(playerPos.x) - 14, STRETCH.from - playerPos.z, playerPos.z - STRETCH.to), 0, 45)
      : 0;
    this.skyEnvironment.streetHaze = near;
    this.atmosphere.dustShare = 1 - 0.85 * near;
    MaterialLibrary.getInstance().setWindowGlowForHour(this.skyEnvironment.currentHour);

    // Keep live player coordinate synced in WorldDataManager
    if (playerPos) {
      this.dataManager.updatePlayerPosition(playerPos);
    }

    // If player is inside an interior, only update the active interior simulation
    if (this.interiorManager.isPlayerInside()) {
      this.expressway.skyline.group.visible = false;
      this.interiorManager.update(delta, player);
      // The city carries on while the player is indoors: the match on the television is the one at the stadium
      this.landmarks.update(delta, this.skyEnvironment.currentHour, playerPos);
      return;
    }

    // If World Map mode is currently active, update dedicated WorldMap presentations
    if (this.worldMap.isActive) {
      this.expressway.skyline.group.visible = false;
      this.worldMap.update(delta);
      // Seen on the map too: the match goes on and the aircraft comes and goes
      if (this.worldMap.showingRealWorld) this.landmarks.update(delta, this.skyEnvironment.currentHour, playerPos);
      // And the expressway under the map, wherever it has been moved to
      if (this.worldMap.showingRealWorld) { this.expressway.update(this.worldMap.focus); for (const q of this.quarters()) q.update(this.worldMap.focus); this.lekki.update(this.worldMap.focus); this.west.update(this.worldMap.focus); }
      return;
    }

    // Abuja and Port Harcourt: their own streets' traffic and people; Lagos's systems wait
    const city = this.cityManager.currentCityId;
    if (city !== 'lagos') {
      this.cityManager.update(delta, playerPos);
      // The vehicles parked here are driven here like anywhere else
      this.vehicles.updateDrivables(delta, keys, playerPos, city);
      const life = this.cityManager.lifeHere();
      if (life) {
        const driven = player?.isDriving ? player.currentVehicle : null;
        const size = driven ? outlineOf(driven.mesh) : null;
        life.update(delta, playerPos, this.frustumNow(), this.skyEnvironment.currentHour + 24 * this.skyEnvironment.day, { halfWidth: size ? size.w / 2 : 0.35, halfLength: size ? size.l / 2 : 1.4, yaw: driven?.mesh.rotation.y ?? 0 }, this.cityPopulation.avoid);
      }
      this.weather.update(delta, playerPos);
      CityPopulation.weather = this.weather.currentWeather;
      // NEPA's plan for the area the player is in
      LagosStreetLifeSystem.getInstance().update(delta, this.skyEnvironment.currentPeriod);
      return;
    }

    // Update vehicle movements & drivable controls with distance culling
    this.vehicles.update(delta, keys, playerPos, this.cityManager.currentCityId);

    const frustum = this.frustumNow();

    // The street is as busy as the hour: full by day, thin in the evening, nearly empty in the small hours
    const abroad = shareAbroad(this.skyEnvironment.currentHour) * this.calm;
    this.trafficSpawner.abroad = abroad;
    this.trafficSpawner.setHour(this.skyEnvironment.currentHour);
    this.cityPopulation.abroad = abroad;
    this.cityPopulation.setClock(this.skyEnvironment.currentHour, this.skyEnvironment.day, delta);

    // Update instanced go-slow traffic: drivers keep clear of the player, as big as they are on the road
    const driven = player?.isDriving ? player.currentVehicle : null;
    const size = driven ? outlineOf(driven.mesh) : this.carried;
    this.trafficSpawner.playerHalfWidth = size ? size.w / 2 : 0.35;
    this.trafficSpawner.playerHalfLength = size ? size.l / 2 : 1.4;
    this.trafficSpawner.playerYaw = driven?.mesh.rotation.y ?? 0;
    this.december.update(delta);
    this.trafficSpawner.update(delta, playerPos, frustum);
    if (playerPos) {
      this.expressway.update(playerPos);
      for (const quarter of this.quarters()) quarter.update(playerPos);
      this.lekki.update(playerPos);
      this.west.update(playerPos);
    }
    // The haze on the horizon and the sky on the water are the colour of the hour
    if (playerPos && this.scene.fog) {
      const haze = (this.scene.fog as THREE.FogExp2).color;
      const sky = this.expressway.skyline;
      // (from the harbour's edge west, Apapa and Surulere go on past what is drawn)
      const west = playerPos.x < -125;
      const south = playerPos.z > CREEK_BRIDGE.from && !west;
      sky.group.visible = south || west || playerPos.z < -172;
      const water = skyOnWater();
      if (south) sky.overWater(water);
      else if (sky.group.visible) sky.update(west && playerPos.x > -1100 ? 0 : playerPos.z, haze, water);
    }

    // Update ambient NPC walking & animations
    this.npcs.update(delta, playerPos);

    // Update high-density proximity population
    this.cityPopulation.update(delta, playerPos, frustum);
    if (playerPos && frustum && this.cityPopulation.group.visible) {
      this.streetAnimals.lookAt(playerPos);
      this.streetAnimals.update(delta, this.cityPopulation, {
        player: playerPos, driving: !!player?.isDriving, hour: this.skyEnvironment.currentHour, raining: this.weather.curRainIntensity > 0.15,
        frustum, camera: BakedPeople.eye, leafy: playerPos.x > 120 || playerPos.z > 150, greens: this.realStreet.greens,
      });
    }

    // Update building animations (e.g. compound gate)
    this.buildings.update(delta);

    // Update expanded districts (distance culling, ocean waves, smoke particles)
    this.districts.update(delta, playerPos, this.districtDrawDistance, this.smokeEvery);

    // The match at the stadium, the cranes at the port, the aircraft at the airport
    this.landmarks.update(delta, this.skyEnvironment.currentHour, playerPos);


    // Update weather effects (rain particles, lighting, thunder)
    this.weather.update(delta, playerPos);
    CityPopulation.weather = this.weather.currentWeather;

    // Update atmosphere effects (Harmattan dust, smoke, puddles)
    this.atmosphere.updateEvery = this.smokeEvery;
    this.atmosphere.update(delta, playerPos);

    // Update living street life (NEPA blackout cycles & street triggers)
    LagosStreetLifeSystem.getInstance().update(delta, this.skyEnvironment.currentPeriod);

    // Animate and fade out street property beacon
    if (this.propertyBeacon && this.propertyBeaconTimer > 0) {
      this.propertyBeaconTimer -= delta;
      const ring = this.propertyBeacon.children[1] as THREE.Mesh;
      if (ring) {
        ring.rotation.z += delta * 2;
        const scale = 1 + Math.sin(this.propertyBeaconTimer * 4) * 0.2;
        ring.scale.set(scale, scale, 1);
      }
      if (this.propertyBeaconTimer <= 0) {
        this.scene.remove(this.propertyBeacon);
        this.propertyBeacon = null;
      }
    }

    // Update city manager
    this.cityManager.update(delta, playerPos);

    // Update 3D simulated interiors (fans, smoke, NPCs)
    this.interiorManager.update(delta);
  }

  /** What the camera sees this frame, for drawing only what is in view */
  private frustumNow(): THREE.Frustum | undefined {
    if (!this.viewCamera) return undefined;
    this.viewMatrix.multiplyMatrices(this.viewCamera.projectionMatrix, this.viewCamera.matrixWorldInverse);
    return this.viewFrustum.setFromProjectionMatrix(this.viewMatrix);
  }

  // Temporary Street Highlight Beacon for Property Navigation
  private propertyBeacon: THREE.Group | null = null;
  private propertyBeaconTimer: number = 0;

  public highlightStreetProperty(pos: { x: number; y: number; z: number } | THREE.Vector3, name: string): void {
    if (this.propertyBeacon) {
      this.scene.remove(this.propertyBeacon);
      this.propertyBeacon = null;
    }

    const beacon = new THREE.Group();
    beacon.position.set(pos.x, 0, pos.z);

    // Glowing column
    const cylinderGeo = new THREE.CylinderGeometry(0.8, 1.2, 14, 16);
    const cylinderMat = new THREE.MeshBasicMaterial({
      color: 0x22c55e,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
    });
    const cylinder = new THREE.Mesh(cylinderGeo, cylinderMat);
    cylinder.position.y = 7;
    beacon.add(cylinder);

    // Expanding ground ring
    const ringGeo = new THREE.RingGeometry(2.0, 2.6, 24);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x4ade80,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.8,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.15;
    beacon.add(ring);

    // Floating text sprite banner
    const canvas = document.createElement('canvas');
    canvas.width = 300;
    canvas.height = 80;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.rect(6, 6, 288, 68);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#4ade80';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`📍 ${name.length > 18 ? name.slice(0, 17) + '…' : name}`, 150, 46);

    const texture = new THREE.CanvasTexture(canvas);
    const spriteMat = new THREE.SpriteMaterial({ map: texture, transparent: true });
    const sprite = new THREE.Sprite(spriteMat);
    sprite.scale.set(8, 2.2, 1);
    sprite.position.y = 14.5;
    beacon.add(sprite);

    this.scene.add(beacon);
    this.propertyBeacon = beacon;
    this.propertyBeaconTimer = 8.0; // Show for 8 seconds
  }
}

