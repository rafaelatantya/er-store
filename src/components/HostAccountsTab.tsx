"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Edit2,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { createIdempotencyKey, mutateApi } from "@/lib/api-client";
import { formatIDR, todayISO } from "@/lib/format";
import type { AccountMethod, HostAccount } from "@/lib/types";
import Modal from "./ui/Modal";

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
  account_method: "",
  duration_months: 12,
  access_via: "",
  reimburse: "not yet",
  claim_using: "gopay/shopeepay",
  price: 20000,
  manual_slot_occupied: "" as string | number,
  max_slot: 5,
  notes: "",
};

const EMPTY_METHOD = {
  id: 0,
  name: "",
  duration_months: 12,
  ai_model_access: "Semua Model AI",
  notes: "",
  badge_color: "sky",
};

const BADGE_STYLES: Record<string, string> = {
  amber: "bg-amber-50 text-amber-800 border-amber-200",
  emerald: "bg-emerald-50 text-emerald-800 border-emerald-200",
  sky: "bg-sky-50 text-sky-800 border-sky-200",
  violet: "bg-violet-50 text-violet-800 border-violet-200",
  rose: "bg-rose-50 text-rose-800 border-rose-200",
  indigo: "bg-indigo-50 text-indigo-800 border-indigo-200",
  slate: "bg-slate-100 text-slate-700 border-slate-200",
};

const COLOR_OPTIONS = [
  { value: "amber", label: "Amber (Kuning)" },
  { value: "emerald", label: "Emerald (Hijau)" },
  { value: "sky", label: "Sky (Biru)" },
  { value: "violet", label: "Violet (Ungu)" },
  { value: "rose", label: "Rose (Merah)" },
  { value: "indigo", label: "Indigo" },
  { value: "slate", label: "Slate (Abu)" },
];

