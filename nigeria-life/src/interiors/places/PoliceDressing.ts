import * as THREE from 'three';
import { dado } from '../real/Dado';
import { assemble, type Put } from '../real/RoomKit';
import { type Placed, stockShelves } from '../real/Goods';
import { board } from '../buka/BukaDressing';
import { buildRealFurniture } from '../../housing/real/RealFurniture';

/**
 * The Area Command's charge room, dressed as a Lagos police station's front office is: a navy dado under white
 * walls and a tiled floor; on the back wall (the one the view looks at) the wanted board, "The Police is your
 * friend" over the flag, the emergency numbers, "Say no to bribery", the duty roster; filing cabinets; a
 * computer, the phone and the charge book on the counter; files piled on the investigating officer's desk with
 * a chair for the complainant; an exhibits table with tagged bags; a water dispenser, a fan and plants.
 *
 * The room is 19 m across and 22 m deep, its door in the middle of the +z wall. The stations stay where they
 * were: the front desk (-4, -4), the investigating officer (-4, 2), the holding cell (6, -5).
 */

export const POLICE_ROOM = { width: 19, length: 22, height: 4.5 };
const HW = POLICE_ROOM.width / 2 - 0.2;
const HL = POLICE_ROOM.length / 2 - 0.2;

const font = (size: number, weight = 800) => `${weight} ${size}px "Righteous", "Arial Black", system-ui, sans-serif`;

function put(group: THREE.Group, m: THREE.Object3D, x: number, y: number, z: number, yaw = 0): void {
  m.position.set(x, y, z);
  m.rotation.y = yaw;
  group.add(m);
}

function real(group: THREE.Group, kind: string, x: number, z: number, yaw = 0, y = 0): void {
  const piece = buildRealFurniture(kind);
  if (!piece) return;
  piece.position.set(x, y, z);
  piece.rotation.y = yaw;
  group.add(piece);
}

function motto(): THREE.Mesh {
  return board(4.4, 0.55, 900, (g, W, H) => {
    g.fillStyle = '#1e3a8a';
    g.fillRect(0, 0, W, H);
    g.strokeStyle = '#facc15';
    g.lineWidth = 6;
    g.strokeRect(6, 6, W - 12, H - 12);
    g.fillStyle = '#ffffff';
    g.font = font(64);
    g.textAlign = 'center';
    g.fillText('THE POLICE IS YOUR FRIEND', W / 2, H / 2 + 22);
  }, 0.35);
}

function notice(title: string, big: string, small: string, bg: string, fg = '#ffffff'): THREE.Mesh {
  return board(0.9, 1.1, 300, (g, W, H) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    g.fillStyle = fg;
    g.textAlign = 'center';
    g.font = font(28);
    g.fillText(title, W / 2, 52);
    g.font = font(86);
    g.fillText(big, W / 2, H / 2 + 34);
    g.font = font(20, 600);
    small.split('\n').forEach((l, i) => g.fillText(l, W / 2, H - 56 + i * 24));
  });
}

function roster(): THREE.Mesh {
  return board(1.5, 1.0, 420, (g, W, H) => {
    g.fillStyle = '#f8fafc';
    g.fillRect(0, 0, W, H);
    g.strokeStyle = '#64748b';
    g.lineWidth = 8;
    g.strokeRect(4, 4, W - 8, H - 8);
    g.fillStyle = '#1e3a8a';
    g.font = font(30);
    g.textAlign = 'center';
    g.fillText('DUTY ROSTER', W / 2, 44);
    g.textAlign = 'left';
    g.font = '600 18px system-ui';
    const rows = [['MORNING', 'Sgt. Danladi, Cpl. Ayo'], ['AFTERNOON', 'Insp. Bello, Const. Emeka'], ['NIGHT', 'Sgt. Musa, Cpl. Ngozi'], ['PATROL', 'Broad St / Marina / CMS']];
    rows.forEach(([a, b], i) => {
      g.fillStyle = '#dc2626';
      g.fillText(a, 24, 96 + i * 52);
      g.fillStyle = '#1f2937';
      g.fillText(b, 150, 96 + i * 52);
    });
  });
}

