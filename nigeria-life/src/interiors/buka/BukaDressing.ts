import * as THREE from 'three';
import type { Builder } from '../../world/kit/ArchKit';
import { buildRealFurniture } from '../../housing/real/RealFurniture';
import { RENDER_LAYERS } from '../InteriorTypes';

/**
 * Mama Put on Broad Street, dressed the way a Lagos buka is: green tiles to shoulder height, the menu
 * painted on the wall with today's prices, the line of food coolers by the counter, a drinks fridge with
 * crates stacked beside it, football on the TV, posters and a calendar, a hand-wash drum by the door,
 * fans turning, plastic chairs. Small and full, not a hall.
 *
 * The room is 15 m across and 22 m deep, its door in the middle of the +z wall. The service's own pieces
 * (counter at (-4, -5), stove at (-4, -8.5), the pass, three tables) are not touched here.
 */

export const BUKA_ROOM = { width: 15, length: 22, height: 4.2 };
/** The walls are 0.4 m thick, standing on the room's edge: these are their inner faces */
const HW = BUKA_ROOM.width / 2 - 0.2;
const HL = BUKA_ROOM.length / 2 - 0.2;

/** A flat painted board (a sign, a poster, a menu, a screen), drawn once on a canvas */
export function board(w: number, h: number, px: number, draw: (g: CanvasRenderingContext2D, W: number, H: number) => void, glow = 0.12): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = Math.round(px);
  c.height = Math.round((px * h) / w);
  const g = c.getContext('2d')!;
  draw(g, c.width, c.height);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshStandardMaterial({ map: t, roughness: 0.75, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: glow }),
  );
  m.name = 'buka board';
  return m;
}

/** Puts a board flat on a wall, facing into the room */
function onWall(group: THREE.Group, m: THREE.Mesh, wall: 'back' | 'left' | 'right' | 'front', along: number, y: number): void {
  const inset = 0.03;
  if (wall === 'back') m.position.set(along, y, -HL + inset);
  else if (wall === 'front') {
    m.position.set(along, y, HL - inset);
    m.rotation.y = Math.PI;
  } else if (wall === 'left') {
    m.position.set(-HW + inset, y, along);
    m.rotation.y = Math.PI / 2;
  } else {
    m.position.set(HW - inset, y, along);
    m.rotation.y = -Math.PI / 2;
  }
  group.add(m);
}

const font = (size: number, weight = 800) => `${weight} ${size}px "Righteous", "Arial Black", system-ui, sans-serif`;

function menuBoard(): THREE.Mesh {
  return board(3.6, 2.2, 900, (g, W, H) => {
    g.fillStyle = '#14532d';
    g.fillRect(0, 0, W, H);
    g.strokeStyle = '#fbbf24';
    g.lineWidth = 14;
    g.strokeRect(10, 10, W - 20, H - 20);
    g.fillStyle = '#fde68a';
    g.font = font(64);
    g.textAlign = 'center';
    g.fillText("MAMA PUT'S MENU", W / 2, 88);
    g.font = font(30, 600);
    g.fillStyle = '#bbf7d0';
    g.fillText('Fresh every morning · No credit today, come tomorrow', W / 2, 130);
    const items: Array<[string, string]> = [
      ['Jollof rice & chicken', '₦2,500'],
      ['Fried rice & turkey', '₦3,000'],
      ['Amala, ewedu & gbegiri', '₦1,800'],
      ['Eba & egusi', '₦1,700'],
      ['Pounded yam & efo riro', '₦2,200'],
      ['Goat meat pepper soup', '₦2,800'],
      ['Dodo (plantain)', '₦500'],
      ['Moi moi', '₦600'],
      ['Pure water / Soft drink', '₦100 / ₦500'],
    ];
    g.textAlign = 'left';
    items.forEach(([name, price], i) => {
      const y = 196 + i * 40;
      g.fillStyle = '#f8fafc';
      g.font = font(30, 600);
      g.fillText(name, 60, y);
      g.textAlign = 'right';
      g.fillStyle = '#fde047';
      g.fillText(price, W - 60, y);
      g.textAlign = 'left';
      g.strokeStyle = 'rgba(253,230,138,0.25)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(60, y + 12);
      g.lineTo(W - 60, y + 12);
      g.stroke();
    });
  }, 0.22);
}

