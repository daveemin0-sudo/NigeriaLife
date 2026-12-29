// Places keep hours. The bank, the university, the supermarket, the buka, the stadium and the
// nightclub are each open when their one record says so and shut otherwise, whichever way the
// player comes; the map says which it is now. Cash is taken out at a cash machine, which is a
// place to walk to and works at any hour, not a screen that opens anywhere.
import { open, newPlayer, closeDialogs, advance, playUntil, money, wait, leaveByDoor, untilStopped } from './lib.mjs';

const setHour = (page, hour) => page.evaluate((h) => window.game.world.skyEnvironment.setHour(h), hour);
const put = (page, x, z) => page.evaluate(({ x, z }) => { const p = window.game.player; p.stopMoving(); p.onBridge = false; p.mesh.position.set(x, 0, z); }, { x, z });
const inside = (page) => page.evaluate(() => window.game.world.interiorManager.currentInterior?.type ?? null);
const atmUp = (page) => page.evaluate(() => document.getElementById('atm-modal').style.display === 'flex');
const said = (page, pattern) => page.evaluate((source) => new RegExp(source, 'i').test(document.body.innerText), pattern);

/** Stands the player at a street door and reads what its prompt says. */
async function atDoor(page, id) {
  return page.evaluate(async (id) => {
    const g = window.game;
    const o = g.world.interactiveObjects.find((x) => x.id === id);
    g.hud.hideInteractionCard();
    g.player.stopMoving();
    g.player.mesh.position.set(o.interactionPoint.x, 0, o.interactionPoint.z);
    await g.advance(0.1);
    return g.hud.currentInteractionTarget?.label ?? null;
  }, id);
}

/** Tries the door the way a player does, and by going straight at the room: is either let in? */
async function tryToEnter(page, doorId, type) {
  await atDoor(page, doorId);
  await page.keyboard.press('e');
  await advance(page, 1.5);
  await wait(300);
  const byDoor = (await inside(page)) === type || (await page.evaluate(() => window.game.world.interiorManager.busy));
  await page.evaluate((t) => { const g = window.game; g.world.interiorManager.enterInterior(t, g.player, g.cameraManager, g.hud, g.world); }, type);
  await wait(500);
  const straightIn = (await inside(page)) === type;
  return { byDoor, straightIn };
}