/** What hangs on its walls, its plant and its fan */
export function dressPolice(group: THREE.Group): void {
  group.add(dado(HW, HL, { from: [30, 54, 120], to: [30, 54, 120], height: 1.2 }));

  // The back wall: the motto under the flag, the numbers to call, no bribes, the roster; cabinets and a clock
  // (over the flag, which stands before the wall)
  put(group, motto(), 0, 2.9, -HL + 0.03);
  put(group, notice('EMERGENCY', '112', 'Lagos: 767\nCall any time, it is free', '#dc2626'), -4.2, 2.5, -HL + 0.03);
  put(group, notice('SAY NO TO', 'BRIBE', 'Report any officer who asks\nPCRRU: 0805 700 0001', '#f8fafc', '#b91c1c'), -2.9, 2.5, -HL + 0.03);
  put(group, roster(), 3.0, 2.55, -HL + 0.03);
  real(group, 'wall_clock', 5.2, -HL + 0.05, 0, 3.15);

  // The plate on the counter, the name over the exhibits
  put(group, board(1.0, 0.24, 320, (g, W, H) => {
    g.fillStyle = '#0f172a';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#facc15';
    g.font = font(40);
    g.textAlign = 'center';
    g.fillText('ENQUIRIES', W / 2, H / 2 + 14);
  }, 0.1), -4, 1.27, -3.52);

  put(group, board(0.9, 0.22, 300, (g, W, H) => {
    g.fillStyle = '#fef9c3';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#b91c1c';
    g.font = font(36);
    g.textAlign = 'center';
    g.fillText('EXHIBITS - DO NOT TOUCH', W / 2, H / 2 + 12);
  }), -7.9, 0.55, 7.065);

  put(group, wanted(), -6.6, 1.95, -HL + 0.03);
  real(group, 'pachira_aquatica', 8.6, 9.8, 0);
  real(group, 'standing_fan', 6.6, 6.2, -2.2);
}