export default function HostAccountsTab() {
  const { data, loading, refresh } = useStore();
  const [search, setSearch] = useState("");
  const [methodFilter, setMethodFilter] = useState("ALL");
  const [availabilityFilter, setAvailabilityFilter] = useState<"ALL" | "AVAILABLE" | "FULL">("ALL");

  // Host Account modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_HOST);
  const [idempotencyKey, setIdempotencyKey] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Account Methods Control Panel modal state
  const [methodsModalOpen, setMethodsModalOpen] = useState(false);
  const [methodForm, setMethodForm] = useState(EMPTY_METHOD);
  const [methodIdemKey, setMethodIdemKey] = useState("");
  const [methodSaving, setMethodSaving] = useState(false);
  const [methodError, setMethodError] = useState("");

  const methodMap = useMemo(() => {
    const map = new Map<string, AccountMethod>();
    for (const m of data.accountMethods) {
      map.set(m.name.toLowerCase(), m);
    }
    return map;
  }, [data.accountMethods]);

  const methodStats = useMemo(() => {
    return data.accountMethods.map((m) => {
      const hosts = data.hostAccounts.filter(
        (h) => h.account_method.toLowerCase() === m.name.toLowerCase()
      );
      const totalMax = hosts.reduce((s, h) => s + h.max_slot, 0);
      const totalOccupied = hosts.reduce((s, h) => s + (h.live_slots_occupied ?? 0), 0);
      const availableSlots = hosts.reduce((s, h) => s + (h.remaining_slots ?? 0), 0);
      const availableHosts = hosts.filter((h) => (h.remaining_slots ?? 0) > 0).length;
      return {
        method: m,
        hostCount: hosts.length,
        totalMax,
        totalOccupied,
        availableSlots,
        availableHosts,
      };
    });
  }, [data.accountMethods, data.hostAccounts]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.hostAccounts.filter((h) => {
      if (methodFilter === "UNSET") {
        if (h.account_method.trim() !== "") return false;
      } else if (methodFilter !== "ALL") {
        if (h.account_method.toLowerCase() !== methodFilter.toLowerCase()) return false;
      }

      const remaining = h.remaining_slots ?? 0;
      if (availabilityFilter === "AVAILABLE" && remaining <= 0) return false;
      if (availabilityFilter === "FULL" && remaining > 0) return false;

      if (!q) return true;
      return (
        h.account_email.toLowerCase().includes(q) ||
        h.account_method.toLowerCase().includes(q) ||
        h.access_via.toLowerCase().includes(q) ||
        h.claim_using.toLowerCase().includes(q) ||
        h.reimburse.toLowerCase().includes(q) ||
        h.tier_plan.toLowerCase().includes(q) ||
        h.notes.toLowerCase().includes(q)
      );
    });
  }, [data.hostAccounts, search, methodFilter, availabilityFilter]);

  function openAdd() {
    const defaultMethod = data.accountMethods[0];
    setForm({
      ...EMPTY_HOST,
      account_method: defaultMethod?.name ?? "",
      duration_months: defaultMethod?.duration_months ?? 12,
      start_date: todayISO(),
      authenticator_date: todayISO(),
    });
    setIdempotencyKey(createIdempotencyKey());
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
      account_method: h.account_method,
      duration_months: h.duration_months,
      access_via: h.access_via,
      reimburse: h.reimburse,
      claim_using: h.claim_using,
      price: h.price,
      manual_slot_occupied: h.manual_slot_occupied === null ? "" : h.manual_slot_occupied,
      max_slot: h.max_slot,
      notes: h.notes,
    });
    setIdempotencyKey(createIdempotencyKey());
    setError("");
    setModalOpen(true);
  }

  function handleMethodSelectChange(methodName: string) {
    const found = methodMap.get(methodName.toLowerCase());
    setForm((prev) => ({
      ...prev,
      account_method: methodName,
      duration_months: found ? found.duration_months : prev.duration_months,
    }));
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      const res = await mutateApi<{ error?: string }>(
        "/api/host-accounts",
        form.id ? "PUT" : "POST",
        form,
        idempotencyKey
      );
      if (!res.ok) {
        setError(res.data.error || "Gagal menyimpan.");
      } else {
        setModalOpen(false);
        await refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(h: HostAccount) {
    if (!confirm(`Hapus master akun ${h.account_email}?`)) return;
    await mutateApi(`/api/host-accounts?id=${h.id}`, "DELETE");
    await refresh();
  }

  // Control Panel handlers
  function openMethodsPanel() {
    setMethodForm(EMPTY_METHOD);
    setMethodIdemKey(createIdempotencyKey());
    setMethodError("");
    setMethodsModalOpen(true);
  }

  function startEditMethod(m: AccountMethod) {
    setMethodForm({
      id: m.id,
      name: m.name,
      duration_months: m.duration_months,
      ai_model_access: m.ai_model_access,
      notes: m.notes,
      badge_color: m.badge_color || "sky",
    });
    setMethodIdemKey(createIdempotencyKey());
    setMethodError("");
  }

  function resetMethodForm() {
    setMethodForm(EMPTY_METHOD);
    setMethodIdemKey(createIdempotencyKey());
    setMethodError("");
  }

  async function handleSaveMethod(e: React.FormEvent) {
    e.preventDefault();
    if (methodSaving) return;
    setMethodSaving(true);
    setMethodError("");
    try {
      const res = await mutateApi<{ error?: string }>(
        "/api/account-methods",
        methodForm.id ? "PUT" : "POST",
        methodForm,
        methodIdemKey
      );
      if (!res.ok) {
        setMethodError(res.data.error || "Gagal menyimpan tipe akun.");
      } else {
        resetMethodForm();
        await refresh();
      }
    } finally {
      setMethodSaving(false);
    }
  }

  async function handleDeleteMethod(m: AccountMethod) {
    const usedCount = data.hostAccounts.filter(
      (h) => h.account_method.toLowerCase() === m.name.toLowerCase()
    ).length;
    const msg =
      usedCount > 0
        ? `Hapus tipe akun "${m.name}"? (${usedCount} akun host masih memakai label ini, datanya tidak akan terhapus.)`
        : `Hapus tipe akun "${m.name}"?`;
    if (!confirm(msg)) return;
    await mutateApi(`/api/account-methods?id=${m.id}`, "DELETE");
    if (methodFilter.toLowerCase() === m.name.toLowerCase()) {
      setMethodFilter("ALL");
    }
    if (methodForm.id === m.id) {
      resetMethodForm();
    }
    await refresh();
  }

  const totalOccupied = filtered.reduce((s, h) => s + (h.live_slots_occupied ?? 0), 0);
  const totalMax = filtered.reduce((s, h) => s + h.max_slot, 0);
  const totalAvailable = filtered.reduce((s, h) => s + (h.remaining_slots ?? 0), 0);
  const selectedMethodObj = form.account_method
    ? methodMap.get(form.account_method.toLowerCase())
    : undefined;

  return (
    <div className="space-y-4">
      {/* Dynamic Account Method Availability Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => setMethodFilter("ALL")}
          className={`text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
            methodFilter === "ALL"
              ? "bg-slate-900 text-white border-slate-900 shadow-sm"
              : "bg-white text-slate-900 border-slate-200 hover:border-slate-300"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider opacity-75">
              Semua Tipe Akun
            </span>
            <span className="text-[11px] font-mono tabular-nums opacity-75">
              {data.hostAccounts.length} akun
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-xl font-bold tabular-nums">
              {data.hostAccounts.reduce((s, h) => s + (h.remaining_slots ?? 0), 0)}
            </span>
            <span className="text-xs opacity-75">slot tersedia</span>
          </div>
          <div className="mt-1 text-[11px] opacity-70">
            {data.accountMethods.length} tipe/method terdaftar
          </div>
        </button>

        {methodStats.map(({ method, hostCount, availableSlots, availableHosts }) => {
          const isSelected = methodFilter.toLowerCase() === method.name.toLowerCase();
          const isLimited = method.ai_model_access.toLowerCase().includes("terbatas");
          const badgeClass = BADGE_STYLES[method.badge_color] || BADGE_STYLES.sky;
          return (
            <button
              key={method.id}
              type="button"
              onClick={() =>
                setMethodFilter(isSelected ? "ALL" : method.name)
              }
              className={`text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                isSelected
                  ? "bg-slate-900 text-white border-slate-900 shadow-sm"
                  : "bg-white text-slate-900 border-slate-200 hover:border-slate-300"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                    isSelected ? "bg-white/15 text-white border-white/25" : badgeClass
                  }`}
                >
                  {method.name}
                </span>
                <span className="text-[11px] font-mono tabular-nums opacity-75">
                  {method.duration_months} bln
                </span>
              </div>

              <div className="mt-2 flex items-center justify-between gap-2">
                <div className="flex items-baseline gap-1.5">
                  <span
                    className={`text-xl font-bold tabular-nums ${
                      availableSlots > 0
                        ? isSelected
                          ? "text-emerald-300"
                          : "text-emerald-700"
                        : isSelected
                        ? "text-rose-300"
                        : "text-rose-600"
                    }`}
                  >
                    {availableSlots}
                  </span>
                  <span className="text-xs opacity-75">
                    {availableSlots > 0 ? "slot tersedia" : "habis"}
                  </span>
                </div>
                <span className="text-[11px] opacity-70 tabular-nums">
                  {availableHosts}/{hostCount} akun
                </span>
              </div>

              <div className="mt-1.5 flex items-center gap-1 text-[11px] opacity-80 truncate">
                {isLimited ? (
                  <AlertTriangle className="w-3 h-3 shrink-0 text-amber-500" />
                ) : (
                  <CheckCircle2 className="w-3 h-3 shrink-0 text-emerald-500" />
                )}
                <span className="truncate" title={method.ai_model_access}>
                  {method.ai_model_access}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Filter & Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[260px]">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari gmail, tipe akun, access via, claim..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
            />
          </div>

          <select
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
            className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
            title="Filter Tipe Akun"
          >
            <option value="ALL">Semua Tipe</option>
            {data.accountMethods.map((m) => (
              <option key={m.id} value={m.name}>
                {m.name} ({m.duration_months} bln)
              </option>
            ))}
            <option value="UNSET">Belum Diset</option>
          </select>

          <select
            value={availabilityFilter}
            onChange={(e) =>
              setAvailabilityFilter(e.target.value as "ALL" | "AVAILABLE" | "FULL")
            }
            className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
            title="Filter Ketersediaan Slot"
          >
            <option value="ALL">Semua Ketersediaan</option>
            <option value="AVAILABLE">Tersedia (Ada Slot)</option>
            <option value="FULL">Penuh / Habis</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="text-xs bg-white border border-slate-200 rounded-lg px-3 py-2 tabular-nums">
            Tersedia:{" "}
            <strong className={totalAvailable > 0 ? "text-emerald-700" : "text-rose-600"}>
              {totalAvailable}
            </strong>{" "}
            <span className="text-slate-400">
              ({totalOccupied}/{totalMax})
            </span>
          </div>
          <button
            type="button"
            onClick={openMethodsPanel}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-white border border-slate-300 rounded-lg hover:bg-slate-50 text-slate-800 cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Kelola Tipe Akun
          </button>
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

      {/* Host Accounts Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap">
                <th className="py-3 px-3">No.</th>
                <th className="py-3 px-3">Accounts (@gmail.com)</th>
                <th className="py-3 px-3">Tipe / Method</th>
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
                  <td colSpan={17} className="py-10 text-center text-slate-400">
                    Memuat data master akun...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={17} className="py-10 text-center text-slate-400">
                    Tidak ada akun host yang cocok dengan filter.
                  </td>
                </tr>
              ) : (
                filtered.map((h, idx) => {
                  const occ = h.live_slots_occupied ?? 0;
                  const isFull = h.max_slot > 0 && occ >= h.max_slot;
                  const methodInfo = h.account_method
                    ? methodMap.get(h.account_method.toLowerCase())
                    : undefined;
                  const badgeClass =
                    BADGE_STYLES[methodInfo?.badge_color ?? "slate"] || BADGE_STYLES.slate;

                  return (
                    <tr key={h.id} className="hover:bg-slate-50/80 whitespace-nowrap">
                      <td className="py-2.5 px-3 text-slate-400 tabular-nums">{idx + 1}</td>
                      <td className="py-2.5 px-3 font-mono font-semibold text-slate-900">
                        {h.account_email}
                      </td>
                      <td className="py-2.5 px-3">
                        {h.account_method ? (
                          <span
                            title={
                              methodInfo
                                ? `${methodInfo.ai_model_access}${methodInfo.notes ? ` — ${methodInfo.notes}` : ""}`
                                : h.account_method
                            }
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold border ${badgeClass}`}
                          >
                            {h.account_method}
                            {methodInfo?.ai_model_access
                              .toLowerCase()
                              .includes("terbatas") && (
                              <AlertTriangle className="w-3 h-3 text-amber-600" />
                            )}
                          </span>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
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

      {/* Add / Edit Host Account Modal */}
      <Modal
        open={modalOpen}
        title={form.id ? "Edit Master Akun Host" : "Tambah Akun Host Baru"}
        maxWidth="2xl"
        onClose={() => setModalOpen(false)}
      >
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
                className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Tipe / Method Akun
              </label>
              <select
                value={form.account_method}
                onChange={(e) => handleMethodSelectChange(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
              >
                <option value="">— Belum diset —</option>
                {data.accountMethods.map((m) => (
                  <option key={m.id} value={m.name}>
                    {m.name} ({m.duration_months} bln)
                  </option>
                ))}
              </select>
              {selectedMethodObj && (
                <p className="mt-1 text-[11px] text-slate-500">
                  Akses AI: <strong>{selectedMethodObj.ai_model_access}</strong>
                  {selectedMethodObj.notes ? ` · ${selectedMethodObj.notes}` : ""}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Access Via (@gmail.com / Pemegang)
              </label>
              <input
                type="text"
                value={form.access_via}
                onChange={(e) => setForm({ ...form, access_via: e.target.value })}
                placeholder="misal: akun evan / cocoaccesssatu"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Password Type</label>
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
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Tier/Plan</label>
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
              <label className="block font-semibold text-slate-700 mb-1">Duration (Months)</label>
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
              <label className="block font-semibold text-slate-700 mb-1">Start Date</label>
              <input
                type="date"
                value={form.start_date}
                onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Auth Activated Date
              </label>
              <input
                type="text"
                value={form.authenticator_date}
                onChange={(e) => setForm({ ...form, authenticator_date: e.target.value })}
                placeholder="YYYY-MM-DD atau -"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Promo Claimed?</label>
              <input
                type="text"
                value={form.promo_claimed}
                onChange={(e) => setForm({ ...form, promo_claimed: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Promo Expired</label>
              <input
                type="text"
                value={form.promo_expired}
                onChange={(e) => setForm({ ...form, promo_expired: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Reimburse</label>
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
              <label className="block font-semibold text-slate-700 mb-1">Claim Using</label>
              <input
                type="text"
                value={form.claim_using}
                onChange={(e) => setForm({ ...form, claim_using: e.target.value })}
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
                onChange={(e) => setForm({ ...form, price: Number(e.target.value) || 0 })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Max Slot</label>
              <input
                type="number"
                min={0}
                value={form.max_slot}
                onChange={(e) => setForm({ ...form, max_slot: Number(e.target.value) || 0 })}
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
                onChange={(e) => setForm({ ...form, manual_slot_occupied: e.target.value })}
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
              className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-slate-900 text-white font-semibold disabled:opacity-50 cursor-pointer"
            >
              {saving ? "Menyimpan..." : "Simpan Akun"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Account Methods Control Panel Modal */}
      <Modal
        open={methodsModalOpen}
        title="Control Panel — Kelola Tipe / Method Akun"
        maxWidth="2xl"
        onClose={() => setMethodsModalOpen(false)}
      >
        <div className="p-6 space-y-5 text-xs">
          <p className="text-slate-500">
            Tambah, ubah, atau hapus tipe/method akun secara dinamis tanpa edit kode.
            Perubahan langsung tersedia di filter dan form Master Akun.
          </p>

          {/* Existing Methods List */}
          <div className="space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Tipe Akun Terdaftar ({data.accountMethods.length})
            </div>
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
              {data.accountMethods.length === 0 ? (
                <div className="p-4 text-center text-slate-400">
                  Belum ada tipe akun. Tambahkan di form bawah.
                </div>
              ) : (
                data.accountMethods.map((m) => {
                  const usedCount = data.hostAccounts.filter(
                    (h) => h.account_method.toLowerCase() === m.name.toLowerCase()
                  ).length;
                  const badgeClass = BADGE_STYLES[m.badge_color] || BADGE_STYLES.sky;
                  return (
                    <div
                      key={m.id}
                      className="p-3 bg-white flex items-start justify-between gap-3 hover:bg-slate-50/70"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[11px] font-bold border ${badgeClass}`}
                          >
                            {m.name}
                          </span>
                          <span className="font-mono font-semibold text-slate-700">
                            {m.duration_months} bulan
                          </span>
                          <span className="text-slate-400">·</span>
                          <span className="text-slate-600">{m.ai_model_access}</span>
                          <span className="text-slate-400">·</span>
                          <span className="text-slate-500 tabular-nums">
                            {usedCount} akun host
                          </span>
                        </div>
                        {m.notes && (
                          <p className="text-[11px] text-slate-500">{m.notes}</p>
                        )}
                      </div>
                      <div className="inline-flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEditMethod(m)}
                          className="p-1.5 rounded hover:bg-slate-100 text-slate-500 hover:text-slate-900 cursor-pointer"
                          title="Edit tipe akun"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteMethod(m)}
                          className="p-1.5 rounded hover:bg-rose-50 text-slate-500 hover:text-rose-600 cursor-pointer"
                          title="Hapus tipe akun"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Add / Edit Method Form */}
          <form
            onSubmit={handleSaveMethod}
            className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h4 className="font-semibold text-slate-900">
                {methodForm.id
                  ? `Edit Tipe Akun: ${methodForm.name}`
                  : "Tambah Tipe Akun Baru"}
              </h4>
              {methodForm.id ? (
                <button
                  type="button"
                  onClick={resetMethodForm}
                  className="text-[11px] text-slate-500 hover:text-slate-900 underline cursor-pointer"
                >
                  Batal Edit
                </button>
              ) : null}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Nama Tipe / Method *
                </label>
                <input
                  type="text"
                  required
                  value={methodForm.name}
                  onChange={(e) =>
                    setMethodForm({ ...methodForm, name: e.target.value })
                  }
                  placeholder="misal: JIO, Pixel, Xiaomi, Samsung"
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Durasi Default (Bulan) *
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  value={methodForm.duration_months}
                  onChange={(e) =>
                    setMethodForm({
                      ...methodForm,
                      duration_months: Number(e.target.value) || 1,
                    })
                  }
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Warna Badge
                </label>
                <select
                  value={methodForm.badge_color}
                  onChange={(e) =>
                    setMethodForm({ ...methodForm, badge_color: e.target.value })
                  }
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg"
                >
                  {COLOR_OPTIONS.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Akses Model AI
                </label>
                <input
                  type="text"
                  value={methodForm.ai_model_access}
                  onChange={(e) =>
                    setMethodForm({ ...methodForm, ai_model_access: e.target.value })
                  }
                  placeholder="misal: Semua Model AI / Terbatas (beberapa model tidak bisa)"
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Catatan / Kelemahan
                </label>
                <input
                  type="text"
                  value={methodForm.notes}
                  onChange={(e) =>
                    setMethodForm({ ...methodForm, notes: e.target.value })
                  }
                  placeholder="misal: Durasi 18 bulan sejak aktivasi..."
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            {methodError && (
              <div className="p-2.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200">
                {methodError}
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={methodSaving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold disabled:opacity-50 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                {methodSaving
                  ? "Menyimpan..."
                  : methodForm.id
                  ? "Simpan Perubahan"
                  : "Tambah Tipe Akun"}
              </button>
            </div>
          </form>
        </div>
      </Modal>
    </div>
  );
}
