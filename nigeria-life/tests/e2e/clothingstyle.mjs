// Clothing on the lifelike people: colours, patterns and prints, condition, and saved outfits.
//
// 1. Everything the shops sell for the body dresses the player in a set of clothes that is there to be drawn, in the
//    garment's own colour where it takes one.
// 2. The player's studio (the Style & outfits tab): picking a pattern, a colour, a logo and a condition changes what
//    the player wears at once.
// 3. Saved outfits: save, rename, change clothes, wear the outfit again (its colours come back), and all of it
//    still there after the page is loaded again (the save); delete.
// 4. Repeated customisation: hundreds of style changes add no shader programs, and textures stay bounded.
// SHOTS=<dir> saves pictures of the studio for the review page.
import path from 'node:path';
import { newPlayer, open, closeDialogs, wait, reload } from './lib.mjs';

const SHOTS = process.env.SHOTS || '';
const OUTFITS = {
  male: ['tshirt', 'tee_oversized', 'polo_shirt', 'button_shirt', 'hoodie', 'suit', 'senator', 'kaftan', 'agbada', 'jersey', 'ankara_shirt'],
  female: ['tshirt', 'tee_oversized', 'polo_shirt', 'button_shirt', 'suit', 'gown', 'evening_gown', 'sundress', 'bodycon', 'buba', 'peplum_top', 'ankara_shirt'],
};
/** Clothes painted in their own colours whatever they are bought in */
const OWN_COLOURS = ['suit', 'hoodie', 'jersey'];

