import { isTraitId, needRate, skillRate, tradePrice, traitById, type TraitId } from '../life/Traits';
import { profileKey } from './Profile';
import { Activity } from '../life/Activity';
import { isHomeRent, labelOfDay, lagosMonth, monthOfDay, payeNote, rollBook, takeHome, taxOffice, vatIn, workPayslip, MAX_SLIPS, type Payslip, type TaxBook } from '../life/Tax';
import {
  type PlayerAccount,
  type BusinessEnterprise,
  type BusinessType,
  type PlayerStats,
  type PlayerSkills,
  type Item,
  type OriginDestiny,
  type JobListing,
  type TransactionRecord,
  type TransactionType,
  type SavedWorldState,
  type PhoneMessage,
  type PhoneThread,
  DEFAULT_JOBS,
} from './types';
import { TransactionService, CREDIT_TYPES, type ProcessTransactionRequest, type TransactionResult } from './TransactionService';
import { createFreshAccount, parseSavedAccount } from './SaveSchema';
import { WorldDataManager } from '../world/data/WorldDataManager';
import { emitGameEvent } from '../game/GameEvents';
import {
  type HardKind,
  buyCost,
  sellProceeds,
  formatHard,
  FX_BUY,
  FX_SELL,
} from '../life/HardCurrency';

type ListenerCallback = (data: PlayerAccount) => void;

/** How fast each need runs down while the game is shut, a point an hour, and the least time away leaves it at */
const AWAY_PER_HOUR = { hunger: 5.5, energy: 4, fun: 4.5, social: 3, hygiene: 3.5, bladder: 7 } as const;
const AWAY_FLOOR = 25;

/** Businesses pay out once per cycle while the game is open */
const REVENUE_CYCLE_MS = 45000;

/** Milliseconds between getData's looks at the stored copy of the account (see getData) */
const LOOK_AGAIN_MS = 250;

/** What a collapse's emergency treatment costs, paid at the hospital's desk */
export const COLLAPSE_BILL = 2500;

export class BackendService {
  /** What the law adds to every business's takings (a tax cut), set by the game */
  public static revenueBoost: () => number = () => 1;
  /** What a business takes in one payout, given its own (staff and branches add to it; set by the game) */
  public static takings: (biz: BusinessEnterprise, own: number) => number = (_biz, own) => own;
  /** A business that trades from stock (a supermarket): what some payouts' trade took, or null to use its takings */
  public static sales: (biz: BusinessEnterprise, cycles: number) => number | null = () => null;
  /** Told what each business took, as it comes in (for the day's report) */
  public static onTakings: (bizId: string, amount: number) => void = () => {};
  /**
   * The share of its takings a business keeps for the hours just gone, given NEPA's light where
   * it stands and the backup it has bought (set by the game; src/life/Grid.ts)
   */
  public static powerShare: (biz: BusinessEnterprise, hours: number) => number = () => 1;
  private static instance: BackendService;
  private readonly STORAGE_KEY = profileKey('nigeria_life_account_data_v1');
  private readonly BACKUP_KEY = profileKey('nigeria_life_account_data_v1__backup');
  /** The save as it was before Lagos was laid out afresh, kept on this device (the prefix keeps it out of the account's copy) */
  private readonly OLD_LAGOS_KEY = profileKey('nigeria_life_account_data_v1__backup_old_lagos');
  private data: PlayerAccount;
  /** When getData last read the stored copy (performance.now) */
  private lastLookAt = -Infinity;
  /** The exact save text this tab last wrote or loaded. If storage holds anything else, another tab has saved. */
  private lastSavedText: string | null = null;
  /** Money movements this tab made in the last few seconds, kept so a save from another tab cannot erase them */
  private recentTransactions: { record: TransactionRecord; at: number }[] = [];
  private listeners: ListenerCallback[] = [];
  private passiveInterval: number | null = null;
  private txService = TransactionService.getInstance();

  /** Set when the saved game needed repair or could not be read; shown to the player once at startup */
  public loadNotice: string | null = null;

  private constructor() {
    this.data = this.loadAtStartup();
    this.syncPropertiesToWorld();
    this.startPassiveIncomeTimer();

    window.addEventListener('storage', (e) => {
      if (e.key === this.STORAGE_KEY) {
        this.syncFromStorage();
      }
    });
  }

  public static getInstance(): BackendService {
    if (!BackendService.instance) {
      BackendService.instance = new BackendService();
    }
    return BackendService.instance;
  }

  private readStoredText(): string | null {
    try {
      return localStorage.getItem(this.STORAGE_KEY);
    } catch (e) {
      console.warn('Saved game storage is unavailable', e);
      return null;
    }
  }

  private loadAtStartup(): PlayerAccount {
    const stored = this.readStoredText();
    this.lastSavedText = stored;
    if (!stored) return createFreshAccount();

    const loaded = parseSavedAccount(stored);
    if (!loaded) {
      this.keepBackup(stored);
      console.warn('Saved game was unreadable. A copy was kept and a new account started.');
      this.loadNotice = '⚠️ Your saved game could not be read. A backup copy was kept and a new game started.';
      return createFreshAccount();
    }

    if (loaded.repaired.length > 0) {
      this.keepBackup(stored);
      console.warn('Saved game had invalid values that were reset:', loaded.repaired);
      this.loadNotice = `⚠️ Your saved game had ${loaded.repaired.length} damaged value(s) that were reset. A backup of the original was kept.`;
    }

    if (loaded.savedVersion < 7) {
      try {
        if (localStorage.getItem(this.OLD_LAGOS_KEY) === null) localStorage.setItem(this.OLD_LAGOS_KEY, stored);
      } catch {
        // No room for a second copy: the save itself is only written over once this one has loaded
      }
    }

    // Revenue only accrues while the game is open: carry over at most one cycle from the last session.
    const now = Date.now();
    loaded.account.lastRevenueAt = Math.max(loaded.account.lastRevenueAt ?? now, now - REVENUE_CYCLE_MS);
    return loaded.account;
  }

  private keepBackup(raw: string): void {
    try {
      localStorage.setItem(this.BACKUP_KEY, raw);
    } catch {
      // Storage full or unavailable
    }
  }

  /**
   * Tabs of one browser share this save. If another tab has written since we last looked, take
   * its version before changing anything, so the tabs never overwrite each other's progress.
   * Money this tab moved in the same instant, which the other tab had not seen yet, is carried over.
   */
  private syncFromStorage(): boolean {
    const stored = this.readStoredText();
    if (stored === null || stored === this.lastSavedText) return false;

    const loaded = parseSavedAccount(stored);
    this.lastSavedText = stored;
    if (!loaded) return false;

    const now = Date.now();
    this.recentTransactions = this.recentTransactions.filter((t) => now - t.at < 10000);
    const known = new Set(loaded.account.transactionHistory.map((t) => t.id));
    const unseen = this.recentTransactions.filter((t) => !known.has(t.record.id));

    this.data = loaded.account;
    for (const t of unseen) {
      this.txService.apply(this.data, t.record);
    }
    this.syncPropertiesToWorld();
    if (unseen.length > 0) {
      this.saveData();
    } else {
      this.notifyListeners();
    }
    return true;
  }

  /** Replace the whole account, for example from an imported backup. The data is validated like any save. */
  public replaceAccount(rawAccount: unknown): boolean {
    const loaded = parseSavedAccount(JSON.stringify(rawAccount));
    if (!loaded) return false;
    this.data = loaded.account;
    this.recentTransactions = [];
    this.syncPropertiesToWorld();
    this.saveData();
    return true;
  }

  public syncPropertiesToWorld(): void {
    const worldMgr = WorldDataManager.getInstance();
    for (const prop of this.data.properties) {
      const mappedStatus = prop.status === 'unowned' ? 'available' : prop.status === 'purchased' ? 'owned' : prop.status;
      worldMgr.updatePropertyStatus(prop.id, mappedStatus, prop.ownerId);
    }
  }

  public processTransaction(req: ProcessTransactionRequest, fresh = true): TransactionResult {
    // Inside `edit` the account is not reloaded halfway (fresh = false)
    if (fresh) this.syncFromStorage();
    // A trait can make food, fares and fuel cheaper (src/life/Traits.ts)
    if (req.type === 'FOOD_PURCHASE' || req.type === 'TRAVEL_COST') {
      const amount = tradePrice(this.data.trait, req.type === 'FOOD_PURCHASE' ? 'food' : 'transport', req.amount);
      if (amount !== req.amount) req = { ...req, amount };
    }
    const cashBefore = this.data.walletCash;
    const bankBefore = this.data.bank.balance;
    const res = this.txService.process(this.data, req);
    if (res.success) {
      const at = Date.now();
      for (const record of res.records) {
        this.recentTransactions.push({ record, at });
      }
      this.noteTax(req, res.records);
      this.saveData();
      // On a game server the server holds the money: tell it what was done here
      const cash = this.data.walletCash - cashBefore;
      const bank = this.data.bank.balance - bankBefore;
      if (cash + bank !== 0) Activity.emit({ kind: 'money', type: req.type, amount: cash + bank, what: req.description });
      if (this.authority && !this.settling && (cash !== 0 || bank !== 0)) {
        const holding = this.heldReports[this.heldReports.length - 1];
        if (holding) holding.push([cash, bank, `${req.type}: ${req.description}`, req.idem]);
        else this.authority.report(cash, bank, `${req.type}: ${req.description}`, req.idem);
      }
    }
    return res;
  }

  /**
   * The game server, when the game is playing on one: it is told about every money movement
   * made here, and its answer is the balance (`applyServerWallet`). Null in this browser only.
   */
  public authority: { report(cash: number, bank: number, memo: string, idem?: string): void } | null = null;
  /** Told after the saved game is written, so the account on the server can be sent a copy. */
  public onSaved: (() => void) | null = null;
  /** While signing in, this device's game must not write over the account just loaded. */
  public holdSaves: (() => boolean) | null = null;
  private settling = false;
  /** Reports waiting for a registry change to be kept (see checkpoint) */
  private heldReports: Array<Array<[number, number, string, string | undefined]>> = [];

  /** Told what time away took off the needs, when the game opens (set by the game) */
  public onAway: ((changed: Partial<Record<'hunger' | 'energy' | 'fun' | 'social' | 'hygiene' | 'bladder', number>>) => void) | null = null;

  /**
   * Why a piece of work is done badly now: starving, worn out or filthy. The employer docks a
   * fifth of the pay for it (on the game server too). Null when the player is fit to work.
   */
  public poorShape(): string | null {
    const s = this.data.stats;
    if (s.hunger < 15) return 'You worked hungry';
    if (s.energy < 15) return 'You worked exhausted';
    if ((s.hygiene ?? 100) < 10) return 'You came to work unwashed';
    return this.sickNote?.() ?? null;
  }

