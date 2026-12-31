import * as THREE from 'three';
import { darkness } from './NightGlow';

/**
 * Fire over coals and the smoke off it, for every grill and cooking fire of a street in one draw: small flames that lick
 * and die down, fat smoke that leans with the wind and thins out. All of the movement is worked out on the graphics chip.
 */
export interface FireSpot {
  x: number;
  y: number;
  z: number;
  /** How long the fire bed is, and the way it lies */
  long: number;
  yaw: number;
  /** How high the bed is over the ground */
  high?: number;
  /** 0 to 1: a cooking pot's fire smokes less than fat on coals */
  smoke?: number;
}

const FLAMES = 5;
const PUFFS = 6;
/** The glow round the coals after dark, and the light they throw on the ground */
const GLOWS = 2;

const vertex = /* glsl */ `
  attribute vec3 spot;
  attribute vec4 kind; // seed; flame 0, smoke 1, glow 2, light on the ground 3; strength; height over the ground
  uniform float time;
  uniform float night;
  varying vec2 at;
  varying float isSmoke;
  varying float shown;
  void main() {
    float t = fract(time * (kind.y > 0.5 ? 0.17 : 1.1 + kind.x * 0.7) + kind.x * 7.31);
    vec3 p = spot;
    vec2 size;
    if (kind.y > 1.5) {
      shown = kind.z * night * (0.86 + 0.14 * sin(time * 7.0 + sin(time * 3.1) * 2.0));
      size = vec2(0.85);
      if (kind.y > 2.5) p += vec3(position.x * 1.7, 0.03 - kind.w, -position.y * 1.7);
    } else if (kind.y > 0.5) {
      p += vec3(0.55 * t * t + sin(time * 0.7 + kind.x * 9.0) * 0.1 * t, 0.12 + 2.1 * t, 0.28 * t + cos(time * 0.5 + kind.x * 5.0) * 0.1 * t);
      size = vec2(0.16 + 0.75 * t);
      shown = kind.z * smoothstep(0.0, 0.2, t) * (1.0 - t) * (1.0 - t) * 0.36;
    } else {
      float beat = 0.55 + 0.45 * sin(time * (6.0 + kind.x * 5.0) + kind.x * 40.0);
      size = vec2(0.06 + 0.035 * kind.x, (0.045 + 0.055 * kind.x) * (0.45 + beat));
      p.y += size.y * 0.55;
      p.x += sin(time * 9.0 + kind.x * 30.0) * 0.012;
      shown = kind.z * (0.25 + 0.6 * beat);
    }
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    if (kind.y < 2.5) mv.xy += position.xy * size;
    // (the glow is held a little toward whoever looks, so that it lies on the meat and the rim of the drum too)
    if (kind.y > 1.5 && kind.y < 2.5) mv.z += 0.34;
    at = position.xy;
    isSmoke = kind.y;
    if (kind.z <= 0.0) mv.xyz = vec3(0.0, 0.0, 10.0);
    gl_Position = projectionMatrix * mv;
  }`;
const fragment = /* glsl */ `
  uniform vec3 smokeColour;
  uniform float time;
  varying vec2 at;
  varying float isSmoke;
  varying float shown;
  void main() {
    if (isSmoke > 1.5) {
      float soft = max(0.0, 1.0 - length(at));
      float a = shown * soft * soft * (isSmoke > 2.5 ? 0.34 : 0.26);
      gl_FragColor = vec4(vec3(1.0, 0.36, 0.08) * a, 0.0);
    } else if (isSmoke > 0.5) {
      float d = dot(at, at);
      float soft = max(0.0, 1.0 - d);
      float a = shown * soft * soft * soft;
      gl_FragColor = vec4(smokeColour * a, a);
    } else {
      // A tongue that sways, wide at the coals and torn at the top
      float h = at.y * 0.5 + 0.5;
      float x = at.x + sin(h * 5.0 - time * 11.0 + shown * 9.0) * 0.22 * h;
      float w = abs(x) / max(0.04, 0.75 * pow(1.0 - h, 0.75) * (0.35 + 1.1 * sqrt(h)));
      float a = shown * smoothstep(1.0, 0.0, w) * smoothstep(0.0, 0.25, h) * (1.0 - 0.6 * h);
      vec3 c = mix(vec3(1.0, 0.45, 0.08), vec3(0.85, 0.13, 0.02), h);
      gl_FragColor = vec4(c * a * 1.3, a * 0.1);
    }
    #include <colorspace_fragment>
  }`;

