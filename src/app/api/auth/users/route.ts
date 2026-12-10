import { NextResponse } from "next/server";
import { getDb, logAudit } from "@/lib/db";
import { hashPassword } from "@/lib/auth";
import { requireAuth } from "@/lib/api-auth";
import { withIdempotency } from "@/lib/idempotency";

export async function GET() {
  const { error } = await requireAuth();
  if (error) return error;

  const db = await getDb();
  const users = await db.all(
    "SELECT id, username, display_name, role, created_at FROM users ORDER BY id ASC"
  );
  return NextResponse.json({ users });
}

export async function PUT(request: Request) {
  const { session, error } = await requireAuth();
  if (error) return error;

  return withIdempotency(request, session, async () => {
    const body = await request.json();
    const targetId = Number(body.id);
    const displayName = String(body.display_name ?? "").trim();
    const newPassword = String(body.new_password ?? "").trim();

    if (!targetId) {
      return NextResponse.json({ error: "User ID tidak valid." }, { status: 400 });
    }

    const db = await getDb();
    const target = await db.first<{
      id: number;
      username: string;
      display_name: string;
    }>("SELECT id, username, display_name FROM users WHERE id = ?", [targetId]);

    if (!target) {
      return NextResponse.json({ error: "Admin tidak ditemukan." }, { status: 404 });
    }

    if (displayName) {
      await db.run("UPDATE users SET display_name = ? WHERE id = ?", [
        displayName,
        targetId,
      ]);
    }

    if (newPassword) {
      if (newPassword.length < 6) {
        return NextResponse.json(
          { error: "Password baru minimal 6 karakter." },
          { status: 400 }
        );
      }
      const hashed = await hashPassword(newPassword);
      await db.run("UPDATE users SET password_hash = ? WHERE id = ?", [
        hashed,
        targetId,
      ]);
    }

    await logAudit({
      username: session.username,
      displayName: session.displayName,
      action: "AUTH",
      entity: "users",
      entityId: targetId,
      summary: `Memperbarui profil/password admin @${target.username}`,
    });

    const updated = await db.first(
      "SELECT id, username, display_name, role, created_at FROM users WHERE id = ?",
      [targetId]
    );
    return NextResponse.json({ user: updated });
  });
}
