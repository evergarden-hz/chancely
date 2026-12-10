import { countryName } from "@/lib/format";
import { publicCountries } from "@/lib/opportunities";
import { matchProfileOf } from "@/lib/profile";
import { saveProfile } from "@/lib/profile-update";
import { UserProfileUpdateSchema } from "@/lib/schemas";
import { meOf } from "@/lib/tma/present";
import { fail, json, readJson, withTmaUser } from "@/lib/tma/route";
import type { AppUser } from "@/lib/types";

export const runtime = "nodejs";

/** The editable part of the profile, as the Mini App profile screen shows it. */
function profileOf(u: AppUser) {
  return {
    firstName: u.first_name,
    username: u.telegram_username,
    grade: u.grade,
    region: u.region,
    interests: u.interests,
    goals: u.goals,
    target_countries: u.target_countries,
    budget_preference: u.budget_preference,
    english_level: u.english_level,
    notifications_enabled: u.notifications_enabled,
    digest_frequency: u.digest_frequency,
  };
}
export type TmaProfile = ReturnType<typeof profileOf>;

export async function GET(req: Request) {
  return withTmaUser(req, async (user) => {
    const codes = new Set([...(await publicCountries()), ...user.target_countries]);
    const countries = [...codes]
      .map((code) => ({ code, name: countryName(code, user.language) || code }))
      .sort((a, b) => a.name.localeCompare(b.name, user.language));
    return json({ profile: profileOf(user), countries });
  });
}

/** Same rules as the site's profile form; language and e-mail are not changed here. */
export async function PUT(req: Request) {
  return withTmaUser(
    req,
    async (user) => {
      const body = await readJson(req);
      if (!body || typeof body !== "object") return fail("invalid", 400);
      const { language: _l, email: _e, ...rest } = body as Record<string, unknown>;
      void _l;
      void _e;
      const parsed = UserProfileUpdateSchema.safeParse(rest);
      if (!parsed.success) return fail("invalid", 400);
      const updated = await saveProfile(user, parsed.data);
      if (!updated) return fail("generic", 500);
      return json({ profile: profileOf(updated), me: meOf(updated, !!matchProfileOf(updated)) });
    },
    30,
  );
}
