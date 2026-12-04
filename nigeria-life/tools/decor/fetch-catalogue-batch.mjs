#!/usr/bin/env node
/**
 * Fetch a Poly Haven CC0 batch for catalogue coverage (step 3).
 * Run from nigeria-life/: node tools/decor/fetch-catalogue-batch.mjs
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');
const OUT = path.join(ROOT, 'public/models/decor');
const RAW = path.join('/tmp/decor-raw');
const UA = 'Mozilla/5.0 (compatible; NigeriaLife/1.0; +https://github.com/daveemin0-sudo/NigeriaLife)';

/** [polyHavenId, outName, textureSize, simplifyError] */
const MODELS = [
  ['GothicBed_01', 'bed_gothic', '512', '0.004'],
  ['vintage_day_bed', 'day_bed', '512', '0.004'],
  ['ClassicNightstand_01', 'nightstand', '512', '0.003'],
  ['dining_table', 'dining_table', '512', '0.003'],
  ['dining_chair_02', 'dining_chair', '512', '0.003'],
  ['modern_arm_chair_01', 'modern_armchair', '512', '0.004'],
  ['GreenChair_01', 'green_chair', '512', '0.004'],
  ['modern_wooden_cabinet', 'wooden_cabinet', '512', '0.004'],
  ['chinese_cabinet', 'chinese_cabinet', '512', '0.005'],
  ['drawer_cabinet', 'drawer_cabinet', '512', '0.004'],
  ['ceiling_fan', 'ceiling_fan', '512', '0.005'],
  ['modern_ceiling_lamp_01', 'ceiling_lamp', '512', '0.004'],
  ['Chandelier_02', 'chandelier_02', '512', '0.004'],
  ['industrial_wall_sconce', 'wall_sconce', '512', '0.003'],
  ['electric_stove', 'electric_stove', '512', '0.004'],
  ['vintage_microwave', 'microwave', '512', '0.003'],
  ['vintage_electric_kettle', 'kettle', '512', '0.003'],
  ['wine_bottles_01', 'wine_bottles', '512', '0.004'],
  ['brass_vase_01', 'brass_vase', '512', '0.003'],
  ['throw_pillows_01', 'throw_pillows', '512', '0.006'],
  ['outdoor_table_chair_set_01', 'outdoor_set', '512', '0.005'],
  ['stone_fire_pit', 'fire_pit', '512', '0.004'],
  ['side_table_01', 'side_table', '512', '0.003'],
  ['CoffeeTable_01', 'coffee_table_round', '512', '0.003'],
  ['bar_chair_round_01', 'bar_stool', '512', '0.003'],
];

async function fetchBuf(url) {
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return Buffer.from(await res.arrayBuffer());
}

function run(cmd, args) {
  const r = spawnSync(cmd, args, { stdio: 'inherit', cwd: ROOT });
  if (r.status !== 0) throw new Error(`${cmd} ${args.join(' ')} failed`);
}

fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(RAW, { recursive: true });

for (const [phId, outName, tex, err] of MODELS) {
  const dest = path.join(OUT, `${outName}.glb`);
  if (fs.existsSync(dest) && fs.statSync(dest).size > 10_000) {
    console.log('skip', outName, '(exists)');
    continue;
  }
  console.log('==', phId, '→', outName);
  try {
    const meta = JSON.parse((await fetchBuf(`https://api.polyhaven.com/files/${phId}`)).toString('utf8'));
    if (!meta.gltf?.['1k']?.gltf) {
      console.warn('  no 1k gltf, skip');
      continue;
    }
    const g = meta.gltf['1k'].gltf;
    const work = path.join(RAW, phId);
    fs.rmSync(work, { recursive: true, force: true });
    fs.mkdirSync(work, { recursive: true });
    const gltfPath = path.join(work, `${phId}_1k.gltf`);
    fs.writeFileSync(gltfPath, await fetchBuf(g.url));
    for (const [rel, info] of Object.entries(g.include || {})) {
      const p = path.join(work, rel);
      fs.mkdirSync(path.dirname(p), { recursive: true });
      fs.writeFileSync(p, await fetchBuf(info.url));
    }
    const rawGlb = path.join(work, `${outName}_raw.glb`);
    run('npx', ['--yes', '@gltf-transform/cli@4.5.1', 'copy', gltfPath, rawGlb]);
    run('npx', [
      '--yes', '@gltf-transform/cli@4.5.1', 'optimize', rawGlb, dest,
      '--compress', 'meshopt', '--texture-compress', 'webp',
      '--texture-size', tex, '--simplify-error', err,
    ]);
    console.log(' ', (fs.statSync(dest).size / 1024).toFixed(1), 'KB');
  } catch (e) {
    console.warn('  FAIL', phId, e.message);
  }
}
console.log('done');
