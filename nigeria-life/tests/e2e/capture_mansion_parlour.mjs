/**
 * Evidence: luxury mansion parlour — eye height 1.6 m, walls up, HUD hidden.
 * Camera + cutaway are frozen so the dollhouse system cannot override the frame.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, newPlayer, open, wait, advance, playUntil, closeDialogs } from './lib.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = process.env.SHOTS || path.resolve(__dirname, '../../docs/evidence/real-homes');
fs.mkdirSync(OUT, { recursive: true });

const PROP = 'prop_banana_island_villa';
const W = 1280;
const H = 760;

const play = async (page, seconds) => {
  for (let t = 0; t < seconds; t += 0.5) {
    await advance(page, 0.5);
    await wait(15);
  }
};

async function hideUi(page) {
  await page.evaluate(() => {
    document.body.classList.add('nl-hud-hidden');
    const styleId = 'mansion-parlour-evidence-css';
    if (!document.getElementById(styleId)) {
      const s = document.createElement('style');
      s.id = styleId;
      s.textContent = `
        body.nl-hud-hidden #hud-overlay,
        body.nl-hud-hidden #place-card,
        body.nl-hud-hidden .place-card,
        body.nl-hud-hidden .hud-header,
        body.nl-hud-hidden .hud-footer,
        body.nl-hud-hidden .hud-proximity-prompt,
        body.nl-hud-hidden #hud-proximity-prompt,
        body.nl-hud-hidden #hud-enter-here,
        body.nl-hud-hidden .interaction-card,
        body.nl-hud-hidden #interaction-card,
        body.nl-hud-hidden .hud-quest-tracker,
        body.nl-hud-hidden #view-fab,
        body.nl-hud-hidden .quality-showcase-floating-btn,
        body.nl-hud-hidden .hud-top-right-group,
        body.nl-hud-hidden .street-chat-fab {
          display: none !important;
          visibility: hidden !important;
          opacity: 0 !important;
          pointer-events: none !important;
        }
      `;
      document.head.appendChild(s);
    }
    if (window.game?.player?.mesh) window.game.player.mesh.visible = false;
  });
}

async function hideClutter(page) {
  const result = await page.evaluate(() => {
    const g = window.game;
    const res = g.world.interiorManager.residence;
    const root = res?.group?.getObjectByName('mansion-parlour');
    const ox = root?.position.x ?? 0;
    const oz = root?.position.z ?? 0;
    const decor = g.modules.HouseDecorationSystem.getInstance();
    let hidden = 0;
    for (const item of decor.placed) {
      if ((item.storey ?? 0) !== 0) continue;
      const near = Math.abs(item.x - ox) <= 8 && Math.abs(item.z - oz) <= 7;
      const clutter = /water_drum|drum|fan|fridge|sofa|tv_|coffee|lamp|tiger|generator|inverter/i.test(item.modelType)
        || /home_drum|home_fridge|home_sofa|home_tv/.test(item.uid);
      if (near || clutter) {
        item.mesh.visible = false;
        hidden++;
      }
    }
    // Paint every non-parlour shell / partition wall warm white (cutaway clones break shared wallPaint)
    let painted = 0;
    res?.group?.traverse((o) => {
      if (o.userData?.mansionParlour) return;
      let under = false;
      for (let p = o; p; p = p.parent) {
        if (p.name === 'mansion-parlour') { under = true; break; }
      }
      if (under) return;
      const kind = String(o.userData?.modelType || o.name || '');
      if (/standing_fan|lontor_fan|water_drum|drum_bucket|double_door_fridge/i.test(kind)
        || /^real:(standing_fan|water_drum|drum_bucket|double_door_fridge)/i.test(String(o.name || ''))) {
        o.visible = false;
        hidden++;
      }
      if (!o.isMesh) return;
      if (!/shell_wall|home_partition|upper_wall|parapet|shutter/i.test(o.name || '')) {
        // Also catch unnamed amber wall meshes by colour
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) {
          if (!m?.color?.getHex) continue;
          const hex = m.color.getHex();
          if (hex === 0xd97706 || hex === 0xf97316 || hex === 0xea580c || hex === 0xb45309) {
            m.color.setHex(0xf5f0e8);
            painted++;
          }
        }
        return;
      }
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (m?.color) { m.color.setHex(0xf5f0e8); painted++; }
      }
    });
    // Confirm drum gone
    const drumLeft = decor.placed.filter((i) => /drum/i.test(i.modelType) && i.mesh.visible).length;
    const shell = res.group.getObjectByName('shell_wall_left');
    return {
      hidden,
      painted,
      drumLeft,
      shellHex: shell?.material?.color ? `0x${shell.material.color.getHex().toString(16)}` : null,
    };
  });
  console.log('clutter', JSON.stringify(result));
}

async function rentAndEnter(page) {
  await page.waitForFunction(() => !!window.game?.hud?.backend, { timeout: 120000 });
  await closeDialogs(page);
  await page.evaluate((propId) => {
    for (const k of Object.keys(localStorage)) {
      if (/furn|decor|home_plan|placed|catalogue|handed|inside_view/i.test(k)) localStorage.removeItem(k);
    }
    localStorage.setItem('nl_inside_view_v1', '1');
    const be = window.game.hud.backend;
    const data = be.getData();
    be.performGig?.(8_000_000, 0, 'mansion parlour evidence');
    for (const p of data.properties) {
      if (p.ownerId === data.id) {
        p.status = 'available';
        p.ownerId = 'npc';
      }
    }
    const pick = data.properties.find((p) => p.id === propId) || data.properties[0];
    pick.status = 'rented';
    pick.ownerId = data.id;
  }, PROP);

  await page.evaluate(() => {
    const g = window.game;
    if (g.world.interiorManager.currentInterior) {
      g.world.interiorManager.exitCurrentInterior(g.player, g.cameraManager, g.hud, g.world);
    }
  });
  await playUntil(page, () => (!window.game.world.interiorManager.busy ? true : null), 20);
  await page.evaluate(() => window.game.hud.onNavigateMode('home'));
  await playUntil(page, () => (
    window.game.world.interiorManager.currentInterior?.type === 'residence'
    && !window.game.world.interiorManager.busy
      ? true
      : null
  ), 40);
  await closeDialogs(page);

  await page.evaluate(() => {
    window.game.world.interiorManager.residence?.furnish?.('luxury');
  });
  await play(page, 3);
  await wait(7000);
  await hideClutter(page);

  const ready = await page.evaluate(() => {
    const res = window.game.world.interiorManager.residence;
    let models = 0;
    let pieces = 0;
    let shell = false;
    let tvGlb = null;
    res?.group?.traverse((o) => {
      if (o.name === 'real-furniture-model') models++;
      if (o.userData?.mansionParlour) pieces++;
      if (o.name === 'mansion-parlour-shell') shell = true;
      if (o.userData?.modelType === 'tv_75' && o.userData?.realSpec?.glb) tvGlb = o.userData.realSpec.glb;
    });
    const root = res?.group?.getObjectByName('mansion-parlour');
    return {
      inside: window.game.world.interiorManager.currentInterior?.type,
      visible: !!root?.visible,
      models,
      pieces,
      shell,
      pieceCount: root?.userData?.pieceCount ?? 0,
      ox: root?.position.x ?? null,
      oz: root?.position.z ?? null,
      standard: res?.standard,
      tvGlb,
    };
  });
  console.log('enter', JSON.stringify(ready));
  if (ready.inside !== 'residence' || !ready.visible || ready.pieces < 20) {
    throw new Error(`failed mansion parlour enter: ${JSON.stringify(ready)}`);
  }
  return ready;
}

/** Freeze dollhouse cutaway + camera follow; lock first-person at 1.6 m. */
async function lockEye(page, localX, localZ, lookX, lookZ) {
  await page.evaluate(({ localX, localZ, lookX, lookZ }) => {
    const g = window.game;
    const res = g.world.interiorManager.residence;
    const root = res.group.getObjectByName('mansion-parlour');
    const ox = res.group.position.x + (root?.position.x ?? 0);
    const oz = res.group.position.z + (root?.position.z ?? 0);

    // Stop cutaway from cutting walls / fading pieces every frame
    const cut = g.world.interiorManager.cutaway;
    cut.detach?.();
    if (!cut.__evidenceFrozen) {
      cut.__evidenceFrozen = true;
      cut.update = () => {};
      cut.attach = () => {};
    }

    // Freeze CameraManager so eye-follow / dollhouse cannot move the lens
    const cm = g.cameraManager;
    if (!cm.__evidenceFrozen) {
      cm.__evidenceFrozen = true;
      cm.update = () => {};
    }

    g.player.stopMoving();
    if (g.player.mesh) g.player.mesh.visible = false;
    g.player.mesh.position.set(ox + localX, 0.05, oz + localZ);
    g.player.position.copy(g.player.mesh.position);

    const cam = cm.camera;
    cam.position.set(ox + localX, 1.6, oz + localZ);
    cam.lookAt(ox + lookX, 1.45, oz + lookZ);
    cam.near = 0.08;
    cam.fov = 70;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld(true);

    g.renderer.render(g.scene, cam);
  }, { localX, localZ, lookX, lookZ });
  await wait(100);
}

