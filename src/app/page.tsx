"use client";

import React, { useEffect, useState } from "react";
import type { AdminUser } from "@/lib/types";
import LoginView from "@/components/LoginView";
import AppShell from "@/components/AppShell";

export default function HomePage() {
  const [user, setUser] = useState<AdminUser | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.user) setUser(data.user);
      })
      .catch(() => {})
      .finally(() => setChecking(false));
  }, []);

  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-xs text-slate-400">
        Memuat ER Studio System...
      </div>
    );
  }

  if (!user) {
    return <LoginView onSuccess={(u) => setUser(u)} />;
  }

  return <AppShell user={user} onLogout={() => setUser(null)} />;
}
