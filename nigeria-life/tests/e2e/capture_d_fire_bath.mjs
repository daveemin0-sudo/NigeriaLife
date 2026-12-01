/**
 * Fast D evidence: fireplace lit (day+night) + bath filled only.
 * Reuses helpers from capture_d_uses.mjs by inlining the same enter/use/aim path.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, newPlayer, open, wait, advance, playUntil, closeDialogs } from './lib.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = process.env.SHOTS || path.resolve(__dirname, '../../docs/evidence/real-homes');
fs.mkdirSync(OUT, { recursive: true });

const play = async (page, seconds) => {
  for (let t = 0; t < seconds; t += 0.5) {
    await advance(page, 0.5);
    await wait(12);
  }
};

async function hideUi(page) {
  await page.evaluate(() => {
    document.body.classList.add('nl-hud-hidden');
    if (!document.getElementById('d-uses-css')) {
      const s = document.createElement('style');
      s.id = 'd-uses-css';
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
        body.nl-hud-hidden .street-chat-fab,
        body.nl-hud-hidden #game-dialogue-overlay,
        body.nl-hud-hidden button,
        body.nl-hud-hidden [class*="showcase"],
        body.nl-hud-hidden [class*="quality"] { display:none !important; }
      `;
      document.head.appendChild(s);
    }
    if (window.game?.player?.mesh) window.game.player.mesh.visible = false;
  });
}

async function enterMansion(page) {
  const PROP = 'prop_banana_island_villa';
  const prop = await page.evaluate((pid) => {
    for (const k of Object.keys(localStorage)) {
      if (/furn|decor|home_plan|placed|catalogue|handed|inside_view|look/i.test(k)) localStorage.removeItem(k);
    }
    localStorage.setItem('nl_inside_view_v1', '1');
    const g = window.game;
    const be = g.hud.backend;
    const data = be.getData();
    be.performGig?.(20_000_000, 0, 'd fire bath');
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
    return { id: p.id, name: p.name, bedrooms: p.bedrooms };
  }, PROP);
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
    if (!cut.__dFrozen) {
      cut.__dFrozen = true;
      cut.update = () => {};
      cut.attach = () => {};
    }
  });
  await play(page, 2);
  await wait(4000);
  return prop;
}

async function setHour(page, h) {
  await page.evaluate((hour) => {
    const g = window.game;
    const sky = g.world.skyEnvironment;
    sky.indoors = false;
    if (!sky.__dFrozen) {
      sky.__dFrozen = true;
      sky.update = () => {};
    }
    sky.setHour(hour);
    const night = hour < 6 || hour >= 19;
    if (sky.hemiLight) sky.hemiLight.intensity = night ? 0.12 : 0.35;
    if (sky.sunLight) {
      sky.sunLight.intensity = night ? 0.04 : 0.25;
      sky.sunLight.visible = !night;
    }
    if (g.renderer) g.renderer.toneMappingExposure = night ? 0.7 : 1.0;
    g.world.interiorManager.residence?.setNight?.(night);
  }, h);
}

async function shot(page, name) {
  const dataUrl = await page.evaluate(() => {
    const g = window.game;
    const cam = g.cameraManager?.camera;
    if (!cam || !g.renderer) return null;
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
    return g.renderer.domElement.toDataURL('image/png');
  });
  const file = path.join(OUT, `${name}.png`);
  const buf = Buffer.from(dataUrl.replace(/^data:image\/png;base64,/, ''), 'base64');
  fs.writeFileSync(file, buf);
  console.log('wrote', file, buf.length);
}

async function lightAndAimFire(page) {
  return page.evaluate(() => {
    const THREE = window.game.modules.THREE;
    const g = window.game;
    const res = g.world.interiorManager.residence;
    const root = res?.group?.getObjectByName('mansion-parlour');
    root?.updateWorldMatrix?.(true, true);
    const stone = root?.getObjectByName('mansion-stone-fireplace');
    if (!stone) return { ok: false, reason: 'no stone fireplace' };

    const lightFire = (mesh) => {
      mesh.userData.nlFireLit = true;
      let light = mesh.getObjectByName('nl_fireplace_light');
      if (!light) {
        light = new THREE.PointLight(0xff6a2a, 2.8, 8, 2);
        light.name = 'nl_fireplace_light';
        light.position.set(0.4, 0.55, 0);
        mesh.add(light);
      }
      light.intensity = 2.8;
      light.visible = true;
      for (const nm of ['nl_fireplace_glow', 'nl_fireplace_flare', 'nl_fireplace_coals']) {
        const o = mesh.getObjectByName(nm);
        if (o) o.visible = true;
      }
    };
    lightFire(stone);
    // Ensure every hearth mesh is on a layer the indoor camera can see
    stone.traverse((n) => { n.layers.enableAll(); n.visible = true; });

    const box = new THREE.Box3().setFromObject(stone);
    const c = new THREE.Vector3();
    const size = new THREE.Vector3();
    box.getCenter(c);
    box.getSize(size);
    const ox = res.group.position.x + (root?.position.x || 0);
    const oz = res.group.position.z + (root?.position.z || 0);

    const cut = g.world.interiorManager.cutaway;
    cut.detach?.();
    if (!cut.__dFrozen) { cut.__dFrozen = true; cut.update = () => {}; cut.attach = () => {}; }
    const cm = g.cameraManager;
    if (!cm.__dFrozen) { cm.__dFrozen = true; cm.update = () => {}; }
    g.player.stopMoving?.();
    if (g.player.mesh) g.player.mesh.visible = false;

    const cam = cm.camera;
    cam.layers.enableAll();
    // Close three-quarter view of the hearth
    cam.position.set(c.x + 2.6, 1.4, c.z + 1.8);
    cam.lookAt(c.x, 0.65, c.z);
    cam.near = 0.05;
    cam.fov = 40;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
    return {
      ok: true,
      center: { x: c.x, y: c.y, z: c.z },
      cam: { x: cam.position.x, y: cam.position.y, z: cam.position.z },
      ox, oz,
      glow: !!stone.getObjectByName('nl_fireplace_glow')?.visible,
      flare: !!stone.getObjectByName('nl_fireplace_flare')?.visible,
      size: { x: size.x, y: size.y, z: size.z },
      childNames: stone.children.map((ch) => ch.name || ch.type),
    };
  });
}

async function fillAndAimBath(page) {
  return page.evaluate(() => {
    const THREE = window.game.modules.THREE;
    const g = window.game;
    const isTub = (n) => {
      const mt = String(n.userData?.modelType || n.userData?.showParlourKind || n.name || '');
      return /bathtub|jacuzzi/i.test(mt);
    };
    const cands = [];
    g.world.interiorManager.residence?.group?.traverse((n) => {
      if (!isTub(n) || (n.parent && isTub(n.parent))) return;
      n.updateWorldMatrix?.(true, true);
      const b = new THREE.Box3().setFromObject(n);
      if (b.isEmpty()) return;
      const c = new THREE.Vector3();
      const s = new THREE.Vector3();
      b.getCenter(c);
      b.getSize(s);
      if (s.y < 0.2) return;
      let water = n.getObjectByName('nl_bath_water');
      if (!water) {
        water = new THREE.Mesh(
          new THREE.BoxGeometry(Math.max(0.8, s.x * 0.7), 0.08, Math.max(0.4, s.z * 0.55)),
          new THREE.MeshStandardMaterial({
            color: 0x3b82f6, transparent: true, opacity: 0.55, roughness: 0.15, metalness: 0.05, depthWrite: false,
          }),
        );
        water.name = 'nl_bath_water';
        water.position.set(0, Math.max(0.35, s.y * 0.55), 0);
        n.add(water);
      }
      water.visible = true;
      cands.push({ mesh: n, c, s, y: c.y });
    });
    cands.sort((a, b) => a.y - b.y);
    const pick = cands[0];
    if (!pick) return { ok: false };
    const cut = g.world.interiorManager.cutaway;
    cut.detach?.();
    if (!cut.__dFrozen) { cut.__dFrozen = true; cut.update = () => {}; cut.attach = () => {}; }
    const cm = g.cameraManager;
    if (!cm.__dFrozen) { cm.__dFrozen = true; cm.update = () => {}; }
    const cam = cm.camera;
    cam.position.set(pick.c.x + 1.7, pick.c.y + 1.1, pick.c.z + 1.5);
    cam.lookAt(pick.c.x, pick.c.y + 0.1, pick.c.z);
    cam.fov = 50;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
    return { ok: true, at: pick.c, water: true, n: cands.length };
  });
}

export async function run() {
  const browser = await launch();
  try {
    const ctx = await newPlayer(browser);
    const { page } = await open(ctx);
    await closeDialogs(page);
    await page.setViewport({ width: 1280, height: 760, deviceScaleFactor: 1 });
    const prop = await enterMansion(page);
    console.log('entered', prop);
    await hideUi(page);
    await setHour(page, 15);
    const fire = await lightAndAimFire(page);
    console.log('fire', JSON.stringify(fire));
    fs.writeFileSync(path.join(OUT, 'd-fire-bath-meta.json'), JSON.stringify({ prop, fire, at: new Date().toISOString() }, null, 2));
    await shot(page, 'd-fireplace-lit-day');
    await setHour(page, 21);
    await lightAndAimFire(page);
    await shot(page, 'd-fireplace-lit-night');
    await setHour(page, 15);
    const bath = await fillAndAimBath(page);
    console.log('bath', JSON.stringify(bath));
    await shot(page, 'd-bath-filled-day');
  } finally {
    await browser.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('capture_d_fire_bath.mjs')) {
  run().catch((e) => { console.error(e); process.exit(1); });
}
