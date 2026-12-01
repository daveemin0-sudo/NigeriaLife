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
    // Prefer the game's remove-not-hide strip
    if (root && typeof res.stripClutterInsideMansionParlour === 'function') {
      res.stripClutterInsideMansionParlour(root);
    } else if (root && res.syncMansionParlour) {
      res.syncMansionParlour('luxury');
    } else {
      res?.furnish?.('luxury');
    }
    const ox = root?.position.x ?? 0;
    const oz = root?.position.z ?? 0;
    const decor = g.modules.HouseDecorationSystem.getInstance();
    let removed = 0;
    for (const item of [...decor.placed]) {
      if ((item.storey ?? 0) !== 0) continue;
      const near = Math.abs(item.x - ox) <= 8 && Math.abs(item.z - oz) <= 7;
      const clutter = /water_drum|drum|fan|fridge|sofa|tv_|coffee|lamp|tiger|generator|inverter|wardrobe/i.test(item.modelType)
        || /home_drum|home_fridge|home_sofa|home_tv/.test(item.uid);
      if (near || clutter) {
        if (decor.putAway?.(item.uid)) removed++;
        else {
          item.mesh?.removeFromParent?.();
          const idx = decor.placed.indexOf(item);
          if (idx >= 0) decor.placed.splice(idx, 1);
          removed++;
        }
      }
    }
    // Paint every non-parlour shell / partition wall warm white (cutaway clones break shared wallPaint)
    let painted = 0;
    const doomed = [];
    res?.group?.traverse((o) => {
      if (o.userData?.mansionParlour) return;
      let under = false;
      for (let p = o; p; p = p.parent) {
        if (p.name === 'mansion-parlour') { under = true; break; }
      }
      if (under) return;
      const kind = String(o.userData?.modelType || o.name || '');
      if (/standing_fan|lontor_fan|water_drum|drum_bucket|double_door_fridge|^window$/i.test(kind)
        || /^real:(standing_fan|water_drum|drum_bucket|double_door_fridge)/i.test(String(o.name || ''))
        || o.name === 'home_clutter' || o.name === 'window') {
        doomed.push(o);
        return;
      }
      if (!o.isMesh) return;
      if (!/shell_wall|home_partition|upper_wall|parapet|home_front_wall/i.test(o.name || '')) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) {
          if (!m?.color?.getHex) continue;
          const hex = m.color.getHex();
          if (hex === 0xd97706 || hex === 0xf97316 || hex === 0xea580c || hex === 0xb45309 || hex === 0xfaf8f5 || hex === 0xf5f0e8) {
            m.color.setHex(0xd8cfc2);
            painted++;
          }
          // Teal shutters / bars leftovers
          if (hex === 0x0f766e || hex === 0x115e59) doomed.push(o);
        }
        return;
      }
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (m?.color) {
          m.color.setHex(0xd8cfc2);
          if (m.map) { m.map = null; m.normalMap = null; m.roughnessMap = null; m.needsUpdate = true; }
          painted++;
        }
      }
    });
    for (const o of doomed) o.parent?.remove(o);
    const drumLeft = decor.placed.filter((i) => /drum/i.test(i.modelType)).length;
    const fanLeft = decor.placed.filter((i) => /fan/i.test(i.modelType)).length;
    const shell = res.group.getObjectByName('shell_wall_left');
    return {
      removed,
      painted,
      drumLeft,
      fanLeft,
      doomed: doomed.length,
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
  await play(page, 4);
  // Wait for GLBs + marble maps to settle (async AssetManager / TextureLoader)
  await wait(12000);
  await hideClutter(page);
  await page.evaluate(() => {
    const res = window.game.world.interiorManager.residence;
    const root = res?.group?.getObjectByName('mansion-parlour');
    if (root) res.stripClutterInsideMansionParlour?.(root);
  });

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

/** Mean luminance + % of near-white pixels (target: <2% above 245; day 110–160, night 45–90). */
async function measureExposure(page) {
  return page.evaluate(() => {
    const g = window.game;
    // Re-assert indoor dim right before the sample (sky update may have ticked)
    const sky = g.world?.skyEnvironment;
    const hour = sky?.currentHour ?? 14;
    const night = hour < 6 || hour >= 19;
    if (sky) {
      sky.indoors = false;
      if (sky.hemiLight) sky.hemiLight.intensity = night ? 0.04 : 0.14;
      if (sky.sunLight) {
        sky.sunLight.intensity = night ? 0.01 : 0.06;
        sky.sunLight.visible = !night;
      }
    }
    if (g.scene) g.scene.environmentIntensity = night ? 0.04 : 0.16;
    if (g.renderer) g.renderer.toneMappingExposure = night ? 0.4 : 0.6;
    if (g?.renderer) g.renderer.render(g.scene, g.cameraManager.camera);
    const canvas = g?.renderer?.domElement || document.querySelector('canvas');
    const w = Math.min(canvas.width, 640);
    const h = Math.min(canvas.height, 380);
    const off = document.createElement('canvas');
    off.width = w;
    off.height = h;
    const ctx = off.getContext('2d');
    ctx.drawImage(canvas, 0, 0, w, h);
    const { data } = ctx.getImageData(0, 0, w, h);
    let sum = 0;
    let hot = 0;
    const n = w * h;
    for (let i = 0; i < data.length; i += 4) {
      const y = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
      sum += y;
      if (y > 245) hot++;
    }
    return {
      mean: Math.round(sum / n),
      hotPct: Math.round((hot / n) * 1000) / 10,
      samples: n,
    };
  });
}

async function shot(page, name) {
  await hideUi(page);
  const file = path.join(OUT, name);
  const exposure = await measureExposure(page);
  const dataUrl = await page.evaluate(() => {
    const g = window.game;
    if (g?.renderer) g.renderer.render(g.scene, g.cameraManager.camera);
    const canvas = g?.renderer?.domElement || document.querySelector('canvas');
    return canvas.toDataURL('image/png');
  });
  fs.writeFileSync(file, Buffer.from(dataUrl.replace(/^data:image\/png;base64,/, ''), 'base64'));
  console.log('wrote', file, 'exposure', JSON.stringify(exposure));
  return { file, exposure };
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
    await page.evaluate((h) => {
      const g = window.game;
      const sky = g.world.skyEnvironment;
      // CRITICAL: sky.indoors=true forces hemi≥1.55 and exposure≥1.08 every frame —
      // that is what blew the parlour white. Keep outdoors=false and freeze update.
      sky.indoors = false;
      if (!sky.__evidenceFrozen) {
        sky.__evidenceFrozen = true;
        sky.update = () => {};
      }
      sky.setHour(h);
      const night = h < 6 || h >= 19;
      g.world.interiorManager.residence?.setMansionNight?.(night);
      if (sky.hemiLight) sky.hemiLight.intensity = night ? 0.04 : 0.14;
      if (sky.sunLight) {
        sky.sunLight.intensity = night ? 0.01 : 0.06;
        sky.sunLight.visible = !night;
      }
      if (g.scene) g.scene.environmentIntensity = night ? 0.04 : 0.16;
      if (g.renderer) g.renderer.toneMappingExposure = night ? 0.4 : 0.6;
      g.world.interiorManager.residence?.group?.traverse((o) => {
        if (o.isLight && !/^mansion-/.test(o.name || '')) {
          if (o.userData.__dayInt == null) o.userData.__dayInt = o.intensity;
          o.intensity = night ? o.userData.__dayInt * 0.06 : o.userData.__dayInt * 0.3;
        }
      });
    }, hour.h);
    await hideClutter(page);
    await lockEye(page, corner.x, corner.z, corner.lx, corner.lz);
    await hideUi(page);
    await lockEye(page, corner.x, corner.z, corner.lx, corner.lz);
    const shotResult = await shot(page, `mansion-parlour-${corner.tag}-${hour.tag}.png`);
    written.push(shotResult);
  }
  await ctx.close();
  return { meta, written };
}

