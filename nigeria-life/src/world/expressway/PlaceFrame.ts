import { EXPRESS, ROADSIDE } from './layout';

/**
 * Where a roadside place really stands. Every place is drawn as if it stood on the long road
 * (its `side` of it, its middle at `z`, its front at the back of the pavement). One that belongs
 * in another part of Lagos has `at`: the middle of its front on the street it stands on, and
 * which way it lies from that street. It is then set down there whole, turned, never mirrored,
 * with its walls, its door and its card. Whoever needs to know where a place is asks here.
 */
export type RoadsidePlace = (typeof ROADSIDE)[number];

export interface PlaceFrame {
  /** A spot of the drawing, where it is in the world */
  point(x: number, z: number): { x: number; z: number };
  /** The same for a rectangle (only ever turned by quarters) */
  rect<R extends { minX: number; maxX: number; minZ: number; maxZ: number }>(r: R): R;
  /** How far the drawing is turned about the vertical, and where its origin goes */
  yaw: number;
  origin: { x: number; z: number };
}

/** From the middle of the long road to the back of its pavement */
const FRONT = EXPRESS.half + EXPRESS.walk;

const STAY: PlaceFrame = { point: (x, z) => ({ x, z }), rect: (r) => r, yaw: 0, origin: { x: 0, z: 0 } };

export function placeFrame(place: RoadsidePlace): PlaceFrame {
  const at = place.at;
  if (!at) return STAY;
  const s = place.side;
  // Turned so that what lay away from the long road lies away from this street
  const yaw = at.out === 's' ? (-s * Math.PI) / 2 : at.out === 'n' ? (s * Math.PI) / 2 : at.out === 'e' ? (s > 0 ? 0 : Math.PI) : s < 0 ? 0 : Math.PI;
  const c = Math.round(Math.cos(yaw));
  const n = Math.round(Math.sin(yaw));
  const turn = (x: number, z: number) => ({ x: x * c + z * n, z: -x * n + z * c });
  const from = turn(s * FRONT, place.z);
  const origin = { x: at.x - from.x, z: at.z - from.z };
  const point = (x: number, z: number) => {
    const p = turn(x, z);
    return { x: p.x + origin.x, z: p.z + origin.z };
  };
  return {
    point,
    rect: (r) => {
      const a = point(r.minX, r.minZ);
      const b = point(r.maxX, r.maxZ);
      return { ...r, minX: Math.min(a.x, b.x), maxX: Math.max(a.x, b.x), minZ: Math.min(a.z, b.z), maxZ: Math.max(a.z, b.z) };
    },
    yaw,
    origin,
  };
}

/** The places that stand along the long road itself */
export const onLongRoad = (): RoadsidePlace[] => ROADSIDE.filter((p) => !p.at);

/** Where somebody stands at a place's door, on its pavement */
export function placeDoor(place: RoadsidePlace): { x: number; z: number } {
  return placeFrame(place).point(place.side * (FRONT - 1), place.z);
}

/** The strip in front of a place's gate that cars cross: its pavement, and 4 m in */
export function placeMouth(place: RoadsidePlace): { minX: number; maxX: number; minZ: number; maxZ: number } {
  const x0 = place.side * (FRONT - EXPRESS.walk - 0.5);
  const x1 = place.side * (FRONT + 4);
  return placeFrame(place).rect({ minX: Math.min(x0, x1), maxX: Math.max(x0, x1), minZ: place.z - place.length / 2, maxZ: place.z + place.length / 2 });
}

/** The ground a place takes, from the back of the pavement */
export function placeGround(place: RoadsidePlace, front = 0): { minX: number; maxX: number; minZ: number; maxZ: number } {
  const x0 = place.side * (FRONT - front);
  const x1 = place.side * (FRONT + place.depth);
  return placeFrame(place).rect({ minX: Math.min(x0, x1), maxX: Math.max(x0, x1), minZ: place.z - place.length / 2, maxZ: place.z + place.length / 2 });
}
