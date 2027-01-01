import * as THREE from 'three';
import { SUN_PARS, bindStreetSun, shadedLights } from './StreetSun';
import type { StreetPictures } from './StreetSurfaces';
import { windowMaterial } from '../../../materials/WindowPictures';
import { LEKKI, LEKKI_BEACH } from '../../lekki/LekkiLayout';
import { ROADSIDE } from '../../expressway/layout';
import { placeGround } from '../../expressway/PlaceFrame';

/**
 * The photographs of Broad Street on everything else that stands in the city. What was drawn as a flat colour keeps
 * its shape and its colour, but wears the real thing: chipped paint and plaster on walls, stained concrete on roofs,
 * slabs and tarmac underfoot, worn metal; with rain streaks, grime where it meets the ground, and the street's own
 * light and shade. Which photo a spot wears is read off the way it faces, its colour and how shiny it is.
 */

const pictures = { uColour: { value: null as THREE.Texture | null }, uSurface: { value: null as THREE.Texture | null } };

/** A phone goes without the grain of the surface under the light: a picture less to look up for every dot of the screen */
let flat = false;

/**
 * How a material takes the photos: in place of the picture it had (`plaster`), over its colour or picture, only on the
 * bands and frames of a sheet that also holds the windows (`window`), or as the open ground between plots (`earth`).
 * `kept` is paint that somebody looks after (a bank, a hotel, a school); `panes` is a wall of glass
 */
type Way = 'paint' | 'kept' | 'panes' | 'over' | 'plaster' | 'window' | 'earth' | 'sand' | 'town' | 'lawn' | 'oily' | 'bush';

const HEAD = `
uniform mediump sampler2DArray uColour;
uniform mediump sampler2DArray uSurface;
uniform vec3 uSkyLift;
uniform float uNight;
varying vec3 vStreetAt;
varying vec3 vWearOut;${SUN_PARS}`;

/** Open ground: dry earth with laterite coming through it in patches */
const EARTH = `
vec3 wearOut = vec3(0.0, 1.0, 0.0);
vec2 wearAt = vStreetAt.xz / 2.6;
#ifndef FLAT_WEAR
  vec3 skin = texture(uSurface, vec3(wearAt, 21.0)).rgb;
#endif
float wearShade = 0.88;
float paneOf = 0.0;
{
  float patchy = 1.35 * texture(uColour, vec3(vStreetAt.xz * 0.027, 4.0)).g;
  vec3 dry = texture(uColour, vec3(wearAt, 21.0)).rgb;
  vec3 red = texture(uColour, vec3(vStreetAt.xz / 3.1, 20.0)).rgb;
  diffuseColor.rgb = mix(dry * vec3(1.1, 1.0, 0.86), red * vec3(1.0, 0.92, 0.82), smoothstep(0.42, 0.62, patchy) * 0.75);
}`;

/** The same for open ground of other kinds: what it is coloured with */
const open = (colour: string) => EARTH.replace(/\{\n  float patchy[\s\S]*\}$/, `{
  float patchy = texture(uColour, vec3(vStreetAt.xz * 0.027, 4.0)).g;
  float fine = texture(uColour, vec3(vStreetAt.xz / 1.7, 4.0)).g;
  ${colour}
}`).replace('vec3 skin = texture(uSurface, vec3(wearAt, 21.0)).rgb;', 'vec3 skin = vec3(0.5, 0.5, 0.95);');
const GRASS = 'texture(uColour, vec3(vStreetAt.xz / 2.6, 24.0)).rgb * vec3(1.05, 1.12, 0.95) * (0.7 + 0.7 * patchy)';
const SAND = 'vec3(0.56, 0.44, 0.27) * (0.72 + 0.5 * patchy) * (0.82 + 0.4 * fine)';
const f = (n: number) => n.toFixed(1);
const ELEGUSHI = placeGround(ROADSIDE.find((p) => p.id === 'lagoon-beach')!);
/** East of here the ocean's beach is Lekki's */
const ON_LEKKI = `step(${f(LEKKI.from)}, vStreetAt.x)`;
/** Blown in among the grass from the beach along the ocean, and from Elegushi's: no straight line where one meets the other */
const BLOWN = `vec2 off = max(vec2(${f(ELEGUSHI.minX)}, ${f(ELEGUSHI.minZ)}) - vStreetAt.xz, vec2(vStreetAt.x - ${f(ELEGUSHI.maxX)}, -1000.0));
  float inland = min(${f(LEKKI_BEACH.from)} - vStreetAt.z, max(off.x, off.y));
  float sandy = ${ON_LEKKI} * (1.0 - smoothstep(0.0, 3.5, inland - 1.5 - 48.0 * max(patchy - 0.34, 0.0) + 7.0 * (fine - 0.45)));
  diffuseColor.rgb = mix(diffuseColor.rgb, ${SAND}, sandy);`;
