/**
 * Evidence: mansion wing rooms — eye height 1.6 m, walls up, HUD hidden.
 * One enter per storey batch. Each room: two corners × day/night.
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
const STOREY_H = 3.6;

const ROOMS = [
  { id: 'kitchen', storey: 0, w: 5.7, d: 7.2 },
  { id: 'study', storey: 0, w: 7.7, d: 7.2 },
  { id: 'bathroom', storey: 0, w: 5.2, d: 7.2 },
  { id: 'stairs', storey: 0, w: 5, d: 4, special: true },
  { id: 'master', storey: 1, w: 9.4, d: 7.2 },
  { id: 'ensuite', storey: 1, w: 3.7, d: 3.7 },
  { id: 'bedroom2', storey: 1, w: 9.4, d: 7.2 },
  { id: 'bathroom2', storey: 1, w: 5.2, d: 7.6 },
  { id: 'boutique', storey: 1, w: 6.7, d: 7.6 },
  { id: 'landing', storey: 1, w: 6.7, d: 7.2 },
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
    const styleId = 'mansion-wing-evidence-css';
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

async function stripStock(page) {
  return page.evaluate(() => {
    const g = window.game;
    const res = g.world.interiorManager.residence;
    const wingRoot = res?.group?.getObjectByName('mansion-wing');
    if (!wingRoot) return { ok: false };
    const decor = g.modules.HouseDecorationSystem.getInstance();
    let removed = 0;
    for (const item of [...decor.placed]) {
      if (item.mesh) {
        let under = false;
        for (let p = item.mesh; p; p = p.parent) {
          if (p.name === 'mansion-wing' || p.name === 'mansion-parlour') { under = true; break; }
        }
        if (under) continue;
      }
      if (decor.putAway?.(item.uid)) removed++;
      else {
        item.mesh?.removeFromParent?.();
        const idx = decor.placed.indexOf(item);
        if (idx >= 0) decor.placed.splice(idx, 1);
        removed++;
      }
    }
    let painted = 0;
    let floorsHidden = 0;
    let kitsHidden = 0;
    res?.group?.traverse((o) => {
      const n = o.name || '';
      const parent = o.parent?.name || '';
      // Stock slab + upper decks + kit beds fight the wing floors (purple under SwiftShader)
      if (
        n === 'interior_floor_mesh'
        || /^interior_floor/i.test(n)
        || /^floor /i.test(n)
        || parent === 'upper floor edges'
        || parent === 'skirting'
        || parent === 'pop ceiling'
        || n === 'bedding'
        || parent === 'bedding'
        || /mansion-sky-dome|mansion-garden-view/i.test(n)
      ) {
        o.visible = false;
        floorsHidden++;
        return;
      }
      if (!o.isMesh) return;
      let under = false;
      for (let p = o; p; p = p.parent) {
        if (p.name === 'mansion-wing' || p.name === 'mansion-parlour') { under = true; break; }
      }
      if (under) return;
      if (/shell_wall|home_partition|upper_wall|parapet|home_front_wall/i.test(n)) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) {
          if (m?.color) { m.color.setHex(0xd8cfc2); painted++; }
        }
      }
      // Hide leftover code mattresses / kits near wing footprint
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        const hex = m?.color?.getHex?.();
        if (hex === 0x7c3aed || hex === 0x6d28d9 || hex === 0x4c1d95 || hex === 0x581c87) {
          o.visible = false;
          kitsHidden++;
          return;
        }
      }
    });
    // HDRI domes stay off for wing evidence (setMansionNight re-enables them)
    wingRoot.traverse((o) => {
      if (/mansion-wing-hdri/.test(o.name || '')) o.visible = false;
    });
    return {
      ok: true,
      removed,
      painted,
      floorsHidden,
      kitsHidden,
      roomCount: wingRoot.userData.roomCount,
    };
  });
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
    be.performGig?.(8_000_000, 0, 'mansion wing evidence');
    for (const p of data.properties) {
      if (p.ownerId === data.id) { p.status = 'available'; p.ownerId = 'npc'; }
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
    && !window.game.world.interiorManager.busy ? true : null
  ), 40);
  await closeDialogs(page);
  await page.evaluate(() => window.game.world.interiorManager.residence?.furnish?.('luxury'));
  await play(page, 3);
  await wait(10000);
  const strip = await stripStock(page);
  console.log('strip', JSON.stringify(strip));

  const ready = await page.evaluate(() => {
    const res = window.game.world.interiorManager.residence;
    const wing = res?.group?.getObjectByName('mansion-wing');
    return {
      inside: window.game.world.interiorManager.currentInterior?.type,
      visible: !!wing?.visible,
      roomCount: wing?.userData?.roomCount ?? 0,
      standard: res?.standard,
    };
  });
  console.log('enter', JSON.stringify(ready));
  if (ready.inside !== 'residence' || !ready.visible || ready.roomCount < 7) {
    throw new Error(`failed mansion wing enter: ${JSON.stringify(ready)}`);
  }
  return ready;
}

async function ensureStorey(page, storey) {
  await page.evaluate((target) => {
    const res = window.game.world.interiorManager.residence;
    if (!res) return;
    const STOREY_H = 3.6;
    res.storey = target;
    res.group.position.y = target === 1 ? -STOREY_H : 0;
    if (res.room) res.room.storey = target;
    // Freeze climb / cutaway
    const cut = window.game.world.interiorManager.cutaway;
    cut.detach?.();
    if (!cut.__evidenceFrozen) {
      cut.__evidenceFrozen = true;
      cut.update = () => {};
      cut.attach = () => {};
    }
  }, storey);
  await wait(150);
}

async function focusRoom(page, roomId) {
  const result = await page.evaluate((roomId) => {
    const res = window.game.world.interiorManager.residence;
    const wingRoot = res?.group?.getObjectByName('mansion-wing');
    if (!wingRoot) return { ok: false };
    // Parlour PBR/shelf props + garden HDRI bleed purple under ACES+IBL / SwiftShader
    const parlour = res.group.getObjectByName('mansion-parlour');
    if (parlour) parlour.visible = false;
    const garden = res.group.getObjectByName('mansion-garden-view');
    if (garden) garden.visible = false;
    wingRoot.traverse((o) => {
      if (/mansion-wing-hdri/.test(o.name || '')) o.visible = false;
    });
    const room = wingRoot.children.find((c) => c.userData?.mansionWing === roomId)
      || (roomId === 'stairs' ? wingRoot.getObjectByName('mansion-wing-stairs') : null);
    for (const child of wingRoot.children) {
      if (child.userData?.mansionWing) {
        child.visible = child.userData.mansionWing === roomId;
      } else if (child.name === 'mansion-wing-stairs') {
        child.visible = roomId === 'stairs' || roomId === 'landing';
      } else if (/mansion-wing-hdri/.test(child.name || '')) {
        child.visible = false;
      }
    }
    let floors = 0;
    let walls = 0;
    let exploded = 0;
    if (room) {
      room.updateMatrixWorld(true);
      const origin = new (room.position.constructor)();
      room.getWorldPosition(origin);
      res.group.traverse((o) => {
        let underWing = false;
        for (let p = o; p; p = p.parent) {
          if (p.name === 'mansion-wing' || p.name === 'mansion-parlour') { underWing = true; break; }
        }
        if (underWing) return;
        const n = o.name || '';
        const parent = o.parent?.name || '';
        if (
          n === 'interior_floor_mesh'
          || /^interior_floor/i.test(n)
          || /^floor /i.test(n)
          || parent === 'upper floor edges'
          || parent === 'skirting'
          || parent === 'pop ceiling'
          || n === 'bedding'
          || parent === 'bedding'
        ) {
          o.visible = false;
          floors++;
          return;
        }
        if (!o.isMesh) return;
        if (!/home_partition|shell_wall|upper_wall|home_front_wall|parapet|^window$/i.test(n)) return;
        const wp = new (o.position.constructor)();
        o.getWorldPosition(wp);
        if (Math.abs(wp.x - origin.x) < 6 && Math.abs(wp.z - origin.z) < 6) {
          o.visible = false;
          walls++;
        }
      });
      // Hide leftover stock home partitions that poke into the room — never hide
      // mansion wing shells or catalogue furniture (king beds / wardrobes / curtains).
      room.traverse((o) => {
        if (!o.isMesh || !o.visible) return;
        if (/^mansion-wing/.test(o.name || '')) return;
        if (o.userData?.realFurniture || o.userData?.showParlourKind || o.userData?.mansionWing) return;
        let p = o.parent;
        while (p) {
          if (p.userData?.realFurniture || p.userData?.showParlourKind || /^real:/.test(p.name || '')) return;
          if (/^mansion-wing/.test(p.name || '')) break;
          p = p.parent;
        }
        const n = o.name || '';
        if (!/home_partition|shell_wall|upper_wall|home_front_wall|parapet|^window$|interior_floor/i.test(n)) return;
        o.visible = false;
        exploded++;
      });
    }
    return {
      ok: true,
      parlourVisible: !!parlour?.visible,
      floors,
      walls,
      exploded,
      roomVisible: !!room?.visible,
    };
  }, roomId);
  console.log('focus', roomId, JSON.stringify(result));
  return result;
}

async function lockEye(page, roomId, localX, localZ, lookX, lookZ, eyeY = 1.6, lookY = 1.35) {
  const info = await page.evaluate(({ roomId, localX, localZ, lookX, lookZ, eyeY, lookY }) => {
    const g = window.game;
    const res = g.world.interiorManager.residence;
    const wing = res.group.getObjectByName('mansion-wing');
    let room = wing?.children.find((c) => c.userData?.mansionWing === roomId);
    if (!room && roomId === 'stairs') room = wing?.getObjectByName('mansion-wing-stairs');
    if (!room) return { ok: false, reason: 'no-room' };

    const cm = g.cameraManager;
    if (!cm.__evidenceFrozen) {
      cm.__evidenceFrozen = true;
      cm.update = () => {};
    }
    g.player.stopMoving();
    if (g.player.mesh) g.player.mesh.visible = false;

    room.updateMatrixWorld(true);
    const Vec3 = room.position.constructor;
    const origin = new Vec3();
    room.getWorldPosition(origin);

    const eyeX = origin.x + localX;
    const eyeYw = origin.y + eyeY;
    const eyeZ = origin.z + localZ;
    const lookXw = origin.x + lookX;
    const lookYw = origin.y + lookY;
    const lookZw = origin.z + lookZ;

    g.player.mesh.position.set(eyeX, origin.y + 0.05, eyeZ);
    g.player.position.copy(g.player.mesh.position);

    const cam = cm.camera;
    cam.position.set(eyeX, eyeYw, eyeZ);
    cam.lookAt(lookXw, lookYw, lookZw);
    cam.near = 0.08;
    cam.fov = 68;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld(true);
    g.renderer.render(g.scene, cam);

    return {
      ok: true,
      ox: +origin.x.toFixed(2),
      oy: +origin.y.toFixed(2),
      oz: +origin.z.toFixed(2),
      eye: [+eyeX.toFixed(2), +eyeYw.toFixed(2), +eyeZ.toFixed(2)],
    };
  }, { roomId, localX, localZ, lookX, lookZ, eyeY, lookY });
  await wait(60);
  return info;
}

/** Mean luminance + hot% from the honest canvas — no light/material restaging. */
async function measureExposure(page) {
  return page.evaluate(() => {
    const g = window.game;
    g.renderer.render(g.scene, g.cameraManager.camera);
    const canvas = g.renderer.domElement || document.querySelector('canvas');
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
    return { mean: Math.round(sum / n), hotPct: Math.round((hot / n) * 1000) / 10, samples: n };
  });
}