  /** Ill (src/life/Sickness.ts): work done sick is docked like work done worn out */
  public sickNote: (() => string | null) | null = null;

  /** The game day now (the sky's), once the world is up: leases and loans are scheduled from it (src/life/Dues.ts) */
  public dayNow: (() => number) | null = null;

  // --- Tax (src/life/Tax.ts) -------------------------------------------------------------------

  /** The Lagos month now: the game's calendar once the world is up, else the clock's */
  public monthNow(): string {
    const day = this.dayNow?.();
    return Number.isFinite(day) ? monthOfDay(day as number) : lagosMonth(Date.now());
  }

  /** The tax book, moved on to this month (a new month's figures start from nothing) */
  private taxBook(): TaxBook {
    this.data.tax = rollBook(this.data.tax, this.monthNow());
    return this.data.tax;
  }

  /** This month's and year's tax and the latest payslips, to show */
  public tax(): TaxBook {
    this.syncFromStorage();
    const book = this.taxBook();
    return { ...book, slips: [...book.slips] };
  }

  /** A purchase's VAT is written on its receipt and added to the year's; home rent counts toward relief */
  private noteTax(req: ProcessTransactionRequest, records: TransactionRecord[]): void {
    if (CREDIT_TYPES.has(req.type)) return;
    let vat = 0;
    for (const record of records) {
      const part = vatIn(req.type, req.description, record.amount);
      if (part > 0) {
        record.vat = part;
        vat += part;
      }
    }
    const homeRent = req.type === 'RENT_PAYMENT' && isHomeRent(req.description);
    if (vat === 0 && !homeRent) return;
    const book = this.taxBook();
    book.yearVat += vat;
    if (homeRent) book.rent += records.reduce((sum, r) => sum + r.amount, 0);
  }

  private keepSlip(book: TaxBook, slip: Payslip): void {
    book.slips.push(slip);
    if (book.slips.length > MAX_SLIPS) book.slips.splice(0, book.slips.length - MAX_SLIPS);
  }

  /**
   * A wage from an employer, paid here (not on a game server): PAYE is worked out on the
   * month's wages so far and taken before the money reaches the pocket; the payslip is kept.
   */
  private takeWage(gross: number, employer: string, title: string, city: string, description: string): { success: boolean; message: string; slip?: Payslip } {
    const book = this.taxBook();
    const slip: Payslip = { ...workPayslip(gross, book), month: book.month, date: labelOfDay(this.dayNow?.() ?? 0), employer, title, office: taxOffice(city) };
    const res = this.processTransaction({ type: 'JOB_SALARY', amount: slip.net, description, source: 'wallet' }, false);
    if (!res.success) return { success: false, message: res.message };
    if (slip.paye > 0 && res.records[0]) res.records[0].paye = slip.paye;
    const now = this.taxBook();
    now.gross = slip.monthGross;
    now.paye = slip.monthPaye;
    now.yearGross += slip.gross;
    now.yearPaye += slip.paye;
    this.keepSlip(now, slip);
    return { success: true, message: res.message, slip };
  }

  /** A wage, an employer's, for a piece of work that takes energy (src/jobs/Employment.ts) */
  public payWage(gross: number, energyCost: number, employer: string, title: string, city: string): { success: boolean; message: string; slip?: Payslip } {
    this.syncFromStorage();
    if (this.data.stats.energy < energyCost) {
      return { success: false, message: `You are too exhausted for this work (need ${energyCost}% Energy). Eat or rest first.` };
    }
    const paid = this.takeWage(gross, employer, title, city, `${title}, ${employer}`);
    if (!paid.success) return paid;
    this.data.stats.energy = Math.max(0, this.data.stats.energy - energyCost);
    this.saveData();
    emitGameEvent('work_shift');
    return paid;
  }

  /** A payslip from the game server, which paid the wage: kept here with its month's figures (the server's) */
  public noteServerPayslip(slip: Payslip | undefined): void {
    if (!slip || !Number.isFinite(slip.gross)) return;
    this.syncFromStorage();
    const book = rollBook(this.data.tax, slip.month);
    book.gross = slip.monthGross;
    book.paye = slip.monthPaye;
    book.yearGross += slip.gross;
    book.yearPaye += slip.paye;
    this.keepSlip(book, slip);
    this.data.tax = book;
    // The wage's line in the history says what was taken
    const line = this.data.transactionHistory.find((t) => t.type === 'JOB_SALARY');
    if (line && slip.paye > 0 && !line.paye) line.paye = slip.paye;
    this.saveData();
  }

  /** The server's own account of the player's tax (it holds the payslips); VAT stays this device's count */
  public applyServerTax(server: { month: string; gross: number; paye: number; rent: number; yearGross: number; yearPaye: number; slips: Payslip[] }): void {
    if (!server || !/^\d{4}-\d{2}$/.test(server.month)) return;
    this.syncFromStorage();
    const book = rollBook(this.data.tax, server.month);
    book.gross = server.gross;
    book.paye = server.paye;
    book.rent = Math.max(book.rent, server.rent);
    book.yearGross = server.yearGross;
    book.yearPaye = server.yearPaye;
    book.slips = server.slips.slice(-MAX_SLIPS);
    this.data.tax = book;
    this.saveData();
  }

  /**
   * Changes the saved account in place and saves it, for modules that keep their state in the
   * account (src/life/Dues.ts). Another tab's newer save is taken first, once: `pay` moves money
   * on the same copy, so a check made at the start still holds when the money moves.
   */
  public edit<T>(change: (data: PlayerAccount, pay: (req: ProcessTransactionRequest) => TransactionResult) => T): T {
    this.syncFromStorage();
    const out = change(this.data, (req) => this.processTransaction(req, false));
    this.saveData();
    return out;
  }

  /** Money the server itself has already paid or taken (a job shift): shown here, not reported back. */
  public settledByServer<T>(work: () => T): T {
    this.settling = true;
    try {
      return work();
    } finally {
      this.settling = false;
    }
  }

  /** The balance as the server holds it: what the player has, whatever this browser thought. */
  public applyServerWallet(wallet: { cash: number; bank: number }): void {
    this.syncFromStorage();
    if (this.data.walletCash === wallet.cash && this.data.bank.balance === wallet.bank) return;
    this.data.walletCash = wallet.cash;
    this.data.bank.balance = wallet.bank;
    this.saveData();
  }

  public getTransactionHistory(): TransactionRecord[] {
    return this.data.transactionHistory || [];
  }

  private startPassiveIncomeTimer(): void {
    if (this.passiveInterval) return;
    this.passiveInterval = window.setInterval(() => this.accrueBusinessRevenue(), 5000);
  }

  /**
   * Adds one payout per elapsed cycle to each owned business. Cycles are counted from a saved
   * timestamp, so two tabs open on the same account cannot both pay out the same cycle.
   */
  private accrueBusinessRevenue(fresh = true): void {
    if (fresh) this.syncFromStorage();
    const now = Date.now();
    const last = this.data.lastRevenueAt ?? now;
    const cycles = Math.floor((now - last) / REVENUE_CYCLE_MS);
    if (cycles < 1) {
      this.data.lastRevenueAt = last;
      return;
    }
    this.data.lastRevenueAt = last + cycles * REVENUE_CYCLE_MS;

    let revenueGenerated = false;
    for (const biz of this.data.businesses) {
      if (biz.owned) {
        let cycleEarnings = biz.baseIncomePerCycle;
        for (const upg of biz.upgrades) {
          if (upg.purchased) {
            cycleEarnings += upg.bonusIncomePerCycle;
          }
        }
        const sold = BackendService.sales(biz, cycles);
        const hours = Math.min(48, (cycles * REVENUE_CYCLE_MS) / 3_600_000);
        const earned = Math.round((sold ?? BackendService.takings(biz, cycleEarnings) * cycles) * BackendService.revenueBoost() * BackendService.powerShare(biz, hours));
        biz.pendingRevenue += earned;
        BackendService.onTakings(biz.id, earned);
        revenueGenerated = true;
      }
    }
    if (revenueGenerated) {
      this.saveData();
    }
  }

  private saveData(): void {
    if (this.holdSaves?.()) return;
    try {
      // While the game is open the clock of time away is held at now (see settleTimeAway)
      if (this.awaySettled) this.data.lastActiveAt = Date.now();
      const text = JSON.stringify(this.data);
      localStorage.setItem(this.STORAGE_KEY, text);
      this.lastSavedText = text;
    } catch (e) {
      console.warn('Could not write the saved game', e);
    }
    this.notifyListeners();
    this.onSaved?.();
  }

  /** Records where the player is standing and the time of day, and writes the save. */
  public saveWorldState(state: SavedWorldState): void {
    if (this.holdSaves?.()) return;
    this.syncFromStorage();
    this.data.worldState = state;
    this.saveData();
  }

  public subscribe(callback: ListenerCallback): () => void {
    this.listeners.push(callback);
    callback(this.getData());
    return () => {
      this.listeners = this.listeners.filter((cb) => cb !== callback);
    };
  }

  private notifyListeners(): void {
    for (const listener of this.listeners) {
      listener(this.getData());
    }
  }

  public getData(): PlayerAccount {
    // Read many times a frame (the HUD, the phone, the street): the stored copy is looked at again at most
    // four times a second here. Another tab's save still arrives at once (the 'storage' event above), and
    // anything that changes the account (processTransaction, saveWorldState) still looks first, every time.
    const now = performance.now();
    if (now - this.lastLookAt >= LOOK_AGAIN_MS) {
      this.lastLookAt = now;
      this.syncFromStorage();
    }
    this.accrueBusinessRevenue(false);
    return { ...this.data };
  }

  // === MONEY & TRANSACTIONS ===

  /** Pay from the cash in the player's pocket only. */
  public spendCash(amount: number, description: string = 'Cash purchase', type: TransactionType = 'SHOP_PURCHASE'): boolean {
    return this.processTransaction({ type, amount, description, source: 'wallet', funding: 'strict' }).success;
  }

  /** Pay from the wallet first and take any shortfall from the bank account. */
  /** Whether the wallet and the bank together have this much */
  public canPay(amount: number): boolean {
    return this.data.walletCash + this.data.bank.balance >= amount;
  }

  public pay(amount: number, description: string, type: TransactionType = 'SHOP_PURCHASE'): boolean {
    return this.processTransaction({ type, amount, description, source: 'wallet', funding: 'split' }).success;
  }

