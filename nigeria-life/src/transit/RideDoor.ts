import * as THREE from 'three';

/**
 * The passenger's door of a car that comes to pick somebody up, cut out of the car itself: the same pressed skin, paint,
 * window and handle, swinging on its front edge, with the dark of the doorway left behind it. Only seen once it opens.
 */

/** The outline of a door on the car's side, front edge first: convex pieces of [z, height], so that it can go round a wheel arch */
export type DoorOutline = Array<Array<[z: number, y: number]>>;

/** The back door of the old saloon the taxis are */
export const SALOON_DOOR: DoorOutline = [
  [[-0.24, 0.74], [-0.24, 1], [-0.32, 1.405], [-1.03, 1.405], [-1.2, 1], [-1.14, 0.74]],
  [[-0.24, 0.42], [-0.24, 0.74], [-1.07, 0.74], [-0.88, 0.42]],
  [[-0.24, 0.215], [-0.24, 0.42], [-0.88, 0.42], [-0.86, 0.215]],
];

type Corner = { at: THREE.Vector3; normal: THREE.Vector3; uv: THREE.Vector2; colour: THREE.Color };

const between = (a: Corner, b: Corner, t: number): Corner => ({ at: a.at.clone().lerp(b.at, t), normal: a.normal.clone().lerp(b.normal, t), uv: a.uv.clone().lerp(b.uv, t), colour: a.colour.clone().lerp(b.colour, t) });

/** What is left of a triangle inside one convex piece of the outline */
function clip(corners: Corner[], piece: Array<[number, number]>): Corner[] {
  let area = 0;
  piece.forEach(([z, y], i) => { const [z2, y2] = piece[(i + 1) % piece.length]; area += z * y2 - z2 * y; });
  const round = Math.sign(area);
  let left = corners;
  for (let i = 0; i < piece.length && left.length; i++) {
    const [z, y] = piece[i];
    const [z2, y2] = piece[(i + 1) % piece.length];
    const side = (c: Corner) => ((z2 - z) * (c.at.y - y) - (y2 - y) * (c.at.z - z)) * round;
    const next: Corner[] = [];
    left.forEach((a, k) => {
      const b = left[(k + 1) % left.length];
      const [da, db] = [side(a), side(b)];
      if (da >= 0) next.push(a);
      if ((da > 0 && db < 0) || (da < 0 && db > 0)) next.push(between(a, b, da / (da - db)));
    });
    left = next;
  }
  return left;
}

