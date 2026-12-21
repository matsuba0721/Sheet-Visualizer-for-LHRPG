export function featLimits(rank) {
  const cr = Number(rank);
  if (!Number.isInteger(cr) || cr < 1 || cr > 999) return null;
  return { combat: 6 + 2 * Math.min(cr - 1, 9) + Math.max(cr - 10, 0), general: cr };
}

export function featUsage(feats) {
  const usage = { combat: 0, general: 0 };
  for (const feat of feats) {
    if (!feat || typeof feat !== "object" || !["戦闘", "一般"].includes(feat.type) ||
        typeof feat.name !== "string" || !feat.name.trim() || feat.name.length > 100 ||
        !Number.isInteger(feat.rank) || feat.rank < 0 || feat.rank > 9999 ||
        !Number.isInteger(feat.maxRank) || feat.maxRank < 1 || feat.maxRank > 9999 || feat.rank > feat.maxRank ||
        !Number.isInteger(feat.modifier) || feat.modifier < 0 || feat.modifier > 9999 ||
        ["jobType", "timing", "roll", "target", "range", "cost", "limit", "tags", "effect", "explain", "description"]
          .some((key) => feat[key] !== undefined && (typeof feat[key] !== "string" || feat[key].length > 20000))) return null;
    usage[feat.type === "戦闘" ? "combat" : "general"] += feat.rank;
  }
  return usage;
}