  public addCash(amount: number, description: string = 'Cash received', type: TransactionType = 'BONUS'): boolean {
    return this.processTransaction({ type, amount, description, source: 'wallet' }).success;
  }

  /** Last FX / hard-cash refusal, for place desks to speak. */
  public lastMoneyError: string | null = null;

  public hardCash(): { usd: number; gbp: number } {
    return { usd: this.data.walletUsd ?? 0, gbp: this.data.walletGbp ?? 0 };
  }

  private hardPocket(kind: HardKind): number {
    return kind === 'usd' ? (this.data.walletUsd ?? 0) : (this.data.walletGbp ?? 0);
  }

  private setHardPocket(kind: HardKind, value: number): void {
    if (kind === 'usd') this.data.walletUsd = Math.max(0, Math.round(value));
    else this.data.walletGbp = Math.max(0, Math.round(value));
  }

  /** Buy dollars or pounds at the Lagos bureau: Naira out, hard currency in. */
  public buyHard(kind: HardKind, units: number): boolean {
    this.lastMoneyError = null;
    const amount = Math.round(units);
    if (!Number.isFinite(amount) || amount <= 0) {
      this.lastMoneyError = 'Pick a proper amount.';
      return false;
    }
    const cost = buyCost(kind, amount);
    const paid = this.processTransaction({
      type: 'FX_PURCHASE',
      amount: cost,
      description: `Bureau: buy ${formatHard(kind, amount)} @ ₦${FX_BUY[kind].toLocaleString()}`,
      source: 'wallet',
      funding: 'split',
    });
    if (!paid.success) {
      this.lastMoneyError = `${formatHard(kind, amount)} is ₦${cost.toLocaleString()} at this desk. You do not have it.`;
      return false;
    }
    this.setHardPocket(kind, this.hardPocket(kind) + amount);
    this.saveData();
    return true;
  }

  /** Sell dollars or pounds at the Lagos bureau: hard currency out, Naira in. */
  public sellHard(kind: HardKind, units: number): boolean {
    this.lastMoneyError = null;
    const amount = Math.round(units);
    if (!Number.isFinite(amount) || amount <= 0) {
      this.lastMoneyError = 'Pick a proper amount.';
      return false;
    }
    if (this.hardPocket(kind) < amount) {
      this.lastMoneyError = `You only have ${formatHard(kind, this.hardPocket(kind))} in your pocket.`;
      return false;
    }
    const proceeds = sellProceeds(kind, amount);
    this.setHardPocket(kind, this.hardPocket(kind) - amount);
    const credited = this.processTransaction({
      type: 'FX_SALE',
      amount: proceeds,
      description: `Bureau: sell ${formatHard(kind, amount)} @ ₦${FX_SELL[kind].toLocaleString()}`,
      source: 'wallet',
    });
    if (!credited.success) {
      // Restore the hard currency if the naira credit failed (should not happen).
      this.setHardPocket(kind, this.hardPocket(kind) + amount);
      this.lastMoneyError = 'The desk could not pay you in naira. Try again.';
      this.saveData();
      return false;
    }
    this.saveData();
    return true;
  }

  /**
   * Spray hard currency at a Lagos high-roller venue. Spends $ / £ from the pocket
   * (no naira ledger debit — the notes left the pocket). Returns false if short.
   */
  public sprayHard(kind: HardKind, units: number, needs: { fun: number; social: number }): boolean {
    this.lastMoneyError = null;
    const amount = Math.round(units);
    if (!Number.isFinite(amount) || amount <= 0) {
      this.lastMoneyError = 'Pick a proper spray bundle.';
      return false;
    }
    if (this.hardPocket(kind) < amount) {
      this.lastMoneyError = `You need ${formatHard(kind, amount)} in your pocket to spray. Change naira at the Victoria Island bureau first.`;
      return false;
    }
    this.setHardPocket(kind, this.hardPocket(kind) - amount);
    this.modifyNeed('fun', needs.fun);
    this.modifyNeed('social', needs.social);
    this.data.stats.streetCred = Math.min(100, (this.data.stats.streetCred ?? 0) + 5);
    this.saveData();
    Activity.emit({ kind: 'acted', id: `spray_hard_${kind}_${amount}` });
    return true;
  }

  public withdrawFromATM(amount: number): boolean {
    return this.processTransaction({ type: 'ATM_WITHDRAWAL', amount, description: 'ATM Cash Withdrawal' }).success;
  }

  public depositToBank(amount: number): boolean {
    return this.processTransaction({ type: 'ATM_DEPOSIT', amount, description: 'Cash Deposit at POS / Branch' }).success;
  }

  /**
   * A payout the player may collect once per cooldown (for example a daily bonus).
   * The cooldown is real time for now; the game has no day counter yet.
   */
  public claimTimedPayout(
    key: string,
    amount: number,
    description: string,
    cooldownMs: number
  ): { success: boolean; waitMs: number } {
    this.syncFromStorage();
    const lastClaim = this.data.claims[key] ?? 0;
    const waitMs = lastClaim + cooldownMs - Date.now();
    if (waitMs > 0) {
      return { success: false, waitMs };
    }
    if (!this.addCash(amount, description, 'BONUS')) {
      return { success: false, waitMs: 0 };
    }
    this.data.claims[key] = Date.now();
    this.saveData();
    return { success: true, waitMs: 0 };
  }

  /**
   * One-off paid work (a street hustle or minigame). It costs energy, pays cash, and counts as a work shift.
   */
  public performGig(pay: number, energyCost: number, description: string): { success: boolean; message: string } {
    this.syncFromStorage();
    if (this.data.stats.energy < energyCost) {
      return {
        success: false,
        message: `You are too exhausted for this work (need ${energyCost}% Energy). Eat or rest first.`,
      };
    }
    const res = this.processTransaction({ type: 'JOB_SALARY', amount: pay, description, source: 'wallet' });
    if (!res.success) {
      return { success: false, message: res.message };
    }
    this.data.stats.energy = Math.max(0, this.data.stats.energy - energyCost);
    this.saveData();
    emitGameEvent('work_shift');
    return { success: true, message: `Earned ₦${pay.toLocaleString()} cash. Energy -${energyCost}%` };
  }

  /** Modifies a specific need (0-100 clamped) and notifies UI/audio listeners */
  public modifyNeed(
    need: 'energy' | 'hunger' | 'fun' | 'social' | 'hygiene' | 'bladder' | 'health',
    delta: number
  ): void {
    this.syncFromStorage();
    if (this.data.stats[need] === undefined) {
      this.data.stats[need] = 50;
    }
    const before = this.data.stats[need] as number;
    this.data.stats[need] = Math.max(0, Math.min(100, Math.round(this.data.stats[need] + delta)));
    this.saveData();
    const moved = (this.data.stats[need] as number) - before;
    if (moved !== 0) Activity.emit({ kind: 'need', need, delta: moved });
  }

  /**
   * Skill points after the trait: a trait that speeds this skill adds part of a point each time,
   * and the parts add up to whole points. Losses are never changed.
   */
  private withTrait(skill: string, points: number): number {
    const rate = points > 0 ? skillRate(this.data.trait, skill) : 1;
    if (rate === 1) return points;
    const carry = this.data.skillCarry ?? (this.data.skillCarry = {});
    const total = points * rate + (carry[skill] ?? 0);
    const whole = Math.floor(total);
    const left = total - whole;
    if (left > 0.0001) carry[skill] = left;
    else delete carry[skill];
    return whole;
  }

  /** Awards experience / levels to one of the 9 official skills (1-10 clamped) */
  public addSkillExp(skill: string, levels: number = 1): void {
    this.syncFromStorage();
    if (!this.data.skills) {
      this.data.skills = {
        coding: 1,
        charisma: 1,
        music: 1,
        hustle: 1,
        fitness: 1,
        cooking: 1,
        craft: 1,
        driving: 1,
        academics: 1,
      };
    }
    const current = (this.data.skills as any)[skill] ?? 1;
    (this.data.skills as any)[skill] = Math.max(1, Math.min(10, current + this.withTrait(skill, levels)));
    this.saveData();
    emitGameEvent('skill_leveled' as any);
  }

  // === LOANS ===

  /** Borrow from a lender. Only one loan can be open at a time, and it is repaid with interest. */
  public takeLoan(lender: string, principal: number, repayTotal: number): { success: boolean; message: string } {
    this.syncFromStorage();
    if (this.data.activeLoan) {
      return {
        success: false,
        message: `You still owe ₦${this.data.activeLoan.amount.toLocaleString()} to ${this.data.activeLoan.lender}. Clear it before borrowing again.`,
      };
    }
    const res = this.processTransaction({
      type: 'LOAN_DISBURSEMENT',
      amount: principal,
      description: `Loan from ${lender}`,
      source: 'wallet',
    });
    if (!res.success) {
      return { success: false, message: res.message };
    }
    // Repaid weekly over eight weeks, the first a week from today (src/life/Dues.ts)
    const today = this.dayNow?.();
    this.data.activeLoan = { lender, amount: Math.round(repayTotal), weeklyRepayment: Math.round(repayTotal / 8), ...(today !== undefined ? { nextDueDay: today + 7 } : {}) };
    this.saveData();
    return {
      success: true,
      message: `₦${principal.toLocaleString()} disbursed. You owe ${lender} ₦${Math.round(repayTotal).toLocaleString()}.`,
    };
  }

  /** Pay off the whole outstanding loan from the wallet and bank. A loan with no week missed counts in the player's favour. */
  public repayLoan(): { success: boolean; message: string } {
    this.syncFromStorage();
    const loan = this.data.activeLoan;
    if (!loan) {
      return { success: false, message: 'You have no outstanding loan.' };
    }
    const res = this.processTransaction({
      type: 'LOAN_REPAYMENT',
      amount: loan.amount,
      description: `Loan repayment to ${loan.lender}`,
      source: 'wallet',
      funding: 'split',
    });
    if (!res.success) {
      return {
        success: false,
        message: `You owe ₦${loan.amount.toLocaleString()} to ${loan.lender} and cannot cover it yet.`,
      };
    }
    const clean = !loan.everMissed;
    this.data.activeLoan = undefined;
    this.data.credit = { cleanLoans: (this.data.credit?.cleanLoans ?? 0) + (clean ? 1 : 0), missed: this.data.credit?.missed ?? 0 };
    this.saveData();
    return { success: true, message: `Loan of ₦${loan.amount.toLocaleString()} to ${loan.lender} fully repaid.` };
  }

  // === INVENTORY SYSTEM ===

