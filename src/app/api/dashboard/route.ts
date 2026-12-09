import { NextResponse } from "next/server";
import {
  enrichSubscription,
  getCashflowWithComputed,
  getDb,
  getHostAccountsWithSlots,
} from "@/lib/db";
import { requireAuth } from "@/lib/api-auth";

export async function GET() {
  const { error } = await requireAuth();
  if (error) return error;

  const db = getDb();
  const cf = getCashflowWithComputed();
  const hosts = getHostAccountsWithSlots();

  const currentSubRows = db
    .prepare("SELECT * FROM subscriptions WHERE is_archive = 0 ORDER BY id ASC")
    .all() as Record<string, unknown>[];
  const subscriptions = currentSubRows.map(enrichSubscription);

  const activeSubs = subscriptions.filter((s) => s.computed_status === "ACTIVE");
  const inactiveStillInFamily = subscriptions.filter(
    (s) => s.computed_status === "INACTIVE" && s.still_in_family
  );
  const expiringSoon = activeSubs
    .filter((s) => (s.days_left ?? 0) <= 30)
    .sort((a, b) => (a.days_left ?? 0) - (b.days_left ?? 0));

  const totalCurrentRevenue = subscriptions.reduce(
    (sum, s) => sum + s.total_price_paid,
    0
  );
  const revenueSinceCutoff = subscriptions
    .filter((s) => s.start_date >= "2026-10-19")
    .reduce((sum, s) => sum + s.total_price_paid, 0);

  const expensesRows = db
    .prepare("SELECT * FROM expenses ORDER BY id ASC")
    .all() as { total_price: number; is_paid: number; paid_to: string }[];
  const totalExpenses = expensesRows.reduce((s, e) => s + Number(e.total_price), 0);
  const unpaidExpenses = expensesRows
    .filter((e) => !e.is_paid)
    .reduce((s, e) => s + Number(e.total_price), 0);

  // Compute Evan & Rico dividends from cashflow
  let dividendEvan = 0;
  let dividendRico = 0;
  for (const entry of cf.entries) {
    const desc = entry.description.toLowerCase();
    if (desc.includes("dividen")) {
      if (desc.includes("evan")) dividendEvan += entry.outflow;
      if (desc.includes("rico")) dividendRico += entry.outflow;
    }
  }

  // Slot capacity across sellable hosts (max_slot > 0)
  const sellableHosts = hosts.filter((h) => h.max_slot > 0);
  const totalMaxSlots = sellableHosts.reduce((s, h) => s + h.max_slot, 0);
  const totalOccupiedSlots = sellableHosts.reduce(
    (s, h) => s + (h.live_slots_occupied ?? 0),
    0
  );
  const totalRemainingSlots = Math.max(0, totalMaxSlots - totalOccupiedSlots);
  const remainingCapacityPct =
    totalMaxSlots > 0 ? totalRemainingSlots / totalMaxSlots : 0;

  const recentLogs = db
    .prepare("SELECT * FROM audit_logs ORDER BY id DESC LIMIT 12")
    .all();

  return NextResponse.json({
    cashflow: {
      currentBalance: cf.currentBalance,
      totalInflow: cf.totalInflow,
      totalOutflow: cf.totalOutflow,
    },
    subscriptions: {
      totalCount: subscriptions.length,
      activeCount: activeSubs.length,
      inactiveCount: subscriptions.length - activeSubs.length,
      inactiveStillInFamilyCount: inactiveStillInFamily.length,
      totalCurrentRevenue,
      revenueSinceCutoff,
      expiringSoon,
      inactiveStillInFamily,
    },
    expenses: {
      totalExpenses,
      unpaidExpenses,
      count: expensesRows.length,
    },
    dividends: {
      evan: dividendEvan,
      rico: dividendRico,
      total: dividendEvan + dividendRico,
    },
    capacity: {
      totalHosts: hosts.length,
      sellableHostsCount: sellableHosts.length,
      totalMaxSlots,
      totalOccupiedSlots,
      totalRemainingSlots,
      remainingCapacityPct,
      hosts: sellableHosts,
    },
    recentLogs,
  });
}
