import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type { Obstruction } from '../../plan/CityPlan';
import { assetUrl } from '../../../assets/assetUrl';
import { nextFrame, sheetMaterial, streetPictures, surfaceMaterial } from './StreetSurfaces';
import { StreetSun, streetSunIn } from './StreetSun';
import SOLID from './solid.json';

/**
 * Broad Street from the bank to the barber's, made to look as real as a phone can carry: walls, paving, roofs and
 * shutters from photographs, real windows and shopfronts, trees and chairs from scans, sunlight that casts shade.
 * It is put together beforehand (tools/street) and fetched while the game opens; until it has come, and wherever
 * it cannot be had, the street drawn in code stays as it was. The doors, stairs and stalls stand where they always
 * did, so nothing anybody does there changes.
 */

const BASE = assetUrl('models/street/');
/** The stretch it covers */
export const STRETCH = { from: -47, to: 43 };

/** Is a spot in ground the new street covers? The road and its pavements, and the plots behind them */
export function covers(x: number, z: number): boolean {
  if (Math.abs(x) < 13.7) return z > STRETCH.from && z < STRETCH.to;
  return x < 0 ? x > -30 && z > -45 && z < STRETCH.to : x < 23.5 && z > -39.3 && z < 41.4;
}

export class RealStreet {
  public readonly group = new THREE.Group();
  /** How much brighter than the open sky alone the shade of the street is at midday */
  public static readonly BOUNCE = new THREE.Color(2.1, 1.98, 1.8);
  private readonly shade = new THREE.Color();
  public ready = false;
  public failed = false;
  /** The photographed sky that came with it */
  public sky: THREE.Texture | null = null;
  private sun: StreetSun | null = null;
  public readonly renderer: THREE.WebGLRenderer;

  constructor(renderer: THREE.WebGLRenderer) {
    this.renderer = renderer;
    streetSunIn(renderer);
    this.group.name = 'real street';
  }

  /** What it puts on the ground where nothing stood before: buildings in the gaps, walls, planters, tables */
  public obstructions(): Obstruction[] {
    if (this.failed) return [];
    return (SOLID as number[][]).map(([minX, maxX, minZ, maxZ, height], i) => ({ owner: `Broad Street #${i}`, structure: height > 2, height, minX, maxX, minZ, maxZ }));
  }

  public async load(detail: 'phone' | 'full'): Promise<void> {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    const picture = async (name: string) => {
      const t = await new THREE.TextureLoader().loadAsync(`${BASE}${name}.webp`);
      t.colorSpace = THREE.SRGBColorSpace;
      t.flipY = false;
      t.anisotropy = detail === 'full' ? 8 : 2;
      return t;
    };
    const [sky, gltf, pics, signs, things] = await Promise.all([new THREE.TextureLoader().loadAsync(`${BASE}sky.webp`), loader.loadAsync(`${BASE}broad.glb`), streetPictures(this.renderer, BASE, detail === 'full' ? 8 : 2), picture('signs'), picture('things')]);
    sky.wrapS = THREE.RepeatWrapping;
    sky.generateMipmaps = false;
    sky.minFilter = THREE.LinearFilter;
    sky.colorSpace = THREE.SRGBColorSpace;
    this.sky = sky;
    const looks: Record<string, THREE.Material> = { main: surfaceMaterial(pics), sheet: sheetMaterial(signs, 'over'), things: sheetMaterial(things, 'cut') };
    const casters: ConstructorParameters<typeof StreetSun>[0] = [];
    gltf.scene.updateMatrixWorld(true);
    const box = new THREE.Box3();
    for (const mesh of [...gltf.scene.children] as THREE.Mesh[]) {
      const kind = mesh.name.split('_')[0];
      mesh.material = looks[kind];
      mesh.receiveShadow = true;
      mesh.updateMatrix();
      mesh.matrixAutoUpdate = false;
      if (kind !== 'sheet') casters.push({ geometry: mesh.geometry, matrix: mesh.matrix, cut: kind === 'things' ? things : undefined });
      this.group.add(mesh);
      mesh.updateMatrixWorld(true);
      box.expandByObject(mesh);
    }
    // The signs and stains last of all, over the walls they are on
    this.group.children.forEach((m) => (m.renderOrder = m.name.startsWith('sheet') ? 1 : 0));
    this.sun = new StreetSun(casters, box, detail === 'full' ? 3072 : 2048);
    // Everything on the graphics chip before it is shown, a picture a frame, so the game never stands still for it
    for (const t of [signs, things, sky]) {
      await nextFrame();
      this.renderer.initTexture(t);
    }
    await nextFrame();
    await this.sun.warm(this.renderer);
    this.ready = true;
  }

  /** Takes the street drawn in code out of the way (it stays as what is solid, and what is tapped) */
  public replace(groups: THREE.Object3D[], keep: (o: THREE.Object3D) => boolean): number {
    const m = new THREE.Matrix4();
    const at = new THREE.Vector3();
    const box = new THREE.Box3();
    const none = new THREE.Matrix4().makeScale(0, 0, 0);
    let gone = 0;
    const visit = (o: THREE.Object3D): void => {
      if (keep(o)) return;
      const mesh = o as THREE.InstancedMesh;
      if (mesh.isInstancedMesh) {
        let changed = false;
        for (let i = 0; i < mesh.count; i++) {
          mesh.getMatrixAt(i, m);
          at.setFromMatrixPosition(m.premultiply(mesh.matrixWorld));
          if (!covers(at.x, at.z)) continue;
          mesh.userData.stoodAt ??= (mesh.instanceMatrix.array as Float32Array).slice();
          mesh.setMatrixAt(i, none);
          changed = true;
          gone++;
        }
        if (changed) mesh.instanceMatrix.needsUpdate = true;
      } else if (mesh.isMesh) {
        box.setFromObject(mesh);
        box.getCenter(at);
        const long = box.max.z - box.min.z >= 60 && box.max.y < 1 && box.min.x < 13.5 && box.max.x > -13.5;
        if (long && !Array.isArray(mesh.material)) {
          // The old road and pavements run on past the ends: where both lie at one height, the new one shows
          const under = mesh.material as THREE.Material;
          under.polygonOffset = true;
          under.polygonOffsetFactor = 2;
          under.polygonOffsetUnits = 8;
        }
        if (covers(at.x, at.z) && box.max.x - box.min.x < 40 && box.max.z - box.min.z < 60) {
          mesh.visible = false;
          mesh.userData.redrawn = true;
          gone++;
        }
      }
      for (const child of o.children) visit(child);
    };
    for (const g of groups) {
      g.updateWorldMatrix(true, true);
      visit(g);
    }
    return gone;
  }

  public update(sunLight: THREE.DirectionalLight, hour: number): void {
    if (!this.ready || !this.group.visible) return;
    this.sun?.update(this.renderer, sunLight, hour);
    // In a narrow street the light comes back off every wall: shade there is bright and warm by day
    const day = THREE.MathUtils.clamp(Math.min(hour - 6.2, 18.9 - hour) / 1.4, 0, 1);
    StreetSun.lift(this.shade.setRGB(0.5, 0.52, 0.6).lerp(RealStreet.BOUNCE, day));
  }
}