export function footballScreen(): THREE.Mesh {
  return board(1.5, 0.86, 512, (g, W, H) => {
    // A match on: the pitch from the stand, the score in the corner
    const grad = g.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#166534');
    grad.addColorStop(1, '#22c55e');
    g.fillStyle = grad;
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';
      g.fillRect((i * W) / 8, 0, W / 8, H);
    }
    g.strokeStyle = 'rgba(255,255,255,0.8)';
    g.lineWidth = 3;
    g.strokeRect(20, 40, W - 40, H - 60);
    g.beginPath();
    g.moveTo(W / 2, 40);
    g.lineTo(W / 2, H - 20);
    g.stroke();
    g.beginPath();
    g.arc(W / 2, H / 2 + 10, 38, 0, Math.PI * 2);
    g.stroke();
    for (const [x, y, c] of [[180, 160, '#facc15'], [230, 200, '#facc15'], [300, 150, '#f8fafc'], [340, 210, '#f8fafc'], [260, 120, '#f8fafc'], [390, 180, '#facc15']] as const) {
      g.fillStyle = c;
      g.fillRect(x, y, 7, 16);
    }
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(275, 190, 4, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(15,23,42,0.85)';
    g.fillRect(14, 10, 190, 30);
    g.fillStyle = '#f8fafc';
    g.font = font(20, 700);
    g.fillText('ENY 2 - 1 RAN  67\'', 22, 32);
  }, 0.9);
}

