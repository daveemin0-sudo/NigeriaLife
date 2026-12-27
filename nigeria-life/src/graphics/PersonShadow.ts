import * as THREE from 'three';
import { bindStreetSun, SUN_PARS } from '../world/street/real/StreetSun';

/**
 * The shadow a person throws on the ground, as a person's shape stretched away from the sun, with the soft dark
 * patch where their feet meet the ground. It is one flat square for each person, turned and stretched by the
 * graphics chip, so it costs what the plain disc it replaces did. Where a phone draws real sun shadows, or
 * indoors, only the soft patch is left. In the shade of a building (the real street) nobody throws one either.
 */

const shared = {
  uShape: { value: null as THREE.Texture | null },
  /** Which way the shadow falls (x, z), how long it is for each metre of height, and how dark */
  uFall: { value: new THREE.Vector4(0.6, 0.4, 0.7, 0) },
  uContact: { value: 0.42 },
};

/** Somebody standing, seen from the sun: feet at the bottom, softer towards the head */
function shape(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#000';
  g.fillRect(0, 0, 64, 128);
  g.fillStyle = '#fff';
  g.filter = 'blur(1.6px)';
  const part = (x: number, y: number, rx: number, ry: number) => {
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    g.fill();
  };
  part(32, 13, 6.5, 8.5);
  part(32, 38, 12, 18);
  part(32, 62, 10, 14);
  part(20, 45, 4, 19);
  part(44, 45, 4, 19);
  g.fillRect(23, 62, 8, 62);
  g.fillRect(33, 62, 8, 62);
  const t = new THREE.CanvasTexture(c);
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

const VERTEX = /* glsl */ `
uniform vec4 uFall;
varying vec2 vFeet;
varying vec2 vBody;
varying vec3 vStreetAt;
varying float vFar;
void main() {
  mat4 m = modelMatrix;
  #ifdef USE_INSTANCING
    m = modelMatrix * instanceMatrix;
  #endif
  vec3 feet = m[3].xyz;
  float tall = 1.75 * length(m[0].xyz);
  float reach = tall * uFall.z;
  // From half a metre behind the feet to where the head's shadow falls
  float along = mix(-0.45, max(0.45, reach), position.z);
  vec2 off = uFall.xy * along + vec2(-uFall.y, uFall.x) * position.x * 1.0;
  vFeet = off;
  vBody = vec2(position.x + 0.5, along / max(0.2, reach));
  vStreetAt = feet + vec3(off.x, 0.0, off.y);
  vec4 seen = viewMatrix * vec4(vStreetAt, 1.0);
  vFar = -seen.z;
  gl_Position = projectionMatrix * seen;
}`;

const FRAGMENT = /* glsl */ `
uniform sampler2D uShape;
uniform vec4 uFall;
uniform float uContact;
varying vec2 vFeet;
varying vec2 vBody;
varying vec3 vStreetAt;
varying float vFar;${SUN_PARS}
void main() {
  float thrown = 0.0;
  if (uFall.w > 0.0) {
    thrown = texture2D(uShape, vBody).r * step(0.0, vBody.y) * step(vBody.y, 1.0) * (1.0 - 0.35 * vBody.y) * uFall.w;
    thrown *= streetSun(vStreetAt, vec3(0.0, 1.0, 0.0));
  }
  float contact = smoothstep(0.46, 0.05, length(vFeet)) * uContact;
  float dark = 1.0 - (1.0 - thrown) * (1.0 - contact);
  dark *= 1.0 - smoothstep(35.0, 90.0, vFar);
  if (dark < 0.004) discard;
  gl_FragColor = vec4(0.03, 0.035, 0.05, dark);
}`;

let made: { geometry: THREE.BufferGeometry; material: THREE.ShaderMaterial } | null = null;

/** The one square and the one material every person's shadow is drawn with */
export function personShadow(): { geometry: THREE.BufferGeometry; material: THREE.ShaderMaterial } {
  if (made) return made;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, 0.5, 0, 1, -0.5, 0, 1]), 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 4);
  shared.uShape.value = shape();
  const uniforms: Record<string, THREE.IUniform> = { ...shared };
  bindStreetSun({ uniforms });
  const material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -24 });
  material.name = 'person shadow';
  return (made = { geometry, material });
}

/** One person's shadow, to stand under them (its own turn does not matter: the sun turns it) */
export function personShadowMesh(): THREE.Mesh {
  const { geometry, material } = personShadow();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'person shadow';
  mesh.position.y = 0.03;
  mesh.userData.shared = true;
  return mesh;
}

const dir = new THREE.Vector3();
/** Where the sun is now. `drawn`: this phone draws real sun shadows, so no shape is laid down as well */
export function castPeopleFrom(sun: THREE.DirectionalLight, strength: number, drawn: boolean): void {
  dir.subVectors(sun.position, sun.target.position).normalize();
  const flat = Math.hypot(dir.x, dir.z);
  const u = shared.uFall.value;
  if (flat > 1e-3) {
    u.x = -dir.x / flat;
    u.y = -dir.z / flat;
  }
  u.z = Math.min(3.2, flat / Math.max(0.1, dir.y));
  u.w = drawn ? 0 : 0.58 * strength;
  shared.uContact.value = drawn ? 0.2 : 0.42;
}
