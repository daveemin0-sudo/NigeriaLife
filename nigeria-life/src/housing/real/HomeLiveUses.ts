/**
 * Live home uses for real furniture: fireplace lit/put out, curtains drawn/opened,
 * bath water when soaking, piano play cue. Pure Three.js helpers — no save shape change.
 */
import * as THREE from 'three';
import { parkLamp } from '../../graphics/LightBudget';

const FIRE_LIGHT = 'nl_fireplace_light';
const FIRE_GLOW = 'nl_fireplace_glow';
const BATH_WATER = 'nl_bath_water';

/** Toggle a warm fire under a fireplace / fire-pit mesh. Returns whether it is now lit. */
export function toggleFireplace(root: THREE.Object3D, want?: boolean): boolean {
  const lit = root.userData.nlFireLit === true;
  const next = want ?? !lit;
  root.userData.nlFireLit = next;

  let light = root.getObjectByName(FIRE_LIGHT) as THREE.PointLight | undefined;
  let glow = root.getObjectByName(FIRE_GLOW) as THREE.Mesh | undefined;

  if (next) {
    if (!light) {
      light = new THREE.PointLight(0xff6a2a, 2.0, 6.5, 2);
      light.name = FIRE_LIGHT;
      light.position.set(0, 0.45, 0.35);
      // One of the home's lamps: lit by its real lights, never drawn itself (src/graphics/LightBudget.ts)
      parkLamp(light);
      root.add(light);
    }
    light.intensity = 2.0;
    if (!glow) {
      glow = new THREE.Mesh(
        new THREE.PlaneGeometry(0.85, 0.65),
        new THREE.MeshBasicMaterial({
          color: 0xff8a3a,
          transparent: true,
          opacity: 0.85,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      glow.name = FIRE_GLOW;
      glow.position.set(0, 0.45, 0.32);
      root.add(glow);
    }
    glow.visible = true;
  } else {
    if (light) light.intensity = 0;
    if (glow) glow.visible = false;
  }
  const coals = root.getObjectByName('nl_fireplace_coals');
  if (coals) coals.visible = next;
  const flare = root.getObjectByName('nl_fireplace_flare');
  if (flare) flare.visible = next;
  return next;
}

/** Draw curtains closed (default) or open them to the sides. Works on GLB or fold groups. */
export function setCurtainsOpen(root: THREE.Object3D, open: boolean): void {
  root.userData.nlCurtainsOpen = open;
  const folds: THREE.Object3D[] = [];
  root.traverse((n) => {
    if (/curtain-fold|curtain_fold|curtain-panel|drape/i.test(n.name || '')) folds.push(n);
  });
  if (folds.length >= 2) {
    const mid = folds.length / 2;
    folds.forEach((fold, i) => {
      const side = (fold.userData.curtainSide as number | undefined) ?? (i < mid ? -1 : 1);
      const base = fold.userData.nlCurtainBaseX as number | undefined;
      if (base === undefined) fold.userData.nlCurtainBaseX = fold.position.x;
      const x0 = fold.userData.nlCurtainBaseX as number;
      fold.position.x = open ? x0 + side * 0.55 : x0;
      fold.scale.x = open ? 0.35 : 1;
    });
    return;
  }
  // Single GLB curtain: squash toward the sides when open
  const base = root.userData.nlCurtainBaseScale as number | undefined;
  if (base === undefined) root.userData.nlCurtainBaseScale = root.scale.x || 1;
  const s0 = root.userData.nlCurtainBaseScale as number;
  root.scale.x = open ? s0 * 0.28 : s0;
}

export function curtainsAreOpen(root: THREE.Object3D): boolean {
  return root.userData.nlCurtainsOpen === true;
}

/** Clear blue bath water resting in a tub while the player soaks. */
export function setBathFilled(tub: THREE.Object3D, filled: boolean): void {
  tub.userData.nlBathFilled = filled;
  let water = tub.getObjectByName(BATH_WATER) as THREE.Mesh | undefined;
  if (!filled) {
    if (water) water.visible = false;
    return;
  }
  if (!water) {
    water = new THREE.Mesh(
      new THREE.BoxGeometry(1.35, 0.08, 0.62),
      new THREE.MeshStandardMaterial({
        color: 0x3b82f6,
        transparent: true,
        opacity: 0.55,
        roughness: 0.15,
        metalness: 0.05,
        depthWrite: false,
      }),
    );
    water.name = BATH_WATER;
    water.position.set(0, 0.42, 0);
    tub.add(water);
  }
  water.visible = true;
}

export function bathIsFilled(tub: THREE.Object3D): boolean {
  return tub.userData.nlBathFilled === true;
}
