import * as THREE from 'three';

/**
 * The windows of the city: one sheet of small pictures (curtains, louvres, blinds, burglar bars,
 * roller shutters, shop displays) that every building's windows are cut from, and the same sheet as
 * it looks after dark, when some rooms have the light on and some do not.
 *
 * A window is then two triangles instead of a flat blue box, and the walls' own trim is drawn from
 * the same sheet (its last cell is plain white, coloured by the vertices), so a whole building's
 * front is one draw call whatever hangs on it. One material for all three cities.
 */

const COLS = 4;
const ROWS = 5;
const CELL = 128;

/** Which pictures a window may be cut from */
export type WindowKind = 'home' | 'office' | 'glass' | 'shutter' | 'display' | 'door' | 'blocks' | 'plain';
const CELLS: Record<WindowKind, number[]> = {
  home: [0, 1, 2, 3, 4, 5, 6, 7],
  office: [8, 9, 10, 11],
  glass: [12, 13],
  shutter: [14],
  display: [15, 16],
  door: [17],
  blocks: [18],
  plain: [19],
};

/** The cell for the `n`th window of a kind: neighbours differ, and the same window is the same every time */
export function windowCell(kind: WindowKind, n: number): number {
  const list = CELLS[kind];
  // Knuth's multiplier: spreads neighbouring numbers over the list
  return list[(Math.imul(n | 0, 2654435761) >>> 8) % list.length];
}

type Pen = CanvasRenderingContext2D;

function louvres(g: Pen, x: number, y: number, w: number, h: number, glass: string, edge: string): void {
  g.fillStyle = glass;
  g.fillRect(x, y, w, h);
  g.fillStyle = edge;
  for (let i = 0; i < 9; i++) g.fillRect(x, y + (i * h) / 9, w, 2);
}

function curtains(g: Pen, x: number, y: number, w: number, h: number, hex: string, drawn: number): void {
  for (const side of [0, 1]) {
    const cw = w * drawn;
    const cx = side ? x + w - cw : x;
    g.fillStyle = hex;
    g.fillRect(cx, y, cw, h);
    g.fillStyle = 'rgba(0,0,0,0.16)';
    for (let i = 0; i < 4; i++) g.fillRect(cx + (i * cw) / 4, y, cw / 9, h);
  }
}

function frame(g: Pen, x: number, y: number, w: number, h: number, hex: string, thick: number, mullions: number[] = [0.5], bars: number[] = []): void {
  g.fillStyle = hex;
  g.fillRect(x, y, w, thick);
  g.fillRect(x, y + h - thick, w, thick);
  g.fillRect(x, y, thick, h);
  g.fillRect(x + w - thick, y, thick, h);
  for (const m of mullions) g.fillRect(x + w * m - thick / 2, y, thick, h);
  for (const b of bars) g.fillRect(x, y + h * b - thick / 2, w, thick);
}

function burglarBars(g: Pen, x: number, y: number, w: number, h: number, hex: string): void {
  g.strokeStyle = hex;
  g.lineWidth = 3;
  g.beginPath();
  for (let i = 1; i < 6; i++) { g.moveTo(x + (w * i) / 6, y); g.lineTo(x + (w * i) / 6, y + h); }
  for (const r of [0.33, 0.66]) { g.moveTo(x, y + h * r); g.lineTo(x + w, y + h * r); }
  g.stroke();
}