export async function run(browser, check) {
  const ctx = await newPlayer(browser);
  const { page, log } = await open(ctx);
  await closeDialogs(page);
  // A Wednesday, so the bank keeps its weekday hours whatever day the suite is run on
  const wednesday = await page.evaluate(() => { const sky = window.game.world.skyEnvironment; let d = sky.day; while (new Date(2026, 9, 7 + d).getDay() !== 3) d++; sky.setDay(d); return d; });

  // ------------------------------------------------------------------ One record
  const record = await page.evaluate(() => {
    const g = window.game;
    const registry = g.modules.DestinationRegistry.getInstance();
    const of = (id) => { const d = registry.getById(id); return { hours: d.hours ?? null, words: d.openingHours }; };
    const club = g.world.landmarks.club.status();
    return {
      bank: of('dest_lagos_bank'), university: of('dest_lagos_unilag'), supermarket: of('dest_lagos_supermarket'), buka: of('dest_lagos_buka'),
      stadium: of('dest_lagos_stadium'), club: of('dest_lagos_quilox'), hospital: of('dest_lagos_hospital'), police: of('dest_lagos_police'),
      clubItself: club.hours,
    };
  });
  check('each place that keeps hours has them on its record, and what its card says is written from them: the bank 8 am to 4 pm, Monday to Friday, the nightclub 8 pm to 5 am; the hospital and the police never shut',
    record.bank.hours.opens === 8 && record.bank.hours.closes === 16 && record.bank.words === '8 am to 4 pm, Monday to Friday' && record.club.words === '8 pm to 5 am' && record.university.words === '7 am to 9 pm'
      && record.supermarket.words === '7 am to 10 pm' && record.buka.words === '9 am to 11 pm' && record.stadium.words === '9 am to 11 pm'
      && record.hospital.hours === null && record.hospital.words === 'Open all day' && record.police.hours === null
      && record.clubItself.opens === record.club.hours.opens && record.clubItself.closes === record.club.hours.closes, record);

  // ------------------------------------------------------------------ The street at night
  const streetAt = async (hour) => {
    await setHour(page, hour);
    await advance(page, 0.3);
    return page.evaluate(() => {
      const w = window.game.world;
      const drawn = w.cityPopulation.variants.reduce((sum, variant) => sum + variant.drawn, 0);
      return { walkers: w.cityPopulation.outNow, ofWalkers: w.cityPopulation.count, drawn, traffic: w.trafficSpawner.moving };
    });
  };
  const noon = await streetAt(12);
  const rush = await streetAt(18);
  const evening = await streetAt(21);
  const small = await streetAt(3);
  const dawn = await streetAt(7.5);
  // Living City: people at work or home are not street walkers, so rush is the busiest street hour
  // rather than every agent standing on a pavement. Traffic still fills the roads in both rushes.
  check('the street is as busy as the hour: rush hours pack the roads and the pavements, noon is lighter, nine at night quieter, about one in ten at three in the morning',
    // (the open road is never packed end to end, even at the worst hour: it comes in waves)
    rush.traffic.now > noon.traffic.now * 1.4 && dawn.traffic.now > noon.traffic.now * 1.4 && evening.traffic.now < rush.traffic.now * 0.8
      && rush.walkers > rush.ofWalkers * 0.45 && Math.abs(dawn.walkers - rush.walkers) <= rush.walkers * 0.15
      && noon.walkers < rush.walkers && noon.walkers > rush.walkers * 0.45 && evening.walkers < rush.walkers * 0.8 && evening.walkers > small.walkers
      && small.walkers < rush.walkers * 0.2 && small.walkers > 0 && small.traffic.now < rush.traffic.now * 0.2 && small.drawn <= small.walkers, { noon, rush, evening, small, dawn });

  // ------------------------------------------------------------------ The bank by day
  await setHour(page, 13);
  const dayPrompt = await atDoor(page, 'lagos-bank');
  await page.keyboard.press('e');
  const inBank = await playUntil(page, () => (window.game.world.interiorManager.currentInterior?.type === 'bank' && !window.game.world.interiorManager.busy ? true : null), 20);
  check('at one in the afternoon the bank is open: its door says so and lets the player in', !!dayPrompt && !/closed/i.test(dayPrompt) && inBank === true, { dayPrompt, inBank });
  await leaveByDoor(page);

  // ------------------------------------------------------------------ The bank at night
  await setHour(page, 20);
  const nightPrompt = await atDoor(page, 'lagos-bank');
  const bankAtNight = await tryToEnter(page, 'lagos-bank', 'bank');
  const told = await said(page, 'is closed\\. It opens tomorrow at 8 am');
  check('at eight in the evening the bank is shut: the door says "closed (8 am to 4 pm, Monday to Friday)", and neither the door nor any other way in lets the player through',
    /closed \(8 am to 4 pm, Monday to Friday\)/.test(nightPrompt ?? '') && !bankAtNight.byDoor && !bankAtNight.straightIn && told, { nightPrompt, bankAtNight, told });

  // ------------------------------------------------------------------ The others, each by its own hours
  const others = {};
  for (const [hour, door, type] of [[23.5, 'supermarket', 'shop'], [3, 'mama-put', 'restaurant'], [22, 'unilag-campus', 'university']]) {
    await setHour(page, hour);
    const known = await page.evaluate((d) => !!window.game.world.interactiveObjects.find((x) => x.id === d), door);
    others[type] = known ? { ...(await tryToEnter(page, door, type)), open: await page.evaluate((t) => window.game.world.interiorManager.isOpenNow(t), type) } : { missing: door };
  }
  check('the supermarket is shut at half past eleven at night, the buka at three in the morning and the university at ten at night',
    Object.values(others).every((o) => !o.missing && !o.byDoor && !o.straightIn && o.open === false), others);

  await setHour(page, 3);
  await page.evaluate(() => { const g = window.game; g.world.interiorManager.enterInterior('hospital', g.player, g.cameraManager, g.hud, g.world); });
  await wait(900);
  const hospitalAtThree = await inside(page);
  const stadiumAtThree = await page.evaluate(() => window.game.world.landmarks.status()['surulere-stadium']?.open ?? null);
  check('the hospital takes people in at three in the morning, when the stadium is shut', hospitalAtThree === 'hospital' && stadiumAtThree === false, { hospitalAtThree, stadiumAtThree });

  // ------------------------------------------------------------------ No cash machine in a ward
  const cash0 = await money(page);
  await page.keyboard.press('b');
  await wait(400);
  const inWard = { screen: await atmUp(page), told: await said(page, 'no cash machine in here') };
  check('in the hospital, asking for a cash machine opens nothing: the player is told there is none in here', !inWard.screen && inWard.told, inWard);
  await leaveByDoor(page);

  // ------------------------------------------------------------------ The map says which it is
  await page.click('#nav-btn-map');
  await wait(1800);
  await page.evaluate(() => window.game.hud.worldMapUI.goToPlace('dest_lagos_bank', 'lagos'));
  await wait(500);
  const bankCard = await page.evaluate(() => ({ text: document.getElementById('map-card-sub').textContent, shut: document.getElementById('map-card-sub').classList.contains('shut') }));
  await page.evaluate(() => window.game.hud.worldMapUI.goToPlace('dest_lagos_hospital', 'lagos'));
  await wait(500);
  const hospitalCard = await page.evaluate(() => ({ text: document.getElementById('map-card-sub').textContent, shut: document.getElementById('map-card-sub').classList.contains('shut') }));
  await page.click('#btn-map-back-street');
  await wait(600);
  await setHour(page, 10);
  await page.click('#nav-btn-map');
  await wait(1800);
  await page.evaluate(() => window.game.hud.worldMapUI.goToPlace('dest_lagos_bank', 'lagos'));
  await wait(500);
  const bankCardByDay = await page.evaluate(() => ({ text: document.getElementById('map-card-sub').textContent, shut: document.getElementById('map-card-sub').classList.contains('shut') }));
  await page.click('#btn-map-back-street');
  await wait(600);
  check('on the map at three in the morning the bank reads "Closed now, opens at 8 am" and the hospital "Open all day"; at ten the bank reads "Open now, until 4 pm" (the card used to show a green light at every hour)',
    /Closed now, opens at 8 am/.test(bankCard.text) && bankCard.shut && /Open all day/.test(hospitalCard.text) && !hospitalCard.shut && /Open now, until 4 pm/.test(bankCardByDay.text) && !bankCardByDay.shut, { bankCard, hospitalCard, bankCardByDay });

  // ------------------------------------------------------------------ Days of the week, and every place keeps hours
  const mapCard = async (id) => {
    await page.click('#nav-btn-map');
    await wait(1500);
    await page.evaluate((d) => window.game.hud.worldMapUI.goToPlace(d, 'lagos'), id);
    await wait(500);
    const card = await page.evaluate(() => ({ text: document.getElementById('map-card-sub').textContent, shut: document.getElementById('map-card-sub').classList.contains('shut') }));
    await page.click('#btn-map-back-street');
    await wait(500);
    return card;
  };
  const at = (page2, day, hour) => page2.evaluate(([d, h]) => { const sky = window.game.world.skyEnvironment; sky.setDay(d); sky.setHour(h); }, [day, hour]);
  // Saturday and Sunday of that week, at noon
  await at(page, wednesday + 3, 12);
  const saturday = { open: await page.evaluate(() => window.game.world.interiorManager.isOpenNow('bank')), card: await mapCard('dest_lagos_bank') };
  await at(page, wednesday + 4, 12);
  const sunday = { open: await page.evaluate(() => window.game.world.interiorManager.isOpenNow('bank')), card: await mapCard('dest_lagos_bank') };
  await page.evaluate(() => { const g = window.game; g.world.interiorManager.enterInterior('bank', g.player, g.cameraManager, g.hud, g.world); });
  await wait(500);
  const sundayDoor = { straightIn: (await inside(page)) === 'bank' };
  const sundayTold = await said(page, 'is closed\\. It opens tomorrow at 8 am');
  check('the bank keeps weekdays: shut all Saturday ("Closed today, opens on Monday at 8 am") and all Sunday ("opens tomorrow at 8 am"), and nobody is let in at Sunday noon',
    !saturday.open && /Closed today, opens on Monday at 8 am/.test(saturday.card.text) && saturday.card.shut && !sunday.open && /Closed today, opens tomorrow at 8 am/.test(sunday.card.text) && !sundayDoor.straightIn && sundayTold,
    { saturday, sunday, sundayDoor, sundayTold });

  const kept = await page.evaluate(() => {
    const all = window.game.modules.DestinationRegistry.getInstance().getAll();
    const words = (name) => all.find((d) => d.name.startsWith(name))?.openingHours ?? null;
    return {
      withHours: all.filter((d) => d.openingHours !== 'Open all day').length,
      allDay: all.filter((d) => d.openingHours === 'Open all day').map((d) => d.category),
      balogun: window.game.modules.DestinationRegistry.getInstance().getById('dest_lagos_balogun_market')?.openingHours ?? null,
      shrine: words('New Afrika Shrine'),
      ministry: words('Federal Ministry of Finance'),
      airport: words('Murtala Muhammed'),
      police: words('Lagos Area Command Police'),
      jetty: words('Bonny Island Marine'),
    };
  });
  check('every kind of place now keeps its own hours (over 25 of them), and only places that never shut are open all day: Balogun every day but Sunday, the Shrine Thursday to Sunday nights, a ministry weekdays, the jetty by daylight, the airport and the police always',
    kept.withHours >= 25 && kept.allDay.every((c) => ['Airport', 'Hotel', 'Seaport', 'Refinery', 'Church', 'Residential', 'Healthcare', 'Civic', 'Culture', 'Transit', 'medicine', 'document'].includes(c))
      && kept.balogun === '8 am to 6 pm, every day but Sunday' && kept.shrine === '6 pm to 4 am, Thursday to Sunday' && / Monday to Friday$/.test(kept.ministry ?? '')
      && kept.jetty === '6 am to 6 pm' && kept.airport === 'Open all day' && kept.police === 'Open all day',
    kept);

  const shrine = await page.evaluate((wed) => {
    const all = window.game.modules.DestinationRegistry.getInstance().getAll();
    const hours = all.find((d) => d.name.startsWith('New Afrika Shrine')).hours;
    const H = window.game.modules.Hours;
    // Wednesday night at 11 pm and Thursday night at 11 pm; Monday 2 am (Sunday night) and Thursday 2 am (Wednesday night)
    return { wed23: H.isOpen(hours, 23, 3), thu23: H.isOpen(hours, 23, 4), mon2: H.isOpen(hours, 2, 1), thu2: H.isOpen(hours, 2, 4) };
  }, wednesday);
  check('the small hours belong to the night before: the Shrine is open at 2 am on Monday (Sunday night) and shut at 2 am on Thursday (Wednesday night); shut on Wednesday night, open on Thursday night',
    !shrine.wed23 && shrine.thu23 && shrine.mon2 && !shrine.thu2, shrine);
  await at(page, wednesday + 7, 12);

  // ------------------------------------------------------------------ Cash at any hour, but at a machine
  await setHour(page, 3);
  await put(page, 9, 40);
  const start = await money(page);
  await page.keyboard.press('b');
  await wait(400);
  await advance(page, 0.4);
  const asked = await page.evaluate(() => ({ screen: document.getElementById('atm-modal').style.display === 'flex', moving: window.game.player.isMoving, told: /nearest cash machine, Eko Commercial Bank is \d+ m away/i.test(document.body.innerText) }));
  check('pressing B sixty metres from a cash machine does not put its screen up (it used to, anywhere): the player is told where the nearest is and sets off for it',
    !asked.screen && asked.moving && asked.told, asked);
  await untilStopped(page, 40);
  await wait(300);
  const arrived = await page.evaluate(() => {
    const g = window.game;
    const machine = g.world.interactiveObjects.find((o) => o.id === 'atm-broad-street');
    return { card: g.hud.currentActiveObject?.id ?? null, button: document.getElementById('card-action-btn')?.textContent ?? '', away: +Math.hypot(g.player.position.x - machine.interactionPoint.x, g.player.position.z - machine.interactionPoint.z).toFixed(2), bankOpen: g.world.interiorManager.isOpenNow('bank') };
  });
  check('they walk to the machine in the wall of the bank, which is there to be used though the branch is shut', arrived.card === 'atm-broad-street' && /cash machine/i.test(arrived.button) && arrived.away < 3 && arrived.bankOpen === false, arrived);

  await page.click('#card-action-btn');
  const reaching = await playUntil(page, () => {
    const g = window.game;
    return g.player.actor.pose.arms === 'reach' && g.player.actor.sequence?.name === 'use atm-broad-street' ? { screen: document.getElementById('atm-modal').style.display === 'flex' } : null;
  }, 6);
  const screenUp = await playUntil(page, () => (document.getElementById('atm-modal').style.display === 'flex' ? true : null), 5);
  await page.evaluate(() => document.querySelector('#atm-modal [data-withdraw]').click());
  await advance(page, 1.5);
  const after = await money(page);
  check('the player puts a hand to the machine, then its screen comes up, and a withdrawal moves money from the bank to the wallet at three in the morning',
    !!reaching && reaching.screen === false && screenUp === true && after.cash > start.cash && start.bank - after.bank === after.cash - start.cash, { reaching, screenUp, toWallet: after.cash - start.cash, fromBank: start.bank - after.bank });
  await page.keyboard.press('Escape');
  await advance(page, 1);
  await page.evaluate(() => document.getElementById('atm-close-btn')?.click());

  // Standing at it, the button by the money opens it; from far off, it does not
  const plus = await page.evaluate(() => {
    const r = document.getElementById('btn-quick-topup').getBoundingClientRect();
    const m = document.getElementById('hud-money').getBoundingClientRect();
    const onTop = (x, y) => document.elementFromPoint(x, y)?.id ?? '';
    return { plus: onTop(r.x + r.width / 2, r.y + r.height / 2), money: onTop(m.right - 3, m.y + m.height / 2), width: innerWidth };
  });
  check('at laptop width the money and the + beside it are in the clear: the location badge no longer lies over them', plus.plus === 'btn-quick-topup' && plus.money === 'hud-money', plus);
  await page.click('#btn-quick-topup');
  await wait(400);
  const atIt = await atmUp(page);
  await page.evaluate(() => document.getElementById('atm-close-btn')?.click());
  await put(page, -10, 90);
  await page.click('#btn-quick-topup');
  await wait(400);
  const farOff = { screen: await atmUp(page), moving: await page.evaluate(() => window.game.player.isMoving) };
  await page.evaluate(() => window.game.player.stopMoving());
  check('the + beside the money opens the screen when the player is standing at a machine, and sends them walking to one when they are not', atIt && !farOff.screen && farOff.moving, { atIt, farOff });

  // ------------------------------------------------------------------ A machine at every airport
  const lagosAirport = await page.evaluate(() => {
    const g = window.game;
    const machine = g.world.interactiveObjects.find((o) => o.id.startsWith('atm-airport'));
    // The airport is at Ikeja, up the expressway, past the end of the street plan's walking map: the
    // machine is checked from its own kerb, a short walk with nothing solid in the way
    const kerb = g.world.airportOf('lagos').kerb;
    const S = g.solidsHere();
    const ip = machine?.interactionPoint;
    let blocked = 0;
    if (ip) for (let i = 1; i < 40; i++) { const t = i / 40; if (S.at(kerb.x + (ip.x - kerb.x) * t, kerb.z + (ip.z - kerb.z) * t, 0.3)) blocked += 1; }
    const metres = ip ? Math.hypot(ip.x - kerb.x, ip.z - kerb.z) : Infinity;
    return { id: machine?.id ?? null, reaches: !!ip && metres < 15 && blocked === 0 && !S.at(ip.x, ip.z, 0.3), metres: +metres.toFixed(1), plan: g.validateCity('lagos').length, door: g.world.interactiveObjects.find((o) => o.id === 'dest_lagos_airport') ? true : false };
  });
  const abuja = await page.evaluate(() => {
    const g = window.game;
    g.arriveInCity('abuja');
    const machines = g.world.interactiveObjects.filter((o) => o.id.startsWith('atm-'));
    const kerb = g.world.cityManager.abujaCity.airport.kerb;
    const atAirport = machines.find((m) => m.id.startsWith('atm-airport'));
    const way = atAirport ? g.waysHere().route(kerb.x, kerb.z + 3, atAirport.interactionPoint.x, atAirport.interactionPoint.z) : null;
    return { ids: machines.map((m) => m.id), reaches: way?.reaches ?? false, metres: way ? +way.metres.toFixed(1) : null, plan: g.validateCity('abuja').length, planPh: g.validateCity('port_harcourt').length };
  });
  check('there is a cash machine in the wall of each airport, reached on foot from the kerb (and one at the bank on Abuja’s boulevard), and every city still passes its plan with them there',
    /^atm-airport-/.test(lagosAirport.id ?? '') && lagosAirport.reaches && lagosAirport.plan === 0 && lagosAirport.door && abuja.ids.length === 2 && abuja.ids.some((id) => /^atm-airport-/.test(id)) && abuja.ids.includes('atm-savanna-bank-abuja') && abuja.reaches && abuja.plan === 0 && abuja.planPh === 0, { lagosAirport, abuja });

  await page.keyboard.press('b');
  await wait(400);
  await advance(page, 0.4);
  const abujaAsked = await page.evaluate(() => ({ screen: document.getElementById('atm-modal').style.display === 'flex', moving: window.game.player.isMoving, city: window.game.world.cityManager.currentCityId }));
  check('in Abuja, asking for a cash machine sends the player to one in Abuja, not to Lagos', abujaAsked.city === 'abuja' && !abujaAsked.screen && abujaAsked.moving, abujaAsked);

  void cash0;
  check('no errors were logged at any of it', log.errors.length === 0, log.errors.slice(0, 5));
  await wait(100);
  await ctx.close();
}
