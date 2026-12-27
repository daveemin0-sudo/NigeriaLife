import * as THREE from 'three';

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
  /** 0 to 1: a cooking pot's fire smokes less than fat on coals */
  smoke?: number;
}

const FLAMES = 5;
const PUFFS = 6;

const vertex = /* glsl */ `
  attribute vec3 spot;
  attribute vec4 kind; // seed, flame or smoke, strength, along
  uniform float time;
  varying vec2 at;
  varying float isSmoke;
  varying float shown;
  void main() {
    float t = fract(time * (kind.y > 0.5 ? 0.17 : 1.1 + kind.x * 0.7) + kind.x * 7.31);
    vec3 p = spot;
    vec2 size;
    if (kind.y > 0.5) {
      p += vec3(0.55 * t * t + sin(time * 0.7 + kind.x * 9.0) * 0.1 * t, 0.12 + 2.1 * t, 0.28 * t + cos(time * 0.5 + kind.x * 5.0) * 0.1 * t);
      size = vec2(0.13 + 0.62 * t);
      shown = kind.z * smoothstep(0.0, 0.12, t) * (1.0 - t) * 0.42;
    } else {
      float beat = 0.55 + 0.45 * sin(time * (6.0 + kind.x * 5.0) + kind.x * 40.0);
      size = vec2(0.05 + 0.03 * kind.x, (0.09 + 0.1 * kind.x) * (0.5 + beat));
      p.y += size.y * 0.8;
      shown = kind.z * (0.35 + 0.65 * beat);
    }
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    mv.xy += position.xy * size;
    at = position.xy;
    isSmoke = kind.y;
    if (kind.z <= 0.0) mv.xyz = vec3(0.0, 0.0, 10.0);
    gl_Position = projectionMatrix * mv;
  }`;
const fragment = /* glsl */ `
  uniform vec3 smokeColour;
  varying vec2 at;
  varying float isSmoke;
  varying float shown;
  void main() {
    if (isSmoke > 0.5) {
      float d = dot(at, at);
      float a = shown * exp(-3.2 * d) * step(d, 1.0);
      gl_FragColor = vec4(smokeColour * a, a);
    } else {
      float h = at.y * 0.5 + 0.5;
      float w = abs(at.x) / max(0.05, (1.0 - h) * (0.55 + 0.9 * h));
      float a = shown * smoothstep(1.0, 0.25, w) * smoothstep(0.0, 0.12, h);
      vec3 c = mix(vec3(1.0, 0.62, 0.16), vec3(0.95, 0.2, 0.03), h);
      gl_FragColor = vec4(c * a, a * 0.15);
    }
    #include <colorspace_fragment>
  }`;

export class FireAndSmoke extends THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial> {
  private readonly each = FLAMES + PUFFS;
  private readonly smokes: number[];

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
      for (let i = 0; i < FLAMES + PUFFS; i++) {
        const u = (rand(k * 31 + i) - 0.5) * s.long;
        at.push(s.x + Math.cos(s.yaw) * u, s.y, s.z - Math.sin(s.yaw) * u);
        const smoke = i >= FLAMES;
        kind.push(smoke ? (i - FLAMES) / PUFFS / 7.31 + rand(k) * 0.01 : rand(k * 17 + i * 3), smoke ? 1 : 0, smoke ? s.smoke ?? 1 : 1, 0);
      }
    });
    g.setAttribute('spot', new THREE.InstancedBufferAttribute(new Float32Array(at), 3));
    g.setAttribute('kind', new THREE.InstancedBufferAttribute(new Float32Array(kind), 4));
    g.instanceCount = spots.length * (FLAMES + PUFFS);
    g.boundingSphere = box.expandByScalar(3).getBoundingSphere(new THREE.Sphere());
    const material = new THREE.ShaderMaterial({
      uniforms: { time: { value: 0 }, smokeColour: { value: new THREE.Color(0xb4b1ab) } },
      vertexShader: vertex, fragmentShader: fragment, transparent: true, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    });
    super(g, material);
    this.name = 'fire and smoke';
    this.smokes = spots.map((s) => s.smoke ?? 1);
    this.renderOrder = 3;
    this.userData.surface = true;
    this.userData.notBody = true;
    this.raycast = () => undefined;
    this.onBeforeRender = () => {
      this.material.uniforms.time.value = (performance.now() / 1000) % 3600;
    };
  }

  /** After dark smoke is as dark as the street it hangs in */
  public shade(day: number): void {
    this.material.uniforms.smokeColour.value.setHex(0xb4b1ab).multiplyScalar(0.12 + 0.88 * day);
  }

  /** The fire at a spot is lit, or out */
  public light(spot: number, on: boolean): void {
    const kind = this.geometry.getAttribute('kind') as THREE.InstancedBufferAttribute;
    for (let i = 0; i < this.each; i++) kind.setZ(spot * this.each + i, !on ? 0 : i < FLAMES ? 1 : this.smokes[spot]);
    kind.needsUpdate = true;
  }
}
