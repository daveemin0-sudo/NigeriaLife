import * as THREE from 'three';
import { openLayers, type Layer, type LayerJob } from './layers';
import { SUN_PARS, bindStreetSun, shadedLights } from './StreetSun';

/**
 * The look of a street made from photographs. Every wall, roof, shutter and stretch of paving of the street is
 * one material: which photo a surface wears is written on its corners (`_layer`), with the colour it is painted
 * and how open it is to the sky (its shade, worked out beforehand by tools/street). So a whole street is a few
 * draws, whatever it is made of.
 *
 * Two pictures hold all the photos, one under the other: `colour` (its alpha: how much of the paint colour a spot
 * takes, so bare brick stays brick under peeling paint) and `surface` (the bumps, and how rough it is).
 */

/** The layers that are glass (tools/street/layers.mjs) */
const GLASS = 22;
const GLASS_WALL = 15;

export interface StreetPictures {
  colour: THREE.DataArrayTexture;
  surface: THREE.DataArrayTexture;
}

/** The next frame (or soon, where no frames come: a page in the background) */
export const nextFrame = (): Promise<void> => new Promise((done) => {
  const late = setTimeout(done, 200);
  requestAnimationFrame(() => {
    clearTimeout(late);
    done();
  });
});

/** Hands over the photos' layers one by one: from a worker, or where there is none from the page itself */
function eachLayer(job: LayerJob, take: (layer: Layer) => void): Promise<void> {
  const here = () => openLayers(job, async (layer) => {
    take(layer);
    await nextFrame();
  });
  if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') return here();
  return new Promise((done, fail) => {
    const worker = new Worker(new URL('./layers.worker.ts', import.meta.url), { type: 'module' });
    let any = false;
    worker.onmessage = (e: MessageEvent<Layer | string>) => {
      if (typeof e.data !== 'string') {
        any = true;
        take(e.data);
        return;
      }
      worker.terminate();
      if (e.data === 'done') done();
      else if (any) fail(new Error(e.data));
      else here().then(done, fail);
    };
    worker.onerror = () => {
      worker.terminate();
      if (any) fail(new Error('the pictures could not be opened'));
      else here().then(done, fail);
    };
    worker.postMessage(job);
  });
}

/** An array of layers on the graphics chip, filled a layer at a time, with no copy of it kept in memory */
class Layers {
  public readonly texture: THREE.DataArrayTexture;
  private readonly gl: WebGL2RenderingContext;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly handle: WebGLTexture;

  constructor(renderer: THREE.WebGLRenderer, size: number, count: number, srgb: boolean, anisotropy: number) {
    this.renderer = renderer;
    const gl = (this.gl = renderer.getContext() as WebGL2RenderingContext);
    const t = (this.texture = new THREE.DataArrayTexture(null, size, size, count));
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    this.handle = gl.createTexture()!;
    this.bind();
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.floor(Math.log2(size)) + 1, srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, size, size, count);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const ext = gl.getExtension('EXT_texture_filter_anisotropic');
    if (ext && anisotropy > 1) gl.texParameterf(gl.TEXTURE_2D_ARRAY, ext.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(anisotropy, renderer.capabilities.getMaxAnisotropy()));
    // three.js takes it as one it has already sent
    const props = (renderer.properties as unknown as { get(o: object): Record<string, unknown> }).get(t);
    props.__webglTexture = this.handle;
    props.__webglInit = true;
    props.__version = t.version;
  }

  private bind(): void {
    this.renderer.state.activeTexture(this.gl.TEXTURE0);
    this.renderer.state.bindTexture(this.gl.TEXTURE_2D_ARRAY, this.handle);
  }

  public put({ at, size, data }: Layer): void {
    const gl = this.gl;
    this.bind();
    // Through three.js, which remembers how it left these: set behind its back, the next picture
    // painted on a canvas (a shop's name) went up upside down
    const state = this.renderer.state as unknown as { pixelStorei(name: number, value: number | boolean): void };
    state.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    state.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    state.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    state.pixelStorei(gl.UNPACK_ROW_LENGTH, 0);
    state.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
    state.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0);
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, at, size, size, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(data.buffer, data.byteOffset, data.byteLength));
  }

  public finish(): void {
    this.bind();
    this.gl.generateMipmap(this.gl.TEXTURE_2D_ARRAY);
  }
}

export async function streetPictures(renderer: THREE.WebGLRenderer, base: string, anisotropy = 4): Promise<StreetPictures> {
  const full = (name: string) => new URL(`${base}${name}.webp`, document.baseURI).href;
  const made: Partial<Record<Layer['of'], Layers>> = {};
  await eachLayer({ colour: full('colour'), mask: full('mask'), surface: full('surface') }, (layer) => {
    const into = (made[layer.of] ??= new Layers(renderer, layer.size, layer.count, layer.of === 'colour', layer.of === 'colour' ? anisotropy : Math.min(2, anisotropy)));
    into.put(layer);
  });
  for (const l of [made.colour!, made.surface!]) {
    await nextFrame();
    l.finish();
  }
  return { colour: made.colour!.texture, surface: made.surface!.texture };
}

