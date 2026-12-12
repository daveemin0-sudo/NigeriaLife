import * as THREE from 'three';
import type { Builder } from '../../world/kit/ArchKit';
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

function wheelchair(): THREE.Group {
  const g = new THREE.Group();
  const frame = new THREE.MeshStandardMaterial({ color: 0x9ca3af, metalness: 0.6, roughness: 0.35 });
  const tyre = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.8 });
  const seat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.7 });
  for (const side of [-1, 1]) {
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.025, 8, 28), tyre);
    wheel.rotation.y = Math.PI / 2;
    wheel.position.set(side * 0.3, 0.31, -0.05);
    g.add(wheel);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.008, 6, 24), frame);
    rim.rotation.y = Math.PI / 2;
    rim.position.set(side * 0.33, 0.31, -0.05);
    g.add(rim);
    const castor = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.02, 6, 14), tyre);
    castor.rotation.y = Math.PI / 2;
    castor.position.set(side * 0.22, 0.08, 0.38);
    g.add(castor);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.9, 0.025), frame);
    post.position.set(side * 0.22, 0.6, -0.22);
    g.add(post);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.025, 0.45), frame);
    arm.position.set(side * 0.24, 0.72, 0.0);
    g.add(arm);
  }
  const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.05, 0.44), seat);
  cushion.position.set(0, 0.5, 0.02);
  g.add(cushion);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.42, 0.04), seat);
  back.position.set(0, 0.76, -0.22);
  g.add(back);
  const foot = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.02, 0.14), frame);
  foot.position.set(0, 0.14, 0.42);
  g.add(foot);
  return g;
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

