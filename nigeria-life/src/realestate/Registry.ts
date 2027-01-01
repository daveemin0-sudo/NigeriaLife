import { LAGOS_LAYOUT, carryBananaPlot, carryLagosSpot } from '../backend/LagosMoves';
import { BackendService } from '../backend/BackendService';
import { PROFILE_ID } from '../backend/Profile';
import { ServerLink, NETWORK_PLAYER_ID, RefusedByServer } from './ServerLink';
import { emptyRegistry, type PlotBuilding, type RegistryState, type VehicleRecord } from './types';

/**
 * The record of who owns what.
 *
 * It is one document. Every change to it is made alone, under a lock, and is checked against
 * the document as it is at that moment, not as a screen last showed it. That is what makes
 * trading correct: no asset can end up with two owners, no sale can be paid twice.
 *
 * WHERE IT LIVES. With no world server, it lives in this browser's storage and is shared by
 * the players (tabs) in this browser, locked across tabs with the browser's own lock. With a
 * world server (see ServerLink and server/world-server.mjs), it lives on the server and is
 * shared by every device connected to it, locked by the server.
 *
 * WHAT THAT DOES NOT GIVE. The rules are applied by the games, not by the server, and money
 * is in each player's own saved game. So this is not proof against someone who edits their
 * browser's storage or writes to the server themselves. It is right for playing with people
 * you trust. A public game needs a server that also runs the rules and holds the money. The
 * functions that change the registry are written as "take the state, check it, change it in
 * one step" so that they can be moved there.
 */

const STORAGE_KEY = 'nigeria_life_world_registry_v1';
const OLD_LAGOS_KEY = 'nigeria_life_world_registry_v1__backup_old_lagos';
const LOCK_NAME = 'nigeria_life_world_registry';

/**
 * A second copy of the registry, kept in the browser's database.
 *
 * Two tabs take turns through a lock, but that alone is not enough. A browser copies
 * localStorage to each tab a moment after it is written, so the tab that takes the lock
 * straight after another has let go of it can still be reading the registry as it was before:
 * it would then sell again what was sold an instant ago. The database is read from the
 * browser's own copy, inside a transaction, so what the last holder of the lock wrote is
 * there. Each change carries a number one higher than the last; whoever holds the lock takes
 * the copy with the higher number.
 */
const DB_NAME = 'nigeria_life_world_registry';
const DB_STORE = 'registry';
const DB_KEY = 'doc';

interface Kept {
  rev: number;
  text: string;
}

let database: Promise<IDBDatabase | null> | null = null;

function openDatabase(): Promise<IDBDatabase | null> {
  if (database) return database;
  database = new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') return resolve(null);
      const opening = indexedDB.open(DB_NAME, 1);
      opening.onupgradeneeded = () => opening.result.createObjectStore(DB_STORE);
      opening.onsuccess = () => resolve(opening.result);
      opening.onerror = () => resolve(null);
      opening.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return database;
}

async function readKept(): Promise<Kept | null> {
  const db = await openDatabase();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const asking = db.transaction(DB_STORE, 'readonly').objectStore(DB_STORE).get(DB_KEY);
      asking.onsuccess = () => {
        const kept = asking.result as Kept | undefined;
        resolve(kept && typeof kept.text === 'string' && Number.isFinite(kept.rev) ? kept : null);
      };
      asking.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

/** The number of the second copy (0 if there is none): a registry put in this one's place must have a higher one */
export const keptRevision = async (): Promise<number> => (await readKept())?.rev ?? 0;

async function keep(kept: Kept): Promise<void> {
  const db = await openDatabase();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const writing = db.transaction(DB_STORE, 'readwrite');
      writing.objectStore(DB_STORE).put(kept, DB_KEY);
      writing.oncomplete = () => resolve();
      writing.onerror = () => resolve();
      writing.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

/**
 * This player's stable id. On a world server it is an id made once for this device's player;
 * otherwise it comes from which local profile the tab is playing. Never from a display name.
 */
export const MY_ID = NETWORK_PLAYER_ID ?? `local:${PROFILE_ID}`;

const OFFLINE = { ok: false, reason: 'The world server cannot be reached, so nothing was changed.' };

type Listener = (state: RegistryState) => void;

/** Cars parked in an earlier layout of Lagos, put where that spot is now (each says which layout its spot is in) */
function carryVehicles(vehicles: Record<string, VehicleRecord>): Record<string, VehicleRecord> {
  for (const v of Object.values(vehicles)) {
    const at = v?.parkedAt;
    if (!at || (at.city ?? 'lagos') !== 'lagos' || (at.map ?? 1) >= LAGOS_LAYOUT || !Number.isFinite(at.x) || !Number.isFinite(at.z)) continue;
    v.parkedAt = { ...at, ...carryLagosSpot({ x: at.x, z: at.z, yaw: Number.isFinite(at.yaw) ? at.yaw : 0 }, at.map ?? 1), map: LAGOS_LAYOUT };
  }
  return vehicles;
}

/** Houses built on Banana Island's plots before the island went where it is: they went with their land */
function carryBuildings(buildings: Record<string, PlotBuilding>): Record<string, PlotBuilding> {
  for (const [id, b] of Object.entries(buildings)) if (id.startsWith('lag-banana-') && b && Number.isFinite(b.x) && Number.isFinite(b.z)) buildings[id] = carryBananaPlot(b);
  return buildings;
}

/** Any car, or house on Banana Island, still in an earlier layout of Lagos? (Then the text is kept as it was, once, before it is written over) */
const fromOldLagos = (text: string): boolean =>
  text.split('"parkedAt":{').length > text.split(`"map":${LAGOS_LAYOUT}`).length || /"plotId":"lag-banana-\w+","typeId":"[^"]+","x":1?\d\d[.,]/.test(text);

function sanitise(raw: unknown): RegistryState {
  const base = emptyRegistry();
  if (!raw || typeof raw !== 'object') return base;
  const from = raw as Partial<RegistryState>;
  const record = <T,>(value: unknown): Record<string, T> => (value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, T>) : {});
  return {
    version: 1,
    serial: Number.isFinite(from.serial) ? Number(from.serial) : 0,
    rev: Number.isFinite(from.rev) ? Number(from.rev) : 0,
    players: record(from.players),
    titles: record(from.titles),
    listings: record(from.listings),
    negotiations: record(from.negotiations),
    sales: Array.isArray(from.sales) ? from.sales : [],
    payouts: record(from.payouts),
    buildings: carryBuildings(record(from.buildings)),
    tenancies: record(from.tenancies),
    vehicles: carryVehicles(record(from.vehicles)),
    fittings: record(from.fittings),
    politics: from.politics && typeof from.politics === 'object' ? from.politics : undefined,
  };
}