/** The shade a spot was found to stand in, in place of a picture of it */
const SHADE = `
float ambientOcclusion = vShade;
reflectedLight.indirectDiffuse *= ambientOcclusion * uSkyLift;
#if defined( USE_ENVMAP ) && defined( STANDARD )
  float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
  reflectedLight.indirectSpecular *= computeSpecularOcclusion( dotNV, ambientOcclusion, material.roughness );
#endif`;

/** (the game's moon is bright, to play by; on a pale street it was daylight) */
const STREET_LIGHTS = shadedLights('normalize(vOut)').replace('directLight.color *= streetSun(', 'directLight.color *= (1.0 - 0.55 * uNight) * streetSun(');

const PAINT_VERTEX = `
vPaint = color.rgb * color.rgb * 2.5;
vShade = 0.2 + 0.8 * color.a;`;

const PLACE_VERTEX = `#include <project_vertex>
{
  mat4 stands = modelMatrix;
  #ifdef USE_BATCHING
    stands = modelMatrix * batchingMatrix;
  #endif
  #ifdef USE_INSTANCING
    stands = modelMatrix * instanceMatrix;
  #endif
  vStreetAt = (stands * vec4(transformed, 1.0)).xyz;
  vOut = normalize(mat3(stands) * objectNormal);
}`;

const SKY_PARS = `
varying vec3 vStreetAt;
varying vec3 vOut;
uniform vec3 uSkyLift;
uniform float uNight;${SUN_PARS}`;

