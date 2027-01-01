import * as THREE from 'three';
import { dado } from '../real/Dado';
import { assemble, type Put } from '../real/RoomKit';
import { type Placed, stockShelves } from '../real/Goods';
import { board } from '../buka/BukaDressing';
import { buildRealFurniture } from '../../housing/real/RealFurniture';

/**
 * St Nicholas on Lagos Island, dressed as a general hospital's ground floor is: mint tiles to shoulder height
 * under white walls, a terrazzo floor, health posters (malaria nets, washing hands, the antenatal clinic), an
 * eye chart by the doctor, a notice board, privacy curtains on rails round the ward beds with lockers and a
 * monitor, an examination couch and a weighing scale, a pharmacy shelf stocked on both faces, a water
 * dispenser, a wheelchair by the door, a hand-sanitiser stand and plants. Full, not a hall.
 *
 * The room is 17 m across and 22 m deep, its door in the middle of the +z wall. The stations stay where they
 * were: reception (-4, 4), the doctor's desk (6, -5), the ward beds (-6, -5) and (-1.5, -5), the pharmacy (7, 4).
 */

export const HOSPITAL_ROOM = { width: 17, length: 22, height: 4.5 };
/** The walls' inner faces (they are 0.4 m thick, standing on the room's edge) */
const HW = HOSPITAL_ROOM.width / 2 - 0.2;
const HL = HOSPITAL_ROOM.length / 2 - 0.2;

const font = (size: number, weight = 800) => `${weight} ${size}px "Righteous", "Arial Black", system-ui, sans-serif`;

function healthPoster(title: string, lines: string[], colour: string, art: (g: CanvasRenderingContext2D, W: number, H: number) => void): THREE.Mesh {
  return board(0.85, 1.15, 300, (g, W, H) => {
    g.fillStyle = '#f8fafc';
    g.fillRect(0, 0, W, H);
    g.fillStyle = colour;
    g.fillRect(0, 0, W, 64);
    g.fillStyle = '#ffffff';
    g.font = font(26);
    g.textAlign = 'center';
    g.fillText(title, W / 2, 42);
    art(g, W, H);
    g.fillStyle = '#1f2937';
    g.font = font(18, 600);
    lines.forEach((l, i) => g.fillText(l, W / 2, H - 70 + i * 24));
    g.fillStyle = '#64748b';
    g.font = font(12, 600);
    g.fillText('Lagos State Ministry of Health', W / 2, H - 12);
  });
}

function eyeChart(): THREE.Mesh {
  return board(0.5, 0.9, 200, (g, W, H) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#111827';
    g.textAlign = 'center';
    const rows = ['E', 'F P', 'T O Z', 'L P E D', 'P E C F D', 'E D F C Z P'];
    rows.forEach((r, i) => {
      g.font = `700 ${Math.round(64 - i * 10)}px monospace`;
      g.fillText(r, W / 2, 70 + i * 52);
    });
  });
}