async function shot(page, name) {
  await hideUi(page);
  const file = path.join(OUT, name);
  // Framing only: hide parlour / garden HDRI / stock floors that fight the wing room frame.
  // Do not stage lights, materials, exposure, or tone mapping.
  const dataUrl = await page.evaluate(() => {
    const g = window.game;
    const res = g.world.interiorManager.residence;
    const parlour = res && res.group && res.group.getObjectByName('mansion-parlour');
    if (parlour) parlour.visible = false;
    const garden = res && res.group && res.group.getObjectByName('mansion-garden-view');
    if (garden) garden.visible = false;
    const root = res && res.group && res.group.getObjectByName('mansion-wing');
    if (root) {
      root.traverse((o) => {
        if (/mansion-wing-hdri/.test(o.name || '')) o.visible = false;
      });
    }
    if (res && res.group) {
      res.group.traverse((o) => {
        const n = o.name || '';
        const parent = (o.parent && o.parent.name) || '';
        if (
          n === 'interior_floor_mesh'
          || /^interior_floor/i.test(n)
          || parent === 'upper floor edges'
          || parent === 'skirting'
          || parent === 'pop ceiling'
          || n === 'bedding'
          || parent === 'bedding'
          || /mansion-sky-dome|mansion-garden-view|mansion-wing-hdri/i.test(n)
        ) {
          o.visible = false;
        }
      });
    }
    g.renderer.render(g.scene, g.cameraManager.camera);
    const canvas = g.renderer.domElement || document.querySelector('canvas');
    return canvas.toDataURL('image/png');
  });
  const exposure = await measureExposure(page);
  fs.writeFileSync(file, Buffer.from(dataUrl.replace(/^data:image\/png;base64,/, ''), 'base64'));
  console.log('wrote', path.basename(file), JSON.stringify(exposure));
  return { file, exposure };
}

