import { carryLagosSpot } from './LagosMoves';
import { isTraitId } from '../life/Traits';
import { MAX_SLIPS, type Payslip, type TaxBook } from '../life/Tax';
import { applyRealPrices } from './RealPrices';
import {
  type PlayerAccount,
  type Item,
  type BusinessEnterprise,
  type BusinessType,
  type PropertyStatus,
  type TransactionRecord,
  type SavedWorldState,
  INITIAL_PLAYER_DATA,
  DEFAULT_BUSINESSES,
  DEFAULT_PROPERTIES,
  DEFAULT_CAREER,
  SAVE_SCHEMA_VERSION,
} from './types';

export interface LoadedAccount {
  account: PlayerAccount;
  /** Paths of saved values that were the wrong type or out of range and had to be replaced */
  repaired: string[];
  savedVersion: number;
}

const ITEM_CATEGORIES: ReadonlySet<string> = new Set([
  'food', 'tool', 'document', 'key', 'gadget', 'medicine', 'luxury', 'electronics',
]);
const PROPERTY_STATUSES: ReadonlySet<string> = new Set([
  'available', 'rented', 'owned', 'unavailable', 'unowned', 'purchased',
]);
const SAVED_CITIES: ReadonlySet<string> = new Set(['lagos', 'abuja', 'port_harcourt']);

/**
 * How far a saved spot may be from each city's centre. A spot outside is not a place in that city
 * (a damaged save), so it is brought back to the edge. Measured 14 Nov 2026: Lagos's places reach
 * 6,640 m up the expressway (z -6,640, past the airport), and x 1,060 and z 900 on Victoria Island and Eko Atlantic; Abuja's buildings x -620 to 620 and z -290
 * to 850; Port Harcourt's x -580 to 560 and z -300 to 580. Each box leaves a few hundred metres
 * beyond the last building. It was a flat 400 m, which put anyone saved further out (43 of
 * Lagos's 61 ride destinations) back toward the centre on every reload.
 */
export const SAVED_CITY_BOUNDS: Readonly<Record<string, { minX: number; maxX: number; minZ: number; maxZ: number }>> = {
  lagos: { minX: -1000, maxX: 28_600, minZ: -7500, maxZ: 1300 },
  abuja: { minX: -1000, maxX: 1000, minZ: -1000, maxZ: 1500 },
  port_harcourt: { minX: -1000, maxX: 1000, minZ: -1000, maxZ: 1000 },
};
const BUSINESS_TYPES: ReadonlySet<string> = new Set([
  'restaurant', 'supermarket', 'pharmacy', 'fashion shop', 'phone shop', 'mechanic', 'salon',
  'barbershop', 'hotel', 'logistics', 'filling station', 'tech company', 'transport business',
]);

/** A kiosk the player registered. It is not in the catalogue, so its name and place are theirs. */
function registeredBusiness(s: Raw): BusinessEnterprise | null {
  const id = typeof s.id === 'string' ? s.id : '';
  if (!id.startsWith('reg_') || id.length > 40) return null;
  const name = typeof s.name === 'string' ? s.name.trim().slice(0, 32) : '';
  if (name.length < 2) return null;
  const cityId = typeof s.cityId === 'string' && SAVED_CITIES.has(s.cityId) ? s.cityId : undefined;
  const spot = isRecord(s.streetPosition) && Number.isFinite(s.streetPosition.x) && Number.isFinite(s.streetPosition.z)
    ? { x: Number(s.streetPosition.x), y: 0, z: Number(s.streetPosition.z) }
    : undefined;
  const kind: BusinessType = typeof s.type === 'string' && BUSINESS_TYPES.has(s.type) ? (s.type as BusinessType) : 'restaurant';
  return {
    id,
    name,
    ...(cityId ? { cityId } : {}),
    ...(typeof s.districtId === 'string' ? { districtId: s.districtId.slice(0, 40) } : {}),
    type: kind,
    category: typeof s.category === 'string' && s.category ? s.category.slice(0, 48) : 'Kiosk',
    icon: typeof s.icon === 'string' && s.icon ? s.icon.slice(0, 8) : '🏪',
    ...(typeof s.logo === 'string' ? { logo: s.logo.slice(0, 16) } : {}),
    purchasePrice: Math.max(0, Math.round(Number(s.purchasePrice) || 0)),
    baseIncomePerCycle: Math.max(0, Math.round(Number(s.baseIncomePerCycle) || 0)),
    owned: s.owned === true,
    pendingRevenue: Math.max(0, Math.round(Number(s.pendingRevenue) || 0)),
    level: Math.max(1, Math.round(Number(s.level) || 1)),
    upgrades: [],
    ...(spot ? { streetPosition: spot } : {}),
  };
}