/** Down at the surf it is wet and dark, and above that lies the line of weed and sticks the last tide left; trodden all over */
const TIDE = `float tide = vStreetAt.z + 12.0 * (patchy - 0.42);
  float trod = texture(uColour, vec3(vStreetAt.zx / 7.3 + 0.19, 4.0)).g;
  diffuseColor.rgb *= 0.62 + 0.86 * trod;
  float weed = smoothstep(1.7, 0.3, abs(tide - ${f(LEKKI_BEACH.surf - 11)})) * smoothstep(0.34, 0.5, fine);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.1, 0.055), ${ON_LEKKI} * weed * 0.75);
  diffuseColor.rgb *= 1.0 - 0.42 * ${ON_LEKKI} * smoothstep(${f(LEKKI_BEACH.surf - 7)}, ${f(LEKKI_BEACH.surf - 1)}, tide);`;
const OPEN: Partial<Record<Way, string>> = {
  earth: EARTH,
  sand: open(`diffuseColor.rgb = ${SAND};
  ${TIDE}`),
  town: open(`vec3 swept = vec3(0.27, 0.23, 0.175) * (0.6 + 0.8 * patchy) * (0.7 + 0.7 * fine);
  float grown = smoothstep(0.36, 0.5, texture(uColour, vec3(vStreetAt.zx * 0.041 + 0.37, 4.0)).g);
  diffuseColor.rgb = mix(swept, ${GRASS}, grown * 0.85);`),
  lawn: open(`diffuseColor.rgb = ${GRASS};`),
  bush: open(`float dry = texture(uColour, vec3(vStreetAt.zx * 0.019 + 0.13, 4.0)).g;
  vec3 blades = texture(uColour, vec3(vStreetAt.xz / 3.3, 24.0)).rgb;
  float lit = dot(blades, vec3(0.35, 0.5, 0.15));
  vec3 rank = mix(blades * vec3(0.95, 0.9, 0.7), lit * vec3(1.75, 1.42, 0.8), 0.3 + 0.6 * smoothstep(0.3, 0.52, dry)) * (0.5 + 0.9 * patchy);
  float bare = smoothstep(0.4, 0.53, texture(uColour, vec3(vStreetAt.zx * 0.047 + 0.61, 4.0)).g + 0.22 * (fine - 0.45));
  diffuseColor.rgb = mix(rank, vec3(0.4, 0.32, 0.215) * (0.66 + 0.5 * patchy) * (0.72 + 0.55 * fine), bare * 0.92);
  ${BLOWN}`),
  oily: open(`float spilt = smoothstep(0.5, 0.33, texture(uColour, vec3(vStreetAt.xz * 0.11 + 0.21, 4.0)).g);
  diffuseColor.rgb = mix(vec3(0.15, 0.122, 0.092), vec3(0.045, 0.04, 0.037), spilt * 0.85) * (0.6 + 0.8 * patchy) * (0.65 + 0.8 * fine);`),
};

/** A wall of glass: panes and mullions from a photograph, in the colour of its glass, some rooms lit after dark */
const PANES = `
vec3 wearOut = normalize(vWearOut);
vec2 wearAt = vec2(abs(wearOut.x) > abs(wearOut.z) ? vStreetAt.z : vStreetAt.x, vStreetAt.y) / 13.0;
#ifndef FLAT_WEAR
  vec3 skin = vec3(0.5, 0.5, 0.2);
#endif
float wearShade = 0.9;
float paneOf = 1.0;
vec3 wearLit = vec3(0.0);
{
  vec3 photo = texture(uColour, vec3(wearAt, 15.0)).rgb;
  vec3 tone = diffuseColor.rgb / max(0.08, max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)));
  diffuseColor.rgb = photo * 1.9 * mix(vec3(1.0), tone, 0.34) + 0.03;
  vec2 room = floor(wearAt * vec2(5.0, 4.0));
  float who = fract(sin(dot(room, vec2(12.9898, 78.233))) * 43758.5453);
  wearLit = step(who, 0.34) * uNight * mix(vec3(1.0, 0.78, 0.48), vec3(0.85, 0.93, 1.0), step(0.2, who)) * smoothstep(0.02, 0.16, photo.g) * 0.85;
}`;

