import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** The lower part of a room's walls, as public rooms have it: glazed tiles with grout between, or gloss paint, a white band over it */
export interface DadoLook { /** Lighter and darker of its glaze */ from: [number, number, number]; to: [number, number, number]; grout?: string; /** Metres a tile is across; none for gloss paint */ tile?: number; height: number; /** Metres of wall left open either side of the door's middle */ door?: number }

function glaze({ from, to, grout, tile }: DadoLook): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  const rgb = (v: number[], k: number) => `rgb(${v.map((x) => Math.round(Math.max(0, Math.min(255, x + k)))).join(',')})`;
  if (tile) {
    g.fillStyle = grout ?? '#d4d8d2';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const k = (((i * 7 + j * 13) % 11) - 5) * 1.5;
      const shine = g.createLinearGradient(i * 64, j * 64, i * 64 + 64, j * 64 + 64);
      shine.addColorStop(0, rgb(from, k));
      shine.addColorStop(1, rgb(to, k));
      g.fillStyle = shine;
      g.fillRect(i * 64 + 1.5, j * 64 + 1.5, 61, 61);
    }
  } else {
    // Gloss paint: brushed on, scuffed low down
    g.fillStyle = rgb(from, 0);
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(${i % 2 ? '255,255,255' : '0,0,0'},0.025)`; g.fillRect((i * 97) % 256, (i * 53) % 256, 60 + (i % 5) * 20, 1 + (i % 3)); }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

/** `hw`, `hl`: the room's inner half width and half length */
export function dado(hw: number, hl: number, look: DadoLook): THREE.Group {
  const H = look.height, step = (look.tile ?? 0.3) * 4, door = look.door ?? 1.2;
  const wall = (w: number, h: number, y: number, x: number, z: number, turn: number, out = 0) => {
    const p = new THREE.PlaneGeometry(w, h);
    const uv = p.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / step, (uv.getY(i) * h) / step);
    return p.translate(0, 0, out).rotateY(turn).translate(x, y + h / 2, z);
  };
  const side = hw - door;
  const round = (h: number, y: number, out: number) => mergeGeometries([
    wall(hw * 2, h, y, 0, -hl + 0.02, 0, out), wall(hl * 2, h, y, -hw + 0.02, 0, Math.PI / 2, out), wall(hl * 2, h, y, hw - 0.02, 0, -Math.PI / 2, out),
    wall(side, h, y, -door - side / 2, hl - 0.02, Math.PI, out), wall(side, h, y, door + side / 2, hl - 0.02, Math.PI, out),
  ]);
  const group = new THREE.Group();
  group.name = 'dado';
  group.add(
    new THREE.Mesh(round(H, 0, 0), new THREE.MeshStandardMaterial({ map: glaze(look), roughness: look.tile ? 0.22 : 0.38 })),
    new THREE.Mesh(mergeGeometries([round(0.06, H, 0.015), round(0.09, 0, 0.012)]), new THREE.MeshStandardMaterial({ color: 0xe6e7e1, roughness: 0.4 })),
  );
  return group;
}
