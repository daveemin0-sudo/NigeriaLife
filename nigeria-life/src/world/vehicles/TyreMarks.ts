import * as THREE from 'three';

/**
 * What sliding tyres leave behind: black rubber on the road, and white smoke off the wheels. All the marks
 * there are share one mesh (the oldest is written over by the newest), so a street full of them is one draw
 * call and nothing at all until a car first slides. The smoke is a small fixed set of puffs, used in turn.
 */

const MARKS = 420;
const PUFFS = 12;
const PUFF_LIFE = 1.15;
/** Marks nobody has added to for this long are gone from the road, seconds */
const WORN_AWAY = 150;

let puffTexture: THREE.Texture | null = null;
function puffMap(): THREE.Texture | null {
  if (puffTexture || typeof document === 'undefined') return puffTexture;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  if (!g) return null;
  for (const [x, y, r] of [[32, 32, 28], [22, 26, 16], [43, 28, 16], [28, 43, 16], [42, 42, 14]]) {
    const round = g.createRadialGradient(x, y, 1, x, y, r);
    round.addColorStop(0, 'rgba(255,255,255,0.5)');
    round.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = round;
    g.fillRect(0, 0, 64, 64);
  }
  puffTexture = new THREE.CanvasTexture(c);
  puffTexture.colorSpace = THREE.SRGBColorSpace;
  return puffTexture;
}

