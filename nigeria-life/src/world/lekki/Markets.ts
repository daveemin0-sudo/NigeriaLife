import type { Rect } from '../plan/CityPlan.ts';
import { ROADSIDE } from '../expressway/layout.ts';
import { placeGround } from '../expressway/PlaceFrame.ts';
import { LEKKI, LEKKI_ROADS, LEKKI_SITES, isMain, lengthOf, midway } from './LekkiLayout.ts';

/**
 * The markets that spill onto the road to Epe: Ajah's above all, Sangotedo's, Awoyaya's, and a few tables at
 * Ikota, Bogije and Eleko. Plain figures, for the drawing (AreaLooks) and for the people who keep the stalls.
 */
export interface MarketSpot {
  x: number;
  z: number;
  /** The way it faces: 0 is +z */
  yaw: number;
  /** A trader's table under an umbrella, or a wooden shop, locked for now */
  kind: 'stall' | 'kiosk';
}

/** Where each is (by the street that comes in there), and how far along the road it goes either way */
const MARKETS: Array<[number, number]> = [[8900, 42], [10550, 118], [13020, 100], [16000, 92], [18300, 46], [20500, 46]];

const taken: Rect[] = [...ROADSIDE.filter((p) => p.at).map((p) => placeGround(p, 3)), ...LEKKI_SITES.map((r) => ({ minX: r.minX - 2, maxX: r.maxX + 2, minZ: r.minZ - 2, maxZ: r.maxZ + 2 }))];

export const MARKET_SPOTS: readonly MarketSpot[] = MARKETS.flatMap(([at, reach], m) => {
  const mid = midway(at);
  const out: MarketSpot[] = [];
  for (const s of [-1, 1] as const) for (let u = mid - reach, k = 0; u <= mid + reach; k++, u += 4.7 + ((k * 7 + m) % 4) * 0.7) {
    // Nobody on the corner of a side street, across its mouth or on somebody's ground
    if (LEKKI_ROADS[lengthOf(u)].some((r) => !isMain(r) && r.axis === 'z' && Math.abs(u - r.fixed) < r.halfRoad + r.walk + 5)) continue;
    const z = LEKKI.z + s * (LEKKI.half + LEKKI.walk + 2.3);
    if (taken.some((t) => u + 2 > t.minX && u - 2 < t.maxX && z + 1.6 > t.minZ && z - 1.6 < t.maxZ)) continue;
    out.push({ x: u, z, yaw: s > 0 ? Math.PI : 0, kind: (k + (s > 0 ? 1 : 0)) % 3 === 2 ? 'kiosk' : 'stall' });
  }
  return out;
});

/** Where whoever keeps a stall stands: behind the table, looking over it at the road */
export const MARKET_KEEPERS = MARKET_SPOTS.filter((s) => s.kind === 'stall').map((s) => ({ x: s.x + 0.15, z: s.z - Math.cos(s.yaw) * 0.85, yaw: s.yaw }));
