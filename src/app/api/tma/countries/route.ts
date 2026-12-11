import { countryName } from "@/lib/format";
import { publicCountries } from "@/lib/opportunities";
import { json, withTmaUser } from "@/lib/tma/route";

export const runtime = "nodejs";

/** Countries that have at least one published opportunity, named in the user's language. */
export async function GET(req: Request) {
  return withTmaUser(req, async (user) => {
    const codes = await publicCountries();
    const items = codes
      .map((code) => ({ code, name: countryName(code, user.language) || code }))
      .sort((a, b) => a.name.localeCompare(b.name, user.language));
    return json({ items });
  });
}
