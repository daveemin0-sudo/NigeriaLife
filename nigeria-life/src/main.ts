import { markLoad, noteLoad, watchPlayable } from './app/LoadTimes';
import { BakedPeople } from './graphics/people/BakedPeople';
import { prepareFarCars } from './world/vehicles/RealCars';
import { startUpdates } from './app/Updates';
import '@fontsource-variable/outfit/wght.css';
import { StreetAmbience } from './audio/StreetAmbience';
import '@fontsource-variable/plus-jakarta-sans/wght.css';
// Righteous for headings and banners; a flowing script for players' names
import '@fontsource/righteous/400.css';
import '@fontsource-variable/dancing-script/wght.css';
import './style.css';
import './ui/kit/kit.css';
// The one look of the game: loaded last, it decides how every surface looks
import './ui/theme/luxe.css';
// Phones: after everything else, so the phone layout is what a phone shows
import './ui/theme/phone.css';
// The view kept clear: everything on the glass at its edges, small and see-through
import './ui/theme/clearview.css';
import { Game } from './game/Game';
import { isFreshLife } from './ui/FirstSteps';
import { installStillMatrices } from './graphics/StillMatrices';
import { startTheme } from './ui/theme/Theme';
import { TitleScreen } from './ui/TitleScreen';
import { BackendService } from './backend/BackendService';
import { NineKeys } from './story/NineKeys';
import { installSafeInsets } from './ui/SafeInsets';

// How long each part of starting takes on this device: shown in Settings, under Graphics
markLoad('script');

/** The splash says what is being done and fills its bar as each part of starting finishes */
let splashPart = 0.12;
/** The step starting is on, and since when: shown if starting fails or stays on one step too long */
let splashStage = 'Starting';
let splashStageAt = performance.now();
function splashStep(text: string | null, part: number): void {
  splashPart = Math.max(splashPart, part);
  if (text) {
    splashStage = text.replace(/…$/, '');
    splashStageAt = performance.now();
  }
  const splash = document.getElementById('nl-splash');
  if (!splash) return;
  if (text) {
    const line = splash.querySelector('.s-line');
    if (line) line.textContent = text;
  }
  const fill = document.getElementById('nl-splash-fill');
  if (fill) fill.style.width = `${Math.round(splashPart * 100)}%`;
}
/** Starting failed: the splash says at which step and why, so a phone can tell us what a test cannot */
function splashFailed(why: string): void {
  const splash = document.getElementById('nl-splash');
  if (!splash || splash.classList.contains('is-gone')) return;
  splash.classList.add('is-failed');
  const fail = document.getElementById('nl-splash-fail');
  if (fail) fail.textContent = `The city could not start. It stopped at: ${splashStage}. (${why.slice(0, 160)}) Reload the page to try again.`;
}
// The last error nobody caught while starting: many are harmless, so it is only named if starting stalls
let lastError = '';
window.addEventListener('error', (e) => { lastError = e.message || 'an error'; });
window.addEventListener('unhandledrejection', (e) => { lastError = String((e.reason as Error)?.message ?? e.reason ?? 'an error'); });
// One step for more than a minute: the tip says which step and for how long, so a screenshot tells where
const stallWatch = window.setInterval(() => {
  const splash = document.getElementById('nl-splash');
  if (!splash || splash.classList.contains('is-gone') || splash.classList.contains('is-failed')) {
    window.clearInterval(stallWatch);
    return;
  }
  const secs = Math.round((performance.now() - splashStageAt) / 1000);
  const tip = document.getElementById('nl-splash-tip');
  if (tip && secs >= 60) {
    tip.textContent = `Still on "${splashStage}" after ${secs} s.${lastError ? ` Last error: ${lastError.slice(0, 120)}.` : ''} If it stays here, a screenshot of this screen helps find out why.`;
  }
}, 5000);

/** Waits until the browser has drawn the page once more, so the splash shows the new step */
const nextPaint = (): Promise<void> => new Promise((done) => requestAnimationFrame(() => setTimeout(done, 0)));
splashStep('Getting the people and cars ready…', 0.15);
// Light or dark, as chosen last time, before anything is drawn
startTheme();
// Phone Back/Home bar and Display-size scaling: keep HUD above the system chrome
installSafeInsets();

// The names over people's heads are drawn in the script font: it is loaded first (a moment at most)
const fontsReady = Promise.race([
  Promise.all([document.fonts.load('700 26px "Dancing Script Variable"'), document.fonts.load('26px "Righteous"')]),
  new Promise((resolve) => setTimeout(resolve, 1500)),
]).catch(() => undefined);

