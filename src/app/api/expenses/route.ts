import { NextResponse } from "next/server";
import { getDb, logAudit } from "@/lib/db";
import { requireAuth } from "@/lib/api-auth";

export async function GET() {
  const { error } = await requireAuth();
  if (error) return error;

  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM expenses ORDER BY id ASC")
    .all() as Record<string, unknown>[];

  const items = rows.map((r) => ({
    ...r,
    is_paid: Boolean(r.is_paid),
  }));

  const totalOutflow = rows.reduce((s, r) => s + Number(r.total_price ?? 0), 0);
  const unpaidTotal = rows
    .filter((r) => !r.is_paid)
    .reduce((s, r) => s + Number(r.total_price ?? 0), 0);

  return NextResponse.json({
    items,
    summary: {
      count: items.length,
      totalOutflow,
      unpaidTotal,
    },
  });
}

export async function POST(request: Request) {
  const { session, error } = await requireAuth();
  if (error) return error;

  const body = await request.json();
  const date = String(body.date ?? "").trim();
  const costDescription = String(body.cost_description ?? "").trim();
  const qty = Math.max(1, Number(body.qty) || 1);
  const unit = String(body.unit ?? "akun").trim() || "akun";
  const pricePerQty = Number(body.price_per_qty) || 0;
  const totalPrice =
    body.total_price !== undefined && body.total_price !== ""
      ? Number(body.total_price) || 0
      : qty * pricePerQty;
  const paidTo = String(body.paid_to ?? "").trim();
  const isPaid = body.is_paid ? 1 : 0;
  const comments = String(body.comments ?? "").trim();

  if (!costDescription) {
    return NextResponse.json(
      { error: "Deskripsi pengeluaran wajib diisi." },
      { status: 400 }
    );
  }

  const db = getDb();
  const result = db
    .prepare(
      `INSERT INTO expenses (
        date, cost_description, qty, unit, price_per_qty,
        total_price, paid_to, is_paid, comments, created_by, updated_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      date,
      costDescription,
      qty,
      unit,
      pricePerQty,
      totalPrice,
      paidTo,
      isPaid,
      comments,
      session.username,
      session.username
    );

  const created = db
    .prepare("SELECT * FROM expenses WHERE id = ?")
    .get(result.lastInsertRowid) as Record<string, unknown>;

  logAudit({
    username: session.username,
    displayName: session.displayName,
    action: "CREATE",
    entity: "expenses",
    entityId: Number(result.lastInsertRowid),
    summary: `Tambah modal/expense "${costDescription}" — Rp ${totalPrice.toLocaleString("id-ID")}`,
  });

  return NextResponse.json(
    { item: { ...created, is_paid: Boolean(created.is_paid) } },
    { status: 201 }
  );
}

export async function PUT(request: Request) {
  const { session, error } = await requireAuth();
  if (error) return error;

  const body = await request.json();
  const id = Number(body.id);
  if (!id) {
    return NextResponse.json({ error: "ID tidak valid." }, { status: 400 });
  }

  const db = getDb();
  const existing = db
    .prepare("SELECT * FROM expenses WHERE id = ?")
    .get(id) as Record<string, unknown> | undefined;
  if (!existing) {
    return NextResponse.json({ error: "Data tidak ditemukan." }, { status: 404 });
  }

  const qty =
    body.qty !== undefined ? Math.max(1, Number(body.qty) || 1) : Number(existing.qty);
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

  db.prepare(
    `UPDATE expenses SET
      date = ?, cost_description = ?, qty = ?, unit = ?, price_per_qty = ?,
      total_price = ?, paid_to = ?, is_paid = ?, comments = ?,
      updated_by = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(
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
    id
  );

  const updated = db
    .prepare("SELECT * FROM expenses WHERE id = ?")
    .get(id) as Record<string, unknown>;

  logAudit({
    username: session.username,
    displayName: session.displayName,
    action: "UPDATE",
    entity: "expenses",
    entityId: id,
    summary: `Update modal/expense #${id} (${costDescription})`,
  });

  return NextResponse.json({
    item: { ...updated, is_paid: Boolean(updated.is_paid) },
  });
}

export async function DELETE(request: Request) {
  const { session, error } = await requireAuth();
  if (error) return error;

  const { searchParams } = new URL(request.url);
  const id = Number(searchParams.get("id"));
  if (!id) {
    return NextResponse.json({ error: "ID tidak valid." }, { status: 400 });
  }

  const db = getDb();
  const existing = db
    .prepare("SELECT cost_description FROM expenses WHERE id = ?")
    .get(id) as { cost_description: string } | undefined;
  if (!existing) {
    return NextResponse.json({ error: "Data tidak ditemukan." }, { status: 404 });
  }

  db.prepare("DELETE FROM expenses WHERE id = ?").run(id);

  logAudit({
    username: session.username,
    displayName: session.displayName,
    action: "DELETE",
    entity: "expenses",
    entityId: id,
    summary: `Hapus modal/expense #${id} (${existing.cost_description})`,
  });

  return NextResponse.json({ ok: true });
}