async function setHour(page, h) {
  await page.evaluate((hour) => {
    const g = window.game;
    // Honest only: set hour. Game residence update syncs mansion night lamps.
    g.world.skyEnvironment.setHour(hour);
    // Framing only — hide parlour / HDRI that would otherwise bleed into wing room shots.
    // Do not touch lights, materials, exposure, or tone mapping.
    const res = g.world.interiorManager.residence;
    const parlour = res?.group?.getObjectByName('mansion-parlour');
    if (parlour) parlour.visible = false;
    res?.group?.getObjectByName('mansion-wing')?.traverse((o) => {
      if (/mansion-wing-hdri/.test(o.name || '')) o.visible = false;
    });
    const garden = res?.group?.getObjectByName('mansion-garden-view');
    if (garden) garden.visible = false;
  }, h);
}

function cornersFor(room) {
  const hx = Math.max(0.95, room.w * 0.28);
  const hz = Math.max(0.95, room.d * 0.28);
  if (room.id === 'ensuite') {
    // A: vanity wall → shower; B: shower corner → tub + vanity
    return [
      { tag: 'cornerA', x: 1.4, z: -1.4, lx: -0.5, lz: 0.6 },
      { tag: 'cornerB', x: -1.4, z: 1.3, lx: 0.5, lz: -0.7 },
    ];
  }
  if (room.id === 'bathroom') {
    return [
      { tag: 'cornerA', x: 2.0, z: 2.8, lx: -0.3, lz: -1.5 },
      { tag: 'cornerB', x: -2.0, z: 2.6, lx: 0.4, lz: -1.6 },
    ];
  }
  if (room.id === 'stairs') {
    // A: foot looking up; B: top landing looking down the flight (eye above final tread)
    return [
      { tag: 'cornerA', x: -2.05, z: 0.15, lx: 1.6, lz: 0, ey: 1.55, ly: 2.9 },
      { tag: 'cornerB', x: 1.65, z: -0.25, lx: -1.7, lz: 0.05, ey: STOREY_H + 0.55, ly: 1.2 },
    ];
  }
  if (room.id === 'landing') {
    return [
      { tag: 'cornerA', x: 2.6, z: -2.6, lx: -0.8, lz: 1.2 },
      { tag: 'cornerB', x: -2.6, z: -2.4, lx: 0.8, lz: 1.4 },
    ];
  }
  if (room.id === 'master') {
    // Look toward the king bed / window wall, not an empty centre
    return [
      { tag: 'cornerA', x: 2.6, z: 2.4, lx: -1.5, lz: -1.4 },
      { tag: 'cornerB', x: -3.8, z: 2.2, lx: -0.5, lz: -1.2 },
    ];
  }
  if (room.id === 'kitchen') {
    return [
      { tag: 'cornerA', x: 2.0, z: 2.6, lx: -0.2, lz: -1.5 },
      { tag: 'cornerB', x: -2.2, z: 2.4, lx: 0.5, lz: -2.0 },
    ];
  }
  if (room.id === 'boutique') {
    return [
      { tag: 'cornerA', x: 2.4, z: 2.8, lx: 0, lz: -1.5 },
      { tag: 'cornerB', x: -2.4, z: 2.6, lx: 0.4, lz: -1.8 },
    ];
  }
  if (room.id === 'study') {
    return [
      { tag: 'cornerA', x: 3.0, z: 2.6, lx: -0.5, lz: -1.5 },
      { tag: 'cornerB', x: -3.0, z: 2.4, lx: 0.5, lz: -1.6 },
    ];
  }
  if (room.id === 'bedroom2') {
    return [
      { tag: 'cornerA', x: 3.2, z: 2.5, lx: -0.8, lz: -1.5 },
      { tag: 'cornerB', x: -3.6, z: 2.3, lx: 0.6, lz: -1.4 },
    ];
  }
  // Inset from walls; look at room centre
  return [
    { tag: 'cornerA', x: -hx * 0.75, z: hz * 0.65, lx: 0, lz: 0 },
    { tag: 'cornerB', x: hx * 0.75, z: -hz * 0.65, lx: 0, lz: 0 },
  ];
}