  /** Takes every one of an item out of the bag (a key card handed back) */
  public removeItem(itemId: string): void {
    const before = this.data.inventory.length;
    this.data.inventory = this.data.inventory.filter((entry) => entry.id !== itemId);
    if (this.data.inventory.length !== before) this.saveData();
  }

  public addItem(item: Omit<Item, 'quantity'>, quantity: number = 1): void {
    const existing = this.data.inventory.find((i) => i.id === item.id);
    if (existing) {
      existing.quantity += quantity;
    } else {
      this.data.inventory.push({ ...item, quantity });
    }
    this.saveData();
  }

  public useItem(itemId: string): { success: boolean; message: string } {
    const itemIndex = this.data.inventory.findIndex((i) => i.id === itemId);
    if (itemIndex === -1) {
      return { success: false, message: 'Item not found in bag' };
    }

    const item = this.data.inventory[itemIndex];
    // Only food is used up. Phones, cards and keys are kept, not eaten.
    if (!item.usable || item.category !== 'food') {
      return { success: false, message: `${item.name} cannot be consumed directly.` };
    }

    const restore = item.energyRestore ?? 0;
    this.data.stats.energy = Math.min(100, this.data.stats.energy + restore);
    this.data.stats.hunger = Math.min(100, this.data.stats.hunger + restore * 1.2);

    // Decrement quantity
    item.quantity -= 1;
    if (item.quantity <= 0) {
      this.data.inventory.splice(itemIndex, 1);
    }

    this.saveData();
    emitGameEvent('eat');
    return { success: true, message: `Used ${item.name}! Restored energy.` };
  }

  private vitalsAccumulator = 0;
  /** Time away has been taken off the needs this visit (once, at the first tick of the needs) */
  private awaySettled = false;

  /**
   * Needs run down while the game is shut, gently (a Lagos day's rates by the hour, not the
   * game's own fast ones), and never below a floor from time away alone: nobody comes back to
   * a character who starved while they were at work. Returns what changed, for a line on the screen.
   */
  public settleTimeAway(now = Date.now()): Partial<Record<'hunger' | 'energy' | 'fun' | 'social' | 'hygiene' | 'bladder', number>> {
    if (this.awaySettled) return {};
    this.awaySettled = true;
    const since = this.data.lastActiveAt;
    this.data.lastActiveAt = now;
    if (!Number.isFinite(since) || (since as number) >= now) {
      this.saveData();
      return {};
    }
    const hours = Math.min(72, (now - (since as number)) / 3_600_000);
    if (hours < 0.25) {
      this.saveData();
      return {};
    }
    const trait = this.data.trait;
    const changed: Partial<Record<'hunger' | 'energy' | 'fun' | 'social' | 'hygiene' | 'bladder', number>> = {};
    for (const need of ['hunger', 'energy', 'fun', 'social', 'hygiene', 'bladder'] as const) {
      const was = this.data.stats[need] ?? 100;
      const fall = AWAY_PER_HOUR[need] * hours * needRate(trait, need);
      const left = Math.max(Math.min(was, AWAY_FLOOR), was - fall);
      if (left < was - 0.5) changed[need] = Math.round(was - left);
      this.data.stats[need] = Math.round(left);
    }
    this.saveData();
    return changed;
  }
  private lastStarveWarningTime = 0;
  private lastBladderWarningTime = 0;

  /** Why the player last collapsed: hunger, or an injury (a crash) */
  public lastCollapseCause: 'hunger' | 'injury' = 'hunger';

  /** Naira owed to a hospital for emergency treatment, paid at a hospital's desk (payHospitalBill) */
  public get hospitalBill(): number {
    return this.data.hospitalBill ?? 0;
  }

  /** Emergency treatment given now, paid for later at a hospital's desk */
  public owe(amount: number): void {
    this.data.hospitalBill = (this.data.hospitalBill ?? 0) + Math.round(amount);
    this.saveData();
    this.notifyListeners();
  }

  /** The bill paid at the desk, as the money is handed over. False (still owed) if the wallet and bank cannot cover it. */
  public payHospitalBill(where: string): boolean {
    const owed = this.hospitalBill;
    if (owed <= 0) return true;
    if (!this.pay(owed, `Emergency treatment, ${where}`, 'MEDICAL_BILL')) return false;
    delete this.data.hospitalBill;
    this.saveData();
    this.notifyListeners();
    return true;
  }

  public updateVitals(delta: number, isSprinting: boolean, isDriving: boolean): { collapsed: boolean; stats: PlayerStats; starvedWarning: boolean; bladderWarning: boolean; bladderAccident: boolean } {
    this.vitalsAccumulator += delta;
    if (this.vitalsAccumulator < 1.0) {
      return { collapsed: false, stats: this.data.stats, starvedWarning: false, bladderWarning: false, bladderAccident: false };
    }
    const elapsed = this.vitalsAccumulator;
    this.vitalsAccumulator = 0;
    if (!this.awaySettled) {
      const away = this.settleTimeAway();
      if (Object.keys(away).length) this.onAway?.(away);
    }

    // Base hunger drain: ~1 point every 30 seconds. The other needs drain in proportion to it.
    const hungerDrain = (isSprinting ? 0.07 : isDriving ? 0.02 : 0.035) * elapsed;
    const trait = this.data.trait;
    this.data.stats.hunger = Math.max(0, this.data.stats.hunger - hungerDrain * needRate(trait, 'hunger'));

    // Energy drain
    if (isSprinting) {
      this.data.stats.energy = Math.max(0, this.data.stats.energy - 0.35 * elapsed * needRate(trait, 'energy'));
    } else if (!isDriving) {
      this.data.stats.energy = Math.max(0, this.data.stats.energy - 0.02 * elapsed * needRate(trait, 'energy'));
    }

    // Benchmark 6-needs decay (proportional to benchmark rates: hunger 5.5, energy 4.0, fun 4.5, social 3.0, hygiene 3.5, bladder 7.0 /hr)
    if (this.data.stats.fun === undefined) this.data.stats.fun = 100;
    if (this.data.stats.social === undefined) this.data.stats.social = 100;
    if (this.data.stats.hygiene === undefined) this.data.stats.hygiene = 100;
    if (this.data.stats.bladder === undefined) this.data.stats.bladder = 100;

    this.data.stats.fun = Math.max(0, this.data.stats.fun - hungerDrain * 0.82 * needRate(trait, 'fun'));
    this.data.stats.social = Math.max(0, this.data.stats.social - hungerDrain * 0.55 * needRate(trait, 'social'));
    this.data.stats.hygiene = Math.max(0, this.data.stats.hygiene - hungerDrain * (isSprinting ? 1.2 : 0.64) * needRate(trait, 'hygiene'));
    this.data.stats.bladder = Math.max(0, this.data.stats.bladder - hungerDrain * 1.27 * needRate(trait, 'bladder'));

    let starvedWarning = false;
    const now = Date.now();
    // The toilet: a warning when it is pressing, and an accident if it is held to the end
    let bladderWarning = false;
    let bladderAccident = false;
    if (this.data.stats.bladder <= 15 && this.data.stats.bladder > 0 && now - this.lastBladderWarningTime > 60000) {
      this.lastBladderWarningTime = now;
      bladderWarning = true;
    }
    if (this.data.stats.bladder <= 0) {
      bladderAccident = true;
      this.data.stats.bladder = 100;
      this.data.stats.hygiene = Math.min(this.data.stats.hygiene, 10);
      this.data.stats.social = Math.max(0, this.data.stats.social - 15);
    }
    if (this.data.stats.hunger <= 15 && now - this.lastStarveWarningTime > 45000) {
      this.lastStarveWarningTime = now;
      starvedWarning = true;
    }

    // Health drain when starving (hunger is 0)
    const starving = this.data.stats.hunger <= 0;
    if (starving) {
      this.data.stats.health = Math.max(0, this.data.stats.health - 0.15 * elapsed);
    } else if (this.data.stats.hunger >= 50 && this.data.stats.energy >= 40 && this.data.stats.health < 100) {
      // Natural health regen when nourished
      this.data.stats.health = Math.min(100, this.data.stats.health + 0.05 * elapsed);
    }
    // Health at 0 from any cause (hunger, a crash, a fall): the player collapses and is treated. It used to be
    // checked only while starving, so a crash could leave health at 0 with nothing happening.
    let collapsed = false;
    if (this.data.stats.health <= 0) {
      collapsed = true;
      this.lastCollapseCause = starving ? 'hunger' : 'injury';
      this.data.stats.health = 50;
      this.data.stats.hunger = Math.max(this.data.stats.hunger, 40);
      this.data.stats.energy = Math.max(this.data.stats.energy, 50);
      // Treated first; the bill is paid at the hospital's desk, in person (owe), not taken from the account here
      this.owe(COLLAPSE_BILL);
    }

    this.notifyListeners();
    return { collapsed, stats: this.data.stats, starvedWarning, bladderWarning, bladderAccident };
  }

  /** Retrieve the player's 9 skill proficiencies (1 to 10) */
  public getSkills(): PlayerSkills {
    if (!this.data.skills) {
      this.data.skills = {
        coding: 1,
        charisma: 1,
        music: 1,
        hustle: 1,
        fitness: 1,
        cooking: 1,
        craft: 1,
        driving: 1,
        academics: 1,
      };
    }
    return this.data.skills;
  }

  /** Award skill experience/levels (capped at 10) */
  public addSkillXp(skill: keyof PlayerSkills, points: number = 1): { skill: keyof PlayerSkills; level: number; leveledUp: boolean } {
    const skills = this.getSkills();
    const current = skills[skill] ?? 1;
    points = this.withTrait(skill, points);
    const next = Math.min(10, Math.max(1, current + points));
    const leveledUp = next > current;
    skills[skill] = next;
    this.saveData();
    if (leveledUp) {
      emitGameEvent('skill_train', { objectId: skill });
    }
    return { skill, level: next, leveledUp };
  }

  /** Restore one of the 6 benchmark needs */
  public restoreNeed(need: 'fun' | 'social' | 'hygiene' | 'bladder' | 'hunger' | 'energy' | 'health', amount: number): void {
    const before = (this.data.stats as unknown as Record<string, number>)[need] ?? 0;
    const stats = this.data.stats;
    if (need === 'fun') stats.fun = Math.min(100, (stats.fun ?? 100) + amount);
    else if (need === 'social') stats.social = Math.min(100, (stats.social ?? 100) + amount);
    else if (need === 'hygiene') stats.hygiene = Math.min(100, (stats.hygiene ?? 100) + amount);
    else if (need === 'bladder') stats.bladder = Math.min(100, (stats.bladder ?? 100) + amount);
    else if (need === 'hunger') stats.hunger = Math.min(100, stats.hunger + amount);
    else if (need === 'energy') stats.energy = Math.min(100, stats.energy + amount);
    else if (need === 'health') stats.health = Math.min(100, stats.health + amount);
    const after = (this.data.stats as unknown as Record<string, number>)[need] ?? 0;
    if (after !== before) Activity.emit({ kind: 'need', need, delta: after - before });
    this.saveData();
    this.notifyListeners();
  }

