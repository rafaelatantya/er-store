import { NextResponse } from "next/server";
import { getDb, getHostAccountsWithSlots, logAudit } from "@/lib/db";
import { requireAuth } from "@/lib/api-auth";
import { withIdempotency } from "@/lib/idempotency";
import { normalizeGmail } from "@/lib/format";

export async function GET() {
  const { error } = await requireAuth();
  if (error) return error;

  const items = await getHostAccountsWithSlots();
  const totalOccupied = items.reduce((s, h) => s + (h.live_slots_occupied ?? 0), 0);
  const totalMax = items.reduce((s, h) => s + h.max_slot, 0);

  return NextResponse.json({
    items,
    summary: {
      count: items.length,
      totalOccupied,
      totalMax,
      totalRemaining: Math.max(0, totalMax - totalOccupied),
    },
  });
}

export async function POST(request: Request) {
  const { session, error } = await requireAuth();
  if (error) return error;

  return withIdempotency(request, session, async () => {
    const body = await request.json();
    const accountEmail = normalizeGmail(String(body.account_email ?? ""));
    if (!accountEmail) {
      return NextResponse.json(
        { error: "Email akun host wajib diisi." },
        { status: 400 }
      );
    }

    const db = await getDb();
    const manualSlot =
      body.manual_slot_occupied === "" ||
      body.manual_slot_occupied === null ||
      body.manual_slot_occupied === undefined
        ? null
        : Number(body.manual_slot_occupied);

    try {
      const result = await db.run(
        `INSERT INTO host_accounts (
          account_email, password_type, two_fa, authenticator_date,
          promo_claimed, promo_expired, start_date, tier_plan, account_method,
          duration_months, access_via, reimburse, claim_using,
          price, manual_slot_occupied, max_slot, notes, created_by, updated_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          accountEmail,
          String(body.password_type ?? "").trim(),
          String(body.two_fa ?? "").trim(),
          String(body.authenticator_date ?? "").trim(),
          String(body.promo_claimed ?? "").trim(),
          String(body.promo_expired ?? "").trim(),
          String(body.start_date ?? "").trim(),
          String(body.tier_plan ?? "PRO").trim(),
          String(body.account_method ?? "").trim(),
          Number(body.duration_months) || 12,
          String(body.access_via ?? "").trim(),
          String(body.reimburse ?? "no").trim(),
          String(body.claim_using ?? "").trim(),
          Number(body.price) || 0,
          manualSlot,
          Number(body.max_slot) || 0,
          String(body.notes ?? "").trim(),
          session.username,
          session.username,
        ]
      );

      await logAudit({
        username: session.username,
        displayName: session.displayName,
        action: "CREATE",
        entity: "host_accounts",
        entityId: result.lastInsertRowid,
        summary: `Tambah host account ${accountEmail} (max ${Number(body.max_slot) || 0} slot)`,
      });

      const items = await getHostAccountsWithSlots();
      return NextResponse.json(
        { item: items.find((i) => i.id === result.lastInsertRowid) ?? null },
        { status: 201 }
      );
    } catch (err) {
      return NextResponse.json(
        { error: `Gagal menambah akun (mungkin email sudah terdaftar): ${String(err)}` },
        { status: 400 }
      );
    }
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
    const existing = await db.first("SELECT * FROM host_accounts WHERE id = ?", [id]);
    if (!existing) {
      return NextResponse.json({ error: "Akun tidak ditemukan." }, { status: 404 });
    }

    const accountEmail =
      body.account_email !== undefined
        ? normalizeGmail(String(body.account_email))
        : String(existing.account_email);

    const manualSlot =
      body.manual_slot_occupied === undefined
        ? (existing.manual_slot_occupied as number | null)
        : body.manual_slot_occupied === "" || body.manual_slot_occupied === null
        ? null
        : Number(body.manual_slot_occupied);

    await db.run(
      `UPDATE host_accounts SET
        account_email = ?, password_type = ?, two_fa = ?, authenticator_date = ?,
        promo_claimed = ?, promo_expired = ?, start_date = ?, tier_plan = ?, account_method = ?,
        duration_months = ?, access_via = ?, reimburse = ?, claim_using = ?,
        price = ?, manual_slot_occupied = ?, max_slot = ?, notes = ?,
        updated_by = ?, updated_at = datetime('now')
       WHERE id = ?`,
      [
        accountEmail,
        body.password_type !== undefined ? String(body.password_type).trim() : String(existing.password_type),
        body.two_fa !== undefined ? String(body.two_fa).trim() : String(existing.two_fa),
        body.authenticator_date !== undefined ? String(body.authenticator_date).trim() : String(existing.authenticator_date),
        body.promo_claimed !== undefined ? String(body.promo_claimed).trim() : String(existing.promo_claimed),
        body.promo_expired !== undefined ? String(body.promo_expired).trim() : String(existing.promo_expired),
        body.start_date !== undefined ? String(body.start_date).trim() : String(existing.start_date),
        body.tier_plan !== undefined ? String(body.tier_plan).trim() : String(existing.tier_plan),
        body.account_method !== undefined ? String(body.account_method).trim() : String(existing.account_method ?? ""),
        body.duration_months !== undefined ? Number(body.duration_months) || 0 : Number(existing.duration_months),
        body.access_via !== undefined ? String(body.access_via).trim() : String(existing.access_via),
        body.reimburse !== undefined ? String(body.reimburse).trim() : String(existing.reimburse),
        body.claim_using !== undefined ? String(body.claim_using).trim() : String(existing.claim_using),
        body.price !== undefined ? Number(body.price) || 0 : Number(existing.price),
        manualSlot,
        body.max_slot !== undefined ? Number(body.max_slot) || 0 : Number(existing.max_slot),
        body.notes !== undefined ? String(body.notes).trim() : String(existing.notes),
        session.username,
        id,
      ]
    );

    await logAudit({
      username: session.username,
      displayName: session.displayName,
      action: "UPDATE",
      entity: "host_accounts",
      entityId: id,
      summary: `Update host account ${accountEmail}`,
    });

    const items = await getHostAccountsWithSlots();
    return NextResponse.json({ item: items.find((i) => i.id === id) ?? null });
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
    const existing = await db.first<{ account_email: string }>(
      "SELECT account_email FROM host_accounts WHERE id = ?",
      [id]
    );
    if (!existing) {
      return NextResponse.json({ error: "Akun tidak ditemukan." }, { status: 404 });
    }

    await db.run("DELETE FROM host_accounts WHERE id = ?", [id]);

    await logAudit({
      username: session.username,
      displayName: session.displayName,
      action: "DELETE",
      entity: "host_accounts",
      entityId: id,
      summary: `Hapus host account ${existing.account_email}`,
    });

    return NextResponse.json({ ok: true });
  });
}