function shapeOf(corners: Corner[], from: THREE.Vector3): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(corners.flatMap((c) => [c.at.x - from.x, c.at.y - from.y, c.at.z - from.z]), 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(corners.flatMap((c) => c.normal.toArray()), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(corners.flatMap((c) => c.uv.toArray()), 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(corners.flatMap((c) => c.colour.toArray()), 3));
  return g;
}

const DARK = new THREE.MeshBasicMaterial({ color: 0x0b0b0c, side: THREE.DoubleSide });

/** The door on the car's right (-x), as it is in `car`'s own space; null where the car has no skin there */
export function cutDoor(car: THREE.Object3D, outline: DoorOutline, belt: number, lining: THREE.Material): { hinge: THREE.Group; gap: THREE.Mesh } | null {
  car.updateWorldMatrix(true, true);
  const into = new THREE.Matrix4().copy(car.matrixWorld).invert();
  const cut = new Map<THREE.Material, Corner[]>();
  car.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || o.name === 'car shadow' || Array.isArray(mesh.material)) return;
    for (let p: THREE.Object3D | null = o; p; p = p.parent) if (p.name.startsWith('wheel_')) return;
    const g = mesh.geometry;
    const [pos, nor, uv, col, list] = [g.getAttribute('position'), g.getAttribute('normal'), g.getAttribute('uv'), g.getAttribute('color'), g.index];
    const m = new THREE.Matrix4().multiplyMatrices(into, mesh.matrixWorld);
    const turn = new THREE.Matrix3().getNormalMatrix(m);
    const corner = (i: number): Corner => ({
      at: new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(m),
      normal: nor ? new THREE.Vector3().fromBufferAttribute(nor, i).applyMatrix3(turn).normalize() : new THREE.Vector3(-1, 0, 0),
      uv: uv ? new THREE.Vector2().fromBufferAttribute(uv as THREE.BufferAttribute, i) : new THREE.Vector2(),
      colour: col ? new THREE.Color(col.getX(i), col.getY(i), col.getZ(i)) : new THREE.Color(1, 1, 1),
    });
    for (let i = 0; i < (list?.count ?? pos.count); i += 3) {
      const tri = [0, 1, 2].map((k) => corner(list ? list.getX(i + k) : i + k));
      // (the skin of that side, not the seats or the floor inside it)
      if (tri.some((c) => c.at.x > -0.5) || tri[0].normal.x + tri[1].normal.x + tri[2].normal.x > -0.9) continue;
      for (const piece of outline) {
        const left = clip(tri, piece);
        const into = cut.get(mesh.material) ?? cut.set(mesh.material, []).get(mesh.material)!;
        for (let k = 1; k + 1 < left.length; k++) into.push(left[0], left[k], left[k + 1]);
      }
    }
  });
  const all = [...cut.values()].flat();
  if (all.length < 12) return null;
  const front = Math.max(...all.map((c) => c.at.z));
  const edge = all.filter((c) => c.at.z > front - 0.05);
  const at = new THREE.Vector3(edge.reduce((x, c) => x + c.at.x, 0) / edge.length, 0, front);

  const hinge = new THREE.Group();
  hinge.name = 'passenger door';
  hinge.position.copy(at);
  for (const [material, corners] of cut) if (corners.length) hinge.add(new THREE.Mesh(shapeOf(corners, at), material));
  // Its inside: a trimmed panel up to the window, a hand in from the skin, and the edges that close the two together
  const THICK = 0.055;
  const panel = [...cut].filter(([m]) => m.name !== 'glass').flatMap(([, c]) => c);
  const inner: number[] = [];
  for (let i = 0; i < panel.length; i += 3) {
    const tri = panel.slice(i, i + 3);
    if (tri.some((c) => c.at.y > belt - 0.02)) continue;
    for (const c of tri) inner.push(c.at.x + THICK - at.x, c.at.y, c.at.z - at.z);
  }
  const skinAt = (y: number, z: number) => panel.reduce((best, c) => { const d = Math.hypot(c.at.y - y, c.at.z - z); return d < best.d ? { d, x: c.at.x } : best; }, { d: Infinity, x: at.x }).x;
  const rim: Array<[number, number]> = outline.flatMap((piece) => piece.slice(piece.length >> 1).filter(([, y]) => y <= belt)).sort((a, b) => b[1] - a[1]);
  for (let i = 0; i + 1 < rim.length; i++) {
    const [[z1, y1], [z2, y2]] = [rim[i], rim[i + 1]];
    const [x1, x2] = [skinAt(y1, z1), skinAt(y2, z2)];
    const quad = [[x1, y1, z1], [x2, y2, z2], [x2 + THICK, y2, z2], [x1 + THICK, y1, z1]];
    for (const k of [0, 1, 2, 0, 2, 3]) inner.push(quad[k][0] - at.x, quad[k][1], quad[k][2] - at.z);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(inner, 3));
  g.computeVertexNormals();
  hinge.add(new THREE.Mesh(g, lining));
  hinge.visible = false;

  // The doorway: the same shape, dark, laid over the shut door that the car still has
  const gap = new THREE.Mesh(shapeOf(all, new THREE.Vector3(0.008, 0, 0)), DARK);
  gap.name = 'doorway';
  gap.visible = false;
  return { hinge, gap };
}
