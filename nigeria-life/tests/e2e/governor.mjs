// The drawing-size governor (GraphicsQuality.govern), fed known frame times so its decisions can be checked:
// a phone held back by pixels gets a smaller drawing; a phone held back by its processor (the A16) keeps the
// full, sharp picture, because a smaller one would only blur it. Nothing is compiled again either way.
import { newPlayer, open, closeDialogs, wait } from './lib.mjs';

export async function run(browser, check) {
  const ctx = await newPlayer(browser);
  const { page, log } = await open(ctx, { w: 360, h: 800, url: undefined, before: 'window.__governorOn = true;' });
  await closeDialogs(page);
  await page.evaluate(() => { const g = window.game.graphics; if (g.level !== 'veryLow') g.choose('veryLow'); });
  await wait(1500);

  const veryLow = await page.evaluate(() => {
    const g = window.game.graphics;
    // The live governor has been running on this slow test machine: start it again from full size
    g.resetGovernor();
    return { level: g.level, size: g.drawingSize(360, 800), laptop: g.drawingSize(1366, 768), buffer: { w: window.game.renderer.domElement.width, h: window.game.renderer.domElement.height } };
  });
  check('governor: Very Low draws a 360x800 phone at its full 360x800 (it was 198x440)', veryLow.level === 'veryLow' && veryLow.size.width === 360 && veryLow.size.height === 800, veryLow);
  check('governor: and a weak laptop at 1366x768 at no more than 300k pixels, about what it drew before (751x422)', veryLow.laptop.width * veryLow.laptop.height <= 300000 && veryLow.laptop.width >= 700, veryLow);

  // Runs the governor for this many seconds of frames, each frame's time worked out from the drawing share
  const feed = (kind, seconds) => page.evaluate(({ kind, seconds }) => {
    const g = window.game.graphics;
    const trace = [];
    let t = 0;
    while (t < seconds) {
      const share = g.dynamicScale;
      // Held back by pixels: a frame costs 20 ms plus 40 ms for the full drawing, less as the drawing shrinks (area)
      const ms = kind === 'pixels' ? 20 + 40 * share * share : 60;
      g.govern(ms / 1000);
      t += ms / 1000;
      if (!trace.length || trace[trace.length - 1].s !== g.dynamicScale) trace.push({ t: +t.toFixed(1), s: g.dynamicScale, learned: g.govLearned });
    }
    return { trace, share: g.dynamicScale, learned: g.govLearned };
  }, { kind, seconds });
  const reset = () => page.evaluate(() => window.game.graphics.resetGovernor());

  const programs0 = await page.evaluate(() => window.game.renderer.info.programs.length);
  await reset();
  const gpu = await feed('pixels', 20);
  const bufferSmall = await page.evaluate(() => window.game.renderer.domElement.width);
  check('governor: on a phone held back by pixels, a smaller drawing helps, so it keeps shrinking to its floor (0.7 of the level)', gpu.learned === 'pixels' && Math.abs(gpu.share - 0.7) < 0.011 && bufferSmall < veryLow.buffer.w, { gpu, bufferSmall });

  await reset();
  const cpu = await feed('processor', 12);
  const bufferFull = await page.evaluate(() => window.game.renderer.domElement.width);
  check('governor: on a phone held back by its processor, one measured try saves nothing, so the drawing goes back to full size and stays sharp',
    cpu.learned === 'processor' && cpu.share === 1 && cpu.trace.some((x) => x.s < 1) && bufferFull === veryLow.buffer.w, { cpu, bufferFull });
  // (The 30 s hold started when the try was judged, about 3 s into the 12 s above)
  const held = await feed('processor', 15);
  check('governor: and it does not try again for 30 s (no blinking between sharp and blurry)', held.share === 1 && held.trace.length === 1, held);
  const again = await feed('processor', 12);
  check('governor: after the hold it tries once more, and goes back again', again.share === 1 && again.trace.some((x) => x.s < 1), again);

  // Frames quick again: back up to full size
  await reset();
  await feed('pixels', 20);
  const quick = await page.evaluate(() => { const g = window.game.graphics; for (let i = 0; i < 1200; i++) g.govern(0.016); return g.dynamicScale; });
  check('governor: quick frames bring the drawing back to full size', quick === 1, { quick });

  const programs1 = await page.evaluate(() => window.game.renderer.info.programs.length);
  check('governor: no shader is compiled again by any of this', programs1 === programs0, { programs0, programs1 });
  check('governor: no errors in the page', log.errors.length === 0, log.errors.slice(0, 4));
  await ctx.close();
}
