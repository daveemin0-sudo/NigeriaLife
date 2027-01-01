import * as THREE from 'three';

/**
 * The light of a room with its lamps on: pale ceiling with lit panels in it, walls that throw some of it back, a darker
 * floor. Every surface in the room is lit by it from all sides at once, and what is polished shows the lamps, with not
 * one light to work out for each point of the picture. Made once, by the graphics chip, on the way into the first room.
 */
let made: THREE.Texture | null = null;

export function roomReflections(pmrem: THREE.PMREMGenerator): THREE.Texture {
  if (made) return made;
  const scene = new THREE.Scene();
  const glow = (r: number, g: number, b: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), side: THREE.DoubleSide });
  const face = (w: number, h: number, m: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
    p.position.set(x, y, z);
    p.rotation.set(rx, ry, 0);
    scene.add(p);
  };
  const [W, H] = [14, 3.2];
  face(W, W, glow(0.95, 0.93, 0.88), 0, H / 2, 0, Math.PI / 2);
  face(W, W, glow(0.34, 0.32, 0.29), 0, -H / 2, 0, -Math.PI / 2);
  // (the way in is the brighter side: what stands in the room has a light and a dark side)
  const walls = [glow(0.5, 0.49, 0.47), glow(0.95, 0.96, 0.98), glow(0.62, 0.6, 0.56), glow(0.72, 0.7, 0.66)];
  face(W, H, walls[0], 0, 0, -W / 2);
  face(W, H, walls[1], 0, 0, W / 2);
  face(W, H, walls[2], -W / 2, 0, 0, 0, Math.PI / 2);
  face(W, H, walls[3], W / 2, 0, 0, 0, Math.PI / 2);
  const lamp = glow(6.4, 6.25, 5.9);
  for (const x of [-4.2, 0, 4.2]) for (const z of [-4.2, 0, 4.2]) face(0.6, 1.5, lamp, x, H / 2 - 0.02, z, Math.PI / 2);
  made = pmrem.fromScene(scene, 0.02, 0.1, 40).texture;
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.geometry.dispose();
    (m.material as THREE.Material).dispose();
  });
  return made;
}
