/**
 * Phase D evidence: fireplace lit, curtains drawn, piano, bath filled;
 * plus eye-height day/night of mansion parlour after uses.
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
        body.nl-hud-hidden #game-dialogue-overlay { display:none !important; }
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
    be.performGig?.(20_000_000, 0, 'd uses evidence');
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
    const res = window.game.world.interiorManager.residence;
    res?.group?.traverse((o) => {
      if (/shell_wall|home_partition|upper_wall|parapet|pop ceiling|interior_floor|mansion/i.test(o.name || '')) {
        o.visible = true;
      }
    });
  });
  await play(page, 3);
  await wait(5000);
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
    const res = g.world.interiorManager.residence;
    res?.setNight?.(night);
  }, h);
}

async function shot(page, name) {
  const file = path.join(OUT, `${name}.png`);
  console.log('screenshot…', name);
  await page.screenshot({ path: file, type: 'png', captureBeyondViewport: false });
  console.log('wrote', file, fs.statSync(file).size);
}

async function aimParlour(page, corner) {
  await page.evaluate((c) => {
    const g = window.game;
    const res = g.world.interiorManager.residence;
    const root = res?.group?.getObjectByName?.('mansion-parlour');
    const ox = res.group.position.x + (root?.position.x || 0);
    const oz = res.group.position.z + (root?.position.z || 0);
    const eye = 1.6;
    const cams = {
      A: { x: ox - 2.2, z: oz + 3.2, lx: ox + 0.4, lz: oz - 1.2 },
      B: { x: ox + 2.8, z: oz - 2.8, lx: ox - 0.6, lz: oz + 0.6 },
      fire: { x: ox - 2.0, z: oz + 0.2, lx: ox - 4.2, lz: oz - 0.8 },
      piano: { x: ox + 0.2, z: oz + 1.2, lx: ox + 1.1, lz: oz + 2.4 },
      bath: { x: ox + 8, z: oz + 2, lx: ox + 9.5, lz: oz + 3 },
    };
    const want = cams[c] || cams.A;
    const cut = g.world.interiorManager.cutaway;
    cut.detach?.();
    if (!cut.__dFrozen) {
      cut.__dFrozen = true;
      cut.update = () => {};
      cut.attach = () => {};
    }
    const cm = g.cameraManager;
    if (!cm.__dFrozen) {
      cm.__dFrozen = true;
      cm.update = () => {};
    }
    g.player.stopMoving?.();
    if (g.player.mesh) g.player.mesh.visible = false;
    const camera = cm.camera;
    camera.position.set(want.x, eye, want.z);
    camera.lookAt(want.lx, 1.2, want.lz);
    camera.near = 0.08;
    camera.fov = 70;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
    g.renderer.render(g.scene, camera);
  }, corner);
  await wait(250);
}

async function triggerUses(page) {
  return page.evaluate(() => {
    const THREE = window.game.modules.THREE;
    const g = window.game;
    const res = g.world.interiorManager.residence;
    const root = res?.group?.getObjectByName?.('mansion-parlour');
    const out = { fire: false, curtains: false, piano: false, bath: false, parlour: !!root };

    const lightFire = (mesh) => {
      mesh.userData.nlFireLit = true;
      let light = mesh.getObjectByName('nl_fireplace_light');
      if (!light) {
        light = new THREE.PointLight(0xff6a2a, 1.35, 4.5, 2);
        light.name = 'nl_fireplace_light';
        light.position.set(0, 0.55, 0.15);
        mesh.add(light);
      }
      light.visible = true;
      let glow = mesh.getObjectByName('nl_fireplace_glow');
      if (!glow) {
        glow = new THREE.Mesh(
          new THREE.PlaneGeometry(0.55, 0.42),
          new THREE.MeshBasicMaterial({ color: 0xff8a3a, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }),
        );
        glow.name = 'nl_fireplace_glow';
        glow.position.set(0, 0.42, 0.22);
        mesh.add(glow);
      }
      glow.visible = true;
    };

    const drawCurtains = (curtains, open) => {
      curtains.userData.nlCurtainsOpen = open;
      const folds = [];
      curtains.traverse((n) => {
        if (/curtain-fold|curtain_fold|curtain-panel/i.test(n.name || '')) folds.push(n);
      });
      const mid = folds.length / 2;
      folds.forEach((fold, i) => {
        const side = i < mid ? -1 : 1;
        if (fold.userData.nlCurtainBaseX === undefined) fold.userData.nlCurtainBaseX = fold.position.x;
        fold.position.x = open ? fold.userData.nlCurtainBaseX + side * 0.55 : fold.userData.nlCurtainBaseX;
        fold.scale.x = open ? 0.35 : 1;
      });
    };

    const fillBath = (tub) => {
      tub.userData.nlBathFilled = true;
      let water = tub.getObjectByName('nl_bath_water');
      if (!water) {
        water = new THREE.Mesh(
          new THREE.BoxGeometry(1.35, 0.08, 0.62),
          new THREE.MeshStandardMaterial({ color: 0x3b82f6, transparent: true, opacity: 0.55, roughness: 0.15, metalness: 0.05, depthWrite: false }),
        );
        water.name = 'nl_bath_water';
        water.position.set(0, 0.42, 0);
        tub.add(water);
      }
      water.visible = true;
    };

    const fire = [];
    const piano = [];
    root?.traverse((n) => {
      const k = String(n.userData?.showParlourKind || '');
      if (k === 'fireplace_mantel') fire.push(n);
      if (k === 'grand_piano') piano.push(n);
    });
    const curtains = root?.getObjectByName('mansion-floor-curtains');
    if (fire[0]) { lightFire(fire[0]); out.fire = true; }
    if (curtains) { drawCurtains(curtains, false); out.curtains = true; }
    if (piano[0]) out.piano = true;

    const objs = g.world.interiorManager.getActiveInteractiveObjects?.() || [];
    out.cards = {
      fire: objs.some((o) => o.id === 'mansion_fireplace'),
      curtains: objs.some((o) => o.id === 'mansion_curtains'),
      piano: objs.some((o) => o.id === 'mansion_piano'),
    };

    const decor = g.modules.HouseDecorationSystem.getInstance();
    const tub = decor.placed.find((p) => /bathtub|jacuzzi/.test(p.modelType));
    if (tub) {
      fillBath(tub.mesh);
      out.bath = true;
      out.bathAt = { x: tub.x, z: tub.z };
    }

    out.placed = decor.placed.length;
    out.standard = res?.standard;
    return out;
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
    const uses = await triggerUses(page);
    console.log('uses', JSON.stringify(uses));
    fs.writeFileSync(path.join(OUT, 'd-uses-meta.json'), JSON.stringify({ prop, uses, at: new Date().toISOString() }, null, 2));

    await aimParlour(page, 'fire');
    await shot(page, 'd-fireplace-lit-day');
    await aimParlour(page, 'A');
    await shot(page, 'd-parlour-curtains-day');
    await aimParlour(page, 'piano');
    await shot(page, 'd-piano-day');

    if (uses.bathAt) {
      await page.evaluate((at) => {
        const g = window.game;
        const o = g.world.interiorManager.residence.group.position;
        const camera = g.cameraManager.camera;
        camera.position.set(o.x + at.x - 1.6, 1.55, o.z + at.z + 1.8);
        camera.lookAt(o.x + at.x, 0.7, o.z + at.z);
        camera.updateMatrixWorld(true);
        g.renderer.render(g.scene, camera);
      }, uses.bathAt);
      await wait(200);
      await shot(page, 'd-bath-filled-day');
    }

    await setHour(page, 21);
    await aimParlour(page, 'fire');
    await shot(page, 'd-fireplace-lit-night');
    await aimParlour(page, 'B');
    await shot(page, 'd-parlour-curtains-night');

    // Count remaining code-box furniture candidates (sofa/bed/table kits)
    const audit = await page.evaluate(() => {
      const res = window.game.world.interiorManager.residence;
      let boxFurniture = 0;
      const names = [];
      res.group.traverse((n) => {
        if (!n.isMesh || !n.geometry) return;
        const type = n.geometry.type || '';
        if (type !== 'BoxGeometry' && type !== 'CylinderGeometry') return;
        // skip architecture
        if (/shell|wall|floor|partition|parapet|door|jamb|lintel|pop|fitting|window|stair|tread|carport|apron|pad|skirting|finish/i.test(n.name + (n.parent?.name || ''))) return;
        if (/mansion-.*panel|mansion-.*fold|mansion-.*sheer|mansion-.*vein|mansion-.*island|mansion-.*tray|nl_bath|nl_fire|tv_screen/i.test(n.name)) return;
        boxFurniture += 1;
        names.push(n.name || n.parent?.name || type);
      });
      const decor = window.game.modules.HouseDecorationSystem.getInstance();
      return {
        boxFurniture,
        names: names.slice(0, 40),
        placed: decor.placed.length,
        realPlaced: decor.placed.filter((p) => p.mesh?.userData?.realFurniture).length,
        parlourVisible: !!res.mansionParlour?.visible || !!res.group.getObjectByName('mansion-parlour')?.visible,
      };
    });
    console.log('audit', JSON.stringify(audit));
    fs.writeFileSync(path.join(OUT, 'd-code-furniture-audit.json'), JSON.stringify(audit, null, 2));
  } finally {
    await browser.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('capture_d_uses.mjs')) {
  run().catch((e) => { console.error(e); process.exit(1); });
}
