import { NextRequest } from "next/server";
import { cookies } from "next/headers";
import { COOKIE } from "@/lib/constants";
import { isSameOrigin, jsonError } from "@/lib/server";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest): Promise<Response> {
  if (!isSameOrigin(req)) return jsonError(403, "forbidden", "Cross-origin request refused.");
  (await cookies()).delete(COOKIE.operator);
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}
