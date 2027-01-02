import { denied } from './CloudSyncService';
import { keptRevision } from '../realestate/Registry';
import { SERVER_URL } from '../realestate/ServerLink';

/**
 * A life in a file, on the test versions only: saved out of this browser, and loaded into another.
 *
 * Every test version is a page of its own with its own storage, so it opens on a new, poor life.
 * "Save my life" writes everything the game keeps in this browser to a file; "Load my life" puts
 * such a file in place of what is here. The file is the browser's storage as it stands, name by
 * name, so a copy of it taken by hand loads too. Only the game's own names are ever written or
 * read: never a sign-in, a server's address or anything another page left beside them.
 */

const ACCOUNT = 'nigeria_life_account_data_v1';
const CHARACTER = 'nigeria_life_character_v2';
const REGISTRY = 'nigeria_life_world_registry_v1';
const FLEET = 'nigeria_life_fleet_v1';
/** What suits this screen and this machine: a computer's choices would be too much for a phone */
const THIS_DEVICE = new Set(['nigerialife.graphics', 'nl_text', 'nl_load_times_v1']);
const LARGEST_FILE = 10_000_000;

/**
 * Is this page a test version? Told by its address: Vercel gives a branch's page
 * nigeria-life-git-<branch>-… and a single build's page nigeria-life-<nine letters>-…; the live
 * page is nigeria-life.vercel.app, and GitHub's copy is on github.io. With a game server the life
 * is the server's to keep, so there is nothing to load there.
 */
export function isTestVersion(host = window.location.hostname, server = SERVER_URL): boolean {
  if (server) return false;
  return /^nigeria-life-git-(?!main-).+\.vercel\.app$/.test(host) || /^nigeria-life-[a-z0-9]{9}-daveemin0-sudos-projects\.vercel\.app$/.test(host);
}

const isGameKey = (key: string) => /^(nigeria_|nigerialife\.|nl_|nl-)/.test(key);
/** Goes into the file, and is taken from it */
const carried = (key: string) => isGameKey(key) && !THIS_DEVICE.has(key) && (key === REGISTRY || !denied(key));
/** Belongs to the life that is here now, so it goes when another takes its place (with the old copies of it) */
const replaced = (key: string) => carried(key) || key.startsWith(REGISTRY) || key.startsWith(`${ACCOUNT}__backup`);

type Raw = Record<string, any>;
const read = (text: string | undefined): Raw | null => {
  try {
    const value = JSON.parse(text ?? 'null');
    return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
};

export interface LifeInFile {
  /** The player this life is (`main`, or one started since) */
  player: string;
  name: string;
  naira: number;
  usd: number;
  gbp: number;
  businesses: number;
  vehicles: number;
  plots: number;
  buildings: number;
  planes: number;
}

export interface LifeFile {
  keys: Record<string, string>;
  lives: LifeInFile[];
}

const suffix = (player: string) => (player === 'main' ? '' : `__player_${player}`);

/** Every life in a set of stored names, with what each owns */
function livesIn(keys: Record<string, string>): LifeInFile[] {
  const registry = read(keys[REGISTRY]) ?? {};
  const out: LifeInFile[] = [];
  for (const key of Object.keys(keys)) {
    const player = key === ACCOUNT ? 'main' : key.match(/^nigeria_life_account_data_v1__player_([a-z0-9_-]+)$/)?.[1];
    if (!player) continue;
    const account = read(keys[key]);
    if (!account || !Number.isFinite(account.walletCash) || !Number.isFinite(account.bank?.balance)) continue;
    const mine = Object.entries((registry.titles ?? {}) as Raw).filter(([, title]) => title?.ownerId === `local:${player}`).map(([id]) => id);
    const plots = mine.filter((id) => id.startsWith('plot:')).map((id) => id.slice(5));
    let planes: unknown = null;
    try {
      planes = JSON.parse(keys[`${FLEET}${suffix(player)}`] ?? 'null');
    } catch {
      // No hangar that can be read
    }
    const name = read(keys[`${CHARACTER}${suffix(player)}`])?.name;
    out.push({
      player,
      name: typeof name === 'string' && name ? name : 'A new life',
      naira: account.walletCash + account.bank.balance,
      usd: Number(account.walletUsd) || 0,
      gbp: Number(account.walletGbp) || 0,
      businesses: Array.isArray(account.businesses) ? account.businesses.filter((b: Raw) => b?.owned === true).length : 0,
      vehicles: mine.filter((id) => id.startsWith('vehicle:')).length,
      plots: plots.length,
      buildings: plots.filter((id) => registry.buildings?.[id]).length,
      planes: Array.isArray(planes) ? planes.length : 0,
    });
  }
  return out.sort((a, b) => Number(b.player === 'main') - Number(a.player === 'main'));
}

function stored(wanted: (key: string) => boolean): Record<string, string> {
  const out: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && wanted(key)) out[key] = localStorage.getItem(key) ?? '';
  }
  return out;
}

/** The lives kept in this browser now */
export const livesHere = (): LifeInFile[] => livesIn(stored(carried));

/** Writes every life in this browser to a file. The game must have saved itself first. */
export function saveLifeFile(name: string): void {
  const text = JSON.stringify(stored(carried));
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  link.download = `nigeria-life-${name.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) || 'my-life'}-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}

/** Reads a file and says whose life it is. Nothing is changed. Null: it is not a saved life. */
export async function readLifeFile(file: File): Promise<LifeFile | null> {
  if (file.size > LARGEST_FILE) return null;
  const all = read(await file.text().catch(() => ''));
  if (!all) return null;
  const keys: Record<string, string> = {};
  for (const [key, value] of Object.entries(all)) if (typeof value === 'string' && carried(key)) keys[key] = value;
  // Who owns what must be readable if it is there: without it the land and the cars would be lost without a word
  if (REGISTRY in keys && !read(keys[REGISTRY])) return null;
  const lives = livesIn(keys);
  return lives.length ? { keys, lives } : null;
}

/**
 * Puts the file's lives in place of what is here, then opens the game on them. False: this
 * browser could not hold them, and everything is as it was.
 */
export async function loadLifeFile(file: LifeFile): Promise<boolean> {
  const before = stored(replaced);
  // The browser's second copy of the registry wins if its number is higher (see Registry), and the
  // running game may still be writing to it: the file's goes in well above both
  const rev = (text: string | undefined) => Number(read(text)?.rev) || 0;
  const registry = { ...(read(file.keys[REGISTRY]) ?? { version: 1 }), rev: Math.max(rev(file.keys[REGISTRY]), rev(before[REGISTRY]), await keptRevision()) + 1000 };
  const put = (keys: Record<string, string>) => {
    for (const key of Object.keys(stored(replaced))) localStorage.removeItem(key);
    for (const [key, value] of Object.entries(keys)) localStorage.setItem(key, value);
  };
  try {
    put({ ...file.keys, [REGISTRY]: JSON.stringify(registry) });
  } catch {
    put(before);
    return false;
  }
  // The game on screen is still the old life, and saves itself as the page goes: from here it writes nothing
  Storage.prototype.setItem = () => undefined;
  Storage.prototype.removeItem = () => undefined;
  const url = new URL(window.location.href);
  if (file.lives[0].player === 'main') url.searchParams.delete('player');
  else url.searchParams.set('player', file.lives[0].player);
  if (url.href === window.location.href) window.location.reload();
  else window.location.replace(url.href);
  return true;
}