async function shot(page, name) {
  await hideUi(page);
  const file = path.join(OUT, name);
  // Read pixels from the WebGL canvas (element screenshot can fail on zero-layout canvases)
  const dataUrl = await page.evaluate(() => {
    const g = window.game;
    if (g?.renderer) g.renderer.render(g.scene, g.cameraManager.camera);
    const canvas = g?.renderer?.domElement || document.querySelector('canvas');
    return canvas.toDataURL('image/png');
  });
  fs.writeFileSync(file, Buffer.from(dataUrl.replace(/^data:image\/png;base64,/, ''), 'base64'));
  console.log('wrote', file);
  return file;
}

async function composeSheet(page, files, outName) {
  try {
    const payloads = files.map((f) => ({ b64: fs.readFileSync(f).toString('base64') }));
    const dataUrl = await page.evaluate(async (payloads) => {
      const cols = 2;
      const imgs = await Promise.all(payloads.map((p) => new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = `data:image/png;base64,${p.b64}`;
      })));
      const cw = imgs[0].width;
      const ch = imgs[0].height;
      const canvas = document.createElement('canvas');
      canvas.width = cw * cols;
      canvas.height = ch * Math.ceil(imgs.length / cols);
      const ctx = canvas.getContext('2d');
      imgs.forEach((img, i) => {
        ctx.drawImage(img, (i % cols) * cw, Math.floor(i / cols) * ch);
      });
      return canvas.toDataURL('image/png');
    }, payloads);
    const out = path.join(OUT, outName);
    fs.writeFileSync(out, Buffer.from(dataUrl.replace(/^data:image\/png;base64,/, ''), 'base64'));
    console.log('wrote sheet', out);
    return out;
  } catch (err) {
    console.warn('sheet compose skipped:', err.message);
    return null;
  }
}

