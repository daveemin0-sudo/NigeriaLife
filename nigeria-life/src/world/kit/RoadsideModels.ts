import * as THREE from 'three';
import type { Rect } from '../plan/CityPlan';
import { darkUniform } from '../street/NightGlow';
import { nearFar, type Shapes } from './NearFar';
import { partsOf } from './ShapeFile';

/**
 * What stands along the road to Epe, shaped and shaded (tools/roadside/roadside.mjs): market stalls, kiosks, nurseries,
 * block makers' yards, water tanks, bus shelters, huts on the beach, tall grass. Each has its front to +z before it is
 * turned. However many stand in a stretch they are one draw, each in as much shape as its distance calls for.
 */
export type RoadThing = 'tomato' | 'yam' | 'grain' | 'plantain' | 'clothes' | 'kiosk' | 'steel' | 'pos' | 'nursery' | 'blocks' | 'sand' | 'sofas' | 'tank' | 'shelter' | 'hut' | 'sunbeds' | 'grass';
export interface RoadPut { thing: RoadThing; x: number; z: number; yaw: number; size?: number; tint?: number }

/** The ground each takes, across its front and back from it, its middle at its own place */
export const TAKES: Record<Exclude<RoadThing, 'grass'>, readonly [number, number]> = {
  tomato: [1.7, 0.95], yam: [1.7, 0.95], grain: [1.7, 0.95], plantain: [1.7, 0.95], clothes: [1.95, 1.2], kiosk: [2.6, 2.1], steel: [2.7, 2.2], pos: [1, 0.6],
  nursery: [4, 3], blocks: [5.2, 3], sand: [4.2, 2.9], sofas: [4.7, 2.9], tank: [2.1, 2.1], shelter: [5, 1.7], hut: [3.2, 3.2], sunbeds: [2.4, 2],
};
/** What of them stands beyond that ground, or is all there is of them to walk into: [across, out, wide, deep, high] */
const PARTS: Partial<Record<RoadThing, ReadonlyArray<readonly [number, number, number, number, number]>>> = {
  kiosk: [[0.3, 1.75, 1.3, 0.3, 0.45]],
  steel: [[-1.7, 1.75, 0.77, 0.62, 0.93]],
  hut: [[-1.53, -1.53, 0.2, 0.2, 2.4], [1.53, -1.53, 0.2, 0.2, 2.4], [-1.53, 1.53, 0.2, 0.2, 2.4], [1.53, 1.53, 0.2, 0.2, 2.4], [0, 0, 0.8, 0.8, 0.75]],
  sunbeds: [[0, 0, 2.3, 1.9, 0.6]],
};
export function partsOfPut(p: RoadPut): Array<{ r: Rect; height: number }> {
  const [c, s, k] = [Math.cos(p.yaw), Math.sin(p.yaw), p.size ?? 1];
  return (PARTS[p.thing] ?? []).map(([u, v, wide, deep, high]) => {
    const [x, z] = [p.x + k * (u * c + v * s), p.z + k * (v * c - u * s)];
    const [w, d] = Math.abs(s) > 0.7 && wide !== deep ? [deep, wide] : [wide, deep];
    return { r: { minX: x - (k * w) / 2, maxX: x + (k * w) / 2, minZ: z - (k * d) / 2, maxZ: z + (k * d) / 2 }, height: k * high };
  });
}
export const STALLS: readonly RoadThing[] = ['tomato', 'yam', 'grain', 'clothes', 'plantain'];
/** Those with a bulb or a lantern after dark, and how high it hangs */
const LIT: Partial<Record<RoadThing, number>> = { tomato: 1.95, yam: 1.95, grain: 1.95, plantain: 1.95, clothes: 1.95, pos: 1.9, kiosk: 2.15, steel: 2.25, hut: 2.05 };
export const isLit = (thing: RoadThing): boolean => thing in LIT;

let shapes: Promise<Map<string, Shapes>> | null = null;
let here: Map<string, Shapes> | null = null;
/** Nothing of a clump of grass is to be seen from across a field */
const GONE = new THREE.BufferGeometry();
for (const key of ['position', 'normal', 'color']) GONE.setAttribute(key, new THREE.BufferAttribute(new Float32Array(9), 3));
GONE.setAttribute('bulb', new THREE.BufferAttribute(new Float32Array(3), 1));

