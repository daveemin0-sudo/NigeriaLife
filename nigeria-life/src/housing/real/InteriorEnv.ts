/**
 * Shared interior environment map (Poly Haven anniversary_lounge 1k HDR).
 * Prefiltered once via PMREM; applied while inside a home so marble/glass/leather read correctly.
 */
import * as THREE from 'three';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { assetUrl } from '../../assets/assetUrl';

const HDRI = 'textures/decor/anniversary_lounge_1k.hdr';

let pmrem: THREE.PMREMGenerator | null = null;
let env: THREE.Texture | null = null;
let loading: Promise<THREE.Texture | null> | null = null;
let savedStreet: THREE.Texture | null | undefined;
let active = false;

function ensurePmrem(renderer: THREE.WebGLRenderer): THREE.PMREMGenerator {
  if (!pmrem) pmrem = new THREE.PMREMGenerator(renderer);
  return pmrem;
}

function loadEnv(renderer: THREE.WebGLRenderer): Promise<THREE.Texture | null> {
  if (env) return Promise.resolve(env);
  if (loading) return loading;
  loading = new Promise((resolve) => {
    const gen = ensurePmrem(renderer);
    new RGBELoader().load(
      assetUrl(HDRI),
      (hdr) => {
        const map = gen.fromEquirectangular(hdr).texture;
        hdr.dispose();
        env = map;
        loading = null;
        resolve(map);
      },
      undefined,
      () => {
        loading = null;
        resolve(null);
      },
    );
  });
  return loading;
}

/** Enter a home: swap scene.environment to the interior HDRI (lazy). */
export function applyInteriorEnv(scene: THREE.Scene, renderer: THREE.WebGLRenderer): void {
  active = true;
  if (savedStreet === undefined) savedStreet = scene.environment;
  void loadEnv(renderer).then((map) => {
    if (!active || !map) return;
    scene.environment = map;
    // Keep IBL modest so greige walls / marble do not blow to pure white
    scene.environmentIntensity = 0.18;
  });
}

/** Leave a home: restore the street/sky environment. */
export function restoreStreetEnv(scene: THREE.Scene, streetEnv: THREE.Texture | null): void {
  active = false;
  scene.environment = streetEnv ?? savedStreet ?? null;
  scene.environmentIntensity = 1;
  savedStreet = undefined;
}

/** Drop the cached env (call when leaving every home permanently — rare). */
export function releaseInteriorEnv(): void {
  env?.dispose();
  env = null;
  loading = null;
}
