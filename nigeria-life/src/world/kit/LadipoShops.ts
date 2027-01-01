import * as THREE from 'three';
import { AssetManager } from '../../assets/AssetManager';
import { assetUrl } from '../../assets/assetUrl';
import { nearFar, type Shapes } from './NearFar';
import { darkUniform, lampHalos, lampPools, lightOnGenerator, poolMaterial, type GroundPatch } from '../street/NightGlow';

/**
 * Ladipo's lockup shops and what stands about in its lanes, shaped and shaded (tools/ladipo/ladipo.mjs): each shop 6 m
 * wide, its front at its own place and facing +z before it is turned, 6 m deep behind that. All of a market is one
 * draw, and a shop further off than the next few is drawn in a tenth of the shape.
 */

/** The trades, each with the boards that hang over such a shop: name, what it sells, the board's colour */
export const TRADES = {
  engines: [['TOKUNBO ENGINES', 'Engines · Gearboxes', '#1f2937'], ['BENZ SPECIALIST', 'Original parts', '#334155'], ['LEXUS PARTS', 'RX · GX · ES', '#0f172a']],
  gearboxes: [['GEARBOX KING', 'Auto · Manual', '#4c1d95'], ['BRAKE & CLUTCH', 'Pads · Discs · Kits', '#b91c1c']],
  tyres: [['TYRE WORLD', 'New · Tokunbo · Rims', '#111827'], ['IFEANYI TYRES', 'Alloy rims · Balancing', '#7c2d12']],
  panels: [['PANEL BEATER', 'Bumpers · Doors · Paint', '#9a3412'], ['HONDA ORIGINAL', 'Accord · Civic · CR-V', '#be123c']],
  lamps: [['HEADLAMP CITY', 'Lights · Mirrors', '#1e3a8a'], ['ALHAJI PARTS', 'Toyota · Honda · Lexus', '#7c2d12']],
  exhausts: [['EXHAUST MASTER', 'Pipes · Silencers', '#57534e'], ['RADIATOR DOCTOR', 'Repair · Flush', '#0369a1'], ['SHOCK HOUSE', 'Shocks · Springs', '#065f46']],
  electrics: [['AUTO ELECTRICIAN', 'Wiring · AC · Scan', '#0f766e'], ['BATTERY HOUSE', 'All sizes', '#a16207']],
  oils: [['OIL & FILTER', 'Engine oil · Filters', '#a16207'], ['MAMA CHIDI LUBRICANTS', 'Oil · Grease · Coolant', '#166534']],
} satisfies Record<string, Array<[string, string, string]>>;
export type Trade = keyof typeof TRADES;
/** The order they stand in down a lane: no two neighbours alike */
export const ROW: readonly Trade[] = ['engines', 'lamps', 'tyres', 'oils', 'panels', 'gearboxes', 'electrics', 'exhausts'];

export type Thing = Trade | 'shell' | 'hoist' | 'heap' | 'halfcut' | 'gate';
export interface Put { thing: Thing; x: number; z: number; yaw: number; wide?: number; tint?: number }

let shapes: Promise<Map<string, Shapes>> | null = null;
function fetchShapes(): Promise<Map<string, Shapes>> {
  return (shapes ??= Promise.all(['ladipo', 'ladipo.far'].map(async (file) => {
    const out = new Map<string, THREE.BufferGeometry>();
    const gltf = await AssetManager.getInstance().loadGLTF(assetUrl(`models/ladipo/${file}.glb`));
    gltf?.scene.updateMatrixWorld(true);
    gltf?.scene.traverse((o: THREE.Object3D) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      // The file keeps its numbers small: made whole ones before they are moved
      const g = new THREE.BufferGeometry();
      for (const key of ['position', 'normal', 'color']) {
        const from = m.geometry.attributes[key];
        const plain = new Float32Array(from.count * 3);
        for (let i = 0; i < from.count; i++) for (let c = 0; c < 3; c++) plain[i * 3 + c] = from.getComponent(i, c);
        g.setAttribute(key, new THREE.BufferAttribute(plain, 3));
      }
      g.setIndex(m.geometry.index);
      const name = m.name || o.parent?.name || '';
      const whole = g.applyMatrix4(m.matrixWorld).toNonIndexed();
      // Whether it is a shop, with a bulb of its own
      whole.setAttribute('bulb', new THREE.BufferAttribute(new Float32Array(whole.attributes.position.count).fill(name in TRADES ? 1 : 0), 1));
      out.set(name, whole);
    });
    return out;
  })).then(([near, far]) => new Map([...near].map(([name, g]) => [name, { levels: far.has(name) ? [g, far.get(name)!] : [g], until: far.has(name) ? [name === 'gate' ? 60 : 12] : [] }]))));
}