/** Rubber on the road: two darker ribs, soft at the sides, and (up the picture) from nothing to as dark as it gets */
function rubberMap(): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 32;
  const g = c.getContext('2d');
  if (!g) return null;
  const image = g.createImageData(16, 32);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 16; x++) {
    const side = Math.abs((x - 7.5) / 8);
    const across = Math.min(1, (1 - side) / 0.3) * (0.72 + 0.28 * Math.min(1, side / 0.5));
    image.data.set([18, 18, 20, Math.round(across * (1 - y / 31) * 255)], (y * 16 + x) * 4);
  }
  g.putImageData(image, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** `dark`: how much rubber went down there, 0 to 1. `mark`: the last piece laid up to it */
interface Edge { ax: number; az: number; bx: number; bz: number; y: number; dark: number; mark: number }

export class TyreMarks {
  public readonly group = new THREE.Group();
  /** Marks laid since the game began (for tests) */
  public laid = 0;
  /** Is it night: the smoke is lit by nothing then, so it is darker */
  public static night: () => boolean = () => false;

  private mesh: THREE.Mesh | null = null;
  private position: THREE.BufferAttribute | null = null;
  private shade: THREE.BufferAttribute | null = null;
  private next = 0;
  private used = 0;
  private still = 0;
  /** The last edge of each track being laid, by wheel */
  private readonly edges = new Map<string, Edge>();
  private puffs: Array<{ sprite: THREE.Sprite; age: number; size: number }> = [];
  private turn = 0;

  constructor() {
    this.group.name = 'tyre marks';
  }

  private ready(): void {
    if (this.mesh) return;
    const geometry = new THREE.BufferGeometry();
    this.position = new THREE.BufferAttribute(new Float32Array(MARKS * 6 * 3), 3);
    this.position.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('position', this.position);
    this.shade = new THREE.BufferAttribute(new Float32Array(MARKS * 6 * 2), 2);
    this.shade.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('uv', this.shade);
    geometry.setDrawRange(0, 0);
    // Rubbed into the road, which shows through it: never a black strip laid on top
    const material = new THREE.MeshBasicMaterial({ map: rubberMap(), transparent: true, opacity: 0.45, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.name = 'skid marks';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    this.group.add(this.mesh);
  }

  /**
   * One wheel sliding over (x, z), its track `width` wide across (dirX, dirZ), the way it is moving.
   * Joined to where the same wheel was last, unless it had stopped sliding since (see lift).
   */
  public lay(wheel: string, x: number, y: number, z: number, dirX: number, dirZ: number, width: number): void {
    this.ready();
    const w = width / 2;
    const edge: Edge = { ax: x - dirZ * w, az: z + dirX * w, bx: x + dirZ * w, bz: z - dirX * w, y: y + 0.02, dark: 0, mark: -1 };
    const last = this.edges.get(wheel);
    if (last) {
      const gap = Math.hypot((last.ax + last.bx) / 2 - x, (last.az + last.bz) / 2 - z);
      if (gap < 0.3) return;
      if (gap < 4) {
        const p = this.position!;
        const at = this.next * 6;
        [[last.ax, last.y, last.az], [last.bx, last.y, last.bz], [edge.bx, edge.y, edge.bz], [last.ax, last.y, last.az], [edge.bx, edge.y, edge.bz], [edge.ax, edge.y, edge.az]]
          .forEach((v, i) => p.setXYZ(at + i, v[0], v[1], v[2]));
        p.needsUpdate = true;
        // It comes on over the first metre or so
        edge.dark = Math.min(1, last.dark + gap * 0.7);
        edge.mark = this.next;
        this.shadeAs(this.next, last.dark, edge.dark);
        this.next = (this.next + 1) % MARKS;
        this.used = Math.min(MARKS, this.used + 1);
        this.mesh!.geometry.setDrawRange(0, this.used * 6);
        this.mesh!.visible = true;
        this.laid += 1;
        this.still = 0;
      }
    }
    this.edges.set(wheel, edge);
  }

  private shadeAs(mark: number, from: number, to: number): void {
    const s = this.shade!;
    [[0, from], [1, from], [1, to], [0, from], [1, to], [0, to]].forEach((v, i) => s.setXY(mark * 6 + i, v[0], v[1]));
    s.needsUpdate = true;
  }

  /** The wheels of this car have gripped again: the mark dies away there, and the next one starts afresh */
  public lift(car: string): void {
    if (this.edges.size === 0) return;
    for (const [key, edge] of this.edges) {
      if (!key.startsWith(car)) continue;
      if (edge.mark >= 0) this.shadeAs(edge.mark, edge.dark, 0);
      this.edges.delete(key);
    }
  }

  /** A puff of smoke off a tyre at (x, z) */
  public puff(x: number, y: number, z: number, size: number): void {
    let p = this.puffs[this.turn];
    if (!p) {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffMap(), color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
      sprite.name = 'tyre smoke';
      this.group.add(sprite);
      p = this.puffs[this.turn] = { sprite, age: 0, size };
    }
    this.turn = (this.turn + 1) % PUFFS;
    p.age = 0;
    p.size = size;
    p.sprite.visible = true;
    p.sprite.position.set(x + (Math.random() - 0.5) * 0.4, y + 0.3, z + (Math.random() - 0.5) * 0.4);
    p.sprite.material.rotation = Math.random() * Math.PI * 2;
    p.sprite.material.color.setHex(TyreMarks.night() ? 0x6b7280 : 0xf1f5f9);
  }

  /** How many puffs are in the air */
  public get smoking(): number {
    return this.puffs.filter((p) => p.sprite.visible).length;
  }

  public update(delta: number): void {
    for (const p of this.puffs) {
      if (!p.sprite.visible) continue;
      p.age += delta;
      const t = p.age / PUFF_LIFE;
      if (t >= 1) {
        p.sprite.visible = false;
        continue;
      }
      p.sprite.position.y += delta * 0.7;
      p.sprite.scale.setScalar(p.size * (0.7 + 1.9 * t));
      p.sprite.material.opacity = 0.62 * Math.min(1, t * 8) * (1 - t);
    }
    if (this.used === 0) return;
    this.still += delta;
    if (this.still > WORN_AWAY) {
      this.used = this.next = 0;
      this.mesh!.geometry.setDrawRange(0, 0);
      this.mesh!.visible = false;
    }
  }
}
