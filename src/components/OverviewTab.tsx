"use client";

import React, { useMemo } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Clock,
  Layers,
  Users,
  UserX,
  Wallet,
} from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { REVENUE_CUTOFF_DATE } from "@/lib/domain";
import { formatIDR } from "@/lib/format";

export default function OverviewTab({
  onNavigate,
}: {
  onNavigate: (tab: string) => void;
}) {
  const { data, loading } = useStore();

  const metrics = useMemo(() => {
    const subs = data.subscriptions;
    const activeSubs = subs.filter((s) => s.computed_status === "ACTIVE");
    const inactiveStillInFamily = subs.filter(
      (s) => s.computed_status === "INACTIVE" && s.still_in_family
    );
    const expiringSoon = activeSubs
      .filter((s) => (s.days_left ?? 0) <= 30)
      .sort((a, b) => (a.days_left ?? 0) - (b.days_left ?? 0));

    const revenueSinceCutoff = subs
      .filter((s) => s.start_date >= REVENUE_CUTOFF_DATE)
      .reduce((sum, s) => sum + s.total_price_paid, 0);

    let dividendEvan = 0;
    let dividendRico = 0;
    for (const entry of data.cashflow.entries) {
      const desc = entry.description.toLowerCase();
      if (desc.includes("dividen")) {
        if (desc.includes("evan")) dividendEvan += entry.outflow;
        if (desc.includes("rico")) dividendRico += entry.outflow;
      }
    }

    const sellableHosts = data.hostAccounts.filter((h) => h.max_slot > 0);
    const totalMaxSlots = sellableHosts.reduce((s, h) => s + h.max_slot, 0);
    const totalOccupiedSlots = sellableHosts.reduce(
      (s, h) => s + (h.live_slots_occupied ?? 0),
      0
    );
    const totalRemainingSlots = Math.max(0, totalMaxSlots - totalOccupiedSlots);

    return {
      activeCount: activeSubs.length,
      totalCount: subs.length,
      revenueSinceCutoff,
      inactiveStillInFamily,
      expiringSoon,
      dividendEvan,
      dividendRico,
      dividendTotal: dividendEvan + dividendRico,
      sellableHosts,
      totalMaxSlots,
      totalOccupiedSlots,
      totalRemainingSlots,
      remainingPct: totalMaxSlots > 0 ? totalRemainingSlots / totalMaxSlots : 0,
    };
  }, [data]);

  if (loading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 animate-pulse">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-28 bg-white rounded-xl border border-slate-200" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div
          onClick={() => onNavigate("cashflow")}
          className="bg-white border border-slate-200 rounded-xl p-5 hover:border-slate-300 transition cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Current Balance (Kas)</span>
            <Wallet className="w-4 h-4 text-slate-400" />
          </div>
          <div
            className={`mt-2 text-2xl font-bold tabular-nums tracking-tight ${
              data.cashflow.currentBalance >= 0 ? "text-slate-900" : "text-rose-600"
            }`}
          >
            {formatIDR(data.cashflow.currentBalance)}
          </div>
          <div className="mt-2 flex items-center gap-3 text-[11px] tabular-nums">
            <span className="inline-flex items-center text-emerald-700 font-medium">
              <ArrowUpRight className="w-3.5 h-3.5 mr-0.5" />
              {formatIDR(data.cashflow.totalInflow)}
            </span>
            <span className="inline-flex items-center text-rose-600 font-medium">
              <ArrowDownRight className="w-3.5 h-3.5 mr-0.5" />
              {formatIDR(data.cashflow.totalOutflow)}
            </span>
          </div>
        </div>

        <div
          onClick={() => onNavigate("subscriptions")}
          className="bg-white border border-slate-200 rounded-xl p-5 hover:border-slate-300 transition cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Pelanggan Aktif</span>
            <Users className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 tabular-nums">
              {metrics.activeCount}
            </span>
            <span className="text-xs text-slate-500">
              / {metrics.totalCount} total tercatat
            </span>
          </div>
          <div className="mt-2 text-[11px] text-slate-600 tabular-nums">
            Omzet (sejak 19 Okt):{" "}
            <span className="font-semibold text-emerald-700">
              {formatIDR(metrics.revenueSinceCutoff)}
            </span>
          </div>
        </div>

        <div
          onClick={() => onNavigate("hosts")}
          className="bg-white border border-slate-200 rounded-xl p-5 hover:border-slate-300 transition cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Kapasitas Slot Family</span>
            <Layers className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900 tabular-nums">
              {metrics.totalOccupiedSlots} / {metrics.totalMaxSlots}
            </span>
            <span className="text-xs font-medium text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
              Sisa {metrics.totalRemainingSlots} slot ({Math.round(metrics.remainingPct * 100)}%)
            </span>
          </div>
          <div className="mt-2.5 w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-slate-900 rounded-full"
              style={{
                width: `${
                  metrics.totalMaxSlots > 0
                    ? Math.min(100, (metrics.totalOccupiedSlots / metrics.totalMaxSlots) * 100)
                    : 0
                }%`,
              }}
            />
          </div>
        </div>

        <div
          onClick={() => onNavigate("cashflow")}
          className="bg-white border border-slate-200 rounded-xl p-5 hover:border-slate-300 transition cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Dividen (Evan &amp; Rico)</span>
            <Wallet className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {formatIDR(metrics.dividendTotal)}
          </div>
          <div className="mt-2 flex items-center gap-3 text-[11px] text-slate-600 tabular-nums">
            <span>
              Evan: <strong className="text-slate-800">{formatIDR(metrics.dividendEvan)}</strong>
            </span>
            <span>
              Rico: <strong className="text-slate-800">{formatIDR(metrics.dividendRico)}</strong>
            </span>
          </div>
        </div>
      </div>

      {/* Actionable Alerts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <UserX className="w-4 h-4 text-rose-600" />
              <h2 className="text-sm font-semibold text-slate-900">
                Expired tapi Masih di Family ({metrics.inactiveStillInFamily.length})
              </h2>
            </div>
            <button
              onClick={() => onNavigate("subscriptions")}
              className="text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              Kelola →
            </button>
          </div>
          <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
            {metrics.inactiveStillInFamily.length === 0 ? (
              <p className="p-5 text-xs text-slate-400 text-center">
                Semua user expired sudah dikeluarkan dari family.
              </p>
            ) : (
              metrics.inactiveStillInFamily.map((s) => (
                <div
                  key={s.id}
                  className="px-5 py-3 flex items-center justify-between gap-3 text-xs hover:bg-slate-50"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900 truncate">{s.user_email}</p>
                    <p className="text-slate-500 truncate">
                      Host: <span className="font-mono">{s.email_slot || "-"}</span> •{" "}
                      {s.account_type}
                    </p>
                  </div>
                  <span className="shrink-0 px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 font-semibold text-[11px]">
                    Habis {s.end_date}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-600" />
              <h2 className="text-sm font-semibold text-slate-900">
                Hampir Habis (≤ 30 Hari) ({metrics.expiringSoon.length})
              </h2>
            </div>
            <button
              onClick={() => onNavigate("subscriptions")}
              className="text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              Lihat semua →
            </button>
          </div>
          <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
            {metrics.expiringSoon.length === 0 ? (
              <p className="p-5 text-xs text-slate-400 text-center">
                Tidak ada langganan yang habis dalam 30 hari ke depan.
              </p>
            ) : (
              metrics.expiringSoon.map((s) => (
                <div
                  key={s.id}
                  className="px-5 py-3 flex items-center justify-between gap-3 text-xs hover:bg-slate-50"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900 truncate">{s.user_email}</p>
                    <p className="text-slate-500 truncate">
                      Host: <span className="font-mono">{s.email_slot || "Belum diassign"}</span> •{" "}
                      {s.phone_no || "-"}
                    </p>
                  </div>
                  <span className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 font-semibold text-[11px] tabular-nums">
                    <AlertTriangle className="w-3 h-3" />
                    {s.days_left} hari ({s.end_date})
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Host Slot Capacity + Recent Admin Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              Slot Terisi per Host Account
            </h2>
            <button
              onClick={() => onNavigate("hosts")}
              className="text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              Master Akun →
            </button>
          </div>
          <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {metrics.sellableHosts.map((h) => {
              const occ = h.live_slots_occupied ?? 0;
              const pct = h.max_slot > 0 ? Math.min(100, (occ / h.max_slot) * 100) : 0;
              const isFull = occ >= h.max_slot;
              return (
                <div key={h.id} className="p-3 rounded-lg border border-slate-100 bg-slate-50/60">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-mono font-medium text-slate-800 truncate pr-2">
                      {h.account_email.replace("@gmail.com", "")}
                    </span>
                    <span
                      className={`font-semibold tabular-nums shrink-0 ${
                        isFull ? "text-rose-600" : "text-emerald-700"
                      }`}
                    >
                      {occ} / {h.max_slot}
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-200/80 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        isFull ? "bg-rose-500" : pct >= 60 ? "bg-amber-500" : "bg-emerald-500"
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-slate-500" />
              <h2 className="text-sm font-semibold text-slate-900">Aktivitas Admin</h2>
            </div>
            <button
              onClick={() => onNavigate("settings")}
              className="text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              Semua Log →
            </button>
          </div>
          <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
            {data.recentLogs.length === 0 ? (
              <p className="p-5 text-xs text-slate-400 text-center">
                Belum ada aktivitas tercatat.
              </p>
            ) : (
              data.recentLogs.slice(0, 12).map((log) => (
                <div key={log.id} className="px-4 py-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-800">{log.display_name}</span>
                    <span className="text-[10px] text-slate-400 font-mono">
                      {log.created_at.slice(0, 16)}
                    </span>
                  </div>
                  <p className="text-slate-600 mt-0.5 leading-snug">{log.summary}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
