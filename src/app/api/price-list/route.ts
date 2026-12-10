import { NextResponse } from "next/server";
import { getDb, logAudit } from "@/lib/db";
import { requireAuth } from "@/lib/api-auth";
import { withIdempotency } from "@/lib/idempotency";

export async function GET() {
  const { error } = await requireAuth();
  if (error) return error;

  const db = await getDb();
  const items = await db.all(
    "SELECT * FROM price_list ORDER BY account_type DESC, duration_months ASC"
  );
  return NextResponse.json({ items });
}

export async function PUT(request: Request) {
  const { session, error } = await requireAuth();
  if (error) return error;

  return withIdempotency(request, session, async () => {
    const body = await request.json();
    const id = Number(body.id);
    const price = Math.max(0, Number(body.price) || 0);

    if (!id) {
      return NextResponse.json({ error: "ID tidak valid." }, { status: 400 });
    }

    const db = await getDb();
    await db.run(
      "UPDATE price_list SET price = ?, updated_by = ?, updated_at = datetime('now') WHERE id = ?",
      [price, session.username, id]
    );

    await logAudit({
      username: session.username,
      displayName: session.displayName,
      action: "UPDATE",
      entity: "price_list",
      entityId: id,
      summary: `Update harga price list #${id} menjadi Rp ${price.toLocaleString("id-ID")}`,
    });

    const items = await db.all(
      "SELECT * FROM price_list ORDER BY account_type DESC, duration_months ASC"
    );
    return NextResponse.json({ items });
  });
}
