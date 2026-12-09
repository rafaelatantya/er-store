import { NextResponse } from "next/server";
import { getDb, logAudit } from "@/lib/db";
import { requireAuth } from "@/lib/api-auth";

export async function GET() {
  const { error } = await requireAuth();
  if (error) return error;

  const db = getDb();
  const items = db
    .prepare("SELECT * FROM price_list ORDER BY account_type DESC, duration_months ASC")
    .all();

  return NextResponse.json({ items });
}

export async function PUT(request: Request) {
  const { session, error } = await requireAuth();
  if (error) return error;

  const body = await request.json();
  const id = Number(body.id);
  const price = Math.max(0, Number(body.price) || 0);

  if (!id) {
    return NextResponse.json({ error: "ID tidak valid." }, { status: 400 });
  }

  const db = getDb();
  db.prepare(
    "UPDATE price_list SET price = ?, updated_by = ?, updated_at = datetime('now') WHERE id = ?"
  ).run(price, session.username, id);

  logAudit({
    username: session.username,
    displayName: session.displayName,
    action: "UPDATE",
    entity: "price_list",
    entityId: id,
    summary: `Update harga price list #${id} menjadi Rp ${price.toLocaleString("id-ID")}`,
  });

  const items = db
    .prepare("SELECT * FROM price_list ORDER BY account_type DESC, duration_months ASC")
    .all();
  return NextResponse.json({ items });
}
