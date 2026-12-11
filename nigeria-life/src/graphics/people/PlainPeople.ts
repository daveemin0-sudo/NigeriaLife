import * as THREE from 'three';
import { startingLevel } from '../DeviceProfile';

/**
 * The plain way of drawing a built person, for the Low and Very Low graphics levels.
 *
 * A built person's skin, lips, eyes and clothes are drawn with the physical material's sheen (a warm
 * glow standing in for light under the skin, the shine of satin) and each eye has a clear cornea that
 * light passes through. Those shaders took the graphics card of a cheap phone many seconds to prepare
 * while the game started, and any cornea on screen made the whole scene be drawn twice every frame.
 * Plain, the same person keeps every colour and every printed cloth (the patterns are painted on the
 * texture), drawn with the ordinary material the rest of the city already uses: no new shaders at all.
 *
 * Decided once a visit, from the level the visit starts at, as shadows are: people built before and
 * after a change of level then all look the same. A level chosen in Settings applies from the next load.
 *
 * Only built people (PersonBuilder) are made plain. The new skinned characters keep their fabric
 * shader on every level: it draws the prints, stitching and wear players design, one shader for all.
 */

let plain: boolean | null = null;

/** True when built people are drawn plain this visit (Low and Very Low) */
export function plainPeople(): boolean {
  if (plain === null) {
    const level = startingLevel();
    plain = level === 'low' || level === 'veryLow';
  }
  return plain;
}

/** The plain copy of one material: a physical one becomes the ordinary kind, anything else is kept */
function plainOf(m: THREE.Material): THREE.Material {
  if (!(m as THREE.MeshPhysicalMaterial).isMeshPhysicalMaterial) return m;
  const physical = m as THREE.MeshPhysicalMaterial;
  const out = new THREE.MeshStandardMaterial();
  // Colour, texture, roughness, metalness, transparency, sides and the rest, as they were
  THREE.MeshStandardMaterial.prototype.copy.call(out, physical);
  // The fine pore bump is lost at phone size and would be a shader of its own
  out.bumpMap = null;
  // A clear cornea let light through it: plain, it is just as faint a gloss over the eye
  if (physical.transmission > 0 && !out.transparent) {
    out.transparent = true;
    out.opacity = Math.min(out.opacity, 0.2);
  }
  return out;
}

/**
 * Draws one built person plain: every physical material under `group` is swapped for its plain copy
 * (pieces that shared a material still share one), and `materials`, the person's own list, is
 * updated in place so whoever disposes of them disposes of what is drawn. Does nothing on other levels.
 */
export function drawPlain(group: THREE.Object3D, materials: THREE.Material[]): void {
  if (!plainPeople()) return;
  const swapped = new Map<THREE.Material, THREE.Material>();
  const swap = (m: THREE.Material): THREE.Material => {
    let next = swapped.get(m);
    if (!next) {
      next = plainOf(m);
      swapped.set(m, next);
    }
    return next;
  };
  group.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.material) return;
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(swap) : swap(mesh.material);
  });
  for (let i = 0; i < materials.length; i++) {
    const before = materials[i];
    const after = swapped.get(before) ?? plainOf(before);
    if (after !== before) {
      // Never drawn: let it go now
      before.dispose();
      materials[i] = after;
    }
  }
}
