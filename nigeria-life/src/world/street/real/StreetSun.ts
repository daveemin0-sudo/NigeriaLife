import * as THREE from 'three';

/**
 * Sunlight and shade for a street that never moves. The street is drawn once from the sun into a small depth
 * picture, and drawn again only when the sun has moved on a little (the game runs on Lagos time, so every few
 * minutes). Between times a shadow costs a phone two looks at that picture for each spot, and nothing at all of
 * its processor, where the game's own shadows draw everything twice in every frame.
 */

/** Stands in until there is a street: a shader that looks things up in a depth picture must have one, or nothing is drawn */
const nothing = new THREE.DepthTexture(1, 1, THREE.UnsignedShortType);
nothing.compareFunction = THREE.LessEqualCompare;
nothing.minFilter = nothing.magFilter = THREE.LinearFilter;
nothing.needsUpdate = true;

const uniforms = {
  uSunDepth: { value: nothing },
  uSunView: { value: new THREE.Matrix4() },
  /** 1 while there is a street with shade; how strong the sun's shade is */
  uSunShade: { value: 0 },
  /** The light of the sky on the street, over what the rest of the city gets */
  uSkyLift: { value: new THREE.Color(1, 1, 1) },
  uNight: { value: 0 },
};

/** For a fragment shader with `vStreetAt` (where the spot is in the world) */
export const SUN_PARS = /* glsl */ `
uniform highp sampler2DShadow uSunDepth;
uniform mat4 uSunView;
uniform float uSunShade;
float streetSun(vec3 at, vec3 out_) {
  if (uSunShade == 0.0) return 1.0;
  vec3 c = (uSunView * vec4(at + out_ * 0.07, 1.0)).xyz;
  if (c.x < 0.0 || c.x > 1.0 || c.y < 0.0 || c.y > 1.0 || c.z > 1.0) return 1.0;
  float s = texture(uSunDepth, c + vec3(0.0004, 0.0002, -0.0006)) + texture(uSunDepth, c + vec3(-0.0002, -0.0004, -0.0006));
  // (thins out towards the edge of the picture, where the shade ends)
  vec2 e = smoothstep(0.0, 0.08, min(c.xy, 1.0 - c.xy));
  return mix(1.0, s * 0.5, uSunShade * e.x * e.y);
}`;

/** Every light's chunk of three.js, with the first (the sun) shaded by the street */
export function shadedLights(outward: string): string {
  return THREE.ShaderChunk.lights_fragment_begin.replace(
    'getDirectionalLightInfo( directionalLight, directLight );',
    `getDirectionalLightInfo( directionalLight, directLight );
		if ( UNROLLED_LOOP_INDEX == 0 ) directLight.color *= streetSun( vStreetAt, ${outward} );`
  );
}

/** Whose street it is: a mirror or a picture of somebody, drawn by another renderer, has none */
let streets: THREE.WebGLRenderer | null = null;
export function streetSunIn(renderer: THREE.WebGLRenderer): void {
  streets = renderer;
}

export function bindStreetSun(shader: { uniforms: Record<string, THREE.IUniform> }, renderer?: THREE.WebGLRenderer): void {
  Object.assign(shader.uniforms, uniforms, renderer && renderer !== streets ? { uSunDepth: { value: nothing }, uSunShade: { value: 0 } } : null);
}

/**
 * Anything else that stands in the street (people, cars) taking its shade too. Called for a material before it is
 * first drawn; keeps whatever the material already does to its shader.
 */
export function underStreetSun(material: THREE.Material): void {
  if (material.userData.streetSun || !(material as THREE.MeshStandardMaterial).isMeshStandardMaterial) return;
  material.userData.streetSun = true;
  const before = material.onBeforeCompile;
  const key = material.customProgramCacheKey.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    bindStreetSun(shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vStreetAt;')
      .replace('#include <project_vertex>', `#include <project_vertex>
{
  vec4 at = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    at = instanceMatrix * at;
  #endif
  vStreetAt = (modelMatrix * at).xyz;
}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vStreetAt;${SUN_PARS}`)
      .replace('#include <lights_fragment_begin>', shadedLights('vec3(0.0, 1.0, 0.0)'));
  };
  material.customProgramCacheKey = () => `${key()}|street-sun`;
}

/** Draws something that is not in the street (a picture of a look, taken with the same renderer) in plain light */
export function outOfTheStreet<T>(draw: () => T): T {
  const was = uniforms.uSunShade.value;
  uniforms.uSunShade.value = 0;
  try {
    return draw();
  } finally {
    uniforms.uSunShade.value = was;
  }
}

/** Indoors there is no street: neither its shade nor its light falls across a room */
export function leaveTheStreet(): void {
  uniforms.uSunShade.value = 0;
  uniforms.uSkyLift.value.setRGB(1, 1, 1);
  uniforms.uNight.value = 0;
}

