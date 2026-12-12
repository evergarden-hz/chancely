import { isProUser } from "@/lib/pro-store";
import { extensionProfileOf, userForExtensionToken } from "@/lib/extension";
import { allow, clientIp } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// The extension calls from its own origin; the key (not a cookie) is the credential.
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Authorization",
  "Access-Control-Allow-Methods": "GET",
  "Cache-Control": "no-store",
};

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}

/** Read-only: the applicant fields the Chrome extension may type into a form. */
export async function GET(req: Request) {
  if (!(await allow(`ext:${await clientIp()}`, 30, 60))) return Response.json({ error: "rate" }, { status: 429, headers: CORS });
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const userId = await userForExtensionToken(token);
  if (!userId) return Response.json({ error: "unauthorized" }, { status: 401, headers: CORS });
  if (!(await isProUser(userId))) return Response.json({ error: "pro" }, { status: 402, headers: CORS });
  return Response.json({ profile: await extensionProfileOf(userId) }, { headers: CORS });
}
