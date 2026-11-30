import * as THREE from 'three';
import { assetUrl } from '../assets/assetUrl';

/**
 * Real surfaces for everything made with the building kit. The kit draws a place in flat colours; this
 * lays the grain of the real thing over them by where each point is in the world and which way it
 * faces: grass on green ground, asphalt on dark ground, pavers on light ground, plaster on walls, and
 * the grime a wall gathers near the ground. One picture for the whole city (three grains in its three
 * colours), so it costs a phone one small download and two reads a pixel.
 */
const grey = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1);
grey.needsUpdate = true;
const grain: { value: THREE.Texture } = { value: grey };
let asked = false;

function load(): void {
  if (asked || typeof document === 'undefined') return;
  asked = true;
  new THREE.TextureLoader().load(assetUrl('textures/surface/grain.webp'), (t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.NoColorSpace;
    t.anisotropy = 4;
    grain.value = t;
  });
}

const VERTEX_HEAD = 'varying vec3 vSurfPos;\nvarying vec3 vSurfNor;\n';
const FRAGMENT_HEAD = `varying vec3 vSurfPos;
varying vec3 vSurfNor;
uniform sampler2D surfGrain;
float surfGlass = 0.0;
`;
const FRAGMENT = `
{
  vec3 sn = normalize(vSurfNor);
  vec3 sc = diffuseColor.rgb;
  float lum = dot(sc, vec3(0.2126, 0.7152, 0.0722));
  float hi = max(sc.r, max(sc.g, sc.b));
  float sat = (hi - min(sc.r, min(sc.g, sc.b))) / max(hi, 1e-3);
  float up = smoothstep(0.75, 0.9, sn.y);
  float side = 1.0 - smoothstep(0.25, 0.6, abs(sn.y));
  float ground = up * (1.0 - smoothstep(0.3, 0.6, vSurfPos.y));
  float green = smoothstep(1.1, 1.35, sc.g / max(sc.r, 1e-3)) * smoothstep(1.2, 1.6, sc.g / max(sc.b, 1e-3));
  vec2 flat2 = vSurfPos.xz;
  vec2 wall2 = abs(sn.x) > abs(sn.z) ? vSurfPos.zy : vSurfPos.xy;
  vec2 at = side > 0.5 ? wall2 * 0.4 : flat2 * mix(0.45, 0.3, green);
  vec3 g1 = texture2D(surfGrain, at).rgb;
  vec3 g2 = texture2D(surfGrain, at * 0.23 + 0.37).rgb;
  vec3 g = mix(g1, g2, 0.4) * 2.0;
  float d = 1.0;
  // Grass: deep, and not one green
  d = mix(d, mix(0.5, 1.55, clamp(g.g * 0.5, 0.0, 1.0)), up * green);
  // Asphalt, concrete, tiles underfoot
  d = mix(d, mix(1.0, g.r, 0.75), up * (1.0 - green) * step(0.0, 1.0));
  // Plaster and paint on walls; strong paint and dark glass keep cleaner faces
  float plain = side * smoothstep(0.03, 0.12, lum) * mix(1.0, 0.45, smoothstep(0.35, 0.8, sat));
  d = mix(d, mix(1.0, g.b, 0.8), plain);
  // Pavers: joints every 0.6 m on light ground
  float paved = ground * (1.0 - green) * smoothstep(0.1, 0.25, lum);
  vec2 jt = abs(fract(flat2 / 0.6) - 0.5);
  vec2 jw = fwidth(flat2 / 0.6);
  vec2 jl = smoothstep(0.5 - 0.014 - jw * 1.2, vec2(0.5 - 0.006), jt);
  float near = 1.0 - smoothstep(0.15, 0.6, max(jw.x, jw.y));
  d *= 1.0 - 0.22 * max(jl.x, jl.y) * paved * near;
  // Grime where a wall meets the ground
  d *= mix(1.0, mix(0.78, 1.0, smoothstep(0.0, 0.9, vSurfPos.y)), side * smoothstep(0.08, 0.2, lum));
  // Grass is olive where the kit's is paint
  sc = mix(sc, sc * vec3(0.95, 0.72, 0.8) + vec3(0.012, 0.0, 0.0), up * green);
  // Window glass: blue or near-black upright faces, not strong blue paint
  float blue = smoothstep(1.25, 1.6, sc.b / max(sc.r, 1e-3)) * step(sc.g, sc.b);
  surfGlass = side * blue * max(1.0 - smoothstep(0.025, 0.05, lum), smoothstep(0.22, 0.32, lum) * (1.0 - smoothstep(0.68, 0.76, sat)));
  diffuseColor.rgb = sc * mix(clamp(d, 0.45, 1.6), 0.8, surfGlass);
}
`;

/** Gives a kit material its grain. Safe to call once for each material made. */
export function surface<T extends THREE.MeshStandardMaterial>(material: T): T {
  load();
  material.onBeforeCompile = (shader) => {
    shader.uniforms.surfGrain = grain;
    shader.vertexShader = VERTEX_HEAD + shader.vertexShader
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvSurfNor = mat3(modelMatrix) * objectNormal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurfPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = FRAGMENT_HEAD + shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
${FRAGMENT}`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
roughnessFactor = mix(roughnessFactor, 0.09, surfGlass);
metalnessFactor = mix(metalnessFactor, 0.55, surfGlass);`);
  };
  material.customProgramCacheKey = () => 'kit-surface';
  return material;
}
