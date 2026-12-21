// The logo of a tenant for the login page and the console. It needs no session: the login page shows it before
// anybody has signed in. The code comes from the query, is checked against the same rule as the API, and only
// the public logo endpoint of the API is called, so this is not a way to reach anything else.
import { NextRequest, NextResponse } from "next/server";
import { API_BASE } from "@/lib/server";
import { TENANT_CODE_RE } from "@/lib/tenant";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest): Promise<Response> {
  const code = (req.nextUrl.searchParams.get("code") ?? "").trim().toLowerCase();
  if (!TENANT_CODE_RE.test(code)) return new NextResponse(null, { status: 404 });

  const headers: Record<string, string> = {};
  const etag = req.headers.get("if-none-match");
  if (etag) headers["If-None-Match"] = etag;

  let upstream: Response;
  try {
    upstream = await fetch(`${API_BASE}/public/tenants/${code}/logo`, { headers, cache: "no-store", redirect: "manual" });
  } catch {
    return new NextResponse(null, { status: 503 });
  }
  if (upstream.status === 304) return new NextResponse(null, { status: 304 });
  if (upstream.status !== 200) return new NextResponse(null, { status: 404 });

  const out = new Headers({
    "Cache-Control": "public, max-age=60",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'; sandbox",
  });
  for (const name of ["content-type", "content-length", "etag"]) {
    const v = upstream.headers.get(name);
    if (v) out.set(name, v);
  }
  return new NextResponse(upstream.body, { status: 200, headers: out });
}
