import { NextResponse } from "next/server";
import { getDb, logAudit } from "@/lib/db";
import { hashPassword } from "@/lib/auth";
import { requireAuth } from "@/lib/api-auth";

export async function GET() {
  const { error } = await requireAuth();
  if (error) return error;

  const db = getDb();
  const users = db
    .prepare("SELECT id, username, display_name, role, created_at FROM users ORDER BY id ASC")
    .all();
  return NextResponse.json({ users });
}

export async function PUT(request: Request) {
  const { session, error } = await requireAuth();
  if (error) return error;

  const body = await request.json();
  const targetId = Number(body.id);
  const displayName = String(body.display_name ?? "").trim();
  const newPassword = String(body.new_password ?? "").trim();

  if (!targetId) {
    return NextResponse.json({ error: "User ID tidak valid." }, { status: 400 });
  }

  const db = getDb();
  const target = db
    .prepare("SELECT id, username, display_name FROM users WHERE id = ?")
    .get(targetId) as { id: number; username: string; display_name: string } | undefined;

  if (!target) {
    return NextResponse.json({ error: "Admin tidak ditemukan." }, { status: 404 });
  }

  if (displayName) {
    db.prepare("UPDATE users SET display_name = ? WHERE id = ?").run(
      displayName,
      targetId
    );
  }

  if (newPassword) {
    if (newPassword.length < 6) {
      return NextResponse.json(
        { error: "Password baru minimal 6 karakter." },
        { status: 400 }
      );
    }
    db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(
      hashPassword(newPassword),
      targetId
    );
  }

  logAudit({
    username: session.username,
    displayName: session.displayName,
    action: "AUTH",
    entity: "users",
    entityId: targetId,
    summary: `Memperbarui profil/password admin @${target.username}`,
  });

  const updated = db
    .prepare("SELECT id, username, display_name, role, created_at FROM users WHERE id = ?")
    .get(targetId);

  return NextResponse.json({ user: updated });
}
