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

const others = new Map<string, THREE.MeshStandardMaterial>();
/** Open ground of another kind: beach and filled `sand`; the yards of a built-up `town`, swept sand and old concrete with grass coming through; `lawn`; the black earth of a mechanics' yard, `oily`; grass gone to seed over sand, where nobody builds or mows, `bush` */
export function openGround(kind: 'sand' | 'town' | 'lawn' | 'oily' | 'bush'): THREE.MeshStandardMaterial {
  let m = others.get(kind);
  if (!m) {
    others.set(kind, (m = new THREE.MeshStandardMaterial({ color: { sand: 0xdcc796, town: 0xa79d86, lawn: 0x587a3c, oily: 0x4a4239, bush: 0x6f7340 }[kind], roughness: 1 })));
    m.name = `open ${kind}`;
  }
  return m;
}