export class StreetSun {
  private readonly target: THREE.WebGLRenderTarget;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.OrthographicCamera();
  private readonly drawnFor = new THREE.Vector3();
  private readonly dir = new THREE.Vector3();
  private readonly corner = new THREE.Vector3();
  private readonly box: THREE.Box3;
  /** Half the width of the ground shaded round the player, once the whole city throws shade (0: only the first street) */
  private round = 0;
  private readonly middle = new THREE.Vector3(Infinity, 0, 0);

  constructor(casters: Array<{ geometry: THREE.BufferGeometry; matrix: THREE.Matrix4; cut?: THREE.Texture }>, box: THREE.Box3, size: number) {
    this.box = box;
    const depth = new THREE.DepthTexture(size, size, THREE.UnsignedShortType);
    depth.compareFunction = THREE.LessEqualCompare;
    depth.minFilter = depth.magFilter = THREE.LinearFilter;
    this.target = new THREE.WebGLRenderTarget(size, size, { depthTexture: depth, format: THREE.RedFormat, generateMipmaps: false });
    for (const c of casters) {
      const m = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, map: c.cut ?? null, alphaTest: c.cut ? 0.45 : 0, colorWrite: false });
      const mesh = new THREE.Mesh(c.geometry, m);
      mesh.matrixAutoUpdate = false;
      mesh.matrix.copy(c.matrix);
      mesh.frustumCulled = false;
      this.scene.add(mesh);
    }
  }

  /** The rest of the city throws shade too: from here on the picture goes along with the player */
  public async widen(renderer: THREE.WebGLRenderer, casters: THREE.Object3D[], round: number): Promise<void> {
    const more = new THREE.Group();
    more.add(...casters);
    await renderer.compileAsync(more, this.camera);
    this.scene.add(more);
    this.round = round;
    this.drawnFor.set(0, 0, 0);
  }

  /** Its shaders made ready, off the page's own thread where the browser can */
  public async warm(renderer: THREE.WebGLRenderer): Promise<void> {
    await renderer.compileAsync(this.scene, this.camera);
  }

  /** Draws the shade again if the sun has moved. True when it did */
  public update(renderer: THREE.WebGLRenderer, sun: THREE.DirectionalLight, hour: number, eye?: THREE.Vector3): boolean {
    this.dir.subVectors(sun.position, sun.target.position).normalize();
    // Lit from almost the side, a street is all shade: held a little higher than the sun really goes
    this.dir.y = Math.max(this.dir.y, 0.24);
    this.dir.normalize();
    const day = THREE.MathUtils.clamp(Math.min(hour - 5.6, 19.4 - hour) / 0.8, 0, 1);
    uniforms.uNight.value = 1 - THREE.MathUtils.clamp(Math.min(hour - 5.9, 18.9 - hour) / 0.7, 0, 1);
    uniforms.uSunShade.value = 0.55 + 0.45 * day;
    const box = this.box;
    let moved = false;
    if (this.round && eye && Math.max(Math.abs(eye.x - this.middle.x), Math.abs(eye.z - this.middle.z)) > this.round * 0.22) {
      moved = true;
      this.middle.copy(eye);
      box.min.set(eye.x - this.round, 0, eye.z - this.round);
      box.max.set(eye.x + this.round, 14, eye.z + this.round);
    }
    if (!moved && this.drawnFor.dot(this.dir) > 0.99985) return false;
    this.drawnFor.copy(this.dir);
    const cam = this.camera;
    this.box.getCenter(cam.position).addScaledVector(this.dir, 120);
    cam.up.set(0, 0, 1);
    cam.lookAt(this.box.getCenter(this.corner));
    cam.updateMatrixWorld();
    let [l, r, b, t, n, f] = [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity];
    for (let i = 0; i < 8; i++) {
      this.corner.set(i & 1 ? this.box.max.x : this.box.min.x, i & 2 ? this.box.max.y : this.box.min.y, i & 4 ? this.box.max.z : this.box.min.z).applyMatrix4(cam.matrixWorldInverse);
      l = Math.min(l, this.corner.x); r = Math.max(r, this.corner.x);
      b = Math.min(b, this.corner.y); t = Math.max(t, this.corner.y);
      n = Math.min(n, -this.corner.z); f = Math.max(f, -this.corner.z);
    }
    Object.assign(cam, { left: l, right: r, bottom: b, top: t, near: Math.min(n - 1, this.round ? n - 80 : n - 1), far: f + 1 });
    cam.updateProjectionMatrix();
    const [was, auto, tone] = [renderer.getRenderTarget(), renderer.shadowMap.autoUpdate, renderer.toneMapping];
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(this.target);
    renderer.clear(true, true, false);
    renderer.render(this.scene, cam);
    uniforms.uSunDepth.value = this.target.depthTexture!;
    renderer.setRenderTarget(was);
    renderer.shadowMap.autoUpdate = auto;
    renderer.toneMapping = tone;
    uniforms.uSunView.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    return true;
  }

  /** How much brighter the sky lights the street than it does the old city */
  public static lift(colour: THREE.Color): void {
    uniforms.uSkyLift.value.copy(colour);
  }
}