type Raw = Record<string, any>;
const isRecord = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);

/** The tax book: whole naira, never below zero, the latest payslips only */
function sanitizeTax(saved: Raw): TaxBook {
  const money = (v: unknown) => (Number.isFinite(v) ? Math.max(0, Math.round(v as number)) : 0);
  const text = (v: unknown, fallback = '') => (typeof v === 'string' ? v.slice(0, 80) : fallback);
  const month = String(saved.month);
  const slips: Payslip[] = Array.isArray(saved.slips)
    ? saved.slips
        .filter((s: unknown): s is Raw => isRecord(s) && Number.isFinite(s.gross) && Number.isFinite(s.net))
        .slice(-MAX_SLIPS)
        .map((s: Raw) => ({
          month: /^\d{4}-\d{2}$/.test(String(s.month)) ? String(s.month) : month,
          date: text(s.date),
          employer: text(s.employer, 'Employer'),
          title: text(s.title, 'Wage'),
          gross: money(s.gross),
          relief: money(s.relief),
          paye: money(s.paye),
          net: money(s.net),
          monthGross: money(s.monthGross),
          monthPaye: money(s.monthPaye),
          rate: Number.isFinite(s.rate) ? Math.min(1, Math.max(0, s.rate)) : 0,
          office: text(s.office),
        }))
    : [];
  return {
    month,
    gross: money(saved.gross),
    paye: money(saved.paye),
    rent: money(saved.rent),
    year: /^\d{4}$/.test(String(saved.year)) ? String(saved.year) : month.slice(0, 4),
    yearGross: money(saved.yearGross),
    yearPaye: money(saved.yearPaye),
    yearVat: money(saved.yearVat),
    slips,
  };
}

export function createFreshAccount(): PlayerAccount {
  return applyRealPrices(structuredClone(INITIAL_PLAYER_DATA));
}

/**
 * Rebuilds an account from untrusted saved JSON. Every field is type-checked and clamped,
 * static catalogue data (prices, names) always comes from code, and anything unusable falls
 * back to the default for that one field instead of discarding the whole save.
 */