const LOOK = (way: Way) => OPEN[way] ? OPEN[way]! : way === 'panes' ? PANES : `
vec3 wearOut = normalize(vWearOut);
vec2 wearAt;
vec3 skin;
float wearShade;
float paneOf;
{
  vec3 facing = abs(wearOut);
  vec3 pane = diffuseColor.rgb;
  vec3 sc = ${way === 'plaster' ? 'uPlaster' : 'diffuseColor.rgb'};
  float lum = dot(sc, vec3(0.2126, 0.7152, 0.0722));
  float hi = max(sc.r, max(sc.g, sc.b));
  float sat = (hi - min(sc.r, min(sc.g, sc.b))) / max(hi, 1e-3);
  float level = step(0.7, facing.y);
  float green = step(1.25, sc.g / max(sc.r, 1e-3)) * step(1.4, sc.g / max(sc.b, 1e-3));
  // Sky blue on a wall is glass; so is the near-black blue of a window drawn as a dark square
  float skyPane = step(0.58, sat) * step(sc.r, sc.g) * step(sc.g * 1.25, sc.b) * step(0.3, lum) * step(lum, 0.72) * (1.0 - level);
  float darkPane = step(lum, 0.035) * step(max(sc.r, 0.004) * 1.7, sc.b) * (1.0 - level);
  paneOf = ${way === 'paint' || way === 'kept' ? 'max(skyPane, darkPane)' : '0.0'};
  // Half the walls are chipped paint, half stained plaster: which, by their colour
  float layer = 6.0, size = 3.1, grey = 0.6;
  ${way === 'kept' ? 'layer = 5.0; size = 4.0; grey = 0.78;' : 'if (fract(dot(sc, vec3(17.3, 31.7, 11.9))) > 0.42) { layer = 8.0; size = 3.4; grey = 0.52; }'}
  // A roof that slopes and is flat to the touch is zinc (a dome or an umbrella curves)
  vec3 bend = fwidth(vWearOut);
  float zinc = step(0.4, facing.y) * step(facing.y, 0.995) * step(0.0, wearOut.y) * step(bend.x + bend.y + bend.z, 0.002) * step(2.2, vStreetAt.y);
  if (level > 0.5) {
    if (green > 0.5 && vStreetAt.y < 1.2) { layer = 24.0; size = 2.6; grey = 0.3; }
    else if (vStreetAt.y < 0.6 && lum > 0.45 && sc.r > sc.b * 1.8) { layer = 21.0; size = 3.6; grey = 0.45; }
    else if (vStreetAt.y < 0.6 && lum < 0.09) { layer = 1.0; size = 3.0; grey = 0.16; }
    else if (vStreetAt.y < 0.6 && facing.y > 0.975) { layer = 2.0; size = 2.4; grey = 0.26; }
    else { layer = 4.0; size = 2.6; grey = 0.42; }
  } else if (metalness > 0.3 || roughness < 0.5) { layer = 13.0; size = 2.0; grey = 0.54; }
  if (zinc > 0.5) { layer = 9.0; size = 2.0; grey = 0.5; }
  wearAt = zinc > 0.5 ? (facing.x > facing.z ? vStreetAt.zx : vStreetAt.xz) / size : (level > 0.5 ? vStreetAt.xz : vec2(facing.x > facing.z ? vStreetAt.z : vStreetAt.x, vStreetAt.y)) / size;
  vec4 photo = texture(uColour, vec3(wearAt, layer));
  #ifndef FLAT_WEAR
    skin = texture(uSurface, vec3(wearAt, layer)).rgb;
  #endif
  // Paint out in the sun and the rain is never as strong as on the tin
  sc = mix(vec3(lum), sc, 1.0 - 0.42 * smoothstep(0.35, 0.95, sat)) * mix(0.9, 0.72, smoothstep(0.3, 0.8, lum));
  float worn = dot(photo.rgb, vec3(0.3, 0.59, 0.11)) / grey;
  vec3 coat = sc * clamp(${way === 'over' ? 'mix(1.0, worn, 0.6)' : 'worn'}, 0.25, 1.5);
  // Grass is as green as grass is
  if (layer > 23.5) coat = photo.rgb * vec3(1.05, 1.12, 0.95) * (0.75 + 0.5 * texture(uColour, vec3(vStreetAt.xz * 0.03, 4.0)).g);
  // Where the paint is gone, what is under it shows
  float bare = (1.0 - level) * (1.0 - photo.a) * step(5.5, layer) * step(layer, 6.5) * ${way === 'over' ? '0.35' : '0.6'} * smoothstep(0.02, 0.2, lum);
  coat = mix(coat, photo.rgb, bare);
  if (paneOf > 0.5) {
    // A curtain wall: panes and mullions from a photograph of one; a window: a dark room, a drawn curtain
    vec3 seen = skyPane > 0.5 ? texture(uColour, vec3(vec2(facing.x > facing.z ? vStreetAt.z : vStreetAt.x, vStreetAt.y) / 13.0, 15.0)).rgb * 1.9 + 0.05 : texture(uColour, vec3(vec2(facing.x > facing.z ? vStreetAt.z : vStreetAt.x, vStreetAt.y) / 1.3, 22.0)).rgb * 1.25;
    coat = seen;
  } else if (level < 0.5) {
    // Rain runs down a wall, and dirt splashes up it
    float run = texture(uColour, vec3(wearAt.x * 1.7, vStreetAt.y * 0.045, 4.0)).g;
    coat *= mix(1.0, clamp(run * 2.1, 0.45, 1.15), ${way === 'kept' ? '0.18' : '0.4'});
    coat = mix(coat, vec3(0.3, 0.24, 0.17) * worn, ${way === 'kept' ? '0.22' : '0.5'} * smoothstep(0.75, 0.1, vStreetAt.y - 0.5 * photo.g));
  }
  diffuseColor.rgb = coat;
  ${way === 'window' ? 'float glass = 1.0 - step(0.75, vMapUv.x) * step(vMapUv.y, 0.2);\n  diffuseColor.rgb = mix(coat, pane, glass);\n  #ifndef FLAT_WEAR\n  skin = mix(skin, vec3(0.5, 0.5, roughness), glass);\n  #endif' : ''}
  // How open to the sky: less near the ground, and little of it under a ledge
  wearShade = mix(0.66, 0.95, smoothstep(0.0, 3.0, vStreetAt.y));
  wearShade = mix(wearShade, 0.88, step(0.7, wearOut.y));
  wearShade = mix(wearShade, 0.42, step(0.7, -wearOut.y));
}`;

