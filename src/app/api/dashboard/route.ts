import { NextResponse } from "next/server";
import { getBootstrapPayload } from "@/lib/db";
import { requireAuth } from "@/lib/api-auth";
import { REVENUE_CUTOFF_DATE } from "@/lib/domain";

export async function GET() {
  const { error } = await requireAuth();
  if (error) return error;

  const { subscriptions, hostAccounts, expenses, cashflow, recentLogs } =
    await getBootstrapPayload();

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
    .filter((s) => s.start_date >= REVENUE_CUTOFF_DATE)
    .reduce((sum, s) => sum + s.total_price_paid, 0);

  const totalExpenses = expenses.reduce((s, e) => s + e.total_price, 0);
  const unpaidExpenses = expenses
    .filter((e) => !e.is_paid)
    .reduce((s, e) => s + e.total_price, 0);

  let dividendEvan = 0;
  let dividendRico = 0;
  for (const entry of cashflow.entries) {
    const desc = entry.description.toLowerCase();
    if (desc.includes("dividen")) {
      if (desc.includes("evan")) dividendEvan += entry.outflow;
      if (desc.includes("rico")) dividendRico += entry.outflow;
    }
  }

  const sellableHosts = hostAccounts.filter((h) => h.max_slot > 0);
  const totalMaxSlots = sellableHosts.reduce((s, h) => s + h.max_slot, 0);
  const totalOccupiedSlots = sellableHosts.reduce(
    (s, h) => s + (h.live_slots_occupied ?? 0),
    0
  );
  const totalRemainingSlots = Math.max(0, totalMaxSlots - totalOccupiedSlots);

  return NextResponse.json({
    cashflow: {
      currentBalance: cashflow.currentBalance,
      totalInflow: cashflow.totalInflow,
      totalOutflow: cashflow.totalOutflow,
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
      count: expenses.length,
    },
    dividends: {
      evan: dividendEvan,
      rico: dividendRico,
      total: dividendEvan + dividendRico,
    },
    capacity: {
      totalHosts: hostAccounts.length,
      sellableHostsCount: sellableHosts.length,
      totalMaxSlots,
      totalOccupiedSlots,
      totalRemainingSlots,
      remainingCapacityPct:
        totalMaxSlots > 0 ? totalRemainingSlots / totalMaxSlots : 0,
      hosts: sellableHosts,
    },
    recentLogs: recentLogs.slice(0, 12),
  });
}