function parse(text: string | null): RegistryState {
  try {
    return sanitise(text ? JSON.parse(text) : null);
  } catch (error) {
    console.warn('The ownership registry could not be read; starting from an empty one', error);
    return emptyRegistry();
  }
}

const refused = (result: unknown) => !!result && typeof result === 'object' && 'ok' in (result as object) && (result as { ok?: boolean }).ok === false;

export class Registry {
  private static instance: Registry | null = null;
  private cache: RegistryState;
  private cachedText: string | null = null;
  private listeners: Listener[] = [];
  /** Changes made in this game wait their turn here */
  private queue: Promise<unknown> = Promise.resolve();
  private readonly link = ServerLink.get();
  /** Settled once the registry has been read for the first time (at once, unless it is on a server) */
  public readonly ready: Promise<void>;

  private constructor() {
    if (this.link) {
      this.cache = emptyRegistry();
      this.ready = this.fetchRemote();
      this.link.on('registry', () => void this.fetchRemote());
      // Back in touch after a gap: catch up
      this.link.on('link', (connected) => {
        if (connected) void this.fetchRemote();
      });
      return;
    }
    this.cache = this.load();
    this.ready = Promise.resolve();
    // Another tab changed it: this tab sees the same world
    window.addEventListener('storage', (event) => {
      if (event.key !== STORAGE_KEY) return;
      this.cache = this.load();
      this.tell();
    });
  }

  public static get(): Registry {
    if (!Registry.instance) Registry.instance = new Registry();
    return Registry.instance;
  }

  /** Is the registry on a world server, shared between devices? */
  public get shared(): boolean {
    return this.link !== null;
  }

  private load(): RegistryState {
    let text: string | null = null;
    try {
      text = localStorage.getItem(STORAGE_KEY);
    } catch (error) {
      console.warn('Browser storage is not available', error);
    }
    if (text && fromOldLagos(text)) {
      try {
        if (localStorage.getItem(OLD_LAGOS_KEY) === null) localStorage.setItem(OLD_LAGOS_KEY, text);
      } catch {
        // No room for a second copy
      }
    }
    this.cachedText = text;
    return parse(text);
  }

  private async fetchRemote(): Promise<void> {
    try {
      const got = await this.link!.get<{ text: string }>('/registry');
      if (got.text === this.cachedText) return;
      this.cachedText = got.text;
      this.cache = parse(got.text);
      this.tell();
    } catch {
      // Not reachable just now. The link will say when it is back.
    }
  }

  private refreshIfStale(): void {
    if (this.link) return;
    try {
      const text = localStorage.getItem(STORAGE_KEY);
      if (text && text !== this.cachedText) {
        this.cachedText = text;
        this.cache = parse(text);
      }
    } catch {
      // Storage unavailable
    }
  }

  /** The registry as this game last saw it. For drawing screens; never for deciding a sale. */
  public peek(): RegistryState {
    this.refreshIfStale();
    return this.cache;
  }

