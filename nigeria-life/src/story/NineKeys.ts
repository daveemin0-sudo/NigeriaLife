import { profileKey } from '../backend/Profile';
import { showGameToast } from '../ui/GameToast';
import { CHAPTER1, kindOf, type Tally } from './chapter1';
import { drawKeyCard, shareKeyCard } from './ShareCard';
import { Stage, type Beat, type StoryHost } from './Stage';

/**
 * Nine Keys, the game's story: which mission the player is at, playing it, and putting the city back as
 * it was after. A mission is a script that waits for what it needs (Stage); each one stands alone, so
 * leaving in the middle loses only that mission.
 */

const KEY = profileKey('nl_nine_keys_v1');

interface Kept {
  v: 1;
  /** How many missions of the chapter are done */
  at: number;
  flags: Record<string, string>;
  stars: Record<string, number>;
}

function read(): Kept {
  try {
    const k = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (k && k.v === 1 && typeof k.at === 'number') return { v: 1, at: Math.max(0, Math.min(CHAPTER1.length, Math.floor(k.at))), flags: { ...k.flags }, stars: { ...k.stars } };
  } catch { /* begun afresh */ }
  return { v: 1, at: 0, flags: {}, stars: {} };
}

export class NineKeys {
  private readonly host: StoryHost;
  private stage: Stage | null = null;
  private script: Beat | null = null;
  private waiting: (() => boolean) | null = null;
  private back: { x: number; z: number } | null = null;
  private ended: (() => void) | null = null;
  private asking = false;

  constructor(host: StoryHost) {
    this.host = host;
  }

  public get playing(): boolean {
    return this.stage !== null;
  }

  /** What is being played, for what the game has to tell it */
  public get running(): Stage | null {
    return this.stage;
  }

  /** Begins (or goes on with) the chapter; `over` once the player has the city back */
  public begin(over?: () => void, from?: number): void {
    if (this.stage) return;
    const kept = read();
    const at = from ?? (kept.at >= CHAPTER1.length ? 0 : kept.at);
    const p = this.host.player();
    this.back = { x: p.x, z: p.z };
    this.ended = over ?? null;
    this.stage = new Stage(this.host, { leave: () => this.askToLeave() });
    this.script = this.chapter(this.stage, at);
    this.waiting = null;
  }

  private *chapter(stage: Stage, at: number): Beat {
    const kept = read();
    const tally: Tally = { flags: { ...kept.flags }, stars: { ...kept.stars }, photo: null, again: false, save: () => undefined };
    delete tally.flags.wheelTried;
    delete tally.flags.tailTried;
    delete tally.flags.tailFrom;
    for (let n = at; n < CHAPTER1.length;) {
      tally.again = n < kept.at;
      const next = n + 1;
      tally.save = () => this.keep({ v: 1, at: Math.max(next, read().at), flags: tally.flags, stars: tally.stars });
      const done = yield* CHAPTER1[n].run(stage, tally);
      stage.clear();
      if (!done) continue;
      tally.save();
      n = next;
    }
    yield* this.keyCard(stage, tally);
  }

  private *keyCard(stage: Stage, tally: Tally): Beat {
    stage.scene(false);
    stage.ui.black(true);
    const { kind, verdict } = kindOf(tally);
    const all = Object.values(tally.stars);
    const stars = Math.max(1, Math.round(all.reduce((a, b) => a + b, 0) / Math.max(1, all.length)));
    const card = { name: this.host.name(), kind, verdict, stars, picture: tally.photo };
    const canvas = drawKeyCard(card);
    yield* stage.card({ kicker: 'Chapter 1 complete', title: kind, lines: ['This is your key card. Send it to somebody who owes you money.'], picture: canvas.toDataURL('image/jpeg', 0.86) }, ['Share', 'Enter Lagos'], {
      0: () => { void shareKeyCard(canvas, card).then((how) => { if (how === 'saved') showGameToast('Picture saved, and the words are copied. Paste them anywhere.', 'success', 4200); }); },
    });
  }

  private keep(k: Kept): void {
    try { localStorage.setItem(KEY, JSON.stringify(k)); } catch { /* this visit only */ }
  }

  private askToLeave(): void {
    const stage = this.stage;
    // (a card or a question is up already: that is answered first)
    if (!stage || this.asking || stage.ui.busy) return;
    this.asking = true;
    this.host.hold(true);
    stage.ui.card({
      kicker: 'Nine Keys', title: 'Leave the story?', lines: ['You keep the missions you have finished. It waits for you in Stories, on your phone.'],
      buttons: [
        { label: 'Leave', run: () => { this.asking = false; this.end(); } },
        { label: 'Keep playing', main: true, run: () => { this.asking = false; stage.ui.card(null); this.host.hold(false); } },
      ],
    });
  }

  /** One frame. The game calls it after everything else has moved and the camera is placed */
  public update(delta: number): void {
    const stage = this.stage;
    if (this.asking) this.host.hold(true);
    if (!stage || !this.script || this.asking) return;
    stage.update(delta);
    try {
      // On through whatever is ready now (a skipped scene is run through in one go)
      for (let i = 0; i < 400; i++) {
        if (this.waiting && !this.waiting()) return;
        const r = this.script.next();
        if (r.done) return this.end();
        this.waiting = r.value ?? null;
        if (!this.waiting) return;
      }
    } catch (e) {
      console.error('[story]', e);
      showGameToast('The story stopped. It waits for you in Stories, on your phone.', 'warning', 5000);
      this.end();
    }
  }

  /** The city back as it was, and the player where they were before it began */
  public end(): void {
    const stage = this.stage;
    if (!stage) return;
    this.stage = null;
    this.script = null;
    this.waiting = null;
    this.asking = false;
    stage.dispose();
    this.host.calm(1);
    this.host.hurry(1);
    this.host.hour(null);
    this.host.done();
    if (this.back) this.host.stand(this.back.x, this.back.z, 0);
    this.host.release();
    const over = this.ended;
    this.ended = null;
    over?.();
  }

  // ------------------------------------------------------------------ for the phone and the title

  public static progress(): { at: number; of: number; done: boolean; stars: Record<string, number>; next: string; titles: string[] } {
    const k = read();
    return { at: k.at, of: CHAPTER1.length, done: k.at >= CHAPTER1.length, stars: k.stars, next: CHAPTER1[Math.min(k.at, CHAPTER1.length - 1)].title, titles: CHAPTER1.map((m) => m.title) };
  }
}
