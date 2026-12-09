"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Download, Edit2, Plus, Search, Trash2, X } from "lucide-react";
import { formatIDR, todayISO } from "@/lib/format";
import type { HostAccount } from "@/lib/types";

const EMPTY_HOST = {
  id: 0,
  account_email: "",
  password_type: "Baru (Generic)",
  two_fa: "Nyala (User)",
  authenticator_date: todayISO(),
  promo_claimed: "yes",
  promo_expired: "-",
  start_date: todayISO(),
  tier_plan: "PRO",
  duration_months: 12,
  access_via: "",
  reimburse: "not yet",
  claim_using: "gopay/shopeepay",
  price: 20000,
  manual_slot_occupied: "" as string | number,
  max_slot: 5,
  notes: "",
};

export default function HostAccountsTab({
  refreshKey,
  onMutate,
}: {
  refreshKey: number;
  onMutate: () => void;
}) {
  const [items, setItems] = useState<HostAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_HOST);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/host-accounts");
      const data = await res.json();
      setItems(data.items || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData, refreshKey]);

  const filtered = items.filter((h) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      h.account_email.toLowerCase().includes(q) ||
      h.access_via.toLowerCase().includes(q) ||
      h.claim_using.toLowerCase().includes(q) ||
      h.reimburse.toLowerCase().includes(q) ||
      h.tier_plan.toLowerCase().includes(q)
    );
  });

  function openAdd() {
    setForm({ ...EMPTY_HOST, start_date: todayISO(), authenticator_date: todayISO() });
    setError("");
    setModalOpen(true);
  }

  function openEdit(h: HostAccount) {
    setForm({
      id: h.id,
      account_email: h.account_email,
      password_type: h.password_type,
      two_fa: h.two_fa,
      authenticator_date: h.authenticator_date,
      promo_claimed: h.promo_claimed,
      promo_expired: h.promo_expired,
      start_date: h.start_date,
      tier_plan: h.tier_plan,
      duration_months: h.duration_months,
      access_via: h.access_via,
      reimburse: h.reimburse,
      claim_using: h.claim_using,
      price: h.price,
      manual_slot_occupied:
        h.manual_slot_occupied === null ? "" : h.manual_slot_occupied,
      max_slot: h.max_slot,
      notes: h.notes,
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
      const res = await fetch("/api/host-accounts", {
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

  async function handleDelete(h: HostAccount) {
    if (!confirm(`Hapus master akun ${h.account_email}?`)) return;
    await fetch(`/api/host-accounts?id=${h.id}`, { method: "DELETE" });
    await loadData();
    onMutate();
  }

  const totalOccupied = filtered.reduce((s, h) => s + (h.live_slots_occupied ?? 0), 0);
  const totalMax = filtered.reduce((s, h) => s + h.max_slot, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari akun gmail, access via, reimburse, claim..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
          />
        </div>

        <div className="flex items-center gap-3">
          <div className="text-xs bg-white border border-slate-200 rounded-lg px-3 py-2 tabular-nums">
            Slot Terisi:{" "}
            <strong className="text-slate-900">
              {totalOccupied} / {totalMax}
            </strong>
          </div>
          <a
            href="/api/export?type=host-accounts"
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
            Tambah Akun Host
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap">
                <th className="py-3 px-3">No.</th>
                <th className="py-3 px-3">Accounts (@gmail.com)</th>
                <th className="py-3 px-3">Password Type</th>
                <th className="py-3 px-3">2 FA</th>
                <th className="py-3 px-3">Auth Activated</th>
                <th className="py-3 px-3">Promo Claimed</th>
                <th className="py-3 px-3">Promo Expired</th>
                <th className="py-3 px-3">Start Date</th>
                <th className="py-3 px-3">Tier/Plan</th>
                <th className="py-3 px-3 text-center">Duration</th>
                <th className="py-3 px-3">Access Via</th>
                <th className="py-3 px-3">Reimburse</th>
                <th className="py-3 px-3">Claim Using</th>
                <th className="py-3 px-3 text-right">Price</th>
                <th className="py-3 px-3 text-center">Slot Terisi / Max</th>
                <th className="py-3 px-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={16} className="py-10 text-center text-slate-400">
                    Memuat data master akun...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={16} className="py-10 text-center text-slate-400">
                    Tidak ada akun host.
                  </td>
                </tr>
              ) : (
                filtered.map((h, idx) => {
                  const occ = h.live_slots_occupied ?? 0;
                  const isFull = h.max_slot > 0 && occ >= h.max_slot;
                  return (
                    <tr key={h.id} className="hover:bg-slate-50/80 whitespace-nowrap">
                      <td className="py-2.5 px-3 text-slate-400 tabular-nums">{idx + 1}</td>
                      <td className="py-2.5 px-3 font-mono font-semibold text-slate-900">
                        {h.account_email}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600">{h.password_type || "-"}</td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`px-2 py-0.5 rounded text-[11px] font-medium ${
                            h.two_fa.toLowerCase().includes("nyala")
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {h.two_fa || "-"}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600">
                        {h.authenticator_date || "-"}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600">{h.promo_claimed || "-"}</td>
                      <td className="py-2.5 px-3 text-slate-600">{h.promo_expired || "-"}</td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600">
                        {h.start_date || "-"}
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                            h.tier_plan === "PRO"
                              ? "bg-slate-900 text-white"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {h.tier_plan || "-"}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center tabular-nums">
                        {h.duration_months ? `${h.duration_months} bln` : "-"}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600">{h.access_via || "-"}</td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            h.reimburse === "done"
                              ? "bg-emerald-50 text-emerald-700"
                              : h.reimburse.includes("will be")
                              ? "bg-amber-50 text-amber-700"
                              : h.reimburse === "not yet"
                              ? "bg-rose-50 text-rose-700"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {h.reimburse || "-"}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-600">{h.claim_using || "-"}</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800">
                        {h.price ? formatIDR(h.price) : "-"}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-md font-mono font-bold text-[11px] tabular-nums ${
                            h.max_slot === 0
                              ? "bg-slate-100 text-slate-400"
                              : isFull
                              ? "bg-rose-50 text-rose-700"
                              : "bg-emerald-50 text-emerald-700"
                          }`}
                        >
                          {occ} / {h.max_slot}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => openEdit(h)}
                            className="p-1.5 rounded hover:bg-slate-100 text-slate-500 hover:text-slate-900 cursor-pointer"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDelete(h)}
                            className="p-1.5 rounded hover:bg-rose-50 text-slate-500 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Host Account Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white">
              <h3 className="text-base font-bold text-slate-900">
                {form.id ? "Edit Master Akun Host" : "Tambah Akun Host Baru"}
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Account Email (@gmail.com) *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.account_email}
                    onChange={(e) => setForm({ ...form, account_email: e.target.value })}
                    placeholder="namaakun@gmail.com"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono focus:outline-none focus:border-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Access Via (@gmail.com / Pemegang)
                  </label>
                  <input
                    type="text"
                    value={form.access_via}
                    onChange={(e) => setForm({ ...form, access_via: e.target.value })}
                    placeholder="misal: akun evan / cocoaccesssatu"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Password Type
                  </label>
                  <select
                    value={form.password_type}
                    onChange={(e) => setForm({ ...form, password_type: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="Baru (Generic)">Baru (Generic)</option>
                    <option value="Baru (User)">Baru (User)</option>
                    <option value="Lama">Lama</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">2 FA</label>
                  <select
                    value={form.two_fa}
                    onChange={(e) => setForm({ ...form, two_fa: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="Nyala (User)">Nyala (User)</option>
                    <option value="Mati">Mati</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Authenticator Activated Date
                  </label>
                  <input
                    type="text"
                    value={form.authenticator_date}
                    onChange={(e) =>
                      setForm({ ...form, authenticator_date: e.target.value })
                    }
                    placeholder="YYYY-MM-DD atau -"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Tier/Plan
                  </label>
                  <select
                    value={form.tier_plan}
                    onChange={(e) => setForm({ ...form, tier_plan: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="PRO">PRO</option>
                    <option value="NONE">NONE</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Duration (Months)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.duration_months}
                    onChange={(e) =>
                      setForm({ ...form, duration_months: Number(e.target.value) || 0 })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Start Date
                  </label>
                  <input
                    type="date"
                    value={form.start_date}
                    onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Promo Claimed?
                  </label>
                  <input
                    type="text"
                    value={form.promo_claimed}
                    onChange={(e) => setForm({ ...form, promo_claimed: e.target.value })}
                    placeholder="yes / no"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Promo Expired
                  </label>
                  <input
                    type="text"
                    value={form.promo_expired}
                    onChange={(e) => setForm({ ...form, promo_expired: e.target.value })}
                    placeholder="-"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Reimburse
                  </label>
                  <select
                    value={form.reimburse}
                    onChange={(e) => setForm({ ...form, reimburse: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="no">no</option>
                    <option value="not yet">not yet</option>
                    <option value="yes (will be)">yes (will be)</option>
                    <option value="done">done</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Claim Using
                  </label>
                  <input
                    type="text"
                    value={form.claim_using}
                    onChange={(e) => setForm({ ...form, claim_using: e.target.value })}
                    placeholder="gopay/shopeepay, CC, dll"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Price (Modal Akun, Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.price}
                    onChange={(e) =>
                      setForm({ ...form, price: Number(e.target.value) || 0 })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Max Slot
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.max_slot}
                    onChange={(e) =>
                      setForm({ ...form, max_slot: Number(e.target.value) || 0 })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Override Slot Terisi (kosong = auto)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.manual_slot_occupied}
                    onChange={(e) =>
                      setForm({ ...form, manual_slot_occupied: e.target.value })
                    }
                    placeholder="Auto dari Sewa"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
                  />
                </div>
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
                  className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 font-medium cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {saving ? "Menyimpan..." : "Simpan Akun"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
