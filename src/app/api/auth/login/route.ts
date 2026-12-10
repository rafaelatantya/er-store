import { NextResponse } from "next/server";
import { getDb, logAudit } from "@/lib/db";
import { setSessionCookie, signSession, verifyPassword } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const username = String(body.username ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");

    if (!username || !password) {
      return NextResponse.json(
        { error: "Username dan password wajib diisi." },
        { status: 400 }
      );
    }

    const db = await getDb();
    const user = await db.first<{
      id: number;
      username: string;
      display_name: string;
      password_hash: string;
      role: string;
    }>("SELECT * FROM users WHERE LOWER(username) = ?", [username]);

    if (!user || !(await verifyPassword(password, user.password_hash))) {
      return NextResponse.json(
        { error: "Username atau password salah." },
        { status: 401 }
      );
    }

    const token = await signSession({
      userId: user.id,
      username: user.username,
      displayName: user.display_name,
      role: user.role,
    });
    await setSessionCookie(token);

    await logAudit({
      username: user.username,
      displayName: user.display_name,
      action: "LOGIN",
      entity: "auth",
      entityId: user.id,
      summary: `${user.display_name} login ke sistem`,
    });

    return NextResponse.json({
      user: {
        id: user.id,
        username: user.username,
        display_name: user.display_name,
        role: user.role,
      },
    });
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat login." },
      { status: 500 }
    );
  }
}
