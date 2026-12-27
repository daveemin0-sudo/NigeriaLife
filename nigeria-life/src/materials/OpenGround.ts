import * as THREE from 'three';

let bare: THREE.MeshStandardMaterial | null = null;

/** Bare earth with nothing on it yet: one material for all of it, so the photographs reach every plot at once (world/street/real/Wear) */
export function bareEarth(): THREE.MeshStandardMaterial {
  if (!bare) {
    bare = new THREE.MeshStandardMaterial({ color: 0xa8855a, roughness: 1 });
    bare.name = 'open ground';
  }
  return bare;
}
