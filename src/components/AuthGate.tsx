"use client";

import React, { useEffect, useRef, useState } from "react";
import { UNAUTHORIZED_EVENT } from "@/lib/api-client";
import type { AdminUser } from "@/lib/types";
import LoginView from "./LoginView";
import AppShell from "./AppShell";

const SESSION_RECHECK_INTERVAL_MS = 5 * 60 * 1000; // Re-verify on tab focus only if idle > 5 min

export default function AuthGate({
  initialUser,
}: {
  initialUser: AdminUser | null;
}) {
  const [user, setUser] = useState<AdminUser | null>(initialUser);
  const [notice, setNotice] = useState("");
  const lastVerifiedAt = useRef<number>(Date.now());

  useEffect(() => {
    function handleUnauthorized() {
      setUser(null);
      setNotice("Sesi Anda telah berakhir. Silakan login kembali.");
    }

    async function handleVisibilityChange() {
      if (document.visibilityState !== "visible" || !user) return;
      if (Date.now() - lastVerifiedAt.current < SESSION_RECHECK_INTERVAL_MS) return;

      lastVerifiedAt.current = Date.now();
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        if (res.status === 401) {
          handleUnauthorized();
        } else if (res.ok) {
          const json = await res.json();
          if (json?.user) setUser(json.user);
        }
      } catch {
        // Ignore offline errors; next mutation will handle auth state
      }
    }

    window.addEventListener(UNAUTHORIZED_EVENT, handleUnauthorized);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      window.removeEventListener(UNAUTHORIZED_EVENT, handleUnauthorized);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [user]);

  if (!user) {
    return (
      <LoginView
        notice={notice}
        onSuccess={(u) => {
          setNotice("");
          lastVerifiedAt.current = Date.now();
          setUser(u);
        }}
      />
    );
  }

  return (
    <AppShell
      user={user}
      onLogout={() => {
        setNotice("");
        setUser(null);
      }}
    />
  );
}