async function captureCorner(browser, corner, hours) {
  const ctx = await newPlayer(browser);
  const { page } = await open(ctx, { w: W, h: H });
  await page.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
  const meta = await rentAndEnter(page);
  await hideClutter(page);
  await hideUi(page);
  const written = [];
  for (const hour of hours) {
    await page.evaluate((h) => window.game.world.skyEnvironment.setHour(h), hour.h);
    await hideClutter(page);
    await lockEye(page, corner.x, corner.z, corner.lx, corner.lz);
    await hideUi(page);
    await lockEye(page, corner.x, corner.z, corner.lx, corner.lz);
    written.push(await shot(page, `mansion-parlour-${corner.tag}-${hour.tag}.png`));
  }
  await ctx.close();
  return { meta, written };
}

async function main() {
  const browser = await launch();
  try {
    const corners = [
      { tag: 'cornerA', x: -3.2, z: 3.1, lx: 0.5, lz: -2.8 },
      { tag: 'cornerB', x: 3.3, z: -2.5, lx: -2.0, lz: 2.4 },
    ];
    const hours = [
      { tag: 'day', h: 14 },
      { tag: 'night', h: 21.5 },
    ];

    const all = [];
    let meta = null;
    for (const corner of corners) {
      const result = await captureCorner(browser, corner, hours);
      meta = result.meta;
      all.push(...result.written);
    }

    const ctx = await newPlayer(browser);
    const { page } = await open(ctx, { w: 400, h: 300 });
    await composeSheet(page, all, 'mansion-parlour-sheet.png');
    fs.writeFileSync(path.join(OUT, 'mansion-parlour-meta.json'), JSON.stringify(meta, null, 2));
    console.log('mansion parlour evidence complete →', OUT);
    await ctx.close();
  } finally {
    await browser.close();
  }
}

await main();
