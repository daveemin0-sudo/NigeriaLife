import * as THREE from 'three';
import type { Builder } from '../kit/ArchKit';

/**
 * An airfield's fence: chain link between galvanised posts, arms leaning out at the top with three strands of barbed
 * wire, a concrete kerb along its foot. The link is one see-through sheet however long the fence is.
 */

let link: THREE.MeshStandardMaterial | null = null;
function chainLink(): THREE.MeshStandardMaterial {
  if (link) return link;
  // One metre of it: diamonds of wire below, the strands above. Left out of the street's photographs by its name
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.strokeStyle = '#a9afb3';
  g.lineWidth = 3.2;
  for (let i = -128; i <= 256; i += 16) {
    g.beginPath();
    g.moveTo(i, 0); g.lineTo(i + 128, 128);
    g.moveTo(i, 0); g.lineTo(i - 128, 128);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  link = new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.6, metalness: 0.4 });
  link.name = 'chain link wire';
  return link;
}

/** Runs of fence, [x0, z0, x1, z1]; the posts go into `b`, which also makes it solid; the sheet of wire is returned */
export function chainFence(b: Builder, runs: ReadonlyArray<readonly [number, number, number, number]>, high = 2.5, step = 3): THREE.Mesh {
  const [at, uv, normal]: number[][] = [[], [], []];
  for (const [x0, z0, x1, z1] of runs) {
    const long = Math.hypot(x1 - x0, z1 - z0);
    const [dx, dz] = [(x1 - x0) / long, (z1 - z0) / long];
    const quad = (y0: number, y1: number, out: number) => {
      const p = (s: number, y: number, o: number) => [x0 + dx * s + dz * o, y, z0 + dz * s - dx * o];
      for (const [s, top] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
        at.push(...p(s * long, top ? y1 : y0, top ? out : 0));
        uv.push(s * long * 1.25, (top ? y1 : y0) * 1.25);
        normal.push(dz, 0.3, -dx);
      }
    };
    quad(0.12, high, 0);
    quad(high, high + 0.42, 0.32);
    const posts = Math.max(1, Math.round(long / step));
    for (let i = 0; i <= posts; i++) {
      const [x, z] = [x0 + (dx * long * i) / posts, z0 + (dz * long * i) / posts];
      b.box(0x9aa1a5, 0.07, high + 0.1, 0.07, x, 0, z, { solid: false });
    }
    const along = Math.abs(dx) > Math.abs(dz);
    b.box(0xa8a294, along ? long : 0.22, 0.14, along ? 0.22 : long, (x0 + x1) / 2, 0, (z0 + z1) / 2, { solid: false });
    b.occupy(Math.min(x0, x1) - 0.12, Math.max(x0, x1) + 0.12, Math.min(z0, z1) - 0.12, Math.max(z0, z1) + 0.12, high);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  const m = new THREE.Mesh(g, chainLink());
  m.name = 'chain link wire';
  m.userData.surface = true;
  return m;
}
