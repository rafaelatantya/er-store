"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Circle, Download, Edit2, Plus, Trash2, X } from "lucide-react";
import { formatIDR, todayISO } from "@/lib/format";
import type { Expense } from "@/lib/types";

const EMPTY_EXPENSE = {
  id: 0,
  date: todayISO(),
  cost_description: "",
  qty: 1,
  unit: "akun",
  price_per_qty: 20000,
  total_price: 20000,
  paid_to: "Rico",
  is_paid: true,
  comments: "",
};

export default function ExpensesTab({
  refreshKey,
  onMutate,
}: {
  refreshKey: number;
  onMutate: () => void;
}) {
  const [items, setItems] = useState<Expense[]>([]);
  const [totalOutflow, setTotalOutflow] = useState(0);
  const [unpaidTotal, setUnpaidTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_EXPENSE);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/expenses");
      const data = await res.json();
      setItems(data.items || []);
      setTotalOutflow(data.summary?.totalOutflow || 0);
      setUnpaidTotal(data.summary?.unpaidTotal || 0);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData, refreshKey]);

  function openAdd() {
    setForm({ ...EMPTY_EXPENSE, date: todayISO() });
    setError("");
    setModalOpen(true);
  }

  function openEdit(item: Expense) {
    setForm({
      id: item.id,
      date: item.date,
      cost_description: item.cost_description,
      qty: item.qty,
      unit: item.unit,
      price_per_qty: item.price_per_qty,
      total_price: item.total_price,
      paid_to: item.paid_to,
      is_paid: item.is_paid,
      comments: item.comments,
    });
    setError("");
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const method = form.id ? "PUT" : "POST";
      const res = await fetch("/api/expenses", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal menyimpan.");
      } else {
        setModalOpen(false);
        await loadData();
        onMutate();
      }
    } finally {
      setSaving(false);
    }
  }

  async function togglePaid(item: Expense) {
    await fetch("/api/expenses", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: item.id, is_paid: !item.is_paid }),
    });
    await loadData();
    onMutate();
  }

  async function handleDelete(item: Expense) {
    if (!confirm(`Hapus pengeluaran "${item.cost_description}"?`)) return;
    await fetch(`/api/expenses?id=${item.id}`, { method: "DELETE" });
    await loadData();
    onMutate();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="bg-white border border-slate-200 rounded-lg px-4 py-2 text-xs tabular-nums">
            Total Outflow Modal:{" "}
            <strong className="text-rose-700 font-mono text-sm">
              {formatIDR(totalOutflow)}
            </strong>
          </div>
          {unpaidTotal > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-2 text-xs text-amber-800 tabular-nums">
              Belum Dibayar:{" "}
              <strong className="font-mono">{formatIDR(unpaidTotal)}</strong>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <a
            href="/api/export?type=expenses"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-700"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </a>
          <button
            onClick={openAdd}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white rounded-lg cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Tambah Modal / Expense
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap">
                <th className="py-3 px-3">No.</th>
                <th className="py-3 px-3">Date</th>
                <th className="py-3 px-3 min-w-[260px]">Cost Description</th>
                <th className="py-3 px-3 text-center">Qty</th>
                <th className="py-3 px-3">Unit</th>
                <th className="py-3 px-3 text-right">Price/Qty</th>
                <th className="py-3 px-3 text-right">Total Price</th>
                <th className="py-3 px-3">Bayar ke siapa?</th>
                <th className="py-3 px-3 text-center">Udah dibayar belum?</th>
                <th className="py-3 px-3">Comments</th>
                <th className="py-3 px-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={11} className="py-10 text-center text-slate-400">
                    Memuat data modal &amp; pengeluaran...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-10 text-center text-slate-400">
                    Belum ada data pengeluaran.
                  </td>
                </tr>
              ) : (
                items.map((item, idx) => (
                  <tr key={item.id} className="hover:bg-slate-50/80">
                    <td className="py-2.5 px-3 text-slate-400 tabular-nums">{idx + 1}</td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                      {item.date || "-"}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-slate-900">
                      {item.cost_description}
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono tabular-nums">
                      {item.qty}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">{item.unit}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {formatIDR(item.price_per_qty)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums text-rose-700 whitespace-nowrap">
                      {formatIDR(item.total_price)}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">
                        {item.paid_to || "-"}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <button
                        onClick={() => togglePaid(item)}
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold cursor-pointer transition ${
                          item.is_paid
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100"
                            : "bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100"
                        }`}
                      >
                        {item.is_paid ? (
                          <CheckCircle2 className="w-3 h-3" />
                        ) : (
                          <Circle className="w-3 h-3" />
                        )}
                        {item.is_paid ? "True" : "False"}
                      </button>
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 max-w-[200px] truncate">
                      {item.comments || "-"}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => openEdit(item)}
                          className="p-1.5 rounded hover:bg-slate-100 text-slate-500 hover:text-slate-900 cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(item)}
                          className="p-1.5 rounded hover:bg-rose-50 text-slate-500 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Expense Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-lg">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {form.id ? "Edit Modal / Expense" : "Tambah Modal / Expense"}
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-4">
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
                    Bayar ke siapa?
                  </label>
                  <input
                    type="text"
                    value={form.paid_to}
                    onChange={(e) => setForm({ ...form, paid_to: e.target.value })}
                    placeholder="Rico / Evan / Vendor"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Cost Description *
                </label>
                <textarea
                  rows={2}
                  required
                  value={form.cost_description}
                  onChange={(e) =>
                    setForm({ ...form, cost_description: e.target.value })
                  }
                  placeholder="Contoh: Add 1 akun gemini pro ..., Maintenance ..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Qty</label>
                  <input
                    type="number"
                    min={1}
                    value={form.qty}
                    onChange={(e) => {
                      const qty = Math.max(1, Number(e.target.value) || 1);
                      setForm({
                        ...form,
                        qty,
                        total_price: qty * form.price_per_qty,
                      });
                    }}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Unit</label>
                  <input
                    type="text"
                    value={form.unit}
                    onChange={(e) => setForm({ ...form, unit: e.target.value })}
                    placeholder="akun / kartu"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Price/Qty (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.price_per_qty}
                    onChange={(e) => {
                      const p = Number(e.target.value) || 0;
                      setForm({
                        ...form,
                        price_per_qty: p,
                        total_price: form.qty * p,
                      });
                    }}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 items-center">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Total Price (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.total_price}
                    onChange={(e) =>
                      setForm({ ...form, total_price: Number(e.target.value) || 0 })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono font-bold bg-slate-50"
                  />
                </div>
                <div className="pt-4">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.is_paid}
                      onChange={(e) => setForm({ ...form, is_paid: e.target.checked })}
                      className="w-4 h-4 rounded border-slate-300"
                    />
                    <span className="font-semibold text-slate-800">
                      Udah dibayar? (Reimbursed)
                    </span>
                  </label>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Comments</label>
                <input
                  type="text"
                  value={form.comments}
                  onChange={(e) => setForm({ ...form, comments: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>

              {error && (
                <div className="p-2.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200">
                  {error}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {saving ? "Menyimpan..." : "Simpan Expense"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
