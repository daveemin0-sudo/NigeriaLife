// make.mjs  writes Broad Street out
import fs from 'fs'; import { bake, solidOf, write } from './bake.mjs'; const { pieces, SOLID } = await import('./broad.mjs'); fs.writeFileSync('out/solid.json', JSON.stringify(SOLID)); let tris = 0; for (const [k, m] of pieces) { tris += m.i.length / 3; console.log(k, m.count, m.i.length / 3); } console.log('tris', tris);
bake(pieces, solidOf([...pieces].filter(([k]) => k.startsWith('main')).map(([, m]) => m))); await write(pieces, 'broad', 'out/broad.glb');
