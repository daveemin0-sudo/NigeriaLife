import * as THREE from 'three';
import { assemble, type Put } from '../real/RoomKit';
import { barLine } from '../places/PlaceFittings';
import { CLUB } from './ClubService';

/** Quilox's furniture (tools/rooms/venues.mjs): the bar and its wall of bottles, the booths, the decks between their stacks, the rig */
const HALF = Math.PI / 2;

export function furnishClub(parts: Map<string, THREE.BufferGeometry>): THREE.Object3D[] {
  const { booth, bar, desk, floor, sofa } = CLUB;
  // (the bar is set out along x and turned to run down the room, those who drink on its west side)
  const line = barLine(0, 0, -2.42, 3);
  const turned = ([what, x, z, , ...rest]: Put): Put => [what, bar.x - z, bar.z + x, -HALF, ...rest];
  const over = [-2.4, -0.8, 0.8, 2.4];
  return [
    assemble(parts, 'club bar', [...line.front.map(turned), ['barthings', bar.x, bar.z - 1.9, -HALF, 1.1], ['barthings', bar.x, bar.z + 2.2, -HALF, 1.1], ...[-5.2, -4.2, -0.8, 0.2].map((z): Put => ['barstool', 6.45, z])]),
    assemble(parts, 'club bottles', line.back.map(turned)),
    assemble(parts, 'club booths', [sofa.z, 2.9].flatMap((z): Put[] => [['booth', -8.95, z, HALF], ['wallpanel', -9.76, z, HALF], ['gloss', -7.5, z + 1.6], ['service', -7.5, z + 1.6, z, 0.44]])),
    assemble(parts, 'club door', [['doordesk', desk.x, desk.z], ...[4.4, 5.6, 6.8].map((z): Put => ['queue', 3.3, z]), ['velvetrope', 3.3, 5, HALF], ['velvetrope', 3.3, 6.2, HALF]]),
    assemble(parts, 'club stage', [['decks', booth.x, booth.z], ['stack', booth.x - 3.7, -7.2], ['stack', booth.x + 3.7, -7.2]]),
    assemble(parts, 'club rig', [
      ...[-2.2, 2.2].flatMap((z): Put[] => [['truss', floor.x, floor.z + z, 0, 4.15], ...[-3.3, -1.1, 1.1, 3.3].map((x): Put => ['wash', floor.x + x, floor.z + z, x + z, 4.01])]),
      ...over.map((z): Put => ['pendant', bar.x, bar.z + z, 0, 4.95]),
    ]),
  ];
}

/** The wall of light behind the decks: its picture drawn once and run past, so that it moves for nothing */
export function ledWall(width: number, height: number): { mesh: THREE.Mesh; run: (time: number) => void } {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [512, 128];
  const g = canvas.getContext('2d')!;
  g.fillStyle = '#05030a';
  g.fillRect(0, 0, 512, 128);
  for (let x = 0; x < 512; x += 8) {
    const u = (x / 512) * Math.PI * 2;
    const tall = 26 + 20 * Math.sin(u * 2) + 14 * Math.sin(u * 5 + 1) + 8 * Math.sin(u * 11 + 2);
    for (let y = 0; y < 64; y += 8) if (y < tall) for (const s of [-1, 1]) {
      g.fillStyle = `hsl(${280 + 45 * Math.sin(u)}, 95%, ${62 - y * 0.55}%)`;
      g.fillRect(x + 1, 64 + (s < 0 ? -y - 7 : y + 1), 6, 6);
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.repeat.x = 0.8;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map, color: 0xb8b8c8 }));
  return { mesh, run: (time) => { map.offset.x = (time * 0.05) % 1; } };
}

/** A lamp's beam in the smoke: soft at its edges, gone before it reaches the floor */
export const beamMaterial = (hex: number, length: number): THREE.ShaderMaterial =>
  new THREE.ShaderMaterial({
    uniforms: { tint: { value: new THREE.Color(hex) }, reach: { value: length } },
    vertexShader: 'varying float vDown; varying vec3 vN; varying vec3 vE; uniform float reach; void main() { vDown = clamp(-position.y / reach, 0.0, 1.0); vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vE = -p.xyz; gl_Position = projectionMatrix * p; }',
    fragmentShader: 'varying float vDown; varying vec3 vN; varying vec3 vE; uniform vec3 tint; void main() { float face = abs(dot(normalize(vN), normalize(vE))); gl_FragColor = vec4(tint, face * face * 0.3 * (1.0 - vDown) * (1.0 - 0.5 * vDown)); }',
    transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending,
  });
