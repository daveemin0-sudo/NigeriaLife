/**
 * The things that are kept apart on purpose:
 *
 *   a PLOT is a parcel of land. It has a fixed place and boundary and never moves or changes shape;
 *   a BUILDING is a structure standing on a plot. It can be built, finished, pulled down and replaced;
 *   a LISTING is an owner offering one asset for sale at an asking price;
 *   a NEGOTIATION is one buyer and the seller exchanging offers on a listing;
 *   a SALE is the completed transfer of money and ownership, recorded once;
 *   a CONSTRUCTION PROJECT is a building on its way up.
 *
 * Ownership of everything that can be traded lives in one registry shared by every player in
 * this browser. A player's own saved game holds their money and nothing about who owns what.
 */

export type AssetKind = 'plot' | 'vehicle' | 'property' | 'business';

export interface AssetRef {
  kind: AssetKind;
  id: string;
}

export const assetKey = (asset: AssetRef) => `${asset.kind}:${asset.id}`;

/** Who owns an asset now, and everyone who has owned it. `null` is the state: land not yet sold to anyone. */
export interface Title {
  ownerId: string | null;
  history: Array<{
    at: number;
    from: string | null;
    to: string;
    price: number;
    saleId: string;
  }>;
}

export type ListingStatus = 'active' | 'pending' | 'sold' | 'withdrawn';

export interface Listing {
  id: string;
  asset: AssetRef;
  sellerId: string;
  askingPrice: number;
  description: string;
  status: ListingStatus;
  /** The negotiation that has been agreed and is waiting for the buyer's payment, while status is `pending` */
  pendingNegotiationId?: string;
  createdAt: number;
  updatedAt: number;
}

export type NegotiationStatus = 'open' | 'accepted' | 'completed' | 'rejected' | 'cancelled' | 'failed';

export interface OfferStep {
  by: 'buyer' | 'seller';
  action: 'offer' | 'counter' | 'accept' | 'reject' | 'cancel' | 'complete' | 'fail';
  amount: number;
  at: number;
  note?: string;
}

export interface Negotiation {
  id: string;
  listingId: string;
  asset: AssetRef;
  buyerId: string;
  sellerId: string;
  /** The price on the table */
  amount: number;
  /** Who has to answer it. Only they can accept. */
  awaiting: 'buyer' | 'seller';
  status: NegotiationStatus;
  history: OfferStep[];
  createdAt: number;
  updatedAt: number;
}

export interface Sale {
  id: string;
  asset: AssetRef;
  /** `null` for a first sale by the state */
  sellerId: string | null;
  buyerId: string;
  price: number;
  /** Taken from what the seller receives */
  fee: number;
  listingId?: string;
  negotiationId?: string;
  at: number;
}

/** Money the game owes a player, waiting for them to be in the game to receive it. Paid once. */
export interface Payout {
  id: string;
  toId: string;
  amount: number;
  reason: string;
  /** A sale's proceeds unless it says otherwise */
  kind?: 'sale' | 'rent';
  saleId?: string;
  createdAt: number;
  claimedAt?: number;
}

export type ConstructionStage = 'cleared' | 'foundation' | 'structure' | 'exterior' | 'finished';

export const STAGES: ConstructionStage[] = ['cleared', 'foundation', 'structure', 'exterior', 'finished'];

/** A building standing, or going up, on a plot. One per plot. It belongs to whoever owns the plot. */
export interface PlotBuilding {
  plotId: string;
  /** Which design, from the building catalogue */
  typeId: string;
  /** Where on the plot its centre is, in world metres */
  x: number;
  z: number;
  /** Quarter turns, 0 to 3 */
  turns: number;
  /** Who started it */
  builderId: string;
  cost: number;
  /** Game hours of work it takes. How much is done follows from when it started: see WorldClock. */
  hoursNeeded: number;
  startedAt: number;
  /** When its takings were last collected */
  collectedAt?: number;
}

/**
 * A finished building offered to let, or let, to another player. The tenant lives there (a
 * home) or runs it and keeps its takings (a business), and pays the owner by the week.
 */