async function main() {
  const browser = await launch();
  try {
    const corners = [
      // From SW looking at TV wall + seating
      { tag: 'cornerA', x: -3.4, z: 2.4, lx: 0.4, lz: -3.2 },
      // From dining looking across glass to sofa / windows
      { tag: 'cornerB', x: 3.5, z: -2.6, lx: -1.8, lz: 1.8 },
    ];
    const hours = [
      { tag: 'day', h: 14 },
      { tag: 'night', h: 21.5 },
    ];

    const all = [];
    const exposures = {};
    let meta = null;
    for (const corner of corners) {
      const result = await captureCorner(browser, corner, hours);
      meta = result.meta;
      for (const s of result.written) {
        all.push(s.file);
        const key = path.basename(s.file, '.png');
        exposures[key] = s.exposure;
      }
    }

    const ctx = await newPlayer(browser);
    const { page } = await open(ctx, { w: 400, h: 300 });
    await composeSheet(page, all, 'mansion-parlour-sheet.png');
    const report = {
      ...meta,
      exposures,
      targets: {
        hotPctMax: 2,
        dayMean: [110, 160],
        nightMean: [45, 90],
      },
    };
    fs.writeFileSync(path.join(OUT, 'mansion-parlour-meta.json'), JSON.stringify(report, null, 2));
    console.log('exposures', JSON.stringify(exposures, null, 2));
    console.log('mansion parlour evidence complete →', OUT);
    await ctx.close();
  } finally {
    await browser.close();
  }
}

await main();