  public relieveBladder(): void {
    this.restoreNeed('bladder', 100);
  }

  public takeShower(): void {
    this.restoreNeed('hygiene', 100);
  }

  public consumeFood(foodName: string, hungerRestore: number, energyRestore: number, healthRestore: number = 10, price?: number): { success: boolean; message: string } {
    if (price !== undefined && price !== 0) {
      const paid = this.processTransaction({ type: 'FOOD_PURCHASE', amount: price, description: foodName });
      if (!paid.success) {
        return { success: false, message: `Insufficient funds! ${foodName} costs ₦${price.toLocaleString()}.` };
      }
    }
    const hungerBefore = this.data.stats.hunger;
    this.data.stats.hunger = Math.min(100, this.data.stats.hunger + hungerRestore);
    this.data.stats.energy = Math.min(100, this.data.stats.energy + energyRestore);
    this.data.stats.health = Math.min(100, this.data.stats.health + healthRestore);
    this.saveData();
    emitGameEvent('eat');
    Activity.emit({ kind: 'need', need: 'hunger', delta: Math.max(15, this.data.stats.hunger - hungerBefore) });
    return {
      success: true,
      message: `Chowed down! Enjoyed ${foodName}. +${hungerRestore}% Hunger, +${energyRestore}% Energy!`
    };
  }

  /** One mouthful of a meal that has already been paid for. */
  public eatBite(hunger: number, energy: number, health: number): void {
    const stats = this.data.stats;
    stats.hunger = Math.min(100, stats.hunger + Math.max(0, hunger));
    stats.energy = Math.min(100, stats.energy + Math.max(0, energy));
    stats.health = Math.min(100, stats.health + Math.max(0, health));
    this.saveData();
  }

  /** Rest that restores energy and health only (sleep, a sit-down, a bath). `save` can wait when called every frame. */
  public rest(energy: number, health: number, save: boolean = true): void {
    const stats = this.data.stats;
    stats.energy = Math.min(100, stats.energy + Math.max(0, energy));
    stats.health = Math.min(100, stats.health + Math.max(0, health));
    if (save) this.saveData();
  }

  /**
   * Remembers the account as it is now and returns a way to put it back. Used around a change
   * that takes money and then has to be recorded somewhere else: if the record cannot be
   * made, the money is put back.
   */
  public checkpoint(): (() => void) & { keep: () => void } {
    const copy = JSON.stringify(this.data);
    // Money moved while a registry change is being made is only told to the game server once
    // that change is kept: if it is undone, the server never hears of it
    const held: Array<[number, number, string, string | undefined]> = [];
    this.heldReports.push(held);
    let open = true;
    const close = (): boolean => {
      if (!open) return false;
      open = false;
      const at = this.heldReports.indexOf(held);
      if (at >= 0) this.heldReports.splice(at, 1);
      return true;
    };
    const undo = () => {
      close();
      this.data = JSON.parse(copy) as PlayerAccount;
      this.saveData();
    };
    return Object.assign(undo, {
      keep: () => {
        if (close()) for (const [cash, bank, memo, idem] of held) this.authority?.report(cash, bank, memo, idem);
      },
    });
  }

  // === HOMES AND BUSINESSES OWNED OUTRIGHT ===
  // Who owns one is recorded in the registry all players share. These are the points where
  // this saved game and that record meet.

  private deedGate: ((kind: 'property' | 'business', id: string) => string | null) | null = null;
  private deedChanged: (() => void) | null = null;

  public propertyFittingsProvider?: (id: string) => string[];
  public onPropertyFittingsGranted?: (id: string, fittings: string[]) => void;
  public onPropertySoldToAgent?: (id: string) => void;

  /** `gate` says why something cannot be bought on the open market; `changed` is told when what this game holds changes. */
  public setDeedHooks(gate: (kind: 'property' | 'business', id: string) => string | null, changed: () => void): void {
    this.deedGate = gate;
    this.deedChanged = changed;
  }

  public notifyDeedChanged(): void {
    this.deedChanged?.();
  }

  /** Everything this saved game says the player owns outright. */
  public deedsHeld(): Array<{ kind: 'property' | 'business'; id: string }> {
    this.syncFromStorage();
    return [
      ...this.data.properties.filter((p) => p.status === 'owned' && p.ownerId === this.data.id).map((p) => ({ kind: 'property' as const, id: p.id })),
      ...this.data.businesses.filter((b) => b.owned).map((b) => ({ kind: 'business' as const, id: b.id })),
    ];
  }

  public deedPrice(kind: 'property' | 'business', id: string): number {
    return (kind === 'property' ? this.data.properties.find((p) => p.id === id)?.purchasePrice : this.data.businesses.find((b) => b.id === id)?.purchasePrice) ?? 0;
  }

  /**
   * Was this sold back to the open market, with the title still to be given up? Answers once.
   * It is kept in the saved game, so closing the game between the sale and the registry
   * catching up cannot hand the property back for free.
   */
  public deedJustReleased(kind: 'property' | 'business', id: string): boolean {
    const list = this.data.releasedDeeds ?? [];
    const at = list.indexOf(`${kind}:${id}`);
    if (at < 0) return false;
    list.splice(at, 1);
    this.data.releasedDeeds = list;
    this.saveData();
    return true;
  }

  /** The upgrades installed in a business this game holds, by id, in a fixed order. */
  public businessFittings(id: string): string[] {
    const biz = this.data.businesses.find((b) => b.id === id);
    return biz ? biz.upgrades.filter((u) => u.purchased).map((u) => u.id).sort() : [];
  }

  /** The furniture and decoration fittings placed in an owned property. */
  public propertyFittings(id: string): string[] {
    return this.propertyFittingsProvider ? this.propertyFittingsProvider(id) : [];
  }

  /**
   * Bought from another player: it is this player's now. Nothing is charged here; the sale
   * took the money. A business arrives with the upgrades its last owner installed; a home
   * arrives with the furniture and styling fitted by its previous owner.
   */
  public grantDeed(kind: 'property' | 'business', id: string, fittings: string[] = []): void {
    this.syncFromStorage();
    if (kind === 'property') {
      const prop = this.data.properties.find((p) => p.id === id);
      if (!prop || (prop.status === 'owned' && prop.ownerId === this.data.id)) return;
      prop.status = 'owned';
      prop.ownerId = this.data.id;
      WorldDataManager.getInstance().updatePropertyStatus(prop.id, prop.status, prop.ownerId);
      this.addItem({ id: `key_${prop.id}`, name: `${prop.name} Smart Keycard`, category: 'key', icon: '🔑', description: `Official master key and electronic access fob for ${prop.name}.`, price: 5000, usable: true });
      this.onPropertyFittingsGranted?.(id, fittings);
    } else {
      const biz = this.data.businesses.find((b) => b.id === id);
      if (!biz || biz.owned) return;
      biz.owned = true;
      biz.pendingRevenue = 0;
      let installed = 0;
      for (const upgrade of biz.upgrades) {
        upgrade.purchased = fittings.includes(upgrade.id);
        if (upgrade.purchased) installed++;
      }
      biz.level = 1 + installed;
    }
    this.saveData();
  }

  /**
   * It is no longer this player's: sold to another player (`refund` false), or it turned out
   * another player had bought it first (`refund` true, and what was paid comes back).
   */
  public surrenderDeed(kind: 'property' | 'business', id: string, refund: boolean): void {
    this.syncFromStorage();
    let price = 0;
    let name = '';
    if (kind === 'property') {
      const prop = this.data.properties.find((p) => p.id === id);
      if (!prop || prop.status !== 'owned') return;
      prop.status = 'available';
      prop.ownerId = '';
      if (this.data.activeHousingId === prop.id) this.data.activeHousingId = undefined;
      this.removeKeyFor(prop.id);
      WorldDataManager.getInstance().updatePropertyStatus(prop.id, prop.status, prop.ownerId);
      price = prop.purchasePrice;
      name = prop.name;
      this.onPropertySoldToAgent?.(id);
    } else {
      const biz = this.data.businesses.find((b) => b.id === id);
      if (!biz || !biz.owned) return;
      // What it had taken and not paid over goes with the seller
      if (biz.pendingRevenue > 0) this.processTransaction({ type: 'BUSINESS_INCOME', amount: biz.pendingRevenue, description: `Final takings: ${biz.name}`, source: 'bank' });
      biz.owned = false;
      biz.pendingRevenue = 0;
      // Its upgrades went with it
      for (const upgrade of biz.upgrades) upgrade.purchased = false;
      biz.level = 1;
      price = biz.purchasePrice;
      name = biz.name;
    }
    if (refund && price > 0) this.processTransaction({ type: 'PURCHASE_REFUND', amount: price, description: `Refund: ${name} was already sold`, source: 'bank' });
    this.saveData();
  }

  /** Other places a player may have a home that this account does not hold itself: a house on their own land */
  private homeChecks: Array<() => boolean> = [];

  public addHomeCheck(check: () => boolean): void {
    this.homeChecks.push(check);
  }

  /** Does the player own or rent somewhere to live? */
  public hasHome(): boolean {
    return this.data.properties.some((p) => (p.status === 'owned' || p.status === 'rented') && p.ownerId === this.data.id) || this.homeChecks.some((check) => check());
  }

  public restAtHome(): { success: boolean; message: string } {
    this.data.stats.energy = 100;
    this.data.stats.health = 100;
    this.data.stats.hunger = Math.min(100, this.data.stats.hunger + 15);
    this.saveData();
    return {
      success: true,
      message: 'Restful sleep in your apartment! Energy & Health restored to 100%.'
    };
  }

  /** What a hospital does for someone brought in by ambulance: out of danger, fed, but not fully well. */
  public treatEmergency(): void {
    this.data.stats.health = Math.max(this.data.stats.health, 70);
    this.data.stats.hunger = Math.max(this.data.stats.hunger, 35);
    this.data.stats.energy = Math.max(this.data.stats.energy, 30);
    this.saveData();
  }

  public restoreEnergy(amount: number = 100): void {
    this.data.stats.energy = Math.min(100, this.data.stats.energy + amount);
    this.data.stats.hunger = Math.min(100, this.data.stats.hunger + amount);
    this.saveData();
  }

