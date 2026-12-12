import { computeDaysLeft } from "./format";
import type { AccountMethod, CashflowEntry, Expense, HostAccount, Subscription } from "./types";

/**
 * Pure domain calculation helpers shared between server & client.
 * Zero I/O, zero redundancy — keeps Cloudflare Worker CPU < 1ms.
 */

export const REVENUE_CUTOFF_DATE = "2026-10-19";

export function enrichSubscription(row: Record<string, unknown>): Subscription {
  const endDate = String(row.end_date ?? "");
  const daysLeft = computeDaysLeft(endDate);
  const accountType = String(row.account_type ?? "Sharing");
  const stillInFamily = Boolean(row.still_in_family);
  const computedStatus: "ACTIVE" | "INACTIVE" = daysLeft > 0 ? "ACTIVE" : "INACTIVE";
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

export function normalizeAccountMethod(row: Record<string, unknown>): AccountMethod {
  return {
    id: Number(row.id),
    name: String(row.name ?? ""),
    duration_months: Number(row.duration_months ?? 12),
    ai_model_access: String(row.ai_model_access ?? ""),
    notes: String(row.notes ?? ""),
    badge_color: String(row.badge_color ?? "sky"),
    is_active: row.is_active === undefined ? true : Boolean(row.is_active),
    created_by: String(row.created_by ?? ""),
    updated_by: String(row.updated_by ?? ""),
    created_at: String(row.created_at ?? ""),
    updated_at: String(row.updated_at ?? ""),
  };
}

export function normalizeExpense(row: Record<string, unknown>): Expense {
  return {
    id: Number(row.id),
    date: String(row.date ?? ""),
    cost_description: String(row.cost_description ?? ""),
    qty: Number(row.qty ?? 1),
    unit: String(row.unit ?? "akun"),
    price_per_qty: Number(row.price_per_qty ?? 0),
    total_price: Number(row.total_price ?? 0),
    paid_to: String(row.paid_to ?? ""),
    is_paid: Boolean(row.is_paid),
    comments: String(row.comments ?? ""),
    created_by: String(row.created_by ?? ""),
    updated_by: String(row.updated_by ?? ""),
    created_at: String(row.created_at ?? ""),
    updated_at: String(row.updated_at ?? ""),
  };
}

export function computeHostAccountsWithSlots(
  rawHosts: Record<string, unknown>[],
  currentSubscriptions: Subscription[]
): HostAccount[] {
  const slotMap = new Map<string, number>();
  for (const s of currentSubscriptions) {
    if (s.is_archive || !s.still_in_family) continue;
    const key = s.email_slot.trim().toLowerCase();
    if (!key) continue;
    const weight = s.account_type.toLowerCase() === "personal" ? 5 : 1;
    slotMap.set(key, (slotMap.get(key) ?? 0) + weight);
  }

  return rawHosts.map((h) => {
    const email = String(h.account_email ?? "");
    const key = email.trim().toLowerCase();
    const maxSlot = Number(h.max_slot ?? 0);
    const manualVal =
      h.manual_slot_occupied === null || h.manual_slot_occupied === undefined
        ? null
        : Number(h.manual_slot_occupied);
    const effectiveOccupied = manualVal !== null ? manualVal : slotMap.get(key) ?? 0;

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
      account_method: String(h.account_method ?? ""),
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
      remaining_slots: Math.max(0, maxSlot - effectiveOccupied),
    };
  });
}

export function computeCashflowLedger(
  rawCashflow: Record<string, unknown>[],
  expensesTotal: number,
  subsRevenueSinceCutoff: number
): {
  entries: CashflowEntry[];
  totalInflow: number;
  totalOutflow: number;
  currentBalance: number;
} {
  let running = 0;
  let totalInflow = 0;
  let totalOutflow = 0;

  const entries: CashflowEntry[] = rawCashflow.map((r) => {
    const isAuto = Boolean(r.is_auto);
    const autoType = r.auto_type ? String(r.auto_type) : null;
    let inflow = Number(r.inflow ?? 0);
    let outflow = Number(r.outflow ?? 0);

    if (isAuto && autoType === "expenses_total") {
      inflow = 0;
      outflow = expensesTotal;
    } else if (isAuto && autoType === "subscriptions_since_cutoff") {
      inflow = subsRevenueSinceCutoff;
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
