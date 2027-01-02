import { LEKKI, LEKKI_AREAS, midway } from './lekki/LekkiLayout';
import { MAINLAND_AREAS } from './mainland/MainlandLayout';
import { WEST, WEST_AREAS, WEST_LAND } from './west/WestLayout';

/** On the road to Epe, a little past where the side street near `x` comes in */
const onRoad = (x: number) => ({ x: midway(x) + 30, z: LEKKI.z });

/** An area of the mainland, half way up its stretch of the road */
function upTheRoad(id: string, icon: string): Array<{ id: string; name: string; icon: string; x: number; z: number }> {
  const i = MAINLAND_AREAS.findIndex((a) => a.id === id);
  if (i < 1) return [];
  return [{ id: `area-${id}`, name: MAINLAND_AREAS[i].name.replace(/ Road$/, ''), icon, x: 5, z: -(MAINLAND_AREAS[i - 1].to + MAINLAND_AREAS[i].to) / 2 }];
}

/**
 * The parts of Lagos a driver asks for by name, each at a spot on one of its streets: for "Where
 * to?" and for the green signs over the road, which work out from here which way each one lies.
 * `in`: how far it reaches (x from, x to, z from, z to), for not pointing to a place from inside it.
 */
export const LAGOS_AREAS: Array<{ id: string; name: string; icon: string; x: number; z: number; in?: [number, number, number, number] }> = [
  { id: 'area-broad-street', name: 'Broad Street', icon: '🏙️', x: 0, z: 20 },
  { id: 'area-victoria-island', name: 'Victoria Island', icon: '🏝️', x: 260, z: 470, in: [-130, 1080, 290, 735] },
  { id: 'area-eko-atlantic', name: 'Eko Atlantic', icon: '🌊', x: 200, z: 790, in: [-90, 440, 735, 900] },
  { id: 'area-ikoyi', name: 'Ikoyi', icon: '🌳', x: 480, z: -62, in: [180, 870, -600, 130] },
  { id: 'area-banana-island', name: 'Banana Island', icon: '🏡', x: 516, z: -800 },
  { id: 'area-lekki', name: 'Lekki Phase 1', icon: '🏘️', ...onRoad(1890), in: [1040, 3700, -290, 735] },
  { id: 'area-chevron', name: 'Chevron', icon: '🏢', ...onRoad(6700), in: [6600, 8050, -290, 735] },
  { id: 'area-ajah', name: 'Ajah', icon: '🛍️', ...onRoad(10270), in: [9900, 11300, -290, 735] },
  { id: 'area-sangotedo', name: 'Sangotedo', icon: '🏪', ...onRoad(13020), in: [12600, 14000, -290, 735] },
  { id: 'area-eleko', name: 'Eleko', icon: '🏖️', ...onRoad(20500), in: [20000, 21100, -290, 735] },
  { id: 'area-refinery', name: 'Dangote Refinery', icon: '🏭', x: LEKKI.to - 60, z: LEKKI.z },
  { id: 'area-apapa', name: 'Apapa', icon: '🚢', x: WEST.x, z: 120, in: [-1000, WEST_LAND.shore, -20, 270] },
  { id: 'area-surulere', name: 'Surulere', icon: '🏟️', x: WEST.x, z: -3300, in: [-1000, -40, -3857, -2900] },
  ...upTheRoad('yaba', '🎓'),
  ...upTheRoad('mushin', '🏘️'),
  ...upTheRoad('oshodi', '🚌'),
  ...upTheRoad('airport', '✈️'),
  ...upTheRoad('ikeja', '🏬'),
  ...upTheRoad('agege', '🍞'),
];

const named = (name: string) => LAGOS_AREAS.some((a) => a.name === name);

/** And every other area of Lagos, for finding it by name: too many for the signs over the road */
export const MORE_AREAS: Array<{ id: string; name: string; icon: string; x: number; z: number }> = [
  { id: 'area-lagos-island', name: 'Lagos Island', icon: '🏙️', x: 0, z: -40 },
  { id: 'area-makoko', name: 'Makoko', icon: '🛶', x: 5, z: -2625 },
  ...LEKKI_AREAS.map((a, i) => ({ id: `area-${a.id}`, name: a.name, icon: '🏘️', x: midway((a.from + (LEKKI_AREAS[i + 1]?.from ?? LEKKI.to)) / 2) + 30, z: LEKKI.z })),
  ...WEST_AREAS.map((a, i) => ({ id: `area-${a.id}`, name: a.name, icon: '🏘️', x: WEST.x, z: ((WEST_AREAS[i - 1]?.to ?? WEST.north) + a.to) / 2 })),
  ...MAINLAND_AREAS.flatMap((a) => upTheRoad(a.id, '🏘️')),
  { id: 'area-ebute-metta', name: 'Ebute Metta', icon: '🏘️', x: 5, z: -2950 },
].filter((a, i, all) => !named(a.name) && all.findIndex((o) => o.name === a.name) === i);

/** Doors on the street that can be gone to, by the id of the thing that is pressed there (not the people, the cars or the things inside homes) */
export const PLACE_DOORS = /^(quilox-club|lagos-bank|mama-put|beauty-salon|bet-shop|sabo-textiles|pharmacy|supermarket|victory-phones|barber-shop|fuel-station|mechanic|amala-shitta|roadside-|redline-.*-e$)/;
