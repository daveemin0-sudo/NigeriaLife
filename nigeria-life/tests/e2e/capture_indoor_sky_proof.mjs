/**
 * Prove SkyEnvironmentManager residence vs other-interior lighting.
 * Bank / airport / university must KEEP forced hemi≥1.55 / exposure≥1.08 when indoors.
 * Residence must NOT force those floors.
 *
 * Honest samples: enter, setHour, advance 3s, read sky/renderer — no light staging.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  launch, newPlayer, open, wait, advance, playUntil, closeDialogs,
  enterInterior, leaveInterior,
} from './lib.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = process.env.SHOTS || path.resolve(__dirname, '../../docs/evidence/real-homes');
fs.mkdirSync(OUT, { recursive: true });

const play = async (page, seconds) => {
  for (let t = 0; t < seconds; t += 0.5) {
    try {
      await advance(page, 0.5);
    } catch (e) {
      // HMR / navigation can kill the context mid-tick — wait and retry once
      await wait(1500);
      await page.waitForFunction(
        () => !!window.game?.world?.skyEnvironment && typeof window.game.advance === 'function',
        { timeout: 60000 },
      );
      await advance(page, 0.5);
    }
    await wait(12);
  }
};

async function ready(page) {
  await page.waitForFunction(
    () => !!window.game?.world?.skyEnvironment && typeof window.game.advance === 'function',
    { timeout: 120000 },
  );
  await play(page, 1);
}

async function sampleSky(page, label, hour) {
  await page.evaluate((h) => {
    window.game.world.skyEnvironment.setHour(h);
  }, hour);
  await play(page, 3);
  return page.evaluate((tag) => {
    const g = window.game;
    const sky = g.world.skyEnvironment;
    const im = g.world.interiorManager;
    return {
      tag,
      hour: sky.currentHour,
      indoors: !!sky.indoors,
      indoorResidence: !!sky.indoorResidence,
      interiorType: im.currentInterior?.type ?? null,
      interiorId: im.currentInterior?.id ?? null,
      hemi: +(sky.hemiLight?.intensity ?? 0).toFixed(3),
      sun: +(sky.sunLight?.intensity ?? 0).toFixed(3),
      exposure: +(g.renderer?.toneMappingExposure ?? 0).toFixed(3),
    };
  }, label);
}

async function rentHome(page) {
  await page.evaluate(() => {
    const be = window.game.hud.backend;
    const data = be.getData();
    be.performGig?.(5_000_000, 0, 'sky proof');
    for (const p of data.properties) {
      if (p.ownerId === data.id) { p.status = 'available'; p.ownerId = 'npc'; }
    }
    const p = data.properties.find((x) => x.id === 'prop_banana_island_villa')
      || data.properties.find((x) => x.bedrooms >= 2);
    if (!p) throw new Error('no property');
    p.status = 'rented';
    p.ownerId = data.id;
  });
  await playUntil(page, () => (!window.game.world.interiorManager.busy ? true : null), 20);
  await page.evaluate(() => window.game.hud.onNavigateMode('home'));
  await playUntil(page, () => (
    window.game.world.interiorManager.currentInterior?.type === 'residence'
    && !window.game.world.interiorManager.busy ? true : null
  ), 40);
  await closeDialogs(page);
}

export async function run() {
  const browser = await launch();
  const rows = [];
  try {
    const ctx = await newPlayer(browser);
    const { page } = await open(ctx);
    await closeDialogs(page);
    await page.setViewport({ width: 960, height: 540, deviceScaleFactor: 1 });
    await ready(page);

    rows.push(await sampleSky(page, 'street-day', 14));
    rows.push(await sampleSky(page, 'street-night', 21));

    for (const type of ['bank', 'airport', 'university']) {
      try {
        await enterInterior(page, type);
        await ready(page);
        await play(page, 1);
        rows.push(await sampleSky(page, `${type}-day`, 14));
        rows.push(await sampleSky(page, `${type}-night`, 21));
        await leaveInterior(page);
        await ready(page);
        await play(page, 1);
      } catch (e) {
        rows.push({ tag: `${type}-enter-failed`, error: String(e?.message || e) });
      }
    }

    await rentHome(page);
    await ready(page);
    await play(page, 2);
    rows.push(await sampleSky(page, 'residence-day', 14));
    rows.push(await sampleSky(page, 'residence-night', 21));

    const out = path.join(OUT, 'indoor-sky-proof.json');
    const nonResOk = ['bank-day', 'airport-day', 'university-day'].every((tag) => {
      const r = rows.find((x) => x.tag === tag);
      return r && r.hemi >= 1.55 && r.exposure >= 1.08;
    });
    const res = rows.find((x) => x.tag === 'residence-day');
    const resOk = res && res.indoorResidence === true && (res.hemi < 1.55 || res.exposure < 1.08);
    const summary = {
      at: new Date().toISOString(),
      expect: {
        nonResidenceDay: 'hemi≥1.55 and exposure≥1.08',
        residenceDay: 'indoorResidence true; hemi < 1.55 OR exposure < 1.08 (hour-based, no floors)',
      },
      pass: { nonResidenceKeptFloors: !!nonResOk, residenceSkippedFloors: !!resOk },
      rows,
    };
    fs.writeFileSync(out, JSON.stringify(summary, null, 2));
    console.log('wrote', out);
    for (const r of rows) console.log(JSON.stringify(r));
    console.log('PASS', JSON.stringify(summary.pass));
    if (!nonResOk || !resOk) process.exitCode = 2;
  } finally {
    await browser.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('capture_indoor_sky_proof.mjs')) {
  run().catch((e) => { console.error(e); process.exit(1); });
}
