import { NextResponse } from "next/server";
import { getDb } from "./db";
import type { SessionPayload } from "./auth";

/**
 * Lightweight Idempotency-Key guard for mutating endpoints (POST / PUT / DELETE).
 *
 * - Reads `Idempotency-Key` header (max 128 chars).
 * - If seen before for the same method + path + user within 24h, replays the
 *   exact stored JSON response with `X-Idempotent-Replay: true` without
 *   re-executing any database writes.
 * - Keeps write load minimal and prevents double-submit duplicates on flaky networks.
 */
export async function withIdempotency(
  request: Request,
  session: SessionPayload,
  handler: () => Promise<NextResponse>
): Promise<NextResponse> {
  const rawKey = request.headers.get("Idempotency-Key")?.trim();
  if (!rawKey) {
    return handler();
  }

  const key = rawKey.slice(0, 128);
  const method = request.method.toUpperCase();
  const path = new URL(request.url).pathname;
  const db = await getDb();

  const existing = await db.first<{
    status_code: number;
    response_body: string;
    method: string;
    path: string;
    username: string;
  }>(
    `SELECT status_code, response_body, method, path, username
     FROM idempotency_keys
     WHERE key = ? AND created_at >= datetime('now', '-24 hours')`,
    [key]
  );

  if (existing) {
    if (
      existing.method !== method ||
      existing.path !== path ||
      existing.username !== session.username
    ) {
      return NextResponse.json(
        { error: "Idempotency-Key sudah digunakan untuk request lain." },
        { status: 409 }
      );
    }
    return new NextResponse(existing.response_body, {
      status: existing.status_code,
      headers: {
        "Content-Type": "application/json",
        "X-Idempotent-Replay": "true",
        "Cache-Control": "private, no-store",
      },
    });
  }

  const response = await handler();
  const responseText = await response.clone().text();

  // Persist idempotency record for 2xx responses (skip caching transient 5xx)
  if (response.status >= 200 && response.status < 500) {
    await db.run(
      `INSERT OR REPLACE INTO idempotency_keys (key, method, path, username, status_code, response_body, created_at)
       VALUES (?, ?, ?, ?, ?, ?, datetime('now'))`,
      [key, method, path, session.username, response.status, responseText]
    );

    // Occasional lazy cleanup (~5% of writes) to keep table tiny without cron jobs
    if (Math.random() < 0.05) {
      await db.run(
        `DELETE FROM idempotency_keys WHERE created_at < datetime('now', '-24 hours')`
      );
    }
  }

  response.headers.set("X-Idempotent-Replay", "false");
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
