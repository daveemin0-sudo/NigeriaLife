import * as THREE from 'three';
import { signBoard, type Builder } from '../kit/ArchKit';
import { palm } from '../landmarks/GrandTerminal';
import { SignSheet, GADGET_SHOPS } from '../kit/SignSheet';
import { ROW, TRADES, lightLadipo, standLadipo, type Put } from '../kit/LadipoShops';
import { openGround } from '../../materials/OpenGround';
import { asphalt, bayRow, lamps, palms, parkedCars, bayFootprint, pylon, canopy, lettering, tower, block, type Bay } from './Facades';
import { duplex, plasticChair, table, toRoad, umbrella, windowRow } from './PlaceParts';
import { shadeTree } from '../kit/Trees';
import type { Card, PlaceShape } from './MorePlaces';
import { AIRPORT_ROAD_Z } from './layout';
import { sketch } from '../kit/Sketch';

/**
 * The places along Ikorodu Road in Ikeja, past where the expressway used to end: Computer
 * Village, the mall, the Allen Avenue lounge, Oshodi's interchange, LASUTH, Ladipo's auto
 * market, the GRA, a fast-food place, a mega-church, and the international airport with an
 * airliner on its stand. Each has an inside (see interiors/places).
 */

/** An airliner, nose toward +x, its fuselage centre at (x, z) */
export function airliner(b: Builder, x: number, z: number, livery = 0x0b7a43): void {
  const y = 4.2;
  b.tube(0xf8fafc, 2.1, 2.1, 30, x, y, z).tube(0xf8fafc, 2.1, 0.9, 6, x + 18, y - 0.2, z).tube(0xf8fafc, 0.7, 2.1, 7, x - 18.5, y + 0.4, z);
  b.box(0x0f172a, 1.6, 0.7, 2.6, x + 19.5, y + 0.7, z, { pitch: 0 });
  for (let i = 0; i < 20; i++) for (const side of [-1, 1]) b.box(0x1e293b, 0.5, 0.45, 0.05, x - 12 + i * 1.3, y + 0.5, z + side * 2.08);
  b.box(livery, 30, 0.35, 4.24, x, y - 0.6, z);
  for (const side of [-1, 1]) {
    b.box(0xe5e7eb, 7, 0.4, 15, x - 1, y - 1.3, z + side * 9, { yaw: side * 0.45 });
    b.tube(0xd4d4d8, 1.1, 1.0, 4.4, x + 2, y - 2.4, z + side * 6.5).cylinder(0x111827, 0.9, 0.1, x + 4.2, y - 2.4, z + side * 6.5, { pitch: Math.PI / 2 });
    b.box(0xe5e7eb, 3.4, 0.25, 6, x - 19, y + 1.4, z + side * 3.4, { yaw: side * 0.4 });
  }
  b.box(livery, 4.4, 6.5, 0.4, x - 19.5, y + 1.6, z, { pitch: 0 });
  b.cylinder(0xfacc15, 0.9, 0.1, x - 19.5, y + 5.2, z + 0.25, { pitch: Math.PI / 2, glow: true });
  for (const [dx, dz] of [[14, 0], [-2, 3], [-2, -3]]) b.cylinder(0x6b7280, 0.18, y - 2.2, x + dx, 0, z + dz).cylinder(0x111827, 0.6, 0.5, x + dx, 0, z + dz, { pitch: Math.PI / 2 });
}

/** The colours plastic chairs come in */
const q4 = (n: number): number => [0xe9ebee, 0xb3261e, 0x1f4fa3, 0x2f7a4b][Math.floor(n / 7) % 4];

