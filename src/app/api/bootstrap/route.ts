import { NextResponse } from "next/server";
import { getBootstrapPayload } from "@/lib/db";
import { requireAuth } from "@/lib/api-auth";

/**
 * Single batched endpoint returning all store tables in 1 HTTP request
 * (and 1 Cloudflare D1 batch round-trip). Eliminates redundant per-tab
 * and per-keystroke server calls.
 */
export async function GET() {
  const { error } = await requireAuth();
  if (error) return error;

  const payload = await getBootstrapPayload();
  return NextResponse.json(payload, {
    headers: {
      "Cache-Control": "private, no-store",
    },
  });
}