export function poster(kind: 'naija' | 'jollof' | 'calendar' | 'credit' | 'god'): THREE.Mesh {
  if (kind === 'calendar') {
    return board(0.55, 0.8, 256, (g, W, H) => {
      g.fillStyle = '#f8fafc';
      g.fillRect(0, 0, W, H);
      g.fillStyle = '#b91c1c';
      g.fillRect(0, 0, W, 70);
      g.fillStyle = '#fff';
      g.font = font(30);
      g.textAlign = 'center';
      g.fillText('DECEMBER', W / 2, 46);
      g.fillStyle = '#1f2937';
      g.font = font(16, 600);
      for (let d = 1; d <= 31; d++) {
        const col = (d + 1) % 7;
        const row = Math.floor((d + 1) / 7);
        g.fillText(String(d), 22 + col * 35, 110 + row * 40);
      }
      g.fillStyle = '#1e3a8a';
      g.font = font(14, 600);
      g.fillText('Alhaji Musa & Sons Provisions', W / 2, H - 14);
    });
  }
  if (kind === 'credit') {
    return board(1.1, 0.5, 400, (g, W, H) => {
      g.fillStyle = '#fef9c3';
      g.fillRect(0, 0, W, H);
      g.fillStyle = '#b91c1c';
      g.font = font(44);
      g.textAlign = 'center';
      g.fillText('NO CREDIT TODAY', W / 2, 74);
      g.fillStyle = '#1f2937';
      g.font = font(30, 600);
      g.fillText('Come tomorrow!', W / 2, 128);
    });
  }
  if (kind === 'god') {
    return board(1.0, 0.36, 400, (g, W, H) => {
      g.fillStyle = '#1e3a8a';
      g.fillRect(0, 0, W, H);
      g.fillStyle = '#fde047';
      g.font = font(34);
      g.textAlign = 'center';
      g.fillText("GOD'S TIME IS THE BEST", W / 2, H / 2 + 12);
    });
  }
  if (kind === 'jollof') {
    return board(0.8, 1.1, 300, (g, W, H) => {
      const grad = g.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, '#f97316');
      grad.addColorStop(1, '#b91c1c');
      g.fillStyle = grad;
      g.fillRect(0, 0, W, H);
      g.fillStyle = '#fff7ed';
      g.beginPath();
      g.ellipse(W / 2, H * 0.5, W * 0.36, W * 0.2, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#ea580c';
      g.beginPath();
      g.ellipse(W / 2, H * 0.48, W * 0.28, W * 0.13, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#fef08a';
      g.font = font(40);
      g.textAlign = 'center';
      g.fillText('PARTY', W / 2, 70);
      g.fillText('JOLLOF', W / 2, 114);
      g.font = font(22, 600);
      g.fillStyle = '#fff';
      g.fillText('Firewood taste. Every day.', W / 2, H - 40);
    });
  }
  return board(0.9, 1.2, 300, (g, W, H) => {
    g.fillStyle = '#15803d';
    g.fillRect(0, 0, W / 3, H);
    g.fillStyle = '#f8fafc';
    g.fillRect(W / 3, 0, W / 3, H);
    g.fillStyle = '#15803d';
    g.fillRect((2 * W) / 3, 0, W / 3, H);
    g.fillStyle = '#111827';
    g.font = font(34);
    g.textAlign = 'center';
    g.fillText('SUPER', W / 2, H * 0.42);
    g.fillText('EAGLES', W / 2, H * 0.52);
    g.font = font(20, 600);
    g.fillText('Soar high!', W / 2, H * 0.64);
  });
}

/** A real model from the furniture set, placed and turned (it arrives a moment later; the room does not wait) */
function real(group: THREE.Group, kind: string, x: number, z: number, yaw = 0, y = 0): THREE.Group | null {
  const piece = buildRealFurniture(kind);
  if (!piece) return null;
  piece.position.set(x, y, z);
  piece.rotation.y = yaw;
  group.add(piece);
  return piece;
}

/**
 * Everything the room is dressed with. Merged boxes go in `b` (one draw for them all); boards, fans and real
 * models go straight into `group`. Returns the fans' blades, for the room to turn.
 */
export function dressMamaPut(b: Builder, group: THREE.Group): THREE.Object3D[] {
  const tile = 0x15803d;
  const tileLine = 0x166534;
  const wood = 0x78350f;
  const woodDark = 0x451a03;

  // Green tiles to shoulder height all round, with the white band above them, broken at the door
  for (const [x0, x1] of [[-HW, -1.2], [1.2, HW]] as const) {
    b.box(tile, x1 - x0, 1.35, 0.04, (x0 + x1) / 2, 0, HL - 0.03, { solid: false });
    b.box(0xf8fafc, x1 - x0, 0.08, 0.05, (x0 + x1) / 2, 1.35, HL - 0.035, { solid: false });
  }
  b.box(tile, BUKA_ROOM.width, 1.35, 0.04, 0, 0, -HL + 0.03, { solid: false });
  b.box(0xf8fafc, BUKA_ROOM.width, 0.08, 0.05, 0, 1.35, -HL + 0.035, { solid: false });
  for (const side of [-1, 1]) {
    b.box(tile, 0.04, 1.35, BUKA_ROOM.length, side * (HW - 0.03), 0, 0, { solid: false });
    b.box(0xf8fafc, 0.05, 0.08, BUKA_ROOM.length, side * (HW - 0.035), 1.35, 0, { solid: false });
    // The grout lines, a tile's width apart
    for (let z = -HL + 0.3; z < HL; z += 0.3) b.box(tileLine, 0.045, 1.35, 0.012, side * (HW - 0.03), 0, z, { solid: false });
  }
  for (let x = -HW + 0.3; x < HW; x += 0.3) b.box(tileLine, 0.012, 1.35, 0.045, x, 0, -HL + 0.03, { solid: false });

  // Windows to the street along the right wall, with burglar bars
  for (const wz of [-3, 2, 7]) {
    b.box(0xbae6fd, 0.05, 1.1, 1.6, HW - 0.02, 1.55, wz, { glow: true, solid: false });
    b.box(0x1f2937, 0.07, 1.22, 1.72, HW - 0.04, 1.49, wz, { solid: false });
    for (let k = -2; k <= 2; k++) b.box(0x27272a, 0.06, 1.1, 0.03, HW - 0.08, 1.55, wz + k * 0.32, { solid: false });
  }

  // Strip lights on the walls, as every buka has
  for (const [x, z, alongX] of [[-HW + 0.06, -2, false], [-HW + 0.06, 5, false], [HW - 0.06, -7, false], [0, -HL + 0.06, true]] as const) {
    if (alongX) b.box(0xf8fafc, 1.2, 0.07, 0.06, x, 3.1, z, { glow: true, solid: false });
    else b.box(0xf8fafc, 0.06, 0.07, 1.2, x, 3.1, z, { glow: true, solid: false });
  }

  // The kitchen behind the counter: shelves of pots and plates on the back wall, gas bottle, firewood
  for (const sy of [1.55, 2.25]) {
    b.box(wood, 4.4, 0.05, 0.45, -4, sy, -HL + 0.26, { solid: false });
    for (let i = 0; i < 6; i++) {
      const px = -5.9 + i * 0.75;
      if (sy < 2) b.cylinder(i % 2 ? 0xd4d4d8 : 0xa1a1aa, 0.18, 0.28, px, sy + 0.05, -HL + 0.28, { sides: 14, solid: false });
      else {
        for (let k = 0; k < 5; k++) b.cylinder(0xf8fafc, 0.12, 0.012, px, sy + 0.05 + k * 0.015, -HL + 0.28, { sides: 16, solid: false });
      }
    }
  }
  b.cylinder(0x1d4ed8, 0.2, 0.62, -6.8, 0, -9.9, { sides: 14 });
  b.cylinder(0x1e3a8a, 0.08, 0.12, -6.8, 0.62, -9.9, { sides: 10, solid: false });
  for (let i = 0; i < 7; i++) b.box(wood, 0.13, 0.13, 0.9, -6.9 + (i % 3) * 0.16, Math.floor(i / 3) * 0.13, -7.7, { yaw: 0.1 * (i % 2), solid: false });

  // The line of food coolers along the left wall by the counter (each a different colour), on a low bench
  b.box(woodDark, 0.7, 0.5, 4.4, -HW + 0.45, 0, -4.4);
  const coolers = [0xdc2626, 0x2563eb, 0x16a34a, 0xf97316, 0x7c3aed, 0xdc2626];
  coolers.forEach((c, i) => {
    const z = -6.2 + i * 0.72;
    b.cylinder(c, 0.27, 0.42, -HW + 0.45, 0.5, z, { sides: 18, solid: false });
    b.cylinder(0xf8fafc, 0.28, 0.05, -HW + 0.45, 0.92, z, { sides: 18, solid: false });
    b.box(0x111827, 0.1, 0.04, 0.06, -HW + 0.45, 0.97, z, { solid: false });
  });

  // The drinks fridge in the back corner, crates of minerals stacked beside it (the back and left walls are
  // the ones the view looks at: what hangs on them is seen)
  real(group, 'double_door_fridge', HW - 0.7, -HL + 0.5, 0);
  for (let i = 0; i < 6; i++) {
    const colour = [0xb91c1c, 0x15803d, 0xfacc15][i % 3];
    const cx = HW - 2.0 - Math.floor(i / 3) * 0.55;
    const cy = (i % 3) * 0.3;
    b.box(colour, 0.5, 0.29, 0.5, cx, cy, -HL + 0.35, { solid: i % 3 === 0 });
    for (let k = 0; k < 4; k++) b.cylinder(0x1c1917, 0.03, 0.04, cx - 0.12 + (k % 2) * 0.24, cy + 0.29, -HL + 0.23 + Math.floor(k / 2) * 0.24, { sides: 6, solid: false });
  }

  // The TV on its bracket on the back wall over the crates, football on
  b.box(0x111827, 1.62, 0.95, 0.08, HW - 2.3, 2.2, -HL + 0.06, { solid: false });
  const screen = footballScreen();
  screen.position.set(HW - 2.3, 2.68, -HL + 0.11);
  group.add(screen);

  // The menu, the posters, the calendar, the signs
  onWall(group, menuBoard(), 'back', 1.4, 2.4);
  onWall(group, poster('credit'), 'back', -4, 3.1);
  // (The view cuts the side walls down to the tiles: what hangs high goes on the back wall)
  onWall(group, poster('jollof'), 'back', -6.75, 2.95);
  onWall(group, poster('calendar'), 'back', 3.6, 2.2);
  onWall(group, poster('god'), 'back', 1.4, 3.8);
  onWall(group, poster('naija'), 'back', -0.95, 2.0);

  // Long benches along the left wall under the tiles, for those who eat quick and go
  for (const z of [1.5, 5.5]) {
    b.box(wood, 0.45, 0.06, 3.2, -HW + 0.35, 0.44, z);
    for (const dz of [-1.4, 0, 1.4]) b.box(woodDark, 0.38, 0.44, 0.07, -HW + 0.35, 0, z + dz, { solid: false });
    b.box(wood, 0.5, 0.05, 3.2, -HW + 0.95, 0.74, z);
    for (const dz of [-1.45, 1.45]) b.box(woodDark, 0.06, 0.74, 0.06, -HW + 0.95, 0, z + dz, { solid: false });
    b.cylinder(0xf8fafc, 0.14, 0.015, -HW + 0.95, 0.79, z - 0.6, { sides: 16, solid: false });
    b.cylinder(0x15803d, 0.035, 0.24, -HW + 0.95, 0.79, z + 0.7, { sides: 8, solid: false });
  }
  real(group, 'wall_clock', -1.5, -HL + 0.05, 0, 3.15);

  // The hand-wash corner by the door: the drum with its tap, a basin on a stand, soap
  real(group, 'drum_bucket', HW - 0.7, 9.6, -Math.PI / 2);
  b.box(0x9ca3af, 0.55, 0.85, 0.4, HW - 0.7, 0, 8.6);
  b.cylinder(0xe5e7eb, 0.26, 0.1, HW - 0.7, 0.85, 8.6, { sides: 16, solid: false });
  b.box(0xfde047, 0.1, 0.05, 0.07, HW - 0.5, 0.95, 8.45, { solid: false });

  // Two more tables by the door with plastic chairs, plates and bottles left on them
  for (const [tx, tz] of [[-4.3, 8.2], [4.2, 6.2]] as const) {
    b.box(wood, 1.3, 0.05, 0.9, tx, 0.74, tz);
    for (const lx of [-0.58, 0.58]) for (const lz of [-0.38, 0.38]) b.box(woodDark, 0.06, 0.74, 0.06, tx + lx, 0, tz + lz, { solid: false });
    b.cylinder(0xf8fafc, 0.15, 0.015, tx - 0.3, 0.79, tz - 0.1, { sides: 16, solid: false });
    b.cylinder(0xea580c, 0.1, 0.02, tx - 0.3, 0.8, tz - 0.1, { sides: 14, solid: false });
    b.cylinder(0x15803d, 0.035, 0.24, tx + 0.35, 0.79, tz + 0.15, { sides: 8, solid: false });
    b.cylinder(0x92400e, 0.035, 0.24, tx + 0.45, 0.79, tz - 0.05, { sides: 8, solid: false });
    real(group, 'plastic_set_red', tx, tz - 0.95, 0);
    real(group, 'plastic_set_red', tx, tz + 0.95, Math.PI);
  }

  // Plastic chairs stacked in the corner, for the lunch rush
  for (let i = 0; i < 6; i++) b.box(0xdc2626, 0.48, 0.05, 0.48, -HW + 0.5, 0.42 + i * 0.07, HL - 0.6, { solid: i === 0 });
  b.box(0xdc2626, 0.48, 0.5, 0.05, -HW + 0.5, 0.82, HL - 0.37, { solid: false });

  // A standing fan in the dining corner, a plant by the door
  real(group, 'standing_fan', 6.5, 4.4, -2.4);
  real(group, 'pachira_aquatica', -1.9, HL - 0.6, 0);

  // A second standing fan by the counter queue (a ceiling fan would hang in the air over the cut-away view)
  real(group, 'standing_fan', -1.2, -1.6, 0.6);
  const blades: THREE.Object3D[] = [];

  // Everything put in this room is drawn on the room's layer
  group.traverse((o) => {
    if (o.name === 'buka board') o.layers.set(RENDER_LAYERS.INTERIOR);
  });
  return blades;
}
