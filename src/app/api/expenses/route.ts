import { NextResponse } from "next/server";
import { getDb, logAudit, normalizeExpense } from "@/lib/db";
import { requireAuth } from "@/lib/api-auth";
import { withIdempotency } from "@/lib/idempotency";

export async function GET() {
  const { error } = await requireAuth();
  if (error) return error;

  const db = await getDb();
  const rows = await db.all("SELECT * FROM expenses ORDER BY id ASC");
  const items = rows.map(normalizeExpense);

  return NextResponse.json({
    items,
    summary: {
      count: items.length,
      totalOutflow: items.reduce((s, r) => s + r.total_price, 0),
      unpaidTotal: items
        .filter((r) => !r.is_paid)
        .reduce((s, r) => s + r.total_price, 0),
    },
  });
}

export async function POST(request: Request) {
  const { session, error } = await requireAuth();
  if (error) return error;

  return withIdempotency(request, session, async () => {
    const body = await request.json();
    const costDescription = String(body.cost_description ?? "").trim();
    if (!costDescription) {
      return NextResponse.json(
        { error: "Deskripsi pengeluaran wajib diisi." },
        { status: 400 }
      );
    }

    const qty = Math.max(1, Number(body.qty) || 1);
    const pricePerQty = Number(body.price_per_qty) || 0;
    const totalPrice =
      body.total_price !== undefined && body.total_price !== ""
        ? Number(body.total_price) || 0
        : qty * pricePerQty;

    const db = await getDb();
    const result = await db.run(
      `INSERT INTO expenses (
        date, cost_description, qty, unit, price_per_qty,
        total_price, paid_to, is_paid, comments, created_by, updated_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        String(body.date ?? "").trim(),
        costDescription,
        qty,
        String(body.unit ?? "akun").trim() || "akun",
        pricePerQty,
        totalPrice,
        String(body.paid_to ?? "").trim(),
        body.is_paid ? 1 : 0,
        String(body.comments ?? "").trim(),
        session.username,
        session.username,
      ]
    );

    const created = await db.first("SELECT * FROM expenses WHERE id = ?", [
      result.lastInsertRowid,
    ]);

    await logAudit({
      username: session.username,
      displayName: session.displayName,
      action: "CREATE",
      entity: "expenses",
      entityId: result.lastInsertRowid,
      summary: `Tambah modal/expense "${costDescription}" — Rp ${totalPrice.toLocaleString("id-ID")}`,
    });

    return NextResponse.json(
      { item: created ? normalizeExpense(created) : null },
      { status: 201 }
    );
  });
}

export async function PUT(request: Request) {
  const { session, error } = await requireAuth();
  if (error) return error;

  return withIdempotency(request, session, async () => {
    const body = await request.json();
    const id = Number(body.id);
    if (!id) {
      return NextResponse.json({ error: "ID tidak valid." }, { status: 400 });
    }

    const db = await getDb();
    const existing = await db.first("SELECT * FROM expenses WHERE id = ?", [id]);
    if (!existing) {
      return NextResponse.json({ error: "Data tidak ditemukan." }, { status: 404 });
    }

    const qty =
      body.qty !== undefined
        ? Math.max(1, Number(body.qty) || 1)
        : Number(existing.qty);
    const pricePerQty =
      body.price_per_qty !== undefined
        ? Number(body.price_per_qty) || 0
        : Number(existing.price_per_qty);
    const totalPrice =
      body.total_price !== undefined
        ? Number(body.total_price) || 0
        : body.qty !== undefined || body.price_per_qty !== undefined
        ? qty * pricePerQty
        : Number(existing.total_price);

    const costDescription =
      body.cost_description !== undefined
        ? String(body.cost_description).trim()
        : String(existing.cost_description);

    await db.run(
      `UPDATE expenses SET
        date = ?, cost_description = ?, qty = ?, unit = ?, price_per_qty = ?,
        total_price = ?, paid_to = ?, is_paid = ?, comments = ?,
        updated_by = ?, updated_at = datetime('now')
       WHERE id = ?`,
      [
        body.date !== undefined ? String(body.date).trim() : String(existing.date),
        costDescription,
        qty,
        body.unit !== undefined ? String(body.unit).trim() : String(existing.unit),
        pricePerQty,
        totalPrice,
        body.paid_to !== undefined ? String(body.paid_to).trim() : String(existing.paid_to),
        body.is_paid !== undefined ? (body.is_paid ? 1 : 0) : Number(existing.is_paid),
        body.comments !== undefined ? String(body.comments).trim() : String(existing.comments),
        session.username,
        id,
      ]
    );

    const updated = await db.first("SELECT * FROM expenses WHERE id = ?", [id]);

    await logAudit({
      username: session.username,
      displayName: session.displayName,
      action: "UPDATE",
      entity: "expenses",
      entityId: id,
      summary: `Update modal/expense #${id} (${costDescription})`,
    });

    return NextResponse.json({
      item: updated ? normalizeExpense(updated) : null,
    });
  });
}

export async function DELETE(request: Request) {
  const { session, error } = await requireAuth();
  if (error) return error;

  return withIdempotency(request, session, async () => {
    const id = Number(new URL(request.url).searchParams.get("id"));
    if (!id) {
      return NextResponse.json({ error: "ID tidak valid." }, { status: 400 });
    }

    const db = await getDb();
    const existing = await db.first<{ cost_description: string }>(
      "SELECT cost_description FROM expenses WHERE id = ?",
      [id]
    );
    if (!existing) {
      return NextResponse.json({ error: "Data tidak ditemukan." }, { status: 404 });
    }

    await db.run("DELETE FROM expenses WHERE id = ?", [id]);

    await logAudit({
      username: session.username,
      displayName: session.displayName,
      action: "DELETE",
      entity: "expenses",
      entityId: id,
      summary: `Hapus modal/expense #${id} (${existing.cost_description})`,
    });

    return NextResponse.json({ ok: true });
  });
}
