import { NextResponse } from "next/server";
import { getCashflowWithComputed, getDb, logAudit } from "@/lib/db";
import { requireAuth } from "@/lib/api-auth";
import { withIdempotency } from "@/lib/idempotency";

export async function GET() {
  const { error } = await requireAuth();
  if (error) return error;

  return NextResponse.json(await getCashflowWithComputed());
}

export async function POST(request: Request) {
  const { session, error } = await requireAuth();
  if (error) return error;

  return withIdempotency(request, session, async () => {
    const body = await request.json();
    const db = await getDb();

    // Support atomic 50/50 dividend split in 1 request (halves server calls!)
    if (body.mode === "dividend_split") {
      const date = String(body.date ?? "").trim();
      const period = String(body.period ?? "").trim() || date;
      const amountPerPerson = Math.max(0, Number(body.amount_per_person) || 0);
      if (amountPerPerson <= 0) {
        return NextResponse.json(
          { error: "Nominal dividen harus lebih dari 0." },
          { status: 400 }
        );
      }

      for (const recipient of ["Evan", "Rico"]) {
        await db.run(
          `INSERT INTO cashflow (
            date, description, inflow, outflow, comments, is_auto, auto_type, created_by, updated_by
          ) VALUES (?, ?, 0, ?, ?, 0, NULL, ?, ?)`,
          [
            date,
            `Pembagian Dividen ${period} (${recipient})`,
            amountPerPerson,
            "Quick dividend split 50/50",
            session.username,
            session.username,
          ]
        );
      }

      await logAudit({
        username: session.username,
        displayName: session.displayName,
        action: "CREATE",
        entity: "cashflow",
        summary: `Bagi dividen ${period}: Evan & Rico masing-masing Rp ${amountPerPerson.toLocaleString("id-ID")}`,
      });

      return NextResponse.json(await getCashflowWithComputed(), { status: 201 });
    }

    const description = String(body.description ?? "").trim();
    if (!description) {
      return NextResponse.json(
        { error: "Deskripsi cashflow wajib diisi." },
        { status: 400 }
      );
    }

    const inflow = Math.max(0, Number(body.inflow) || 0);
    const outflow = Math.max(0, Number(body.outflow) || 0);

    const result = await db.run(
      `INSERT INTO cashflow (
        date, description, inflow, outflow, comments, is_auto, auto_type, created_by, updated_by
      ) VALUES (?, ?, ?, ?, ?, 0, NULL, ?, ?)`,
      [
        String(body.date ?? "").trim(),
        description,
        inflow,
        outflow,
        String(body.comments ?? "").trim(),
        session.username,
        session.username,
      ]
    );

    await logAudit({
      username: session.username,
      displayName: session.displayName,
      action: "CREATE",
      entity: "cashflow",
      entityId: result.lastInsertRowid,
      summary: `Tambah cashflow "${description}" (In: Rp ${inflow.toLocaleString("id-ID")}, Out: Rp ${outflow.toLocaleString("id-ID")})`,
    });

    return NextResponse.json(await getCashflowWithComputed(), { status: 201 });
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
    const existing = await db.first("SELECT * FROM cashflow WHERE id = ?", [id]);
    if (!existing) {
      return NextResponse.json({ error: "Data tidak ditemukan." }, { status: 404 });
    }

    if (existing.is_auto) {
      await db.run(
        `UPDATE cashflow SET description = ?, comments = ?, updated_by = ?, updated_at = datetime('now') WHERE id = ?`,
        [
          body.description !== undefined ? String(body.description).trim() : String(existing.description),
          body.comments !== undefined ? String(body.comments).trim() : String(existing.comments),
          session.username,
          id,
        ]
      );
    } else {
      await db.run(
        `UPDATE cashflow SET
          date = ?, description = ?, inflow = ?, outflow = ?, comments = ?,
          updated_by = ?, updated_at = datetime('now')
         WHERE id = ?`,
        [
          body.date !== undefined ? String(body.date).trim() : String(existing.date),
          body.description !== undefined ? String(body.description).trim() : String(existing.description),
          body.inflow !== undefined ? Math.max(0, Number(body.inflow) || 0) : Number(existing.inflow),
          body.outflow !== undefined ? Math.max(0, Number(body.outflow) || 0) : Number(existing.outflow),
          body.comments !== undefined ? String(body.comments).trim() : String(existing.comments),
          session.username,
          id,
        ]
      );
    }

    await logAudit({
      username: session.username,
      displayName: session.displayName,
      action: "UPDATE",
      entity: "cashflow",
      entityId: id,
      summary: `Update cashflow #${id} (${body.description ?? existing.description})`,
    });

    return NextResponse.json(await getCashflowWithComputed());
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
    const existing = await db.first<{ description: string; is_auto: number }>(
      "SELECT description, is_auto FROM cashflow WHERE id = ?",
      [id]
    );
    if (!existing) {
      return NextResponse.json({ error: "Data tidak ditemukan." }, { status: 404 });
    }
    if (existing.is_auto) {
      return NextResponse.json(
        { error: "Baris AUTO-UPDATE tidak dapat dihapus." },
        { status: 400 }
      );
    }

    await db.run("DELETE FROM cashflow WHERE id = ?", [id]);

    await logAudit({
      username: session.username,
      displayName: session.displayName,
      action: "DELETE",
      entity: "cashflow",
      entityId: id,
      summary: `Hapus cashflow #${id} (${existing.description})`,
    });

    return NextResponse.json(await getCashflowWithComputed());
  });
}
