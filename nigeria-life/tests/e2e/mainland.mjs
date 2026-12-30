// The mainland in its real order up Ikorodu Road: Yaba with the university and the CcHub, Surulere with the
// stadium at the corner of Funsho Williams Avenue, Jibowu's motor park, Ladipo in Mushin, Oshodi, the airport
// just past it, then Ikeja and Agege. Each stands clear of the road with an open door, the game says where you
// are, rides go there, and what used to stand on Lagos Island in its place is built up like the streets about it.
import { open, newPlayer, closeDialogs, advance } from './lib.mjs';

export async function run(browser, check) {
  const ctx = await newPlayer(browser);
  const { page, log } = await open(ctx, { settle: 1200 });
  await closeDialogs(page);

  const go = async (x, z) => {
    await page.evaluate(([x, z]) => { const g = window.game; g.player.stopMoving(); g.player.mesh.position.set(x, 0.24, z); }, [x, z]);
    await advance(page, 2.5);
  };
  const order = [
    ['University of Lagos', 'Yaba', 16.6, -3385], ['Co-Creation Hub', 'Yaba', -13.6, -3580], ['National Stadium', 'Surulere', null, null], ['Jibowu Motor Park', 'Jibowu', null, null],
    ['Ladipo', 'Mushin', null, null], ['Oshodi Transport Interchange', 'Oshodi', null, null], ['Port Health', 'Airport Road', null, null], ['Murtala Muhammed', 'Airport Road', null, null],
    ['Ikeja City Mall', 'Ikeja', null, null], ['New Afrika Shrine', 'Ikeja', null, null],
  ];
  const at = await page.evaluate((order) => {
    const g = window.game;
    const rides = g.rides.destinations();
    return order.map(([name, area]) => { const p = rides.find((d) => d.name.includes(name))?.streetPosition; return { name, area, x: p && +p.x.toFixed(1), z: p && +p.z.toFixed(1) }; });
  }, order);
  for (const p of at) {
    if (p.x === undefined || p.x === null) continue;
    await go(p.x, p.z);
    Object.assign(p, await page.evaluate(({ x, z }) => {
      const g = window.game;
      const w = g.world.getDistrictAtPosition(new g.modules.THREE.Vector3(x, 0, z));
      return { says: w.name, sub: w.sub, inWall: !!g.solidsHere().at(x, z, 0.3) };
    }, p));
  }
  check('Mainland: Yaba, Surulere, Jibowu, Mushin, Oshodi, the airport and Ikeja come in their real order up the road, each place in its own area with an open door, and rides go to them',
    at.every((p) => p.z && p.says === p.area && !p.inWall) && at.every((p, i) => !i || p.z < at[i - 1].z + 30 || p.area === at[i - 1].area), at);

  const homes = await page.evaluate(() => {
    const g = window.game;
    const want = { prop_mushin_room: 'Mushin', prop_mainland_room: 'Mushin', prop_mainland_apt: 'Mushin', prop_surulere_room_parlour: 'Surulere', prop_surulere_terrace: 'Surulere', prop_yaba_student: 'Yaba', prop_yaba_tech_office: 'Yaba', prop_mainland_shop: 'Yaba', prop_ikeja_apt: 'Ikeja', prop_ikeja_tech_hub: 'Ikeja', prop_magodo_estate: 'Agege' };
    return g.hud.backend.getData().properties.filter((p) => want[p.id]).map((p) => ({ id: p.id, want: want[p.id], at: g.world.getDistrictAtPosition(new g.modules.THREE.Vector3(p.streetPosition.x, 0, p.streetPosition.z)).name, x: p.streetPosition.x, z: p.streetPosition.z }));
  });
  for (const h of homes) { await go(h.x, h.z); h.inWall = await page.evaluate(({ x, z }) => !!window.game.solidsHere().at(x, z, 0.4), h); }
  check('Mainland: a home, shop or office there lets out onto open pavement in its own area (they all let out on Lagos Island)', homes.length === 11 && homes.every((h) => h.at === h.want && !h.inWall), homes);

  const island = await page.evaluate(() => {
    const g = window.game;
    const near = (x, z) => g.world.interactiveObjects.filter((o) => Math.hypot(o.interactionPoint.x - x, o.interactionPoint.z - z) < 20).map((o) => o.id);
    const built = g.world.standingOnTheGround().filter((o) => o.structure && o.minX < -48 && o.maxX > -104 && o.minZ < 38 && o.maxZ > -8).length;
    return { stadium: near(-46, 5).filter((id) => /stadium/.test(id)), park: near(92, -66).filter((id) => /jibowu/.test(id)), uni: near(-15, -30).filter((id) => /unilag|cchub/.test(id)), built, plan: g.validateCity('lagos').slice(0, 8).map((v) => `${v.rule}: ${v.what} ${v.at.x},${v.at.z}`) };
  });
  check('Mainland: nothing of the stadium, the motor park, the university or the CcHub is left on Lagos Island, other buildings stand there, and the plan of the city finds nothing wrong',
    !island.stadium.length && !island.park.length && !island.uni.length && island.built > 3 && !island.plan.length, island);

  const kept = await page.evaluate(() => {
    const g = window.game;
    const up = (x, z) => g.player.stadiumHeight(x, z);
    const name = (x, z) => g.world.getDistrictAtPosition(new g.modules.THREE.Vector3(x, 0, z)).name;
    return { onIsland: [up(-98, 5), up(-100, 5), up(-74, 15)], stand: up(-66, -3734), pitch: up(-66, -3753), gate: up(-38, -3763), names: [name(-98, 5), name(-60, 5)],
      copies: g.world.interactiveObjects.filter((o) => Math.abs(o.interactionPoint.z) < 200 && /amala shitta|computer village|stadium/i.test(o.name)).map((o) => o.name) };
  });
  check('Mainland: the stands to climb are the stadium\'s own, in Surulere; the island streets where it stood are flat and called Lagos Island, with no second Amala Shitta or Computer Village on them',
    kept.onIsland.every((h) => h === null) && kept.stand > 0.5 && kept.pitch === 0 && kept.gate === 0 && kept.names.every((n) => n === 'Lagos Island') && !kept.copies.length, kept);

  const sheds = await page.evaluate(() => {
    const g = window.game;
    const park = g.world.motorParkOf('lagos');
    const goods = g.world.interactiveObjects.find((o) => o.id === 'jibowu-park-goods')?.interactionPoint;
    const hub = g.world.interactiveObjects.find((o) => o.id === 'yaba-cchub')?.interactionPoint;
    return { goods: goods && Math.hypot(goods.x - 20, goods.z + 3805), gate: [park.gate.x, park.gate.z], hub: hub && Math.hypot(hub.x + 13.6, hub.z + 3580) };
  });
  check('Mainland: the goods shed and the CcHub are where the work and trade tables (which the game server reads) say they are', sheds.goods < 32 && sheds.hub < 1 && sheds.gate.join() === '20,-3805', sheds);
  check('Mainland: no errors', log.errors.length === 0, log.errors.slice(0, 3));
  await ctx.close();
}
