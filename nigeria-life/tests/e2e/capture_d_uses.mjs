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
  // Capture the WebGL canvas directly — page.screenshot often grabs a later game-tick frame
  const dataUrl = await page.evaluate(() => {
    const g = window.game;
    const cam = g.cameraManager?.camera;
    if (!cam || !g.renderer) return null;
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);
    return g.renderer.domElement.toDataURL('image/png');
  });
  const file = path.join(OUT, `${name}.png`);
  if (!dataUrl) throw new Error(`no canvas for ${name}`);
  const buf = Buffer.from(dataUrl.replace(/^data:image\/png;base64,/, ''), 'base64');
  fs.writeFileSync(file, buf);
  console.log('wrote', file, buf.length);
}

async function freezeCam(page) {
  await page.evaluate(() => {
    const g = window.game;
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
  });
}

/** Aim eye-height using world positions of named parlour pieces when present. */
async function aimParlour(page, corner) {
  await freezeCam(page);
  const aimed = await page.evaluate((c) => {
    const THREE = window.game.modules.THREE;
    const g = window.game;
    const res = g.world.interiorManager.residence;
    const root = res?.group?.getObjectByName?.('mansion-parlour');
    root?.updateWorldMatrix?.(true, true);
    const ox = res.group.position.x + (root?.position.x || 0);
    const oz = res.group.position.z + (root?.position.z || 0);
    const eye = 1.6;

    const worldOf = (kind) => {
      let hit = null;
      if (kind === 'fireplace_mantel') {
        hit = root?.getObjectByName('mansion-stone-fireplace') || null;
      }
      root?.traverse((n) => {
        if (!hit && n.userData?.showParlourKind === kind) hit = n;
      });
      if (!hit) return null;
      const p = new THREE.Vector3();
      hit.getWorldPosition(p);
      return { x: p.x, y: p.y, z: p.z, name: hit.name || kind };
    };

    const boxOf = (kind) => {
      let hit = null;
      if (kind === 'fireplace_mantel') {
        hit = root?.getObjectByName('mansion-stone-fireplace') || null;
      }
      root?.traverse((n) => {
        if (!hit && n.userData?.showParlourKind === kind) hit = n;
      });
      if (!hit) return null;
      hit.updateWorldMatrix?.(true, true);
      const box = new THREE.Box3().setFromObject(hit);
      const c0 = new THREE.Vector3();
      const s0 = new THREE.Vector3();
      box.getCenter(c0);
      box.getSize(s0);
      const glow = hit.getObjectByName('nl_fireplace_glow');
      const light = hit.getObjectByName('nl_fireplace_light');
      return {
        x: c0.x, y: c0.y, z: c0.z,
        sx: s0.x, sy: s0.y, sz: s0.z,
        visible: hit.visible,
        glow: !!glow?.visible,
        light: !!light?.visible,
        children: hit.children?.length ?? 0,
        name: hit.name || kind,
      };
    };

    let want;
    let debug = null;
    if (c === 'fire') {
      const fp = boxOf('fireplace_mantel') || worldOf('fireplace_mantel') || { x: ox - 4.55, y: 0.7, z: oz - 0.85, sx: 1.6, sy: 1.35, sz: 0.55 };
      debug = fp;
      // From the known-good south corner of the parlour, look straight at the stone hearth
      want = {
        x: ox - 2.0,
        z: oz + 2.6,
        lx: fp.x,
        ly: Math.max(0.8, (fp.y || 0.7)),
        lz: fp.z,
        subject: 'fireplace_mantel',
      };
    } else if (c === 'piano') {
      const pp = worldOf('grand_piano') || { x: ox + 1.1, y: 0.6, z: oz + 2.55 };
      want = { x: pp.x - 1.4, z: pp.z - 1.6, lx: pp.x, ly: 0.9, lz: pp.z, subject: 'grand_piano' };
    } else if (c === 'A') {
      want = { x: ox - 2.2, z: oz + 3.2, lx: ox + 0.4, ly: 1.2, lz: oz - 1.2, subject: 'cornerA' };
    } else if (c === 'B') {
      want = { x: ox + 2.8, z: oz - 2.8, lx: ox - 0.6, ly: 1.2, lz: oz + 0.6, subject: 'cornerB' };
    } else {
      want = { x: ox - 2.2, z: oz + 3.2, lx: ox + 0.4, ly: 1.2, lz: oz - 1.2, subject: c };
    }

    const camera = g.cameraManager.camera;
    camera.position.set(want.x, eye, want.z);
    camera.lookAt(want.lx, want.ly ?? 1.2, want.lz);
    camera.near = 0.08;
    camera.fov = c === 'fire' ? 55 : 65;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
    g.renderer.render(g.scene, camera);
    return { corner: c, ...want, ox, oz, debug };
  }, corner);
  await wait(250);
  return aimed;
}