/** Draws one cell, by day or by night. By night only what gives light is drawn; the rest stays black. */
function drawCell(g: Pen, cell: number, night: boolean): void {
  const S = CELL;
  const black = '#000000';
  const all = (hex: string) => { g.fillStyle = hex; g.fillRect(0, 0, S, S); };
  all(night ? black : '#d8d2c4');
  const x = 6, y = 6, w = S - 12, h = S - 12;
  if (cell < 8) {
    // Homes: louvred or sliding panes behind bars, a curtain in most. By night: a warm bulb, a white
    // energy-saver, the blue of a television, or nobody in.
    const lit = ['#ffcf7a', black, '#ffe2a8', '#f3f6ff', black, '#ffc25e', '#5f86c9', '#ffd68c'][cell];
    const cloth = ['#b45309', '#1d4ed8', '#e7d3a8', '#0f766e', '#f1f5f9', '#9f1239', '#6d28d9', '#a3a34a'][cell];
    if (night) {
      g.fillStyle = lit;
      g.fillRect(x, y, w, h);
      if (lit !== black) {
        g.globalAlpha = 0.45;
        curtains(g, x, y, w, h, cloth, 0.3);
        g.globalAlpha = 1;
      }
      frame(g, x, y, w, h, black, 6);
      burglarBars(g, x, y, w, h, black);
      return;
    }
    const pane = g.createLinearGradient(0, 0, S, S);
    pane.addColorStop(0, '#4f6b7c');
    pane.addColorStop(0.45, '#22323d');
    pane.addColorStop(1, '#17222b');
    g.fillStyle = pane;
    g.fillRect(x, y, w, h);
    curtains(g, x, y, w, h, cloth, [0.36, 0.2, 0.5, 0.26, 0.3, 0.44, 0.18, 0.34][cell]);
    if (cell % 3 === 1) {
      g.globalAlpha = 0.5;
      louvres(g, x, y, w, h, '#6f8b98', '#c7d3d8');
      g.globalAlpha = 1;
    }
    frame(g, x, y, w, h, cell % 2 ? '#efe9dc' : '#cfc6b4', 7);
    burglarBars(g, x, y, w, h, '#262b31');
    return;
  }
  if (cell < 12) {
    // Offices: aluminium frames, blinds at different heights, tube light at night
    const n = cell - 8;
    if (night) {
      g.fillStyle = ['#eaf2ff', '#fff1cf', black, '#cfe0f5'][n];
      g.fillRect(x, y, w, h);
      g.fillStyle = 'rgba(0,0,0,0.55)';
      if (n !== 2) for (let i = 0; i < 6 + n; i++) g.fillRect(x, y + i * 7, w, 3);
      frame(g, x, y, w, h, black, 5, [0.5], [0.3]);
      return;
    }
    const pane = g.createLinearGradient(0, 0, S * 0.6, S);
    pane.addColorStop(0, '#9fc0d4');
    pane.addColorStop(0.5, '#3b5a70');
    pane.addColorStop(1, '#1e3342');
    g.fillStyle = pane;
    g.fillRect(x, y, w, h);
    g.fillStyle = '#d9dcd8';
    for (let i = 0; i < [4, 9, 0, 6][n]; i++) g.fillRect(x, y + i * 7, w, 5);
    frame(g, x, y, w, h, '#dfe3e6', 5, [0.5], [0.3]);
    return;
  }
  if (cell < 14) {
    // Tinted curtain wall: the sky in it by day, a floor lit here and there by night
    const n = cell - 12;
    if (night) {
      for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
        const on = ((i * 5 + j * 3 + n * 7) % 11) < 5;
        g.fillStyle = on ? (j % 2 ? '#dcebff' : '#ffe9bd') : '#05080c';
        g.fillRect((i * S) / 4 + 3, (j * S) / 3 + 5, S / 4 - 6, S / 3 - 12);
      }
      return;
    }
    const sky = g.createLinearGradient(0, 0, S, S);
    sky.addColorStop(0, n ? '#8fb7cf' : '#b7d3e2');
    sky.addColorStop(0.5, '#41708c');
    sky.addColorStop(1, '#1d3d52');
    g.fillStyle = sky;
    g.fillRect(0, 0, S, S);
    g.fillStyle = 'rgba(255,255,255,0.14)';
    g.beginPath(); g.moveTo(S * 0.1, 0); g.lineTo(S * 0.5, 0); g.lineTo(S * 0.2, S); g.lineTo(0, S); g.fill();
    g.fillStyle = '#16232c';
    for (let i = 0; i <= 4; i++) g.fillRect((i * S) / 4 - 2, 0, 4, S);
    for (let j = 0; j <= 3; j++) g.fillRect(0, (j * S) / 3 - 4, S, 8);
    return;
  }
  if (cell === 14) {
    // A roller shutter, down
    if (night) return;
    for (let i = 0; i < 16; i++) {
      const s = g.createLinearGradient(0, i * 8, 0, i * 8 + 8);
      s.addColorStop(0, '#c3cad0'); s.addColorStop(0.7, '#8d979f'); s.addColorStop(1, '#5c656d');
      g.fillStyle = s;
      g.fillRect(0, i * 8, S, 8);
    }
    g.fillStyle = '#3b434a';
    g.fillRect(0, S - 7, S, 7);
    g.fillRect(S / 2 - 6, S - 16, 12, 8);
    return;
  }
  if (cell === 15 || cell === 16) {
    // A shop window: shelves of goods, lit after dark
    const goods = cell === 15 ? ['#dc2626', '#facc15', '#2563eb', '#16a34a', '#f97316', '#f8fafc'] : ['#f8fafc', '#a855f7', '#0ea5e9', '#f472b6', '#111827', '#fbbf24'];
    g.fillStyle = night ? '#ffe9b8' : '#2c3b46';
    g.fillRect(4, 4, S - 8, S - 8);
    for (let j = 0; j < 3; j++) {
      const base = 40 + j * 37;
      for (let i = 0; i < 9; i++) {
        const tall = 14 + ((i * 7 + j * 5) % 11);
        g.fillStyle = goods[(i * 5 + j * 2) % goods.length];
        g.globalAlpha = night ? 0.85 : 1;
        g.fillRect(9 + i * 12.4, base - tall, 10, tall);
      }
      g.globalAlpha = 1;
      g.fillStyle = night ? '#6b5836' : '#d7dde1';
      g.fillRect(5, base, S - 10, 4);
    }
    if (!night) {
      g.fillStyle = 'rgba(255,255,255,0.13)';
      g.beginPath(); g.moveTo(20, 4); g.lineTo(60, 4); g.lineTo(24, S - 4); g.lineTo(4, S - 4); g.lineTo(4, 40); g.fill();
    }
    frame(g, 0, 0, S, S, night ? black : '#e2e6e9', 5, [0.5]);
    return;
  }
  if (cell === 17) {
    // A glazed double door
    g.fillStyle = night ? '#ffe3ab' : '#30444f';
    g.fillRect(6, 6, S - 12, S - 6);
    frame(g, 0, 0, S, S, night ? black : '#b9c0c6', 9, [0.5], [0.42]);
    g.fillStyle = night ? black : '#f2f4f5';
    g.fillRect(S / 2 - 16, S * 0.5, 4, 26);
    g.fillRect(S / 2 + 12, S * 0.5, 4, 26);
    return;
  }
  if (cell === 18) {
    // Pierced screen blocks, as round a stair or along a balcony
    if (night) return;
    all('#e4dcc9');
    g.fillStyle = '#4a443c';
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const cx = i * 32 + 16, cy = j * 32 + 16;
      g.beginPath();
      g.moveTo(cx, cy - 11); g.lineTo(cx + 11, cy); g.lineTo(cx, cy + 11); g.lineTo(cx - 11, cy);
      g.fill();
    }
    return;
  }
  all(night ? black : '#ffffff');
}