// The character models load alongside: everyone the world makes at start-up (diners, riders, a congregation)
// is made as them, never the old figures (at most a few seconds' wait on a slow line)
const peopleReady = Promise.race([BakedPeople.prepare(), new Promise((resolve) => setTimeout(resolve, 8000))]).catch(() => undefined)
  .finally(() => splashStep(null, splashPart + 0.12));

// The real cars' light models, for the traffic and the parked cars (the old shapes if the line is too slow)
const carsReady = Promise.race([prepareFarCars(), new Promise((resolve) => setTimeout(resolve, 6000))]).catch(() => undefined)
  .finally(() => splashStep(null, splashPart + 0.08));

// Initialize the Nigeria Life Engine
void Promise.all([fontsReady, peopleReady, carsReady]).then(async () => {
  markLoad('fonts');
  // Building the city holds the page for a while: the splash says so first
  splashStep('Building Lagos…', 0.4);
  await nextPaint();
  try {
    // Things that do not move are not placed again every frame (a third of the processor's work on the street)
    installStillMatrices();
    const game = new Game();
    markLoad('world');
    // The phone's graphics giving up while the splash is up is a failure with its own reason
    game.renderer.domElement.addEventListener('webglcontextlost', () => splashFailed('the phone\'s graphics stopped (lost context)'), { once: true });
    splashStep('Getting the graphics ready…', 0.75);
    (window as any).game = game;
    console.log('[NIGERIA LIFE] Game successfully initialized!');
    // Every shader the city needs is compiled while the splash is still up (in parallel where the
    // browser can), so walking up Broad Street does not stop to build them; then the splash steps aside
    const lift = () => requestAnimationFrame(() => requestAnimationFrame(() => {
      markLoad('shown');
      watchPlayable();
      const splash = document.getElementById('nl-splash');
      if (!splash) return;
      splash.classList.add('is-gone');
      setTimeout(() => splash.remove(), 650);
    }));
    void game.warmShaders(12_000).finally(() => {
      markLoad('shaders');
      splashStep('Ready', 1);
      // Then Broad Street as it really looks takes the drawn one's place
      game.openRealStreet();
      noteLoad({ programs: game.renderer.info.programs?.length ?? 0 });
      lift();
    });
    // On the web: kept on the phone, and told when a new version is out
    startUpdates();
    // The speech engine is woken at the first tap (Continue on the title), not mid-street
    window.addEventListener('pointerdown', () => StreetAmbience.get().warm(), { once: true, capture: true });
    // The title over the city, to carry on or begin a new life (not for the automated tests, unless asked for)
    const w = window as any;
    if (navigator.webdriver && !w.__titleOn && w.__firstStepsOn) game.startFirstSteps();
    if (!navigator.webdriver || w.__titleOn) {
      w.titleScreen = new TitleScreen({
        summary: () => {
          const data = BackendService.getInstance().getData();
          const home = data.properties.find((p: any) => p.ownerId === data.id && (p.status === 'owned' || p.status === 'rented') && !['office', 'shop', 'business', 'land', 'commercial'].includes(String(p.type)));
          const label = game.world.skyEnvironment.getFormattedTimeString();
          return {
            name: game.player.config.name || data.username || 'You',
            day: label.split(' • ')[0] ?? label,
            money: `₦${(data.walletCash + data.bank.balance).toLocaleString()}`,
            place: game.world.getDistrictAtPosition(game.player.position).name,
            home: home ? home.name : null,
            fresh: isFreshLife(game.firstStepsHost()),
          };
        },
        // Into the story if they asked for it; else, in the world for the first time, the first five minutes
        closed: (story) => { if (!story || !game.startStory()) game.startFirstSteps(); },
        story: () => (game.canStartStory() ? NineKeys.progress() : null),
        canSignIn: () => game.modules.OnlineAccount.get()?.account?.kind === 'guest',
        signIn: () => game.openSignIn('login'),
        saveNow: () => game.saveWorldState(),
        drift: (delta) => game.cameraManager.rotate(delta * 0.1),
        frame: (on) => game.cameraManager.setPreset(on ? 'isometric' : 'street'),
      });
      // Once the game server has answered, a guest is offered the way in to an account they have
      void game.modules.OnlineAccount.get()?.ready.then(() => w.titleScreen?.refresh());
    }
  } catch (err: any) {
    console.error('[NIGERIA LIFE ERROR]', err);
    splashFailed(err?.message || String(err));
    (window as any).__last_error = err?.message || String(err);
    (window as any).__last_error_stack = err?.stack || '';
  }
});