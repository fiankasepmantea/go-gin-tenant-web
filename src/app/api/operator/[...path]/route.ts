// Same-origin proxy to /api/v1/operator/* of the Go API. The operator key lives in an httpOnly cookie and is added
// here as the bearer; a 401 from the API (wrong or rotated key) clears the cookie.
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { COOKIE } from "@/lib/constants";
import { isOperatorRoute } from "@/lib/operator";
import { API_BASE, isSameOrigin, jsonError } from "@/lib/server";

export const dynamic = "force-dynamic";

const PASS_HEADERS = ["content-type", "retry-after", "x-request-id"];

async function handle(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }): Promise<Response> {
  if (!isSameOrigin(req)) return jsonError(403, "forbidden", "Cross-origin request refused.");

  const { path } = await ctx.params;
  const sub = path.join("/");
  if (!isOperatorRoute(sub)) return jsonError(404, "not_found", "Not found.");

  const jar = await cookies();
  const key = jar.get(COOKIE.operator)?.value;
  if (!key) return jsonError(401, "unauthorized", "Authentication is required.");

  const headers: Record<string, string> = { Authorization: `Bearer ${key}` };
  const ct = req.headers.get("content-type");
  if (ct) headers["Content-Type"] = ct;
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) headers["X-Forwarded-For"] = fwd;
  const hasBody = req.method !== "GET" && req.method !== "HEAD";

  let upstream: Response;
  try {
    upstream = await fetch(`${API_BASE}/operator/${sub}${req.nextUrl.search}`, {
      method: req.method,
      headers,
      body: hasBody ? await req.arrayBuffer() : undefined,
      redirect: "manual",
      cache: "no-store",
    });
  } catch {
    return jsonError(503, "service_unavailable", "The API cannot be reached.");
  }
  if (upstream.status === 401) jar.delete(COOKIE.operator);

  const out = new Headers({ "Cache-Control": "no-store" });
  for (const name of PASS_HEADERS) {
    const v = upstream.headers.get(name);
    if (v) out.set(name, v);
  }
  if (upstream.status === 204) return new NextResponse(null, { status: 204, headers: out });
  return new NextResponse(await upstream.arrayBuffer(), { status: upstream.status, headers: out });
}

export { handle as GET, handle as POST, handle as PUT, handle as PATCH };
