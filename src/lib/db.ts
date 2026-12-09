import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { hashPassword } from "./auth";
import {
  SEED_CASHFLOW,
  SEED_EXPENSES,
  SEED_HOST_ACCOUNTS,
  SEED_PRICE_LIST,
  SEED_SUBSCRIPTIONS_ARCHIVE,
  SEED_SUBSCRIPTIONS_CURRENT,
} from "./seed-data";
import { computeDaysLeft } from "./format";
import type {
  CashflowEntry,
  HostAccount,
  Subscription,
} from "./types";

const DATA_DIR = path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "er-store.db");

declare global {
  // eslint-disable-next-line no-var
  var __erStoreDb: DatabaseSync | undefined;
}

function initSchema(db: DatabaseSync) {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      display_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'ADMIN',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS host_accounts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      account_email TEXT UNIQUE NOT NULL,
      password_type TEXT NOT NULL DEFAULT '',
      two_fa TEXT NOT NULL DEFAULT '',
      authenticator_date TEXT NOT NULL DEFAULT '',
      promo_claimed TEXT NOT NULL DEFAULT '',
      promo_expired TEXT NOT NULL DEFAULT '',
      start_date TEXT NOT NULL DEFAULT '',
      tier_plan TEXT NOT NULL DEFAULT 'PRO',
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
    );

    CREATE TABLE IF NOT EXISTS subscriptions (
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
    );

    CREATE TABLE IF NOT EXISTS expenses (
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
    );

    CREATE TABLE IF NOT EXISTS cashflow (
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
    );

    CREATE TABLE IF NOT EXISTS price_list (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      account_type TEXT NOT NULL,
      duration_months INTEGER NOT NULL,
      price INTEGER NOT NULL,
      updated_by TEXT NOT NULL DEFAULT 'system',
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(account_type, duration_months)
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL,
      display_name TEXT NOT NULL,
      action TEXT NOT NULL,
      entity TEXT NOT NULL,
      entity_id TEXT NOT NULL DEFAULT '',
      summary TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
}

function seedIfEmpty(db: DatabaseSync) {
  const userCount = (
    db.prepare("SELECT COUNT(*) as c FROM users").get() as { c: number }
  ).c;

  if (userCount === 0) {
    const insertUser = db.prepare(
      "INSERT INTO users (username, display_name, password_hash, role) VALUES (?, ?, ?, ?)"
    );
    insertUser.run("rico", "Rico", hashPassword("erstudio-rico"), "OWNER");
    insertUser.run("evan", "Evan", hashPassword("erstudio-evan"), "OWNER");
  }

  const priceCount = (
    db.prepare("SELECT COUNT(*) as c FROM price_list").get() as { c: number }
  ).c;
  if (priceCount === 0) {
    const stmt = db.prepare(
      "INSERT INTO price_list (account_type, duration_months, price) VALUES (?, ?, ?)"
    );
    for (const p of SEED_PRICE_LIST) {
      stmt.run(p.account_type, p.duration_months, p.price);
    }
  }

  const hostCount = (
    db.prepare("SELECT COUNT(*) as c FROM host_accounts").get() as { c: number }
  ).c;
  if (hostCount === 0) {
    const stmt = db.prepare(`
      INSERT INTO host_accounts (
        account_email, password_type, two_fa, authenticator_date,
        promo_claimed, promo_expired, start_date, tier_plan,
        duration_months, access_via, reimburse, claim_using,
        price, manual_slot_occupied, max_slot, notes, created_by, updated_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'rico', 'rico')
    `);
    for (const h of SEED_HOST_ACCOUNTS) {
      stmt.run(
        h.account_email,
        h.password_type,
        h.two_fa,
        h.authenticator_date,
        h.promo_claimed,
        h.promo_expired,
        h.start_date,
        h.tier_plan,
        h.duration_months,
        h.access_via,
        h.reimburse,
        h.claim_using,
        h.price,
        h.manual_slot_occupied,
        h.max_slot,
        h.notes
      );
    }
  }

  const subCount = (
    db.prepare("SELECT COUNT(*) as c FROM subscriptions").get() as { c: number }
  ).c;
  if (subCount === 0) {
    const stmt = db.prepare(`
      INSERT INTO subscriptions (
        email_slot, still_in_family, account_type, user_email, phone_no,
        duration_months, start_date, end_date, status, total_price_paid,
        comments, is_archive, valid_note, created_by, updated_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'rico', 'rico')
    `);
    for (const s of [...SEED_SUBSCRIPTIONS_CURRENT, ...SEED_SUBSCRIPTIONS_ARCHIVE]) {
      stmt.run(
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
        s.valid_note
      );
    }
  }

  const expCount = (
    db.prepare("SELECT COUNT(*) as c FROM expenses").get() as { c: number }
  ).c;
  if (expCount === 0) {
    const stmt = db.prepare(`
      INSERT INTO expenses (
        date, cost_description, qty, unit, price_per_qty,
        total_price, paid_to, is_paid, comments, created_by, updated_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'rico', 'rico')
    `);
    for (const e of SEED_EXPENSES) {
      stmt.run(
        e.date,
        e.cost_description,
        e.qty,
        e.unit,
        e.price_per_qty,
        e.total_price,
        e.paid_to,
        e.is_paid,
        e.comments
      );
    }
  }

  const cfCount = (
    db.prepare("SELECT COUNT(*) as c FROM cashflow").get() as { c: number }
  ).c;
  if (cfCount === 0) {
    const stmt = db.prepare(`
      INSERT INTO cashflow (
        date, description, inflow, outflow, comments, is_auto, auto_type, created_by, updated_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'rico', 'rico')
    `);
    for (const c of SEED_CASHFLOW) {
      stmt.run(
        c.date,
        c.description,
        c.inflow,
        c.outflow,
        c.comments,
        c.is_auto,
        c.auto_type
      );
    }
  }
}

