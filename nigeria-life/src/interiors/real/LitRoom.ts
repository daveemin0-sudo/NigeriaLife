import * as THREE from 'three';
import { AssetManager } from '../../assets/AssetManager';
import { assetUrl } from '../../assets/assetUrl';
import { RENDER_LAYERS } from '../InteriorTypes';
import { dayOutside } from './RoomShell';

/**
 * A room whose light was worked out beforehand (tools/rooms/baked): where the sun lies on its carpet, how dark it is under
 * its benches, what its marble mirrors. Everything that stands still in it is a handful of things to draw, with no lamp to
 * reckon with, so it costs a phone less than the plain shapes did. What moves (people, doors) is lit as in any other room.
 */
interface RoomFile { layers: number[]; probe: [number, number, number]; size: [number, number, number]; limit: number; own: number }

const SIDE = 512;
/** Pictures shared by all lit rooms, one under the other (surfaces.py) */
const SHARED = 16;

const picture = (path: string) => new Promise<HTMLImageElement | null>((done) => {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => done(img);
  img.onerror = () => done(null);
  img.src = assetUrl(path);
});
let shared: Promise<HTMLImageElement | null> | null = null;

/** The surfaces this room is made of, each a layer of one texture */
function stack(common: HTMLImageElement, own: HTMLImageElement | null, layers: number[], side: number): THREE.DataArrayTexture {
  const c = document.createElement('canvas');
  c.width = c.height = side;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  const data = new Uint8Array(side * side * 4 * layers.length);
  layers.forEach((n, i) => {
    const from = n < SHARED ? common : own;
    if (from) g.drawImage(from, 0, (n < SHARED ? n : n - SHARED) * SIDE, SIDE, SIDE, 0, 0, side, side);
    data.set(g.getImageData(0, 0, side, side).data, i * side * side * 4);
  });
  const t = new THREE.DataArrayTexture(data, side, side, layers.length);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = 4;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  // (once it is on the graphics chip there is no need of it here)
  t.onUpdate = () => { (t.image as { data: Uint8Array | null }).data = null; t.onUpdate = null; };
  return t;
}
/** The room seen from its middle, six pictures side by side */
function around(img: HTMLImageElement): THREE.CubeTexture {
  const n = img.height;
  const t = new THREE.CubeTexture(Array.from({ length: 6 }, (_, i) => {
    const c = document.createElement('canvas');
    c.width = c.height = n;
    c.getContext('2d')!.drawImage(img, i * n, 0, n, n, 0, 0, n, n);
    return c;
  }));
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

/** The lamps' share of the light and the day's, for every lit room at once */
const now = { lamp: { value: 1 }, day: { value: 1 } };

const VERTEX = /* glsl */ `
attribute vec2 tile; attribute vec4 matter;
#ifdef SHEET
attribute vec2 spot; attribute vec4 tint; varying vec2 vSpot;
#else
attribute vec4 lamp; attribute vec4 day;
#endif
uniform vec3 origin; uniform float uLamp; uniform float uDay;
varying vec3 vTile; varying vec3 vMatter; varying vec3 vLight; varying vec3 vAt; varying vec3 vNormal;
#include <fog_pars_vertex>
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vTile = vec3(tile / 512.0, matter.x); vMatter = matter.yzw / 255.0;
  vAt = world.xyz - origin; vNormal = mat3(modelMatrix) * normal;
  #ifdef SHEET
  vSpot = spot; vLight = tint.rgb * tint.rgb;
  #else
  vLight = (lamp.rgb * lamp.rgb * uLamp + day.rgb * day.rgb * uDay) * LIMIT;
  #endif
  vec4 mvPosition = viewMatrix * world;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const FRAGMENT = /* glsl */ `
uniform mediump sampler2DArray skins; uniform samplerCube roundLamp; uniform samplerCube roundDay;
uniform float uLamp; uniform float uDay; uniform vec3 origin; uniform vec3 probe;
#ifdef CUT
uniform float cut;
#endif
uniform vec3 low; uniform vec3 high;
#ifdef SHEET
uniform sampler2D spotLamp; uniform sampler2D spotDay; varying vec2 vSpot;
#endif
varying vec3 vTile; varying vec3 vMatter; varying vec3 vLight; varying vec3 vAt; varying vec3 vNormal;
#include <common>
#include <fog_pars_fragment>
void main() {
  #ifdef CUT
  if (vAt.y > cut) discard;
  #endif
  vec3 skin = texture(skins, vec3(vTile.xy, floor(vTile.z + 0.5))).rgb * 2.0;
  vec3 light = vLight;
  #ifdef SHEET
  vec3 a = texture2D(spotLamp, vSpot).rgb, b = texture2D(spotDay, vSpot).rgb;
  light *= (a * a * uLamp + b * b * uDay) * LIMIT;
  #endif
  vec3 colour = skin * light;
  float polish = vMatter.x;
  if (polish > 0.04) {
    vec3 n = normalize(vNormal), v = normalize(vAt + origin - cameraPosition);
    if (dot(n, v) > 0.0) n = -n;
    vec3 r = reflect(v, n);
    // (where that ray meets the walls, seen from the middle of the room)
    vec3 far = max((high - vAt) / r, (low - vAt) / r);
    vec3 to = vAt + r * max(0.0, min(min(far.x, far.y), far.z)) - probe;
    float blur = vMatter.z * 6.0;
    vec3 ea = textureLod(roundLamp, to, blur).rgb, eb = textureLod(roundDay, to, blur).rgb;
    vec3 seen = (ea * ea * uLamp + eb * eb * uDay) * 8.0;
    if (vMatter.y > 0.5) colour = skin * light * (seen * 1.25 + 0.06);
    else colour += seen * polish * (0.045 + 0.72 * (1.0 - 0.6 * vMatter.z) * pow(1.0 - clamp(-dot(n, v), 0.0, 1.0), 4.0)) * (0.6 + 0.4 * dot(skin, vec3(0.33)));
  }
  gl_FragColor = vec4(colour, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

const glassy = new THREE.MeshStandardMaterial({ color: 0xdcecf0, roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.14, depthWrite: false });
const burning = new THREE.MeshBasicMaterial({ vertexColors: true });

export interface LitRoom {
  /** Its things by name: 'floor', 'wall_left', 'wall_right', 'wall_back', 'pieces', 'over' (each with what is of glass or gives light) */
  things: Map<string, THREE.Mesh[]>;
  /** What its pieces and its sheets are drawn with, and which layer of them each shared surface is */
  materials: THREE.ShaderMaterial[];
  layers: number[];
  /** Tells the materials where in the world the room is */
  place(origin: THREE.Vector3): void;
}

const made = new Map<string, Promise<LitRoom | null>>();
const here = new Map<string, LitRoom>();
/** A lit room that has been read already */
export const litNow = (key: string) => here.get(key) ?? null;
/** Reads a lit room, once. Null should any of it not come: the room is then furnished as it was */
export const litRoom = (key: string, side = SIDE, more: number[] = []): Promise<LitRoom | null> => {
  let room = made.get(key);
  if (!room) {
    room = read(key, side, more).then((r) => { if (r) here.set(key, r); else made.delete(key); return r; });
    made.set(key, room);
  }
  return room;
};

/** `more`: shared surfaces it should have at hand besides its own */
async function read(key: string, side: number, more: number[]): Promise<LitRoom | null> {
  const at = `textures/rooms/${key}-`;
  const [gltf, common, ...rest] = await Promise.all([
    AssetManager.getInstance().loadGLTF(assetUrl(`models/rooms/lit/${key}.glb`)), (shared ??= picture('textures/rooms/surfaces.webp')),
    picture(`${at}lamp.webp`), picture(`${at}day.webp`), picture(`${at}lamp-env.webp`), picture(`${at}day-env.webp`), picture(`${at}own.webp`),
  ]);
  const [lamp, day, lampRound, dayRound, own] = rest;
  if (!common) shared = null;
  if (!gltf || !common || !lamp || !day || !lampRound || !dayRound) return null;
  const file = gltf.scene.userData as RoomFile;
  if (!file.layers || (file.own && !own)) return null;
  const layers = [...file.layers, ...more.filter((n) => !file.layers.includes(n))];

  const light = (img: HTMLImageElement) => {
    const t = new THREE.Texture(img);
    t.flipY = false;
    t.generateMipmaps = false;
    t.minFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    return t;
  };
  const [w, h, l] = file.size;
  const uniforms = {
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uLamp: now.lamp, uDay: now.day, origin: { value: new THREE.Vector3() }, probe: { value: new THREE.Vector3(...file.probe) },
    low: { value: new THREE.Vector3(-w / 2 + 0.2, -0.01, -l / 2 + 0.2) }, high: { value: new THREE.Vector3(w / 2 - 0.2, h, l / 2 - 0.2) },
    skins: { value: stack(common, own, layers, side) }, roundLamp: { value: around(lampRound) }, roundDay: { value: around(dayRound) }, spotLamp: { value: light(lamp) }, spotDay: { value: light(day) },
  };
  const made = (sheet: boolean) => new THREE.ShaderMaterial({ name: `lit ${key}`, uniforms: { ...uniforms, cut: { value: 1e3 } }, vertexShader: VERTEX, fragmentShader: FRAGMENT, fog: true, side: sheet ? THREE.FrontSide : THREE.DoubleSide, defines: { LIMIT: file.limit.toFixed(1), ...(sheet ? { SHEET: '' } : {}) } });
  const [pieces, sheets] = [made(false), made(true)];

  const things = new Map<string, THREE.Mesh[]>();
  gltf.scene.updateMatrixWorld(true);
  const all: THREE.Mesh[] = [];
  gltf.scene.traverse((o: THREE.Object3D) => { if ((o as THREE.Mesh).isMesh) all.push(o as THREE.Mesh); });
  for (const m of all) {
    const kind = (m.userData.kind ?? m.parent?.userData.kind) as string, g = m.geometry;
    for (const name of ['tile', 'matter', 'spot', 'tint', 'lamp', 'day']) { const a = g.getAttribute(`_${name}`); if (a) { g.setAttribute(name, a); g.deleteAttribute(`_${name}`); } }
    let mat: THREE.Material = kind === 'sheet' ? sheets : pieces;
    if (kind === 'glass') mat = glassy;
    if (kind === 'glow') {
      const t = g.getAttribute('tint'), c = new Float32Array(t.count * 3);
      for (let i = 0; i < t.count; i++) for (let k = 0; k < 3; k++) c[i * 3 + k] = t.getComponent(i, k) ** 2;
      g.setAttribute('color', new THREE.BufferAttribute(c, 3));
      g.deleteAttribute('tint');
      mat = burning;
    }
    const mesh = new THREE.Mesh(g, mat);
    mesh.applyMatrix4(m.matrixWorld);
    mesh.name = `lit ${m.name}`;
    if (kind === 'glass') mesh.renderOrder = 2;
    mesh.layers.set(RENDER_LAYERS.INTERIOR);
    const name = (m.name || m.parent?.name || '').replace(/_?(glass|glow)(_\d+)?$|(_\d+)$/, '') || 'pieces';
    things.set(name, [...(things.get(name) ?? []), mesh]);
  }
  return { things, materials: [pieces, sheets], layers, place: (origin) => { uniforms.origin.value.copy(origin); } };
}

/** The share each light has at this hour: lamps in the day give a little under the sky, and all there is at night */
export function shareLight(lampsByDay: number, lampsOn = 1): void {
  const d = dayOutside();
  now.day.value = d;
  now.lamp.value = (1 - (1 - lampsByDay) * d) * lampsOn;
}

/** Puts a lit room in place of a shell's own floor, walls and ceiling. What is overhead is given back, to come and go with the ceiling. `lampsByDay`: how much of its lamps' light it has at noon */
export function dress(room: THREE.Object3D, lit: LitRoom, lampsByDay = 0.45): { inside: THREE.Object3D; over: THREE.Group } {
  const shell = room.getObjectByName('interior_room_shell')!, gone = new THREE.MeshBasicMaterial({ visible: false });
  room.updateWorldMatrix(true, true);
  const middle = room.getWorldPosition(new THREE.Vector3());
  const inside = new THREE.Group(), over = new THREE.Group();
  inside.name = 'lit_room';
  over.name = 'room_overhead';
  // (the floor stays where taps find it)
  const floor = shell.getObjectByName('interior_floor_mesh') as THREE.Mesh | undefined;
  if (floor) floor.material = gone;
  for (const side of ['back', 'left', 'right']) {
    const wall = shell.getObjectByName(`shell_wall_${side}`) as THREE.Mesh | undefined, mine = lit.things.get(`wall_${side}`);
    if (!wall || !mine) continue;
    wall.material = gone;
    // (they are cut down with the wall they are on)
    for (const m of mine) { const c = m.clone(); c.position.sub(wall.position); wall.add(c); }
  }
  const ceiling = shell.getObjectByName('inside view ceiling') as THREE.Mesh | undefined;
  if (ceiling) { ceiling.material = gone; for (const c of ceiling.children) c.visible = false; }
  for (const [name, list] of lit.things) {
    if (name.startsWith('wall_')) continue;
    (name === 'over' ? over : inside).add(...list.map((m) => m.clone()));
  }
  const first = (inside.children[0] ?? over.children[0]) as THREE.Mesh | undefined;
  if (first) { first.onBeforeRender = () => shareLight(lampsByDay); }
  // (the same room may stand in another city too)
  for (const g of [shell, inside, over]) g.traverse((o) => { if (o.name.startsWith('lit ') && !(o as THREE.Mesh).name.endsWith('glass')) { const was = o.onBeforeRender; o.onBeforeRender = (...a) => { lit.place(middle); was.apply(o, a); }; } });
  return { inside, over };
}