const BUMP = `
#ifndef FLAT_WEAR
{
  vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition);
  vec2 s0 = dFdx(wearAt), s1 = dFdy(wearAt);
  vec3 q1p = cross(q1, normal), q0p = cross(normal, q0);
  vec3 T = q1p * s0.x + q0p * s1.x, B = q1p * s0.y + q0p * s1.y;
  float d = max(dot(T, T), dot(B, B));
  float k = d == 0.0 ? 0.0 : inversesqrt(d);
  vec2 b = skin.rg * 2.0 - 1.0;
  normal = normalize((T * b.x + B * b.y) * k + normal * sqrt(max(0.04, 1.0 - dot(b, b))));
}
#endif`;

function putOn(m: THREE.MeshStandardMaterial, way: Way, tint?: THREE.Color): void {
  // (the building kit's own drawn grain makes way for the photographs)
  const kit = m.customProgramCacheKey() === 'kit-surface';
  const before = kit ? () => {} : m.onBeforeCompile;
  const key = kit ? () => '' : m.customProgramCacheKey.bind(m);
  m.userData.streetSun = true;
  m.userData.worn = way;
  m.onBeforeCompile = (shader, renderer) => {
    before.call(m, shader, renderer);
    bindStreetSun(shader, renderer);
    Object.assign(shader.uniforms, pictures, tint ? { uPlaster: { value: tint } } : null);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vStreetAt;\nvarying vec3 vWearOut;')
      .replace('#include <project_vertex>', `#include <project_vertex>
{
  mat4 stands = modelMatrix;
  #ifdef USE_INSTANCING
    stands = modelMatrix * instanceMatrix;
  #endif
  vStreetAt = (stands * vec4(transformed, 1.0)).xyz;
  vWearOut = mat3(stands) * objectNormal;
}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>${flat ? '\n#define FLAT_WEAR' : ''}${HEAD}${tint ? '\nuniform vec3 uPlaster;' : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>${LOOK(way)}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n#ifndef FLAT_WEAR\nroughnessFactor = mix(roughnessFactor, skin.b, 0.6);\n#endif\nroughnessFactor = mix(roughnessFactor, 0.12, paneOf);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 0.62, paneOf);')
      .replace('#include <normal_fragment_maps>', BUMP)
      .replace('#include <lights_fragment_begin>', shadedLights('normalize(vWearOut)').replace('directLight.color *= streetSun(', 'directLight.color *= (1.0 - 0.55 * uNight) * streetSun('))
      .replace('#include <emissivemap_fragment>', way === 'panes' ? '#include <emissivemap_fragment>\ntotalEmissiveRadiance += wearLit;' : '#include <emissivemap_fragment>')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= wearShade * uSkyLift;');
  };
  m.customProgramCacheKey = () => `${key()}|worn-${way}`;
  m.needsUpdate = true;
}

const NOT_THESE = /parked cars|water|sea|airframe|livery|container|window|glass|street|real |crowd|person|wire|lights|tree|palm|sign|banner|flag/i;

function wayFor(o: THREE.Mesh, m: THREE.Material, plaster: ReadonlyMap<THREE.Material, THREE.Color>): Way | null {
  const s = m as THREE.MeshStandardMaterial;
  if (!s.isMeshStandardMaterial || s.transparent || s.alphaTest > 0 || s.userData.streetSun || (o as THREE.SkinnedMesh).isSkinnedMesh) return null;
  if (plaster.has(m)) return 'plaster';
  if (s === windowMaterial()) return 'window';
  if (s.name === 'open ground') return 'earth';
  if (s.name === 'open sand' || s.name === 'open town' || s.name === 'open lawn' || s.name === 'open oily' || s.name === 'open bush') return s.name.slice(5) as Way;
  if (o.name === 'panes') return 'panes';
  if (NOT_THESE.test(`${s.name} ${o.name} ${o.parent?.name ?? ''}`)) return null;
  if (s.emissiveIntensity > 0 && s.emissive.getHex() !== 0 && !s.map) return null;
  if (!s.map) return o.userData.kept ? 'kept' : 'paint';
  // A picture painted on something flat is a sign, a poster or a screen; one laid round a box is its wall
  const image = s.map.image as { width?: number; height?: number } | null;
  return o.geometry.type === 'BoxGeometry' && image?.width === image?.height && (image?.width ?? 0) >= 256 ? 'over' : null;
}

/**
 * Puts the photographs on whatever these groups are painted with. The new shaders are made ready on stand-ins first
 * (`compile`), so nothing in view waits for them.
 */
export async function wearPhotos(roots: THREE.Object3D[], detail: 'phone' | 'full', pics: StreetPictures, plaster: ReadonlyMap<THREE.Material, THREE.Color>, compile: (group: THREE.Object3D) => Promise<unknown>): Promise<number> {
  flat = detail === 'phone';
  pictures.uColour.value = pics.colour;
  pictures.uSurface.value = pics.surface;
  const found = new Map<THREE.MeshStandardMaterial, Way>();
  const trial = new THREE.Group();
  const tried = new Set<string>();
  for (const root of roots) {
    root.traverse((o) => {
      const mesh = o as THREE.InstancedMesh;
      if (!mesh.isMesh) return;
      for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
        const way = wayFor(mesh, m, plaster);
        if (!way) continue;
        const s = m as THREE.MeshStandardMaterial;
        found.set(s, found.get(s) ?? way);
        const like = [way, mesh.isInstancedMesh, !!mesh.instanceColor, s.vertexColors, s.side, s.flatShading, !!s.map, !!s.bumpMap, !!s.normalMap, !!s.roughnessMap, !!s.emissiveMap, mesh.receiveShadow, s.customProgramCacheKey()].join();
        if (tried.has(like)) continue;
        tried.add(like);
        const copy = s.clone();
        copy.onBeforeCompile = s.onBeforeCompile;
        copy.customProgramCacheKey = s.customProgramCacheKey;
        copy.userData = {};
        putOn(copy, way, plaster.get(m));
        const stand = mesh.isInstancedMesh ? new THREE.InstancedMesh(mesh.geometry, copy, 1) : new THREE.Mesh(mesh.geometry, copy);
        if (mesh.instanceColor) (stand as THREE.InstancedMesh).setColorAt(0, new THREE.Color());
        stand.receiveShadow = mesh.receiveShadow;
        stand.layers.mask = mesh.layers.mask;
        trial.add(stand);
      }
    });
  }
  await compile(trial);
  for (const [m, way] of found) putOn(m, way, plaster.get(m));
  return found.size;
}

/** What is built after that (a stretch of the long road, a place along it) wears them too, with the shaders made ready then */
export function wearLater(root: THREE.Object3D): void {
  if (!pictures.uColour.value) return;
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      const way = wayFor(mesh, m, NONE);
      if (way) putOn(m as THREE.MeshStandardMaterial, way);
    }
  });
}
const NONE: ReadonlyMap<THREE.Material, THREE.Color> = new Map();
