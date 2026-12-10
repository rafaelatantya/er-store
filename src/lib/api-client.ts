/**
 * Centralized API mutation client with automatic Idempotency-Key generation
 * and global 401 session-expiry detection.
 */

export const UNAUTHORIZED_EVENT = "er-store:unauthorized";

export function notifyUnauthorized(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(UNAUTHORIZED_EVENT));
  }
}

export function createIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

export async function mutateApi<T = Record<string, unknown>>(
  url: string,
  method: "POST" | "PUT" | "DELETE",
  body?: unknown,
  idempotencyKey?: string
): Promise<{ ok: boolean; status: number; data: T; replayed: boolean }> {
  const key = idempotencyKey || createIdempotencyKey();
  const headers: Record<string, string> = {
    "Idempotency-Key": key,
  };
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  const res = await fetch(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (res.status === 401) {
    notifyUnauthorized();
  }

  const data = (await res.json().catch(() => ({}))) as T;
  return {
    ok: res.ok,
    status: res.status,
    data,
    replayed: res.headers.get("X-Idempotent-Replay") === "true",
  };
}
