import * as THREE from 'three';
import { assetUrl } from '../../assets/assetUrl';
import { lightAtNight, softSpot } from '../street/NightGlow';
import { seededRandom } from '../../graphics/MeshBaker';
import { farLamps, openSea } from '../../graphics/Water';
import { SKY } from '../SkyDome';
import { EXPRESS } from './layout';

/**
 * Lagos on the horizon: the city that goes on past what is drawn. A band all round the camera with the game's own
 * buildings on it, photographed from the side (tools/street/skyline.mjs) and seen through the haze. On land it is the
 * city all round; out on the lagoon it is a low far shore, with the island's towers standing where the island is.
 */

const RADIUS = 285;
/** The picture's height in the world, and where the ground is in it */
const HIGH = 33;
const BELOW = 0.05;
/** How long the change from one to the other takes, metres of road either side of the water's edge */
const FADE = 110;

export class Skyline {
  public readonly group = new THREE.Group();
  private readonly land: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly shore: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly haze: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;

  private readonly lit: THREE.Points;
  /** The street lamps along the far shore: the same that stand in the water as streaks */
  private readonly lamps: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  /** How many of them are to the north: those there are where the open sea lies south */
  private readonly north: number;

  constructor() {
    this.group.name = 'skyline';
    const picture = new THREE.TextureLoader().load(assetUrl('textures/street/skyline.webp'));
    picture.colorSpace = THREE.SRGBColorSpace;
    picture.wrapS = THREE.RepeatWrapping;
    // The island's towers are in the middle of the picture, and the island is where the road came from
    const island = EXPRESS.to < EXPRESS.lagoonTo ? Math.PI : 0;
    this.land = this.band(picture, 0.5, 1, island);
    this.shore = this.band(picture, 0, 0.5, island);
    // Under it the ground and the water run out into the haze
    const strip = new THREE.CylinderGeometry(RADIUS + 1, RADIUS + 1, 1, 48, 3, true);
    const at = strip.getAttribute('position');
    const colour = new Float32Array(at.count * 4).fill(1);
    const levels = [5, 0.6, -4, -30];
    for (let i = 0; i < at.count; i++) {
      const row = Math.round((0.5 - at.getY(i)) * 3);
      at.setY(i, levels[row]);
      colour[i * 4 + 3] = row === 0 ? 0 : 1;
    }
    strip.setAttribute('color', new THREE.BufferAttribute(colour, 4));
    this.haze = new THREE.Mesh(strip, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.BackSide, fog: false, toneMapped: false }));
    this.haze.renderOrder = -12;
    this.haze.name = 'skyline haze';
    for (const m of [this.haze, this.land, this.shore]) {
      m.frustumCulled = false;
      m.userData.surface = true;
      // It stands as far off as the camera sees, wherever the camera goes
      m.onBeforeRender = (_r, _s, camera) => {
        const far = (camera as THREE.PerspectiveCamera).far || 300;
        const k = (Math.min(far, 900) * 0.95) / RADIUS;
        m.matrixWorld.makeScale(k, k, k).setPosition(camera.matrixWorld.elements[12], camera.matrixWorld.elements[13] - 1.2, camera.matrixWorld.elements[14]);
        m.modelViewMatrix.multiplyMatrices(camera.matrixWorldInverse, m.matrixWorld);
      };
      m.matrixAutoUpdate = false;
      m.matrixWorldAutoUpdate = false;
      this.group.add(m);
    }
    this.lit = this.windows(island);
    const lamps = [...farLamps()].sort((a, b) => a.z - b.z);
    this.north = lamps.filter((l) => l.z < -0.05).length;
    this.lamps = this.round('far lamps', lamps.flatMap((l, i) => [l.x * RADIUS * 0.985, 0.9 + ((i * 7) % 5) * 0.4, l.z * RADIUS * 0.985]), new THREE.PointsMaterial({ size: 7.5, map: softSpot(), vertexColors: true, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
    this.lamps.geometry.setAttribute('color', new THREE.Float32BufferAttribute(lamps.flatMap((l) => l.colour.clone().multiplyScalar(0.45 + 0.75 * l.bright).toArray()), 3));
    this.group.add(this.lit, this.lamps);
  }

  private band(picture: THREE.Texture, v0: number, v1: number, turn: number): Skyline['land'] {
    const g = new THREE.CylinderGeometry(RADIUS, RADIUS, HIGH, 64, 1, true, turn - Math.PI, Math.PI * 2).translate(0, HIGH * (0.5 - BELOW), 0);
    const uv = g.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, 1 - uv.getX(i), v0 + (0.002 + uv.getY(i) * 0.996) * (v1 - v0));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: picture, transparent: true, depthWrite: false, side: THREE.BackSide, fog: false }));
    m.renderOrder = -11;
    m.name = 'skyline';
    return m;
  }

  /** Lit windows in it after dark */
  private windows(island: number): THREE.Points {
    const rand = seededRandom(8128);
    const at: number[] = [];
    for (let i = 0; i < 420; i++) {
      const near = i < 170;
      const a = near ? island + (rand() - 0.5) * 1.75 : rand() * Math.PI * 2;
      at.push(Math.sin(a) * RADIUS * 0.99, 0.6 + (near ? rand() ** 1.7 * 17 : rand() ** 1.6 * 4.2), Math.cos(a) * RADIUS * 0.99);
    }
    const look = new THREE.PointsMaterial({ color: 0xffcf8a, size: 1.5, map: softSpot(), transparent: true, opacity: 0, depthWrite: false, fog: false });
    const points = this.round('skyline windows', at, look);
    lightAtNight(points, look, 0.85);
    return points;
  }

  /** Points on the horizon all round, that go where the camera goes */
  private round(name: string, at: number[], look: THREE.PointsMaterial): THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial> {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    const points = new THREE.Points(g, look);
    points.name = name;
    points.frustumCulled = false;
    points.renderOrder = -10;
    points.onBeforeRender = (_r, _s, camera) => {
      points.matrixWorld.makeTranslation(camera.matrixWorld.elements[12], camera.matrixWorld.elements[13] - 1.2, camera.matrixWorld.elements[14]);
      points.modelViewMatrix.multiplyMatrices(camera.matrixWorldInverse, points.matrixWorld);
    };
    points.matrixAutoUpdate = false;
    points.matrixWorldAutoUpdate = false;
    return points;
  }

  /** The lamps come on with the night, as their streaks in the water do */
  private lamplight(count: number): void {
    const night = SKY.uNight.value;
    this.lamps.visible = night > 0.01;
    this.lamps.material.opacity = night;
    this.lamps.geometry.setDrawRange(0, count);
  }

  /** South of the island, by the creek and the ocean: only the haze where the water ends */
  public overWater(water: THREE.Color): void {
    this.land.visible = this.shore.visible = this.lit.visible = false;
    openSea.value = 1;
    this.lamplight(this.north);
    // The far water itself, on to the horizon
    this.haze.material.color.copy(water);
  }

  /** Where the player is along the road, and what colour the haze and the daylight are now */
  public update(z: number, haze: THREE.Color, water: THREE.Color): void {
    const { lagoonFrom: a, lagoonTo: b } = EXPRESS;
    const out = THREE.MathUtils.smoothstep(Math.min(z - Math.min(a, b), Math.max(a, b) - z), -FADE, FADE);
    this.land.material.opacity = 0.82 * (1 - out);
    this.shore.material.opacity = 0.82 * out;
    this.land.visible = out < 0.99;
    this.shore.visible = out > 0.01;
    this.lit.visible = true;
    openSea.value = 0;
    this.lamplight(Infinity);
    // (over the lagoon it is the far water itself)
    this.haze.material.color.copy(haze).lerp(water, out);
    // As light as the day is: the haze has the colour of it
    const light = THREE.MathUtils.clamp(Math.max(haze.r, haze.g, haze.b) * 1.15, 0.015, 1);
    for (const m of [this.land, this.shore]) m.material.color.setRGB(light, light, light).lerp(haze, 0.25);
  }
}
