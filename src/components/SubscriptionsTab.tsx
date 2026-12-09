"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Download,
  Edit2,
  Plus,
  Search,
  Trash2,
  X,
  CalendarPlus,
  Tag,
} from "lucide-react";
import { addMonthsToDate, formatIDR, todayISO } from "@/lib/format";
import type { HostAccount, PriceListItem, Subscription } from "@/lib/types";

interface SubscriptionsTabProps {
  refreshKey: number;
  onMutate: () => void;
}

const EMPTY_FORM = {
  id: 0,
  email_slot: "",
  still_in_family: true,
  account_type: "Sharing",
  user_email: "",
  phone_no: "",
  duration_months: 1,
  start_date: todayISO(),
  end_date: addMonthsToDate(todayISO(), 1),
  total_price_paid: 15000,
  comments: "",
  is_archive: false,
  valid_note: "",
};

export default function SubscriptionsTab({
  refreshKey,
  onMutate,
}: SubscriptionsTabProps) {
  const [items, setItems] = useState<Subscription[]>([]);
  const [hosts, setHosts] = useState<HostAccount[]>([]);
  const [priceList, setPriceList] = useState<PriceListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [isArchiveView, setIsArchiveView] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [slotFilter, setSlotFilter] = useState("");
  const [showPricePanel, setShowPricePanel] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (isArchiveView) params.set("archive", "1");
      if (search.trim()) params.set("search", search.trim());
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (typeFilter !== "ALL") params.set("type", typeFilter);
      if (slotFilter) params.set("slot", slotFilter);

      const [subRes, hostRes, priceRes] = await Promise.all([
        fetch(`/api/subscriptions?${params.toString()}`),
        fetch("/api/host-accounts"),
        fetch("/api/price-list"),
      ]);
      const subData = await subRes.json();
      const hostData = await hostRes.json();
      const priceData = await priceRes.json();
      setItems(subData.items || []);
      setHosts(hostData.items || []);
      setPriceList(priceData.items || []);
    } finally {
      setLoading(false);
    }
  }, [isArchiveView, search, statusFilter, typeFilter, slotFilter]);

  useEffect(() => {
    loadData();
  }, [loadData, refreshKey]);

  function lookupPrice(accountType: string, months: number): number | null {
    const found = priceList.find(
      (p) =>
        p.account_type.toLowerCase() === accountType.toLowerCase() &&
        p.duration_months === months
    );
    return found ? found.price : null;
  }

  function openAdd() {
    const start = todayISO();
    const defaultPrice = lookupPrice("Sharing", 1) ?? 15000;
    setForm({
      ...EMPTY_FORM,
      start_date: start,
      end_date: addMonthsToDate(start, 1),
      total_price_paid: defaultPrice,
      is_archive: isArchiveView,
    });
    setError("");
    setModalOpen(true);
  }

  function openEdit(item: Subscription) {
    setForm({
      id: item.id,
      email_slot: item.email_slot,
      still_in_family: item.still_in_family,
      account_type: item.account_type,
      user_email: item.user_email,
      phone_no: item.phone_no,
      duration_months: item.duration_months,
      start_date: item.start_date,
      end_date: item.end_date,
      total_price_paid: item.total_price_paid,
      comments: item.comments,
      is_archive: item.is_archive,
      valid_note: item.valid_note || "",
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
      const res = await fetch("/api/subscriptions", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal menyimpan data.");
      } else {
        setModalOpen(false);
        await loadData();
        onMutate();
      }
    } finally {
      setSaving(false);
    }
  }

  async function toggleStillInFamily(item: Subscription) {
    await fetch("/api/subscriptions", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: item.id,
        still_in_family: !item.still_in_family,
      }),
    });
    await loadData();
    onMutate();
  }

  async function quickExtend(item: Subscription, addMonths: number) {
    const extraPrice = lookupPrice(item.account_type, addMonths) ?? 0;
    const baseDate = item.end_date || todayISO();
    const newEnd = addMonthsToDate(baseDate, addMonths);
    const newDuration = item.duration_months + addMonths;
    const newTotal = item.total_price_paid + extraPrice;
    const newComments = item.comments
      ? `${item.comments} | extend +${addMonths} bln`
      : `extend +${addMonths} bln`;

    await fetch("/api/subscriptions", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: item.id,
        duration_months: newDuration,
        end_date: newEnd,
        total_price_paid: newTotal,
        still_in_family: true,
        comments: newComments,
      }),
    });
    await loadData();
    onMutate();
  }

  async function handleDelete(item: Subscription) {
    if (!confirm(`Hapus data langganan ${item.user_email}?`)) return;
    await fetch(`/api/subscriptions?id=${item.id}`, { method: "DELETE" });
    await loadData();
    onMutate();
  }

  async function updatePrice(item: PriceListItem, newPrice: number) {
    await fetch("/api/price-list", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: item.id, price: newPrice }),
    });
    await loadData();
  }

  const totalRevenue = items.reduce((s, i) => s + i.total_price_paid, 0);
  const revenueSinceCutoff = items
    .filter((i) => i.start_date >= "2026-10-19")
    .reduce((s, i) => s + i.total_price_paid, 0);

  return (
    <div className="space-y-4">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="inline-flex bg-white border border-slate-200 rounded-lg p-0.5">
            <button
              onClick={() => setIsArchiveView(false)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition cursor-pointer ${
                !isArchiveView
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Data Aktif / Current
            </button>
            <button
              onClick={() => setIsArchiveView(true)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition cursor-pointer ${
                isArchiveView
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Arsip (Sheet Lama)
            </button>
          </div>
          <button
            onClick={() => setShowPricePanel(!showPricePanel)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-700 cursor-pointer"
          >
            <Tag className="w-3.5 h-3.5" />
            Price List
          </button>
        </div>

        <div className="flex items-center gap-2">
          <a
            href={`/api/export?type=${
              isArchiveView ? "subscriptions-archive" : "subscriptions"
            }`}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-700"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </a>
          <button
            onClick={openAdd}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white rounded-lg transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Tambah Sewa
          </button>
        </div>
      </div>

      {/* Price List Collapsible Panel */}
      {showPricePanel && (
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Daftar Harga ER Studio (Klik angka untuk edit)
            </h3>
            <button
              onClick={() => setShowPricePanel(false)}
              className="text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {["Sharing", "Personal"].map((type) => (
              <div key={type} className="bg-slate-50 rounded-lg p-3 border border-slate-100">
                <p className="text-xs font-bold text-slate-900 mb-2">Akun {type}</p>
                <div className="grid grid-cols-2 gap-2">
                  {priceList
                    .filter((p) => p.account_type === type)
                    .map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between bg-white border border-slate-200 rounded-md px-2.5 py-1.5 text-xs"
                      >
                        <span className="text-slate-600">{p.duration_months} bln</span>
                        <input
                          type="number"
                          defaultValue={p.price}
                          onBlur={(e) => {
                            const val = Number(e.target.value);
                            if (val !== p.price && val >= 0) updatePrice(p, val);
                          }}
                          className="w-20 text-right font-mono font-semibold text-slate-900 focus:outline-none focus:bg-amber-50 rounded px-1"
                        />
                      </div>
                    ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filter Bar + Summary Pills */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari email user, host slot, no HP, komentar..."
            className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white text-slate-700"
        >
          <option value="ALL">Semua Status</option>
          <option value="ACTIVE">ACTIVE</option>
          <option value="INACTIVE">INACTIVE</option>
        </select>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white text-slate-700"
        >
          <option value="ALL">Semua Tipe</option>
          <option value="sharing">Sharing (1 slot)</option>
          <option value="personal">Personal (5 slot)</option>
        </select>

        <select
          value={slotFilter}
          onChange={(e) => setSlotFilter(e.target.value)}
          className="text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 bg-white text-slate-700 max-w-[190px]"
        >
          <option value="">Semua Host Slot</option>
          {hosts.map((h) => (
            <option key={h.id} value={h.account_email}>
              {h.account_email}
            </option>
          ))}
        </select>

        <div className="ml-auto flex items-center gap-3 text-xs tabular-nums">
          <span className="text-slate-500">
            Total Baris: <strong className="text-slate-900">{items.length}</strong>
          </span>
          <span className="text-slate-500">
            Total Paid:{" "}
            <strong className="text-emerald-700">{formatIDR(totalRevenue)}</strong>
          </span>
          {!isArchiveView && (
            <span className="hidden xl:inline text-slate-500">
              Inflow (≥19 Okt):{" "}
              <strong className="text-slate-900">{formatIDR(revenueSinceCutoff)}</strong>
            </span>
          )}
        </div>
      </div>

      {/* Full Columns Data Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap">
                <th className="py-3 px-3">No.</th>
                <th className="py-3 px-3">Email Slot</th>
                <th className="py-3 px-3 text-center">Still in Family?</th>
                <th className="py-3 px-3">Account Type</th>
                <th className="py-3 px-3">User Email</th>
                <th className="py-3 px-3">Phone No.</th>
                <th className="py-3 px-3 text-center">Duration</th>
                <th className="py-3 px-3">Start Date</th>
                <th className="py-3 px-3">End Date</th>
                <th className="py-3 px-3 text-right">Days Left</th>
                <th className="py-3 px-3 text-center">Status</th>
                <th className="py-3 px-3 text-right">Total Price Paid</th>
                <th className="py-3 px-3 min-w-[180px]">Comments</th>
                <th className="py-3 px-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={14} className="py-10 text-center text-slate-400">
                    Memuat data langganan...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={14} className="py-10 text-center text-slate-400">
                    Tidak ada data yang cocok.
                  </td>
                </tr>
              ) : (
                items.map((item, idx) => {
                  const isActive = item.computed_status === "ACTIVE";
                  const needsKick = !isActive && item.still_in_family;
                  return (
                    <tr
                      key={item.id}
                      className={`hover:bg-slate-50/80 transition ${
                        needsKick ? "bg-rose-50/40" : ""
                      }`}
                    >
                      <td className="py-2.5 px-3 text-slate-400 tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-slate-700 whitespace-nowrap">
                        {item.email_slot || (
                          <span className="text-amber-600 italic">Belum diisi</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <button
                          onClick={() => toggleStillInFamily(item)}
                          title="Klik untuk toggle Still in Family"
                          className={`px-2 py-0.5 rounded-full text-[11px] font-semibold transition cursor-pointer ${
                            item.still_in_family
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100"
                              : "bg-slate-100 text-slate-500 border border-slate-200 hover:bg-slate-200"
                          }`}
                        >
                          {item.still_in_family ? "True" : "False"}
                        </button>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded text-[11px] font-medium ${
                            item.account_type.toLowerCase() === "personal"
                              ? "bg-violet-50 text-violet-700"
                              : "bg-sky-50 text-sky-700"
                          }`}
                        >
                          {item.account_type}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-medium text-slate-900 whitespace-nowrap">
                        {item.user_email}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                        {item.phone_no || "-"}
                      </td>
                      <td className="py-2.5 px-3 text-center tabular-nums whitespace-nowrap">
                        {item.duration_months} bln
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                        {item.start_date || "-"}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                        {item.end_date || "-"}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap">
                        <span
                          className={
                            (item.days_left ?? 0) === 0
                              ? "text-slate-400"
                              : (item.days_left ?? 0) <= 30
                              ? "text-amber-600"
                              : "text-slate-800"
                          }
                        >
                          {item.days_left ?? 0}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wide ${
                            isActive
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-slate-200 text-slate-600"
                          }`}
                        >
                          {item.computed_status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatIDR(item.total_price_paid)}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 max-w-[240px]">
                        <div className="truncate" title={item.comments}>
                          {item.comments || "-"}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => quickExtend(item, 1)}
                            title="Quick Extend +1 Bulan"
                            className="p-1.5 rounded hover:bg-emerald-50 text-slate-500 hover:text-emerald-700 cursor-pointer"
                          >
                            <CalendarPlus className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => openEdit(item)}
                            title="Edit"
                            className="p-1.5 rounded hover:bg-slate-100 text-slate-500 hover:text-slate-900 cursor-pointer"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDelete(item)}
                            title="Hapus"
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

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-xl max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white">
              <h3 className="text-base font-bold text-slate-900">
                {form.id ? "Edit Data Sewa Akun" : "Tambah Sewa Akun Baru"}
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
                    User Email *
                  </label>
                  <input
                    type="email"
                    required
                    value={form.user_email}
                    onChange={(e) => setForm({ ...form, user_email: e.target.value })}
                    placeholder="pembeli@gmail.com"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Phone No. (WhatsApp)
                  </label>
                  <input
                    type="text"
                    value={form.phone_no}
                    onChange={(e) => setForm({ ...form, phone_no: e.target.value })}
                    placeholder="62 812-xxxx-xxxx"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Email Slot (Host Account)
                  </label>
                  <select
                    value={form.email_slot}
                    onChange={(e) => setForm({ ...form, email_slot: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-slate-900"
                  >
                    <option value="">-- Belum di-assign --</option>
                    {hosts.map((h) => (
                      <option key={h.id} value={h.account_email}>
                        {h.account_email} ({h.live_slots_occupied}/{h.max_slot} slot)
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Account Type
                  </label>
                  <select
                    value={form.account_type}
                    onChange={(e) => {
                      const nextType = e.target.value;
                      const suggested = lookupPrice(nextType, form.duration_months);
                      setForm({
                        ...form,
                        account_type: nextType,
                        total_price_paid:
                          !form.id && suggested !== null
                            ? suggested
                            : form.total_price_paid,
                      });
                    }}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-slate-900"
                  >
                    <option value="Sharing">Sharing (1 slot)</option>
                    <option value="Personal">Personal (5 slot)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Duration (Months)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={form.duration_months}
                    onChange={(e) => {
                      const m = Math.max(1, Number(e.target.value) || 1);
                      const suggested = lookupPrice(form.account_type, m);
                      setForm({
                        ...form,
                        duration_months: m,
                        end_date: form.start_date
                          ? addMonthsToDate(form.start_date, m)
                          : form.end_date,
                        total_price_paid:
                          !form.id && suggested !== null
                            ? suggested
                            : form.total_price_paid,
                      });
                    }}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Start Date
                  </label>
                  <input
                    type="date"
                    value={form.start_date}
                    onChange={(e) => {
                      const s = e.target.value;
                      setForm({
                        ...form,
                        start_date: s,
                        end_date: addMonthsToDate(s, form.duration_months),
                      });
                    }}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    End Date
                  </label>
                  <input
                    type="date"
                    value={form.end_date}
                    onChange={(e) => setForm({ ...form, end_date: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Total Price Paid (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.total_price_paid}
                    onChange={(e) =>
                      setForm({ ...form, total_price_paid: Number(e.target.value) || 0 })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono focus:outline-none focus:border-slate-900"
                  />
                </div>
                <div className="pt-4">
                  <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={form.still_in_family}
                      onChange={(e) =>
                        setForm({ ...form, still_in_family: e.target.checked })
                      }
                      className="w-4 h-4 rounded border-slate-300 text-slate-900"
                    />
                    <span className="font-semibold text-slate-800">
                      Still in Family? (Terhitung di Slot)
                    </span>
                  </label>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Comments
                </label>
                <textarea
                  rows={2}
                  value={form.comments}
                  onChange={(e) => setForm({ ...form, comments: e.target.value })}
                  placeholder="Catatan tambahan (misal: extend 3 bulan, OUT tanggal sekian, dll)"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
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
                  className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 font-medium cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {saving ? "Menyimpan..." : "Simpan Data"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
