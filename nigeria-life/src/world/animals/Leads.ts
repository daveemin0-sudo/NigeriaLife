import * as THREE from 'three';

/** The leads between people's hands and their dogs, all in one draw: a thin cord that hangs a little */
const ROOM = 12, STEPS = 10, SIDES = 4;

export class Leads {
  public readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.MeshBasicMaterial>;
  private readonly from = new THREE.InstancedBufferAttribute(new Float32Array(ROOM * 3), 3);
  private readonly to = new THREE.InstancedBufferAttribute(new Float32Array(ROOM * 4), 4);
  private count = 0;

  constructor() {
    const shape = new THREE.InstancedBufferGeometry();
    const at: number[] = [], index: number[] = [];
    for (let i = 0; i <= STEPS; i++) for (let k = 0; k < SIDES; k++) at.push(i / STEPS, Math.cos((k / SIDES) * Math.PI * 2), Math.sin((k / SIDES) * Math.PI * 2));
    for (let i = 0; i < STEPS; i++) for (let k = 0; k < SIDES; k++) {
      const a = i * SIDES + k, b = i * SIDES + ((k + 1) % SIDES);
      index.push(a, a + SIDES, b, b, a + SIDES, b + SIDES);
    }
    shape.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    shape.setIndex(index);
    shape.setAttribute('leadFrom', this.from.setUsage(THREE.DynamicDrawUsage));
    shape.setAttribute('leadTo', this.to.setUsage(THREE.DynamicDrawUsage));
    shape.instanceCount = 0;
    const look = new THREE.MeshBasicMaterial({ color: 0x2a1c14 });
    look.name = 'dog lead';
    look.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec3 leadFrom;\nattribute vec4 leadTo;')
        .replace('#include <begin_vertex>', `vec3 transformed = mix(leadFrom, leadTo.xyz, position.x);
transformed.y -= leadTo.w * 4.0 * position.x * (1.0 - position.x);
vec3 along = normalize(leadTo.xyz - leadFrom + vec3(0.0001));
vec3 across = normalize(cross(along, vec3(0.0, 1.0, 0.0)));
transformed += (across * position.y + cross(across, along) * position.z) * 0.0065;`);
    };
    this.mesh = new THREE.Mesh(shape, look);
    this.mesh.name = 'dog leads';
    this.mesh.frustumCulled = false;
    this.mesh.raycast = () => undefined;
  }

  public begin(): void {
    this.count = 0;
  }

  /** `sag`: how far it hangs in the middle */
  public add(hand: THREE.Vector3, neck: THREE.Vector3, sag: number): void {
    if (this.count >= ROOM) return;
    this.from.setXYZ(this.count, hand.x, hand.y, hand.z);
    this.to.setXYZW(this.count, neck.x, neck.y, neck.z, sag);
    this.count += 1;
  }

  public end(): void {
    this.mesh.geometry.instanceCount = this.count;
    this.mesh.visible = this.count > 0;
    if (!this.count) return;
    this.from.needsUpdate = true;
    this.to.needsUpdate = true;
  }
}

/** The soft dark patch under each animal, all in one draw */
export class Patches {
  public readonly mesh: THREE.InstancedMesh;
  private readonly m = new THREE.Matrix4();
  private count = 0;

  constructor(room = 48) {
    const c = document.createElement('canvas');
    c.width = c.height = 32;
    const g = c.getContext('2d')!;
    const r = g.createRadialGradient(16, 16, 1, 16, 16, 16);
    r.addColorStop(0, 'rgba(0,0,0,0.62)');
    r.addColorStop(0.45, 'rgba(0,0,0,0.36)');
    r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 32, 32);
    const look = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    look.name = 'animal shadow';
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), look, room);
    this.mesh.name = 'animal shadows';
    this.mesh.frustumCulled = false;
    this.mesh.raycast = () => undefined;
    this.mesh.renderOrder = 1;
  }

  public begin(): void {
    this.count = 0;
  }

  public add(x: number, y: number, z: number, yaw: number, wide: number, long: number): void {
    if (this.count >= this.mesh.instanceMatrix.count) return;
    this.m.makeRotationY(yaw);
    this.m.scale(S.set(wide, 1, long)).setPosition(x, y + 0.012, z);
    this.mesh.setMatrixAt(this.count++, this.m);
  }

  public end(): void {
    this.mesh.count = this.count;
    this.mesh.visible = this.count > 0;
    if (this.count) this.mesh.instanceMatrix.needsUpdate = true;
  }
}
const S = new THREE.Vector3();
