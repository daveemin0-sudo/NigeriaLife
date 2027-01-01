import * as THREE from 'three';
import { assetUrl } from '../../assets/assetUrl';
import { EventClock } from '../places/LiveEvents';

/**
 * Victoria Island from the top of a building, through the glass of a rooftop's three open sides: pictures taken in the
 * game from where the place stands, by day, at dusk and after dark. The one for the hour is fetched as the player comes.
 */
type Hour = 'day' | 'dusk' | 'night';
const at = (hour: number): Hour => (hour >= 6.6 && hour < 17.9 ? 'day' : (hour >= 17.9 && hour < 19.4) || (hour >= 5.6 && hour < 6.6) ? 'dusk' : 'night');
/** Each side's strip of the picture: the left wall's over the back's over the right's */
const LOW = 0.42, HIGH = 4.28;

export function roofView(side: number, back: number, backTo: number, front: number): THREE.Group {
  const group = new THREE.Group();
  group.name = 'roof view';
  const material = new THREE.MeshBasicMaterial({ color: 0x9fb0c0, fog: false });
  const maps = new Map<Hour, THREE.Texture>();
  let now: Hour | null = null;
  const show = () => {
    const hour = at(((EventClock.now().hour % 24) + 24) % 24);
    if (hour === now) return;
    now = hour;
    let map = maps.get(hour);
    if (!map) {
      map = new THREE.TextureLoader().load(assetUrl(`textures/street/roof-${hour}.webp`), () => { if (now === hour) { material.map = maps.get(hour)!; material.color.set(0xffffff); material.needsUpdate = true; } });
      map.colorSpace = THREE.SRGBColorSpace;
      map.generateMipmaps = false;
      map.minFilter = THREE.LinearFilter;
      maps.set(hour, map);
    } else { material.map = map; material.needsUpdate = true; }
  };
  const wall = (row: number, w: number, from: number, to: number) => {
    const plane = new THREE.PlaneGeometry(w, HIGH - LOW), uv = plane.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, from + uv.getX(i) * (to - from), (2 - row + 0.004 + uv.getY(i) * 0.992) / 3);
    const mesh = new THREE.Mesh(plane, material);
    mesh.position.y = (LOW + HIGH) / 2;
    mesh.onBeforeRender = show;
    group.add(mesh);
    return mesh;
  };
  const deep = front - back, whole = side * 2, seen = backTo + side;
  const left = wall(0, deep, 0, 1), middle = wall(1, seen, 0, seen / whole), right = wall(2, deep, 0, 1);
  left.position.set(-side, left.position.y, (front + back) / 2);
  left.rotation.y = Math.PI / 2;
  middle.position.set((backTo - side) / 2, middle.position.y, back);
  right.position.set(side, right.position.y, (front + back) / 2);
  right.rotation.y = -Math.PI / 2;
  show();
  return group;
}
