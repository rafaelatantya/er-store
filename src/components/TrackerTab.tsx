"use client";

import React, { useEffect, useState } from "react";
import { Calendar } from "lucide-react";
import { formatIDR } from "@/lib/format";
import type { Subscription } from "@/lib/types";

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

function getBarPosition(startDate: string, endDate: string, year: number) {
  if (!startDate || !endDate) return null;
  const yearStart = new Date(year, 0, 1).getTime();
  const yearEnd = new Date(year, 11, 31, 23, 59, 59).getTime();
  const totalYearMs = yearEnd - yearStart;

  const s = new Date(startDate + "T00:00:00").getTime();
  const e = new Date(endDate + "T23:59:59").getTime();
  if (Number.isNaN(s) || Number.isNaN(e)) return null;
  if (e < yearStart || s > yearEnd) return null;

  const clampedStart = Math.max(s, yearStart);
  const clampedEnd = Math.min(e, yearEnd);
  const leftPct = ((clampedStart - yearStart) / totalYearMs) * 100;
  const widthPct = Math.max(1.2, ((clampedEnd - clampedStart) / totalYearMs) * 100);

  return { leftPct, widthPct };
}

export default function TrackerTab({ refreshKey }: { refreshKey: number }) {
  const [items, setItems] = useState<Subscription[]>([]);
  const [year, setYear] = useState(2026);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch("/api/subscriptions")
      .then((r) => r.json())
      .then((d) => setItems(d.items || []))
      .finally(() => setLoading(false));
  }, [refreshKey]);

  const totalRevenue = items.reduce((s, i) => s + i.total_price_paid, 0);
  const splitEach = Math.round(totalRevenue / 2);

  // Today marker position inside selected year
  const now = new Date();
  const todayPos =
    now.getFullYear() === year
      ? ((now.getTime() - new Date(year, 0, 1).getTime()) /
          (new Date(year, 11, 31, 23, 59, 59).getTime() -
            new Date(year, 0, 1).getTime())) *
        100
      : null;

  return (
    <div className="space-y-4">
      {/* Header summary matching Tracker Google One 365 Hari */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-500 font-medium">Tahun Tracker</p>
            <div className="mt-1 flex items-center gap-1.5">
              {[2026, 2027].map((y) => (
                <button
                  key={y}
                  onClick={() => setYear(y)}
                  className={`px-3 py-1 rounded-md text-xs font-bold cursor-pointer transition ${
                    year === y
                      ? "bg-slate-900 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {y}
                </button>
              ))}
            </div>
          </div>
          <Calendar className="w-5 h-5 text-slate-400" />
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500 font-medium">Total Pendapatan (Current)</p>
          <p className="mt-1 text-lg font-bold font-mono text-slate-900 tabular-nums">
            {formatIDR(totalRevenue)}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500 font-medium">Split Evan (50%)</p>
          <p className="mt-1 text-lg font-bold font-mono text-emerald-700 tabular-nums">
            {formatIDR(splitEach)}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500 font-medium">Split Rico (50%)</p>
          <p className="mt-1 text-lg font-bold font-mono text-sky-700 tabular-nums">
            {formatIDR(splitEach)}
          </p>
        </div>
      </div>

      {/* 365-Day Timeline Grid */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <div className="min-w-[960px]">
            {/* Header Row */}
            <div className="grid grid-cols-[220px_140px_90px_1fr] bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <div className="py-3 px-3 border-r border-slate-200">User Email</div>
              <div className="py-3 px-3 border-r border-slate-200">Email Slot</div>
              <div className="py-3 px-3 border-r border-slate-200 text-right">Harga</div>
              <div className="grid grid-cols-12">
                {MONTHS.map((m) => (
                  <div
                    key={m}
                    className="py-3 text-center border-r border-slate-200/70 last:border-r-0"
                  >
                    {m}
                  </div>
                ))}
              </div>
            </div>

            {/* Body Rows */}
            <div className="divide-y divide-slate-100">
              {loading ? (
                <div className="py-10 text-center text-xs text-slate-400">
                  Memuat timeline 365 hari...
                </div>
              ) : (
                items.map((item) => {
                  const pos = getBarPosition(item.start_date, item.end_date, year);
                  const isActive = item.computed_status === "ACTIVE";
                  return (
                    <div
                      key={item.id}
                      className="grid grid-cols-[220px_140px_90px_1fr] items-center text-xs hover:bg-slate-50/70"
                    >
                      <div className="py-2.5 px-3 border-r border-slate-100 truncate font-medium text-slate-800">
                        {item.user_email}
                      </div>
                      <div className="py-2.5 px-3 border-r border-slate-100 truncate font-mono text-[11px] text-slate-500">
                        {item.email_slot ? item.email_slot.replace("@gmail.com", "") : "-"}
                      </div>
                      <div className="py-2.5 px-3 border-r border-slate-100 text-right font-mono text-[11px] tabular-nums text-slate-700">
                        {formatIDR(item.total_price_paid)}
                      </div>
                      <div className="relative h-9 grid grid-cols-12">
                        {MONTHS.map((m) => (
                          <div
                            key={m}
                            className="border-r border-slate-100 last:border-r-0 h-full"
                          />
                        ))}
                        {todayPos !== null && (
                          <div
                            className="absolute top-0 bottom-0 w-px bg-rose-400/70 z-10 pointer-events-none"
                            style={{ left: `${todayPos}%` }}
                          />
                        )}
                        {pos && (
                          <div
                            title={`${item.user_email} (${item.start_date} → ${item.end_date}) • ${item.account_type} ${item.duration_months} bln`}
                            className={`absolute top-1.5 bottom-1.5 rounded-md flex items-center px-1.5 text-[10px] font-semibold text-white overflow-hidden whitespace-nowrap shadow-xs ${
                              isActive
                                ? item.account_type.toLowerCase() === "personal"
                                  ? "bg-violet-600"
                                  : "bg-emerald-600"
                                : "bg-slate-400"
                            }`}
                            style={{
                              left: `${pos.leftPct}%`,
                              width: `${pos.widthPct}%`,
                            }}
                          >
                            {item.duration_months}b
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center gap-4 text-[11px] text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-emerald-600 inline-block" /> Sharing Aktif
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-violet-600 inline-block" /> Personal Aktif (5 slot)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded bg-slate-400 inline-block" /> Inactive / Expired
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-rose-500 inline-block" /> Hari Ini
          </span>
        </div>
      </div>
    </div>
  );
}
