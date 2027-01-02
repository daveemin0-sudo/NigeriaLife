import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { shopBoards, type ShopsAt } from './ShopBoards';
import type { Obstruction } from '../../plan/CityPlan';
import { assetUrl } from '../../../assets/assetUrl';
import { nextFrame, sheetMaterial, streetPictures, surfaceMaterial } from './StreetSurfaces';
import { siteLook } from './BuildingWork';
import { openHomes } from '../../../realestate/real/RealHomes';
import { buildSites, unfinished } from './Sites';
import { StreetSun, streetSunIn } from './StreetSun';
import { RealBlocks, type Grown, type Paint, type Passing } from './RealBlocks';
import { openLongRoad, uproot } from './LongRoad';
import { openQuarter } from './RealQuarter';
import type { VillaSpot } from '../../quarters/Villas';
import type { Quarter } from '../../quarters/Quarter';
import type { Expressway } from '../../expressway/Expressway';
import { wearPhotos } from './Wear';
import { layBroad, layStreets } from './RealGround';
import type { Body, CityFabric } from '../../density/CityFabric';
import { MAIN_JUNCTION_GAPS, MAIN_ROAD } from '../../density/StreetLayout';
import type { StreetPictures } from './StreetSurfaces';
import type { TreeAt } from '../../kit/Trees';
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

