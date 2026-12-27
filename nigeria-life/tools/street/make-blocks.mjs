// make-blocks.mjs  writes out the buildings of the rest of Lagos, each shaded by itself alone
import { bake, solidOf, write } from './bake.mjs'; import { pieces } from './blocks.mjs';
for (const [k, m] of pieces) { if (!k.startsWith('main')) continue; const own = [...pieces].filter(([q]) => q.split('_').slice(1).join('_') === k.split('_').slice(1).join('_')); bake(own, solidOf([m])); }
await write(pieces, 'blocks', 'out/blocks.glb', { bits: 14, uv: 48 });
