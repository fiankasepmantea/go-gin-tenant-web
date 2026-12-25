import { NextRequest } from "next/server";
import { cookies } from "next/headers";
import { COOKIE } from "@/lib/constants";
import { API_BASE, isSameOrigin, jsonError } from "@/lib/server";

export const dynamic = "force-dynamic";

const MAX_AGE = 60 * 60 * 8; // one working day; the key is asked again after that

// Checks the operator key against the API and, when it is right, keeps it in an httpOnly cookie. The browser never
// reads the key again: the proxy next to this file adds it to the calls.
export async function POST(req: NextRequest): Promise<Response> {
  if (!isSameOrigin(req)) return jsonError(403, "forbidden", "Cross-origin request refused.");

  let key: unknown;
  try {
    key = ((await req.json()) as { key?: unknown }).key;
  } catch {
    return jsonError(400, "invalid_request", "The request body is not valid JSON.");
  }
  if (typeof key !== "string" || key.trim() === "" || key.length > 200) {
    return jsonError(400, "invalid_request", "key is required.");
  }

  const headers: Record<string, string> = { Authorization: `Bearer ${key.trim()}` };
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) headers["X-Forwarded-For"] = fwd; // the API counts wrong keys per address

  let upstream: Response;
  try {
    upstream = await fetch(`${API_BASE}/operator/tenants`, { headers, cache: "no-store" });
  } catch {
    return jsonError(503, "service_unavailable", "The API cannot be reached.");
  }

  if (!upstream.ok) {
    const out: Record<string, string> = { "Content-Type": "application/json", "Cache-Control": "no-store" };
    const retry = upstream.headers.get("retry-after");
    if (retry) out["Retry-After"] = retry;
    return new Response(await upstream.text(), { status: upstream.status, headers: out });
  }

  (await cookies()).set(COOKIE.operator, key.trim(), {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  });
  return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
