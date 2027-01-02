// make-homes.mjs  writes out the houses of homes.mjs, each shaded by itself alone, with their own faces to +x
import { bake, solidOf, write } from './bake.mjs'; import { pieces } from './homes.mjs';
for (const [k, m] of pieces) { if (!k.startsWith('main')) continue; const own = [...pieces].filter(([q]) => q.split('_').slice(1).join('_') === k.split('_').slice(1).join('_')); bake(own, solidOf([m])); }
await write(pieces, 'homes', 'out/homes.glb', { bits: 14, uv: 48 }); for (const [k, m] of pieces) console.log(k, m.i.length / 3);