function sheet(night: boolean): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  // After dark a window is a patch of light: half the detail does
  const scale = night ? 0.5 : 1;
  canvas.width = COLS * CELL * scale;
  canvas.height = ROWS * CELL * scale;
  const g = canvas.getContext('2d');
  if (!g) return null;
  for (let cell = 0; cell < COLS * ROWS; cell++) {
    g.save();
    g.scale(scale, scale);
    g.translate((cell % COLS) * CELL, Math.floor(cell / COLS) * CELL);
    g.beginPath();
    g.rect(0, 0, CELL, CELL);
    g.clip();
    drawCell(g, cell, night);
    g.restore();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

let material: THREE.MeshStandardMaterial | null = null;
/** The one material every painted window in the city wears */
export function windowMaterial(): THREE.MeshStandardMaterial {
  if (!material) {
    material = new THREE.MeshStandardMaterial({
      map: sheet(false),
      emissiveMap: sheet(true),
      emissive: 0xffffff,
      emissiveIntensity: 0,
      vertexColors: true,
      roughness: 0.62,
      metalness: 0.05,
    });
    material.name = 'city windows';
  }
  return material;
}

let power = 1;
/** NEPA's light in the area: on (1), or off, when only the houses with a generator running show a faint light */
export function setWindowPower(on: boolean): void {
  power = on ? 1 : 0.3;
}

/** How strongly the lit rooms show: 0 by day, 1 through the night */
export function setWindowsLit(glow: number): void {
  if (material) material.emissiveIntensity = glow * 1.05 * power;
}

const colour = new THREE.Color();
const corner = new THREE.Vector3();
const facing = new THREE.Vector3();
const normalMatrix = new THREE.Matrix3();

/**
 * Collects windows and plain trim as flat rectangles and makes one geometry of them.
 * Everything is given by a matrix whose +Z looks out of the wall.
 */
export class WindowSheet {
  private position: number[] = [];
  private normal: number[] = [];
  private uv: number[] = [];
  private colours: number[] = [];

  public get vertices(): number {
    return this.position.length / 3;
  }

  /** A rectangle w by h about the matrix's origin, facing its +Z, cut from a cell and tinted */
  public pane(at: THREE.Matrix4, w: number, h: number, cell: number, tint = 0xffffff): void {
    // A hair inside the cell, so its neighbours never bleed in at a distance
    const inset = 0.012;
    const u0 = ((cell % COLS) + inset) / COLS;
    const u1 = ((cell % COLS) + 1 - inset) / COLS;
    const v1 = 1 - (Math.floor(cell / COLS) + inset) / ROWS;
    const v0 = 1 - (Math.floor(cell / COLS) + 1 - inset) / ROWS;
    colour.setHex(tint);
    normalMatrix.getNormalMatrix(at);
    facing.set(0, 0, 1).applyMatrix3(normalMatrix).normalize();
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
      corner.set((sx * w) / 2, (sy * h) / 2, 0).applyMatrix4(at);
      this.position.push(corner.x, corner.y, corner.z);
      this.normal.push(facing.x, facing.y, facing.z);
      this.uv.push(sx < 0 ? u0 : u1, sy < 0 ? v0 : v1);
      this.colours.push(colour.r, colour.g, colour.b);
    }
  }

  public build(): THREE.BufferGeometry | null {
    if (this.position.length === 0) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.colours, 3));
    g.computeBoundingSphere();
    this.position = [];
    this.normal = [];
    this.uv = [];
    this.colours = [];
    return g;
  }
}
