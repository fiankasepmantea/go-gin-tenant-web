import { NextRequest } from "next/server";
import { isSameOrigin, jsonError, publicPost } from "@/lib/server";

export const dynamic = "force-dynamic";

// Tells whether the link of the e-mail can still be used (204) without using it up: 400 when it was used, has expired
// or is unknown. The reset page calls it when it opens.
export async function POST(req: NextRequest): Promise<Response> {
  if (!isSameOrigin(req)) return jsonError(403, "forbidden", "Cross-origin request refused.");

  let input: { token?: unknown };
  try {
    input = (await req.json()) as typeof input;
  } catch {
    return jsonError(400, "invalid_request", "The request body is not valid JSON.");
  }
  if (typeof input.token !== "string") return jsonError(400, "invalid_request", "token is required.");

  return publicPost(req, "/auth/password/reset/check", { token: input.token });
}