  public restoreHealth(amount: number = 100): void {
    this.data.stats.health = Math.min(100, this.data.stats.health + amount);
    this.data.stats.energy = Math.min(100, this.data.stats.energy + amount);
    this.saveData();
  }

  public depleteEnergy(amount: number): boolean {
    if (this.data.stats.energy < amount) {
      return false;
    }
    this.data.stats.energy = Math.max(0, this.data.stats.energy - amount);
    this.saveData();
    return true;
  }

  // === INVESTMENTS ===

  /**
   * Buys or sells units of a share at the price given (the market works the price out from
   * the game's clock). Buying takes the money from the bank account; selling pays into it.
   * Whole units only, never more than is held, never for money that is not there.
   */
  public tradeInvestment(
    ticker: string,
    units: number,
    total: number,
    side: 'buy' | 'sell',
    label: string
  ): { success: boolean; message: string } {
    this.syncFromStorage();
    if (!Number.isInteger(units) || units <= 0 || !Number.isFinite(total) || total <= 0) {
      return { success: false, message: 'Enter a whole number of units.' };
    }
    const amount = Math.round(total);
    const holdings = (this.data.investments ??= {});
    const held = holdings[ticker] ?? { units: 0, spent: 0 };

    if (side === 'buy') {
      const paid = this.processTransaction({ type: 'INVESTMENT_PURCHASE', amount, description: `Bought ${units} ${label}`, source: 'bank', funding: 'strict' });
      if (!paid.success) {
        return { success: false, message: `That costs ₦${amount.toLocaleString()} and your bank account has ₦${this.data.bank.balance.toLocaleString()}.` };
      }
      holdings[ticker] = { units: held.units + units, spent: held.spent + amount };
      this.saveData();
      return { success: true, message: `Bought ${units} ${label} for ₦${amount.toLocaleString()}.` };
    }

    if (units > held.units) {
      return { success: false, message: `You hold ${held.units} ${label}, so you cannot sell ${units}.` };
    }
    const costOfSold = Math.round((held.spent * units) / held.units);
    const left = held.units - units;
    if (left === 0) delete holdings[ticker];
    else holdings[ticker] = { units: left, spent: held.spent - costOfSold };
    this.processTransaction({ type: 'INVESTMENT_SALE', amount, description: `Sold ${units} ${label}`, source: 'bank' });
    this.saveData();
    const gain = amount - costOfSold;
    return {
      success: true,
      message: `Sold ${units} ${label} for ₦${amount.toLocaleString()} (${gain >= 0 ? 'gain' : 'loss'} of ₦${Math.abs(gain).toLocaleString()}).`,
    };
  }

  // === SELLING THINGS ===

  /** Things that can be sold on: not keys, cards or papers. */
  public resaleValue(item: Item): number {
    if (item.category === 'key' || item.category === 'document' || item.id === 'atm_card') return 0;
    return Math.floor(item.price * 0.4);
  }

  /** Sells one of something from the bag for 40% of what it costs new. */
  public sellItem(itemId: string): { success: boolean; message: string } {
    this.syncFromStorage();
    const index = this.data.inventory.findIndex((entry) => entry.id === itemId);
    const item = index === -1 ? null : this.data.inventory[index];
    if (!item || item.quantity <= 0) return { success: false, message: 'That is not in your bag.' };
    const value = this.resaleValue(item);
    if (value <= 0) return { success: false, message: `${item.name} cannot be sold.` };

    item.quantity -= 1;
    if (item.quantity <= 0) this.data.inventory.splice(index, 1);
    this.processTransaction({ type: 'ITEM_SALE', amount: value, description: `Sold ${item.name}`, source: 'wallet' });
    this.saveData();
    return { success: true, message: `Sold ${item.name} for ₦${value.toLocaleString()}.` };
  }

  /** Sells a property the player owns back to the market for 80% of its price. */
  public sellProperty(propId: string): { success: boolean; message: string } {
    this.syncFromStorage();
    const prop = this.data.properties.find((entry) => entry.id === propId);
    if (!prop || prop.status !== 'owned') return { success: false, message: 'You can only sell a property you own.' };
    const value = Math.round(prop.purchasePrice * 0.8);
    prop.status = 'available';
    prop.ownerId = '';
    if (this.data.activeHousingId === prop.id) this.data.activeHousingId = undefined;
    this.removeKeyFor(prop.id);
    WorldDataManager.getInstance().updatePropertyStatus(prop.id, prop.status, prop.ownerId);
    this.processTransaction({ type: 'PROPERTY_SALE', amount: value, description: `Sold ${prop.name}`, source: 'bank' });
    this.data.releasedDeeds = [...(this.data.releasedDeeds ?? []), `property:${prop.id}`];
    this.onPropertySoldToAgent?.(propId);
    this.saveData();
    this.deedChanged?.();
    return { success: true, message: `${prop.name} sold. ₦${value.toLocaleString()} paid into your bank account.` };
  }

  /** Gives up a lease. Nothing is refunded. (Inside `edit`, fresh = false.) */
  public endLease(propId: string, fresh = true): { success: boolean; message: string } {
    if (fresh) this.syncFromStorage();
    const prop = this.data.properties.find((entry) => entry.id === propId);
    if (!prop || prop.status !== 'rented') return { success: false, message: 'You are not renting that property.' };
    prop.status = 'available';
    prop.ownerId = '';
    if (this.data.activeHousingId === prop.id) this.data.activeHousingId = undefined;
    if (this.data.leases) delete this.data.leases[prop.id];
    this.removeKeyFor(prop.id);
    WorldDataManager.getInstance().updatePropertyStatus(prop.id, prop.status, prop.ownerId);
    this.saveData();
    return { success: true, message: `You have moved out of ${prop.name}.` };
  }

  private removeKeyFor(propId: string): void {
    this.data.inventory = this.data.inventory.filter((entry) => entry.id !== `key_${propId}`);
  }

  // === MESSAGES ===

  public thread(personId: string): PhoneThread {
    return (this.data.threads ??= {})[personId] ?? { messages: [], unread: 0 };
  }

  public addMessage(personId: string, message: PhoneMessage, unread: boolean): void {
    const threads = (this.data.threads ??= {});
    const thread = (threads[personId] ??= { messages: [], unread: 0 });
    thread.messages.push({ ...message, text: message.text.slice(0, 240) });
    if (thread.messages.length > 40) thread.messages.splice(0, thread.messages.length - 40);
    if (unread) thread.unread += 1;
    this.saveData();
  }

  public markThreadRead(personId: string): void {
    const thread = this.data.threads?.[personId];
    if (!thread || thread.unread === 0) return;
    thread.unread = 0;
    this.saveData();
  }

  public unreadMessages(): number {
    return Object.values(this.data.threads ?? {}).reduce((sum, thread) => sum + thread.unread, 0);
  }

  // === PEOPLE ===

  /** How well this person knows the player: 0 is a stranger, 100 an old friend. */
  public familiarity(personId: string): number {
    return (this.data.relationships ??= {})[personId] ?? 0;
  }

  public addFamiliarity(personId: string, amount: number): number {
    const level = Math.min(100, Math.max(0, this.familiarity(personId) + amount));
    this.data.relationships[personId] = level;
    this.saveData();
    return level;
  }

  public addStreetCred(amount: number): void {
    this.data.stats.streetCred = Math.max(0, Math.min(100, this.data.stats.streetCred + amount));
    this.saveData();
  }

  public updateUsername(newName: string): void {
    this.data.username = newName;
    this.saveData();
  }

  // === BUSINESS & ENTERPRISE SYSTEM ===

  public buyBusiness(bizId: string): { success: boolean; message: string } {
    const biz = this.data.businesses.find((b) => b.id === bizId);
    if (!biz) return { success: false, message: 'Business enterprise not found' };
    if (biz.owned) return { success: false, message: 'You already own this enterprise!' };
    const taken = this.deedGate?.('business', bizId);
    if (taken) return { success: false, message: taken };

    // Check bank or cash
    const paid = this.processTransaction({
      type: 'BUSINESS_PURCHASE',
      amount: biz.purchasePrice,
      description: `Acquisition: ${biz.name}`,
      source: 'bank',
    });
    if (!paid.success) {
      return {
        success: false,
        message: `Insufficient funds! Need ₦${biz.purchasePrice.toLocaleString()} in bank or cash.`,
      };
    }

    biz.owned = true;
    biz.pendingRevenue = 0;
    this.data.stats.streetCred = Math.min(100, this.data.stats.streetCred + 25);
    this.saveData();
    this.deedChanged?.();
    return {
      success: true,
      message: `Congratulations! You now own ${biz.name}! Passive income has started.`,
    };
  }

  /** Register a new business. It starts as a small kiosk in the area paid for. */
  public registerBusiness(input: { name: string; type: BusinessType; cityId: string; area: string; fee: number; icon: string; logo: string; x: number; z: number }): { success: boolean; message: string } {
    const name = input.name.trim().slice(0, 32);
    if (name.length < 2) return { success: false, message: 'Give it a name.' };
    if (this.data.businesses.some((b) => b.owned && b.name.toLowerCase() === name.toLowerCase())) {
      return { success: false, message: 'You already have a business by that name.' };
    }
    const paid = this.processTransaction({
      type: 'BUSINESS_PURCHASE',
      amount: input.fee,
      description: `Register ${name}, ${input.area}`,
      source: 'bank',
    });
    if (!paid.success) return { success: false, message: `The papers are ₦${input.fee.toLocaleString()} and you do not have it.` };
    this.data.businesses.push({
      id: `reg_${Date.now().toString(36)}`,
      name,
      cityId: input.cityId,
      districtId: input.area,
      type: input.type,
      category: `Kiosk · ${input.area}`,
      icon: input.icon,
      logo: input.logo,
      purchasePrice: input.fee,
      baseIncomePerCycle: 8000,
      owned: true,
      pendingRevenue: 0,
      level: 1,
      upgrades: [],
      streetPosition: { x: input.x, y: 0, z: input.z },
    });
    this.data.stats.streetCred = Math.min(100, this.data.stats.streetCred + 5);
    this.saveData();
    return { success: true, message: `${name} is registered. The kiosk is in ${input.area}, with your name on the sign.` };
  }

