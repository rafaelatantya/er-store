import { NextResponse } from "next/server";
import { clearSessionCookie, getSession } from "@/lib/auth";
import { getDb } from "@/lib/db";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ user: null }, { status: 401 });
  }

  const db = await getDb();
  const user = await db.first<{
    id: number;
    username: string;
    display_name: string;
    role: string;
    created_at: string;
  }>(
    "SELECT id, username, display_name, role, created_at FROM users WHERE id = ?",
    [session.userId]
  );

  if (!user) {
    await clearSessionCookie();
    return NextResponse.json({ user: null }, { status: 401 });
  }

  return NextResponse.json(
    { user },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}