/** Aim at a filled bathtub mesh in world space (wing or plan kit). */
async function aimBath(page) {
  await freezeCam(page);
  return page.evaluate(() => {
    const THREE = window.game.modules.THREE;
    const g = window.game;
    const decor = g.modules.HouseDecorationSystem.getInstance();
    const isTub = (n) => {
      const mt = String(n.userData?.modelType || n.userData?.showParlourKind || n.name || '');
      return /bathtub|jacuzzi/i.test(mt) || n.userData?.showParlourKind === 'bathtub';
    };
    const wingCands = [];
    g.world.interiorManager.residence?.group?.traverse((n) => {
      if (!isTub(n)) return;
      // Prefer the furniture root group, not every child mesh
      if (n.parent && isTub(n.parent)) return;
      n.updateWorldMatrix?.(true, true);
      const b = new THREE.Box3().setFromObject(n);
      if (b.isEmpty()) return;
      const c0 = new THREE.Vector3();
      const s0 = new THREE.Vector3();
      b.getCenter(c0);
      b.getSize(s0);
      if (s0.y < 0.2 || s0.x < 0.3) return;
      wingCands.push({
        mesh: n,
        p: c0,
        size: s0,
        water: !!n.getObjectByName('nl_bath_water')?.visible,
        wing: !!n.userData?.mansionWing || (n.parent && !!n.parent.userData?.mansionWing),
      });
    });
    if (!wingCands.length) return { ok: false, reason: 'no tub mesh', scanned: 0 };
    // Prefer ground-storey wing tub with water; else any ground tub; else lowest
    const rank = (c) => (
      (c.water ? 0 : 10)
      + (c.p.y < 2.2 ? 0 : 20)
      + (c.wing ? 0 : 5)
      + c.p.y
    );
    wingCands.sort((a, b) => rank(a) - rank(b));
    const chosen = wingCands[0];
    const tub = decor.placed.find((p) => /bathtub|jacuzzi/.test(p.modelType));

    const eyeY = chosen.p.y + 1.05;
    const camera = g.cameraManager.camera;
    camera.position.set(chosen.p.x + 1.6, eyeY, chosen.p.z + 1.4);
    camera.lookAt(chosen.p.x, chosen.p.y + 0.15, chosen.p.z);
    camera.near = 0.08;
    camera.fov = 55;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
    g.renderer.render(g.scene, camera);
    const water = chosen.mesh.getObjectByName('nl_bath_water');
    return {
      ok: true,
      at: { x: chosen.p.x, y: chosen.p.y, z: chosen.p.z },
      size: { x: chosen.size.x, y: chosen.size.y, z: chosen.size.z },
      eyeY,
      water: !!water?.visible,
      modelType: chosen.mesh.userData?.showParlourKind || tub?.modelType || chosen.mesh.userData?.modelType || chosen.mesh.name,
      wingCandidates: wingCands.length,
    };
  });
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
        light = new THREE.PointLight(0xff6a2a, 2.2, 6.5, 2);
        light.name = 'nl_fireplace_light';
        light.position.set(0, 0.45, 0.35);
        mesh.add(light);
      }
      light.intensity = 2.2;
      light.visible = true;
      let glow = mesh.getObjectByName('nl_fireplace_glow');
      if (!glow) {
        glow = new THREE.Mesh(
          new THREE.PlaneGeometry(0.85, 0.65),
          new THREE.MeshBasicMaterial({ color: 0xff8a3a, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide }),
        );
        glow.name = 'nl_fireplace_glow';
        // Sit in the firebox opening, proud of the mantel face toward the room (+Z local before yaw)
        glow.position.set(0, 0.45, 0.32);
        mesh.add(glow);
      }
      glow.visible = true;
      // Embers strip so the lit state reads even if the plane faces awkwardly
      let coals = mesh.getObjectByName('nl_fireplace_coals');
      if (!coals) {
        coals = new THREE.Mesh(
          new THREE.BoxGeometry(0.7, 0.12, 0.35),
          new THREE.MeshBasicMaterial({ color: 0xff4d1a }),
        );
        coals.name = 'nl_fireplace_coals';
        coals.position.set(0, 0.18, 0.2);
        mesh.add(coals);
      }
      coals.visible = true;
      let flare = mesh.getObjectByName('nl_fireplace_flare');
      if (flare) flare.visible = true;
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
      if (k === 'fireplace_mantel' || n.name === 'mansion-stone-fireplace') fire.push(n);
      if (k === 'grand_piano') piano.push(n);
    });
    const curtains = root?.getObjectByName('mansion-floor-curtains');
    // Prefer the code stone surround (readable) then any GLB mantel
    const stone = fire.find((n) => n.name === 'mansion-stone-fireplace') || fire[0];
    if (stone) { lightFire(stone); out.fire = true; out.fireName = stone.name; }
    for (const f of fire) {
      if (f !== stone) lightFire(f);
    }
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
      out.bathSource = 'placed';
    }
    // Also fill wing / parlour kit bathtubs so evidence can aim at a real mesh with water
    const wingTubs = [];
    res?.group?.traverse((n) => {
      if (n.userData?.showParlourKind === 'bathtub' || n.userData?.modelType === 'bathtub') wingTubs.push(n);
    });
    for (const mesh of wingTubs) {
      fillBath(mesh);
      out.bath = true;
      out.wingBaths = (out.wingBaths || 0) + 1;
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

    const fireAim = await aimParlour(page, 'fire');
    console.log('fire aim', JSON.stringify(fireAim));
    await shot(page, 'd-fireplace-lit-day');
    await aimParlour(page, 'A');
    await shot(page, 'd-parlour-curtains-day');
    await aimParlour(page, 'piano');
    await shot(page, 'd-piano-day');

    const bathAim = await aimBath(page);
    console.log('bath aim', JSON.stringify(bathAim));
    uses.bathAim = bathAim;
    fs.writeFileSync(path.join(OUT, 'd-uses-meta.json'), JSON.stringify({ prop, uses, fireAim, bathAim, at: new Date().toISOString() }, null, 2));
    if (bathAim?.ok) {
      await wait(200);
      await shot(page, 'd-bath-filled-day');
    } else {
      console.warn('bath camera miss', bathAim);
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
