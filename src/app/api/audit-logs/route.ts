import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireAuth } from "@/lib/api-auth";

export async function GET(request: Request) {
  const { error } = await requireAuth();
  if (error) return error;

  const { searchParams } = new URL(request.url);
  const limit = Math.min(200, Math.max(10, Number(searchParams.get("limit") || 100)));

  const db = await getDb();
  const logs = await db.all("SELECT * FROM audit_logs ORDER BY id DESC LIMIT ?", [
    limit,
  ]);
  return NextResponse.json({ logs });
}
