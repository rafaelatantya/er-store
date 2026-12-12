import { NextResponse } from "next/server";
import { getDb, logAudit } from "@/lib/db";
import { requireAuth } from "@/lib/api-auth";
import { withIdempotency } from "@/lib/idempotency";
import { normalizeAccountMethod } from "@/lib/domain";

const ALLOWED_COLORS = new Set([
  "amber",
  "emerald",
  "sky",
  "violet",
  "rose",
  "indigo",
  "slate",
]);

function sanitizeColor(color: unknown): string {
  const c = String(color ?? "sky").trim().toLowerCase();
  return ALLOWED_COLORS.has(c) ? c : "sky";
}

export async function GET() {
  const { error } = await requireAuth();
  if (error) return error;

  const db = await getDb();
  const rows = await db.all("SELECT * FROM account_methods ORDER BY id ASC");
  return NextResponse.json({
    items: rows.map(normalizeAccountMethod),
  });
}

export async function POST(request: Request) {
  const { session, error } = await requireAuth();
  if (error) return error;

  return withIdempotency(request, session, async () => {
    const body = await request.json();
    const name = String(body.name ?? "").trim();
    const durationMonths = Number(body.duration_months);
    if (!name) {
      return NextResponse.json(
        { error: "Nama tipe/method akun wajib diisi." },
        { status: 400 }
      );
    }
    if (!Number.isFinite(durationMonths) || durationMonths < 1) {
      return NextResponse.json(
        { error: "Durasi (bulan) harus minimal 1." },
        { status: 400 }
      );
    }

    const aiModelAccess =
      String(body.ai_model_access ?? "Semua Model AI").trim() || "Semua Model AI";
    const notes = String(body.notes ?? "").trim();
    const badgeColor = sanitizeColor(body.badge_color);

    const db = await getDb();
    try {
      const result = await db.run(
        `INSERT INTO account_methods (
          name, duration_months, ai_model_access, notes, badge_color, created_by, updated_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          name,
          Math.round(durationMonths),
          aiModelAccess,
          notes,
          badgeColor,
          session.username,
          session.username,
        ]
      );

      await logAudit({
        username: session.username,
        displayName: session.displayName,
        action: "CREATE",
        entity: "account_methods",
        entityId: result.lastInsertRowid,
        summary: `Tambah tipe akun ${name} (${Math.round(durationMonths)} bln · ${aiModelAccess})`,
      });

      const created = await db.first("SELECT * FROM account_methods WHERE id = ?", [
        result.lastInsertRowid,
      ]);
      return NextResponse.json(
        { item: created ? normalizeAccountMethod(created) : null },
        { status: 201 }
      );
    } catch (err) {
      return NextResponse.json(
        { error: `Gagal menambah tipe akun (mungkin nama sudah ada): ${String(err)}` },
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
    const existing = await db.first("SELECT * FROM account_methods WHERE id = ?", [id]);
    if (!existing) {
      return NextResponse.json(
        { error: "Tipe akun tidak ditemukan." },
        { status: 404 }
      );
    }

    const oldName = String(existing.name ?? "");
    const name =
      body.name !== undefined ? String(body.name).trim() : oldName;
    if (!name) {
      return NextResponse.json(
        { error: "Nama tipe/method akun wajib diisi." },
        { status: 400 }
      );
    }

    const durationMonths =
      body.duration_months !== undefined
        ? Number(body.duration_months)
        : Number(existing.duration_months);
    if (!Number.isFinite(durationMonths) || durationMonths < 1) {
      return NextResponse.json(
        { error: "Durasi (bulan) harus minimal 1." },
        { status: 400 }
      );
    }

    const aiModelAccess =
      body.ai_model_access !== undefined
        ? String(body.ai_model_access).trim()
        : String(existing.ai_model_access ?? "");
    const notes =
      body.notes !== undefined
        ? String(body.notes).trim()
        : String(existing.notes ?? "");
    const badgeColor =
      body.badge_color !== undefined
        ? sanitizeColor(body.badge_color)
        : sanitizeColor(existing.badge_color);

    try {
      await db.run(
        `UPDATE account_methods SET
          name = ?, duration_months = ?, ai_model_access = ?, notes = ?, badge_color = ?,
          updated_by = ?, updated_at = datetime('now')
         WHERE id = ?`,
        [
          name,
          Math.round(durationMonths),
          aiModelAccess,
          notes,
          badgeColor,
          session.username,
          id,
        ]
      );

      // Keep existing host_accounts synced if method name changed
      if (oldName && oldName !== name) {
        await db.run(
          "UPDATE host_accounts SET account_method = ? WHERE account_method = ?",
          [name, oldName]
        );
      }

      await logAudit({
        username: session.username,
        displayName: session.displayName,
        action: "UPDATE",
        entity: "account_methods",
        entityId: id,
        summary: `Update tipe akun ${name} (${Math.round(durationMonths)} bln · ${aiModelAccess})`,
      });

      const updated = await db.first("SELECT * FROM account_methods WHERE id = ?", [id]);
      return NextResponse.json({
        item: updated ? normalizeAccountMethod(updated) : null,
      });
    } catch (err) {
      return NextResponse.json(
        { error: `Gagal update tipe akun: ${String(err)}` },
        { status: 400 }
      );
    }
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
    const existing = await db.first<{ name: string }>(
      "SELECT name FROM account_methods WHERE id = ?",
      [id]
    );
    if (!existing) {
      return NextResponse.json(
        { error: "Tipe akun tidak ditemukan." },
        { status: 404 }
      );
    }

    await db.run("DELETE FROM account_methods WHERE id = ?", [id]);

    await logAudit({
      username: session.username,
      displayName: session.displayName,
      action: "DELETE",
      entity: "account_methods",
      entityId: id,
      summary: `Hapus tipe akun ${existing.name}`,
    });

    return NextResponse.json({ ok: true });
  });
}
