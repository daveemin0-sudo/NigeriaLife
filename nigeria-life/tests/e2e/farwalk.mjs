// People further off than the nearest few: they really step (the baked frames are different poses, each foot in turn),
// their feet keep pace with how fast they move, and they are in the same clothes as when they were close.
import { open, newPlayer, closeDialogs, wait } from './lib.mjs';

export async function run(browser, check) {
  const ctx = await newPlayer(browser);
  const { page } = await open(ctx, { w: 1366, h: 768 });
  await closeDialogs(page);
  await page.evaluate(() => window.game.world.skyEnvironment.setHour(12));
  await wait(5000);

  const legs = await page.evaluate(async () => {
    const g = window.game, baked = g.world.cityPopulation.baked, THREE = g.modules.THREE;
    const look = { gender: 'male', outfit: 'casual_tee', outfitColor: 0x2563eb, bottom: 'jeans', trousersColor: 0x1e3a5f, shoes: 'sneakers' };
    // Eight moments of one stride, as the graphics chip is given them
    baked.begin();
    for (let f = 0; f < 8; f++) baked.draw(1, look, 'farwalk-test', 0, -100, 0, 0, 1, 'walk', (f + 0.5) / 8);
    baked.end();
    const b = [...baked.batches.values()].find((q) => q.count === 8);
    const moments = new Set([...Array(8).keys()].map((i) => `${b.pose.getX(i)}|${b.pose.getZ(i).toFixed(2)}`)).size;
    // The same walk on a skeleton: where the feet and the head go
    const who = await g.modules.SkinnedCharacterApi.loadPerson('male');
    who.play('walk', 0);
    who.update(0.001);
    const bone = (n) => who.root.getObjectByName(n), v = new THREE.Vector3();
    const a = [], c = [], tops = [];
    for (let f = 0; f < 24; f++) {
      who.update(0.05);
      who.root.updateMatrixWorld(true);
      a.push(bone('foot_l').getWorldPosition(v).z);
      c.push(bone('foot_r').getWorldPosition(v).z);
      tops.push(bone('Head').getWorldPosition(v).y);
    }
    who.dispose();
    const mean = (q) => q.reduce((s, x) => s + x, 0) / q.length;
    const [ma, mc] = [mean(a), mean(c)];
    const cov = a.reduce((s, x, i) => s + (x - ma) * (c[i] - mc), 0);
    const spread = (q, m) => Math.sqrt(q.reduce((s, x) => s + (x - m) ** 2, 0));
    return { moments, swingA: +(Math.max(...a) - Math.min(...a)).toFixed(3), swingB: +(Math.max(...c) - Math.min(...c)).toFixed(3), together: +(cov / (spread(a, ma) * spread(c, mc))).toFixed(2), headBob: +(Math.max(...tops) - Math.min(...tops)).toFixed(3) };
  });
  check('farwalk: the far figures really step: a pose of their own at every moment, each foot swinging, the two in opposite time', legs.moments === 8 && legs.swingA > 0.25 && legs.swingB > 0.25 && legs.together < -0.5 && legs.headBob < 0.12, legs);

  const pace = await page.evaluate(async () => {
    const crowd = window.game.world.cityPopulation, baked = crowd.baked, was = baked.draw, seen = new Map();
    baked.draw = function (id, look, key, x, y, z, yaw, scale, mode, cycle) {
      if (mode === 'walk') { const r = seen.get(id) ?? { x0: x, z0: z, c0: cycle, moved: 0, x, z, c: cycle, jumps: 0, scale }; const step = Math.hypot(x - r.x, z - r.z); if (step > 1) r.jumps++; r.moved += step; r.x = x; r.z = z; r.c = cycle; seen.set(id, r); }
      return was.call(this, id, look, key, x, y, z, yaw, scale, mode, cycle);
    };
    // (stepped by hand: how fast this machine draws is not what is asked)
    const at = window.game.player.position;
    for (let i = 0; i < 100; i++) crowd.update(0.05, at, null);
    baked.draw = was;
    const per = [...seen.values()].filter((r) => !r.jumps && r.moved > 1.5 && r.c > r.c0).map((r) => r.moved / (r.c - r.c0) / r.scale).sort((u, v) => u - v);
    return { walkers: per.length, median: per.length ? +per[per.length >> 1].toFixed(2) : null };
  });
  check('farwalk: a far walker takes one full stride for each 1.0 to 1.45 m walked, so the feet do not skate', pace.walkers >= 3 && pace.median >= 1 && pace.median <= 1.45, pace);

  const clothes = await page.evaluate(() => {
    const crowd = window.game.world.cityPopulation, baked = crowd.baked, THREE = window.game.modules.THREE;
    const far = (name, look) => {
      baked.begin();
      baked.draw(2, look, `farwalk-${name}`, 0, -100, 0, 0, 1, 'idle', 0);
      baked.end();
      return baked.cast.get(`farwalk-${name}`);
    };
    const buba = far('buba', { gender: 'female', outfit: 'buba', outfitColor: 0x1e3a8a, bottom: 'iro', trousersColor: 0x0d9488, shoes: 'sandals' });
    const peplum = far('peplum', { gender: 'female', outfit: 'peplum_top', outfitColor: 0xdb2777, bottom: 'pencil_skirt', trousersColor: 0xdb2777, shoes: 'heels' });
    const plain = far('plain', { gender: 'female', outfit: 'casual_blouse', outfitColor: 0x0d9488, bottom: 'chinos', trousersColor: 0x111827, shoes: 'heels' });
    const print = far('print', { gender: 'female', outfit: 'casual_blouse', outfitColor: 0x0d9488, bottom: 'chinos', trousersColor: 0x111827, shoes: 'heels', styles: { top: { colour: '#0d9488', pattern: { kind: 'ankara', colour2: '#f8fafc', colour3: '#facc15' } } } });
    const hue = (c) => c.getHSL({}).h;
    const base = new THREE.Color(0x0d9488);
    return { buba: buba.body, peplum: peplum.body, plainPrint: plain.print, plainHue: Math.abs(hue(plain.top) - hue(base)), print: print.print, second: print.second.equals(new THREE.Color('#f8fafc')) };
  });
  check('farwalk: a buba is a gown and a peplum a fitted suit far off too, and a print keeps its pattern and its colours', clothes.buba === 'f_gown' && ['f_skirtsuit', 'f_party'].includes(clothes.peplum) && !clothes.plainPrint && clothes.plainHue < 0.05 && clothes.print > 0 && clothes.second, clothes);
}
