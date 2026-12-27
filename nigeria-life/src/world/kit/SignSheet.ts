import * as THREE from 'three';
import { sketch } from './Sketch';

/**
 * Many small signs (a street of shop boards, the banners over a market) drawn on one shared
 * picture and put up as one mesh: a whole street's worth of signage is a single draw. Each sign is
 * a panel of its own colour with its name and a line under it, facing `yaw` (0 faces +z).
 */
interface Pending {
  lines: string[];
  bg: string;
  fg: string;
  w: number;
  h: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
}

const COLS = 4;
const CELL_W = 256;
const CELL_H = 72;

export class SignSheet {
  private readonly signs: Pending[] = [];

  /** A sign `w` by `h` metres, its middle at (x, y, z), facing `yaw` */
  public add(lines: string[], bg: string, fg: string, w: number, h: number, x: number, y: number, z: number, yaw: number): this {
    this.signs.push({ lines, bg, fg, w, h, x, y, z, yaw });
    return this;
  }

  public get count(): number {
    return this.signs.length;
  }

  public build(name = 'signs'): THREE.Mesh | null {
    const n = this.signs.length;
    if (!n || sketch.on) return null;
    const rows = Math.ceil(n / COLS);
    const canvas = document.createElement('canvas');
    canvas.width = COLS * CELL_W;
    canvas.height = Math.min(4096, 2 ** Math.ceil(Math.log2(rows * CELL_H)));
    const g = canvas.getContext('2d')!;
    const H = canvas.height;
    this.signs.forEach((s, i) => {
      const cx = (i % COLS) * CELL_W;
      const cy = Math.floor(i / COLS) * CELL_H;
      g.fillStyle = s.bg;
      g.fillRect(cx, cy, CELL_W, CELL_H);
      g.fillStyle = 'rgba(255,255,255,0.18)';
      g.fillRect(cx, cy + CELL_H - 6, CELL_W, 4);
      g.fillStyle = s.fg;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const [main, sub] = s.lines;
      g.font = `900 ${sub ? 30 : 38}px "Arial Narrow", Arial, sans-serif`;
      g.fillText(main, cx + CELL_W / 2, cy + (sub ? 26 : CELL_H / 2), CELL_W - 12);
      if (sub) {
        g.font = '600 17px Arial, sans-serif';
        g.fillText(sub, cx + CELL_W / 2, cy + 54, CELL_W - 12);
      }
    });
    const pos: number[] = [];
    const uv: number[] = [];
    const nor: number[] = [];
    const ink: number[] = [];
    const m = new THREE.Matrix4();
    const v = new THREE.Vector3();
    const nrm = new THREE.Vector3();
    this.signs.forEach((s, i) => {
      const u0 = ((i % COLS) * CELL_W + 2) / canvas.width;
      const u1 = ((i % COLS) * CELL_W + CELL_W - 2) / canvas.width;
      const v1 = 1 - (Math.floor(i / COLS) * CELL_H + 1) / H;
      const v0 = 1 - (Math.floor(i / COLS) * CELL_H + CELL_H - 1) / H;
      m.makeRotationY(s.yaw).setPosition(s.x, s.y, s.z);
      nrm.set(0, 0, 1).applyMatrix4(new THREE.Matrix4().makeRotationY(s.yaw));
      // Its back: plain tin, one spot of the sign's own ground colour in the dark
      const [bu, bv] = [((i % COLS) * CELL_W + 4) / canvas.width, 1 - (Math.floor(i / COLS) * CELL_H + CELL_H - 12) / H];
      for (const [cx, cy] of [[s.w / 2, -s.h / 2], [-s.w / 2, -s.h / 2], [-s.w / 2, s.h / 2], [s.w / 2, -s.h / 2], [-s.w / 2, s.h / 2], [s.w / 2, s.h / 2]]) {
        v.set(cx, cy, -0.02).applyMatrix4(m);
        pos.push(v.x, v.y, v.z);
        uv.push(bu, bv);
        nor.push(-nrm.x, -nrm.y, -nrm.z);
        ink.push(0.42, 0.42, 0.42);
      }
      const corners = [[-s.w / 2, -s.h / 2, u0, v0], [s.w / 2, -s.h / 2, u1, v0], [s.w / 2, s.h / 2, u1, v1], [-s.w / 2, -s.h / 2, u0, v0], [s.w / 2, s.h / 2, u1, v1], [-s.w / 2, s.h / 2, u0, v1]];
      for (const [cx, cy, cu, cv] of corners) {
        v.set(cx, cy, 0).applyMatrix4(m);
        pos.push(v.x, v.y, v.z);
        uv.push(cu, cv);
        nor.push(nrm.x, nrm.y, nrm.z);
        ink.push(1, 1, 1);
      }
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(ink, 3));
    geo.computeBoundingSphere();
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, vertexColors: true }));
    mesh.name = name;
    mesh.userData.surface = true;
    return mesh;
  }
}

/** Names on the shop boards of a gadget street (made up, the look of Otigba's) */
export const GADGET_SHOPS: Array<[string, string, string]> = [
  ['NAIJA PHONES', 'New · UK-used · Swap', '#1d4ed8'], ['OTIGBA LAPTOPS', 'Laptops · Tablets', '#0f172a'], ['MOBILE DOCTOR', 'Repairs while you wait', '#b91c1c'],
  ['GADGET WORLD', 'Phones · Accessories', '#7c3aed'], ['UK-USED HUB', 'Clean phones · Warranty', '#047857'], ['CHARGERS PLUS', 'Batteries · Cables', '#ea580c'],
  ['IPHONE PLAZA', 'Unlock · Swap · Sell', '#111827'], ['SOUND CITY', 'Earbuds · Speakers', '#be185d'], ['GAME ZONE', 'Consoles · Games', '#4338ca'],
  ['SCREEN MASTERS', 'Screens · Glass · Cases', '#0e7490'], ['DATA KING', 'Routers · MiFi · SIMs', '#15803d'], ['LAPTOP CLINIC', 'Repairs · Upgrades', '#92400e'],
  ['SMART WATCH', 'Watches · Bands', '#334155'], ['PRINTERS & INK', 'Printers · Toner', '#1e3a8a'], ['CCTV PRO', 'Cameras · Install', '#3f3f46'], ['POWER HOUSE', 'Inverters · Solar', '#ca8a04'],
];