export function sanitizeAccount(saved: Raw, repaired: string[] = []): PlayerAccount {
  const base = createFreshAccount();

  // A value that is simply absent (older save) takes the default silently; a wrong one is reported.
  const num = (value: unknown, fallback: number, path: string, min = -Infinity, max = Infinity): number => {
    if (typeof value === 'number' && Number.isFinite(value)) {
      if (value < min || value > max) {
        repaired.push(path);
        return Math.min(max, Math.max(min, value));
      }
      return value;
    }
    if (value !== undefined && value !== null) repaired.push(path);
    return fallback;
  };
  const str = (value: unknown, fallback: string, path: string): string => {
    if (typeof value === 'string' && value.length > 0) return value;
    if (value !== undefined && value !== null) repaired.push(path);
    return fallback;
  };
  const list = (value: unknown, path: string): Raw[] | null => {
    if (Array.isArray(value)) return value.filter(isRecord);
    if (value !== undefined && value !== null) repaired.push(path);
    return null;
  };

  const bank = isRecord(saved.bank) ? saved.bank : {};
  const stats = isRecord(saved.stats) ? saved.stats : {};
  const skills = isRecord(saved.skills) ? saved.skills : {};
  const career = isRecord(saved.career) ? saved.career : {};

  const bankRows = list(bank.transactions, 'bank.transactions');
  const inventoryRows = list(saved.inventory, 'inventory');
  const historyRows = list(saved.transactionHistory, 'transactionHistory');
  const savedBusinesses = list(saved.businesses, 'businesses') || [];
  const savedProperties = list(saved.properties, 'properties') || [];

  const inventory: Item[] = inventoryRows
    ? inventoryRows
        .filter((i) => typeof i.id === 'string' && typeof i.name === 'string' && Number.isFinite(i.quantity) && i.quantity >= 1)
        .map((i) => ({
          id: i.id,
          name: i.name,
          category: ITEM_CATEGORIES.has(i.category) ? i.category : 'tool',
          icon: typeof i.icon === 'string' ? i.icon : '📦',
          description: typeof i.description === 'string' ? i.description : '',
          price: num(i.price, 0, `inventory.${i.id}.price`, 0),
          quantity: Math.floor(i.quantity),
          usable: i.usable === true,
          ...(typeof i.energyRestore === 'number' && Number.isFinite(i.energyRestore) ? { energyRestore: i.energyRestore } : {}),
        }))
    : base.inventory;

  const transactionHistory: TransactionRecord[] = historyRows
    ? historyRows
        .filter((t) => typeof t.id === 'string' && typeof t.type === 'string' && Number.isFinite(t.amount))
        .slice(0, 50)
        .map((t) => ({
          id: t.id,
          playerId: typeof t.playerId === 'string' ? t.playerId : base.id,
          type: t.type,
          amount: t.amount,
          timestamp: typeof t.timestamp === 'string' ? t.timestamp : '',
          description: typeof t.description === 'string' ? t.description : '',
          source: t.source === 'bank' ? 'bank' : 'wallet',
          ...(Number.isFinite(t.vat) && t.vat > 0 ? { vat: Math.round(t.vat) } : {}),
          ...(Number.isFinite(t.paye) && t.paye > 0 ? { paye: Math.round(t.paye) } : {}),
        }))
    : base.transactionHistory;

  const shift = saved.activeJobShift;
  const loan = saved.activeLoan;
  const world = saved.worldState;

  const claims: Record<string, number> = {};
  if (isRecord(saved.claims)) {
    for (const [key, at] of Object.entries(saved.claims)) {
      if (typeof at === 'number' && Number.isFinite(at)) claims[key] = at;
    }
  }

  const relationships: Record<string, number> = {};
  if (isRecord(saved.relationships)) {
    for (const [who, level] of Object.entries(saved.relationships)) {
      if (typeof level === 'number' && Number.isFinite(level)) relationships[who] = Math.min(100, Math.max(0, level));
    }
  }

  const investments: PlayerAccount['investments'] = {};
  if (isRecord(saved.investments)) {
    for (const [ticker, held] of Object.entries(saved.investments)) {
      if (isRecord(held) && Number.isFinite(held.units) && held.units > 0 && Number.isFinite(held.spent)) {
        investments[ticker] = { units: Math.floor(held.units), spent: Math.max(0, Math.round(held.spent)) };
      }
    }
  }

  const threads: PlayerAccount['threads'] = {};
  if (isRecord(saved.threads)) {
    for (const [who, thread] of Object.entries(saved.threads)) {
      if (!isRecord(thread) || !Array.isArray(thread.messages)) continue;
      const messages = thread.messages
        .filter((m: unknown) => isRecord(m) && (m.from === 'me' || m.from === 'them') && typeof m.text === 'string')
        .slice(-40)
        .map((m: Raw) => ({ from: m.from, text: String(m.text).slice(0, 240), at: typeof m.at === 'string' ? m.at : '' }));
      threads[who] = { messages, unread: Number.isFinite(thread.unread) ? Math.max(0, Math.floor(thread.unread)) : 0 };
    }
  }

  // Leases: rent paid up to a day, rent owed, and a quit notice (src/life/Dues.ts)
  const leases: NonNullable<PlayerAccount['leases']> = {};
  if (isRecord(saved.leases)) {
    for (const [propId, lease] of Object.entries(saved.leases)) {
      if (!isRecord(lease) || !Number.isFinite(lease.paidUntil)) continue;
      leases[propId] = {
        paidUntil: Math.floor(lease.paidUntil),
        arrears: Number.isFinite(lease.arrears) ? Math.max(0, Math.round(lease.arrears)) : 0,
        ...(Number.isFinite(lease.noticeDay) ? { noticeDay: Math.floor(lease.noticeDay) } : {}),
      };
    }
  }

  let worldState: SavedWorldState | undefined;
  if (isRecord(world) && SAVED_CITIES.has(world.cityId) && Number.isFinite(world.x) && Number.isFinite(world.z)) {
    worldState = {
      cityId: world.cityId,
      x: Math.min(SAVED_CITY_BOUNDS[world.cityId].maxX, Math.max(SAVED_CITY_BOUNDS[world.cityId].minX, world.x)),
      z: Math.min(SAVED_CITY_BOUNDS[world.cityId].maxZ, Math.max(SAVED_CITY_BOUNDS[world.cityId].minZ, world.z)),
      rotationY: Number.isFinite(world.rotationY) ? world.rotationY : 0,
      hour: num(world.hour, 13.3, 'worldState.hour', 0, 24),
      day: Math.floor(num(world.day, 0, 'worldState.day', 0)),
      ...(typeof world.weather === 'string' ? { weather: world.weather } : {}),
      ...(world.clockMode === 'REAL_TIME' || world.clockMode === 'SIMULATED_TIME' ? { clockMode: world.clockMode } : {}),
      ...(world.inTransit === true ? { inTransit: true } : {}),
      ...(typeof world.rideTo === 'string' && world.rideTo ? { rideTo: world.rideTo.slice(0, 120) } : {}),
    };
  } else if (world !== undefined && world !== null) {
    repaired.push('worldState');
  }

  return {
    schemaVersion: SAVE_SCHEMA_VERSION,
    id: str(saved.id, base.id, 'id'),
    username: str(saved.username, base.username, 'username'),
    phoneNumber: str(saved.phoneNumber, base.phoneNumber, 'phoneNumber'),
    originDestiny: ['nepo', 'lapo', 'tech_bro'].includes(saved.originDestiny) ? saved.originDestiny : undefined,
    destinyTitle: typeof saved.destinyTitle === 'string' ? saved.destinyTitle : undefined,
    trait: isTraitId(saved.trait) ? saved.trait : undefined,
    skillCarry: isRecord(saved.skillCarry)
      ? Object.fromEntries(Object.entries(saved.skillCarry).filter(([, v]) => typeof v === 'number' && v > 0 && v < 1))
      : undefined,
    walletCash: Math.round(num(saved.walletCash, base.walletCash, 'walletCash', 0)),
    walletUsd: Math.round(num(saved.walletUsd, base.walletUsd ?? 0, 'walletUsd', 0)),
    walletGbp: Math.round(num(saved.walletGbp, base.walletGbp ?? 0, 'walletGbp', 0)),
    bank: {
      accountNumber: str(bank.accountNumber, base.bank.accountNumber, 'bank.accountNumber'),
      bankName: str(bank.bankName, base.bank.bankName, 'bank.bankName'),
      balance: Math.round(num(bank.balance, base.bank.balance, 'bank.balance', 0)),
      transactions: bankRows
        ? bankRows
            .filter((t) => typeof t.id === 'string' && Number.isFinite(t.amount))
            .slice(0, 25)
            .map((t) => ({
              id: t.id,
              type: t.type === 'debit' ? 'debit' : 'credit',
              amount: t.amount,
              description: typeof t.description === 'string' ? t.description : '',
              timestamp: typeof t.timestamp === 'string' ? t.timestamp : '',
            }))
        : base.bank.transactions,
    },
    stats: {
      health: num(stats.health, 100, 'stats.health', 0, 100),
      energy: num(stats.energy, base.stats.energy, 'stats.energy', 0, 100),
      hunger: num(stats.hunger, base.stats.hunger, 'stats.hunger', 0, 100),
      fun: num(stats.fun, base.stats.fun ?? 70, 'stats.fun', 0, 100),
      social: num(stats.social, base.stats.social ?? 60, 'stats.social', 0, 100),
      hygiene: num(stats.hygiene, base.stats.hygiene ?? 75, 'stats.hygiene', 0, 100),
      bladder: num(stats.bladder, base.stats.bladder ?? 70, 'stats.bladder', 0, 100),
      streetCred: num(stats.streetCred, base.stats.streetCred, 'stats.streetCred', 0, 100),
    },
    skills: {
      coding: num(skills.coding, base.skills?.coding ?? 1, 'skills.coding', 1, 10),
      charisma: num(skills.charisma, base.skills?.charisma ?? 1, 'skills.charisma', 1, 10),
      music: num(skills.music, base.skills?.music ?? 1, 'skills.music', 1, 10),
      hustle: num(skills.hustle, base.skills?.hustle ?? 1, 'skills.hustle', 1, 10),
      fitness: num(skills.fitness, base.skills?.fitness ?? 1, 'skills.fitness', 1, 10),
      cooking: num(skills.cooking, base.skills?.cooking ?? 1, 'skills.cooking', 1, 10),
      craft: num(skills.craft, base.skills?.craft ?? 1, 'skills.craft', 1, 10),
      driving: num(skills.driving, base.skills?.driving ?? 1, 'skills.driving', 1, 10),
      academics: num(skills.academics, base.skills?.academics ?? 1, 'skills.academics', 1, 10),
    },
    inventory,
    businesses: [
      ...DEFAULT_BUSINESSES.map((def) => {
        const s = savedBusinesses.find((b) => b.id === def.id);
        if (!s) return structuredClone(def);
        const savedUpgrades = list(s.upgrades, `businesses.${def.id}.upgrades`) || [];
        return {
          ...structuredClone(def),
          owned: s.owned === true,
          pendingRevenue: Math.round(num(s.pendingRevenue, 0, `businesses.${def.id}.pendingRevenue`, 0)),
          level: num(s.level, def.level, `businesses.${def.id}.level`, 1),
          upgrades: def.upgrades.map((uDef) => ({
            ...uDef,
            purchased: savedUpgrades.some((u) => u.id === uDef.id && u.purchased === true),
          })),
        };
      }),
      ...savedBusinesses
        .filter((b) => typeof b.id === 'string' && !DEFAULT_BUSINESSES.some((def) => def.id === b.id))
        .map((b) => registeredBusiness(b))
        .filter((b): b is BusinessEnterprise => b !== null)
        .slice(0, 40),
    ],
    properties: DEFAULT_PROPERTIES.map((def) => {
      const s = savedProperties.find((p) => p.id === def.id);
      if (!s) return structuredClone(def);
      return {
        ...structuredClone(def),
        status: (PROPERTY_STATUSES.has(s.status) ? s.status : def.status) as PropertyStatus,
        ownerId: typeof s.ownerId === 'string' ? s.ownerId : def.ownerId,
        level: num(s.level, def.level, `properties.${def.id}.level`, 1),
        safeBalance: Math.round(num(s.safeBalance, def.safeBalance, `properties.${def.id}.safeBalance`, 0)),
      };
    }),
    career: {
      title: str(career.title, DEFAULT_CAREER.title, 'career.title'),
      rankLevel: num(career.rankLevel, DEFAULT_CAREER.rankLevel, 'career.rankLevel', 1, 3),
      xp: num(career.xp, DEFAULT_CAREER.xp, 'career.xp', 0),
      completedGigs: num(career.completedGigs, DEFAULT_CAREER.completedGigs, 'career.completedGigs', 0),
      bonusMultiplier: num(career.bonusMultiplier, DEFAULT_CAREER.bonusMultiplier, 'career.bonusMultiplier', 1, 1.5),
    },
    transactionHistory,
    activeJobShift:
      isRecord(shift) && typeof shift.jobId === 'string' && Number.isFinite(shift.startTime) && Number.isFinite(shift.duration)
        ? { jobId: shift.jobId, startTime: shift.startTime, duration: shift.duration, completed: shift.completed === true }
        : null,
    activeHousingId: typeof saved.activeHousingId === 'string' ? saved.activeHousingId : undefined,
    activeLoan:
      isRecord(loan) && typeof loan.lender === 'string' && Number.isFinite(loan.amount) && loan.amount > 0
        ? {
            lender: loan.lender,
            amount: Math.round(loan.amount),
            weeklyRepayment: Number.isFinite(loan.weeklyRepayment) ? loan.weeklyRepayment : 0,
            ...(Number.isFinite(loan.nextDueDay) ? { nextDueDay: Math.floor(loan.nextDueDay) } : {}),
            ...(Number.isFinite(loan.missed) ? { missed: Math.max(0, Math.floor(loan.missed)) } : {}),
            ...(Number.isFinite(loan.lateFees) ? { lateFees: Math.max(0, Math.round(loan.lateFees)) } : {}),
            ...(loan.everMissed === true ? { everMissed: true } : {}),
          }
        : undefined,
    ...(Number.isFinite(saved.duesDay) ? { duesDay: Math.floor(saved.duesDay) } : {}),
    ...(Object.keys(leases).length ? { leases } : {}),
    ...(isRecord(saved.evicted) && typeof saved.evicted.propId === 'string' && Number.isFinite(saved.evicted.day)
      ? { evicted: { propId: saved.evicted.propId, name: typeof saved.evicted.name === 'string' ? saved.evicted.name : 'your home', day: Math.floor(saved.evicted.day) } }
      : {}),
    ...(isRecord(saved.credit)
      ? { credit: { cleanLoans: Math.max(0, Math.floor(Number(saved.credit.cleanLoans) || 0)), missed: Math.max(0, Math.floor(Number(saved.credit.missed) || 0)) } }
      : {}),
    ...(isRecord(saved.tax) && /^\d{4}-\d{2}$/.test(String(saved.tax.month)) ? { tax: sanitizeTax(saved.tax) } : {}),
    claims,
    relationships,
    investments,
    threads,
    ...(Array.isArray(saved.releasedDeeds) ? { releasedDeeds: saved.releasedDeeds.filter((entry: unknown) => typeof entry === 'string').slice(0, 50) } : {}),
    lastRevenueAt: Number.isFinite(saved.lastRevenueAt) ? saved.lastRevenueAt : undefined,
    ...(Number.isFinite(saved.hospitalBill) && saved.hospitalBill > 0 ? { hospitalBill: Math.min(10_000_000, Math.round(saved.hospitalBill)) } : {}),
    ...(Number.isFinite(saved.lastActiveAt) ? { lastActiveAt: saved.lastActiveAt } : {}),
    worldState,
    createdAt: str(saved.createdAt, base.createdAt, 'createdAt'),
  };
}

