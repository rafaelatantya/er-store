import { hashPassword } from "./auth";
import {
  computeCashflowLedger,
  computeHostAccountsWithSlots,
  enrichSubscription,
  normalizeAccountMethod,
  normalizeExpense,
  REVENUE_CUTOFF_DATE,
} from "./domain";
import {
  SEED_ACCOUNT_METHODS,
  SEED_CASHFLOW,
  SEED_EXPENSES,
  SEED_HOST_ACCOUNTS,
  SEED_PRICE_LIST,
  SEED_SUBSCRIPTIONS_ARCHIVE,
  SEED_SUBSCRIPTIONS_CURRENT,
} from "./seed-data";
import type {
  AccountMethod,
  AuditLogEntry,
  CashflowEntry,
  Expense,
  HostAccount,
  PriceListItem,
  Subscription,
} from "./types";

type SqlParam = string | number | null;

interface D1PreparedStatement {
  bind(...values: SqlParam[]): D1PreparedStatement;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  run(): Promise<{ meta?: { last_row_id?: number; changes?: number } }>;
}

interface D1DatabaseLike {
  prepare(sql: string): D1PreparedStatement;
  batch<T = Record<string, unknown>>(
    statements: D1PreparedStatement[]
  ): Promise<Array<{ results: T[] }>>;
  exec(sql: string): Promise<unknown>;
}

