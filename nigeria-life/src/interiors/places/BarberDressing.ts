import * as THREE from 'three';
import { dado } from '../real/Dado';
import type { Builder } from '../../world/kit/ArchKit';
import { board, footballScreen } from '../buka/BukaDressing';
import { buildRealFurniture } from '../../housing/real/RealFurniture';

/**
 * Lagos Barbers dressed as a Broad Street barbing salon is: a framed mirror before each chair, the hairstyles
 * poster and the price list on the back wall (the one the view looks at) under a red dado, football on the TV,
 * the UV steriliser glowing blue on the counter, towels over the chairs, hair on the floor under them,
 * newspapers on the bench, a fan and a plant. The room is 14 m by 12 m; the chairs stand at z -3.6, facing
 * the back wall, at x -4.2, -1.4 and 1.4.
 */

const W = 14;
const L = 12;
const BACK = -L / 2 + 0.22;

const font = (size: number, weight = 800) => `${weight} ${size}px "Righteous", "Arial Black", system-ui, sans-serif`;

function hairstyles(): THREE.Mesh {
  return board(1.0, 1.3, 300, (g, w, h) => {
    g.fillStyle = '#111827';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#facc15';
    g.font = font(30);
    g.textAlign = 'center';
    g.fillText('HAIRSTYLES', w / 2, 40);
    const styles = ['Low cut', 'Skin fade', 'High top', 'Afro', 'Waves', 'Punk'];
    styles.forEach((name, i) => {
      const cx = 75 + (i % 2) * 150;
      const cy = 110 + Math.floor(i / 2) * 120;
      g.fillStyle = '#7c4a23';
      g.beginPath();
      g.ellipse(cx, cy, 30, 36, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#111111';
      const top = i === 2 ? 30 : i === 3 ? 22 : i === 5 ? 26 : 10;
      if (i === 3) {
        g.beginPath();
        g.arc(cx, cy - 18, 40, Math.PI, 0);
        g.fill();
      } else g.fillRect(cx - (i === 5 ? 8 : 28), cy - 36 - top + 10, i === 5 ? 16 : 56, top);
      if (i === 4) for (let k = 0; k < 3; k++) {
        g.strokeStyle = '#4b5563';
        g.beginPath();
        g.arc(cx, cy - 20, 10 + k * 7, Math.PI * 1.1, Math.PI * 1.9);
        g.stroke();
      }
      g.fillStyle = '#f8fafc';
      g.font = font(16, 600);
      g.fillText(name, cx, cy + 56);
    });
  });
}

function priceList(items: Array<[string, string]>): THREE.Mesh {
  return board(0.95, 1.2, 300, (g, w, h) => {
    g.fillStyle = '#b91c1c';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#fef2f2';
    g.fillRect(10, 10, w - 20, h - 20);
    g.fillStyle = '#b91c1c';
    g.font = font(28);
    g.textAlign = 'center';
    g.fillText('PRICE LIST', w / 2, 50);
    g.textAlign = 'left';
    g.font = font(17, 600);
    items.forEach(([name, price], i) => {
      g.fillStyle = '#1f2937';
      g.fillText(name, 26, 96 + i * 36);
      g.textAlign = 'right';
      g.fillStyle = '#b91c1c';
      g.fillText(`₦${price}`, w - 26, 96 + i * 36);
      g.textAlign = 'left';
    });
  });
}

function real(room: THREE.Group, kind: string, x: number, z: number, yaw = 0): void {
  const piece = buildRealFurniture(kind);
  if (!piece) return;
  piece.position.set(x, 0, z);
  piece.rotation.y = yaw;
  room.add(piece);
}

function on(room: THREE.Group, m: THREE.Mesh, x: number, y: number): void {
  m.position.set(x, y, BACK + 0.02);
  room.add(m);
}

export function dressBarber(b: Builder, room: THREE.Group): void {
  // Red gloss paint round the walls with a white band, the shop's own colours
  room.add(dado(W / 2 - 0.2, L / 2 - 0.2, { from: [138, 26, 26], to: [120, 20, 20], height: 1.0 }));
  // A framed mirror before each chair, a shelf of combs, sprays and powder under each
  for (const x of [-4.2, -1.4, 1.4]) {
    b.box(0xe7e5e4, 1.0, 0.04, 0.22, x, 0.95, BACK + 0.11, { solid: false });
    for (let k = 0; k < 4; k++) b.cylinder([0x1d4ed8, 0xf8fafc, 0x111827, 0xdc2626][k], 0.035, 0.16 + (k % 2) * 0.06, x - 0.36 + k * 0.24, 0.99, BACK + 0.12, { sides: 8, solid: false });
  }
  // The hairstyles poster, the price list, the football
  on(room, hairstyles(), -5.9, 2.05);
  on(room, priceList([['Low cut', '1,500'], ['Skin fade', '2,000'], ['Low fade', '2,500'], ['High fade', '3,000'], ['Afro', '2,000'], ['Waves', '3,500'], ['Beard trim', '1,000'], ['Dye', '2,500']]), 2.8, 1.95);
  const tv = footballScreen();
  tv.scale.setScalar(0.62);
  on(room, tv, 4.05, 2.25);
  b.box(0x111827, 1.0, 0.6, 0.06, 4.05, 1.95, BACK + 0.01, { solid: false });
  // Towels over the chairs' backs, hair on the floor round them
  for (const x of [-4.2, -1.4, 1.4]) {
    b.box(0xf8fafc, 0.42, 0.04, 0.3, x, 1.12, -3.25, { solid: false });
    // Fine cut hair, close under the chair, thicker at the middle
    for (let k = 0; k < 16; k++) {
      const a = k * 2.399;
      const r = 0.12 + Math.sqrt(k / 16) * 0.38;
      b.box(0x292524, 0.035, 0.003, 0.018, x + Math.cos(a) * r, 0.002, -3.45 + Math.sin(a) * r * 0.8, { yaw: a * 1.7, solid: false });
    }
  }
  // The UV steriliser on the counter, glowing blue; a stack of newspapers on the bench
  b.box(0xd1d5db, 0.5, 0.36, 0.3, 5.3, 1.11, 0.25, { solid: false });
  b.box(0x60a5fa, 0.42, 0.26, 0.02, 5.3, 1.16, 0.41, { glow: true, solid: false });
  for (let k = 0; k < 3; k++) b.box(0xf1f5f9, 0.4, 0.02, 0.3, -3.6 + k * 0.05, 0.47 + k * 0.02, 3.6, { yaw: 0.1 * k, solid: false });
  // The water dispenser by the wall (its shape: PlaceFittings)
  b.occupy(6.3, 6.7, 1.7, 2.1, 1.3);
  // A fan in the corner, a plant by the door
  real(room, 'standing_fan', 6.2, -2.0, -2.4);
  real(room, 'pachira_aquatica', -6.1, 5.0, 0);
}

/** A hair salon: its prices and the styles on the wall between the mirrors, a plant by the window; what stands by the walls takes its floor */
export function dressSalon(b: Builder, room: THREE.Group): void {
  for (const [m, x] of [[hairstyles(), -0.62], [priceList([['Low cut & shave', '5,000'], ['Skin fade', '8,000'], ['Knotless braids', '35,000'], ['Wash and set', '12,000'], ['Mani & pedi', '15,000']]), 0.62]] as const) {
    m.position.set(x, 2.0, -6.76);
    room.add(m);
  }
  b.occupy(6.7, 7.9, -0.75, 1.35, 1).occupy(-7.9, -6.6, -2.4, -0.2, 1).occupy(-7.95, -7.5, 1.6, 4.6, 2).occupy(-7.95, -7.5, 0.2, 0.9, 0.9).occupy(7.4, 7.8, 2.1, 2.5, 1.3);
  real(room, 'pachira_aquatica', 7.1, 5.9, 0);
}
