#!/usr/bin/env node
/**
 * Download the step-1 parlour twelve from Poly Haven (CC0), pack to GLB, meshopt+webp.
 * Run from nigeria-life/: node tools/decor/fetch-parlour12.mjs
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

const MODELS = [
  ['sofa_02', 'sofa_02', '1024', '0.002'],
  ['ArmChair_01', 'armchair_01', '512', '0.004'],
  ['modern_coffee_table_01', 'coffee_table_01', '1024', '0.002'],
  ['Television_01', 'television_01', '512', '0.003'],
  ['potted_plant_01', 'potted_plant_01', '256', '0.02'],
  ['wooden_bookshelf_worn', 'bookshelf_worn', '512', '0.005'],
  ['ornate_mirror_01', 'ornate_mirror_01', '512', '0.002'],
  ['wall_clock', 'wall_clock', '512', '0.002'],
  ['Chandelier_01', 'chandelier_01', '512', '0.004'],
  ['Ottoman_01', 'ottoman_01', '512', '0.002'],
  ['desk_lamp_arm_01', 'desk_lamp_arm_01', '512', '0.004'],
  ['fancy_picture_frame_01', 'picture_frame_01', '512', '0.002'],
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
  console.log('==', phId, '→', outName);
  const meta = JSON.parse((await fetchBuf(`https://api.polyhaven.com/files/${phId}`)).toString('utf8'));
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
    '--yes',
    '@gltf-transform/cli@4.5.1',
    'optimize',
    rawGlb,
    dest,
    '--compress',
    'meshopt',
    '--texture-compress',
    'webp',
    '--texture-size',
    tex,
    '--simplify-error',
    err,
  ]);
  console.log(' ', (fs.statSync(dest).size / 1024).toFixed(1), 'KB');
}
console.log('done');