export function buildIkejaPlace(k: PlaceShape): Card | null {
  const { b, place, faceX, s, depthMid, z0, group } = k;
  const along = place.length;
  const at = (x: number) => faceX + s * x;
  switch (place.id) {
    case 'computer-village': {
      // Otigba Street running in off Ikorodu Road under its arch: plazas three and four floors high
      // both sides, a shop on every metre of their fronts with its board over it, lit glass, the
      // umbrellas and tables of the repairers on the pavements, cars parked along the kerb, bunting
      // over the street; more plazas behind, their boards facing the road
      const L = place.length;
      const zc = place.z;
      const street = 4;
      const walk = 2.6;
      const sheet = new SignSheet();
      asphalt(b, at(0), at(place.depth - 2), zc - street, zc + street);
      for (const side of [-1, 1]) b.ground(0xa8a29e, place.depth - 2, walk, at((place.depth - 2) / 2), 0.03, zc + side * (street + walk / 2));
      const colours = [0xfde68a, 0xe2e8f0, 0xfecaca, 0xbfdbfe, 0xd9f99d, 0xfed7aa];
      let n = 0;
      for (const side of [-1, 1]) {
        for (let i = 0; i < 5; i++) {
          const d0 = 4 + i * 13;
          const floors = 3 + ((i + (side > 0 ? 1 : 0)) % 2);
          const h = floors * 3.5;
          const zf = zc + side * (street + walk);
          const depth = 13;
          block(b, { minX: Math.min(at(d0), at(d0 + 12)), maxX: Math.max(at(d0), at(d0 + 12)), minZ: Math.min(zf, zf + side * depth), maxZ: Math.max(zf, zf + side * depth) }, { dx: 0, dz: -side }, (i + side) % 3 ? 'commercial' : 'tenement', (i + side) % 3 ? 3 : 4, colours[(i + (side > 0 ? 2 : 0)) % colours.length], h);
          k.obstruct(Math.min(at(d0), at(d0 + 12)), Math.max(at(d0), at(d0 + 12)), Math.min(zf, zf + side * depth), Math.max(zf, zf + side * depth), h);
          const face = side > 0 ? Math.PI : 0;
          for (let j = 0; j < 4; j++) {
            const x = at(d0 + 1.5 + j * 3);
            // The board over each shop, out from the wall on its frame
            const [name, sub, bg] = GADGET_SHOPS[n++ % GADGET_SHOPS.length];
            sheet.add([name, sub], bg, '#ffffff', 2.8, 0.75, x, 3.6, zf - side * 0.75, face);
            b.box(0x2a2e35, 2.86, 0.8, 0.12, x, 3.2, zf - side * 0.66, { solid: false });
            for (let f = 1; f < floors; f++) {
              if ((j + f + i) % 3 === 0) {
                const [n2, s2, bg2] = GADGET_SHOPS[(n + f * 5) % GADGET_SHOPS.length];
                sheet.add([n2, s2], bg2, '#ffffff', 2.6, 0.7, x, f * 3.5 + 2.9, zf - side * 0.75, face);
                b.box(0x2a2e35, 2.66, 0.74, 0.12, x, f * 3.5 + 2.53, zf - side * 0.66, { solid: false });
              }
            }
          }
        }
        // The plazas behind, facing the road with their boards
        const zb = zc + side * (street + walk + 15);
        const back = side > 0 ? zc + L / 2 - 1 : zc - L / 2 + 1;
        const bd = Math.abs(back - zb);
        if (bd > 6) {
          block(b, { minX: Math.min(at(4), at(26)), maxX: Math.max(at(4), at(26)), minZ: Math.min(zb, back), maxZ: Math.max(zb, back) }, { dx: -s, dz: 0 }, 'commercial', 5, 0xe7e5e4, 15);
          k.obstruct(Math.min(at(4), at(26)), Math.max(at(4), at(26)), Math.min(zb, back), Math.max(zb, back), 14);
          for (let r = 0; r < 3; r++) for (let j = 0; j < Math.floor(bd / 3.4); j++) {
            const [nm, sb, bg] = GADGET_SHOPS[(r * 7 + j * 3 + (side > 0 ? 5 : 0)) % GADGET_SHOPS.length];
            sheet.add([nm, sb], bg, '#ffffff', 3.0, 0.8, at(3.2), 3.6 + r * 3.6, Math.min(zb, back) + 1.7 + j * 3.4, s < 0 ? Math.PI / 2 : -Math.PI / 2);
          }
        }
        // Umbrellas and the repairers' tables along the pavement, cars along the kerb
        for (let d = 6; d < place.depth - 6; d += 7) {
          const z = zc + side * (street + 1.0);
          const hex = [0xb3261e, 0x1f4fa3, 0xd9a520, 0x2f7a4b][Math.floor(d / 7) % 4];
          umbrella(b, at(d), z, hex, d % 2 ? 0xf4f1ea : hex, 1.4, 2.25, 0.07);
          // The repairer's table: phones laid out in rows, a glass case, the chair behind
          table(b, at(d + 0.9), z, 1.4, 0.7);
          for (let q = 0; q < 10; q++) b.box(q % 3 ? 0x15181d : 0xd9dde1, 0.08, 0.012, 0.16, at(d + 0.4 + (q % 5) * 0.2), 0.86, z - 0.16 + Math.floor(q / 5) * 0.22, { solid: false });
          b.box(0x9db4bd, 0.4, 0.22, 0.4, at(d + 1.45), 0.86, z, { solid: false });
          plasticChair(b, at(d + 0.9), z + side * 0.85, side > 0 ? Math.PI : 0, q4(d));
        }
      }
      const kerbCars: Bay[] = [];
      for (let d = 10; d < place.depth - 8; d += 5.6) if ((Math.round(d) % 3) !== 1) kerbCars.push({ x: at(d), z: zc - street + 1.2, yaw: Math.PI / 2 });
      for (const c of kerbCars) { const f = bayFootprint(c); k.obstruct(f.minX, f.maxX, f.minZ, f.maxZ, 1.5); }
      const cars = parkedCars(kerbCars, 4320);
      if (cars) group.add(cars);
      // Bunting over the street
      for (let d = 12; d < place.depth - 4; d += 12) for (let i = 0; i < 9; i++) b.box([0xdc2626, 0xfacc15, 0x16a34a, 0x2563eb][i % 4], 0.05, 0.4, 0.5, at(d), 6.3 - Math.abs(i - 4) * 0.1, zc - street + 0.4 + i * (2 * street - 0.8) / 8, { solid: false });
      // The arch over the mouth of the street
      for (const side of [-1, 1]) k.obstruct(at(2) - 0.55, at(2) + 0.55, zc + side * 4.6 - 0.55, zc + side * 4.6 + 0.55, 8);
      if (!sketch.on) void standLadipo(group, [{ thing: 'gate', x: at(2), z: zc, yaw: Math.PI / 2 }]);
      for (const flip of [0, Math.PI]) sheet.add(['WELCOME TO COMPUTER VILLAGE', 'Otigba Street · Ikeja'], '#1d4ed8', '#ffffff', 8.8, 1.5, at(2) + (flip ? 0.4 : -0.4) * s, 7.62, zc, (flip ? Math.PI : 0) + (s < 0 ? Math.PI / 2 : -Math.PI / 2));
      const signs = sheet.build('otigba signs');
      if (signs) group.add(signs);
      return { name: 'Computer Village', category: 'Gadget market', description: 'Otigba Street, Ikeja: the biggest gadget market in Africa. Plazas of phones, laptops, earbuds and consoles, new and UK-used, and repairers at their tables on every pavement.' };
    }
    case 'ikeja-city-mall': {
      // The car park in front, five rows of bays and real cars in them; the mall behind it: a long
      // two-storey frontage of glass shopfronts, the tall glass atrium of the entrance with the name
      // on it, the supermarket at one end and the cinema at the other; a pylon by the road
      const L = place.length;
      const nose = (-s * Math.PI) / 2;
      asphalt(b, at(2), at(45), z0 + 2, z0 + L - 2);
      const bays: Bay[] = [];
      const rows: Array<[number, number]> = [[5, nose], [15.8, -nose], [20.6, nose], [31.4, -nose], [36.2, nose]];
      rows.forEach(([d, yaw], i) => bays.push(...bayRow(b, at(d), z0 + 17, z0 + L - 17, yaw, 0.72, 4440 + i)));
      for (const d of [10.4, 26, 41.5]) lamps(b, at(d), z0 + 20, z0 + L - 20, 16);
      for (const d of [10.4, 26]) for (let z = z0 + 20; z < z0 + L - 20; z += 8) b.ground(0xf8fafc, 0.4, 2, at(d), 0.03, z);
      palms(b, at(0.9), z0 + 18, z0 + L - 18, 8);
      pylon(b, group, at(1.2), z0 + 8, ['IKEJA CITY MALL', 'Eko Fresh · Cinema · Food court'], '#b91c1c', 11, 5);
      // The mall
      const bx = at(62);
      b.box(0xf1ece4, 32, 13, L - 8, bx, 0, place.z);
      b.box(0x5b8fc4, 0.1, 4.6, L - 12, at(45.95), 0.3, place.z, { solid: false, pane: true });
      for (let z = z0 + 6; z < z0 + L - 4; z += 6) b.box(0xe4ddcf, 0.6, 5.3, 0.9, at(45.9), 0, z, { solid: false });
      for (let z = z0 + 9; z < z0 + L - 4; z += 6) b.box(0xb9b0a0, 0.08, 5.6, 0.1, at(45.84), 7.1, z, { solid: false });
      b.box(0xb91c1c, 0.4, 1.4, L - 8, at(45.9), 5.4, place.z, { solid: false });
      b.box(0xe7e5e4, 0.5, 5.6, L - 8, at(46.1), 7.1, place.z, { solid: false });
      // The atrium of the entrance: a tall glass box standing out toward the car park, its canopy
      b.box(0x5b8fc4, 4, 17, 22, at(44), 0, place.z, { pane: true, solid: false });
      for (const z of [place.z - 10.9, place.z, place.z + 10.9]) b.box(0xf4f1ea, 4.3, 17.6, 0.5, at(44), 0, z, { solid: false });
      for (const y of [5.4, 11, 16.9]) b.box(0xf4f1ea, 4.4, 0.45, 22.3, at(44), y, place.z, { solid: false });
      canopy(b, at(40), place.z, 6, 14, 4.2, 0xb91c1c, true);
      // On the roof: chillers and tanks
      for (let i = 0; i < 6; i++) b.box(0x9ca3af, 2.4, 1.6, 2.4, at(66), 13, z0 + 14 + i * 13, { solid: false });
      lettering(group, at(41.9), 15.2, place.z, s, ['IKEJA CITY MALL'], 18, 2.4, '#b91c1c');
      lettering(group, at(45.6), 10.2, z0 + 18, s, ['EKO FRESH', 'Supermarket'], 12, 2.4, '#c8102e');
      lettering(group, at(45.6), 10.2, z0 + L - 18, s, ['EKO CINEMAS'], 11, 1.8, '#111827');
      k.obstruct(Math.min(at(46), at(78)), Math.max(at(46), at(78)), z0 + 4, z0 + L - 4, 13);
      k.obstruct(Math.min(at(42), at(46)), Math.max(at(42), at(46)), place.z - 11, place.z + 11, 17);
      for (const bay of bays) { const f = bayFootprint(bay); k.obstruct(f.minX, f.maxX, f.minZ, f.maxZ, 1.5); }
      const cars = parkedCars(bays, 4440);
      if (cars) group.add(cars);
      return { name: 'Ikeja City Mall', category: 'Mall', description: 'The mainland mall: Eko Fresh supermarket, a cinema, a food court and every kind of shop, with a car park that never empties.' };
    }
    case 'allen-lounge': {
      block(b, { minX: Math.min(faceX, faceX + s * place.depth), maxX: Math.max(faceX, faceX + s * place.depth), minZ: z0, maxZ: z0 + along }, { dx: -s, dz: 0 }, 'commercial', 3, 0x2a2530);
      // Neon along the front, a rope and carpet at the door
      b.box(0xdb2777, 0.07, 0.07, along - 2, faceX - s * 0.5, 6.7, place.z, { glow: true, solid: false }).box(0x22d3ee, 0.07, 0.07, along - 2, faceX - s * 0.5, 3.35, place.z, { glow: true, solid: false }).box(0x7a1f2b, 2, 0.03, 2, faceX - s * 1, 0.02, place.z, { solid: false });
      k.footprint(8);
      k.label('ALLEN LOUNGE', 'Allen Avenue · Afrobeats · Shisha', '#db2777', 4.5, 18);
      return { name: 'Allen Lounge', category: 'Lounge & club', description: 'Allen Avenue nights: Afrobeats loud, shisha, small chops and bottles, till the sun comes up.' };
    }
    case 'oshodi-interchange': {
      // The terminal: three storeys of glass between concrete decks, its white roof reaching out over the bays on
      // leaning columns; BRT buses drawn up at the islands under it
      const [w, L] = [place.depth - 16, along - 20];
      const mid = depthMid + s * 8;
      b.box(0xddd8cd, w - 0.6, 14, L - 0.6, mid, 0, place.z, { solid: false });
      for (let f = 0; f < 3; f++) {
        b.box(0x5b8fc4, w, 3.6, L, mid, f * 4.6 + 0.5, place.z, { solid: false, pane: true });
        b.box(0xe9e5dc, w + 1.4, 0.7, L + 1.4, mid, f * 4.6 + 4.1, place.z, { solid: false });
      }
      for (let z = place.z - L / 2; z <= place.z + L / 2 + 0.1; z += L / 10) b.box(0xe9e5dc, 0.7, 14, 0.7, at(15.9), 0, z, { solid: false });
      b.box(0xf4f1ea, place.depth + 1, 0.7, along - 8, depthMid + s * 0.5, 15, place.z, { solid: false, roll: s * 0.045 });
      for (let z = place.z - L / 2; z <= place.z + L / 2 + 0.1; z += L / 5) b.cylinder(0xb9bec4, 0.28, 14.4, at(3.5), 0, z, { sides: 12, topRadius: 0.4, solid: false });
      asphalt(b, at(0.5), at(15.5), z0 + 4, z0 + along - 4);
      for (let i = 0; i < 3; i++) {
        const z = z0 + 15 + i * 30;
        b.box(0xb9b3a6, 3, 0.22, 24, at(11), 0, z, { solid: false });
        for (let q = 0; q < 24; q += 2) b.box(q % 4 ? 0xe8c65a : 0x1b1e24, 0.1, 0.23, 2, at(9.5), 0, z - 11 + q, { solid: false });
        for (const dz of [-8, 0, 8]) { b.box(0x3f6f96, 0.5, 0.08, 2.4, at(11.4), 0.65, z + dz, { solid: false }); for (const e of [-1, 1]) b.box(0x4b5058, 0.4, 0.45, 0.06, at(11.4), 0.22, z + dz + e, { solid: false }); }
        lettering(group, at(9.6), 3.4, z, s, [['IKEJA', 'MILE 2', 'CMS'][i]], 3, 0.7, '#1d4ed8');
        for (const e of [-1, 1]) b.cylinder(0x6b7280, 0.05, 3.6, at(9.8), 0, z + e * 1.3, { sides: 6, solid: false });
      }
      k.obstruct(Math.min(at(16), at(place.depth)), Math.max(at(16), at(place.depth)), z0 + 10, z0 + along - 10, 16);
      k.label('OSHODI TRANSPORT INTERCHANGE', 'BRT · Danfo · Interstate buses', '#1d4ed8', 11, 22);
      return { name: 'Oshodi Transport Interchange', category: 'Bus terminal', description: 'Three terminals of buses to every part of Lagos and beyond. Buy a ticket and go.' };
    }
    case 'lasuth': {
      // A hospital campus behind its railings: the gate with the hospital's name, the A&E block with
      // its ambulance bay and ambulances, the main block six floors high with the red cross, the
      // car park, palms; a pylon by the road
      const L = place.length;
      asphalt(b, at(1.5), at(place.depth - 1), z0 + 1, z0 + L - 1);
      for (const [za, zb] of [[z0 + 1, place.z - 6], [place.z + 6, z0 + L - 1]] as const) {
        b.box(0xf8fafc, 0.5, 0.6, zb - za, at(1), 0, (za + zb) / 2);
        for (let z = za; z < zb; z += 0.4) b.box(0x15803d, 0.05, 1.6, 0.05, at(1), 0.6, z, { solid: false });
        k.obstruct(Math.min(at(0.7), at(1.3)), Math.max(at(0.7), at(1.3)), za, zb, 2.2);
      }
      for (const dz of [-6, 6]) b.box(0xf8fafc, 1, 4, 1, at(1), 0, place.z + dz);
      b.box(0x15803d, 1.1, 1.3, 13, at(1), 4, place.z, { solid: false });
      lettering(group, at(0.4), 4.65, place.z, s, ['LAGOS STATE UNIVERSITY TEACHING HOSPITAL'], 12.5, 1.1, '#15803d');
      // The A&E block and its bay
      b.box(0xf8fafc, 14, 7.2, 22, at(17), 0, z0 + 16);
      b.box(0xdc2626, 14.2, 0.8, 22.2, at(17), 6.4, z0 + 16, { solid: false });
      b.box(0x5b8fc4, 0.08, 2.6, 16, at(9.96), 0.4, z0 + 16, { solid: false, pane: true });
      windowRow(b, at(10), z0 + 16, toRoad(s), 21, 6, 2, 3.6, 1.7, 1.5, 0xf4f1ea, 1);
      k.obstruct(Math.min(at(10), at(24)), Math.max(at(10), at(24)), z0 + 5, z0 + 27, 7.2);
      canopy(b, at(8), z0 + 16, 4, 12, 3.6, 0xdc2626, true);
      lettering(group, at(9.9), 5.4, z0 + 16, s, ['EMERGENCY · A&E 24 HOURS'], 9, 0.9, '#dc2626');
      const amb = parkedCars([{ x: at(6.5), z: z0 + 12.5, yaw: Math.PI }, { x: at(6.5), z: z0 + 19.5, yaw: Math.PI }], 5001, ['van'], [0xf8fafc]);
      if (amb) group.add(amb);
      for (const z of [z0 + 12.5, z0 + 19.5]) { b.box(0xdc2626, 1.9, 0.25, 4.5, at(6.5), 1.05, z, { solid: false }); k.obstruct(Math.min(at(5.5), at(7.5)), Math.max(at(5.5), at(7.5)), z - 2.3, z + 2.3, 1.8); }
      // The main block: six floors, the red cross high on its face
      const top = tower(b, { x: at(41), z: place.z + 8, w: 20, d: 58, floors: 6, storey: 3.6, frame: 0xf8fafc, glass: 0x5b7fb8, band: 0x15803d, lit: 0.45, face: s < 0 ? 1 : -1 }, 5000);
      k.obstruct(Math.min(at(31), at(51)), Math.max(at(31), at(51)), place.z - 21, place.z + 37, top);
      b.box(0xdc2626, 0.2, 4, 1.4, at(30.8), top - 6, place.z + 8, { solid: false, glow: true }).box(0xdc2626, 0.2, 1.4, 4, at(30.8), top - 4.7, place.z + 8, { solid: false, glow: true });
      lettering(group, at(30.7), top - 1.2, place.z + 8, s, ['LASUTH'], 10, 1.6, '#15803d');
      // The car park, palms along the railings
      const bays: Bay[] = [];
      bays.push(...bayRow(b, at(12), place.z - 2, z0 + L - 4, (-s * Math.PI) / 2, 0.75, 5002));
      bays.push(...bayRow(b, at(22), place.z - 2, z0 + L - 4, (s * Math.PI) / 2, 0.75, 5003));
      for (const bay of bays) { const f = bayFootprint(bay); k.obstruct(f.minX, f.maxX, f.minZ, f.maxZ, 1.5); }
      const cars = parkedCars(bays, 5004);
      if (cars) group.add(cars);
      palms(b, at(2.2), place.z + 9, z0 + L - 4, 8);
      pylon(b, group, at(1.2), z0 + L - 3, ['LASUTH', 'A&E 24 hours · Clinics · Pharmacy'], '#15803d', 8, 4.2);
      return { name: 'LASUTH', category: 'Hospital', description: 'Lagos State University Teaching Hospital: A&E open day and night, clinics, the lab, the pharmacy and the wards.' };
    }
    case 'ladipo-auto': {
      // Ladipo: three lanes of black earth running in from the road under the market's gate, lockup shops shoulder
      // to shoulder down both sides of each, every one with its own trade out at the front; cars parked, cars
      // stripped to the shell on blocks, half a car just off the ship, an engine on a hoist, heaps of old tyres
      const sheet = new SignSheet();
      const zc = place.z;
      const bays: Bay[] = [];
      const puts: Put[] = [];
      const solid = (x: number, z: number, hx: number, hz: number, high: number) => k.obstruct(x - hx, x + hx, z - hz, z + hz, high);
      const LANE = 5.4;
      for (const [li, lane] of [zc - 30, zc, zc + 30].entries()) {
        for (const side of [-1, 1] as const) {
          for (let i = 0; i < 10; i++) {
            const trade = ROW[(i * 3 + li * 5 + (side > 0 ? 4 : 0)) % ROW.length];
            const boards = TRADES[trade];
            const [name, sub, colour] = boards[(i + li) % boards.length];
            const x = at(9 + i * 6);
            const yaw = side > 0 ? Math.PI : 0;
            puts.push({ thing: trade, x, z: lane + side * LANE, yaw });
            sheet.add([name, sub], colour, '#ffffff', 5.3, 0.72, x, 3.32, lane + side * (LANE - 1.74), yaw);
          }
          const [za, zb] = [lane + side * (LANE - 0.9), lane + side * (LANE + 6)];
          k.obstruct(Math.min(at(6), at(66)), Math.max(at(6), at(66)), Math.min(za, zb), Math.max(za, zb), 3.4);
        }
        // Down one edge of the lane: cars waiting for a part, and cars that were parts all along
        for (let n = 0; n < 7; n++) {
          const [x, z] = [at(10.5 + n * 8), lane - 2.9];
          const what = (n * 2 + li) % 7;
          if (what === 1 || what === 4) { puts.push({ thing: 'shell', x, z, yaw: Math.PI / 2, tint: [0xa8483c, 0x6f8fb4, 0xd8d2c6, 0x6f8a68, 0xc79a54][(n + li * 2) % 5] }); solid(x, z, 2.2, 0.95, 1.4); }
          else if (what === 2) { puts.push({ thing: 'hoist', x, z: z + 0.1, yaw: Math.PI / 2 }); solid(x, z + 0.1, 0.9, 1.35, 2.4); }
          else if (what === 6) { puts.push({ thing: 'halfcut', x, z, yaw: -s * Math.PI / 2 }); solid(x, z, 1.5, 0.95, 1.1); }
          else bays.push({ x, z, yaw: n % 2 ? Math.PI / 2 : -Math.PI / 2 });
        }
      }
      for (const c of bays) { const f = bayFootprint(c); k.obstruct(f.minX, f.maxX, f.minZ, f.maxZ, 1.5); }
      const cars = parkedCars(bays, 5350);
      if (cars) group.add(cars);
      // Painted on the end walls of the rows, for whoever passes on the road
      const WALLS: Array<[string, string, string, string]> = [['ENGINE & GEARBOX', 'Belgium · Cotonou · Japan', '#8f2418', '#f4e6b8'], ['WE BUY ACCIDENT CARS', 'Any condition · Cash', '#e7d9a2', '#1d1a17'], ['POST NO BILL', 'By order · Market union', '#b9ae98', '#7a1c14'], ['TYRES · RIMS · BATTERY', 'Inside, 3rd shop', '#1d4b7c', '#f2f2ea'], ['BRAKE PAD · PLUG · FILTER', 'Original only', '#2c5f3a', '#f5f0d8'], ['AC GAS · WIRING · SCAN', 'Ask of Baba', '#c9952b', '#201a12']];
      for (const [li, lane] of [zc - 30, zc, zc + 30].entries()) for (const [e, side] of [-1, 1].entries()) { const [name, sub, bg, ink] = WALLS[li * 2 + e]; sheet.add([name, sub], bg, ink, 4.6, 1.5, at(5.97), 1.75, lane + side * (LANE + 3.1), (s < 0 ? 1 : -1) * Math.PI / 2); }
      // Heaps of worn tyres by the road, half cars in a row beside them
      for (const e of [-1, 1]) {
        puts.push({ thing: 'heap', x: at(3.2), z: zc + e * 14.5, yaw: e }, { thing: 'heap', x: at(3.4), z: zc + e * 17.4, yaw: 2 + e });
        k.obstruct(Math.min(at(2), at(4.6)), Math.max(at(2), at(4.6)), zc + e * 16 - 2.9, zc + e * 16 + 2.9, 0.9);
      }
      for (let i = 0; i < 4; i++) { const z = zc - 41.5 + i * 2.1; puts.push({ thing: 'halfcut', x: at(3.4), z, yaw: -s * Math.PI / 2, tint: [0xffffff, 0x9c3a30, 0x4d6f9e, 0x6d7270][i] }); solid(at(3), z, 1.5, 0.95, 1.1); }
      // The gate over the main lane
      puts.push({ thing: 'gate', x: at(2.5), z: zc, yaw: Math.PI / 2 });
      for (const v of [-4.6, 4.6]) solid(at(2.5), zc + v, 0.55, 0.55, 8);
      const earth = new THREE.Mesh(new THREE.PlaneGeometry(place.depth + 1.1, 92).rotateX(-Math.PI / 2), openGround('oily'));
      // (from the back of the pavement to past the last shops)
      earth.position.set(at((place.depth - 3.1) / 2), 0.02, zc);
      earth.name = 'open oily';
      earth.receiveShadow = true;
      earth.userData.surface = true;
      group.add(earth);
      if (!sketch.on) void standLadipo(group, puts);
      lightLadipo(group, puts, [-30, 0, 30].map((lane) => ({ minX: Math.min(at(3), at(69)), maxX: Math.max(at(3), at(69)), minZ: zc + lane - LANE, maxZ: zc + lane + LANE, y: 0.045 })));
      for (const flip of [0, Math.PI]) sheet.add(['LADIPO INTERNATIONAL AUTO SPARE PARTS MARKET', 'Mushin · Parts · Mechanics · Panel beaters'], '#7c2d12', '#ffffff', 8.6, 1.45, at(2.5) + (flip ? 0.4 : -0.4) * s, 7.62, zc, (flip ? Math.PI : 0) + (s < 0 ? Math.PI / 2 : -Math.PI / 2));
      const signs = sheet.build('ladipo signs');
      if (signs) group.add(signs);
      return { name: 'Ladipo Auto Market', category: 'Auto parts & mechanics', description: 'Mushin\'s great spare parts market: lanes of lockup shops full of tyres, engines and body parts, new and tokunbo, and mechanics who can fix anything. Drive your car in.' };
    }
    case 'ikeja-gra': {
      b.box(0xe7e5e4, 0.5, 3, along, at(1), 0, place.z).box(0x1f2937, 0.6, 2.6, 5, at(1), 0, place.z);
      for (let i = 0; i < 3; i++) duplex(b, at(18), z0 + 10 + i * 20, toRoad(s), [0xf3ead2, 0xf1efe8, 0xe6d3ae][i], [0x7d3b2a, null, 0x4b5058][i], i);
      for (const [d, z] of [[6, 4], [7, 21], [6, 39], [7, 57], [31, 20], [31, 40]] as const) shadeTree(b, at(d), z0 + z, 7.5, z);
      k.obstruct(Math.min(at(0.75), at(1.25)), Math.max(at(0.75), at(1.25)), z0, place.z - 2.5, 3);
      k.obstruct(Math.min(at(0.75), at(1.25)), Math.max(at(0.75), at(1.25)), place.z + 2.5, z0 + along, 3);
      k.label('IKEJA GRA', 'Government Reserved Area · Estate office', '#14532d', 3.2, 18);
      return { name: 'Ikeja GRA', category: 'Estate', description: 'Leafy streets of big houses behind walls. The estate office has houses to rent and buy.' };
    }
    case 'naija-fresh': {
      // A neighbourhood supermarket: glass front, a green fascia, trolleys by the door, a delivery van at the side
      b.box(0xf1f5f9, place.depth - 6, 7, along - 4, depthMid + s * 3, 0, place.z);
      b.box(0x16a34a, 0.3, 1.6, along - 3, at(6) - s * 0.15, 5.6, place.z);
      b.box(0x5b8fc4, 0.1, 4, along - 7, at(6) - s * 0.04, 0.3, place.z, { solid: false, pane: true });
      for (let z = z0 + 4; z <= z0 + along - 3; z += (along - 8) / 6) b.box(0xe4ddcf, 0.5, 5, 0.7, at(6) - s * 0.15, 0, z, { solid: false });
      // Trolleys pushed into each other by the door: wire baskets on wheels, their red handles
      for (let i = 0; i < 6; i++) {
        const z = place.z + 8 + i * 0.32;
        for (const e of [-1, 1]) b.box(0xaeb4ba, 0.03, 0.42, 0.8, at(3) + e * 0.28, 0.45, z, { solid: false });
        b.box(0xaeb4ba, 0.56, 0.03, 0.8, at(3), 0.45, z, { solid: false }).box(0xaeb4ba, 0.56, 0.4, 0.03, at(3), 0.47, z + 0.4, { solid: false }).box(0xb3261e, 0.6, 0.05, 0.05, at(3), 0.98, z - 0.45, { solid: false });
        for (const [dx, dz] of [[-0.25, -0.35], [0.25, -0.35], [-0.25, 0.35], [0.25, 0.35]]) b.box(0x6b7280, 0.03, 0.42, 0.03, at(3) + dx, 0.03, z + dz, { solid: false });
      }
      const van = parkedCars([{ x: at(3), z: z0 + 4, yaw: 0 }], 5500, ['van'], [0xf1efe8]);
      if (van) group.add(van);
      k.obstruct(Math.min(at(6), at(place.depth)), Math.max(at(6), at(place.depth)), z0 + 2, z0 + along - 2, 7);
      k.label('NAIJA FRESH SUPERMARKET', 'Groceries · Drinks · Household · Open 7 am to 10 pm', '#16a34a', 5.8, 22);
      return { name: 'Naija Fresh Supermarket', category: 'Supermarket', description: 'A neighbourhood supermarket on Ikorodu Road. Shop, or buy the business and run it: order the stock, lay out the shelves, stack them.' };
    }
    case 'chop-express': {
      // A fast-food restaurant set back behind its car park: a glass front in a red frame, the
      // yellow band and the name, seats outside under umbrellas, the drive-through lane round it
      const L = place.length;
      asphalt(b, at(1.5), at(place.depth - 1), z0 + 1, z0 + L - 1);
      b.box(0xdc2626, 18, 6, L - 10, at(29), 0, place.z);
      b.box(0xfacc15, 18.4, 0.9, L - 9.6, at(29), 6, place.z, { solid: false });
      b.box(0x5b8fc4, 0.08, 4.2, L - 16, at(19.95), 0.3, place.z, { solid: false, pane: true });
      for (let z = place.z - (L - 16) / 2; z <= place.z + (L - 16) / 2 + 0.01; z += 2.4) b.box(0xdc2626, 0.2, 4.5, 0.18, at(20), 0, z, { solid: false });
      k.obstruct(Math.min(at(20), at(38)), Math.max(at(20), at(38)), z0 + 5, z0 + L - 5, 6.9);
      lettering(group, at(19.85), 6.45, place.z, s, ['CHOP EXPRESS', 'Jollof · Chicken · Meat pie · Ice cream'], 14, 1.8, '#dc2626');
      canopy(b, at(18), place.z, 3, 10, 3.4, 0xfacc15, false);
      // Seats outside under red umbrellas
      for (const dz of [-8, -4, 4, 8]) {
        b.cylinder(0xe9ebee, 0.5, 0.05, at(16), 0.72, place.z + dz, { sides: 16, solid: false });
        umbrella(b, at(16), place.z + dz, 0xb3261e, 0xf4f1ea, 1.4, 2.4);
        for (const e of [-1, 1]) plasticChair(b, at(16), place.z + dz + e * 0.85, e > 0 ? Math.PI : 0, 0xb3261e);
        k.obstruct(Math.min(at(15.5), at(16.5)), Math.max(at(15.5), at(16.5)), place.z + dz - 0.45, place.z + dz + 0.45, 0.8);
      }
      // The drive-through: its lane painted round the back, the window and the menu board
      b.ground(0xfacc15, 0.2, L - 6, at(39.5), 0.03, place.z);
      b.box(0x111827, 0.3, 2.2, 1.6, at(39), 0, z0 + 6, { solid: false, glow: true });
      lettering(group, at(38.8), 3.0, z0 + 6, s, ['DRIVE-THRU'], 3, 0.6, '#dc2626');
      // The car park in front, two rows, cars in them
      const bays: Bay[] = [];
      bays.push(...bayRow(b, at(5), z0 + 4, z0 + L - 4, (-s * Math.PI) / 2, 0.7, 5701), ...bayRow(b, at(11), z0 + 4, z0 + L - 4, (s * Math.PI) / 2, 0.6, 5702));
      for (const bay of bays) { const f = bayFootprint(bay); k.obstruct(f.minX, f.maxX, f.minZ, f.maxZ, 1.5); }
      const cars = parkedCars(bays, 5703);
      if (cars) group.add(cars);
      pylon(b, group, at(1.2), z0 + 3, ['CHOP EXPRESS', 'Open 7 am – midnight · Drive-thru'], '#dc2626', 9, 4.2);
      return { name: 'Chop Express', category: 'Fast food', description: 'Jollof and chicken, fried rice, meat pies and ice cream, fast. Eat in, sit outside, or take the drive-thru.' };
    }
    case 'faith-arena': {
      b.box(0xf5f5f4, place.depth - 10, 14, along - 10, depthMid + s * 5, 0, place.z);
      b.dome(0x8fa3ad, Math.min(place.depth, along) * 0.33, depthMid + s * 5, 14, place.z);
      // Tall fins round the hall with glass between them, the entrance under a deep canopy
      for (let z = z0 + 5; z <= z0 + along - 4.9; z += (along - 10) / 14) b.box(0xe4ddcf, 1.1, 14.6, 0.5, at(10) - s * 0.4, 0, z, { solid: false });
      b.box(0x5b8fc4, 0.1, 11, along - 11, at(10) - s * 0.04, 1.2, place.z, { solid: false, pane: true });
      b.box(0xf4f1ea, 7, 0.7, 24, at(7), 5.4, place.z, { solid: false });
      for (const dz of [-11, -4, 4, 11]) b.cylinder(0xf4f1ea, 0.4, 5.4, at(4.4), 0, place.z + dz, { sides: 16, solid: false });
      for (const dz of [-6, -2, 2, 6]) b.box(0x3a2214, 0.12, 3.4, 2.4, at(10) - s * 0.12, 0, place.z + dz, { solid: false });
      b.box(0xd4af37, 0.3, 6, 0.3, depthMid + s * 5, 14 + Math.min(place.depth, along) * 0.33, place.z, { solid: false }).box(0xd4af37, 0.3, 0.3, 3, depthMid + s * 5, 18 + Math.min(place.depth, along) * 0.33, place.z, { solid: false });
      b.box(0x6b7280, 9, 0.03, along, at(4.5), 0.02, place.z);
      k.obstruct(Math.min(at(10), at(place.depth)), Math.max(at(10), at(place.depth)), z0 + 5, z0 + along - 5, 14);
      k.label('FAITH ARENA', 'Sunday 7, 9 & 11 am · Night vigil Fridays', '#1e3a8a', 7.6, 20);
      return { name: 'Faith Arena', category: 'Church', description: 'A church the size of a stadium: a choir of hundreds, a band, and a pastor who preaches till the walls shake.' };
    }
    case 'mmia-terminal': {
      // The airport's gateway on the road: lawns and palms either side of the airport road, and a tall
      // sign at its mouth. The terminal itself (one building: departures, arrivals, everything) stands
      // up that road, its glass end and its great roof seen from here (see landmarks/GrandTerminal)
      const road = AIRPORT_ROAD_Z;
      for (const [from, to] of [[z0 + 2, road - 5], [road + 5, z0 + along - 2]]) b.ground(0x4d7c0f, 21, to - from, at(12.5), 0.012, (from + to) / 2);
      for (const z of [z0 + 10, z0 + 30, z0 + 50, z0 + 70, road - 10, road + 10, road + 25]) palm(b, at(4), z, 7, z);
      for (const z of [z0 + 20, z0 + 40, z0 + 60]) palm(b, at(16), z, 8, z * 0.7);
      // The sign: a dark slab, the name on both faces, and the airline's green along its edge
      b.box(0x0f172a, 1.2, 9, 8, at(3), 0, road - 7.5, { solid: true }).box(0x0b7a43, 1.3, 0.5, 8.1, at(3), 9, road - 7.5);
      for (const turn of sketch.on ? [] : [Math.PI / 2, -Math.PI / 2]) {
        const sign = signBoard(['MURTALA MUHAMMED', 'INTERNATIONAL AIRPORT', '✈  LOS  ·  Terminal ahead'], 7.4, 5.2, '#0f172a', '#facc15');
        sign.position.set(at(3) + Math.sin(turn) * 0.62, 5.6, road - 7.5);
        sign.rotation.y = turn;
        k.group.add(sign);
      }
      for (const z of [road - 13, road - 15, road - 17]) b.cylinder(0xe5e7eb, 0.07, 8, at(2), 0, z, { solid: true }).box(0x0b7a43, 0.04, 1, 0.5, at(2), 6.8, z + 0.27).box(0xffffff, 0.04, 1, 0.5, at(2), 6.8, z + 0.77).box(0x0b7a43, 0.04, 1, 0.5, at(2), 6.8, z + 1.27);
      k.label('MURTALA MUHAMMED INTERNATIONAL AIRPORT', 'The terminal is up the airport road · Departures · Arrivals', '#0b7a43', 9.6, 34);
      return { name: 'Murtala Muhammed International Airport', category: 'International airport', description: 'The airport of Lagos, one terminal: check-in, security, the café, the lounge, the gates and arrivals, all inside.' };
    }
  }
  return null;
}
