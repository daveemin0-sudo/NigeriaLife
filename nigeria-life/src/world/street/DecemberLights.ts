import * as THREE from 'three';
import { Builder, signBoard } from '../kit/ArchKit';
import { lampHalos } from './NightGlow';

/**
 * Detty December: strings of coloured bulbs hung over the main road from the first of December to
 * the first week of January, a star in the middle of each, and a greeting over the road. The bulbs
 * are lit by day and night and take turns, half of them bright while the other half rest. Drawn as
 * three meshes for a whole street, and not drawn the rest of the year.
 */

/** Game day 0 is Wednesday 7 October 2026 (see SkyEnvironmentManager) */
function dateOf(day: number): Date {
  return new Date(2026, 9, 7 + day);
}

/** Is it the season, and what the greeting says: Christmas until Boxing Day, the new year after it */
export function decemberGreeting(day: number, city: string): [string, string] | null {
  const date = dateOf(day);
  const month = date.getMonth();
  const at = date.getDate();
  if (month === 11) return at <= 26 ? ['MERRY CHRISTMAS', `${city} · DETTY DECEMBER`] : [`HAPPY NEW YEAR ${date.getFullYear() + 1}`, `${city} · DETTY DECEMBER`];
  if (month === 0 && at <= 7) return [`HAPPY NEW YEAR ${date.getFullYear()}`, city];
  return null;
}

const BULBS = [0xff3b30, 0xffd23f, 0x2ecc71, 0x3fa7ff, 0xffffff, 0xff7ab8];

export interface FestiveStreet {
  /** The road's middle, where it runs along z */
  x: number;
  /** Where the strings cross it, and which of those carry a greeting */
  at: readonly number[];
  greet: readonly number[];
  /** From the middle of the road to the post at each end */
  half: number;
  height: number;
}

export class DecemberLights {
  public readonly group = new THREE.Group();
  private readonly halves: THREE.MeshBasicMaterial[] = [];
  private clock = 0;
  private phase = -1;

  /** The game's day, asked when a street is built (set by World) */
  public static today: () => number = () => 0;

  constructor(city: string, street: FestiveStreet) {
    this.group.name = 'december lights';
    const greeting = decemberGreeting(DecemberLights.today(), city);
    if (!greeting) return;
    const wires = new Builder();
    const halves = [new Builder(), new Builder()];
    const { half, height } = street;
    const sag = 1.25;
    const lineAt = (t: number) => height - sag * (1 - (2 * t - 1) ** 2);
    street.at.forEach((z, s) => {
      for (const side of [-1, 1]) wires.cylinder(0x4b5563, 0.05, height + 0.1, street.x + side * half, 0, z, { sides: 5, solid: false });
      // The wire in straight lengths, a bulb under each joint and one between
      const lengths = 10;
      for (let i = 0; i < lengths; i++) {
        const a = i / lengths;
        const b = (i + 1) / lengths;
        const dx = (2 * half) / lengths;
        const dy = lineAt(b) - lineAt(a);
        wires.box(0x1f2937, Math.hypot(dx, dy), 0.025, 0.025, street.x - half + (a + 0.5 / lengths) * 2 * half, (lineAt(a) + lineAt(b)) / 2, z, { roll: Math.atan2(dy, dx), solid: false });
      }
      const count = 24;
      for (let i = 1; i < count; i++) {
        const t = i / count;
        const bulb = i === count / 2 ? null : new THREE.OctahedronGeometry(0.13).scale(1, 1.35, 1);
        if (bulb) halves[i % 2].shape(BULBS[(i + s) % BULBS.length], bulb, street.x - half + t * 2 * half, lineAt(t) - 0.16, z, { glow: true });
      }
      // The star
      for (const [turn, long] of [[0, 1.5], [Math.PI / 2, 1.5], [Math.PI / 4, 0.85], [-Math.PI / 4, 0.85]]) {
        halves[s % 2].shape(0xffe08a, new THREE.OctahedronGeometry(0.5).scale(0.13, long * 0.62, 0.08), street.x, lineAt(0.5) - 0.75, z, { roll: turn, glow: true });
      }
    });
    this.group.add(wires.build('december wires', { scattered: true }));
    for (const h of halves) {
      const lit = h.build('december bulbs', { scattered: true });
      lit.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (mesh.isMesh) this.halves.push(mesh.material as THREE.MeshBasicMaterial);
      });
      this.group.add(lit);
    }
    // After dark each star has a glow of its own
    this.group.add(lampHalos(street.at.map((z) => ({ x: street.x, y: lineAt(0.5) - 0.75, z })), 3.2, 0xffd27a, 0.7));
    for (const z of street.greet) {
      for (const way of [0, Math.PI]) {
        const board = signBoard(greeting, 7.6, 1.3, '#7f1d1d', '#fde68a');
        board.position.set(street.x, height - 0.35, z + (way ? -0.06 : 0.06));
        board.rotation.y = way;
        this.group.add(board);
      }
    }
  }

  public update(delta: number): void {
    if (this.halves.length === 0) return;
    this.clock += delta;
    const phase = Math.floor(this.clock / 0.8) % 2;
    if (phase === this.phase) return;
    this.phase = phase;
    this.halves.forEach((m, i) => m.color.setScalar(i === phase ? 1.15 : 0.42));
  }
}
