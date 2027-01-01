import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { streetWindow } from '../real/RoomShell';
import { assemble, type Put } from '../real/RoomKit';
import type { Placed } from '../real/Goods';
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

/** Green glazed tiles, 30 cm, each a little different, white grout between: four by four of them */
function tiledDado(): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#c9d2c4';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const k = ((i * 7 + j * 13) % 11) - 5;
    const shine = g.createLinearGradient(i * 64, j * 64, i * 64 + 64, j * 64 + 64);
    shine.addColorStop(0, `rgb(${44 + k},${122 + k * 2},${76 + k})`);
    shine.addColorStop(1, `rgb(${26 + k},${96 + k * 2},${56 + k})`);
    g.fillStyle = shine;
    g.fillRect(i * 64 + 1.5, j * 64 + 1.5, 61, 61);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  const H = 1.35;
  const wall = (w: number, x: number, z: number, turn: number) => {
    const p = new THREE.PlaneGeometry(w, H);
    const uv = p.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / 1.2, (uv.getY(i) * H) / 1.2);
    return p.rotateY(turn).translate(x, H / 2, z);
  };
  const [W, L] = [HW * 2, HL * 2];
  const side = HW - 1.2;
  return new THREE.Mesh(mergeGeometries([
    wall(W, 0, -HL + 0.03, 0), wall(L, -HW + 0.03, 0, Math.PI / 2), wall(L, HW - 0.03, 0, -Math.PI / 2),
    wall(side, -1.2 - side / 2, HL - 0.03, Math.PI), wall(side, 1.2 + side / 2, HL - 0.03, Math.PI),
  ]), new THREE.MeshStandardMaterial({ map: t, roughness: 0.22 }));
}

/** Mama Put's furniture (tools/rooms/rooms.mjs): the kitchen behind its counter, the benches, two more tables, crates */
export function furnishMamaPut(parts: Map<string, THREE.BufferGeometry>): THREE.Object3D[] {
  const S = Math.PI / 2;
  const chair = (x: number, z: number, turn: number): Put => ['plasticred', x, z, turn, 0, [1.08, 1.11, 1.08]];
  const low: Put[] = [
    ['cooker', -4, -8.5], ['gas', -6.8, -9.9], ['firewood', -6.75, -7.6], ['coolers', -HW + 0.4, -4.4, S], ['pass', -0.9, -5],
    ['minerals', HW - 2.6, -HL + 0.28], ['washstand', HW - 0.6, 8.5, -S],
    ['benchtable', -HW + 0.95, 1.5, S], ['benchtable', -HW + 0.95, 5.5, S],
    ['eaten', -HW + 0.95, 0.9, 0.4, 0.768], ['eaten', -HW + 0.92, 6.1, 2, 0.768],
  ];
  const bottles: Placed[] = [['malt', -HW + 1.0, 0.768, 2.2], ['cola', -HW + 0.95, 0.768, 5.1]];
  for (const [x, z] of [[-4.3, 8.2], [4.2, 6.2]] as const) {
    low.push(['table4', x, z], chair(x, z - 0.95, 0), chair(x, z + 0.95, Math.PI), ['eaten', x - 0.3, z - 0.15, 1, 0.763]);
    bottles.push(['malt', x + 0.35, 0.763, z + 0.15], ['cola', x + 0.45, 0.763, z - 0.05], ['water', x - 0.02, 0.763, z + 0.28]);
  }
  for (let i = 0; i < 5; i++) low.push(['plasticred', -HW + 0.55, HL - 0.6 - i * 0.02, Math.PI, i * 0.085]);
  return [assemble(parts, 'buka low', low, bottles, false), assemble(parts, 'buka shelf', [['kitchenshelf', -4, -HL]])];
}

/**
 * Everything the room is dressed with. Merged boxes go in `b` (one draw for them all); boards, fans and real
 * models go straight into `group`. Returns the fans' blades, for the room to turn.
 */
export function dressMamaPut(b: Builder, group: THREE.Group): THREE.Object3D[] {
  // Green tiles to shoulder height all round, with the white band above them, broken at the door
  group.add(tiledDado());
  for (const [x0, x1] of [[-HW, -1.2], [1.2, HW]] as const) b.box(0xe9eae4, x1 - x0, 0.06, 0.05, (x0 + x1) / 2, 1.35, HL - 0.035, { solid: false });
  b.box(0xe9eae4, BUKA_ROOM.width, 0.06, 0.05, 0, 1.35, -HL + 0.035, { solid: false });
  for (const side of [-1, 1]) b.box(0xe9eae4, 0.05, 0.06, BUKA_ROOM.length, side * (HW - 0.035), 1.35, 0, { solid: false });

  // Windows to the side lane along the right wall, with burglar bars
  const panes: THREE.BufferGeometry[] = [];
  for (const wz of [-3, 2, 7]) {
    panes.push(new THREE.PlaneGeometry(1.6, 1.1).rotateY(-Math.PI / 2).translate(HW - 0.02, 2.1, wz));
    for (const y of [1.52, 2.62]) b.box(0x3a3f44, 0.09, 0.06, 1.72, HW - 0.04, y, wz, { solid: false });
    for (const dz of [-0.83, 0.83]) b.box(0x3a3f44, 0.09, 1.16, 0.06, HW - 0.04, 1.52, wz + dz, { solid: false });
    for (let k = -2; k <= 2; k++) b.box(0x3a3f44, 0.03, 1.1, 0.025, HW - 0.06, 1.55, wz + k * 0.32, { solid: false });
  }
  group.add(streetWindow(mergeGeometries(panes)));

  // The drinks fridge in the back corner (the minerals' crates stand beside it)
  real(group, 'double_door_fridge', HW - 0.7, -HL + 0.5, 0);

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

  real(group, 'wall_clock', -1.5, -HL + 0.05, 0, 3.15);

  // The hand-wash corner by the door: the drum with its tap, a basin on a stand, soap
  real(group, 'drum_bucket', HW - 0.7, 9.6, -Math.PI / 2);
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
