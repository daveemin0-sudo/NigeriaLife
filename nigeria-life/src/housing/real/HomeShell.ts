import * as THREE from 'three';
import { litRoom, shareLight, type LitRoom } from '../../interiors/real/LitRoom';
import { outsideLight } from '../../interiors/real/RoomShell';
import { RENDER_LAYERS } from '../../interiors/InteriorTypes';
import { assetUrl } from '../../assets/assetUrl';
import { STOREY_H, type HomePlan } from '../HomePlan';
import DUPLEX from './duplex-windows.json';

/**
 * The walls, floors, ceilings, windows, stairs and kitchen of a home, built and lit beforehand from its plan
 * (tools/rooms/baked/room_duplex.py): the sun on its floor, the glow in its ceilings, the shade in its corners. What the
 * player owns stands in it where they put it, and is lit as before. The plan's plain shapes stay as what is solid and what
 * a tap finds, and as the home itself should the file not come.
 */
const FILES: Record<string, { file: string; windows: unknown[][] }> = { 'house:4:c:2s:v3': { file: 'duplex', windows: DUPLEX } };
export const hasShell = (plan: HomePlan | null): boolean => !!plan && plan.key in FILES;

/** Surfaces shared by all lit rooms (stage.py), by what the catalogue calls a floor: its surface, its colour, its polish and how blurred that is */
const FLOORS: Record<string, [layer: number, colour: number, polish: number, blur: number]> = {
  ceramic_white: [0, 0xe9ebec, 190, 50], parquet_wood: [1, 0x8a5230, 110, 120], terrazzo: [7, 0xcfd0cc, 190, 50], marble_black: [6, 0x2b3038, 240, 26],
  royal_maroon: [8, 0x5c1226, 0, 255], calacatta_gold: [4, 0xf1ece2, 230, 30], grey_granite: [14, 0x6d747c, 220, 30], chevron_oak: [1, 0x4b2c19, 110, 120],
};
const MORE = [0, 1, 4, 6, 7, 8, 14];
/** What the recipe paints walls and floors that the player may change with */
const PAINT = 0xe9e1d2;
const FLOOR = 0xe6dfd3;

const stored = (hex: number) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b].map((v) => Math.round(Math.sqrt(v) * 255)); };
/** Every corner of the sheets that was laid in this colour */
function marked(meshes: THREE.Mesh[], hex: number): Array<{ g: THREE.BufferGeometry; at: number[] }> {
  const want = stored(hex);
  return meshes.flatMap((m) => {
    const t = m.geometry.getAttribute('tint') as THREE.BufferAttribute | undefined;
    if (!t) return [];
    const at: number[] = [];
    for (let i = 0; i < t.count; i++) if (Math.abs(t.getX(i) * 255 - want[0]) < 1.6 && Math.abs(t.getY(i) * 255 - want[1]) < 1.6 && Math.abs(t.getZ(i) * 255 - want[2]) < 1.6) at.push(i);
    return at.length ? [{ g: m.geometry, at }] : [];
  });
}
let paints: Map<LitRoom, { walls: ReturnType<typeof marked>; floors: ReturnType<typeof marked> }> | null = null;

/** The garden and the sky, a part of one picture behind every window */
function outlook(windows: unknown[][], up: boolean): THREE.Mesh {
  const at: number[] = [], uv: number[] = [];
  for (const [side, wall, y, c, lo, hi, w] of windows as Array<[string, number, number, number, number, number, number]>) {
    if ((y > 0) !== up) continue;
    const s = side === 'back' || side === 'left' ? 1 : -1, d = wall - s * 0.27, a = c - w / 2, b = c + w / 2;
    const P = (q: number, h: number) => (side === 'back' || side === 'front' ? [q, h, d] : [d, h, q]);
    const from = 0.5 + 0.34 * Math.sin(c * 1.7 + wall), U = (q: number) => from + ((q - c) / 9) * (side === 'back' || side === 'right' ? 1 : -1), V = (h: number) => (up ? 0.36 : 0.1) + h * 0.22;
    for (const [q, h] of [[a, lo], [b, lo], [b, hi], [a, lo], [b, hi], [a, hi]]) { at.push(...P(q, y + h)); uv.push(U(q), V(h)); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (!view) {
    const map = new THREE.TextureLoader().load(assetUrl('textures/rooms/garden.webp'));
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = THREE.MirroredRepeatWrapping;
    view = new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide, fog: false });
    view.color = outsideLight;
  }
  const mesh = new THREE.Mesh(g, view);
  mesh.name = 'outside the windows';
  mesh.layers.set(RENDER_LAYERS.INTERIOR);
  return mesh;
}
let view: THREE.MeshBasicMaterial | null = null;

const NOTHING = new THREE.MeshBasicMaterial({ visible: false });

export class HomeShell {
  /** All of it, in the home's own space; what is upstairs comes and goes with that floor */
  private readonly parts: THREE.Object3D[] = [];
  private readonly lids: [THREE.Group[], THREE.Group[]] = [[], []];
  private readonly floors: [THREE.Group, THREE.Group] = [new THREE.Group(), new THREE.Group()];
  private above = false;
  private ceiling: THREE.Mesh | null = null;
  public lampsOn = 1;

  public static load(plan: HomePlan): Promise<LitRoom | null> {
    const low = typeof window !== 'undefined' && /veryLow|low/.test(localStorage.getItem('nigerialife.graphics') ?? '');
    return litRoom(FILES[plan.key].file, low ? 256 : 512, MORE);
  }