  public upgradeBusiness(bizId: string, upgradeId: string): { success: boolean; message: string } {
    const biz = this.data.businesses.find((b) => b.id === bizId);
    if (!biz || !biz.owned) return { success: false, message: 'You must own this enterprise first' };

    const upg = biz.upgrades.find((u) => u.id === upgradeId);
    if (!upg) return { success: false, message: 'Upgrade not found' };
    if (upg.purchased) return { success: false, message: 'Upgrade already installed' };

    const paid = this.processTransaction({
      type: 'BUSINESS_PURCHASE',
      amount: upg.cost,
      description: `Business Upgrade: ${upg.name}`,
      source: 'bank',
    });
    if (!paid.success) {
      return {
        success: false,
        message: `Insufficient funds! Need ₦${upg.cost.toLocaleString()}`,
      };
    }

    upg.purchased = true;
    biz.level += 1;
    this.data.stats.streetCred = Math.min(100, this.data.stats.streetCred + 10);
    this.saveData();
    this.deedChanged?.();
    return {
      success: true,
      message: `Upgrade installed: ${upg.name}! +₦${upg.bonusIncomePerCycle.toLocaleString()} revenue per cycle.`,
    };
  }

  /** Takes up to `amount` out of a business's till (to pay its costs); returns what was there to take */
  public takeFromTill(bizId: string, amount: number): number {
    this.syncFromStorage();
    const biz = this.data.businesses.find((b) => b.id === bizId && b.owned);
    if (!biz || amount <= 0) return 0;
    const taken = Math.min(biz.pendingRevenue, Math.round(amount));
    biz.pendingRevenue -= taken;
    this.saveData();
    return taken;
  }

  public collectBusinessRevenue(bizId?: string): { totalCollected: number; message: string } {
    let total = 0;
    if (bizId) {
      const biz = this.data.businesses.find((b) => b.id === bizId);
      if (biz && biz.owned && biz.pendingRevenue > 0) {
        total = biz.pendingRevenue;
        biz.pendingRevenue = 0;
      }
    } else {
      for (const biz of this.data.businesses) {
        if (biz.owned && biz.pendingRevenue > 0) {
          total += biz.pendingRevenue;
          biz.pendingRevenue = 0;
        }
      }
    }

    if (total <= 0) {
      return { totalCollected: 0, message: 'No pending profits to collect yet. Check back soon!' };
    }

    // Direct credit to bank account
    this.processTransaction({
      type: 'BUSINESS_INCOME',
      amount: total,
      description: 'Lagos Enterprise Profit Payout',
      source: 'bank',
    });

    return {
      totalCollected: total,
      message: `₦${total.toLocaleString()} business profits successfully credited to your bank account!`,
    };
  }

  // === REAL ESTATE & PROPERTY SYSTEM ===

  public buyProperty(propId: string, rentMode: boolean = false): { success: boolean; message: string } {
    const prop = this.data.properties.find((p) => p.id === propId);
    if (!prop) return { success: false, message: 'Property not found' };
    if (prop.status === 'owned') {
      return { success: false, message: 'You already own this property!' };
    }
    // A home another player owns outright is theirs to sell, not the market's
    const taken = rentMode ? null : this.deedGate?.('property', propId);
    if (taken) return { success: false, message: taken };

    const price = rentMode ? prop.rentalPriceMonthly : prop.purchasePrice;
    const txType = rentMode ? 'RENT_PAYMENT' : 'PROPERTY_PURCHASE';
    const txDesc = rentMode ? `Monthly Rent: ${prop.name}` : `Title Deed: ${prop.name}`;

    const txRes = this.processTransaction({
      type: txType,
      amount: price,
      description: txDesc,
      source: this.data.bank.balance >= price ? 'bank' : 'wallet',
    });

    if (!txRes.success) {
      return { success: false, message: txRes.message };
    }

    prop.status = rentMode ? 'rented' : 'owned';
    prop.ownerId = this.data.id;
    if (rentMode) {
      this.data.activeHousingId = prop.id;
      // What was paid covers the first four weeks; then rent is due every Saturday (src/life/Dues.ts)
      const today = this.dayNow?.();
      const leases = (this.data.leases ??= {});
      if (today !== undefined) leases[prop.id] = { paidUntil: today + 28, arrears: 0 };
      else delete leases[prop.id];
    } else if (this.data.leases) {
      delete this.data.leases[prop.id];
    }

    // Sync WorldDataManager so World Map & Street Mode reflect ownership immediately
    WorldDataManager.getInstance().updatePropertyStatus(prop.id, prop.status, prop.ownerId);

    // Add smart keycard to inventory bag
    this.addItem({
      id: `key_${prop.id}`,
      name: `${prop.name} Smart Keycard`,
      category: 'key',
      icon: '🔑',
      description: `Official master key and electronic access fob for ${prop.name}.`,
      price: 5000,
      usable: true,
    });

    this.data.stats.streetCred = Math.min(100, this.data.stats.streetCred + (rentMode ? 25 : 50));
    this.saveData();
    if (!rentMode) this.deedChanged?.();

    return {
      success: true,
      message: rentMode
        ? `Lease confirmed! Welcome to ${prop.name}. Smart keycard added to your bag.`
        : `Deed of Ownership Signed! You are now the official landlord of ${prop.name}!`,
    };
  }

  public rentProperty(propId: string): { success: boolean; message: string } {
    return this.buyProperty(propId, true);
  }

  public restAtProperty(propId: string): { success: boolean; message: string } {
    const prop = this.data.properties.find((p) => p.id === propId);
    if (!prop || (prop.status !== 'owned' && prop.status !== 'rented')) {
      return { success: false, message: 'You must own or lease this property to rest here!' };
    }

    this.data.stats.energy = 100;
    this.data.stats.hunger = 100;
    this.saveData();

    return {
      success: true,
      message: 'AC on blast, standby generator humming! Recharged 100% Energy & 100% Hunger.',
    };
  }

  // === JOB SYSTEM ===

  public getJobs(): JobListing[] {
    return DEFAULT_JOBS;
  }

  public getJobById(id: string): JobListing | undefined {
    return DEFAULT_JOBS.find((j) => j.id === id);
  }

  public startJobShift(jobId: string): { success: boolean; message: string } {
    const job = this.getJobById(jobId);
    if (!job) return { success: false, message: 'Job listing not found.' };

    if (this.data.activeJobShift && !this.data.activeJobShift.completed) {
      const elapsed = Date.now() - this.data.activeJobShift.startTime;
      if (elapsed < this.data.activeJobShift.duration * 1000) {
        const remaining = Math.max(0, Math.ceil((this.data.activeJobShift.duration * 1000 - elapsed) / 1000));
        return { success: false, message: `You already have an active shift in progress (${remaining}s remaining)!` };
      }
    }

    if (job.requiredLevel > this.data.career.rankLevel) {
      return { success: false, message: `${job.title} needs career rank ${job.requiredLevel}. You are rank ${this.data.career.rankLevel}: finish more shifts to move up.` };
    }

    if (this.data.stats.energy < 15) {
      return { success: false, message: 'You are too exhausted! Eat some food or rest to regain energy.' };
    }

    this.data.stats.energy = Math.max(0, this.data.stats.energy - 15);
    this.data.activeJobShift = {
      jobId,
      startTime: Date.now(),
      duration: job.shiftDuration,
      completed: false,
    };

    this.saveData();
    return {
      success: true,
      message: `Shift started for ${job.title}! Shift duration: ${job.shiftDuration}s. Hustle hard!`,
    };
  }

  /** Drops a shift the server will never pay, so Collect stops offering money that cannot come. */
  public abandonJobShift(): void {
    if (!this.data.activeJobShift) return;
    this.data.activeJobShift = null;
    this.saveData();
  }

  /** The server has only just clocked this shift, so the wait on the phone starts again from now. */
  public touchJobShiftClock(): void {
    const shift = this.data.activeJobShift;
    if (!shift) return;
    shift.startTime = Date.now();
    shift.completed = false;
    this.saveData();
  }

  public getActiveJobShift(): { job: JobListing; progress: number; remainingSecs: number; isReady: boolean } | null {
    if (!this.data.activeJobShift) return null;
    const job = this.getJobById(this.data.activeJobShift.jobId);
    if (!job) return null;

    const elapsedMs = Date.now() - this.data.activeJobShift.startTime;
    const totalMs = this.data.activeJobShift.duration * 1000;
    const progress = Math.min(1.0, elapsedMs / totalMs);
    const remainingSecs = Math.max(0, Math.ceil((totalMs - elapsedMs) / 1000));
    const isReady = elapsedMs >= totalMs;

    return { job, progress, remainingSecs, isReady };
  }

  public completeJobShift(): { success: boolean; reward: number; message: string } {
    this.syncFromStorage();
    const shiftInfo = this.getActiveJobShift();
    if (!shiftInfo) return { success: false, reward: 0, message: 'No active job shift.' };
    if (!shiftInfo.isReady) {
      return { success: false, reward: 0, message: `Shift still ongoing! ${shiftInfo.remainingSecs}s remaining.` };
    }

    const { job } = shiftInfo;
    // A higher career rank is paid more for the same shift; the employer takes PAYE before paying it
    const pay = Math.round(job.salary * (this.data.career.bonusMultiplier || 1));
    const wage = this.takeWage(pay, job.workplace, job.title, 'lagos', `Completed Shift: ${job.title}`);
    if (!wage.success || !wage.slip) return { success: false, reward: 0, message: wage.message };
    const slip = wage.slip;

    this.addJobExperience(25);
    this.addStreetCred(10);
    const skillMap: Record<string, keyof PlayerSkills> = {
      job_shop_assistant: 'hustle',
      job_mechanic: 'craft',
      job_danfo_driver: 'driving',
      job_food_seller: 'cooking',
      job_office_worker: 'academics',
      job_software_dev: 'coding',
      job_construction: 'fitness',
      job_security: 'fitness',
    };
    const trained = skillMap[job.id] || 'hustle';
    this.addSkillXp(trained, 1);
    this.data.activeJobShift = null;
    this.saveData();
    emitGameEvent('work_shift');

    const note = payeNote(slip);
    return {
      success: true,
      reward: slip.net,
      message: `Shift completed! ${job.workplace} paid ${takeHome(slip)} into your pocket and you gained XP.${note ? ` ${note}` : ''}`,
    };
  }

