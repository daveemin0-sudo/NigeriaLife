/**
 * Where the mainland's own places stand along Ikorodu Road, in their real order from the bridge: Yaba (the
 * university on the lagoon's side, the tech hub across the road), Surulere up Funsho Williams Avenue with the
 * stadium at its corner, the motor park at Jibowu, then Mushin, Oshodi, the airport, Ikeja and Agege (layout.ts).
 * Kept apart from the drawing so that the map, the phone, the jobs and the game server can know it.
 */

/** The gate of the University of Lagos, on the east side of the road; whoever goes in stands before it */
export const UNILAG_AT = { x: 21, z: -3385 };
export const UNILAG_DOOR = { x: 16.6, z: -3385 };
/** The middle of the CcHub's building on the west side, and the pavement before its door */
export const CCHUB_AT = { x: -23.2, z: -3580 };
export const CCHUB_DOOR = { x: -13.6, z: -3580 };
/** The stadium's centre spot: its gate is in the east stand, over a forecourt from the road */
export const STADIUM_AT = { x: -66, z: -3753 };
export const STADIUM_GATE = { x: STADIUM_AT.x + 30, z: STADIUM_AT.z - 10 };
/** The middle of the motor park's gate, on the east side */
export const JIBOWU_AT = { x: 20, z: -3805 };

/** The ground they take beside the road, for whatever else is built there to leave alone: the side of the road, the middle, how long along it, how deep */
export const MAINLAND_GROUNDS: Array<{ id: string; side: -1 | 1; z: number; length: number; depth: number }> = [
  { id: 'unilag', side: 1, z: UNILAG_AT.z, length: 26, depth: 48 },
  { id: 'cchub', side: -1, z: CCHUB_AT.z, length: 17, depth: 18 },
  { id: 'stadium', side: -1, z: STADIUM_AT.z, length: 46, depth: 82 },
  { id: 'jibowu-park', side: 1, z: JIBOWU_AT.z, length: 32, depth: 38 },
];

/** The areas along the road north of the lagoon, each from the last one's end to so many metres up it */
export const MAINLAND_AREAS: Array<{ id: string; name: string; to: number }> = [
  { id: 'mainland', name: 'Ebute Metta', to: 3240 },
  { id: 'yaba', name: 'Yaba', to: 3640 },
  { id: 'jibowu', name: 'Jibowu', to: 4000 },
  { id: 'mushin', name: 'Mushin', to: 4640 },
  { id: 'oshodi', name: 'Oshodi', to: 4955 },
  { id: 'airport', name: 'Airport Road', to: 5400 },
  { id: 'ikeja', name: 'Ikeja', to: 6500 },
  { id: 'agege', name: 'Agege', to: 7300 },
];
export const mainlandArea = (metres: number) => MAINLAND_AREAS.find((a) => metres < a.to) ?? MAINLAND_AREAS[MAINLAND_AREAS.length - 1];
