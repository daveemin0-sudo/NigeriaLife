import * as THREE from 'three';
import { outOfTheStreet } from '../world/street/real/StreetSun';
import type { CharacterConfig } from '../player/CharacterCustomization';
import { type SkinnedAnimState, type SkinnedCharacterHandle } from '../graphics/people/SkinnedCharacter';
import { loadSelf } from '../graphics/people/real/RealPerson';

/**
 * A studio photograph of a look, for the look editor: the person full length and their face
 * close, in soft daylight on a plain backdrop, taken with the game's own renderer between frames.
 */
export const LookPreview = {
  renderer: null as THREE.WebGLRenderer | null,
  scene: null as THREE.Scene | null,

  /** The studio itself: soft daylight on a plain backdrop */
  studio(): THREE.Scene {
    if (!this.scene) {
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0xeef2ef);
      const key = new THREE.DirectionalLight(0xffffff, 1.9);
      key.position.set(1.5, 3, 4);
      const rim = new THREE.DirectionalLight(0xfff1dc, 0.8);
      rim.position.set(-2, 2.5, -2);
      scene.add(key, rim, new THREE.HemisphereLight(0xffffff, 0xb8a894, 1.3));
      const floor = new THREE.Mesh(new THREE.CircleGeometry(1.4, 40), new THREE.MeshStandardMaterial({ color: 0xd9dfda, roughness: 0.9 }));
      floor.rotation.x = -Math.PI / 2;
      scene.add(floor);
      this.scene = scene;
    }
    return this.scene;
  },

  /** The player full length and their face close, on the body they wear in the world */
  async shoot(config: CharacterConfig): Promise<{ full: string; face: string } | null> {
    const full = await this.shootClothes(config, -0.25, 'full');
    const face = await this.shootClothes(config, -0.18, 'face');
    return full && face ? { full, face } : null;
  },

  faces: new Map<string, string>(),

  /** A small portrait of one of the faces to choose from, in this skin */
  async portrait(config: CharacterConfig, face: string): Promise<string | null> {
    const key = `${config.gender}|${face}|${config.skinTone}`;
    const hit = this.faces.get(key);
    if (hit) return hit;
    const shot = await this.shootClothes({ ...config, face, headwearId: undefined }, -0.2, 'face');
    if (shot) this.faces.set(key, shot);
    return shot;
  },

  /** One picture at a time: they share a body and the renderer */
  turn: Promise.resolve() as Promise<unknown>,

  /** The real models (one per body), kept for the clothing studio: dressed again for each picture */
  models: {} as Partial<Record<'male' | 'female', SkinnedCharacterHandle | Promise<SkinnedCharacterHandle | null>>>,

  /**
   * A studio picture of the clothes on the real model (the same garments, cloth, patterns and prints as in the
   * world), turned to `yaw` and framed on the whole body or one garment.
   */
  async shootClothes(config: CharacterConfig, yaw = -0.35, focus: 'full' | 'top' | 'bottom' | 'shoes' | 'hat' | 'face' = 'full', dress?: (root: THREE.Object3D) => void, clip: SkinnedAnimState = 'idle'): Promise<string | null> {
    const shot = this.turn.then(() => this.take(config, yaw, focus, dress, clip));
    this.turn = shot.catch(() => undefined);
    return shot;
  },

  async take(config: CharacterConfig, yaw: number, focus: 'full' | 'top' | 'bottom' | 'shoes' | 'hat' | 'face', dress: ((root: THREE.Object3D) => void) | undefined, clip: SkinnedAnimState): Promise<string | null> {
    const renderer = this.renderer;
    if (!renderer) return null;
    const scene = this.studio();
    const gender = config.gender === 'female' ? 'female' : 'male';
    let held = this.models[gender];
    if (!held) {
      held = loadSelf(gender, config);
      this.models[gender] = held;
    }
    const handle = await held;
    if (!handle) return null;
    this.models[gender] = handle;
    // (a street look can be put on instead of the player's own, for pictures of any garment)
    if (dress) dress(handle.root);
    else handle.applyAppearance(config);
    await handle.settled?.();
    // (what had only just come is put on now)
    if (!dress) handle.applyAppearance(config);
    handle.play(clip, 0);
    handle.update(0.6);
    handle.root.rotation.y = yaw;
    scene.add(handle.root);
    handle.root.updateMatrixWorld(true);
    const size = renderer.getSize(new THREE.Vector2());
    const ratio = renderer.getPixelRatio();
    const w = Math.floor(Math.min(size.x, size.y * 0.75));
    const h = Math.floor(w / 0.75);
    const out = document.createElement('canvas');
    out.width = Math.round(w * ratio);
    out.height = Math.round(h * ratio);
    const ctx = out.getContext('2d')!;
    const tall = handle.height;
    // Eye height, where to look, how far, and how much height to fit, for each framing
    const frames = {
      full: [tall * 0.6, tall * 0.53, 4.2, tall * 1.2],
      top: [tall * 0.78, tall * 0.7, 1.9, tall * 0.48],
      bottom: [tall * 0.42, tall * 0.33, 2.4, tall * 0.68],
      shoes: [tall * 0.16, tall * 0.05, 1.1, tall * 0.2],
      hat: [tall * 0.97, tall * 0.93, 1.1, tall * 0.26],
      face: [tall * 0.945, tall * 0.925, 1.2, tall * 0.25],
    } as const;
    const [eyeY, lookY, distance, viewHeight] = frames[focus];
    const cam = new THREE.PerspectiveCamera(THREE.MathUtils.radToDeg(2 * Math.atan(viewHeight / 2 / distance)), 0.75, 0.05, 50);
    cam.position.set(0.05, eyeY, distance);
    cam.lookAt(0, lookY, 0);
    const target = renderer.getRenderTarget();
    const viewport = renderer.getViewport(new THREE.Vector4());
    const scissor = renderer.getScissor(new THREE.Vector4());
    const scissorOn = renderer.getScissorTest();
    renderer.setRenderTarget(null);
    renderer.setViewport(0, size.y - h, w, h);
    renderer.setScissor(0, size.y - h, w, h);
    renderer.setScissorTest(true);
    outOfTheStreet(() => renderer.render(scene, cam));
    ctx.drawImage(renderer.domElement, 0, 0, out.width, out.height, 0, 0, out.width, out.height);
    renderer.setViewport(viewport);
    renderer.setScissor(scissor);
    renderer.setScissorTest(scissorOn);
    renderer.setRenderTarget(target);
    scene.remove(handle.root);
    return out.toDataURL('image/jpeg', 0.88);
  },
};
