import * as THREE from 'three';
import type { Builder } from '../../world/kit/ArchKit';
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

/** Everything the room is dressed with: merged boxes in `b`, boards and real models straight into `group` */
export function dressPolice(b: Builder, group: THREE.Group): void {
  const navy = 0x1e3a8a;
  // The navy dado all round, a white band over it, broken at the door
  for (const [x0, x1] of [[-HW, -1.2], [1.2, HW]] as const) b.box(navy, x1 - x0, 1.2, 0.04, (x0 + x1) / 2, 0, HL - 0.02, { solid: false });
  b.box(navy, POLICE_ROOM.width - 0.4, 1.2, 0.04, 0, 0, -HL + 0.02, { solid: false });
  b.box(0xffffff, POLICE_ROOM.width - 0.4, 0.08, 0.05, 0, 1.2, -HL + 0.025, { solid: false });
  for (const side of [-1, 1]) {
    b.box(navy, 0.04, 1.2, POLICE_ROOM.length - 0.4, side * (HW - 0.02), 0, 0, { solid: false });
    b.box(0xffffff, 0.05, 0.08, POLICE_ROOM.length - 0.4, side * (HW - 0.025), 1.2, 0, { solid: false });
  }

  // The back wall: the motto under the flag, the numbers to call, no bribes, the roster; cabinets and a clock
  put(group, motto(), 0, 1.85, -HL + 0.03);
  put(group, notice('EMERGENCY', '112', 'Lagos: 767\nCall any time, it is free', '#dc2626'), -4.2, 2.5, -HL + 0.03);
  put(group, notice('SAY NO TO', 'BRIBE', 'Report any officer who asks\nPCRRU: 0805 700 0001', '#f8fafc', '#b91c1c'), -2.9, 2.5, -HL + 0.03);
  put(group, roster(), 3.0, 2.55, -HL + 0.03);
  for (let i = 0; i < 3; i++) {
    const x = 4.2 + i * 0.95;
    b.box(0x334155, 0.9, 1.6, 0.55, x, 0, -HL + 0.3);
    for (let k = 0; k < 3; k++) {
      b.box(0x64748b, 0.8, 0.02, 0.02, x, 0.4 + k * 0.5, -HL + 0.58, { solid: false });
      b.box(0xcbd5e1, 0.18, 0.04, 0.03, x, 0.5 + k * 0.5, -HL + 0.59, { solid: false });
    }
  }
  b.box(0xf8fafc, 0.4, 0.55, 0.3, 4.2, 1.6, -HL + 0.3, { solid: false });
  real(group, 'wall_clock', 5.2, -HL + 0.05, 0, 3.15);

  // The front desk: a computer, its keyboard, files and a stamp; an "ENQUIRIES" plate standing on the counter
  b.box(0x111827, 0.55, 0.36, 0.05, -5.4, 1.2, -4.5, { solid: false });
  b.box(0x1f2937, 0.08, 0.2, 0.08, -5.4, 1.2, -4.45, { solid: false });
  b.box(0x334155, 0.45, 0.02, 0.15, -5.4, 1.2, -4.1, { solid: false });
  for (let k = 0; k < 5; k++) b.box([0xfde68a, 0xf8fafc, 0xbfdbfe][k % 3], 0.34, 0.04, 0.26, -2.6, 1.2 + k * 0.04, -4.3, { yaw: 0.05 * k, solid: false });
  put(group, board(1.0, 0.24, 320, (g, W, H) => {
    g.fillStyle = '#0f172a';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#facc15';
    g.font = font(40);
    g.textAlign = 'center';
    g.fillText('ENQUIRIES', W / 2, H / 2 + 14);
  }, 0.3), -4, 1.34, -3.18);

  // The investigating officer: files piled on the desk, a monitor, a chair for the one making the statement
  for (let k = 0; k < 7; k++) b.box([0xfde68a, 0xbae6fd, 0xfecaca][k % 3], 0.36, 0.05, 0.27, -4.9, 0.78 + k * 0.05, 1.8, { yaw: 0.07 * (k % 3), solid: false });
  b.box(0x111827, 0.5, 0.32, 0.05, -3.4, 0.78, 1.6, { solid: false });
  // (beside the desk's front, clear of where the player stands to speak to the officer)
  real(group, 'dining_chair', -5.3, 3.1, Math.PI);

  // Exhibits: a table of bags tagged with case numbers, a seized phone or two
  b.box(0x78350f, 1.6, 0.8, 0.8, -7.8, 0, 6.6);
  for (let i = 0; i < 4; i++) {
    b.box([0x166534, 0xf8fafc, 0x1e293b, 0x92400e][i], 0.32, 0.25, 0.25, -8.35 + i * 0.37, 0.8, 6.55, { solid: false });
    b.box(0xfacc15, 0.08, 0.1, 0.01, -8.35 + i * 0.37, 0.95, 6.69, { solid: false });
  }
  put(group, board(0.9, 0.22, 300, (g, W, H) => {
    g.fillStyle = '#fef9c3';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#b91c1c';
    g.font = font(36);
    g.textAlign = 'center';
    g.fillText('EXHIBITS - DO NOT TOUCH', W / 2, H / 2 + 12);
  }), -7.8, 1.25, 6.18);

  // A water dispenser and a plant by the door, a fan by the benches
  b.box(0xf8fafc, 0.35, 1.0, 0.35, -8.6, 0, 9.0);
  b.cylinder(0x7dd3fc, 0.16, 0.4, -8.6, 1.0, 9.0, { sides: 14, solid: false });
  real(group, 'pachira_aquatica', 8.6, 9.8, 0);
  real(group, 'standing_fan', 6.6, 6.2, -2.2);
}