/** A mesh's shape with the stretch between two lines across the city (z) cut out of it, cut clean where it crosses them */
export function without(mesh: THREE.Mesh, from: number, to: number): THREE.BufferGeometry {
  const flat = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry;
  const names = Object.keys(flat.attributes);
  const at = new THREE.Vector3();
  type Corner = { z: number; v: Record<string, number[]> };
  const position = flat.getAttribute('position');
  const corner = (i: number): Corner => ({
    z: at.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld).z,
    v: Object.fromEntries(names.map((n) => [n, Array.from({ length: flat.getAttribute(n).itemSize }, (_, k) => flat.getAttribute(n).getComponent(i, k))])),
  });
  /** What of a piece lies on one side of a line */
  const side = (piece: Corner[], line: number, sign: number): Corner[] => {
    const out: Corner[] = [];
    piece.forEach((a, i) => {
      const b = piece[(i + 1) % piece.length];
      const da = (a.z - line) * sign;
      const db = (b.z - line) * sign;
      if (da >= 0) out.push(a);
      if (da * db < 0) {
        const t = da / (da - db);
        out.push({ z: line, v: Object.fromEntries(names.map((n) => [n, a.v[n].map((q, k) => q + (b.v[n][k] - q) * t)])) });
      }
    });
    return out;
  };
  const kept: Record<string, number[]> = Object.fromEntries(names.map((n) => [n, []]));
  const old = (Array.isArray(mesh.material) ? mesh.geometry.groups : []).slice();
  const groups: Array<{ start: number; count: number; materialIndex?: number }> = [];
  let count = 0;
  for (const g of old.length ? old : [{ start: 0, count: position.count, materialIndex: 0 }]) {
    const start = count;
    for (let i = g.start; i < g.start + g.count; i += 3) {
      const piece = [corner(i), corner(i + 1), corner(i + 2)];
      for (const part of [side(piece, from, -1), side(piece, to, 1)]) {
        for (let k = 1; k + 1 < part.length; k++) {
          for (const c of [part[0], part[k], part[k + 1]]) for (const n of names) kept[n].push(...c.v[n]);
          count += 3;
        }
      }
    }
    groups.push({ start, count: count - start, materialIndex: g.materialIndex });
  }
  const cut = new THREE.BufferGeometry();
  for (const n of names) cut.setAttribute(n, new THREE.Float32BufferAttribute(kept[n], flat.getAttribute(n).itemSize, false));
  if (old.length) for (const g of groups) cut.addGroup(g.start, g.count, g.materialIndex);
  return cut;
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
  /** The buildings of the rest of Lagos in the same look, and its ground */
  public readonly blocks = new RealBlocks();
  private pics: StreetPictures | null = null;
  private signs: THREE.Texture | null = null;
  private leaves: THREE.Material | null = null;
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
    this.pics = pics;
    this.signs = signs;
    const looks: Record<string, THREE.Material> = { main: surfaceMaterial(pics), sheet: sheetMaterial(signs, 'over'), things: sheetMaterial(things, 'cut') };
    this.leaves = looks.things;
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

  /** Where the city's trees stand (butterflies keep near them) */
  public readonly greens: THREE.Vector3[] = [];

  /** The rest of Lagos in the same look: its other buildings and streets, once Broad Street itself is up */
  public async openCity(fabric: CityFabric, more: { bodies: Body[]; trees: Grown[]; houses: VillaSpot[]; shops: ShopsAt; smart: (x: number, z: number) => number }, trees: THREE.Object3D[], detail: 'phone' | 'full', compile: (group: THREE.Object3D) => Promise<unknown>): Promise<THREE.Object3D> {
    const city = new THREE.Group();
    city.name = 'real city';
    siteLook.material = this.surface();
    const goingUp = unfinished(more.bodies);
    this.sites = new THREE.Group();
    this.sites.name = 'building sites';
    for (const shape of buildSites(goingUp)) {
      const m = new THREE.Mesh(shape, this.surface());
      m.name = 'real building site';
      m.userData.surface = true;
      m.receiveShadow = true;
      this.sites.add(m);
    }
    const grown = trees.flatMap((o) => (o.userData.trees as TreeAt[]).map((t) => ({ ...t, at: o.localToWorld(new THREE.Vector3(t.x, 0, t.z)) }))).filter((t) => !covers(t.at.x, t.at.z));
    await this.blocks.load(`${BASE}blocks.glb`, { pics: this.pics!, signs: this.signs!, leaves: this.leaves! }, [...fabric.bodies.filter((b) => !covers((b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2)), ...more.bodies.filter((b) => !goingUp.has(b))], [...grown, ...more.trees], more.houses, more.smart);
    this.greens.push(...grown.map((t) => t.at), ...more.trees.map((t) => t.at));
    this.blocks.reach = detail === 'full' ? 85 : 42;
    this.blocks.hang(fabric.boards);
    // Along the long road every shop has its board
    const shops = await new THREE.TextureLoader().loadAsync(assetUrl('textures/street/shops.webp'));
    shops.colorSpace = THREE.SRGBColorSpace;
    shops.flipY = false;
    shops.anisotropy = detail === 'full' ? 8 : 2;
    this.renderer.initTexture(shops);
    this.shops = { picture: shops, at: more.shops };
    this.boards = shopBoards(this.blocks.fronts, shops, more.shops);
    city.add(this.boards);
    const ground = layStreets(fabric.laid(), covers);
    const [gap] = MAIN_JUNCTION_GAPS;
    layBroad(ground, MAIN_ROAD.zMin, gap[0]);
    layBroad(ground, gap[1], STRETCH.from);
    layBroad(ground, STRETCH.to, MAIN_ROAD.zMax);
    await nextFrame();
    const paving = new THREE.Mesh(ground.shape(), this.surface());
    paving.name = 'real ground';
    paving.receiveShadow = true;
    city.add(paving, this.blocks.group);
    await compile(city);
    this.group.add(city);
    // The houses players have built, in the same look (the city stands without them if they can't be had)
    void openHomes(`${BASE}homes.glb`, this.surface()).catch((e) => console.warn('the real houses could not be opened', e));
    return city;
  }

  /** The whole city throws shade, not Broad Street alone: whatever of it stands still and is solid, as one shape */
  public async shadeCity(roots: THREE.Object3D[], detail: 'phone' | 'full'): Promise<void> {
    const at: number[] = [];
    const index: number[] = [];
    const v = new THREE.Vector3();
    const m = new THREE.Matrix4();
    const box = new THREE.Box3();
    let work = 0;
    const take = async (o: THREE.Object3D): Promise<void> => {
      if (!o.visible || o.userData.streetLife === 'moving') return;
      const mesh = o as THREE.InstancedMesh;
      const material = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.Material | undefined;
      if (mesh.isMesh && !(o as unknown as THREE.SkinnedMesh).isSkinnedMesh && !mesh.userData.surface && !material?.transparent) {
        const position = mesh.geometry.getAttribute('position');
        if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
        for (let i = 0; i < (mesh.isInstancedMesh ? mesh.count : 1); i++) {
          if (mesh.isInstancedMesh) mesh.getMatrixAt(i, m).premultiply(mesh.matrixWorld);
          else m.copy(mesh.matrixWorld);
          box.copy(mesh.geometry.boundingBox!).applyMatrix4(m);
          // Small things, things lying on the ground, and what is out over the water throw none worth having
          const [wide, high] = [Math.max(box.max.x - box.min.x, box.max.z - box.min.z), box.max.y - box.min.y];
          if (!Number.isFinite(wide) || Math.max(wide, high) < 0.9 || box.max.y < 0.6 || box.min.x < -140 || box.max.x > 140 || box.min.z < -150 || box.max.z > 150) continue;
          const base = at.length / 3;
          for (let k = 0; k < position.count; k++) v.fromBufferAttribute(position, k).applyMatrix4(m).toArray(at, at.length);
          const list = mesh.geometry.index;
          for (let k = 0; k < (list?.count ?? position.count); k++) index.push(base + (list ? list.getX(k) : k));
          if ((work += position.count) > 4000) {
            work = 0;
            await nextFrame();
          }
        }
      }
      for (const child of o.children) await take(child);
    };
    for (const root of roots) await take(root);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    g.setIndex(index);
    const solid = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide }));
    solid.frustumCulled = false;
    this.shadeTriangles = index.length / 3;
    await this.sun!.widen(this.renderer, [solid, this.blocks.shade()], detail === 'full' ? 75 : 55);
  }
  public shadeTriangles = 0;
  private boards: THREE.Group | null = null;
  private shops: { picture: THREE.Texture; at: ShopsAt } | null = null;
  private sites: THREE.Group | null = null;

  /** The road out over the lagoon, the mainland and Ikeja: its ground, its trees and the places along it */
  public openRoad(road: Expressway): void {
    // (made ready with the city, they belong to the road: a stretch of them is drawn when it is in view)
    if (this.boards) road.group.add(this.boards);
    if (this.sites) this.group.add(this.sites);
    openLongRoad(road, this.blocks, this.pics!);
  }

  /** The photographs themselves, for shapes made with `Ground` */
  public surface(): THREE.Material {
    return (this.photographs ??= surfaceMaterial(this.pics!));
  }
  private photographs: THREE.Material | null = null;
  /** Over the creek: the ground of Victoria Island, and the real buildings in the plain ones' place */
  /** A stretch of the road to Epe the player is coming to: its buildings and trees, then its ground. Undone with `closeStretch` */
  public async openStretch(quarter: Quarter, seed: number, paint?: Paint): Promise<Passing | null> {
    const it = this.blocks.raise(quarter.bodies(), quarter.villas(), [...quarter.trees().map(({ tree, at }) => ({ ...tree, at })), ...uproot(quarter.group)], seed, paint);
    if (it) {
      quarter.housesStand();
      // (its shops' boards come and go with it)
      if (this.shops) quarter.group.add(shopBoards(it.fronts, this.shops.picture, this.shops.at, seed, Infinity));
      await openQuarter(quarter, this.pics!);
    }
    return it;
  }

  public closeStretch(it: Passing): void {
    this.blocks.clear(it);
  }

  public async openQuarter(quarter: Quarter): Promise<void> {
    this.blocks.plant(uproot(quarter.group));
    quarter.housesStand();
    await openQuarter(quarter, this.pics!);
  }

  /** Everything else that stands in the city keeps its shape and wears the photographs */
  public wear(roots: THREE.Object3D[], detail: 'phone' | 'full', plaster: ReadonlyMap<THREE.Material, THREE.Color>, compile: (group: THREE.Object3D) => Promise<unknown>): Promise<number> {
    return wearPhotos(roots, detail, this.pics!, plaster, compile);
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
        // The old road, kerbs and pavements run on past the ends of the new street: only the part it covers goes
        const long = box.max.z - box.min.z >= 60 && box.max.y < 1 && box.min.x >= -13.7 && box.max.x <= 13.7;
        if (long) {
          mesh.geometry = without(mesh, STRETCH.from, STRETCH.to);
          gone++;
          for (const child of o.children) visit(child);
          return;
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

  public update(sunLight: THREE.DirectionalLight, hour: number, eye?: THREE.Vector3): void {
    if (!this.ready || !this.group.visible) return;
    if (eye) this.blocks.update(eye);
    this.sun?.update(this.renderer, sunLight, hour, eye);
    // In a narrow street the light comes back off every wall: shade there is bright and warm by day
    const day = THREE.MathUtils.clamp(Math.min(hour - 6.2, 18.9 - hour) / 1.4, 0, 1);
    StreetSun.lift(this.shade.setRGB(0.5, 0.52, 0.6).lerp(RealStreet.BOUNCE, day));
  }
}