function noticeBoard(): THREE.Mesh {
  return board(1.4, 0.9, 400, (g, W, H) => {
    g.fillStyle = '#92400e';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#d6b98c';
    g.fillRect(12, 12, W - 24, H - 24);
    const notes: Array<[number, number, string, string]> = [
      [30, 30, '#fef08a', 'CLINIC HOURS\nMon-Fri 8am-4pm\nEmergency 24 hrs'],
      [150, 40, '#ffffff', 'NHIS patients\nbring your card'],
      [262, 26, '#bfdbfe', 'Blood donors\nneeded. Save\na life today'],
      [60, 150, '#fecaca', 'NO SMOKING'],
      [200, 150, '#bbf7d0', 'Immunisation\nWednesdays'],
    ];
    for (const [x, y, c, t] of notes) {
      g.fillStyle = c;
      g.fillRect(x, y, 104, 88);
      g.fillStyle = '#dc2626';
      g.beginPath();
      g.arc(x + 52, y + 6, 4, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#1f2937';
      g.font = '700 13px system-ui';
      t.split('\n').forEach((line, i) => g.fillText(line, x + 6, y + 28 + i * 16));
    }
  });
}

function monitorScreen(): THREE.Mesh {
  return board(0.42, 0.3, 160, (g, W, H) => {
    g.fillStyle = '#020617';
    g.fillRect(0, 0, W, H);
    g.strokeStyle = '#22c55e';
    g.lineWidth = 2;
    g.beginPath();
    const mid = H * 0.45;
    for (let x = 0; x <= W; x += 2) {
      const beat = x % 50;
      const y = beat > 20 && beat < 24 ? mid - 26 : beat >= 24 && beat < 27 ? mid + 14 : mid;
      if (x === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
    g.fillStyle = '#22c55e';
    g.font = '700 16px monospace';
    g.fillText('HR 78', 6, H - 10);
    g.fillStyle = '#38bdf8';
    g.fillText('SpO2 98', W - 74, H - 10);
  }, 0.8);
}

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

/** What hangs on its walls, and its plants */
export function dressHospital(group: THREE.Group): void {
  group.add(dado(HW, HL, { from: [150, 205, 186], to: [126, 186, 165], grout: '#eef2ee', tile: 0.3, height: 1.3 }));

  // On the back wall (the one the view looks at): posters, the eye chart by the doctor, the notice board
  put(group, healthPoster('MALARIA KILLS', ['Sleep under a treated net', 'every night'], '#0f766e', (g, W) => {
    g.strokeStyle = '#0f766e';
    g.lineWidth = 3;
    g.strokeRect(W * 0.2, 100, W * 0.6, 130);
    g.fillStyle = '#e2e8f0';
    g.fillRect(W * 0.25, 190, W * 0.5, 36);
    g.fillStyle = '#7c2d12';
    g.beginPath();
    g.arc(W * 0.35, 180, 14, 0, Math.PI * 2);
    g.fill();
  }), -6.5, 2.4, -HL + 0.03);
  put(group, healthPoster('WASH YOUR HANDS', ['With soap and running', 'water. Stop the germs.'], '#1d4ed8', (g, W) => {
    g.fillStyle = '#93c5fd';
    for (let i = 0; i < 9; i++) {
      g.beginPath();
      g.arc(W * 0.3 + (i % 3) * 40, 120 + Math.floor(i / 3) * 36, 10, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = '#7c2d12';
    g.fillRect(W * 0.32, 170, 90, 40);
  }), -4.8, 2.4, -HL + 0.03);
  put(group, healthPoster('ANTENATAL CLINIC', ['Every Tuesday, free.', 'Come early with your card'], '#be185d', (g, W) => {
    g.fillStyle = '#f9a8d4';
    g.beginPath();
    g.arc(W / 2, 150, 46, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#be185d';
    g.beginPath();
    g.arc(W / 2, 150, 20, 0, Math.PI * 2);
    g.fill();
  }), -2.6, 2.4, -HL + 0.03);
  put(group, eyeChart(), 4.2, 1.9, -HL + 0.03);
  put(group, noticeBoard(), 2.0, 2.0, -HL + 0.03);
  real(group, 'wall_clock', 6, -HL + 0.05, 0, 3.0);

  // The monitor by the first bed, the pharmacy's and reception's names
  const screen = monitorScreen();
  screen.scale.setScalar(0.84);
  put(group, screen, -5.04, 1.43, -5.92);
  put(group, board(1.9, 0.36, 400, (g, W, H) => {
    g.fillStyle = '#15803d';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#ffffff';
    g.font = font(48);
    g.textAlign = 'center';
    g.fillText('+ PHARMACY', W / 2, H / 2 + 16);
  }, 0.1), 7, 2.06, 2.05);
  put(group, board(1.5, 0.24, 360, (g, W, H) => {
    g.fillStyle = '#0f7f86';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#ffffff';
    g.font = font(38);
    g.textAlign = 'center';
    g.fillText('RECEPTION', W / 2, H / 2 + 13);
  }, 0.1), -4, 0.88, 4.61);
  // The green cross on the back wall
  put(group, board(0.95, 0.95, 200, (g, W, H) => {
    g.fillStyle = '#f4f6f4';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#15803d';
    g.fillRect(W * 0.37, H * 0.1, W * 0.26, H * 0.8);
    g.fillRect(W * 0.1, H * 0.37, W * 0.8, H * 0.26);
  }, 0.1), 0, 3.3, -HL + 0.03);
  real(group, 'pachira_aquatica', -7.4, 8.4, 0);
  real(group, 'pachira_aquatica', 7.4, 9.6, 0);
}

const S = Math.PI / 2;
/** Where the beds stand, heads to the back: two behind curtains, and the open ward along the back wall */
const BEDS: Array<[number, number]> = [[-6, -5], [-1.5, -5], [-7.2, -9.5], [-4.6, -9.5], [-2.0, -9.5]];
const CURTAINS = [-7.35, -4.65, -2.85, -0.15];
/** Where each station is stood at, and each of its people spoken to, from */
export const HOSPITAL_STANDS: Record<string, [number, number]> = {
  hosp_reception: [-4, 5.1], hosp_doctor_desk: [6, -3.8], hosp_ward_bed: [-6, -3.4], hosp_pharmacy: [7, 4.15],
  npc_nurse_chidinma: [-3.3, 5.1], npc_dr_adeleke: [6.6, -3.8], npc_pharmacist_kemi: [6.4, 4.15],
};
/** The floor the furniture takes, half widths and half lengths */
export const hospitalFloor = (): Array<[number, number, number, number]> => [
  ...CURTAINS.map((x): [number, number, number, number] => [x, -5.1, 0.06, 1.66]),
  ...BEDS.map(([x, z]): [number, number, number, number] => [x, z, 0.52, 1.08]),
  [-4, 4.05, 1.8, 0.5], [6, -5, 1.0, 0.45], [5.0, -3.75, 0.28, 0.28], [-0.45, 3.35, 1.7, 0.35], [-5.1, 6.5, 1.8, 0.35], [4.6, -1.0, 1.8, 0.35],
  [7, 3.35, 1.08, 0.27], [7, 1.85, 1.12, 0.3], [7.5, -8.7, 0.62, 1.0], [4.7, -9.9, 0.25, 0.3], [3.1, -10.45, 0.5, 0.33], [-8.05, 5.3, 0.2, 0.2],
  [2.8, 8.8, 0.38, 0.45], [-2.4, 8.9, 0.14, 0.14], [-3.9, -5.6, 0.35, 0.25], [-4.9, -6.05, 0.3, 0.25],
];

/** The hospital's furniture (tools/rooms/rooms.mjs), and what it stands for to the touch */
export function furnishHospital(parts: Map<string, THREE.BufferGeometry>, at: { reception: THREE.Object3D; desk: THREE.Object3D; bed: THREE.Object3D; pharmacy: THREE.Object3D }): THREE.Object3D[] {
  at.reception.add(assemble(parts, 'reception', [['reception', 0, 0], ['computer', -0.5, 0.06, 0, 0.765], ['papers', 0.9, -0.05, 0.2, 0.765], ['pens', 0.45, 0, 0, 0.765], ['phone', -1.15, -0.02, Math.PI, 0.765]]));
  at.desk.add(assemble(parts, 'doctor', [['desk', 0, 0], ['computer', -0.45, 0.1, 0, 0.768], ['papers', 0.55, 0.1, 0.15, 0.768], ['pens', 0.15, 0.2, 0, 0.768], ['officechair', 0.95, -1.05, 0.5], ['plasticgreen', -1.0, 1.25, Math.PI - 0.3, 0, [1.05, 1.08, 1.05]]]));
  at.bed.add(assemble(parts, 'ward bed', [['wardbed', 0, 0]]));
  at.pharmacy.add(assemble(parts, 'pharmacy counter', [['medcounter', 0, 0]],
    [...stockShelves(['amoxin', 'painkiller', 'malaria', 'vitamin'], [0.5, 0.75], -1.0, 1.0, 0.2, 1, 0.2), ['gloves', -0.75, 1.02, 0], ['syrup', 0.7, 1.02, 0.1], ['syrup', 0.79, 1.02, 0.08]]));
  const low: Put[] = [
    ...BEDS.slice(1).map(([x, z]): Put => ['wardbed', x, z]),
    ...BEDS.map(([x, z]): Put => ['locker', x - 0.85, z - 0.85]),
    ['seats4', -0.45, 3.4], ['seats4', -5.1, 6.5, Math.PI], ['seats4', 4.6, -1.0, Math.PI],
    ['couch', 7.7, -8.7, Math.PI], ['cabinet', 2.85, -10.45], ['cabinet', 3.35, -10.45], ['dispenser', -8.05, 5.3, S], ['wheelchair', 2.8, 8.8, 0.5], ['gelstand', -2.4, 8.9, Math.PI],
    ['trolleymed', -3.9, -5.6, 0.2],
  ];
  const out = [assemble(parts, 'hospital floor', low)];
  // (tall, each by itself, so that one that comes between the eye and the player can give way)
  for (const x of CURTAINS) out.push(assemble(parts, 'curtain', [['curtain', x, -5.1]]));
  out.push(assemble(parts, 'by the beds', [['drip', -0.65, -5.85], ['monitor', -5.02, -6.0], ['drip', -6.35, -10.2], ['scale', 4.7, -9.9]]));
  out.push(assemble(parts, 'pharmacy shelf', [['wallshelf', 7, 1.5, 0, 0, [0.5, 1, 0.9]]],
    stockShelves(['amoxin', 'painkiller', 'gauze', 'malaria', 'vitamin', 'syrup', 'saline', 'gloves', 'painkiller'], [0.13, 0.5, 0.86, 1.22, 1.58], -1.03, 1.03, 0.46).map(([n, x, y, z, t]): Placed => [n, x + 7, y, z + 1.5, t])));
  return out;
}
