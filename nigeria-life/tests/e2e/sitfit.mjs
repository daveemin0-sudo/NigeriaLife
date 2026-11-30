// How people sit: everyone sat in a place, and every seat the player is offered, is on a seat that is
// there, at its height, the back not through the chair's, the shins not in its front.
import { open, newPlayer, closeDialogs } from './lib.mjs';

export async function run(browser, check) {
  const ctx = await newPlayer(browser);
  const { page, log } = await open(ctx);
  await closeDialogs(page);
  const res = await page.evaluate(() => {
    const bad = [];
    const n = { places: 0, sitters: 0, crowd: 0, offered: 0, stations: 0 };
    for (const p of window.game.world.interiorManager.places) {
      p.ensureBuilt?.();
      n.places++;
      const look = (kind, s, high) => {
        const f = p.fitSeat(s.x, s.z, s.yaw, 0.25);
        if (!f) { bad.push(`${p.spec.key} ${kind} ${s.x.toFixed(2)},${s.z.toFixed(2)}: no seat`); return; }
        const h = (d) => p.topAt(s.x + Math.sin(s.yaw) * d, s.z + Math.cos(s.yaw) * d);
        const why = [];
        if (Math.hypot(f.x - s.x, f.z - s.z) > 0.18) why.push('off it');
        if (s.top != null && Math.abs(f.top - s.top) > 0.07) why.push(`at ${s.top.toFixed(2)}, seat ${f.top.toFixed(2)}`);
        if (f.top > high || f.top < 0.38) why.push(`height ${f.top.toFixed(2)}`);
        const rear = Math.max(h(-0.1), h(-0.16));
        if (rear > f.top + 0.18 && rear < 1.0) why.push('back through it');
        if (Math.abs(h(0.3) - f.top) < 0.08) why.push('shins in it');
        if (why.length) bad.push(`${p.spec.key} ${kind} ${s.x.toFixed(2)},${s.z.toFixed(2)}: ${why.join(', ')}`);
      };
      for (const s of p.sitters) { n.sitters++; look('sitter', s, 0.7); }
      for (const c of p.crowds) for (const s of c.seated ?? []) if (s.y < 1) { n.crowd++; look('crowd', { x: s.x, z: s.z, yaw: s.yaw, top: s.y + 0.46 }, 0.8); }
      for (const s of p.offered) { n.offered++; const f = p.fitSeat(s.x, s.z, s.yaw, 0.2); look('offered', f ? { x: f.x, z: f.z, yaw: s.yaw, top: f.top } : s, 0.8); }
      for (const [, s] of p.seats) { n.stations++; look('station', { x: s.seat[0], z: s.seat[1], yaw: s.yaw }, 0.7); }
    }
    return { n, bad };
  });
  check('sitfit: everyone sat down, and every seat offered, is on a seat as it should be', res.n.sitters > 60 && res.n.offered > 250 && res.bad.length === 0, { ...res.n, bad: res.bad.slice(0, 14), more: Math.max(0, res.bad.length - 14) });

  // The body itself: at the middle of a 0.46 m seat, its underside is on the cushion and its back inside the chair's
  const body = await page.evaluate(async () => {
    const g = window.game;
    const T = g.modules.THREE;
    const out = {};
    for (const gender of ['male', 'female']) {
      const h = await g.modules.SkinnedCharacterApi.loadSkinnedCharacter(gender, { gender });
      g.scene.add(h.root);
      for (const arms of ['rest', 'eat']) {
        h.applyPose({ legs: 'sit', arms, height: 0.46 });
        for (let i = 0; i < 60; i++) h.update(1 / 30);
        h.root.updateMatrixWorld(true);
        const v = new T.Vector3();
        const pel = h.root.getObjectByName('pelvis').getWorldPosition(new T.Vector3());
        let rear = 9;
        h.root.traverse((m) => {
          if (!m.isSkinnedMesh || !m.visible || m.name.startsWith('LOD_')) return;
          for (let p = m.parent; p; p = p.parent) if (!p.visible) return;
          for (let i = 0; i < m.geometry.attributes.position.count; i += 2) {
            m.getVertexPosition(i, v);
            v.applyMatrix4(m.matrixWorld);
            if (Math.abs(v.x) < 0.18 && v.y > pel.y && v.y < pel.y + 0.5) rear = Math.min(rear, v.z);
          }
        });
        out[`${gender} ${arms}`] = { hips: +pel.y.toFixed(3), forward: +pel.z.toFixed(3), rear: +rear.toFixed(3) };
      }
      h.root.removeFromParent();
    }
    return out;
  });
  check("sitfit: the sitting body's hips are over the cushion and its back inside the chair's, resting or eating", Object.values(body).every((b) => b.hips > 0.46 && b.hips < 0.6 && Math.abs(b.forward) < 0.14 && b.rear > -0.23), body);
  check('sitfit: no errors in the page', log.errors.length === 0, log.errors.slice(0, 5));
  await ctx.close();
}
