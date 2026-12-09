import { NextResponse } from "next/server";
import { getCashflowWithComputed, getDb, logAudit } from "@/lib/db";
import { requireAuth } from "@/lib/api-auth";

export async function GET() {
  const { error } = await requireAuth();
  if (error) return error;

  const data = getCashflowWithComputed();
  return NextResponse.json(data);
}

export async function POST(request: Request) {
  const { session, error } = await requireAuth();
  if (error) return error;

  const body = await request.json();
  const date = String(body.date ?? "").trim();
  const description = String(body.description ?? "").trim();
  const inflow = Math.max(0, Number(body.inflow) || 0);
  const outflow = Math.max(0, Number(body.outflow) || 0);
  const comments = String(body.comments ?? "").trim();

  if (!description) {
    return NextResponse.json(
      { error: "Deskripsi cashflow wajib diisi." },
      { status: 400 }
    );
  }

  const db = getDb();
  const result = db
    .prepare(
      `INSERT INTO cashflow (
        date, description, inflow, outflow, comments, is_auto, auto_type, created_by, updated_by
      ) VALUES (?, ?, ?, ?, ?, 0, NULL, ?, ?)`
    )
    .run(
      date,
      description,
      inflow,
      outflow,
      comments,
      session.username,
      session.username
    );

  logAudit({
    username: session.username,
    displayName: session.displayName,
    action: "CREATE",
    entity: "cashflow",
    entityId: Number(result.lastInsertRowid),
    summary: `Tambah cashflow "${description}" (In: Rp ${inflow.toLocaleString("id-ID")}, Out: Rp ${outflow.toLocaleString("id-ID")})`,
  });

  const data = getCashflowWithComputed();
  return NextResponse.json(data, { status: 201 });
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
    .prepare("SELECT * FROM cashflow WHERE id = ?")
    .get(id) as Record<string, unknown> | undefined;
  if (!existing) {
    return NextResponse.json({ error: "Data tidak ditemukan." }, { status: 404 });
  }

  if (existing.is_auto) {
    // Allow updating description/comments on auto rows, but keep auto values intact
    db.prepare(
      `UPDATE cashflow SET description = ?, comments = ?, updated_by = ?, updated_at = datetime('now') WHERE id = ?`
    ).run(
      body.description !== undefined
        ? String(body.description).trim()
        : String(existing.description),
      body.comments !== undefined
        ? String(body.comments).trim()
        : String(existing.comments),
      session.username,
      id
    );
  } else {
    db.prepare(
      `UPDATE cashflow SET
        date = ?, description = ?, inflow = ?, outflow = ?, comments = ?,
        updated_by = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(
      body.date !== undefined ? String(body.date).trim() : String(existing.date),
      body.description !== undefined
        ? String(body.description).trim()
        : String(existing.description),
      body.inflow !== undefined ? Math.max(0, Number(body.inflow) || 0) : Number(existing.inflow),
      body.outflow !== undefined ? Math.max(0, Number(body.outflow) || 0) : Number(existing.outflow),
      body.comments !== undefined ? String(body.comments).trim() : String(existing.comments),
      session.username,
      id
    );
  }

  logAudit({
    username: session.username,
    displayName: session.displayName,
    action: "UPDATE",
    entity: "cashflow",
    entityId: id,
    summary: `Update cashflow #${id} (${body.description ?? existing.description})`,
  });

  const data = getCashflowWithComputed();
  return NextResponse.json(data);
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
    .prepare("SELECT description, is_auto FROM cashflow WHERE id = ?")
    .get(id) as { description: string; is_auto: number } | undefined;
  if (!existing) {
    return NextResponse.json({ error: "Data tidak ditemukan." }, { status: 404 });
  }
  if (existing.is_auto) {
    return NextResponse.json(
      { error: "Baris AUTO-UPDATE tidak dapat dihapus." },
      { status: 400 }
    );
  }

  db.prepare("DELETE FROM cashflow WHERE id = ?").run(id);

  logAudit({
    username: session.username,
    displayName: session.displayName,
    action: "DELETE",
    entity: "cashflow",
    entityId: id,
    summary: `Hapus cashflow #${id} (${existing.description})`,
  });

  const data = getCashflowWithComputed();
  return NextResponse.json(data);
}
