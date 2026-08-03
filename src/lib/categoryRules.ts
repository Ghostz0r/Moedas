export const MATCH_TYPES = ["contains", "starts_with", "equals"] as const;
export type MatchType = (typeof MATCH_TYPES)[number];

export const MATCH_TYPE_LABELS: Record<MatchType, string> = {
  contains: "contém",
  starts_with: "começa por",
  equals: "é igual a",
};

export type CategoryRule = {
  pattern: string;
  matchType: MatchType;
  categoryId: string;
};

// First rule in list order that matches wins — callers control priority via
// query order (rules are applied in the order they're fetched).
export function matchCategoryRule(description: string | null, rules: CategoryRule[]): string | null {
  const text = (description ?? "").trim().toLowerCase();
  if (!text) return null;

  for (const rule of rules) {
    const pattern = rule.pattern.trim().toLowerCase();
    if (!pattern) continue;
    const isMatch =
      rule.matchType === "starts_with"
        ? text.startsWith(pattern)
        : rule.matchType === "equals"
          ? text === pattern
          : text.includes(pattern);
    if (isMatch) return rule.categoryId;
  }
  return null;
}