export interface DbClient {
  all<T = Record<string, unknown>>(sql: string, params?: SqlParam[]): Promise<T[]>;
  first<T = Record<string, unknown>>(sql: string, params?: SqlParam[]): Promise<T | null>;
  run(
    sql: string,
    params?: SqlParam[]
  ): Promise<{ lastInsertRowid: number; changes: number }>;
  batchAll(
    queries: Array<{ sql: string; params?: SqlParam[] }>
  ): Promise<Array<Record<string, unknown>[]>>;
  exec(sql: string): Promise<void>;
}

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    display_name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'OWNER',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS host_accounts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    account_email TEXT UNIQUE NOT NULL,
    password_type TEXT NOT NULL DEFAULT '',
    two_fa TEXT NOT NULL DEFAULT '',
    authenticator_date TEXT NOT NULL DEFAULT '',
    promo_claimed TEXT NOT NULL DEFAULT '',
    promo_expired TEXT NOT NULL DEFAULT '',
    start_date TEXT NOT NULL DEFAULT '',
    tier_plan TEXT NOT NULL DEFAULT 'PRO',
    account_method TEXT NOT NULL DEFAULT '',
    duration_months INTEGER NOT NULL DEFAULT 12,
    access_via TEXT NOT NULL DEFAULT '',
    reimburse TEXT NOT NULL DEFAULT 'no',
    claim_using TEXT NOT NULL DEFAULT '',
    price INTEGER NOT NULL DEFAULT 0,
    manual_slot_occupied INTEGER,
    max_slot INTEGER NOT NULL DEFAULT 5,
    notes TEXT NOT NULL DEFAULT '',
    created_by TEXT NOT NULL DEFAULT 'system',
    updated_by TEXT NOT NULL DEFAULT 'system',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS subscriptions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email_slot TEXT NOT NULL DEFAULT '',
    still_in_family INTEGER NOT NULL DEFAULT 1,
    account_type TEXT NOT NULL DEFAULT 'Sharing',
    user_email TEXT NOT NULL DEFAULT '',
    phone_no TEXT NOT NULL DEFAULT '',
    duration_months INTEGER NOT NULL DEFAULT 1,
    start_date TEXT NOT NULL DEFAULT '',
    end_date TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'ACTIVE',
    total_price_paid INTEGER NOT NULL DEFAULT 0,
    comments TEXT NOT NULL DEFAULT '',
    is_archive INTEGER NOT NULL DEFAULT 0,
    valid_note TEXT NOT NULL DEFAULT '',
    created_by TEXT NOT NULL DEFAULT 'system',
    updated_by TEXT NOT NULL DEFAULT 'system',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS expenses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL DEFAULT '',
    cost_description TEXT NOT NULL DEFAULT '',
    qty INTEGER NOT NULL DEFAULT 1,
    unit TEXT NOT NULL DEFAULT 'akun',
    price_per_qty INTEGER NOT NULL DEFAULT 0,
    total_price INTEGER NOT NULL DEFAULT 0,
    paid_to TEXT NOT NULL DEFAULT '',
    is_paid INTEGER NOT NULL DEFAULT 0,
    comments TEXT NOT NULL DEFAULT '',
    created_by TEXT NOT NULL DEFAULT 'system',
    updated_by TEXT NOT NULL DEFAULT 'system',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS cashflow (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    inflow INTEGER NOT NULL DEFAULT 0,
    outflow INTEGER NOT NULL DEFAULT 0,
    comments TEXT NOT NULL DEFAULT '',
    is_auto INTEGER NOT NULL DEFAULT 0,
    auto_type TEXT,
    created_by TEXT NOT NULL DEFAULT 'system',
    updated_by TEXT NOT NULL DEFAULT 'system',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS price_list (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    account_type TEXT NOT NULL,
    duration_months INTEGER NOT NULL,
    price INTEGER NOT NULL,
    updated_by TEXT NOT NULL DEFAULT 'system',
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE(account_type, duration_months)
  )`,
  `CREATE TABLE IF NOT EXISTS audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL,
    display_name TEXT NOT NULL,
    action TEXT NOT NULL,
    entity TEXT NOT NULL,
    entity_id TEXT NOT NULL DEFAULT '',
    summary TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS account_methods (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT UNIQUE NOT NULL,
    duration_months INTEGER NOT NULL DEFAULT 12,
    ai_model_access TEXT NOT NULL DEFAULT 'Semua Model AI',
    notes TEXT NOT NULL DEFAULT '',
    badge_color TEXT NOT NULL DEFAULT 'sky',
    is_active INTEGER NOT NULL DEFAULT 1,
    created_by TEXT NOT NULL DEFAULT 'system',
    updated_by TEXT NOT NULL DEFAULT 'system',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS idempotency_keys (
    key TEXT PRIMARY KEY,
    method TEXT NOT NULL,
    path TEXT NOT NULL,
    username TEXT NOT NULL,
    status_code INTEGER NOT NULL,
    response_body TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE INDEX IF NOT EXISTS idx_subs_archive ON subscriptions(is_archive)`,
  `CREATE INDEX IF NOT EXISTS idx_subs_slot_family ON subscriptions(email_slot, still_in_family)`,
  `CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS idx_idempotency_created ON idempotency_keys(created_at)`,
];

function wrapD1(d1: D1DatabaseLike): DbClient {
  return {
    async all<T = Record<string, unknown>>(sql: string, params: SqlParam[] = []) {
      const stmt = params.length ? d1.prepare(sql).bind(...params) : d1.prepare(sql);
      const { results } = await stmt.all<T>();
      return results;
    },
    async first<T = Record<string, unknown>>(sql: string, params: SqlParam[] = []) {
      const stmt = params.length ? d1.prepare(sql).bind(...params) : d1.prepare(sql);
      return stmt.first<T>();
    },
    async run(sql: string, params: SqlParam[] = []) {
      const stmt = params.length ? d1.prepare(sql).bind(...params) : d1.prepare(sql);
      const res = await stmt.run();
      return {
        lastInsertRowid: Number(res.meta?.last_row_id ?? 0),
        changes: Number(res.meta?.changes ?? 0),
      };
    },
    async batchAll(queries) {
      const stmts = queries.map((q) =>
        q.params?.length ? d1.prepare(q.sql).bind(...q.params) : d1.prepare(q.sql)
      );
      const results = await d1.batch(stmts);
      return results.map((r) => r.results);
    },
    async exec(sql: string) {
      await d1.exec(sql);
    },
  };
}

declare global {
  // eslint-disable-next-line no-var
  var __erStoreLocalSqlite: DbClient | undefined;
  // eslint-disable-next-line no-var
  var __erStoreInitialized: Promise<void> | undefined;
}

async function getLocalSqliteClient(): Promise<DbClient> {
  if (globalThis.__erStoreLocalSqlite) return globalThis.__erStoreLocalSqlite;

  const fs = await import("node:fs");
  const path = await import("node:path");
  const { DatabaseSync } = await import("node:sqlite");

  const dataDir = path.join(process.cwd(), "data");
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  const db = new DatabaseSync(path.join(dataDir, "er-store.db"));
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");

  const client: DbClient = {
    async all<T = Record<string, unknown>>(sql: string, params: SqlParam[] = []) {
      return db.prepare(sql).all(...params) as T[];
    },
    async first<T = Record<string, unknown>>(sql: string, params: SqlParam[] = []) {
      const row = db.prepare(sql).get(...params);
      return (row as T | undefined) ?? null;
    },
    async run(sql: string, params: SqlParam[] = []) {
      const res = db.prepare(sql).run(...params);
      return {
        lastInsertRowid: Number(res.lastInsertRowid ?? 0),
        changes: Number(res.changes ?? 0),
      };
    },
    async batchAll(queries) {
      return queries.map(
        (q) => db.prepare(q.sql).all(...(q.params ?? [])) as Record<string, unknown>[]
      );
    },
    async exec(sql: string) {
      db.exec(sql);
    },
  };

  globalThis.__erStoreLocalSqlite = client;
  return client;
}

function resolveCloudflareD1(): D1DatabaseLike | null {
  const cfCtx = (
    globalThis as unknown as Record<
      symbol,
      { env?: { DB?: D1DatabaseLike } } | undefined
    >
  )[Symbol.for("__cloudflare-context__")];
  return cfCtx?.env?.DB ?? null;
}

async function ensureInitialized(db: DbClient): Promise<void> {
  for (const sql of SCHEMA_STATEMENTS) {
    await db.run(sql);
  }

  // Safely migrate existing databases that don't have host_accounts.account_method yet
  try {
    await db.run("ALTER TABLE host_accounts ADD COLUMN account_method TEXT NOT NULL DEFAULT ''");
  } catch {
    // Column already exists
  }
  await db.run("CREATE INDEX IF NOT EXISTS idx_hosts_method ON host_accounts(account_method)");

  const methodCount = Number(
    (await db.first<{ c: number }>("SELECT COUNT(*) as c FROM account_methods"))?.c ?? 0
  );
  if (methodCount === 0) {
    for (const m of SEED_ACCOUNT_METHODS) {
      await db.run(
        `INSERT OR IGNORE INTO account_methods (
          name, duration_months, ai_model_access, notes, badge_color, created_by, updated_by
        ) VALUES (?, ?, ?, ?, ?, 'rico', 'rico')`,
        [m.name, m.duration_months, m.ai_model_access, m.notes, m.badge_color]
      );
    }
  }

  const userCount = Number(
    (await db.first<{ c: number }>("SELECT COUNT(*) as c FROM users"))?.c ?? 0
  );
  if (userCount === 0) {
    const [ricoHash, evanHash] = await Promise.all([
      hashPassword("erstudio-rico"),
      hashPassword("erstudio-evan"),
    ]);
    await db.run(
      "INSERT OR IGNORE INTO users (username, display_name, password_hash, role) VALUES (?, ?, ?, ?)",
      ["rico", "Rico", ricoHash, "OWNER"]
    );
    await db.run(
      "INSERT OR IGNORE INTO users (username, display_name, password_hash, role) VALUES (?, ?, ?, ?)",
      ["evan", "Evan", evanHash, "OWNER"]
    );
  }

  const priceCount = Number(
    (await db.first<{ c: number }>("SELECT COUNT(*) as c FROM price_list"))?.c ?? 0
  );
  if (priceCount === 0) {
    for (const p of SEED_PRICE_LIST) {
      await db.run(
        "INSERT OR IGNORE INTO price_list (account_type, duration_months, price) VALUES (?, ?, ?)",
        [p.account_type, p.duration_months, p.price]
      );
    }
  }

  const hostCount = Number(
    (await db.first<{ c: number }>("SELECT COUNT(*) as c FROM host_accounts"))?.c ?? 0
  );
  if (hostCount === 0) {
    for (const h of SEED_HOST_ACCOUNTS) {
      const inferredMethod =
        h.claim_using.toLowerCase().includes("jio") || h.duration_months === 18
          ? "JIO"
          : h.tier_plan === "PRO" && h.duration_months === 12
            ? "Pixel"
            : "";
      await db.run(
        `INSERT OR IGNORE INTO host_accounts (
          account_email, password_type, two_fa, authenticator_date,
          promo_claimed, promo_expired, start_date, tier_plan, account_method,
          duration_months, access_via, reimburse, claim_using,
          price, manual_slot_occupied, max_slot, notes, created_by, updated_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'rico', 'rico')`,
        [
          h.account_email,
          h.password_type,
          h.two_fa,
          h.authenticator_date,
          h.promo_claimed,
          h.promo_expired,
          h.start_date,
          h.tier_plan,
          inferredMethod,
          h.duration_months,
          h.access_via,
          h.reimburse,
          h.claim_using,
          h.price,
          h.manual_slot_occupied,
          h.max_slot,
          h.notes,
        ]
      );
    }
  } else {
    // Backfill existing host accounts that don't have account_method assigned yet
    await db.run(
      `UPDATE host_accounts SET account_method = 'JIO'
       WHERE account_method = '' AND (LOWER(claim_using) LIKE '%jio%' OR duration_months = 18)`
    );
    await db.run(
      `UPDATE host_accounts SET account_method = 'Pixel'
       WHERE account_method = '' AND tier_plan = 'PRO' AND duration_months = 12`
    );
  }

  const subCount = Number(
    (await db.first<{ c: number }>("SELECT COUNT(*) as c FROM subscriptions"))?.c ?? 0
  );
  if (subCount === 0) {
    for (const s of [...SEED_SUBSCRIPTIONS_CURRENT, ...SEED_SUBSCRIPTIONS_ARCHIVE]) {
      await db.run(
        `INSERT INTO subscriptions (
          email_slot, still_in_family, account_type, user_email, phone_no,
          duration_months, start_date, end_date, status, total_price_paid,
          comments, is_archive, valid_note, created_by, updated_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'rico', 'rico')`,
        [
          s.email_slot,
          s.still_in_family,
          s.account_type,
          s.user_email,
          s.phone_no,
          s.duration_months,
          s.start_date,
          s.end_date,
          s.status,
          s.total_price_paid,
          s.comments,
          s.is_archive,
          s.valid_note,
        ]
      );
    }
  }

  const expCount = Number(
    (await db.first<{ c: number }>("SELECT COUNT(*) as c FROM expenses"))?.c ?? 0
  );
  if (expCount === 0) {
    for (const e of SEED_EXPENSES) {
      await db.run(
        `INSERT INTO expenses (
          date, cost_description, qty, unit, price_per_qty,
          total_price, paid_to, is_paid, comments, created_by, updated_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'rico', 'rico')`,
        [
          e.date,
          e.cost_description,
          e.qty,
          e.unit,
          e.price_per_qty,
          e.total_price,
          e.paid_to,
          e.is_paid,
          e.comments,
        ]
      );
    }
  }

  const cfCount = Number(
    (await db.first<{ c: number }>("SELECT COUNT(*) as c FROM cashflow"))?.c ?? 0
  );
  if (cfCount === 0) {
    for (const c of SEED_CASHFLOW) {
      await db.run(
        `INSERT INTO cashflow (
          date, description, inflow, outflow, comments, is_auto, auto_type, created_by, updated_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'rico', 'rico')`,
        [
          c.date,
          c.description,
          c.inflow,
          c.outflow,
          c.comments,
          c.is_auto,
          c.auto_type,
        ]
      );
    }
  }
}

export async function getDb(): Promise<DbClient> {
  const d1 = resolveCloudflareD1();
  const db = d1 ? wrapD1(d1) : await getLocalSqliteClient();

  if (!globalThis.__erStoreInitialized) {
    globalThis.__erStoreInitialized = ensureInitialized(db).catch((err) => {
      globalThis.__erStoreInitialized = undefined;
      throw err;
    });
  }
  await globalThis.__erStoreInitialized;
  return db;
}

export async function logAudit(params: {
  username: string;
  displayName: string;
  action: "CREATE" | "UPDATE" | "DELETE" | "LOGIN" | "AUTH";
  entity: string;
  entityId?: string | number;
  summary: string;
}): Promise<void> {
  const db = await getDb();
  await db.run(
    `INSERT INTO audit_logs (username, display_name, action, entity, entity_id, summary)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      params.username,
      params.displayName,
      params.action,
      params.entity,
      String(params.entityId ?? ""),
      params.summary,
    ]
  );
}

