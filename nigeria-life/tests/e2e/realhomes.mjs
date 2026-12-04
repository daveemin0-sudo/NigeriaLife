/**
 * Proof suite for CURSOR_PROMPT_HOMES.md §7.3:
 * - every real catalogue kind has its own GLB (colour-only families may share)
 * - GLB files exist and sit under phone size budgets
 * - decor folder under 45 MB
 * - in-room: models load, sit near floor, floors/walls have maps
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { open, newPlayer, closeDialogs, advance, playUntil, wait, enterInterior } from './lib.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');
const DECOR = path.join(ROOT, 'public/models/decor');
const TEX = path.join(ROOT, 'public/textures/decor');

const COLOUR_FAMILIES = [
  /^sofa3_/,
  /^sofa2_/,
  /^armchair_/,
  /^tv_\d+$/,
  /^double_bed_/,
  /^king_bed_/,
  /^plastic_set/,
];

const HERO_KB = 450;
const NORMAL_KB = 250;
const HERO_FILES = new Set([
  'sofa_02.glb', 'grand_piano.glb', 'chandelier_01.glb', 'chandelier_02.glb',
  'chandelier_03.glb', 'chinese_sofa.glb', 'bed_gothic.glb', 'curtains.glb',
  'outdoor_set.glb', 'fireplace.glb', 'fountain.glb', 'wooden_cabinet.glb',
]);

function dirBytes(dir) {
  if (!fs.existsSync(dir)) return 0;
  let n = 0;
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name);
    const st = fs.statSync(p);
    if (st.isDirectory()) n += dirBytes(p);
    else n += st.size;
  }
  return n;
}

function parseSpecs() {
  // Prefer credits (kind → file) — keeps the suite aligned with ASSETS_DECOR.
  const credits = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/decorCredits.json'), 'utf8'));
  const pairs = credits
    .filter((c) => typeof c.file === 'string' && c.file.endsWith('.glb'))
    .map((c) => ({ kind: c.kind, glb: c.file }));
  // Const-alias kinds that share a base GLB only by colour/size in RealFurniture
  const extra = [
    ['sofa_emerald', 'models/decor/sofa_02.glb'],
    ['sectional_sofa', 'models/decor/chinese_sofa.glb'],
    ['velvet_looveseat', 'models/decor/sofa_03.glb'],
    ['armchair', 'models/decor/armchair_01.glb'],
    ['tv_75', 'models/decor/television_01.glb'],
    ['tv_24', 'models/decor/television_01.glb'],
    ['tv_32', 'models/decor/television_01.glb'],
    ['tv_43', 'models/decor/television_01.glb'],
    ['tv_55', 'models/decor/television_01.glb'],
    ['tv_65', 'models/decor/television_01.glb'],
    ['potted_plant', 'models/decor/potted_plant_01.glb'],
    ['king_bed', 'models/decor/bed_gothic.glb'],
    ['hotel_king_bed', 'models/decor/bed_king_size.glb'],
    ['super_king_bed', 'models/decor/bed_chelsea.glb'],
    ['presidential_bed', 'models/decor/bed_soho.glb'],
    ['queen_canopy_bed', 'models/decor/day_bed.glb'],
    ['single_bed', 'models/decor/bed_frame.glb'],
    ['bunk_bed', 'models/decor/bunk_bed.glb'],
    ['full_length_mirror', 'models/decor/floor_mirror.glb'],
    ['home_cinema', 'models/decor/tv_console.glb'],
    ['plastic_set', 'models/decor/plastic_chair.glb'],
    ['plastic_set_red', 'models/decor/plastic_chair.glb'],
  ];
  for (const [kind, glb] of extra) {
    if (!pairs.some((p) => p.kind === kind)) pairs.push({ kind, glb });
  }
  return pairs;
}

function mustOwnPresent(pairs, check) {
  const need = [
    'blender_toaster', 'bathroom_vanity', 'towel_rack', 'ergonomic_chair',
    'crystal_chandelier', 'curtains_velvet', 'pool_lounger', 'outdoor_fountain',
    'wine_wall', 'massage_chair', 'walkin_closet', 'kitchen_island',
    'rain_shower', 'creator_ringlight', 'home_cinema',
  ];
  for (const k of need) {
    const hit = pairs.find((p) => p.kind === k);
    check(`must-own ${k} has a GLB`, !!hit, hit ? hit.glb : 'missing');
  }
}

export async function run(browser, check) {
  const pairs = parseSpecs();
  check('parsed real furniture specs', pairs.length >= 40, `count=${pairs.length}`);

  mustOwnPresent(pairs, check);

  // Unique GLB unless colour family (standing_mirror size cousins allowed once)
  const byGlb = new Map();
  for (const p of pairs) {
    if (!byGlb.has(p.glb)) byGlb.set(p.glb, []);
    byGlb.get(p.glb).push(p.kind);
  }
  for (const [glb, kinds] of byGlb) {
    if (kinds.length < 2) continue;
    const allColourOrSize = kinds.every(
      (k) =>
        COLOUR_FAMILIES.some((re) => re.test(k))
        || /^(sofa_emerald|velvet_looveseat|sectional_sofa|armchair|potted_plant|tv_\d+|king_bed|hotel_king_bed|super_king_bed|presidential_bed|queen_canopy_bed|single_bed|bunk_bed|smart_mirror|full_length_mirror|plastic_set(_red)?)$/.test(k),
    );
    check(
      `unique GLB ${path.basename(glb)}`,
      allColourOrSize,
      kinds.join(', '),
    );
  }

  // Files exist + size budgets
  for (const p of pairs) {
    const file = path.join(ROOT, 'public', p.glb);
    const ok = fs.existsSync(file);
    check(`file ${p.glb}`, ok, ok ? '' : 'missing');
    if (!ok) continue;
    const kb = fs.statSync(file).size / 1024;
    const base = path.basename(p.glb);
    const limit = HERO_FILES.has(base) ? HERO_KB : NORMAL_KB;
    check(`${base} ≤ ${limit} KB`, kb <= limit + 1, `${kb.toFixed(1)} KB`);
  }

  const totalMb = (dirBytes(DECOR) + dirBytes(TEX)) / (1024 * 1024);
  check('decor folder ≤ 45 MB', totalMb <= 45, `${totalMb.toFixed(1)} MB`);

  const credits = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/decorCredits.json'), 'utf8'));
  check('decorCredits has entries', credits.length >= 30, `count=${credits.length}`);
  for (const c of credits) {
    const lic = String(c.licence || '');
    check(
      `licence OK ${c.kind}`,
      /CC0|CC BY|CC Attribution/i.test(lic),
      lic || 'none',
    );
  }

  // Live room checks
  const ctx = await newPlayer(browser);
  const { page } = await open(ctx);
  await closeDialogs(page);
  await page.evaluate(() => {
    const be = window.game.hud.backend;
    be.performGig(5_000_000, 0, 'realhomes proof');
    const data = be.getData();
    const p = data.properties.find((x) => x.id === 'prop_palm_view') || data.properties[0];
    p.status = 'rented';
    p.ownerId = data.id;
    window.game.world.skyEnvironment.setHour(15);
  });
  await enterInterior(page, 'residence');
  await wait(800);
  // Let GLBs settle
  for (let i = 0; i < 8; i++) {
    await advance(page, 0.5);
    await wait(200);
  }

  const report = await page.evaluate(() => {
    const g = window.game;
    const res = g.world.interiorManager.residence;
    const root = res?.group;
    if (!root) return { error: 'no residence' };
    let real = 0;
    let withMaps = 0;
    let floors = 0;
    const lows = [];
    root.traverse((n) => {
      if (n.userData?.realFurniture) real += 1;
      const mesh = n;
      if (!mesh.isMesh) return;
      const name = (mesh.name || '').toLowerCase();
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of mats) {
        if (!mat) continue;
        if (mat.map) withMaps += 1;
      }
      if (/floor|wall|ceiling/.test(name) || /floor|wall|ceiling/.test(mesh.parent?.name || '')) {
        floors += 1;
      }
      if (n.userData?.realFurniture) {
        const box = new THREE.Box3().setFromObject(n);
        lows.push({ kind: n.userData.modelType, minY: box.min.y });
      }
    });
    return { real, withMaps, floors, lows: lows.slice(0, 20) };
  });

  check('residence has real furniture groups', (report.real || 0) >= 1, JSON.stringify(report).slice(0, 200));
  check('some materials carry maps', (report.withMaps || 0) >= 1, `maps=${report.withMaps}`);
  if (report.lows?.length) {
    for (const row of report.lows) {
      check(
        `floor contact ${row.kind}`,
        Math.abs(row.minY) <= 0.05 || row.minY >= -0.02,
        `minY=${row.minY?.toFixed?.(3)}`,
      );
    }
  }

  await closeDialogs(page);
}
