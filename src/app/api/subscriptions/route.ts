import { NextResponse } from "next/server";
import { enrichSubscription, getDb, logAudit } from "@/lib/db";
import { requireAuth } from "@/lib/api-auth";
import { addMonthsToDate, computeDaysLeft } from "@/lib/format";

export async function GET(request: Request) {
  const { error } = await requireAuth();
  if (error) return error;

  const { searchParams } = new URL(request.url);
  const archiveParam = searchParams.get("archive");
  const isArchive = archiveParam === "1" || archiveParam === "true" ? 1 : 0;
  const search = (searchParams.get("search") || "").trim().toLowerCase();
  const statusFilter = (searchParams.get("status") || "").trim().toUpperCase();
  const typeFilter = (searchParams.get("type") || "").trim().toLowerCase();
  const slotFilter = (searchParams.get("slot") || "").trim().toLowerCase();

  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM subscriptions WHERE is_archive = ? ORDER BY id ASC")
    .all(isArchive) as Record<string, unknown>[];

  let items = rows.map(enrichSubscription);

  if (search) {
    items = items.filter(
      (s) =>
        s.user_email.toLowerCase().includes(search) ||
        s.email_slot.toLowerCase().includes(search) ||
        s.phone_no.toLowerCase().includes(search) ||
        s.comments.toLowerCase().includes(search)
    );
  }
  if (statusFilter === "ACTIVE" || statusFilter === "INACTIVE") {
    items = items.filter((s) => s.computed_status === statusFilter);
  }
  if (typeFilter === "sharing" || typeFilter === "personal") {
    items = items.filter((s) => s.account_type.toLowerCase() === typeFilter);
  }
  if (slotFilter) {
    items = items.filter((s) => s.email_slot.toLowerCase() === slotFilter);
  }

  const totalRevenue = items.reduce((sum, s) => sum + s.total_price_paid, 0);
  const revenueSinceCutoff = items
    .filter((s) => s.start_date >= "2026-10-19")
    .reduce((sum, s) => sum + s.total_price_paid, 0);

  return NextResponse.json({
    items,
    summary: {
      count: items.length,
      activeCount: items.filter((s) => s.computed_status === "ACTIVE").length,
      totalRevenue,
      revenueSinceCutoff,
    },
  });
}