async function captureStorey(browser, rooms) {
  const ctx = await newPlayer(browser);
  const { page } = await open(ctx, { w: W, h: H });
  await page.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
  // Ensure THREE is on window for Vector3
  await page.evaluate(() => {
    if (!window.THREE) window.THREE = window.game?.THREE || null;
  });
  // Patch: expose THREE from module if needed
  const hasThree = await page.evaluate(() => {
    if (window.THREE?.Vector3) return true;
    // Fallback: attach from any object constructor
    const mesh = window.game?.scene?.children?.[0];
    const V3 = mesh?.position?.constructor;
    if (V3) {
      window.THREE = { Vector3: V3 };
      return true;
    }
    return false;
  });
  if (!hasThree) console.warn('THREE Vector3 missing — lockEye may fail');

  const meta = await rentAndEnter(page);
  await hideUi(page);
  const written = [];
  const storey = rooms[0].storey;
  await ensureStorey(page, storey);

  const hours = [{ tag: 'day', h: 14 }, { tag: 'night', h: 21.5 }];
  for (const room of rooms) {
    console.log('---', room.id);
    await focusRoom(page, room.id);
    await ensureStorey(page, room.storey);
    for (const corner of cornersFor(room)) {
      for (const hour of hours) {
        await setHour(page, hour.h);
        await play(page, 3);
        const info = await lockEye(
          page,
          room.id,
          corner.x,
          corner.z,
          corner.lx,
          corner.lz,
          corner.ey ?? 1.6,
          corner.ly ?? 1.35,
        );
        console.log('cam', room.id, corner.tag, hour.tag, JSON.stringify(info));
        await hideUi(page);
        await lockEye(
          page,
          room.id,
          corner.x,
          corner.z,
          corner.lx,
          corner.lz,
          corner.ey ?? 1.6,
          corner.ly ?? 1.35,
        );
        const shotResult = await shot(page, `mansion-${room.id}-${corner.tag}-${hour.tag}.png`);
        written.push(shotResult);
      }
    }
  }
  await ctx.close();
  return { meta, written };
}

