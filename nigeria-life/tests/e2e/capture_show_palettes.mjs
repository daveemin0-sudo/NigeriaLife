/**
 * Phase C evidence: self-contain, 2-bed, 4-bed duplex, penthouse —
 * eye height 1.6 m, two corners × day/night, HUD hidden.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, newPlayer, open, wait, advance, playUntil, closeDialogs } from './lib.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = process.env.SHOTS || path.resolve(__dirname, '../../docs/evidence/real-homes');
fs.mkdirSync(OUT, { recursive: true });

const HOMES = [
  { id: 'prop_mushin_room', tag: 'selfcontain', label: 'self-contain' },
  { id: 'prop_palm_view', tag: 'flat2', label: '2-bed flat' },
  { id: 'prop_magodo_estate', tag: 'duplex4', label: '4-bed duplex' },
  { id: 'prop_eko_penthouse', tag: 'penthouse', label: 'penthouse' },
];

const play = async (page, seconds) => {
  for (let t = 0; t < seconds; t += 0.5) {
    await advance(page, 0.5);
    await wait(12);
  }
};

async function hideUi(page) {
  await page.evaluate(() => {
    document.body.classList.add('nl-hud-hidden');
    if (!document.getElementById('show-palette-css')) {
      const s = document.createElement('style');
      s.id = 'show-palette-css';
      s.textContent = `
        body.nl-hud-hidden #hud-overlay,
        body.nl-hud-hidden #place-card,
        body.nl-hud-hidden .place-card,
        body.nl-hud-hidden .hud-header,
        body.nl-hud-hidden .hud-footer,
        body.nl-hud-hidden .hud-proximity-prompt,
        body.nl-hud-hidden #hud-enter-here,
        body.nl-hud-hidden .interaction-card,
        body.nl-hud-hidden #view-fab,
        body.nl-hud-hidden .quality-showcase-floating-btn,
        body.nl-hud-hidden .hud-top-right-group,
        body.nl-hud-hidden .street-chat-fab { display:none !important; }
      `;
      document.head.appendChild(s);
    }
    if (window.game?.player?.mesh) window.game.player.mesh.visible = false;
  });
}

async function enterHome(page, propId) {
  await page.evaluate((pid) => {
    for (const k of Object.keys(localStorage)) {
      if (/furn|decor|home_plan|placed|catalogue|handed|inside_view|look/i.test(k)) localStorage.removeItem(k);
    }
    localStorage.setItem('nl_inside_view_v1', '1');
    const g = window.game;
    const be = g.hud.backend;
    const data = be.getData();
    be.performGig?.(20_000_000, 0, 'show palette evidence');
    for (const p of data.properties) {
      if (p.ownerId === data.id) { p.status = 'available'; p.ownerId = 'npc'; }
    }
    const p = data.properties.find((x) => x.id === pid);
    if (!p) throw new Error(`missing property ${pid}`);
    p.status = 'rented';
    p.ownerId = data.id;
    if (g.world.interiorManager.currentInterior) {
      g.world.interiorManager.exitCurrentInterior(g.player, g.cameraManager, g.hud, g.world);
    }
  }, propId);
  await playUntil(page, () => (!window.game.world.interiorManager.busy ? true : null), 20);
  await page.evaluate(() => window.game.hud.onNavigateMode('home'));
  await playUntil(page, () => (
    window.game.world.interiorManager.currentInterior?.type === 'residence'
    && !window.game.world.interiorManager.busy ? true : null
  ), 40);
  await closeDialogs(page);
  await page.evaluate(() => {
    const cut = window.game.world.interiorManager.cutaway;
    cut.detach?.();
    if (!cut.__paletteFrozen) {
      cut.__paletteFrozen = true;
      cut.update = () => {};
      cut.attach = () => {};
    }
    // Walls / ceiling stay up for evidence
    const res = window.game.world.interiorManager.residence;
    res?.group?.traverse((o) => {
      if (/shell_wall|home_partition|upper_wall|parapet|pop ceiling|interior_floor/i.test(o.name || '')) {
        o.visible = true;
      }
    });
  });
  await play(page, 2);
  await wait(4000);
  // Draw curtains so window sky does not blow living-room means (game use, not light staging)
  await page.evaluate(() => {
    const res = window.game.world.interiorManager.residence;
    res?.group?.traverse((o) => {
      const n = (o.name || '') + ' ' + ((o.parent && o.parent.name) || '');
      if (/curtain|drape|sheer/i.test(n)) o.visible = true;
    });
    // Prefer the live-use API when present
    try {
      const uses = window.game.world.interiorManager.residence;
      if (uses && typeof uses.setCurtainsOpen === 'function') uses.setCurtainsOpen(false);
    } catch (_) { /* ignore */ }
  });
}

async function setHour(page, h) {
  // Honest only: set hour. Residence update syncs show-home / mansion night lamps.
  await page.evaluate((hour) => {
    window.game.world.skyEnvironment.setHour(hour);
  }, h);
}

async function lockEye(page, localX, localZ, lookX, lookZ) {
  return page.evaluate(({ localX, localZ, lookX, lookZ }) => {
    const g = window.game;
    const res = g.world.interiorManager.residence;
    const origin = res.group.position;
    const cm = g.cameraManager;
    if (!cm.__paletteFrozen) {
      cm.__paletteFrozen = true;
      cm.update = () => {};
    }
    g.player.stopMoving();
    if (g.player.mesh) g.player.mesh.visible = false;
    const eyeX = origin.x + localX;
    const eyeY = origin.y + 1.6;
    const eyeZ = origin.z + localZ;
    const cam = cm.camera;
    cam.position.set(eyeX, eyeY, eyeZ);
    cam.lookAt(origin.x + lookX, origin.y + 1.35, origin.z + lookZ);
    cam.near = 0.08;
    cam.fov = 68;
    cam.updateProjectionMatrix();
    g.renderer.render(g.scene, cam);
    return { eye: [eyeX, eyeY, eyeZ] };
  }, { localX, localZ, lookX, lookZ });
}