export interface Tenancy {
  plotId: string;
  rentPerWeek: number;
  /** Nobody yet while this is empty: the building is to let */
  tenantId?: string;
  since?: number;
  /** Rent is paid up to this moment. After it, the tenancy is over. */
  paidUntil?: number;
  /** The owner has given notice: it runs out at `paidUntil` and cannot be renewed */
  ending?: boolean;
}

/** Where a vehicle stands. `map`: which layout of Lagos the spot is in (none: the first; see src/backend/LagosMoves.ts) */
export interface ParkedAt { x: number; z: number; yaw: number; city?: string; map?: number }

export interface VehicleRecord {
  id: string;
  /** Which model, from the vehicle catalogue */
  modelId: string;
  /** 0 to 100 */
  condition: number;
  /** Kilometres driven */
  mileage: number;
  plate: string;
  boughtNewAt: number;
  /** Where its owner last left it, and in which city (none: Lagos, as every vehicle was before cities were kept) */
  parkedAt?: ParkedAt;
  /** What is in its tank, 0 to 100 (none recorded: 85, as a new one comes) */
  fuel?: number;
  /** Work done on it at Ladipo: an engine tune (stage 0 to 3), performance tyres, a new colour */
  upgrades?: { engine?: number; tyres?: boolean; paint?: number };
  /** Crash damage not yet put right: how badly each face is hit (0 to 1), and the bonnet torn off (src/world/vehicles/CarDamage.ts) */
  damage?: CrashDamage;
}

/** What a car's crash damage comes to, kept with it from one session to the next */
export interface CrashDamage {
  front: number;
  rear: number;
  left: number;
  right: number;
  bonnetOff?: boolean;
}

/** How sound a car is after its crashes: 1 untouched, 0 a wreck (the same sum CarDamage keeps) */
export function crashHealth(d: CrashDamage): number {
  return Math.max(0, 1 - (d.front * 0.38 + d.rear * 0.22 + d.left * 0.2 + d.right * 0.2) - (d.bonnetOff ? 0.08 : 0));
}

export interface PlayerCard {
  id: string;
  name: string;
  seenAt: number;
}

export interface RegistryState {
  version: 1;
  /** Counter for ids made in this registry */
  serial: number;
  /** Goes up by one each time the registry is changed, so a newer copy can be told from an older one */
  rev?: number;
  players: Record<string, PlayerCard>;
  titles: Record<string, Title>;
  listings: Record<string, Listing>;
  negotiations: Record<string, Negotiation>;
  sales: Sale[];
  payouts: Record<string, Payout>;
  buildings: Record<string, PlotBuilding>;
  tenancies: Record<string, Tenancy>;
  vehicles: Record<string, VehicleRecord>;
  /** What has been added to a business its owner holds: the ids of the upgrades installed. They are sold with it. */
  fittings: Record<string, string[]>;
  /** Who holds office, who is standing, and the votes (see politics/Politics) */
  politics?: PoliticsState;
}

export type OfficeId = 'governor' | 'senator' | 'president';

export interface Politician {
  id: string;
  name: string;
  slogan: string;
  policy: string;
  votes: number;
}

export interface PoliticsState {
  /** The week of the election under way (weeks since 1 January 2026) */
  week: number;
  /** Who holds each office now, and since which week */
  holders: Partial<Record<OfficeId, Politician & { since: number }>>;
  /** Who is standing this week, by office, by player id */
  candidates: Partial<Record<OfficeId, Record<string, Politician>>>;
  /** Who has voted this week, by office: voter ids */
  voted: Partial<Record<OfficeId, string[]>>;
  /** The governor's commissioners: role and player */
  cabinet: Array<{ id: string; name: string; role: string }>;
  /** Weekly claims already taken (youth fund, commissioner's pay): key -> week */
  claims: Record<string, number>;
}

export const emptyRegistry = (): RegistryState => ({
  version: 1,
  serial: 0,
  players: {},
  titles: {},
  listings: {},
  negotiations: {},
  sales: [],
  payouts: {},
  buildings: {},
  tenancies: {},
  vehicles: {},
  fittings: {},
});

export interface Outcome {
  ok: boolean;
  /** Why not, in words the player can read */
  reason?: string;
  /** Not built: the omo-onile family's levy is asked first (src/realestate/Land.ts) */
  levy?: { amount: number; family: string; doubled: boolean };
}