/** Where a shop's bulb hangs: under its eave, behind the board */
const BULB = { y: 2.6, z: 0.35 };

/** The shops' own paint after dark, lit by the bulb each has over its goods. Each row has a generator, so a power cut does not reach them. No light is added to the scene: it is worked out for the shop alone */
function litByBulbs(look: THREE.MeshStandardMaterial): void {
  look.onBeforeCompile = (shader) => {
    shader.uniforms.uBulbs = darkUniform;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float bulb;\nvarying vec3 vShopAt;\nvarying vec3 vShopOut;\nvarying float vBulb;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvShopAt = position;\nvShopOut = normal;\nvBulb = bulb;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uBulbs;\nvarying vec3 vShopAt;\nvarying vec3 vShopOut;\nvarying float vBulb;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
if (uBulbs * vBulb > 0.01) {
  vec3 to = vec3(0.0, ${BULB.y.toFixed(2)}, ${BULB.z.toFixed(2)}) - vShopAt;
  float away = dot(to, to);
  // (its sheets have one side only: a face turned from the bulb still has some of what the walls give back)
  float falls = abs(dot(normalize(vShopOut), to)) / sqrt(away + 0.01);
  // (the outsides of its walls stay dark)
  float in_ = 1.0 - max(step(2.985, abs(vShopAt.x)) * step(0.5, abs(vShopOut.x)), step(vShopAt.z, -5.97));
  float under = 1.0 - smoothstep(0.0, 0.05, vShopAt.y - (3.42 - (vShopAt.z + 6.2) * 0.065));
  totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.74, 0.44) * (uBulbs * under * in_ * (0.16 + 0.84 * falls) * 1.5 / (1.0 + 0.3 * away));
}`);
  };
  look.customProgramCacheKey = () => 'market-bulbs';
}

/** After dark: a glow about each shop's bulb, and what it throws on the lane in front, on `ground` */
export function lightLadipo(into: THREE.Object3D, puts: readonly Put[], ground: readonly GroundPatch[]): void {
  const out = (p: Put, d: number, y: number) => ({ x: p.x + Math.sin(p.yaw) * d, y, z: p.z + Math.cos(p.yaw) * d });
  const shops = puts.filter((p) => p.thing in TRADES);
  const look = poolMaterial(0xffb866);
  const pools = lampPools(shops.map((p) => out(p, 1.1, 0)), 4.2, ground, look);
  if (pools) {
    lightOnGenerator(pools, look, 0.34);
    into.add(pools);
  }
  into.add(lampHalos(shops.map((p) => out(p, BULB.z, BULB.y)), 0.75, 0xffdfa8, 0.95, lightOnGenerator));
}

/** Puts these into `into` once their shapes are here */
export async function standLadipo(into: THREE.Object3D, puts: readonly Put[]): Promise<void> {
  const all = await fetchShapes();
  const up = new THREE.Vector3(0, 1, 0);
  const things = puts.flatMap((p) => {
    const shape = all.get(p.thing);
    return shape ? [{ shape, tint: p.tint === undefined ? undefined : new THREE.Color(p.tint), m: new THREE.Matrix4().compose(new THREE.Vector3(p.x, 0, p.z), new THREE.Quaternion().setFromAxisAngle(up, p.yaw), new THREE.Vector3((p.wide ?? 6) / 6, 1, 1)) }] : [];
  });
  if (!things.length) return;
  const look = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.68, metalness: 0.12, side: THREE.DoubleSide });
  look.name = 'real market';
  litByBulbs(look);
  const mesh = nearFar(things, look);
  // (painted as it is: the street's photographs of plaster and wood are not for it, see street/real/Wear)
  mesh.name = 'real market shops';
  mesh.userData.surface = true;
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.layers.mask = into.layers.mask;
  into.add(mesh);
  mesh.updateMatrixWorld(true);
}
