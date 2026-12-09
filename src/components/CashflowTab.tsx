"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Download,
  Edit2,
  Plus,
  RefreshCw,
  Split,
  Trash2,
  X,
} from "lucide-react";
import { formatIDR, todayISO } from "@/lib/format";
import type { CashflowEntry } from "@/lib/types";

const EMPTY_CF = {
  id: 0,
  date: todayISO(),
  description: "",
  inflow: 0,
  outflow: 0,
  comments: "",
};

export default function CashflowTab({
  refreshKey,
  onMutate,
}: {
  refreshKey: number;
  onMutate: () => void;
}) {
  const [entries, setEntries] = useState<CashflowEntry[]>([]);
  const [totalInflow, setTotalInflow] = useState(0);
  const [totalOutflow, setTotalOutflow] = useState(0);
  const [currentBalance, setCurrentBalance] = useState(0);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_CF);
  const [saving, setSaving] = useState(false);

  // Quick Dividend Split modal
  const [divModalOpen, setDivModalOpen] = useState(false);
  const [divPeriod, setDivPeriod] = useState("");
  const [divDate, setDivDate] = useState(todayISO());
  const [divPerPerson, setDivPerPerson] = useState(100000);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/cashflow");
      const data = await res.json();
      setEntries(data.entries || []);
      setTotalInflow(data.totalInflow || 0);
      setTotalOutflow(data.totalOutflow || 0);
      setCurrentBalance(data.currentBalance || 0);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData, refreshKey]);

  function openAdd() {
    setForm({ ...EMPTY_CF, date: todayISO() });
    setModalOpen(true);
  }

  function openEdit(c: CashflowEntry) {
    setForm({
      id: c.id,
      date: c.date,
      description: c.description,
      inflow: c.inflow,
      outflow: c.outflow,
      comments: c.comments,
    });
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const method = form.id ? "PUT" : "POST";
      await fetch("/api/cashflow", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      setModalOpen(false);
      await loadData();
      onMutate();
    } finally {
      setSaving(false);
    }
  }

  async function handleDividendSplit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const periodLabel = divPeriod.trim() || divDate;
      await fetch("/api/cashflow", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: divDate,
          description: `Pembagian Dividen ${periodLabel} (Evan)`,
          inflow: 0,
          outflow: divPerPerson,
          comments: "Quick dividend split 50/50",
        }),
      });
      await fetch("/api/cashflow", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: divDate,
          description: `Pembagian Dividen ${periodLabel} (Rico)`,
          inflow: 0,
          outflow: divPerPerson,
          comments: "Quick dividend split 50/50",
        }),
      });
      setDivModalOpen(false);
      setDivPeriod("");
      await loadData();
      onMutate();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(c: CashflowEntry) {
    if (c.is_auto) return;
    if (!confirm(`Hapus baris cashflow "${c.description}"?`)) return;
    await fetch(`/api/cashflow?id=${c.id}`, { method: "DELETE" });
    await loadData();
    onMutate();
  }

  return (
    <div className="space-y-4">
      {/* Top Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500 font-medium">Total Inflow</p>
          <p className="mt-1 text-xl font-bold font-mono text-emerald-700 tabular-nums">
            {formatIDR(totalInflow)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs text-slate-500 font-medium">Total Outflow</p>
          <p className="mt-1 text-xl font-bold font-mono text-rose-700 tabular-nums">
            {formatIDR(totalOutflow)}
          </p>
        </div>
        <div className="bg-slate-900 text-white rounded-xl p-4">
          <p className="text-xs text-slate-300 font-medium">Current Balance (Kas ER Studio)</p>
          <p className="mt-1 text-xl font-bold font-mono tabular-nums">
            {formatIDR(currentBalance)}
          </p>
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-500">
          Baris bertanda <span className="font-mono font-semibold text-sky-700">AUTO - UPDATE</span> otomatis sinkron dari tab Sewa Akun &amp; Modal/Expenses.
        </p>
        <div className="flex items-center gap-2">
          <a
            href="/api/export?type=cashflow"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-700"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </a>
          <button
            onClick={() => setDivModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 rounded-lg cursor-pointer"
          >
            <Split className="w-3.5 h-3.5" />
            Bagi Dividen (Evan &amp; Rico)
          </button>
          <button
            onClick={openAdd}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white rounded-lg cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Tambah Cashflow
          </button>
        </div>
      </div>

      {/* Ledger Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap">
                <th className="py-3 px-3">No.</th>
                <th className="py-3 px-3">Date</th>
                <th className="py-3 px-3 min-w-[260px]">Description</th>
                <th className="py-3 px-3 text-right">Inflow</th>
                <th className="py-3 px-3 text-right">Outflow</th>
                <th className="py-3 px-3 text-right">Running Balance</th>
                <th className="py-3 px-3 min-w-[200px]">Comments</th>
                <th className="py-3 px-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-400">
                    Memuat cashflow...
                  </td>
                </tr>
              ) : (
                entries.map((c, idx) => (
                  <tr
                    key={c.id}
                    className={`hover:bg-slate-50/80 ${c.is_auto ? "bg-sky-50/40" : ""}`}
                  >
                    <td className="py-2.5 px-3 text-slate-400 tabular-nums">{idx + 1}</td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      {c.is_auto ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 font-mono font-bold text-[10px]">
                          <RefreshCw className="w-2.5 h-2.5" />
                          AUTO - UPDATE
                        </span>
                      ) : (
                        <span className="font-mono text-[11px] text-slate-600">{c.date}</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-slate-900">
                      {c.description}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums text-emerald-700 whitespace-nowrap">
                      {c.inflow > 0 ? formatIDR(c.inflow) : "-"}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums text-rose-700 whitespace-nowrap">
                      {c.outflow > 0 ? formatIDR(c.outflow) : "-"}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums text-slate-800 whitespace-nowrap">
                      {formatIDR(c.running_balance ?? 0)}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 text-[11px]">
                      {c.comments || "-"}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => openEdit(c)}
                          title="Edit"
                          className="p-1.5 rounded hover:bg-slate-100 text-slate-500 hover:text-slate-900 cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        {!c.is_auto && (
                          <button
                            onClick={() => handleDelete(c)}
                            title="Hapus"
                            className="p-1.5 rounded hover:bg-rose-50 text-slate-500 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Manual Cashflow Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-md">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {form.id ? "Edit Cashflow" : "Tambah Baris Cashflow"}
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Date</label>
                <input
                  type="date"
                  value={form.date}
                  onChange={(e) => setForm({ ...form, date: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Description *
                </label>
                <input
                  type="text"
                  required
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Contoh: Balancer / Pembagian Dividen / Pemasukan lain"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-emerald-700 mb-1">
                    Inflow (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.inflow}
                    onChange={(e) =>
                      setForm({ ...form, inflow: Number(e.target.value) || 0 })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-rose-700 mb-1">
                    Outflow (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.outflow}
                    onChange={(e) =>
                      setForm({ ...form, outflow: Number(e.target.value) || 0 })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Comments</label>
                <textarea
                  rows={2}
                  value={form.comments}
                  onChange={(e) => setForm({ ...form, comments: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-slate-900 text-white font-semibold cursor-pointer"
                >
                  {saving ? "Menyimpan..." : "Simpan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Dividend Split Modal */}
      {divModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-md">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                Bagi Dividen (Evan &amp; Rico)
              </h3>
              <button
                onClick={() => setDivModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleDividendSplit} className="p-6 space-y-4 text-xs">
              <p className="text-slate-600">
                Otomatis membuat 2 baris Outflow sekaligus (satu untuk <strong>Evan</strong> dan satu untuk <strong>Rico</strong>).
              </p>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Tanggal</label>
                <input
                  type="date"
                  value={divDate}
                  onChange={(e) => setDivDate(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Label Periode *
                </label>
                <input
                  type="text"
                  required
                  value={divPeriod}
                  onChange={(e) => setDivPeriod(e.target.value)}
                  placeholder="Contoh: Desember 2026"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Nominal per Orang (Rp)
                </label>
                <input
                  type="number"
                  min={1000}
                  value={divPerPerson}
                  onChange={(e) => setDivPerPerson(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  Total keluar dari kas: <strong>{formatIDR(divPerPerson * 2)}</strong> (sisa saldo estimasi:{" "}
                  <strong>{formatIDR(currentBalance - divPerPerson * 2)}</strong>)
                </p>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setDivModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-slate-900 text-white font-semibold cursor-pointer"
                >
                  {saving ? "Memproses..." : "Catat Dividen"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