/**
 * Single batched read for the entire app state (1 D1 round-trip!).
 * Eliminates redundant per-tab HTTP requests on Cloudflare Free Tier.
 */
export async function getBootstrapPayload(): Promise<{
  subscriptions: Subscription[];
  archiveSubscriptions: Subscription[];
  hostAccounts: HostAccount[];
  accountMethods: AccountMethod[];
  expenses: Expense[];
  cashflow: {
    entries: CashflowEntry[];
    totalInflow: number;
    totalOutflow: number;
    currentBalance: number;
  };
  priceList: PriceListItem[];
  recentLogs: AuditLogEntry[];
}> {
  const db = await getDb();
  const [
    rawSubs,
    rawArchive,
    rawHosts,
    rawMethods,
    rawExpenses,
    rawCashflow,
    rawPrices,
    rawLogs,
  ] = await db.batchAll([
    { sql: "SELECT * FROM subscriptions WHERE is_archive = 0 ORDER BY id ASC" },
    { sql: "SELECT * FROM subscriptions WHERE is_archive = 1 ORDER BY id ASC" },
    { sql: "SELECT * FROM host_accounts ORDER BY id ASC" },
    { sql: "SELECT * FROM account_methods ORDER BY id ASC" },
    { sql: "SELECT * FROM expenses ORDER BY id ASC" },
    { sql: "SELECT * FROM cashflow ORDER BY id ASC" },
    { sql: "SELECT * FROM price_list ORDER BY account_type DESC, duration_months ASC" },
    { sql: "SELECT * FROM audit_logs ORDER BY id DESC LIMIT 150" },
  ]);

  const subscriptions = rawSubs.map(enrichSubscription);
  const archiveSubscriptions = rawArchive.map(enrichSubscription);
  const hostAccounts = computeHostAccountsWithSlots(rawHosts, subscriptions);
  const accountMethods = rawMethods.map(normalizeAccountMethod);
  const expenses = rawExpenses.map(normalizeExpense);

  const expensesTotal = expenses.reduce((s, e) => s + e.total_price, 0);
  const subsRevenueSinceCutoff = subscriptions
    .filter((s) => s.start_date >= REVENUE_CUTOFF_DATE)
    .reduce((s, item) => s + item.total_price_paid, 0);

  const cashflow = computeCashflowLedger(
    rawCashflow,
    expensesTotal,
    subsRevenueSinceCutoff
  );

  return {
    subscriptions,
    archiveSubscriptions,
    hostAccounts,
    accountMethods,
    expenses,
    cashflow,
    priceList: rawPrices as unknown as PriceListItem[],
    recentLogs: rawLogs as unknown as AuditLogEntry[],
  };
}