  /**
   * The worker left before the hour was up. Pays the share of the wage the clock has seen
   * (this device only: on a server the server names that share). Under five seconds, nothing.
   */
  public cashOutJobShift(): { success: boolean; reward: number; message: string } {
    const active = this.data.activeJobShift;
    const shiftInfo = this.getActiveJobShift();
    if (!active || !shiftInfo) return { success: false, reward: 0, message: 'No active job shift.' };
    if (shiftInfo.isReady) return this.completeJobShift();
    const took = Date.now() - active.startTime;
    if (took < 5_000) {
      this.abandonJobShift();
      return { success: true, reward: 0, message: 'You had barely started. Nothing was paid.' };
    }
    const { job } = shiftInfo;
    const share = Math.min(1, took / (active.duration * 1000));
    const pay = Math.max(1, Math.round(job.salary * (this.data.career.bonusMultiplier || 1) * share));
    const wage = this.takeWage(pay, job.workplace, job.title, 'lagos', `Left early: ${job.title}`);
    if (!wage.success || !wage.slip) return { success: false, reward: 0, message: wage.message };
    this.data.activeJobShift = null;
    this.saveData();
    return { success: true, reward: wage.slip.net, message: `You left the shift early. ${job.workplace} paid ${takeHome(wage.slip)} for the time worked.` };
  }

  /**
   * A career shift the server has already paid, at its own rate and after PAYE. Experience is
   * recorded here, and the payslip. The money is not: the server's wallet is what the player has.
   */
  public noteServerJobShift(pay: number, slip?: Payslip): { success: boolean; reward: number; message: string } {
    const shiftInfo = this.getActiveJobShift();
    if (!shiftInfo) return { success: false, reward: 0, message: 'No active job shift.' };
    const { job } = shiftInfo;
    this.addJobExperience(25);
    this.addStreetCred(10);
    const skillMap: Record<string, keyof PlayerSkills> = {
      job_shop_assistant: 'hustle',
      job_mechanic: 'craft',
      job_danfo_driver: 'driving',
      job_food_seller: 'cooking',
      job_office_worker: 'academics',
      job_software_dev: 'coding',
      job_construction: 'fitness',
      job_security: 'fitness',
    };
    this.addSkillXp(skillMap[job.id] || 'hustle', 1);
    this.data.activeJobShift = null;
    this.saveData();
    emitGameEvent('work_shift');
    if (!slip) return { success: true, reward: pay, message: `Shift completed! Earned ₦${pay.toLocaleString()} cash in your pocket and gained XP!` };
    this.noteServerPayslip(slip);
    const note = payeNote(slip);
    return { success: true, reward: slip.net, message: `Shift completed! ${slip.employer} paid ${takeHome(slip)} into your pocket and you gained XP.${note ? ` ${note}` : ''}` };
  }

  // === CAREER PROGRESSION ===

  public addJobExperience(xpGained: number): { leveledUp: boolean; newTitle: string } {
    this.data.career.xp += xpGained;
    this.data.career.completedGigs += 1;

    let leveledUp = false;
    if (this.data.career.xp >= 300 && this.data.career.rankLevel < 3) {
      this.data.career.rankLevel = 3;
      this.data.career.title = 'Lagos Island Chief / Executive';
      this.data.career.bonusMultiplier = 1.5;
      this.data.stats.streetCred = Math.min(100, this.data.stats.streetCred + 30);
      leveledUp = true;
    } else if (this.data.career.xp >= 100 && this.data.career.rankLevel < 2) {
      this.data.career.rankLevel = 2;
      this.data.career.title = 'Senior Hustler / Supervisor';
      this.data.career.bonusMultiplier = 1.25;
      this.data.stats.streetCred = Math.min(100, this.data.stats.streetCred + 15);
      leveledUp = true;
    }

    this.saveData();
    return { leveledUp, newTitle: this.data.career.title };
  }

  // === TRAITS (src/life/Traits.ts) ===

  public getTrait(): TraitId | null {
    return this.data.trait ?? null;
  }

  /** Picks the character's trait. Like the origin, once picked it cannot be changed. */
  public chooseTrait(id: TraitId): { applied: boolean; message: string } {
    this.syncFromStorage();
    const trait = traitById(id);
    if (!trait) return { applied: false, message: 'That is not a trait.' };
    if (this.data.trait) {
      const mine = traitById(this.data.trait);
      return { applied: false, message: `You are already ${mine?.name ?? 'set in your ways'}. A trait cannot be changed once picked.` };
    }
    this.data.trait = trait.id;
    this.saveData();
    this.notifyListeners();
    this.onTraitChosen?.(trait.id);
    return { applied: true, message: `${trait.icon} ${trait.name}: ${trait.blurb}` };
  }

  /** Takes on the trait the game server holds for this account (another device picked it first). */
  public adoptTrait(id: unknown): void {
    if (!isTraitId(id) || this.data.trait === id) return;
    this.data.trait = id;
    this.data.skillCarry = {};
    this.saveData();
    this.notifyListeners();
  }

  /** Set by the online account, to tell the server when a trait is picked */
  public onTraitChosen?: (id: TraitId) => void;

  // === VIRAL ORIGIN DESTINY (Nepo vs. Lapo vs. Tech Bro) ===

  /** The origin sets the starting balances, so it can be chosen once per account. */
  public applyOriginDestiny(destiny: OriginDestiny): { title: string; message: string; applied: boolean } {
    this.syncFromStorage();
    if (this.data.originDestiny) {
      return {
        applied: false,
        title: 'Destiny already chosen',
        message: `You are already living as ${this.data.destinyTitle || 'your chosen origin'}. An origin cannot be changed once picked.`,
      };
    }
    this.data.originDestiny = destiny;

    if (destiny === 'nepo') {
      this.data.destinyTitle = 'Banana Island Billionaire Heir';
      this.data.walletCash = 2500000;
      this.data.bank.balance = 10000000;
      this.data.stats.energy = 100;
      this.data.stats.hunger = 100;
      this.data.stats.streetCred = 35;
      this.data.activeLoan = undefined;

      this.addItem({
        id: 'amex_black',
        name: 'Centurion Black Amex Card',
        category: 'key',
        icon: '💳',
        description: 'Unlimited limit titanium card accepted at Quilox and Eko Atlantic.',
        price: 5000000,
        usable: false,
      });
      this.addItem({
        id: 'cartier_shades',
        name: 'Cartier Gold Frame Sunglasses',
        category: 'gadget',
        icon: '🕶️',
        description: 'Bespoke designer sunglasses for Ikoyi and Banana Island high life.',
        price: 1200000,
        usable: false,
      });
      this.addItem({
        id: 'iphone_promax',
        name: 'Aura Pro Max 1TB Gold',
        category: 'gadget',
        icon: '📱',
        description: 'Top-tier smartphone with custom gold chassis and NaijaPay VIP.',
        price: 2400000,
        usable: true,
      });
      this.addItem({
        id: 'penthouse_pass',
        name: 'Banana Island Penthouse Access Card',
        category: 'key',
        icon: '🔑',
        description: 'Exclusive keycard for private waterfront infinity pool and elevator.',
        price: 10000000,
        usable: false,
      });

      this.data.bank.transactions.unshift({
        id: `tx_nepo_${Date.now()}`,
        type: 'credit',
        amount: 10000000,
        description: 'Family Trust Fund Quarterly Dividend',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      });

      this.saveData();
      return {
        applied: true,
        title: '🌟 Nepo Spawn: Banana Island Heir',
        message: 'Born with a platinum spoon! ₦2,500,000 cash, ₦10,000,000 in bank, Cartier shades & Penthouse card unlocked!',
      };
    } else if (destiny === 'lapo') {
      this.data.destinyTitle = 'Mainland Grassroots Hustler';
      this.data.walletCash = 2500;
      this.data.bank.balance = 1000;
      this.data.stats.energy = 90;
      this.data.stats.hunger = 50;
      this.data.stats.streetCred = 80;
      // Collected every week by the credit officer, the first a week from today (src/life/Dues.ts)
      const today = this.dayNow?.();
      this.data.activeLoan = {
        lender: 'Lapo Microfinance Bank',
        amount: 50000,
        weeklyRepayment: 7500,
        ...(today !== undefined ? { nextDueDay: today + 7 } : {}),
      };

      this.addItem({
        id: 'lapo_loan_slip',
        name: 'Lapo Microfinance Loan Agreement',
        category: 'document',
        icon: '📄',
        description: '₦50,000 seed loan document. Weekly repayment: ₦7,500.',
        price: 50000,
        usable: false,
      });
      this.addItem({
        id: 'danfo_pass',
        name: 'Danfo Weekly Commuter Slip',
        category: 'document',
        icon: '🎫',
        description: 'Yellow bus ticket across Oshodi, Ojota, and Broad Street.',
        price: 1500,
        usable: false,
      });
      this.addItem({
        id: 'pure_water_pack',
        name: 'Bag of Chilled Pure Water (20 Sachets)',
        category: 'food',
        icon: '💧',
        description: 'Street-ready cold pure water bag for quenching heat or reselling.',
        price: 400,
        usable: true,
        energyRestore: 25,
      });

      this.saveData();
      return {
        applied: true,
        title: '⚡ Lapo Spawn: Mainland Street Hustler',
        message: 'Grassroots grit! Starting with ₦2,500 cash, ₦50,000 Lapo microloan, and maximum +80 Street Cred! Time to hustle to the top!',
      };
    } else {
      this.data.destinyTitle = 'Yaba Tech Bro & Startup Founder';
      this.data.walletCash = 150000;
      this.data.bank.balance = 750000;
      this.data.stats.energy = 95;
      this.data.stats.hunger = 80;
      this.data.stats.streetCred = 50;
      this.data.activeLoan = undefined;

      this.addItem({
        id: 'macbook_m3',
        name: 'Apple MacBook Pro M3 Max (36GB)',
        category: 'gadget',
        icon: '💻',
        description: 'Heavyweight dev machine for remote contract work and smart contracts.',
        price: 3500000,
        usable: false,
      });
      this.addItem({
        id: 'otigba_solar_powerbank',
        name: 'Otigba 30,000mAh Solar Power Bank',
        category: 'tool',
        icon: '🔋',
        description: 'Never get shut down when NEPA strikes in Yaba or Ikeja.',
        price: 25000,
        usable: false,
      });
      this.addItem({
        id: 'usd_card',
        name: 'Geegpay Virtual USD Visa Card',
        category: 'key',
        icon: '💳',
        description: 'Direct dollar card for AWS, GitHub, and Silicon Valley remittances.',
        price: 15000,
        usable: false,
      });

      this.data.bank.transactions.unshift({
        id: `tx_tech_${Date.now()}`,
        type: 'credit',
        amount: 750000,
        description: 'Remote San Francisco Seed Retainer',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      });

      this.saveData();
      return {
        applied: true,
        title: '💻 Tech Bro Spawn: Yaba Startup Founder',
        message: 'Funded! ₦150,000 pocket cash, ₦750,000 bank, M3 MacBook Pro & USD Visa Card ready for code deployment!',
      };
    }
  }
}
