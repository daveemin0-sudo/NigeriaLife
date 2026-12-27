// What people wear on the street, on the lifelike people (src/graphics/people/real/Cast.ts): each kind of garment is
// the clothes it says it is (a gown is not trousers, an agbada comes with a cap, a buba with a gele), every set of
// clothes and every head a look can ask for is a file that is there, and the street as a whole is dressed widely.
// (The garments' own shapes on the older bodies went with those bodies.)
import { newPlayer, open, closeDialogs, wait } from './lib.mjs';

export async function run(browser, check) {
  const ctx = await newPlayer(browser);
  const { page } = await open(ctx, { w: 420, h: 760 });
  await closeDialogs(page);
  await page.waitForFunction(() => window.game.world.cityPopulation.baked.constructor.ready, { timeout: 60000 });

  const looks = await page.evaluate(() => {
    const baked = window.game.world.cityPopulation.baked;
    const cast = (name, look) => {
      baked.begin();
      baked.draw(7, look, `garments45-${name}`, 0, -100, 0, 0, 1, 'idle', 0);
      baked.end();
      const w = baked.cast.get(`garments45-${name}`);
      return { body: w.body, hat: w.hat?.piece ?? '', print: w.print };
    };
    const her = (outfit, rest = {}) => ({ gender: 'female', outfit, outfitColor: 0x7e22ce, bottom: 'jeans', trousersColor: 0x1e293b, shoes: 'heels', ...rest });
    const him = (outfit, rest = {}) => ({ gender: 'male', outfit, outfitColor: 0x15803d, bottom: 'chinos', trousersColor: 0x1e293b, shoes: 'oxfords', ...rest });
    return {
      gown: cast('gown', her('evening_gown')), iro: cast('iro', her('buba', { bottom: 'iro', hat: 'gele' })), skirt: cast('skirt', her('button_shirt', { bottom: 'pencil_skirt' })), maxi: cast('maxi', her('tshirt', { bottom: 'maxi_skirt' })),
      ankara: cast('ankara', her('ankara_gown')), agbada: cast('agbada', him('agbada', { hat: 'fila' })), senator: cast('senator', him('senator')), suit: cast('suit', him('suit')), shorts: cast('shorts', him('tshirt', { bottom: 'shorts' })),
    };
  });
  check('garments45: a gown, an iro and buba with its gele, skirts, an agbada with its cap, a senator, a suit and shorts are each the clothes they say',
    looks.gown.body === 'f_gown' && looks.iro.body === 'f_gown' && /gele/.test(looks.iro.hat) && /skirt|knit/.test(looks.skirt.body) && ['f_maxi', 'f_tunic'].includes(looks.maxi.body) && looks.ankara.print > 0
      && looks.agbada.body === 'm_kaftan' && looks.agbada.hat && looks.senator.body === 'm_kaftan' && /^m_suit/.test(looks.suit.body) && looks.shorts.body === 'm_teeshorts', looks);

  // Everybody there is in Lagos, dressed for a Sunday and for a working day
  const street = await page.evaluate(async () => {
    const crowd = window.game.world.cityPopulation, baked = crowd.baked, was = baked.draw, at = window.game.player.position;
    const bodies = new Map(), heads = new Set(), hats = new Set();
    baked.draw = function (id, look, key, ...rest) {
      const ok = was.call(this, id, look, key, ...rest);
      const w = this.cast.get(key);
      if (w) { bodies.set(w.body, (bodies.get(w.body) ?? 0) + 1); heads.add(w.head); if (w.hat) hats.add(w.hat.piece); }
      return ok;
    };
    for (const z of [-60, -20, 20, 60]) { at.set(9, 0.28, z); for (let i = 0; i < 4; i++) crowd.update(0.05, at, null); }
    baked.draw = was;
    const files = [...bodies.keys(), ...heads, ...hats];
    const missing = [];
    for (const f of files) { const r = await fetch(`models/people/${f}.glb`, { method: 'HEAD' }); if (!r.ok || /html/.test(r.headers.get('content-type') ?? '')) missing.push(f); }
    const all = [...bodies.values()].reduce((a, b) => a + b, 0);
    return { bodies: bodies.size, heads: heads.size, hats: hats.size, most: +(Math.max(...bodies.values()) / all).toFixed(2), missing };
  });
  check('garments45: the street is dressed widely (at least 14 sets of clothes, 10 faces, no set on over a quarter of people), and every piece of it is there', street.bodies >= 14 && street.heads >= 10 && street.most <= 0.25 && !street.missing.length, street);
  await wait(100);
  await ctx.close();
}