export async function run(browser, check) {
  const ctx = await newPlayer(browser);
  const { page } = await open(ctx, { w: 420, h: 760 });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error' && /shader|program|WebGL|GL_/i.test(m.text())) errors.push(m.text().slice(0, 200)); });
  await closeDialogs(page);
  await page.evaluate(() => { window.game.world.skyEnvironment.setHour(12); });

  // ------------------------------------------------------------------ 1. Every garment, both bodies
  const worn = await page.evaluate(async (OUTFITS) => {
    const g = window.game, api = g.modules.SkinnedCharacterApi, rows = [];
    for (const gender of ['male', 'female']) {
      const who = await api.loadPerson(gender);
      for (const outfit of OUTFITS[gender]) {
        api.applyStreetLook(who.root, { gender, outfit, outfitColor: 0xb91c1c, bottom: 'jeans', trousersColor: 0x1e3a5f, shoes: 'sneakers', styles: { top: { colour: '#b91c1c' } } });
        await who.settled?.();
        api.applyStreetLook(who.root, { gender, outfit, outfitColor: 0xb91c1c, bottom: 'jeans', trousersColor: 0x1e3a5f, shoes: 'sneakers', styles: { top: { colour: '#b91c1c' } } });
        const parts = {};
        who.root.traverse((o) => { if (o.isSkinnedMesh) parts[o.name] = o; });
        const p = parts.body.geometry.getAttribute('part');
        let painted = 0;
        for (let i = 0; i < (p?.count ?? 0); i++) if (Math.round(p.getX(i)) === 2) painted++;
        rows.push({ gender, outfit, body: parts.body.visible && parts.body.geometry.index?.count > 1500, head: parts.face.visible && parts.face.geometry.index?.count > 600, colour: parts.body.material.userData.own.P_TOP.value.getHexString(), painted });
      }
      who.dispose();
    }
    return rows;
  }, OUTFITS);
  const bad = worn.filter((r) => !r.body || !r.head || r.colour !== 'b91c1c' || (!r.painted && !OWN_COLOURS.includes(r.outfit)));
  check('everything the shops sell dresses the player, a face and a body in clothes of the colour asked for, on both bodies', worn.length === 23 && !bad.length, bad.length ? bad : { outfits: worn.length });

  // ------------------------------------------------------------------ 2. The player's studio
  const opened = await page.evaluate(async () => {
    const g = window.game;
    g.hud.creatorModal.open('style');
    await new Promise((r) => setTimeout(r, 300));
    return { studio: !!document.querySelector('#clothing-studio-host .cs-studio'), slots: [...document.querySelectorAll('.cs-slot')].map((b) => b.dataset.slot) };
  });
  await page.waitForFunction(() => (document.querySelector('#cs-shot')?.getAttribute('src') ?? '').startsWith('data:image'), { timeout: 15000 }).catch(() => {});
  const shotShown = await page.evaluate(() => (document.querySelector('#cs-shot')?.getAttribute('src') ?? '').startsWith('data:image'));
  check('the Style & outfits tab opens with the slots worn and a picture of the real model', opened.studio && opened.slots.includes('top') && opened.slots.includes('shoes') && shotShown, { opened, shotShown });

  // What the player's body wears on top: its colour, its woven or printed pattern (PRINTS, from 1; 9 is stripes), the
  // picture on the chest, wear and dirt
  const playerTop = () => page.evaluate(() => {
    let own = null;
    window.game.player.mesh.traverse((o) => { if (o.name === 'body' && o.isSkinnedMesh && o.visible) own = o.material.userData.own; });
    return own && { colour: own.P_TOP.value.getHexString(), print: own.P_PRINT.value, chest: own.uChestAt.value.z > 0 && !!own.uChest.value?.isCanvasTexture, dirt: own.uWorn.value.y };
  });
  const click = async (sel) => { await page.evaluate((s) => document.querySelector(s)?.click(), sel); await wait(250); };
  await click('.cs-slot[data-slot="top"]');
  await click('.cs-pattern[data-pattern="stripes"]');
  const striped = await playerTop();
  await click('.cs-region[data-region="main"]');
  await click('.cs-pal[data-pal="naija"]');
  await click('.cs-swatch[data-colour="#db2777"]');
  const coloured = await playerTop();
  await click('.cs-cond[data-cond="dirty"]');
  const dirty = await playerTop();
  await click('.cs-pattern[data-pattern="logo"]');
  await page.evaluate(() => { const i = document.querySelector('#cs-logo'); i.value = 'EKO 1'; i.dispatchEvent(new Event('input')); });
  await wait(900);
  const logo = await playerTop();
  const logoText = await page.evaluate(() => window.game.player.config.clothingStyles?.top?.pattern?.text);
  check('studio: pattern, colour, condition and logo each change what the player wears at once',
    striped?.print === 9 && coloured?.colour === 'db2777' && dirty?.dirt > 0.3 && logo?.chest && !striped?.chest && logoText === 'EKO 1',
    { striped, coloured, dirty, logo, logoText });
  if (SHOTS) {
    await wait(600);
    const dialog = await page.$('.creator-dialog');
    if (dialog) await dialog.screenshot({ path: path.join(SHOTS, 'studio_panel.png') });
  }

  // ------------------------------------------------------------------ 3. Saved outfits
  await page.evaluate(() => { const i = document.querySelector('#cs-outfit-name'); i.value = 'Friday Logo'; });
  await click('#cs-outfit-save');
  const afterSave = await page.evaluate(() => window.game.player.config.outfits?.map((o) => o.name));
  // Change clothes, then wear the outfit again
  await click('.cs-pattern[data-pattern="plain"]');
  await click('.cs-swatch[data-colour="#008751"]');
  const changed = await playerTop();
  await click('.cs-outfit [data-act="wear"]');
  const restored = await playerTop();
  // Rename
  await click('.cs-outfit [data-act="rename"]');
  await page.evaluate(() => { const i = document.querySelector('.cs-rename'); i.value = 'Logo Friday'; });
  await click('.cs-outfit [data-act="rename"]');
  const renamed = await page.evaluate(() => window.game.player.config.outfits?.map((o) => o.name));
  // A second outfit, plain
  await click('.cs-pattern[data-pattern="plain"]');
  await page.evaluate(() => { const i = document.querySelector('#cs-outfit-name'); i.value = 'Plain Pink'; });
  await click('#cs-outfit-save');
  if (SHOTS) {
    const dialog = await page.$('.creator-dialog');
    await page.evaluate(() => document.querySelector('.cs-outfits')?.scrollIntoView());
    await wait(500);
    if (dialog) await dialog.screenshot({ path: path.join(SHOTS, 'studio_outfits.png') });
  }
  check('outfits: save, change clothes, wear it again (its look comes back), rename',
    afterSave?.[0] === 'Friday Logo' && !changed?.chest && restored?.chest && restored?.colour === logo?.colour && renamed?.[0] === 'Logo Friday',
    { afterSave, changed, restored, renamed });

  // Wear the logo outfit, load the page again (the save), and check everything came back
  await click('.cs-outfit [data-act="wear"]');
  await page.evaluate(() => window.game.modules.CloudSyncService.getInstance().saveNow?.());
  await reload(page, 4000);
  await closeDialogs(page);
  await page.waitForFunction(() => { let n = 0; window.game?.player?.mesh?.traverse((o) => { if (o.name === 'body' && o.isSkinnedMesh && o.visible) n++; }); return n > 0; }, { timeout: 60000 }).catch(() => {});
  await wait(1500);
  const back = await page.evaluate(() => ({ outfits: window.game.player.config.outfits?.map((o) => o.name), pattern: window.game.player.config.clothingStyles?.top?.pattern?.kind }));
  const backTop = await playerTop();
  check('outfits and the worn style are still there after loading again, and the model wears them',
    back.outfits?.join() === 'Logo Friday,Plain Pink' && back.pattern === 'logo' && backTop?.chest, { back, backTop });
  // Delete one
  await page.evaluate(async () => { window.game.hud.creatorModal.open('style'); await new Promise((r) => setTimeout(r, 300)); });
  await click('.cs-outfit[data-id] [data-act="delete"]');
  await click('.cs-outfit[data-id] [data-act="delete"]');
  const left = await page.evaluate(() => window.game.player.config.outfits?.map((o) => o.name));
  await reload(page, 4000);
  const leftAfter = await page.evaluate(() => window.game.player.config.outfits?.map((o) => o.name));
  check('delete: an outfit deleted is gone, also after loading again', left?.join() === 'Plain Pink' && leftAfter?.join() === 'Plain Pink', { left, leftAfter });
  await closeDialogs(page);

  // ------------------------------------------------------------------ 4. Repeated customisation
  const churn = await page.evaluate(async () => {
    const g = window.game, api = g.modules.SkinnedCharacterApi, THREE = g.modules.THREE, handles = [];
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff, 0x888888, 2));
    const cam = new THREE.PerspectiveCamera(50, 1, 0.1, 20);
    cam.position.set(0, 1.4, 4);
    for (const gender of ['male', 'female']) {
      const h = await api.loadPerson(gender);
      h.root.position.x = handles.length - 0.5;
      scene.add(h.root);
      handles.push(h);
    }
    const kinds = ['plain', 'stripes', 'pinstripe', 'check', 'camo', 'ankara', 'graphic', 'logo'];
    const colours = ['#f8fafc', '#111827', '#b91c1c', '#16a34a', '#1e3a8a', '#facc15', '#db2777'];
    const tops = ['tshirt', 'polo_shirt', 'button_shirt', 'tee_oversized'];
    const designs = ['eko_sun', 'lagos_234', 'palm', 'danfo', 'adire', 'bridge'];
    const lookAt = (k, i) => ({
      gender: i % 2 ? 'female' : 'male', outfit: tops[(k + i) % tops.length], bottom: 'jeans', shoes: 'sneakers',
      styles: { top: { colour: colours[k % colours.length], pattern: { kind: kinds[k % kinds.length], colour2: colours[(k + 3) % colours.length], design: designs[k % designs.length], text: `NL${k % 30}` } }, bottom: { colour: colours[(k + 1) % colours.length], condition: ['clean', 'worn', 'dirty', 'damaged'][k % 4] } },
    });
    const dress = (k) => handles.forEach((h, i) => api.applyStreetLook(h.root, lookAt(k, i)));
    for (let k = 0; k < 40; k++) { dress(k); if (k < 8) for (const h of handles) await h.settled?.(); if (k % 5 === 0) g.renderer.render(scene, cam); }
    const info = g.renderer.info;
    const before = { programs: info.programs?.length ?? 0, textures: info.memory.textures };
    let total = 0, worst = 0;
    for (let k = 40; k < 240; k++) {
      const s = performance.now();
      dress(k);
      const t = performance.now() - s;
      total += t; worst = Math.max(worst, t);
      if (k % 20 === 0) g.renderer.render(scene, cam);
    }
    const res = { changes: 400, msPerChange: +(total / 400).toFixed(2), worstMs: +worst.toFixed(1), programsAdded: (info.programs?.length ?? 0) - before.programs, texturesAdded: info.memory.textures - before.textures };
    handles.forEach((h) => h.dispose());
    return res;
  });
  check('400 style changes: no new shader programs, textures bounded, cheap', churn.programsAdded === 0 && churn.texturesAdded <= 16 && churn.msPerChange < 4, churn);
  check('none of it logged a graphics error', errors.length === 0, errors);
  await ctx.close();
}
