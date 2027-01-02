// Runs the browser tests against a running dev server:
//
//   npm run dev            (in one terminal)
//   npm run test:e2e       (all suites)
//   npm run test:e2e money (one suite: input | scroll | view | interiors | places | buka | shop | social | actions | home | quests | money | saves)
import { launch, reporter, GAME_URL } from './lib.mjs';

const SUITES = ['input', 'scroll', 'phone', 'self', 'plan', 'streets', 'ways', 'cities', 'hours', 'landmarks', 'club', 'flights', 'economyfares', 'coaches', 'parkboots', 'stalltrade', 'stallhelp', 'furnish', 'jobs', 'land', 'server', 'accountsave', 'view', 'interiors', 'places', 'buka', 'shop', 'social', 'actions', 'home', 'quests', 'money', 'saves', 'driving_weather', 'steering', 'danfo', 'sky', 'graphics', 'vehicles', 'online_api', 'online', 'touch', 'bodies', 'phonelife', 'expressway', 'roadsidedraw', 'fleet', 'rides', 'ridesave', 'fuel', 'profiles', 'politics', 'insides', 'workplaces', 'companies', 'supermarket', 'towers', 'homedetail', 'liveevents', 'convoys', 'sidestreets', 'needs', 'flightsim', 'today', 'games', 'gist', 'shiftskill', 'cases', 'stories', 'trail', 'sickness', 'townnights', 'gardenpets', 'worship', 'hotel', 'insideview', 'lagoon', 'redline', 'eating', 'homeplans', 'getabout', 'seats', 'home_seats', 'hudphone', 'ridehail', 'odds', 'ads', 'rich', 'yarn', 'nollywood', 'staff', 'spark', 'owambe', 'studio', 'marriage', 'titles', 'motors', 'compound', 'queue', 'traits', 'dues', 'tax', 'nepa', 'police', 'away', 'omoonile', 'bizdays', 'trade', 'roadcraft', 'citylife', 'ownhomes', 'duplex', 'racing', 'races_api', 'bigcities', 'phonefit', 'outdoor', 'fridge', 'cookhome', 'homelayout', 'lightingweather', 'streetenviro', 'streetclear', 'materialsresponse', 'peoplepresence', 'vehicletraffic', 'cityidentity', 'cinematiccamera', 'audioimmersion', 'broadstreetfidelity', 'supercarfidelity', 'characterrealism', 'humanproportions', 'towns', 'crosscity', 'onboarding', 'drivetouch', 'kerbs', 'streetcar', 'access', 'firstfive', 'livingcity', 'perfreadout', 'perfbudget', 'laptopperf', 'camera', 'journeycard', 'papers', 'lagosflight', 'yellowcard', 'hardcash', 'arrivals', 'citypapers', 'clothingperf', 'clothingstyle', 'plainpeople', 'npcwardrobe', 'garments45', 'anyamount', 'farwalk', 'ridepickup', 'solidworld', 'allphones', 'ridelegs', 'worldaudit', 'enterhere', 'sitfit', 'nicon', 'autodrive', 'realhomes', 'homesload', 'knockdown', 'crashsave', 'collapse', 'enginesound', 'governor', 'tripsondemand', 'carbody', 'drifting'];
SUITES.push('realstreet', 'directions');
const wanted = process.argv.slice(2);
SUITES.push('moneyrun');
SUITES.push('streettalk', 'manners');
SUITES.push('lagosmove', 'victoria', 'ikoyi', 'lekki', 'mainland', 'west');
SUITES.push('ninekeys');
SUITES.push('lifefile', 'addresses', 'lighterphone');
const unknown = wanted.filter((name) => !SUITES.includes(name));
if (unknown.length) {
  console.error(`Unknown suite: ${unknown.join(', ')}. Choose from: ${SUITES.join(', ')}`);
  process.exit(2);
}

try {
  await fetch(GAME_URL);
} catch {
  console.error(`The game is not reachable at ${GAME_URL}. Start it with "npm run dev" (or set GAME_URL).`);
  process.exit(2);
}

const { check, summary } = reporter();
for (const name of wanted.length ? wanted : SUITES) {
  console.log(`\n--- ${name} ---`);
  const browser = await launch();
  try {
    const suite = await import(`./${name}.mjs`);
    await suite.run(browser, check);
  } catch (e) {
    check(`${name}: ran to completion`, false, String((e && e.stack) || e).slice(0, 600));
  } finally {
    try {
      await browser.close();
    } catch {}
  }
}

process.exit(summary() ? 1 : 0);