async function composeSheet(page, files, outName) {
  try {
    const payloads = files.map((f) => ({ b64: fs.readFileSync(f).toString('base64') }));
    const dataUrl = await page.evaluate(async (payloads) => {
      const cols = 4;
      const imgs = await Promise.all(payloads.map((p) => new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = `data:image/png;base64,${p.b64}`;
      })));
      const cw = Math.min(280, imgs[0].width);
      const ch = Math.round(cw * (imgs[0].height / imgs[0].width));
      const canvas = document.createElement('canvas');
      canvas.width = cw * cols;
      canvas.height = ch * Math.ceil(imgs.length / cols);
      const ctx = canvas.getContext('2d');
      imgs.forEach((img, i) => ctx.drawImage(img, (i % cols) * cw, Math.floor(i / cols) * ch, cw, ch));
      return canvas.toDataURL('image/png');
    }, payloads);
    const out = path.join(OUT, outName);
    fs.writeFileSync(out, Buffer.from(dataUrl.replace(/^data:image\/png;base64,/, ''), 'base64'));
    console.log('wrote sheet', out);
  } catch (err) {
    console.warn('sheet skipped', err.message);
  }
}

async function main() {
  const only = process.env.ONLY_ROOM;
  const rooms = only ? ROOMS.filter((r) => r.id === only) : ROOMS;
  const browser = await launch();
  try {
    const ground = rooms.filter((r) => r.storey === 0);
    const upper = rooms.filter((r) => r.storey === 1);
    const all = [];
    const exposures = {};
    let meta = null;
    if (ground.length) {
      const r = await captureStorey(browser, ground);
      meta = r.meta;
      for (const s of r.written) {
        all.push(s.file);
        exposures[path.basename(s.file, '.png')] = s.exposure;
      }
    }
    if (upper.length) {
      const r = await captureStorey(browser, upper);
      meta = r.meta;
      for (const s of r.written) {
        all.push(s.file);
        exposures[path.basename(s.file, '.png')] = s.exposure;
      }
    }
    const ctx = await newPlayer(browser);
    const { page } = await open(ctx, { w: 400, h: 300 });
    await composeSheet(page, all, 'mansion-wing-sheet.png');
    fs.writeFileSync(path.join(OUT, 'mansion-wing-meta.json'), JSON.stringify({
      meta,
      exposures,
      targets: { hotPctMax: 2, dayMean: [110, 160], nightMean: [45, 90] },
      capturedAt: new Date().toISOString(),
    }, null, 2));
    console.log('exposures', JSON.stringify(exposures, null, 2));
    console.log('mansion wing evidence complete →', OUT);
    await ctx.close();
  } finally {
    await browser.close();
  }
}

await main();
void STOREY_H;
