import * as THREE from 'three';
import type { OpeningHours } from '../destinations/Hours';
import type { Outfit } from '../graphics/HumanMeshBuilder';

export type GameLocationMode = 'street' | 'interior' | 'world-map';

export const RENDER_LAYERS = {
  DEFAULT: 0,
  STREET: 1,
  INTERIOR: 2,
  PLAYER: 3,
} as const;

export type BuildingTier = 
  | 'tier1_shell'      // Low-poly background facade (visual density, not enterable)
  | 'tier2_modular'    // Modular enterable template (residences, apartments, corner shops)
  | 'tier3_simulated'; // Handcrafted fully simulated destination (Hospital, Bank, Buka, Police)

export type InteriorType = 
  | 'hospital' 
  | 'bank' 
  | 'restaurant' 
  | 'police' 
  | 'residence' 
  | 'shop' 
  | 'office'
  | 'university'
  | 'airport'
  | 'club';

export interface InteriorActivityAction {
  id: string;
  label: string;
  description: string;
  cost?: number;
  rewardCash?: number;
  rewardEnergy?: number;
  rewardHealth?: number;
  rewardCred?: number;
  rewardKnowledge?: number;
  rewardSocial?: number;
  itemReward?: {
    id: string;
    name: string;
    category: 'food' | 'medicine' | 'document' | 'electronics' | 'luxury';
    icon: string;
    description: string;
    price: number;
    usable: boolean;
    energyRestore?: number;
  };
  dialogueResponse: string;
}

export interface InteriorStationDef {
  id: string;
  name: string;
  category: string;
  description: string;
  relativePosition: THREE.Vector3; // Relative to interior origin
  interactionRadius?: number;
  icon?: string;
  actions: InteriorActivityAction[];
}

export interface InteriorNPCDef {
  id: string;
  name: string;
  role: string;
  title: string;
  relativePosition: THREE.Vector3;
  rotationY: number;
  outfitColor: number;
  /** Stated outright where the name and role do not make it plain */
  gender?: 'male' | 'female';
  hairColor?: number;
  skinColor?: number;
  hasStethoscope?: boolean;
  hasPoliceCap?: boolean;
  hasChefHat?: boolean;
  hasTie?: boolean;
  /** What they have on, said outright */
  wear?: Outfit;
  /** Drawn with the lighter street model (a crowded place full of people) */
  light?: boolean;
  /** The name badge over the head: always shown (the default), or only when the player is close */
  badge?: 'always' | 'near';
  dialogueGreeting: string;
  actions: InteriorActivityAction[];
}

export interface InteriorRoomDef {
  id: string;
  name: string;
  size: { width: number; length: number; height: number };
  centerOffset: THREE.Vector3;
  floorColor: number;
  wallColor: number;
  hasCeiling?: boolean;
  ceilingColor?: number;
}

export interface InteriorDefinition {
  id: string;
  name: string;
  type: InteriorType;
  tier: BuildingTier;
  districtName: string;
  streetBuildingId: string;
  streetEntrance: THREE.Vector3;  // Position outside on the street
  streetExitRotation: number;    // Player heading when returning to street
  interiorOrigin: THREE.Vector3;  // Secluded world coordinates
  playerSpawnOffset: THREE.Vector3; // Where player lands inside
  exitDoorOffset: THREE.Vector3;  // Where the inside door object is located
  cameraOffset: THREE.Vector3;    // Camera viewing angle inside
  ambientLightColor: number;
  ambientLightIntensity: number;
  /** When it can be gone into. Left out, it never shuts. */
  hours?: OpeningHours;
  /**
   * Open-air place (beach, park, waterfront): no room shell, outdoor sky lighting,
   * not a boxed interior. Cutaway walls are not used.
   */
  openAir?: boolean;
  /** How bright its lamps are kept, when that changes with the hour (1 is a shop's) */
  lampsNow?: () => number;
  rooms: InteriorRoomDef[];
  stations: InteriorStationDef[];
  npcs: InteriorNPCDef[];
}
