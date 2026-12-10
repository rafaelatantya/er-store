"use client";

import React, { useState } from "react";
import { Download, Edit2, Plus, RefreshCw, Split, Trash2 } from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { createIdempotencyKey, mutateApi } from "@/lib/api-client";
import { formatIDR, todayISO } from "@/lib/format";
import type { CashflowEntry } from "@/lib/types";
import Modal from "./ui/Modal";

const EMPTY_CF = {
  id: 0,
  date: todayISO(),
  description: "",
  inflow: 0,
  outflow: 0,
  comments: "",
};

export default function CashflowTab() {
  const { data, loading, refresh } = useStore();
  const { entries, totalInflow, totalOutflow, currentBalance } = data.cashflow;

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_CF);
  const [idempotencyKey, setIdempotencyKey] = useState("");
  const [saving, setSaving] = useState(false);

  const [divModalOpen, setDivModalOpen] = useState(false);
  const [divPeriod, setDivPeriod] = useState("");
  const [divDate, setDivDate] = useState(todayISO());
  const [divPerPerson, setDivPerPerson] = useState(100000);
  const [divKey, setDivKey] = useState("");

  function openAdd() {
    setForm({ ...EMPTY_CF, date: todayISO() });
    setIdempotencyKey(createIdempotencyKey());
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
    setIdempotencyKey(createIdempotencyKey());
    setModalOpen(true);
  }

  function openDividend() {
    setDivDate(todayISO());
    setDivKey(createIdempotencyKey());
    setDivModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      await mutateApi(
        "/api/cashflow",
        form.id ? "PUT" : "POST",
        form,
        idempotencyKey
      );
      setModalOpen(false);
      await refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleDividendSplit(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      // Single atomic request for both Evan & Rico with Idempotency-Key!
      await mutateApi(
        "/api/cashflow",
        "POST",
        {
          mode: "dividend_split",
          date: divDate,
          period: divPeriod.trim() || divDate,
          amount_per_person: divPerPerson,
        },
        divKey
      );
      setDivModalOpen(false);
      setDivPeriod("");
      await refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(c: CashflowEntry) {
    if (c.is_auto) return;
    if (!confirm(`Hapus baris cashflow "${c.description}"?`)) return;
    await mutateApi(`/api/cashflow?id=${c.id}`, "DELETE");
    await refresh();
  }

  return (
    <div className="space-y-4">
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
          <p className="text-xs text-slate-300 font-medium">
            Current Balance (Kas ER Studio)
          </p>
          <p className="mt-1 text-xl font-bold font-mono tabular-nums">
            {formatIDR(currentBalance)}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-500">
          Baris bertanda{" "}
          <span className="font-mono font-semibold text-sky-700">AUTO - UPDATE</span> otomatis
          sinkron dari tab Sewa Akun &amp; Modal/Expenses.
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
            onClick={openDividend}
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
                    <td className="py-2.5 px-3 font-medium text-slate-900">{c.description}</td>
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

      <Modal
        open={modalOpen}
        title={form.id ? "Edit Cashflow" : "Tambah Baris Cashflow"}
        maxWidth="md"
        onClose={() => setModalOpen(false)}
      >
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
            <label className="block font-semibold text-slate-700 mb-1">Description *</label>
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
              <label className="block font-semibold text-emerald-700 mb-1">Inflow (Rp)</label>
              <input
                type="number"
                min={0}
                value={form.inflow}
                onChange={(e) => setForm({ ...form, inflow: Number(e.target.value) || 0 })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-rose-700 mb-1">Outflow (Rp)</label>
              <input
                type="number"
                min={0}
                value={form.outflow}
                onChange={(e) => setForm({ ...form, outflow: Number(e.target.value) || 0 })}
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
      </Modal>

      <Modal
        open={divModalOpen}
        title="Bagi Dividen (Evan & Rico)"
        maxWidth="md"
        onClose={() => setDivModalOpen(false)}
      >
        <form onSubmit={handleDividendSplit} className="p-6 space-y-4 text-xs">
          <p className="text-slate-600">
            Otomatis mencatat 2 baris Outflow sekaligus dalam 1 request atomik (untuk{" "}
            <strong>Evan</strong> &amp; <strong>Rico</strong>).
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
            <label className="block font-semibold text-slate-700 mb-1">Label Periode *</label>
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
              Total keluar kas: <strong>{formatIDR(divPerPerson * 2)}</strong> (estimasi sisa:{" "}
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
      </Modal>
    </div>
  );
}
