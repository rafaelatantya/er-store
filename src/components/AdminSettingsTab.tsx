"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Activity, KeyRound, ShieldCheck, UserCheck } from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { createIdempotencyKey, mutateApi, notifyUnauthorized } from "@/lib/api-client";
import type { AdminUser } from "@/lib/types";

export default function AdminSettingsTab({
  currentUser,
}: {
  currentUser: AdminUser;
}) {
  const { data, loading, refresh } = useStore();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [idempotencyKey, setIdempotencyKey] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadUsers = useCallback(async () => {
    const res = await fetch("/api/auth/users", { cache: "no-store" });
    if (res.status === 401) {
      notifyUnauthorized();
      return;
    }
    if (res.ok) {
      const json = await res.json();
      setUsers(json.users || []);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  function startEdit(u: AdminUser) {
    setEditingId(u.id);
    setDisplayName(u.display_name);
    setNewPassword("");
    setIdempotencyKey(createIdempotencyKey());
    setMessage("");
    setError("");
  }

  async function saveUser(e: React.FormEvent) {
    e.preventDefault();
    if (!editingId) return;
    setError("");
    setMessage("");
    const res = await mutateApi<{ error?: string }>(
      "/api/auth/users",
      "PUT",
      {
        id: editingId,
        display_name: displayName,
        new_password: newPassword || undefined,
      },
      idempotencyKey
    );
    if (!res.ok) {
      setError(res.data.error || "Gagal menyimpan.");
    } else {
      setMessage("Profil / password admin berhasil diperbarui.");
      setEditingId(null);
      setNewPassword("");
      await Promise.all([loadUsers(), refresh()]);
    }
  }

  const logs = data.recentLogs;

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <h2 className="text-sm font-bold text-slate-900">
              Admin ER Studio (2 Multiuser Accounts)
            </h2>
          </div>
          <span className="text-xs text-slate-500">
            Login aktif: <strong className="text-slate-900">{currentUser.display_name}</strong> (@
            {currentUser.username})
          </span>
        </div>

        {message && (
          <div className="mx-5 mt-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-medium">
            {message}
          </div>
        )}
        {error && (
          <div className="mx-5 mt-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
            {error}
          </div>
        )}

        <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
          {users.map((u) => {
            const isEditing = editingId === u.id;
            return (
              <div
                key={u.id}
                className="border border-slate-200 rounded-xl p-4 bg-slate-50/50"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-slate-900 text-white flex items-center justify-center font-bold text-sm uppercase">
                      {u.display_name.slice(0, 2)}
                    </div>
                    <div>
                      <p className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                        {u.display_name}
                        {u.id === currentUser.id && (
                          <span className="px-1.5 py-0.5 text-[10px] rounded bg-emerald-100 text-emerald-800 font-semibold">
                            Anda
                          </span>
                        )}
                      </p>
                      <p className="text-xs font-mono text-slate-500">
                        @{u.username} • {u.role}
                      </p>
                    </div>
                  </div>
                  {!isEditing && (
                    <button
                      onClick={() => startEdit(u)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-700 cursor-pointer"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      Ubah
                    </button>
                  )}
                </div>

                {isEditing && (
                  <form
                    onSubmit={saveUser}
                    className="mt-4 pt-4 border-t border-slate-200 space-y-3 text-xs"
                  >
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        Nama Tampilan
                      </label>
                      <input
                        type="text"
                        required
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        Password Baru (kosongkan jika tidak diubah)
                      </label>
                      <input
                        type="password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Minimal 6 karakter"
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                      />
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600 cursor-pointer"
                      >
                        Batal
                      </button>
                      <button
                        type="submit"
                        className="px-3 py-1.5 rounded-lg bg-slate-900 text-white font-semibold cursor-pointer"
                      >
                        Simpan Perubahan
                      </button>
                    </div>
                  </form>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-slate-600" />
            <h2 className="text-sm font-bold text-slate-900">
              Audit Log Multiuser ({logs.length} aktivitas terakhir)
            </h2>
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
            <UserCheck className="w-3.5 h-3.5" />
            Dilindungi Idempotency-Key &amp; dicatat otomatis
          </span>
        </div>

        <div className="overflow-x-auto max-h-[460px] overflow-y-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="py-2.5 px-4">Waktu (UTC)</th>
                <th className="py-2.5 px-4">Admin</th>
                <th className="py-2.5 px-4">Aksi</th>
                <th className="py-2.5 px-4">Modul</th>
                <th className="py-2.5 px-4">Ringkasan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-400">
                    Memuat audit log...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-400">
                    Belum ada aktivitas.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50">
                    <td className="py-2 px-4 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                      {log.created_at}
                    </td>
                    <td className="py-2 px-4 font-semibold text-slate-800 whitespace-nowrap">
                      {log.display_name}{" "}
                      <span className="font-mono text-[11px] text-slate-400">
                        (@{log.username})
                      </span>
                    </td>
                    <td className="py-2 px-4 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          log.action === "CREATE"
                            ? "bg-emerald-50 text-emerald-700"
                            : log.action === "DELETE"
                            ? "bg-rose-50 text-rose-700"
                            : log.action === "UPDATE"
                            ? "bg-amber-50 text-amber-800"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {log.action}
                      </span>
                    </td>
                    <td className="py-2 px-4 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                      {log.entity}
                    </td>
                    <td className="py-2 px-4 text-slate-700">{log.summary}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