export function surfaceMaterial(pics: StreetPictures, bumps = true): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  m.name = 'street surfaces';
  m.onBeforeCompile = (shader) => {
    bindStreetSun(shader);
    shader.uniforms.uColour = { value: pics.colour };
    shader.uniforms.uSurface = { value: pics.surface };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute float _layer;
attribute vec4 color;
varying vec2 vPhoto;
varying vec3 vPaint;
varying float vShade;
varying vec3 vStreetAt;
varying vec3 vOut;
flat varying float vLayer;`)
      .replace('#include <project_vertex>', PLACE_VERTEX)
      .replace('#include <uv_vertex>', `vPhoto = uv;
vLayer = _layer;${PAINT_VERTEX}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
uniform mediump sampler2DArray uColour;
uniform mediump sampler2DArray uSurface;
varying vec2 vPhoto;
varying vec3 vPaint;
varying float vShade;
flat varying float vLayer;${SKY_PARS}`)
      .replace('#include <lights_fragment_begin>', STREET_LIGHTS)
      // After dark a room here and there has its light on
      .replace('#include <emissivemap_fragment>', `if (uNight > 0.0 && abs(vLayer - ${GLASS}.0) < 0.5) {
  float lit = step(0.52, fract(sin(dot(floor(vec3(vStreetAt.x * 0.2, vStreetAt.y * 0.33, vStreetAt.z * 0.4)), vec3(12.99, 78.23, 37.72))) * 43758.5));
  totalEmissiveRadiance += lit * uNight * (photo.rgb * 2.2 + 0.1) * vec3(1.0, 0.72, 0.4);
}
// Offices and flats behind a wall of glass: a room here, a floor there
if (uNight > 0.0 && abs(vLayer - ${GLASS_WALL}.0) < 0.5) {
  vec2 room = floor(vPhoto * vec2(5.3, 5.0)) + floor(vStreetAt.xz * 0.03) * 7.0;
  float who = fract(sin(dot(room, vec2(12.9898, 78.233))) * 43758.5453);
  totalEmissiveRadiance += step(who, 0.3) * uNight * mix(vec3(1.0, 0.76, 0.46), vec3(0.85, 0.93, 1.0), step(0.17, who)) * smoothstep(0.02, 0.16, photo.g) * 0.62;
}
// The shops are lit inside, and their light falls out on the pavement (what was laid as unlit has no lamp in it)
if (uNight > 0.0 && vStreetAt.y < 3.5) {
  float inside = smoothstep(0.62, 0.36, vShade) * step(11.5, abs(vStreetAt.x)) * step(0.2, vStreetAt.y) * step(fract(vLayer + 0.1), 0.2);
  // (Broad Street's shops stand nearer than the long road's do)
  float far = step(165.0, abs(vStreetAt.z)) * 2.7;
  float spill = smoothstep(8.4 + far, 12.8 + far, abs(vStreetAt.x)) * step(abs(vStreetAt.x), 14.2 + far * 2.2) * (0.45 + 0.55 * sin(vStreetAt.z * 0.7 + sign(vStreetAt.x) * 1.4) * sin(vStreetAt.z * 0.23 + 0.6));
  totalEmissiveRadiance += diffuseColor.rgb * uNight * vec3(1.0, 0.8, 0.52) * (inside * 1.25 + max(0.0, spill) * mix(0.34, 0.12, smoothstep(0.4, 2.8, vStreetAt.y)));
}`)
      .replace('#include <map_fragment>', `vec4 photo = texture(uColour, vec3(vPhoto, vLayer));
diffuseColor.rgb = photo.rgb * mix(vec3(1.0), vPaint, photo.a);
vec3 skin = texture(uSurface, vec3(vPhoto, vLayer)).rgb;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = skin.b;')
      // The moon is no lamp: planks and leaves do not shine back at it like metal
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\nif (metalnessFactor < 0.5) reflectedLight.directSpecular *= 1.0 - uNight;`)
      // Panes of glass: mostly what they reflect
      .replace('#include <metalnessmap_fragment>', `float metalnessFactor = 0.0;
if (abs(vLayer - ${GLASS}.0) < 0.5) { metalnessFactor = 0.55; roughnessFactor = 0.12; diffuseColor.rgb = diffuseColor.rgb * 1.1 + 0.12; }
if (abs(vLayer - ${GLASS_WALL}.0) < 0.5) { metalnessFactor = 0.8; roughnessFactor = 0.1; diffuseColor.rgb = diffuseColor.rgb * vec3(2.4, 2.7, 2.9) + vec3(0.1, 0.135, 0.155); }`)
      // (glass under a canopy still has the street and the sky in it)
      .replace('#include <aomap_fragment>', SHADE.replace('dotNV, ambientOcclusion,', `dotNV, abs(vLayer - ${GLASS}.0) < 0.5 ? max(ambientOcclusion, 0.8) : ambientOcclusion,`));
    if (bumps) {
      shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>', `
{
  vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition);
  vec2 s0 = dFdx(vPhoto), s1 = dFdy(vPhoto);
  vec3 q1p = cross(q1, normal), q0p = cross(normal, q0);
  vec3 T = q1p * s0.x + q0p * s1.x, B = q1p * s0.y + q0p * s1.y;
  float d = max(dot(T, T), dot(B, B));
  float k = d == 0.0 ? 0.0 : inversesqrt(d);
  // (panes of a glass wall are flat: with the photo's bumps the sky in them looked like dirt running down)
  vec2 b = (skin.rg * 2.0 - 1.0) * (abs(vLayer - ${GLASS_WALL}.0) < 0.5 ? 0.0 : 1.0);
  normal = normalize((T * b.x + B * b.y) * k + normal * sqrt(max(0.04, 1.0 - dot(b, b))));
}`);
    }
  };
  m.customProgramCacheKey = () => `street-surfaces-${bumps}`;
  return m;
}

/** Signs, stains and posters (see-through at the edges), and scanned things with leaves (cut out) */
export function sheetMaterial(map: THREE.Texture, kind: 'over' | 'cut'): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ map, roughness: kind === 'over' ? 0.62 : 0.8, metalness: 0 });
  m.name = `street ${kind}`;
  if (kind === 'over') {
    m.transparent = true;
    m.depthWrite = false;
    m.polygonOffset = true;
    m.polygonOffsetFactor = -1;
    m.polygonOffsetUnits = -2;
  } else {
    m.alphaTest = 0.45;
    m.side = THREE.DoubleSide;
  }
  m.onBeforeCompile = (shader) => {
    bindStreetSun(shader);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec4 color;
varying vec3 vPaint;
varying float vShade;
varying vec3 vStreetAt;
varying vec3 vOut;`)
      .replace('#include <project_vertex>', PLACE_VERTEX)
      .replace('#include <uv_vertex>', `#include <uv_vertex>${PAINT_VERTEX}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vPaint;
varying float vShade;${SKY_PARS}`)
      .replace('#include <lights_fragment_begin>', STREET_LIGHTS)
      .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= vPaint;')
      .replace('#include <aomap_fragment>', SHADE);
    // A leaf is lit the same from both sides
    if (kind === 'cut') shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);');
  };
  // The boards over the shops are lit after dark
  if (kind === 'over') {
    const day = m.onBeforeCompile;
    m.onBeforeCompile = (shader, renderer) => {
      day.call(m, shader, renderer);
      shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * uNight * 0.55 * smoothstep(2.3, 2.7, vStreetAt.y) * step(vStreetAt.y, 6.5);');
    };
  }
  m.customProgramCacheKey = () => `street-${kind}`;
  return m;
}

/** Shop boards and painted walls hung on the buildings: seen from the front only, and lit after dark like the shops' own */
export function boardMaterial(map: THREE.Texture): THREE.MeshStandardMaterial {
  const m = sheetMaterial(map, 'cut');
  m.name = 'shop boards';
  m.side = THREE.FrontSide;
  m.roughness = 0.62;
  const day = m.onBeforeCompile;
  m.onBeforeCompile = (shader, renderer) => {
    day.call(m, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * uNight * 0.5 * smoothstep(2.3, 2.7, vStreetAt.y) * step(vStreetAt.y, 6.8);');
  };
  m.customProgramCacheKey = () => 'street-board';
  return m;
}