  public subscribe(listener: Listener): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((entry) => entry !== listener);
    };
  }

  private tell(): void {
    for (const listener of this.listeners) {
      try {
        listener(this.cache);
      } catch (error) {
        console.error('A registry listener failed', error);
      }
    }
  }

  /**
   * Makes one change to the registry, alone. `change` is given the registry as it is at that
   * moment and may alter it; whatever it returns is handed back. If it returns a result with
   * `ok: false`, nothing is written.
   *
   * The change must do everything that belongs together (check, take the money, move the
   * title) before it returns, with no waiting in between. If the registry then cannot be
   * saved, whatever the change did to this player's own account is undone, so money is never
   * taken for something that was not recorded.
   */
  public async transact<T>(change: (state: RegistryState) => T): Promise<T> {
    if (this.link) {
      const next = this.queue.then(() => this.transactOnServer(change), () => this.transactOnServer(change));
      this.queue = next.catch(() => undefined);
      return next;
    }

    /** `kept` is the browser's own copy, read while the lock is held. The change itself is made without waiting. */
    const run = (kept: Kept | null): { result: T; toKeep: Kept | null } => {
      let state = this.load();
      // This tab's localStorage may not have caught up with what the last holder of the lock wrote
      if (kept && kept.rev > (state.rev ?? 0)) {
        state = parse(kept.text);
        this.cachedText = kept.text;
      }
      const before = JSON.stringify(state);
      const undo = BackendService.getInstance().checkpoint();
      const result = change(state);
      if (refused(result)) {
        undo.keep();
        this.cache = parse(before);
        return { result, toKeep: null };
      }
      const changed = JSON.stringify(state) !== before;
      undo.keep();
      let toKeep: Kept | null = null;
      if (changed) {
        state.rev = Math.max(state.rev ?? 0, kept?.rev ?? 0) + 1;
        const text = JSON.stringify(state);
        try {
          localStorage.setItem(STORAGE_KEY, text);
        } catch (error) {
          console.warn('The ownership registry could not be saved', error);
          undo();
          this.cache = parse(before);
          return { result: { ok: false, reason: 'The change could not be saved, so nothing was changed.' } as T, toKeep: null };
        }
        this.cachedText = text;
        toKeep = { rev: state.rev, text };
      }
      this.cache = state;
      // Only a real change is announced: a check that found nothing to do must not set off another round of checks
      if (changed) this.tell();
      return { result, toKeep };
    };

    const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined;
    if (locks?.request) {
      return locks.request(LOCK_NAME, async () => {
        const done = run(await readKept());
        // Written to the browser's own copy before the lock is let go, so the next holder reads it
        if (done.toKeep) await keep(done.toKeep);
        return done.result;
      }) as Promise<T>;
    }
    // No cross-tab lock in this browser: one at a time within this tab is the best there is
    const alone = () => run(null).result;
    const next = this.queue.then(alone, alone);
    this.queue = next.catch(() => undefined);
    return next;
  }

  /** The same, with the server holding the lock and the document. */
  private async transactOnServer<T>(change: (state: RegistryState) => T, retried = false): Promise<T> {
    const link = this.link!;
    let granted: { token: string; text: string };
    try {
      granted = await link.post<{ token: string; text: string }>('/lock', { client: link.clientId });
    } catch {
      return OFFLINE as T;
    }

    const state = parse(granted.text);
    const undo = BackendService.getInstance().checkpoint();
    let result: T;
    try {
      result = change(state);
    } catch (error) {
      undo();
      void link.post('/commit', { token: granted.token, text: null }).catch(() => undefined);
      throw error;
    }

    let text = refused(result) ? null : JSON.stringify(state);
    let kept = state;
    try {
      const done = await link.post<{ text?: string }>('/commit', { token: granted.token, text });
      // The server may have settled payments in it (a game server marks payouts paid): keep its copy
      if (text !== null && typeof done.text === 'string') {
        text = done.text;
        kept = parse(done.text);
      }
    } catch (error) {
      // The server never took the change: put this player's account back as it was
      undo();
      // A slow phone let the lock run out before its change arrived: once more, with a fresh lock
      if (!retried && error instanceof RefusedByServer && error.status === 409 && /took too long/.test(error.message)) return this.transactOnServer(change, true);
      Registry.onRefused?.();
      if (error instanceof RefusedByServer && error.status === 409 && !/took too long/.test(error.message)) return { ok: false, reason: error.message } as T;
      return OFFLINE as T;
    }
    // Kept by the server: now the money that moved with it can be told
    undo.keep();
    if (text !== null && text !== this.cachedText) {
      this.cachedText = text;
      this.cache = kept;
      this.tell();
    }
    return result;
  }

  /** Called when the server refused a change, so the game can show the money as the server holds it again */
  public static onRefused: (() => void) | null = null;

  /** A new id that no other record in the registry has. Call inside `transact`. */
  public static nextId(state: RegistryState, prefix: string): string {
    state.serial += 1;
    return `${prefix}_${state.serial.toString(36)}_${Math.floor(Math.random() * 1e6).toString(36)}`;
  }
}
