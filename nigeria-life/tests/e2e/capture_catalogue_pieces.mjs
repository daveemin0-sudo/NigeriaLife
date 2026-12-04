/**
 * Close-up of every real catalogue piece on a plain floor (CURSOR_PROMPT_HOMES §7.4).
 * Places one piece at a clear parlour spot, waits for the GLB, frames by world bbox.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, newPlayer, open, wait, advance, playUntil, closeDialogs } from './lib.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');
const OUT = process.env.SHOTS || path.resolve(ROOT, 'docs/evidence/real-homes');
fs.mkdirSync(OUT, { recursive: true });

const credits = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/decorCredits.json'), 'utf8'));
const KINDS = [...new Set(
  credits.filter((c) => String(c.file || '').endsWith('.glb')).map((c) => c.kind),
)].filter((k) => !/^floor_|^wall_plaster$|^interior_hdri$/.test(k));

const play = async (page, seconds) => {
  for (let t = 0; t < seconds; t += 0.5) {
    await advance(page, 0.5);
    await wait(10);
  }
};

async function hideUi(page) {
  await page.evaluate(() => {
    for (const sel of [
      '#game-dialogue-overlay',
      '#interaction-card',
      '.location-panel',
      '#home-panel',
      '.quest-tracker',
      '.hustle-bar',
      '#street-chat',
      '.bottom-nav',
      '.phone-badge',
      '.interact-prompt',
      '.interaction-prompt',
      '[data-interact]',
      '.world-prompt',
    ]) {
      document.querySelectorAll(sel).forEach((el) => { el.style.visibility = 'hidden'; });
    }
    // Hide every floating green "Interact with …" chip
    document.querySelectorAll('button, div, span').forEach((el) => {
      const t = (el.textContent || '').trim();
      if (/^👆?\s*Interact with /i.test(t) || /Interact with /.test(t) && t.length < 80) {
        el.style.visibility = 'hidden';
      }
    });
    const card = document.getElementById('interaction-card');
    if (card) card.hidden = true;
  });
}

async function main() {
  const browser = await launch();
  const ctx = await newPlayer(browser);
  const { page } = await open(ctx);
  await closeDialogs(page);
  await page.setViewport({ width: 1280, height: 760, deviceScaleFactor: 1 });

  await page.evaluate(() => {
    const be = window.game.hud.backend;
    be.performGig(5_000_000, 0, 'piece close-ups');
    const data = be.getData();
    const p = data.properties.find((x) => x.id === 'prop_palm_view') || data.properties[0];
    p.status = 'rented';
    p.ownerId = data.id;
  });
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
    && !window.game.world.interiorManager.busy ? true : null
  ), 40);
  await closeDialogs(page);
  await hideUi(page);

  // Clear the room so each piece sits alone on the floor
  await page.evaluate(() => {
    window.game.world.skyEnvironment.setHour(14);
    const d = window.game.modules.HouseDecorationSystem.getInstance();
    for (const item of [...(d.placed || [])]) {
      try { item.mesh?.removeFromParent?.(); } catch {}
    }
    d.placed.length = 0;
    const res = window.game.world.interiorManager.residence;
    res?.group?.traverse((o) => {
      if (o.userData?.showParlourKind || o.name === 'show-parlour') o.visible = false;
      if (o.userData?.placedUid || o.userData?.modelType || o.userData?.realFurniture) o.visible = false;
    });
    window.game.player.mesh.visible = false;
  });
  await play(page, 0.5);

  let ok = 0;
  for (const kind of KINDS) {
    const file = path.join(OUT, `piece-${kind}.png`);
    const placed = await page.evaluate((modelType) => {
      const g = window.game;
      const res = g.world.interiorManager.residence;
      const root = res?.group;
      if (!root) return { error: 'no residence' };
      const old = root.getObjectByName('piece-showcase');
      old?.removeFromParent();
      root.traverse((o) => {
        if (
          o.userData?.realFurniture
          || o.userData?.placedUid
          || o.userData?.modelType
          || o.userData?.showParlourKind
          || o.name === 'show-parlour'
        ) {
          o.visible = false;
        }
      });
      const decor = g.modules.HouseDecorationSystem.getInstance();
      const mesh = decor.createFurniture3DMesh(modelType);
      if (!mesh) return { error: `no mesh for ${modelType}` };
      mesh.name = 'piece-showcase';
      mesh.visible = true;
      // Clear spot in the living room (away from walls/doors)
      mesh.position.set(-6, 0, 4);
      root.add(mesh);
      g.player.mesh.visible = false;
      return { ok: true, real: !!mesh.userData?.realFurniture };
    }, kind);
    if (placed.error) {
      console.warn('skip', kind, placed.error);
      continue;
    }

    await playUntil(page, () => {
      const root = window.game.world.interiorManager.residence?.group?.getObjectByName('piece-showcase');
      let ready = false;
      root?.traverse((o) => { if (o.name === 'real-furniture-model') ready = true; });
      return ready || (!root?.userData?.realFurniture ? true : null);
    }, 15);
    await play(page, 0.6);
    await hideUi(page);

    const framed = await page.evaluate(() => {
      const g = window.game;
      const THREE = g.modules.THREE;
      const mesh = g.world.interiorManager.residence.group.getObjectByName('piece-showcase');
      if (!mesh) return { error: 'missing' };
      mesh.visible = true;
      mesh.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(mesh);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      if (!Number.isFinite(size.x) || size.x < 1e-3) {
        // Fall back to catalogue size
        const spec = mesh.userData?.realSpec?.size || { x: 1, y: 1, z: 1 };
        size.set(spec.x, spec.y, spec.z);
        center.set(mesh.position.x, spec.y * 0.45, mesh.position.z);
        const o = g.world.interiorManager.residence.group.position;
        center.x += o.x;
        center.z += o.z;
      }
      const span = Math.max(size.x, size.y, size.z, 0.6);
      const dist = Math.max(2.4, span * 2.2 + 0.6);
      const eyeY = Math.min(2.4, Math.max(1.05, center.y + span * 0.35));
      g.player.stopMoving();
      g.player.mesh.visible = false;
      g.player.mesh.position.set(center.x, 0.05, center.z + dist);
      g.player.position.copy(g.player.mesh.position);
      g.player.mesh.rotation.y = Math.PI;
      g.cameraManager.eyeYaw = Math.PI;
      g.cameraManager.setMode('interior');
      g.cameraManager.setLayerMode('interior');
      g.cameraManager.setInteriorEye(true);
      g.cameraManager.camera.position.set(center.x, eyeY, center.z + dist);
      g.cameraManager.camera.lookAt(center.x, Math.max(0.35, center.y), center.z);
      g.cameraManager.camera.updateMatrixWorld(true);
      return {
        ok: true,
        size: { x: +size.x.toFixed(2), y: +size.y.toFixed(2), z: +size.z.toFixed(2) },
        center: { x: +center.x.toFixed(2), y: +center.y.toFixed(2), z: +center.z.toFixed(2) },
        dist: +dist.toFixed(2),
      };
    });

    await play(page, 0.4);
    // Keep lookAt after camera manager tick
    await page.evaluate(() => {
      const g = window.game;
      const THREE = g.modules.THREE;
      const mesh = g.world.interiorManager.residence.group.getObjectByName('piece-showcase');
      if (!mesh) return;
      const box = new THREE.Box3().setFromObject(mesh);
      const center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      const span = Math.max(size.x, size.y, size.z, 0.6);
      const dist = Math.max(2.4, span * 2.2 + 0.6);
      const eyeY = Math.min(2.4, Math.max(1.05, center.y + span * 0.35));
      g.cameraManager.camera.position.set(center.x, eyeY, center.z + dist);
      g.cameraManager.camera.lookAt(center.x, Math.max(0.35, center.y), center.z);
    });
    await wait(200);
    await page.screenshot({ path: file, type: 'png' });
    console.log('shot', kind, placed.real ? 'real' : 'code', JSON.stringify(framed));
    ok += 1;
  }
  await page.evaluate(() => { window.game.player.mesh.visible = true; });
  console.log(`wrote ${ok}/${KINDS.length} piece shots to ${OUT}`);
  await browser.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