export class FireAndSmoke extends THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial> {
  private readonly each = FLAMES + PUFFS + GLOWS;
  private readonly smokes: number[];
  private readonly glows: number[];

  constructor(spots: readonly FireSpot[]) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const at: number[] = [];
    const kind: number[] = [];
    const rand = (i: number) => Math.abs(Math.sin(i * 91.7 + 3.1) * 43758.5453) % 1;
    const box = new THREE.Box3();
    spots.forEach((s, k) => {
      box.expandByPoint(new THREE.Vector3(s.x, s.y, s.z));
      for (let i = 0; i < FLAMES + PUFFS + GLOWS; i++) {
        const glow = i - FLAMES - PUFFS;
        if (glow >= 0) {
          at.push(s.x, s.y, s.z);
          kind.push(0, 2 + glow, Math.min(1, s.long * 1.1), s.high ?? 0.84);
          continue;
        }
        const u = (rand(k * 31 + i) - 0.5) * s.long;
        at.push(s.x + Math.cos(s.yaw) * u, s.y, s.z - Math.sin(s.yaw) * u);
        const smoke = i >= FLAMES;
        kind.push(smoke ? (i - FLAMES) / PUFFS / 7.31 + rand(k) * 0.01 : rand(k * 17 + i * 3), smoke ? 1 : 0, smoke ? s.smoke ?? 1 : 1, 0);
      }
    });
    g.setAttribute('spot', new THREE.InstancedBufferAttribute(new Float32Array(at), 3));
    g.setAttribute('kind', new THREE.InstancedBufferAttribute(new Float32Array(kind), 4));
    g.instanceCount = spots.length * (FLAMES + PUFFS + GLOWS);
    g.boundingSphere = box.expandByScalar(3).getBoundingSphere(new THREE.Sphere());
    const material = new THREE.ShaderMaterial({
      uniforms: { time: { value: 0 }, night: { value: 0 }, smokeColour: { value: new THREE.Color(0xb4b1ab) } },
      vertexShader: vertex, fragmentShader: fragment, transparent: true, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    });
    super(g, material);
    this.name = 'fire and smoke';
    this.smokes = spots.map((s) => s.smoke ?? 1);
    this.glows = spots.map((s) => Math.min(1, s.long * 1.1));
    this.renderOrder = 3;
    this.userData.surface = true;
    this.userData.notBody = true;
    this.raycast = () => undefined;
    this.onBeforeRender = () => {
      this.material.uniforms.time.value = (performance.now() / 1000) % 3600;
      const night = darkness();
      this.material.uniforms.night.value = night;
      // (after dark smoke is as dark as the street it hangs in, but for the coals under it)
      this.material.uniforms.smokeColour.value.setHex(0xb4b1ab).multiplyScalar(1 - 0.86 * night);
    };
  }

  /** The fire at a spot is lit, or out */
  public light(spot: number, on: boolean): void {
    const kind = this.geometry.getAttribute('kind') as THREE.InstancedBufferAttribute;
    for (let i = 0; i < this.each; i++) kind.setZ(spot * this.each + i, !on ? 0 : i < FLAMES ? 1 : i < FLAMES + PUFFS ? this.smokes[spot] : this.glows[spot]);
    kind.needsUpdate = true;
  }
}