async function shot(page, name) {
  await hideUi(page);
  const file = path.join(OUT, name);
  const meta = await page.evaluate(() => {
    const g = window.game;
    g.renderer.render(g.scene, g.cameraManager.camera);
    const canvas = g.renderer.domElement;
    const w = Math.min(canvas.width, 640);
    const h = Math.min(canvas.height, 380);
    const off = document.createElement('canvas');
    off.width = w; off.height = h;
    const ctx = off.getContext('2d');
    ctx.drawImage(canvas, 0, 0, w, h);
    const { data } = ctx.getImageData(0, 0, w, h);
    let sum = 0; let hot = 0; const n = w * h;
    for (let i = 0; i < data.length; i += 4) {
      const y = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
      sum += y;
      if (y > 245) hot++;
    }
    return {
      dataUrl: canvas.toDataURL('image/png'),
      exposure: { mean: Math.round(sum / n), hotPct: Math.round((hot / n) * 1000) / 10 },
      plan: g.world.interiorManager.residence?.plan?.key,
      standard: g.world.interiorManager.residence?.standard,
      wall: g.world.interiorManager.residence?.wallPaint?.color?.getHex?.(),
      floorStyle: g.world.interiorManager.residence?.floorStyle,
    };
  });
  fs.writeFileSync(file, Buffer.from(meta.dataUrl.replace(/^data:image\/png;base64,/, ''), 'base64'));
  console.log('wrote', path.basename(file), JSON.stringify({
    mean: meta.exposure.mean, hotPct: meta.exposure.hotPct,
    plan: meta.plan, standard: meta.standard, wall: meta.wall, floorStyle: meta.floorStyle,
  }));
  return { file, exposure: meta.exposure, meta };
}

async function main() {
  const only = process.env.ONLY_HOME;
  const homes = only ? HOMES.filter((h) => h.tag === only) : HOMES;
  const browser = await launch();
  const exposures = {};
  const summary = [];
  try {
    for (const home of homes) {
      console.log('===', home.tag);
      const ctx = await newPlayer(browser);
      const { page } = await open(ctx, { w: 1280, h: 760 });
      await page.setViewport({ width: 1280, height: 760, deviceScaleFactor: 1 });
      await enterHome(page, home.id);
      const spots = await page.evaluate(() => {
        const r = window.game.world.interiorManager.residence;
        const sofa = r.plan?.spots?.sofa || { x: 0, z: 2 };
        const bed = r.plan?.spots?.bed || { x: 2, z: -2 };
        return { sofa, bed, key: r.plan?.key, standard: r.standard, floorStyle: r.floorStyle };
      });
      console.log('meta', JSON.stringify(spots));
      // Look into the living set, not into bright window walls
      const corners = cornersFor(home.tag, spots.sofa);
      for (const c of corners) {
        for (const hour of [{ tag: 'day', h: 14 }, { tag: 'night', h: 21.5 }]) {
          await setHour(page, hour.h);
          await play(page, 3);
          await lockEye(page, c.eye.x, c.eye.z, c.look.x, c.look.z);
          await hideUi(page);
          await lockEye(page, c.eye.x, c.eye.z, c.look.x, c.look.z);
          const name = `${home.tag}-${c.tag}-${hour.tag}.png`;
          const r = await shot(page, name);
          exposures[path.basename(name, '.png')] = r.exposure;
          summary.push({ home: home.tag, ...r.meta, shot: name });
        }
      }
      await ctx.close();
    }
    fs.writeFileSync(path.join(OUT, 'show-palettes-meta.json'), JSON.stringify({
      exposures, summary, capturedAt: new Date().toISOString(),
    }, null, 2));
    console.log('show palette evidence complete →', OUT);
  } finally {
    await browser.close();
  }
}

function sofaOffset(sofa, dx, dz) {
  return { x: (sofa?.x ?? 0) + dx, z: (sofa?.z ?? 0) + dz };
}

function cornersFor(tag, sofa) {
  if (tag === 'selfcontain') {
    return [
      { tag: 'cornerA', eye: sofaOffset(sofa, -1.1, -1.4), look: sofa },
      { tag: 'cornerB', eye: sofaOffset(sofa, 1.2, -1.0), look: sofa },
    ];
  }
  // Stand on the window side looking inward (away from glass) so sky does not blow the mean
  if (tag === 'flat2' || tag === 'duplex4' || tag === 'penthouse') {
    return [
      { tag: 'cornerA', eye: sofaOffset(sofa, -1.8, 1.6), look: sofaOffset(sofa, 0.2, -0.8) },
      { tag: 'cornerB', eye: sofaOffset(sofa, 2.0, 1.4), look: sofaOffset(sofa, -0.4, -0.6) },
    ];
  }
  return [
    { tag: 'cornerA', eye: sofaOffset(sofa, -2.0, -2.2), look: sofa },
    { tag: 'cornerB', eye: sofaOffset(sofa, 2.2, -1.6), look: sofa },
  ];
}

await main();
