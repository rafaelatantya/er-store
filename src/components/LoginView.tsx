"use client";

import React, { useState } from "react";
import { Lock, LogIn, ShieldCheck, User } from "lucide-react";
import type { AdminUser } from "@/lib/types";

interface LoginViewProps {
  notice?: string;
  onSuccess: (user: AdminUser) => void;
}

export default function LoginView({ notice, onSuccess }: LoginViewProps) {
  const [username, setUsername] = useState("rico");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Login gagal.");
      } else {
        onSuccess(data.user);
      }
    } catch {
      setError("Tidak dapat terhubung ke server.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-sm p-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-11 h-11 rounded-xl bg-slate-900 text-white flex items-center justify-center font-bold text-lg tracking-tight">
            ER
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 leading-tight">
              ER Studio Store
            </h1>
            <p className="text-xs text-slate-500">
              Internal Data &amp; Cashflow Information System
            </p>
          </div>
        </div>

        <div className="mb-5 p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-xs text-slate-600 flex items-start gap-2.5">
          <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-medium text-slate-800">Multiuser Admin Access</p>
            <p className="mt-0.5">
              Khusus admin ER Studio (<span className="font-mono font-medium">rico</span> &amp;{" "}
              <span className="font-mono font-medium">evan</span>). Semua perubahan tercatat di Audit Log.
            </p>
          </div>
        </div>

        {notice && (
          <div className="mb-4 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 font-medium">
            {notice}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Admin Username
            </label>
            <div className="flex gap-2 mb-2">
              {(["rico", "evan"] as const).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => setUsername(u)}
                  className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-medium border transition ${
                    username === u
                      ? "bg-slate-900 text-white border-slate-900"
                      : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  {u === "rico" ? "Rico (Admin 1)" : "Evan (Admin 2)"}
                </button>
              ))}
            </div>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="rico atau evan"
                required
                className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan password admin"
                required
                className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              />
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            {loading ? "Memverifikasi..." : "Masuk ke Sistem"}
          </button>
        </form>

        <div className="mt-6 pt-4 border-t border-slate-100 text-[11px] text-slate-400 text-center">
          Default password awal: <span className="font-mono text-slate-500">erstudio-rico</span> /{" "}
          <span className="font-mono text-slate-500">erstudio-evan</span>
        </div>
      </div>
    </div>
  );
}