/** The wanted board: cork, notices pinned to it, drawn faces that are nobody's */
function wanted(): THREE.Mesh {
  return board(2.9, 1.5, 760, (g, W, H) => {
    g.fillStyle = '#6b4423';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#c39a62';
    g.fillRect(14, 14, W - 28, H - 28);
    for (let i = 0; i < 900; i++) { g.fillStyle = i % 2 ? 'rgba(90,56,24,0.25)' : 'rgba(255,230,180,0.2)'; g.fillRect(14 + ((i * 131) % (W - 30)), 14 + ((i * 71) % (H - 30)), 3, 2); }
    g.textAlign = 'center';
    for (let i = 0; i < 5; i++) {
      const [x, y] = [36 + i * 142, 46 + (i % 2) * 22];
      g.save();
      g.translate(x + 60, y + 90);
      g.rotate(((i * 37) % 7 - 3) * 0.012);
      g.fillStyle = 'rgba(0,0,0,0.25)';
      g.fillRect(-56, -86, 120, 180);
      g.fillStyle = i % 2 ? '#f3ecd6' : '#f6f4ec';
      g.fillRect(-60, -90, 120, 180);
      g.fillStyle = '#b91c1c';
      g.font = font(21);
      g.fillText('WANTED', 0, -66);
      g.fillStyle = '#b9b2a2';
      g.fillRect(-38, -56, 76, 84);
      g.fillStyle = ['#4a2c18', '#5c3820', '#3c2414'][i % 3];
      g.beginPath(); g.ellipse(0, -20, 18, 23, 0, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(0, 26, 34, 20, 0, Math.PI, 0); g.fill();
      g.fillStyle = '#17110c';
      g.beginPath(); g.ellipse(0, -33, 19, 13, 0, Math.PI, 0); g.fill();
      g.fillStyle = '#1f2937';
      g.font = '700 12px system-ui';
      g.fillText(['ROBBERY', 'FRAUD', 'CAR THEFT', 'ASSAULT', 'FRAUD'][i], 0, 46);
      g.fillText('Call 112', 0, 64);
      g.fillStyle = '#c0261a';
      g.beginPath(); g.arc(0, -84, 5, 0, Math.PI * 2); g.fill();
      g.restore();
    }
  });
}

const S = Math.PI / 2;
/** The floor the furniture takes, half widths and half lengths */
export const policeFloor = (): Array<[number, number, number, number]> => [
  [-4, -3.85, 2.05, 0.5], [-4, 2.3, 1.0, 0.45], [-5.5, 3.3, 0.28, 0.28], [6, -5, 3.3, 2.8], [0, 5, 1.8, 0.35], [3.5, 7.2, 1.25, 0.35], [8.75, 2.6, 0.35, 1.25],
  [-1.5, 3.2, 0.18, 0.18], [1.5, 3.2, 0.18, 0.18], [4.95, -10.45, 1.25, 0.35], [-7.9, 6.6, 0.68, 0.48], [-8.95, 9.0, 0.22, 0.22], [1.5, -10.3, 0.2, 0.2], [-8.95, -1.5, 0.35, 2.2], [-8.95, 3.2, 0.35, 2.2],
];

/** The station's furniture (tools/rooms/rooms.mjs), and what it stands for to the touch */
export function furnishPolice(parts: Map<string, THREE.BufferGeometry>, at: { counter: THREE.Object3D; cell: THREE.Object3D }): THREE.Object3D[] {
  at.counter.add(assemble(parts, 'front desk', [['counter', 0, 0], ['computer', -1.4, 0.0, 0, 0.823], ['papers', 1.4, 0.02, 0.1, 0.823], ['papers', 0.75, 0.38, 0.3, 1.15, [1.2, 0.5, 1.2]], ['pens', 0.45, 0.42, 0, 1.15], ['phone', -0.5, 0.02, Math.PI, 0.823]]));
  // The cell: bars to the hall on three sides, the gate in front; a mattress on the floor, a bench, a bucket
  const bars: Put[] = [];
  for (let i = 0; i < 5; i++) bars.push([i === 2 ? 'gate' : 'bars', -2.6 + i * 1.3, 2.75], ['bars', -2.6 + i * 1.3, -2.75]);
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) bars.push(['bars', s * 3.25, -2.0625 + i * 1.375, S, 0, [1.0577, 1, 1]]);
  at.cell.add(assemble(parts, 'bars', bars), assemble(parts, 'in the cell', [['mattress', -2.5, -1.5], ['mattress', 2.5, -1.5], ['bench', 0, -2.3], ['bucket', 2.9, 2.3]]));
  const low: Put[] = [
    ['desk', -4, 2.3], ['computer', -4.5, 2.4, 0, 0.768], ['papers', -3.4, 2.4, 0.1, 0.768], ['papers', -3.1, 2.35, 0.5, 0.768, [1, 1.4, 1]], ['pens', -3.85, 2.5, 0, 0.768],
    ['plasticgreen', -5.5, 3.3, Math.PI - 0.3, 0, [1.05, 1.08, 1.05]], ['officechair', -5.35, 1.2, 0.7],
    ['bench', 0, 5, Math.PI, 0, [1.45, 1, 1]], ['bench', 3.5, 7.2, Math.PI], ['bench', 8.8, 2.6, -S], ['queue', -1.5, 3.2], ['queue', 1.5, 3.2], ['belt', 0, 3.2],
    ...[0, 1, 2, 3, 4].map((i): Put => ['cabinet', 3.95 + i * 0.5, -10.45]),
    ['table4', -7.9, 6.6], ['evidence', -7.9, 6.5, 0, 0.765], ['dispenser', -8.95, 9.0, S],
  ];
  const files = (z: number): Placed[] => stockShelves(['file'], [0.13, 0.5, 0.86, 1.22, 1.58], -2.05, 2.05, 0.46).map(([n, x, y, gz]): Placed => [n, -9.28 + gz, y, z - x, S]);
  return [assemble(parts, 'station floor', low), assemble(parts, 'flag', [['flag', 1.5, -10.3]]),
    ...[-1.5, 3.2].map((z) => assemble(parts, 'case files', [['fileshelf', -9.28, z, S]], files(z)))];
}
