import React from "react";
import { getSession } from "@/lib/auth";
import { getDb } from "@/lib/db";
import type { AdminUser } from "@/lib/types";
import AuthGate from "@/components/AuthGate";

export const dynamic = "force-dynamic";

/**
 * Server-side session check on page entry:
 * Prevents unauthenticated UI flash and verifies the admin still exists in DB.
 */
export default async function HomePage() {
  const session = await getSession();
  let initialUser: AdminUser | null = null;

  if (session) {
    const db = await getDb();
    const row = await db.first<AdminUser>(
      "SELECT id, username, display_name, role, created_at FROM users WHERE id = ?",
      [session.userId]
    );
    if (row) {
      initialUser = row;
    }
  }

  return <AuthGate initialUser={initialUser} />;
}