  private readonly lit: LitRoom;

  constructor(home: THREE.Group, plan: HomePlan, lit: LitRoom, upper: THREE.Group | null) {
    this.lit = lit;
    const gone = NOTHING;
    const plain = (o: THREE.Object3D) => o.traverse((n) => { if ((n as THREE.Mesh).isMesh) (n as THREE.Mesh).material = gone; });
    const away = /^(floor |home_partition$|door_frame$|wall finish$|pop ceiling$|home_front_wall$|entrance_frame$|fitting (counter|sink|basin)$|upper floor edges$|stairwell glass$|window$)/;
    for (const o of [...home.children, ...(upper?.children ?? [])]) {
      if (away.test(o.name)) o.visible = false;
      // (taps and the way the camera sees past walls go by these)
      else if (/^(home stairs|stairwell rail|interior_floor_upper)$/.test(o.name)) plain(o);
    }
    const shell = home.getObjectByName('interior_room_shell');
    for (const o of shell?.children ?? []) plain(o);
    home.updateWorldMatrix(true, true);
    lit.place(home.getWorldPosition(new THREE.Vector3()));
    this.floors.forEach((g, i) => { g.name = 'lit_room'; g.userData.storey = i; });
    for (const [name, list] of lit.things) {
      const up = name.startsWith('up_') ? 1 : 0, what = name.replace(/^up_/, ''), mine = list.map((m) => m.clone());
      const wall = /^wall_(back|left|right)$/.exec(what)?.[1];
      const on = wall ? (up ? upper?.getObjectByName(`upper_wall_${wall}`) : shell?.getObjectByName(`shell_wall_${wall}`)) as THREE.Mesh | undefined : undefined;
      if (on) {
        on.material = gone;
        for (const m of mine) { m.position.sub(on.position); if (up) m.position.y -= STOREY_H; on.add(m); this.parts.push(m); }
        continue;
      }
      const g = new THREE.Group();
      g.add(...mine);
      // (the ceiling, the wall with the front door and the light well are seen only from inside)
      if (/^(over|front|well)$/.test(what)) this.lids[up].push(g);
      this.floors[up].add(g);
    }
    for (const i of [0, 1]) { const o = outlook(FILES[plan.key].windows, i === 1); this.floors[i].add(o); this.lids[i].push(this.floors[i].children.at(-1) as THREE.Group); }
    home.add(...this.floors);
    this.parts.push(...this.floors);
    for (const g of this.floors) g.traverse((o) => { if (o.name.startsWith('lit ') && !o.name.endsWith('glass')) o.onBeforeRender = () => shareLight(0.3, this.lampsOn); });
    if (!paints) paints = new Map();
    if (!paints.has(lit)) { const all = [...lit.things.values()].flat(); paints.set(lit, { walls: marked(all, PAINT), floors: marked(all, FLOOR) }); }
  }

  /** The player's own colour on the walls; null for how it was decorated */
  public paint(hex: number | null): void {
    const c = stored(hex ?? PAINT);
    for (const { g, at } of paints!.get(this.lit)!.walls) { const t = g.getAttribute('tint') as THREE.BufferAttribute; for (const i of at) t.setXYZ(i, c[0] / 255, c[1] / 255, c[2] / 255); t.needsUpdate = true; }
  }

  /** The player's own floor (FLOOR_STYLES); null for the one it was decorated with */
  public lay(style: string | null): void {
    const [layer, colour, polish, blur] = (style && FLOORS[style]) || [5, FLOOR, 230, 36], c = stored(colour), n = Math.max(0, this.lit.layers.indexOf(layer));
    for (const { g, at } of paints!.get(this.lit)!.floors) {
      const t = g.getAttribute('tint') as THREE.BufferAttribute, m = g.getAttribute('matter') as THREE.BufferAttribute;
      for (const i of at) { t.setXYZ(i, c[0] / 255, c[1] / 255, c[2] / 255); m.setXYZW(i, n, polish, 0, blur); }
      t.needsUpdate = m.needsUpdate = true;
    }
  }

  /** `eye`: the camera is in the house. Otherwise it looks down into it: no ceilings, and the inner walls cut at the waist */
  public look(home: THREE.Group, storey: number, eye: boolean): void {
    // (the plain ceiling that any room gets for an eye inside it)
    if (eye && this.ceiling?.parent !== home) {
      this.ceiling = home.children.find((o) => o.name === 'inside view ceiling') as THREE.Mesh | undefined ?? null;
      if (this.ceiling) this.ceiling.material = NOTHING;
    }
    this.floors[1].visible = storey === 1;
    this.lids[0].forEach((g) => { g.visible = eye && storey === 0; });
    this.lids[1].forEach((g) => { g.visible = eye && storey === 1; });
    if (this.above === eye) {
      this.above = !eye;
      for (const m of this.lit.materials) { if (eye) delete m.defines.CUT; else m.defines.CUT = ''; m.needsUpdate = true; }
    }
    if (!eye) for (const m of this.lit.materials) m.uniforms.cut.value = storey * STOREY_H + 1.25;
  }

  public clear(): void {
    for (const p of this.parts) p.removeFromParent();
    for (const m of this.lit.materials) if (this.above) { delete m.defines.CUT; m.needsUpdate = true; }
  }
}