/** Everything the room is dressed with: merged boxes in `b`, boards and real models straight into `group` */
export function dressHospital(b: Builder, group: THREE.Group): void {
  const mint = 0x6ee7b7;
  const mintLine = 0x34d399;
  // Mint tiles to shoulder height all round, the white band above them, broken at the door
  for (const [x0, x1] of [[-HW, -1.2], [1.2, HW]] as const) b.box(mint, x1 - x0, 1.3, 0.04, (x0 + x1) / 2, 0, HL - 0.02, { solid: false });
  b.box(mint, HOSPITAL_ROOM.width - 0.4, 1.3, 0.04, 0, 0, -HL + 0.02, { solid: false });
  b.box(0xffffff, HOSPITAL_ROOM.width - 0.4, 0.07, 0.05, 0, 1.3, -HL + 0.025, { solid: false });
  for (const side of [-1, 1]) {
    b.box(mint, 0.04, 1.3, HOSPITAL_ROOM.length - 0.4, side * (HW - 0.02), 0, 0, { solid: false });
    b.box(0xffffff, 0.05, 0.07, HOSPITAL_ROOM.length - 0.4, side * (HW - 0.025), 1.3, 0, { solid: false });
  }
  for (let x = -HW + 0.3; x < HW; x += 0.3) b.box(mintLine, 0.012, 1.3, 0.045, x, 0, -HL + 0.02, { solid: false });
  for (const side of [-1, 1]) for (let z = -HL + 0.3; z < HL; z += 0.3) b.box(mintLine, 0.045, 1.3, 0.012, side * (HW - 0.02), 0, z, { solid: false });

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

  // The ward: privacy curtains on a rail round each bed (pulled half open), a locker and a drip by each,
  // and a monitor on its stand by the first
  for (const bx of [-6, -1.5]) {
    b.box(0xcbd5e1, 0.04, 0.04, 3.4, bx - 1.5, 2.55, -5, { solid: false });
    b.box(0xcbd5e1, 0.04, 0.04, 3.4, bx + 1.5, 2.55, -5, { solid: false });
    // The curtains: pale blue, hung in folds down each side, the front left open for the view
    for (const side of [-1, 1]) {
      for (let k = 0; k < 4; k++) b.box(k % 2 ? 0x93c5fd : 0xbfdbfe, 0.05, 2.1, 0.42, bx + side * 1.5, 0.42, -6.5 + k * 0.38, { solid: false });
    }
    // The locker at the bed's head, outside its curtain
    b.box(0xe5e7eb, 0.5, 0.85, 0.45, bx - 1.65, 0, -6.6);
    b.box(0x94a3b8, 0.42, 0.02, 0.36, bx - 1.65, 0.86, -6.6, { solid: false });
    b.cylinder(0x38bdf8, 0.05, 0.2, bx - 1.75, 0.87, -6.5, { sides: 8, solid: false });
  }
  b.box(0x334155, 0.06, 1.3, 0.06, -3.8, 0, -7.5, { solid: false });
  b.box(0x1e293b, 0.5, 0.36, 0.08, -3.8, 1.3, -7.5, { solid: false });
  put(group, monitorScreen(), -3.8, 1.48, -7.45);

  // By the doctor: the examination couch with its paper roll, a step, the weighing scale, a file cabinet
  b.box(0x0f766e, 0.75, 0.68, 1.9, 7.5, 0, -8.6);
  b.box(0xf8fafc, 0.68, 0.02, 1.7, 7.5, 0.69, -8.6, { solid: false });
  b.cylinder(0xffffff, 0.08, 0.7, 7.5, 0.78, -9.55, { sides: 10, solid: false });
  b.box(0x9ca3af, 0.45, 0.2, 0.35, 6.85, 0, -8.6, { solid: false });
  b.box(0x475569, 0.45, 0.06, 0.45, 4.6, 0, -8.8, { solid: false });
  b.box(0x334155, 0.08, 1.35, 0.08, 4.6, 0.06, -9.0, { solid: false });
  b.box(0xe5e7eb, 0.3, 0.2, 0.08, 4.6, 1.35, -9.0, { solid: false });
  b.box(0x64748b, 0.5, 1.3, 0.6, 3.3, 0, -HL + 0.35);
  for (let k = 0; k < 3; k++) b.box(0x94a3b8, 0.4, 0.02, 0.02, 3.3, 0.35 + k * 0.4, -HL + 0.66, { solid: false });

  // The pharmacy: a shelf stocked on both faces (the window is seen from either side), a counter before it
  const shelfZ = 5.6;
  b.box(0xf8fafc, 1.9, 2.0, 0.5, 7, 0, shelfZ);
  const boxes = [0xdc2626, 0x2563eb, 0x16a34a, 0xf97316, 0xf8fafc, 0x7c3aed, 0xfacc15, 0x0ea5e9];
  for (const face of [-1, 1]) {
    for (let row = 0; row < 4; row++) {
      for (let i = 0; i < 7; i++) {
        const c = boxes[(i * 3 + row * 5 + (face > 0 ? 2 : 0)) % boxes.length];
        b.box(c, 0.2, 0.22, 0.08, 6.4 + i * 0.2, 0.3 + row * 0.42, shelfZ + face * 0.27, { solid: false });
      }
    }
  }
  b.box(0x0f766e, 2.1, 1.05, 0.5, 7, 0, shelfZ - 0.85);
  b.box(0xbae6fd, 2.1, 0.5, 0.03, 7, 1.05, shelfZ - 0.85, { glow: true, solid: false });
  put(group, board(1.6, 0.36, 400, (g, W, H) => {
    g.fillStyle = '#15803d';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#ffffff';
    g.font = font(48);
    g.textAlign = 'center';
    g.fillText('+ PHARMACY', W / 2, H / 2 + 16);
  }, 0.5), 7, 2.3, shelfZ - 0.3);

  // Reception's own: the computer, the patients' card box, files; a water dispenser and a plant beside it
  b.box(0x111827, 0.5, 0.32, 0.04, -4.4, 1.12, 3.8, { solid: false });
  b.box(0x1e293b, 0.4, 0.03, 0.15, -4.4, 1.1, 3.6, { solid: false });
  for (let k = 0; k < 4; k++) b.box([0xfacc15, 0x60a5fa, 0xf472b6, 0x4ade80][k], 0.3, 0.05, 0.22, -3.2, 1.1 + k * 0.05, 3.9, { solid: false });
  b.box(0xf8fafc, 0.35, 1.0, 0.35, -7.4, 0, 5.4);
  b.cylinder(0x7dd3fc, 0.16, 0.4, -7.4, 1.0, 5.4, { sides: 14, solid: false });
  real(group, 'pachira_aquatica', -7.4, 8.2, 0);
  real(group, 'pachira_aquatica', 7.4, 9.6, 0);

  // A wheelchair parked by the door (big wheels standing up, small castors in front), the sanitiser stand, a
  // second row of waiting chairs
  put(group, wheelchair(), 2.8, 0, 8.8, 0.5);
  b.occupy(2.45, 3.15, 8.4, 9.2, 0.9);
  b.box(0x94a3b8, 0.06, 1.1, 0.06, -2.4, 0, 8.9, { solid: false });
  b.box(0xf8fafc, 0.2, 0.28, 0.14, -2.4, 1.1, 8.9, { solid: false });
  b.box(0x22c55e, 0.12, 0.06, 0.02, -2.4, 1.24, 8.97, { solid: false });
  // (to the left of the walk in from the door, behind reception's queue)
  for (let i = 0; i < 4; i++) {
    const x = -6.4 + i * 0.85;
    b.box(0x0ea5e9, 0.6, 0.06, 0.55, x, 0.46, 6.4);
    b.box(0x0ea5e9, 0.6, 0.55, 0.06, x, 0.5, 6.7, { solid: false });
    b.box(0x475569, 0.05, 0.46, 0.05, x, 0, 6.4, { solid: false });
  }
}
