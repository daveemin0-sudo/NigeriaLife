// The places along the expressway are sketched at startup (their walls, door, card and name) and
// drawn as the player comes near, or in idle time (Roadside.ts). Nobody ever sees one undrawn: driven
// the whole length of the road, every place in view is drawn. Drawn, each keeps exactly the walls it
// was sketched with, and every place ends up drawn.
import { open, newPlayer, closeDialogs } from './lib.mjs';

/** Every place group that is in view (visible) but has nothing drawn in it */
const undrawnInView = () => {
  const r = window.game.world.expressway.roadside;
  const bad = [];
  for (const group of r.group.children) {
    if (!group.visible || group.name === 'Jets and yachts') continue;
    let drawn = 0;
    // Anything drawn but the see-through box that only marks where to tap
    group.traverse((o) => { if (o.isMesh && !(o.material?.transparent && o.material.opacity === 0)) drawn += 1; });
    if (!drawn) bad.push(group.name);
  }
  return bad;
};

export async function run(browser, check) {
  const ctx = await newPlayer(browser);
  const { page, log } = await open(ctx);
  await closeDialogs(page);

  const start = await page.evaluate(() => {
    const r = window.game.world.expressway.roadside;
    return { places: r.interactive.filter((o) => o.id.startsWith('roadside-')).length, undrawn: r.undrawnCount, solids: r.obstructions.length };
  });

  // Drive the road's length, a frame every 40 m: whatever is in view is drawn
  const drive = await page.evaluate(async (undrawnInViewSrc) => {
    const undrawnInView = new Function(`return (${undrawnInViewSrc})()`);
    const g = window.game;
    const bad = new Set();
    let steps = 0;
    for (let z = -120; z >= -7100; z -= 40) {
      g.player.mesh.position.set(9, 0, z);
      g.player.position.copy(g.player.mesh.position);
      await g.advance(0.05);
      for (const name of undrawnInView()) bad.add(`${name}@${z}`);
      steps += 1;
    }
    return { steps, bad: [...bad].slice(0, 12), undrawnAfter: g.world.expressway.roadside.undrawnCount };
  }, undrawnInView.toString());
  check('roadsidedraw: driven the whole expressway, every place in view is already drawn', drive.steps > 100 && drive.bad.length === 0, { ...drive, startUndrawn: start.undrawn });

  const all = await page.evaluate((undrawnInViewSrc) => {
    const r = window.game.world.expressway.roadside;
    r.drawAll();
    for (const group of r.group.children) group.visible = true;
    const bad = new Function(`return (${undrawnInViewSrc})()`)();
    return { undrawn: r.undrawnCount, bad, solids: r.obstructions.length, places: r.interactive.filter((o) => o.id.startsWith('roadside-')).length };
  }, undrawnInView.toString());
  check('roadsidedraw: in the end every place is drawn, with the same walls and cards it had before it was drawn', all.undrawn === 0 && all.bad.length === 0 && all.solids === start.solids && all.places === start.places, { start, all });
  check('roadsidedraw: every place drawn keeps exactly the solids it was sketched with, and no errors', log.errors.length === 0, log.errors.slice(0, 5));
  await ctx.close();
}