export async function POST(request: Request) {
  const { session, error } = await requireAuth();
  if (error) return error;

  const body = await request.json();
  const emailSlot = String(body.email_slot ?? "").trim();
  const stillInFamily = body.still_in_family ? 1 : 0;
  const accountType = String(body.account_type ?? "Sharing").trim() || "Sharing";
  const userEmail = String(body.user_email ?? "").trim();
  const phoneNo = String(body.phone_no ?? "").trim();
  const durationMonths = Math.max(1, Number(body.duration_months) || 1);
  const startDate = String(body.start_date ?? "").trim();
  const endDate =
    String(body.end_date ?? "").trim() ||
    (startDate ? addMonthsToDate(startDate, durationMonths) : "");
  const daysLeft = computeDaysLeft(endDate);
  const status =
    String(body.status ?? "").trim().toUpperCase() ||
    (daysLeft > 0 ? "ACTIVE" : "INACTIVE");
  const totalPricePaid = Number(body.total_price_paid) || 0;
  const comments = String(body.comments ?? "").trim();
  const isArchive = body.is_archive ? 1 : 0;
  const validNote = String(body.valid_note ?? "").trim();

  if (!userEmail) {
    return NextResponse.json(
      { error: "User Email wajib diisi." },
      { status: 400 }
    );
  }

  const db = getDb();
  const result = db
    .prepare(
      `INSERT INTO subscriptions (
        email_slot, still_in_family, account_type, user_email, phone_no,
        duration_months, start_date, end_date, status, total_price_paid,
        comments, is_archive, valid_note, created_by, updated_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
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
      session.username
    );

  const created = db
    .prepare("SELECT * FROM subscriptions WHERE id = ?")
    .get(result.lastInsertRowid) as Record<string, unknown>;

  logAudit({
    username: session.username,
    displayName: session.displayName,
    action: "CREATE",
    entity: "subscriptions",
    entityId: Number(result.lastInsertRowid),
    summary: `Tambah sewa ${accountType} (${durationMonths} bln) untuk ${userEmail} — Rp ${totalPricePaid.toLocaleString("id-ID")}`,
  });

  return NextResponse.json({ item: enrichSubscription(created) }, { status: 201 });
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
    .prepare("SELECT * FROM subscriptions WHERE id = ?")
    .get(id) as Record<string, unknown> | undefined;
  if (!existing) {
    return NextResponse.json({ error: "Data tidak ditemukan." }, { status: 404 });
  }

  const emailSlot =
    body.email_slot !== undefined
      ? String(body.email_slot).trim()
      : String(existing.email_slot);
  const stillInFamily =
    body.still_in_family !== undefined
      ? body.still_in_family
        ? 1
        : 0
      : Number(existing.still_in_family);
  const accountType =
    body.account_type !== undefined
      ? String(body.account_type).trim()
      : String(existing.account_type);
  const userEmail =
    body.user_email !== undefined
      ? String(body.user_email).trim()
      : String(existing.user_email);
  const phoneNo =
    body.phone_no !== undefined
      ? String(body.phone_no).trim()
      : String(existing.phone_no);
  const durationMonths =
    body.duration_months !== undefined
      ? Math.max(1, Number(body.duration_months) || 1)
      : Number(existing.duration_months);
  const startDate =
    body.start_date !== undefined
      ? String(body.start_date).trim()
      : String(existing.start_date);
  const endDate =
    body.end_date !== undefined
      ? String(body.end_date).trim()
      : String(existing.end_date);
  const daysLeft = computeDaysLeft(endDate);
  const status =
    body.status !== undefined
      ? String(body.status).trim().toUpperCase()
      : daysLeft > 0
      ? "ACTIVE"
      : "INACTIVE";
  const totalPricePaid =
    body.total_price_paid !== undefined
      ? Number(body.total_price_paid) || 0
      : Number(existing.total_price_paid);
  const comments =
    body.comments !== undefined
      ? String(body.comments).trim()
      : String(existing.comments);
  const isArchive =
    body.is_archive !== undefined
      ? body.is_archive
        ? 1
        : 0
      : Number(existing.is_archive);
  const validNote =
    body.valid_note !== undefined
      ? String(body.valid_note).trim()
      : String(existing.valid_note);

  db.prepare(
    `UPDATE subscriptions SET
      email_slot = ?, still_in_family = ?, account_type = ?, user_email = ?,
      phone_no = ?, duration_months = ?, start_date = ?, end_date = ?,
      status = ?, total_price_paid = ?, comments = ?, is_archive = ?,
      valid_note = ?, updated_by = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(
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
    id
  );

  const updated = db
    .prepare("SELECT * FROM subscriptions WHERE id = ?")
    .get(id) as Record<string, unknown>;

  logAudit({
    username: session.username,
    displayName: session.displayName,
    action: "UPDATE",
    entity: "subscriptions",
    entityId: id,
    summary: `Update sewa #${id} (${userEmail})`,
  });

  return NextResponse.json({ item: enrichSubscription(updated) });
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
    .prepare("SELECT user_email FROM subscriptions WHERE id = ?")
    .get(id) as { user_email: string } | undefined;
  if (!existing) {
    return NextResponse.json({ error: "Data tidak ditemukan." }, { status: 404 });
  }

  db.prepare("DELETE FROM subscriptions WHERE id = ?").run(id);

  logAudit({
    username: session.username,
    displayName: session.displayName,
    action: "DELETE",
    entity: "subscriptions",
    entityId: id,
    summary: `Hapus sewa #${id} (${existing.user_email})`,
  });

  return NextResponse.json({ ok: true });
}