export function roadsideShapes(): Promise<Map<string, Shapes>> {
  return (shapes ??= Promise.all([partsOf('roadside/roadside'), partsOf('roadside/roadside.far')]).then(([near, far]) => {
    const lit = (g: THREE.BufferGeometry, name: string) => g.setAttribute('bulb', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(LIT[name as RoadThing] ?? 0), 1));
    here = new Map([...near].map(([name, g]) => {
      const levels = [g, far.get(name), far.get(`${name}~`)].filter((l) => l !== undefined).map((l) => lit(l, name));
      return [name, name === 'grass' ? { levels: [...levels, GONE], until: [9, 40, 95] } : { levels, until: [15, 55].slice(0, levels.length - 1) }];
    }));
    return here;
  }));
}

let look: THREE.MeshStandardMaterial | null = null;
/** Their own paint; after dark what the bulb over each throws on it, worked out for the thing alone: no light is added to the scene */
function paint(): THREE.MeshStandardMaterial {
  if (look) return look;
  look = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.02, side: THREE.DoubleSide });
  look.name = 'real roadside';
  look.onBeforeCompile = (shader) => {
    shader.uniforms.uBulbs = darkUniform;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float bulb;\nvarying vec3 vRoadAt;\nvarying vec3 vRoadOut;\nvarying float vBulb;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRoadAt = position;\nvRoadOut = normal;\nvBulb = bulb;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uBulbs;\nvarying vec3 vRoadAt;\nvarying vec3 vRoadOut;\nvarying float vBulb;')
      // (the moon is no brighter on them than on the walls about them, which have the street's own light: see street/real/Wear)
      .replace('#include <color_fragment>', '#include <color_fragment>\nvec3 own = diffuseColor.rgb;\ndiffuseColor.rgb *= 1.0 - 0.62 * uBulbs;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
if (uBulbs * vBulb > 0.01) {
  vec3 to = vec3(0.0, vBulb, 0.25) - vRoadAt;
  float away = dot(to, to);
  float falls = abs(dot(normalize(vRoadOut), to)) / sqrt(away + 0.01);
  // (a kiosk's own walls and roof keep it in)
  float shut = step(2.1, vBulb) * max(step(2.34, vRoadAt.y), step(0.3, dot(vRoadOut.xz, vRoadAt.xz)) * max(step(1.16, abs(vRoadAt.x)) * step(vRoadAt.z, 1.0), step(vRoadAt.z, -0.92)));
  totalEmissiveRadiance += own * vec3(1.0, 0.76, 0.46) * (1.0 - shut) * uBulbs * (0.16 + 0.84 * falls) * 1.35 / (1.0 + 0.55 * away);
}`);
  };
  look.customProgramCacheKey = () => 'roadside-bulbs';
  return look;
}

const up = new THREE.Vector3(0, 1, 0);
function mesh(all: Map<string, Shapes>, puts: readonly RoadPut[]): THREE.BatchedMesh | null {
  const things = puts.flatMap((p) => {
    const shape = all.get(p.thing);
    const k = p.size ?? 1;
    return shape ? [{ shape, tint: p.tint === undefined ? undefined : new THREE.Color(p.tint), m: new THREE.Matrix4().compose(new THREE.Vector3(p.x, 0, p.z), new THREE.Quaternion().setFromAxisAngle(up, p.yaw), new THREE.Vector3(k, k, k)) }] : [];
  });
  if (!things.length) return null;
  const out = nearFar(things, paint());
  // (painted as they are: the street's photographs of plaster and tar are not for them, see street/real/Wear)
  out.name = 'real roadside';
  out.userData.surface = true;
  out.castShadow = out.receiveShadow = true;
  return out;
}

/** These, in one draw. Where their shapes are still coming they join it as soon as they are here, if it still stands by then */
export function standRoadside(puts: readonly RoadPut[]): THREE.Object3D {
  const group = new THREE.Group();
  group.name = 'roadside';
  const stand = (all: Map<string, Shapes>) => {
    const m = mesh(all, puts);
    if (!m) return;
    m.layers.mask = group.layers.mask;
    group.add(m);
    m.updateMatrixWorld(true);
  };
  if (here) stand(here);
  else void roadsideShapes().then((all) => { if (group.parent) stand(all); });
  return group;
}