/** Where the player stood and their registered shops' pitches, from the Lagos of layout `from` to today's */
function moveLagosSpots(saved: Raw, from: number): void {
  const move = (at: unknown, turn: 'rotationY' | null): void => {
    if (!isRecord(at) || !Number.isFinite(at.x) || !Number.isFinite(at.z)) return;
    const to = carryLagosSpot({ x: at.x, z: at.z, yaw: turn && Number.isFinite(at[turn]) ? at[turn] : 0 }, from);
    at.x = to.x;
    at.z = to.z;
    if (turn) at[turn] = to.yaw;
  };
  if (isRecord(saved.worldState) && saved.worldState.cityId === 'lagos') move(saved.worldState, 'rotationY');
  if (Array.isArray(saved.businesses)) for (const biz of saved.businesses) if (isRecord(biz) && (biz.cityId ?? 'lagos') === 'lagos') move(biz.streetPosition, null);
}

/**
 * Parses a saved account string. Returns null when the text is not a usable save at all
 * (the caller keeps a backup copy and starts a new account).
 */
export function parseSavedAccount(json: string): LoadedAccount | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return null;
  }
  if (!isRecord(parsed)) return null;

  // Saves written before versioning existed count as version 1.
  const savedVersion = typeof parsed.schemaVersion === 'number' ? parsed.schemaVersion : 1;

  // Version 1 -> 2 only added fields (claims, lastRevenueAt, worldState), which sanitizeAccount
  // fills with defaults. Version 2 -> 3 added `trait` and `skillCarry`: a save from before has no
  // trait, and the player is asked once to pick one. Version 3 -> 4 added weekly dues (`duesDay`,
  // `leases`, the loan's schedule, `credit`, `evicted`): a save from before has none, and the
  // first settle starts the schedules from that day, so nothing is charged for weeks gone by.
  // Version 4 -> 5 added hard currency pockets (`walletUsd`, `walletGbp`): older saves get 0.
  // Version 5 -> 6: Lagos laid out afresh, the expressway running north off Broad Street. Spots on
  // the ground are carried over (src/backend/LagosMoves.ts); the caller keeps a copy of the old save.
  // Version 6 -> 7: Victoria Island over its bridge, and the places that went there.
  // Version 7 -> 8: Ikoyi, and Banana Island where it is, over the causeway from it.
  // Version 8 -> 9: Lekki, down the road to Epe.
  if (savedVersion < 10) moveLagosSpots(parsed, savedVersion < 6 ? 1 : savedVersion - 4);
  // A future shape change converts `parsed` here, one step per version.

  const repaired: string[] = [];
  const account = sanitizeAccount(parsed, repaired);
  return { account: applyRealPrices(account), repaired, savedVersion };
}
