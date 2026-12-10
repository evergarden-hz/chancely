import type { MatchProfile } from "./matching";
import type { AppUser } from "./types";

/** Matching needs at least the grade; everything else is optional. */
export function matchProfileOf(user: AppUser | null): MatchProfile | null {
  if (!user || user.grade === null) return null;
  return {
    grade: user.grade,
    interests: user.interests,
    goals: user.goals,
    target_countries: user.target_countries,
    budget_preference: user.budget_preference,
    english_level: user.english_level,
  };
}