export function getDb(): DatabaseSync {
  if (!globalThis.__erStoreDb) {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const db = new DatabaseSync(DB_PATH);
    initSchema(db);
    seedIfEmpty(db);
    globalThis.__erStoreDb = db;
  }
  return globalThis.__erStoreDb;
}

export function logAudit(params: {
  username: string;
  displayName: string;
  action: "CREATE" | "UPDATE" | "DELETE" | "LOGIN" | "AUTH";
  entity: string;
  entityId?: string | number;
  summary: string;
}) {
  const db = getDb();
  db.prepare(
    `INSERT INTO audit_logs (username, display_name, action, entity, entity_id, summary)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(
    params.username,
    params.displayName,
    params.action,
    params.entity,
    String(params.entityId ?? ""),
    params.summary
  );
}

export function enrichSubscription(row: Record<string, unknown>): Subscription {
  const endDate = String(row.end_date ?? "");
  const daysLeft = computeDaysLeft(endDate);
  const accountType = String(row.account_type ?? "Sharing");
  const stillInFamily = Boolean(row.still_in_family);
  const computedStatus: "ACTIVE" | "INACTIVE" =
    daysLeft > 0 ? "ACTIVE" : "INACTIVE";
  const slotsUsed = stillInFamily
    ? accountType.toLowerCase() === "personal"
      ? 5
      : 1
    : 0;

  return {
    id: Number(row.id),
    email_slot: String(row.email_slot ?? ""),
    still_in_family: stillInFamily,
    account_type: accountType,
    user_email: String(row.user_email ?? ""),
    phone_no: String(row.phone_no ?? ""),
    duration_months: Number(row.duration_months ?? 1),
    start_date: String(row.start_date ?? ""),
    end_date: endDate,
    status: String(row.status ?? computedStatus),
    total_price_paid: Number(row.total_price_paid ?? 0),
    comments: String(row.comments ?? ""),
    is_archive: Boolean(row.is_archive),
    valid_note: String(row.valid_note ?? ""),
    created_by: String(row.created_by ?? ""),
    updated_by: String(row.updated_by ?? ""),
    created_at: String(row.created_at ?? ""),
    updated_at: String(row.updated_at ?? ""),
    days_left: daysLeft,
    computed_status: computedStatus,
    slots_used: slotsUsed,
  };
}

export function getHostAccountsWithSlots(): HostAccount[] {
  const db = getDb();
  const hosts = db
    .prepare("SELECT * FROM host_accounts ORDER BY id ASC")
    .all() as Record<string, unknown>[];

  const activeSubs = db
    .prepare(
      "SELECT email_slot, account_type, still_in_family FROM subscriptions WHERE is_archive = 0 AND still_in_family = 1"
    )
    .all() as {
    email_slot: string;
    account_type: string;
    still_in_family: number;
  }[];

  const slotMap = new Map<string, number>();
  for (const s of activeSubs) {
    const key = (s.email_slot || "").trim().toLowerCase();
    if (!key) continue;
    const weight = s.account_type.toLowerCase() === "personal" ? 5 : 1;
    slotMap.set(key, (slotMap.get(key) ?? 0) + weight);
  }

  return hosts.map((h) => {
    const email = String(h.account_email ?? "");
    const key = email.trim().toLowerCase();
    const maxSlot = Number(h.max_slot ?? 0);
    const manualVal =
      h.manual_slot_occupied === null || h.manual_slot_occupied === undefined
        ? null
        : Number(h.manual_slot_occupied);
    const liveFromSubs = slotMap.get(key) ?? 0;
    const effectiveOccupied = manualVal !== null ? manualVal : liveFromSubs;
    const remaining = Math.max(0, maxSlot - effectiveOccupied);

    return {
      id: Number(h.id),
      account_email: email,
      password_type: String(h.password_type ?? ""),
      two_fa: String(h.two_fa ?? ""),
      authenticator_date: String(h.authenticator_date ?? ""),
      promo_claimed: String(h.promo_claimed ?? ""),
      promo_expired: String(h.promo_expired ?? ""),
      start_date: String(h.start_date ?? ""),
      tier_plan: String(h.tier_plan ?? ""),
      duration_months: Number(h.duration_months ?? 0),
      access_via: String(h.access_via ?? ""),
      reimburse: String(h.reimburse ?? ""),
      claim_using: String(h.claim_using ?? ""),
      price: Number(h.price ?? 0),
      manual_slot_occupied: manualVal,
      max_slot: maxSlot,
      notes: String(h.notes ?? ""),
      created_by: String(h.created_by ?? ""),
      updated_by: String(h.updated_by ?? ""),
      created_at: String(h.created_at ?? ""),
      updated_at: String(h.updated_at ?? ""),
      live_slots_occupied: effectiveOccupied,
      remaining_slots: remaining,
    };
  });
}

export function getCashflowWithComputed(): {
  entries: CashflowEntry[];
  totalInflow: number;
  totalOutflow: number;
  currentBalance: number;
} {
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM cashflow ORDER BY id ASC")
    .all() as Record<string, unknown>[];

  const expensesTotal = Number(
    (
      db
        .prepare("SELECT COALESCE(SUM(total_price), 0) as total FROM expenses")
        .get() as { total: number }
    ).total
  );

  // Cutoff date matches the spreadsheet balancer per 19 Oktober 2026
  const subsSinceCutoff = Number(
    (
      db
        .prepare(
          "SELECT COALESCE(SUM(total_price_paid), 0) as total FROM subscriptions WHERE is_archive = 0 AND start_date >= '2026-10-19'"
        )
        .get() as { total: number }
    ).total
  );

  let running = 0;
  let totalInflow = 0;
  let totalOutflow = 0;

  const entries: CashflowEntry[] = rows.map((r) => {
    const isAuto = Boolean(r.is_auto);
    const autoType = r.auto_type ? String(r.auto_type) : null;
    let inflow = Number(r.inflow ?? 0);
    let outflow = Number(r.outflow ?? 0);

    if (isAuto && autoType === "expenses_total") {
      inflow = 0;
      outflow = expensesTotal;
    } else if (isAuto && autoType === "subscriptions_since_cutoff") {
      inflow = subsSinceCutoff;
      outflow = 0;
    }

    totalInflow += inflow;
    totalOutflow += outflow;
    running += inflow - outflow;

    return {
      id: Number(r.id),
      date: String(r.date ?? ""),
      description: String(r.description ?? ""),
      inflow,
      outflow,
      comments: String(r.comments ?? ""),
      is_auto: isAuto,
      auto_type: autoType,
      created_by: String(r.created_by ?? ""),
      updated_by: String(r.updated_by ?? ""),
      created_at: String(r.created_at ?? ""),
      updated_at: String(r.updated_at ?? ""),
      running_balance: running,
    };
  });

  return {
    entries,
    totalInflow,
    totalOutflow,
    currentBalance: totalInflow - totalOutflow,
  };
}
