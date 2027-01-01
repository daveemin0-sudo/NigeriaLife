import type { Builder } from './ArchKit';

/** An open flight of steps along z: concrete treads on two steel stringers, a rail each side, a post half-way. `foot` and `head` are where it starts and ends */
export function flight(b: Builder, f: { x: number; half: number; steps: number; foot: { y: number; z: number }; head: { y: number; z: number }; paint?: number; post?: boolean }): void {
  const [steel, paint] = [0x4b5359, f.paint ?? 0x8b2231];
  const [up, along] = [f.head.y - f.foot.y, f.head.z - f.foot.z];
  const [rise, run] = [up / f.steps, along / f.steps];
  const long = Math.hypot(up, along);
  const pitch = -Math.atan2(up, along);
  const [midY, midZ] = [(f.foot.y + f.head.y) / 2, (f.foot.z + f.head.z) / 2];
  for (let s = 0; s < f.steps; s++) {
    const z = f.foot.z + (s + 0.5) * run;
    const y = f.foot.y + rise * (s + 1);
    b.box(0xa9a396, f.half * 2, 0.09, Math.abs(run) + 0.06, f.x, y - 0.09, z, { solid: false }).box(0x7f7a70, f.half * 2, rise - 0.09, 0.05, f.x, y - rise, z - run / 2, { solid: false });
  }
  for (const r of [-1, 1]) {
    const x = f.x + r * (f.half + 0.04);
    b.box(steel, 0.08, 0.42, long, x, midY - 0.36, midZ, { pitch, solid: false });
    for (const y of [0.45, 1.0]) b.box(paint, 0.05, 0.05, long, x, midY + y, midZ, { pitch, solid: false });
    for (let s = 0; s <= f.steps; s += 1.5) b.box(paint, 0.03, 1.0, 0.03, x, f.foot.y + rise * s, f.foot.z + run * s, { solid: false });
  }
  if (f.post !== false) for (const r of [-1, 1]) b.box(steel, 0.16, midY - f.foot.y - 0.3, 0.16, f.x + r * f.half * 0.75, f.foot.y, midZ, { solid: false });
}