export async function getHostAccountsWithSlots(): Promise<HostAccount[]> {
  const db = await getDb();
  const [rawHosts, rawSubs] = await db.batchAll([
    { sql: "SELECT * FROM host_accounts ORDER BY id ASC" },
    { sql: "SELECT * FROM subscriptions WHERE is_archive = 0 ORDER BY id ASC" },
  ]);
  return computeHostAccountsWithSlots(rawHosts, rawSubs.map(enrichSubscription));
}

export async function getCashflowWithComputed() {
  const db = await getDb();
  const [rawCashflow, expAgg, subAgg] = await db.batchAll([
    { sql: "SELECT * FROM cashflow ORDER BY id ASC" },
    { sql: "SELECT COALESCE(SUM(total_price), 0) as total FROM expenses" },
    {
      sql: "SELECT COALESCE(SUM(total_price_paid), 0) as total FROM subscriptions WHERE is_archive = 0 AND start_date >= ?",
      params: [REVENUE_CUTOFF_DATE],
    },
  ]);

  const expensesTotal = Number(expAgg[0]?.total ?? 0);
  const subsRevenueSinceCutoff = Number(subAgg[0]?.total ?? 0);
  return computeCashflowLedger(rawCashflow, expensesTotal, subsRevenueSinceCutoff);
}

export { enrichSubscription, normalizeExpense };
