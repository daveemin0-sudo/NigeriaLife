import { LEKKI, LEKKI_ROADS, LENGTH, LENGTHS, TOLL_X } from './LekkiLayout';

/** The poles stand along the back of the northern pavement, five to a length, clear of its corners: known without the rest, so that the wires go on into the next length */
export const POLES = 5;
export const poleAt = (i: number, k: number): number | null => {
  const x = LEKKI.from + i * LENGTH + ((k + 0.5) * LENGTH) / POLES;
  // (from the toll gate on, where the road is at its full width)
  if (i < 0 || i >= LENGTHS || x < TOLL_X + 40 || x > LEKKI.to - 60) return null;
  const corner = LEKKI_ROADS[i].find((r) => r.axis === 'z' && Math.abs(r.fixed - x) < r.halfRoad + r.walk + 1);
  return corner ? corner.fixed + (x < corner.fixed ? -1 : 1) * (corner.halfRoad + corner.walk + 1.5) : x;
};
/** Where along the road the poles of a length are */
export const polesOf = (i: number): number[] => Array.from({ length: POLES }, (_, k) => poleAt(i, k)).filter((x) => x !== null);
