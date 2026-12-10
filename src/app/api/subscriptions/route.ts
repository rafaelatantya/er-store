import { NextResponse } from "next/server";
import { enrichSubscription, getDb, logAudit } from "@/lib/db";
import { requireAuth } from "@/lib/api-auth";
import { withIdempotency } from "@/lib/idempotency";
import { addMonthsToDate, computeDaysLeft } from "@/lib/format";
import { REVENUE_CUTOFF_DATE } from "@/lib/domain";

export async function GET(request: Request) {
  const { error } = await requireAuth();
  if (error) return error;

  const { searchParams } = new URL(request.url);
  const isArchive =
    searchParams.get("archive") === "1" || searchParams.get("archive") === "true"
      ? 1
      : 0;

  const db = await getDb();
  const rows = await db.all(
    "SELECT * FROM subscriptions WHERE is_archive = ? ORDER BY id ASC",
    [isArchive]
  );
  const items = rows.map(enrichSubscription);

  return NextResponse.json({
    items,
    summary: {
      count: items.length,
      activeCount: items.filter((s) => s.computed_status === "ACTIVE").length,
      totalRevenue: items.reduce((sum, s) => sum + s.total_price_paid, 0),
      revenueSinceCutoff: items
        .filter((s) => s.start_date >= REVENUE_CUTOFF_DATE)
        .reduce((sum, s) => sum + s.total_price_paid, 0),
    },
  });
}

export async function POST(request: Request) {
  const { session, error } = await requireAuth();
  if (error) return error;

  return withIdempotency(request, session, async () => {
    const body = await request.json();
    const userEmail = String(body.user_email ?? "").trim();
    if (!userEmail) {
      return NextResponse.json(
        { error: "User Email wajib diisi." },
        { status: 400 }
      );
    }

    const emailSlot = String(body.email_slot ?? "").trim();
    const stillInFamily = body.still_in_family ? 1 : 0;
    const accountType = String(body.account_type ?? "Sharing").trim() || "Sharing";
    const phoneNo = String(body.phone_no ?? "").trim();
    const durationMonths = Math.max(1, Number(body.duration_months) || 1);
    const startDate = String(body.start_date ?? "").trim();
    const endDate =
      String(body.end_date ?? "").trim() ||
      (startDate ? addMonthsToDate(startDate, durationMonths) : "");
    const status =
      String(body.status ?? "").trim().toUpperCase() ||
      (computeDaysLeft(endDate) > 0 ? "ACTIVE" : "INACTIVE");
    const totalPricePaid = Number(body.total_price_paid) || 0;
    const comments = String(body.comments ?? "").trim();
    const isArchive = body.is_archive ? 1 : 0;
    const validNote = String(body.valid_note ?? "").trim();

    const db = await getDb();
    const result = await db.run(
      `INSERT INTO subscriptions (
        email_slot, still_in_family, account_type, user_email, phone_no,
        duration_months, start_date, end_date, status, total_price_paid,
        comments, is_archive, valid_note, created_by, updated_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        emailSlot,
        stillInFamily,
        accountType,
        userEmail,
        phoneNo,
        durationMonths,
        startDate,
        endDate,
        status,
        totalPricePaid,
        comments,
        isArchive,
        validNote,
        session.username,
        session.username,
      ]
    );

    const created = await db.first(
      "SELECT * FROM subscriptions WHERE id = ?",
      [result.lastInsertRowid]
    );

    await logAudit({
      username: session.username,
      displayName: session.displayName,
      action: "CREATE",
      entity: "subscriptions",
      entityId: result.lastInsertRowid,
      summary: `Tambah sewa ${accountType} (${durationMonths} bln) untuk ${userEmail} — Rp ${totalPricePaid.toLocaleString("id-ID")}`,
    });

    return NextResponse.json(
      { item: created ? enrichSubscription(created) : null },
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
    const existing = await db.first("SELECT * FROM subscriptions WHERE id = ?", [id]);
    if (!existing) {
      return NextResponse.json({ error: "Data tidak ditemukan." }, { status: 404 });
    }

    const endDate =
      body.end_date !== undefined
        ? String(body.end_date).trim()
        : String(existing.end_date);
    const status =
      body.status !== undefined
        ? String(body.status).trim().toUpperCase()
        : computeDaysLeft(endDate) > 0
        ? "ACTIVE"
        : "INACTIVE";
    const userEmail =
      body.user_email !== undefined
        ? String(body.user_email).trim()
        : String(existing.user_email);

    await db.run(
      `UPDATE subscriptions SET
        email_slot = ?, still_in_family = ?, account_type = ?, user_email = ?,
        phone_no = ?, duration_months = ?, start_date = ?, end_date = ?,
        status = ?, total_price_paid = ?, comments = ?, is_archive = ?,
        valid_note = ?, updated_by = ?, updated_at = datetime('now')
       WHERE id = ?`,
      [
        body.email_slot !== undefined ? String(body.email_slot).trim() : String(existing.email_slot),
        body.still_in_family !== undefined ? (body.still_in_family ? 1 : 0) : Number(existing.still_in_family),
        body.account_type !== undefined ? String(body.account_type).trim() : String(existing.account_type),
        userEmail,
        body.phone_no !== undefined ? String(body.phone_no).trim() : String(existing.phone_no),
        body.duration_months !== undefined ? Math.max(1, Number(body.duration_months) || 1) : Number(existing.duration_months),
        body.start_date !== undefined ? String(body.start_date).trim() : String(existing.start_date),
        endDate,
        status,
        body.total_price_paid !== undefined ? Number(body.total_price_paid) || 0 : Number(existing.total_price_paid),
        body.comments !== undefined ? String(body.comments).trim() : String(existing.comments),
        body.is_archive !== undefined ? (body.is_archive ? 1 : 0) : Number(existing.is_archive),
        body.valid_note !== undefined ? String(body.valid_note).trim() : String(existing.valid_note),
        session.username,
        id,
      ]
    );

    const updated = await db.first("SELECT * FROM subscriptions WHERE id = ?", [id]);

    await logAudit({
      username: session.username,
      displayName: session.displayName,
      action: "UPDATE",
      entity: "subscriptions",
      entityId: id,
      summary: `Update sewa #${id} (${userEmail})`,
    });

    return NextResponse.json({
      item: updated ? enrichSubscription(updated) : null,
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
    const existing = await db.first<{ user_email: string }>(
      "SELECT user_email FROM subscriptions WHERE id = ?",
      [id]
    );
    if (!existing) {
      return NextResponse.json({ error: "Data tidak ditemukan." }, { status: 404 });
    }

    await db.run("DELETE FROM subscriptions WHERE id = ?", [id]);

    await logAudit({
      username: session.username,
      displayName: session.displayName,
      action: "DELETE",
      entity: "subscriptions",
      entityId: id,
      summary: `Hapus sewa #${id} (${existing.user_email})`,
    });

    return NextResponse.json({ ok: true });
  });
}
