import * as THREE from 'three';
import { SKY, SKY_GLSL } from '../world/SkyDome';

/**
 * Water that looks like water. It mirrors the sky that is really over it (the same photographed clouds, the same sun,
 * from `SkyDome`), on waves of many sizes that run before the wind and never repeat in a way the eye finds; it is dark
 * and murky where you look down into it and a mirror far out; the sun breaks up into glitter on it, and after dark the
 * lights of the far shore stand in it as long broken streaks. Where a gust lies on it it is ruffled, elsewhere calmer.
 * Sized by where it is in the world, not by the mesh, so a harbour, a lagoon and the ocean all ripple at the same scale.
 *
 * Cheap: a material without the scene's lights (it is lit by the sky it mirrors), one small wave picture made once and
 * read four times, nothing moved on the CPU.
 *
 *   mesh.material = waterMaterial(0x1f6f8b);   // any flat, level mesh
 *   tickWater(delta);                          // once a frame
 */
const time = { value: 0 };
/** What the water is far out, where it runs into the haze: also the colour of the band under the skyline */
const far = { value: new THREE.Color(0.5, 0.55, 0.58) };
/** How light the day is under the sky: 1 at noon, next to nothing at night */
const light = { value: 1 };
/** The same with the colour of the hour, for what stands in the light and is mirrored */
const day = { value: new THREE.Color(1, 1, 1) };

const HAZE = new THREE.Color(0.8, 0.83, 0.86);
/** The sky's colours moved on: once a frame, after the sky. Returns the colour of the water at the horizon (linear) */
export function skyOnWater(): THREE.Color {
  const low = far.value.copy(SKY.uHorizon.value).lerp(SKY.uMid.value, 0.35).lerp(HAZE, SKY.uPhotoDay.value);
  const grey = low.r * 0.3 + low.g * 0.59 + low.b * 0.11;
  low.lerp(new THREE.Color(grey, grey, grey), SKY.uGrey.value * 0.9);
  day.value.copy(low).multiplyScalar(1.15);
  low.r *= 0.56;
  low.g *= 0.62;
  low.b *= 0.64;
  light.value = THREE.MathUtils.clamp(grey * 1.15, 0.012, 1) * (1 - SKY.uGrey.value * 0.35);
  return low;
}

/** 1 while the player is where the open sea lies to the south-west: no shore there, so no lamps on it */
export const openSea = { value: 0 };

/** The lamps along the far shore, all round: how many places there are for one, and which have one */
const LAMPS = 216;
export interface FarLamp {
  /** Which way it is from whoever looks */
  x: number;
  z: number;
  bright: number;
  colour: THREE.Color;
}
let lampRow: { texture: THREE.DataTexture; lamps: FarLamp[] } | null = null;
/**
 * Where they are, for whoever draws the lamps themselves, and as a picture one dot high for the water, which has each
 * lamp's streak under it: how bright (r), how far off the middle of its place (g), how low (b), how white (a).
 */
function shoreLamps(): { texture: THREE.DataTexture; lamps: FarLamp[] } {
  if (lampRow) return lampRow;
  let seed = 4177;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const data = new Uint8Array(LAMPS * 4);
  const lamps: FarLamp[] = [];
  for (let i = 0; i < LAMPS; i++) {
    const [is, bright, off, low, white] = [rand() < 0.4, 0.22 + 0.78 * rand(), rand(), rand(), rand() < 0.35 ? 1 : 0];
    if (!is) continue;
    data.set([bright, off, low, white].map((v) => Math.round(v * 255)), i * 4);
    // (the water's places are counted by the way from the lamp to the eye)
    const way = ((i + 0.5 + (off - 0.5) * 0.5) / LAMPS) * Math.PI * 2;
    lamps.push({ x: -Math.cos(way), z: -Math.sin(way), bright, colour: white ? new THREE.Color(0.9, 0.95, 1) : new THREE.Color(1, 0.62, 0.26) });
  }
  const texture = new THREE.DataTexture(data, LAMPS, 1, THREE.RGBAFormat);
  texture.wrapS = THREE.RepeatWrapping;
  texture.needsUpdate = true;
  return (lampRow = { texture, lamps });
}
export const farLamps = (): readonly FarLamp[] => shoreLamps().lamps;

let waves: THREE.Texture | null = null;
const materials = new Map<string, THREE.ShaderMaterial>();

