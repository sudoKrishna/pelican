import type { ConcernSeverity, FaceConcern } from "./concerns.js";

export type ConcernChange = "better" | "same" | "worse" | "new" | "gone";

export type ConcernTrend = {
  type: FaceConcern["type"];
  region: FaceConcern["region"];
  change: ConcernChange;
  previous: ConcernSeverity | null;
  current: ConcernSeverity | null;
};

const RANK: Record<ConcernSeverity, number> = {
  mild: 1,
  moderate: 2,
  severe: 3,
};

function keyOf(concern: Pick<FaceConcern, "type" | "region">): string {
  return `${concern.type}:${concern.region}`;
}

export function compareConcerns(
  previous: FaceConcern[],
  current: FaceConcern[],
): ConcernTrend[] {
  const before = new Map(previous.map((item) => [keyOf(item), item]));
  const after = new Map(current.map((item) => [keyOf(item), item]));
  const keys = new Set([...before.keys(), ...after.keys()]);
  const trends: ConcernTrend[] = [];

  for (const key of keys) {
    const prev = before.get(key);
    const next = after.get(key);
    if (prev && next) {
      const delta = RANK[next.severity] - RANK[prev.severity];
      trends.push({
        type: next.type,
        region: next.region,
        change: delta < 0 ? "better" : delta > 0 ? "worse" : "same",
        previous: prev.severity,
        current: next.severity,
      });
    } else if (next) {
      trends.push({
        type: next.type,
        region: next.region,
        change: "new",
        previous: null,
        current: next.severity,
      });
    } else if (prev) {
      trends.push({
        type: prev.type,
        region: prev.region,
        change: "gone",
        previous: prev.severity,
        current: null,
      });
    }
  }

  return trends;
}