/** How steep the steepest wave in the picture is */
const STEEP = 1.0;

/**
 * The wave picture, tileable: how the water leans east (r) and south (g), and how rough it is there in all (b), so that
 * far off, where the waves run together into one shade, it still knows how broken the surface is. A wind sea: many
 * small waves within some sixty degrees of the wind either side, the longer the higher.
 */
function waveTexture(): THREE.Texture {
  if (waves) return waves;
  const size = 256;
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const set: Array<[number, number, number, number]> = [];
  for (let i = 0; i < 64; i++) {
    const k = 2 * 1.052 ** i;
    const a = (rand() + rand() + rand() - 1.5) * 1.35;
    const fx = Math.round(Math.cos(a) * k);
    const fy = Math.round(Math.sin(a) * k);
    if (!fx && !fy) continue;
    set.push([fx, fy, (0.6 + rand() * 0.8) * Math.hypot(fx, fy) ** -0.28, rand() * Math.PI * 2]);
  }
  const sx = new Float32Array(size * size);
  const sy = new Float32Array(size * size);
  // Worked out by rows and columns: sin(a + b) = sin a cos b + cos a sin b
  for (const [fx, fy, steep, phase] of set) {
    const long = Math.hypot(fx, fy);
    const [dx, dy] = [(fx / long) * steep, (fy / long) * steep];
    const cs = new Float32Array(size);
    const sn = new Float32Array(size);
    for (let x = 0; x < size; x++) {
      cs[x] = Math.cos((Math.PI * 2 * fx * x) / size);
      sn[x] = Math.sin((Math.PI * 2 * fx * x) / size);
    }
    for (let y = 0; y < size; y++) {
      const c = Math.cos((Math.PI * 2 * fy * y) / size + phase);
      const s = Math.sin((Math.PI * 2 * fy * y) / size + phase);
      for (let x = 0, i = y * size; x < size; x++, i++) {
        const h = cs[x] * c - sn[x] * s;
        sx[i] += dx * h;
        sy[i] += dy * h;
      }
    }
  }
  let sum = 0;
  for (let i = 0; i < sx.length; i++) sum += sx[i] * sx[i] + sy[i] * sy[i];
  // One standard step of lean is a quarter of the range
  const k = 0.25 / Math.sqrt(sum / sx.length / 2);
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < sx.length; i++) {
    const x = THREE.MathUtils.clamp(sx[i] * k, -1, 1);
    const y = THREE.MathUtils.clamp(sy[i] * k, -1, 1);
    data[i * 4] = Math.round((x * 0.5 + 0.5) * 255);
    data[i * 4 + 1] = Math.round((y * 0.5 + 0.5) * 255);
    data[i * 4 + 2] = Math.round(Math.min(1, x * x + y * y) * 255);
    data[i * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  waves = tex;
  return tex;
}

const VERTEX = /* glsl */ `
  varying vec3 vAt;
  #include <fog_pars_vertex>
  void main() {
    vec4 at = modelMatrix * vec4(position, 1.0);
    vAt = at.xyz;
    vec4 mvPosition = viewMatrix * at;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

const FRAGMENT = /* glsl */ `
  varying vec3 vAt;
  uniform float uTime;
  uniform vec3 uBody;
  uniform float uOpacity;
  uniform vec3 uFar;
  uniform float uLight;
  uniform sampler2D uWaves;
  uniform sampler2D uLamps;
  uniform float uOpenSea;
  #include <fog_pars_fragment>
  ${SKY_GLSL}

  // One run of waves: its lean (xy, in the world) and how rough it is there (z). Turned by (c, s), moving on at its own pace
  vec3 run(vec2 at, float size, float c, float s, float pace) {
    vec3 w = texture2D(uWaves, vec2(c * at.x + s * at.y, c * at.y - s * at.x) / size - vec2(uTime * pace / size, 0.0)).xyz;
    vec2 lean = w.xy * 2.0 - 1.0;
    return vec3(c * lean.x - s * lean.y, c * lean.y + s * lean.x, w.z);
  }

  void main() {
    vec3 toEye = cameraPosition - vAt;
    float off = length(toEye);
    vec3 V = toEye / off;
    vec2 at = vAt.xz;

    // Gusts: great patches where the wind ruffles it, and slicks between them where it lies calmer
    vec3 wide = run(at, 210.0, 0.94, 0.34, 1.1);
    float gust = smoothstep(-0.55, 0.6, wide.x + wide.y * 0.7);
    vec3 a = run(at, 31.0, 0.82, 0.57, 1.9);
    vec3 b = run(at, 11.7, 0.97, -0.24, 1.25);
    vec3 c = run(at, 3.7, 0.60, 0.80, 0.8);
    float hb = mix(0.55, 1.0, gust);
    float hc = mix(0.30, 1.0, gust);
    vec2 lean = (a.xy * 0.13 + b.xy * 0.20 * hb + c.xy * 0.24 * hc) * ${STEEP.toFixed(2)};
    // What the picture has smoothed away (more, the further off) is still there as roughness
    float rough = (0.0169 * max(0.0, a.z - dot(a.xy, a.xy)) + 0.04 * hb * hb * max(0.0, b.z - dot(b.xy, b.xy)) + 0.0576 * hc * hc * max(0.0, c.z - dot(c.xy, c.xy))) + 0.0012;
    float width = sqrt(rough);

    vec3 N = normalize(vec3(-lean.x, 1.0, -lean.y));
    float nv = max(dot(N, V), 0.02);
    // How much of a mirror it is, over all the little waves in this spot
    float mirror = 0.02 + 0.98 * pow(1.0 - nv, 5.0 * exp(-2.2 * width)) / (1.0 + 16.0 * pow(width, 1.5));
    vec3 R = reflect(-V, N);
    // Seen low, only the waves' near sides show, and those lean to the higher sky
    R.y = abs(R.y) + width * 0.55 * (1.0 - V.y) + 0.015;
    R = normalize(R);
    // (straight overhead the picture's columns all meet: softer there)
    vec3 sky = skyAt(R, 0.6 + width * 9.0 - 1.6 * log2(length(R.xz) + 0.03), 0.0, 0.0);

    // Down in it: silt and weed, lit by the whole sky; a little of the light comes through the backs of the waves
    float back = max(0.0, dot(normalize(vec3(V.x, 0.0, V.z)), -normalize(vec3(uSunDir.x, 0.001, uSunDir.z))));
    vec3 body = uBody * uLight * (0.74 + 0.16 * wide.z + 0.35 * max(0.0, dot(lean, V.xz)) + 0.18 * back * (1.0 - uSunDir.y));
    vec3 col = mix(body, sky, mirror);

    // The sun on it (or the moon): wherever a wave leans just so
    vec3 H = normalize(V + uSunDir);
    vec2 need = -H.xz / max(H.y, 0.05) - lean;
    float spread = rough + 0.0009;
    float glint = exp(-dot(need, need) / (2.0 * spread)) / (6.2831853 * spread * max(4.0 * pow(H.y, 4.0) * max(V.y, 0.06), 0.02));
    float up = smoothstep(-0.02, 0.08, uSunDir.y);
    col += (uGlow * 1.3 + 0.3) * up * (1.0 - uGrey) * mix(1.0, 0.1, uNight) * min(glint * (0.02 + 0.98 * pow(1.0 - max(dot(V, H), 0.0), 5.0)) * 0.16, 1.8);

    // After dark: the lamps and windows along the far shore, each a long broken streak toward whoever looks
    if (uNight > 0.01) {
      vec2 way = normalize(V.xz);
      float turn = atan(way.y, way.x) * ${(LAMPS / (Math.PI * 2)).toFixed(5)};
      vec4 lamp = texture2D(uLamps, vec2((floor(turn) + 0.5) / ${LAMPS}.0, 0.5));
      float across = abs(fract(turn) - 0.5 - (lamp.g - 0.5) * 0.5 + dot(lean, vec2(-way.y, way.x)) * 1.1);
      float tilt = V.y * 0.5 + dot(lean, way);
      // (the lower lamps reach less far out toward you)
      float reach = 5.0 + 16.0 * lamp.b;
      float streak = exp(-tilt * tilt / (2.0 * (rough + 0.004)) - V.y * reach) * smoothstep(0.2, 0.0, across);
      float shore = (1.0 - smoothstep(690.0, 740.0, vAt.z)) * (1.0 - uOpenSea * smoothstep(0.05, -0.1, way.y) * smoothstep(-0.05, 0.1, way.x));
      col += uNight * mirror * streak * shore * lamp.r * 1.15 * mix(vec3(1.0, 0.62, 0.26), vec3(0.9, 0.95, 1.0), lamp.a);
    }

    // Far out it runs into the haze at the horizon
    #ifdef USE_FOG
      float mist = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
      col = mix(col, uFar, max(mist, smoothstep(170.0, 285.0, off)));
    #endif
    gl_FragColor = vec4(col, uOpacity);
    #include <colorspace_fragment>
  }
`;

/** The water material in this colour (one shared per colour) */
export function waterMaterial(colour = 0x1f6f8b, options: { opacity?: number } = {}): THREE.ShaderMaterial {
  const key = `${colour}/${options.opacity ?? 1}`;
  const hit = materials.get(key);
  if (hit) return hit;
  const m = new THREE.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      ...SKY,
      uTime: time,
      uBody: { value: new THREE.Color(colour) },
      uOpacity: { value: options.opacity ?? 1 },
      uFar: far,
      uLight: light,
      uWaves: { value: waveTexture() },
      uLamps: { value: shoreLamps().texture },
      uOpenSea: openSea,
    },
    fog: true,
    transparent: (options.opacity ?? 1) < 1,
    toneMapped: false,
  });
  m.name = 'water';
  materials.set(key, m);
  return m;
}

/** Something standing in or over the water, as a block: where it is, from what height to what height, its colour */
export interface Mirrored {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  low: number;
  high: number;
  colour: number;
}

const MIRROR_VERTEX = /* glsl */ `
  attribute vec3 tint;
  attribute vec2 side;
  varying vec3 vTint;
  varying vec2 vSide;
  varying vec3 vIn;
  uniform float uLevel;
  void main() {
    vTint = tint;
    vSide = side;
    vIn = position;
    gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
    // It is seen in the surface, not under it: as near as the water it shows on
    vec3 on = cameraPosition + (position - cameraPosition) * clamp((cameraPosition.y - uLevel) / max(cameraPosition.y - position.y, 0.01), 0.0, 1.0);
    vec4 there = projectionMatrix * viewMatrix * vec4(on, 1.0);
    // (a corner behind the camera too, or whatever passes beside it is lost: its w is below nought)
    float w = abs(there.w) < 0.001 ? 0.001 : there.w;
    gl_Position.z = (there.z / w - 0.00004) * gl_Position.w;
  }
`;

const MIRROR_FRAGMENT = /* glsl */ `
  varying vec3 vTint;
  varying vec2 vSide;
  varying vec3 vIn;
  uniform float uLevel;
  uniform float uTime;
  uniform vec3 uDay;
  uniform sampler2D uWaves;
  vec2 run(vec2 at, float size, float c, float s, float pace) {
    vec2 lean = texture2D(uWaves, vec2(c * at.x + s * at.y, c * at.y - s * at.x) / size - vec2(uTime * pace / size, 0.0)).xy * 2.0 - 1.0;
    return vec2(c * lean.x - s * lean.y, c * lean.y + s * lean.x);
  }
  void main() {
    vec3 ray = vIn - cameraPosition;
    vec3 on = cameraPosition + ray * ((cameraPosition.y - uLevel) / max(cameraPosition.y - vIn.y, 0.01));
    vec3 toEye = cameraPosition - on;
    float off = length(toEye);
    vec3 V = toEye / off;
    vec2 lean = run(on.xz, 11.7, 0.97, -0.24, 1.25) * 0.12 + run(on.xz, 3.7, 0.60, 0.80, 0.8) * 0.16;
    // The same waves as the water has: where one leans away it shows the sky instead, so the picture breaks into slivers
    float tilt = dot(lean, normalize(V.xz)) + dot(lean, vec2(-V.z, V.x)) * 0.4;
    float deep = uLevel - vIn.y;
    float whole = 1.0 - smoothstep(0.015, 0.05 + 0.10 / (1.0 + deep * 0.5), abs(tilt + 0.02));
    float mirror = 0.25 + 0.6 * pow(1.0 - max(V.y, 0.0), 3.0);
    float seen = mirror * (0.3 + 0.7 * whole) * exp(-deep * 0.16) * (1.0 - smoothstep(70.0, 190.0, off));
    // Its edges waver with the waves
    float shift = dot(lean, vec2(-V.z, V.x)) * (4.0 + deep * 2.0);
    seen *= smoothstep(-0.1, 0.45, vSide.x + shift) * smoothstep(-0.1, 0.45, vSide.y - shift);
    gl_FragColor = vec4(vTint * uDay * 0.62, seen);
    #include <colorspace_fragment>
  }
`;

/** What stands over the water, upside down in it, broken up by the waves: one mesh for all of it */
export function mirroredIn(level: number, blocks: readonly Mirrored[]): THREE.Mesh {
  const at: number[] = [];
  const tint: number[] = [];
  const side: number[] = [];
  const index: number[] = [];
  const c = new THREE.Color();
  for (const b of blocks) {
    const [top, foot] = [level - (b.low - level), level - (b.high - level)];
    c.set(b.colour);
    const face = ([a, b1, b2, e]: number[][], shade: number) => {
      const wide = Math.hypot(b1[0] - a[0], b1[2] - a[2]);
      // (a bridge over a kilometre long in lengths, as the water under it is: see sheetShape)
      const lengths = Math.ceil(wide / 60);
      for (let i = 0; i <= lengths; i++) {
        const t = i / lengths;
        const n = at.length / 3;
        for (const [p, q] of [[a, b1], [e, b2]]) {
          at.push(...p.map((v, k) => v + (q[k] - v) * t));
          side.push(wide * t, wide * (1 - t));
          tint.push(c.r * shade, c.g * shade, c.b * shade);
        }
        if (i < lengths) index.push(n, n + 2, n + 3, n, n + 3, n + 1);
      }
    };
    const { minX: x0, maxX: x1, minZ: z0, maxZ: z1 } = b;
    face([[x0, foot, z1], [x1, foot, z1], [x1, top, z1], [x0, top, z1]], 0.8);
    face([[x1, foot, z0], [x0, foot, z0], [x0, top, z0], [x1, top, z0]], 0.8);
    face([[x1, foot, z1], [x1, foot, z0], [x1, top, z0], [x1, top, z1]], 0.65);
    face([[x0, foot, z0], [x0, foot, z1], [x0, top, z1], [x0, top, z0]], 0.65);
    // Its underside, dark
    face([[x0, top, z1], [x1, top, z1], [x1, top, z0], [x0, top, z0]], 0.22);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 3));
  g.setAttribute('side', new THREE.Float32BufferAttribute(side, 2));
  g.setIndex(index);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    vertexShader: MIRROR_VERTEX,
    fragmentShader: MIRROR_FRAGMENT,
    uniforms: { uLevel: { value: level }, uTime: time, uDay: day, uWaves: { value: waveTexture() } },
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  }));
  m.name = 'mirrored in the water';
  m.renderOrder = -5;
  m.userData.surface = true;
  return m;
}

const SURF_VERTEX = /* glsl */ `
  varying vec2 vAt;
  #include <common>
  #include <logdepthbuf_pars_vertex>
  void main() {
    vAt = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    #include <logdepthbuf_vertex>
  }
`;

const SURF_FRAGMENT = /* glsl */ `
  // x along the shore, y metres out to sea from where the water stands
  varying vec2 vAt;
  uniform float uTime;
  uniform vec3 uDay;
  uniform sampler2D uWaves;
  #include <common>
  #include <logdepthbuf_pars_fragment>
  float wander(float x) { return sin(x * 0.071) * 0.5 + sin(x * 0.193 + 1.7) * 0.3 + sin(x * 0.47 + 4.0) * 0.2; }
  void main() {
    #include <logdepthbuf_fragment>
    float x = vAt.x, d = vAt.y;
    vec2 g = vec2(x, d + uTime * 0.12);
    // Lace: torn holes in the foam, from the picture of the waves at two sizes
    vec4 a = texture2D(uWaves, g * 0.21), b = texture2D(uWaves, vec2(-g.y, g.x) * 0.093 + 0.37);
    float lace = abs(a.r + a.g - b.r - b.g) * 2.4;
    float torn = smoothstep(0.75, 0.05, lace);
    // One wave after another: born a way out, it stands up, breaks, and runs up the sand
    float foam = 0.0, film = 0.0;
    for (int i = 0; i < 3; i++) {
      float turn = uTime / 8.5 + float(i) / 3.0 + wander(x + float(i) * 41.0) * 0.16;
      float t = fract(turn);
      float who = floor(turn) * 7.3 + float(i) * 3.1;
      float reach = -2.1 - 0.9 * wander(x * 1.7 + who * 5.0);
      // (in to its furthest up the sand, then drawing back)
      float edge = t < 0.72 ? mix(15.0, reach, pow(t / 0.72, 0.8)) : mix(reach, 1.2, smoothstep(0.72, 1.0, t));
      float strong = smoothstep(0.1, 0.45, t) * (1.0 - smoothstep(0.74, 0.98, t));
      float behind = d - edge;
      // Broken here and there along its length while it is still far out
      float whole = smoothstep(0.25, 0.7, t + 0.5 * wander(x * 0.8 + who * 9.0));
      float front = smoothstep(-0.12, 0.1, behind) * exp(-max(behind, 0.0) * 1.7);
      float trail = step(0.0, behind) * exp(-max(behind, 0.0) * 0.2) * smoothstep(0.1, 0.9, torn - behind * 0.035) * 0.8;
      foam = max(foam, strong * whole * max(front * (0.55 + 0.45 * torn), trail));
      film = max(film, step(0.0, behind) * (1.0 - smoothstep(0.8, 1.0, t)));
    }
    // Sand the last waves left dark and shining
    float wet = smoothstep(-3.9 + 0.5 * wander(x * 1.3), -2.0, d) * (1.0 - smoothstep(0.0, 0.8, d));
    vec3 sand = vec3(0.2, 0.17, 0.125) * uDay;
    vec3 water = vec3(0.36, 0.42, 0.42) * uDay;
    float under = max(wet * 0.5, film * 0.5);
    vec3 low = mix(sand, water, film * 0.7);
    // Over the first metres of the sea the sand still shows through, then only what is stirred up
    float at = smoothstep(-0.6, 0.0, d);
    vec3 shelf = mix(mix(vec3(0.62, 0.56, 0.44), vec3(0.33, 0.37, 0.32), smoothstep(-1.5, 4.0, d)) * uDay, water, film * 0.35);
    low = mix(low, shelf, at);
    under = mix(under, smoothstep(15.0, 0.0, d), at);
    foam *= smoothstep(19.0, 11.0, d);
    vec3 c = mix(low, vec3(0.92, 0.94, 0.94) * uDay, foam);
    gl_FragColor = vec4(c, max(under, foam * 0.92));
    #include <colorspace_fragment>
  }
`;

/**
 * Where the sea meets a beach that faces south: waves that break and run up the sand, the foam they
 * leave and the wet sand. `dry` is where the slope starts (at height `y0`), `line` where the water stands.
 */
export function surf(minX: number, maxX: number, dry: number, y0: number, line: number, level: number): THREE.Mesh {
  const at: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  // Up the slope with the sand, then level out over the water
  const rows = [[dry, y0 + 0.02], [line, level + 0.045], [line + 20, level + 0.045]];
  const long = Math.ceil((maxX - minX) / 40);
  for (const [z, y] of rows) for (let i = 0; i <= long; i++) {
    const x = minX + ((maxX - minX) * i) / long;
    at.push(x, y, z);
    uv.push(x, z - line);
  }
  for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < long; i++) {
    const n = r * (long + 1) + i;
    index.push(n, n + long + 1, n + 1, n + 1, n + long + 1, n + long + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    vertexShader: SURF_VERTEX,
    fragmentShader: SURF_FRAGMENT,
    uniforms: { uTime: time, uDay: day, uWaves: { value: waveTexture() } },
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  }));
  m.name = 'the surf';
  m.renderOrder = -4;
  m.userData.surface = true;
  return m;
}

/** The waves move on: once a frame */
export function tickWater(delta: number): void {
  time.value = (time.value + delta) % 36000;
}

/**
 * The shape of a sheet of water, w by d, lying in x and y. In squares of some eighty metres: over one vast pair of
 * triangles the chip works out depth and place too coarsely, and from some spots the water covered what floats on it
 * and the houses mirrored in it.
 */
export function sheetShape(w: number, d: number): THREE.PlaneGeometry {
  return new THREE.PlaneGeometry(w, d, Math.ceil(w / 80), Math.ceil(d / 80));
}

/** A flat sheet of water, w by d, its middle at (x, y, z) */
export function waterSheet(w: number, d: number, x: number, y: number, z: number, colour?: number): THREE.Mesh {
  const mesh = new THREE.Mesh(sheetShape(w, d), waterMaterial(colour));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, y, z);
  mesh.name = 'water';
  return mesh;
}
