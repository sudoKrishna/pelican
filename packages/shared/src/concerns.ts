import { z } from "zod";

export const concernTypeSchema = z.enum([
  "acne",
  "dark_spots",
  "acne_scars",
  "dark_circles",
  "under_eye_puffiness",
  "oily_skin",
  "dry_skin",
  "redness",
  "uneven_tone",
  "blackheads",
  "thin_eyebrows",
  "uneven_eyebrows",
  "hairline_thinning",
  "dry_frizzy_hair",
  "dandruff_signs",
]);
export type ConcernType = z.infer<typeof concernTypeSchema>;

export const concernSeveritySchema = z.enum(["mild", "moderate", "severe"]);
export type ConcernSeverity = z.infer<typeof concernSeveritySchema>;

export const concernRegionSchema = z.enum([
  "forehead",
  "left_cheek",
  "right_cheek",
  "nose",
  "chin",
  "jaw",
  "under_eye_left",
  "under_eye_right",
  "brows",
  "hairline",
  "scalp",
]);
export type ConcernRegion = z.infer<typeof concernRegionSchema>;

export const concernBBoxSchema = z.object({
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
  w: z.number().min(0).max(1),
  h: z.number().min(0).max(1),
});
export type ConcernBBox = z.infer<typeof concernBBoxSchema>;

export const faceConcernSchema = z.object({
  type: concernTypeSchema,
  severity: concernSeveritySchema,
  confidence: z.number().min(0).max(1),
  region: concernRegionSchema,
  bbox: concernBBoxSchema.nullable().optional(),
  note: z.string().min(1),
});
export type FaceConcern = z.infer<typeof faceConcernSchema>;

export const CONCERN_TYPES = concernTypeSchema.options;
export const CONCERN_REGIONS = concernRegionSchema.options;

export const CONCERN_LABELS: Record<ConcernType, string> = {
  acne: "Acne",
  dark_spots: "Dark spots",
  acne_scars: "Acne scars",
  dark_circles: "Dark circles",
  under_eye_puffiness: "Under-eye puffiness",
  oily_skin: "Oily skin",
  dry_skin: "Dry skin",
  redness: "Redness",
  uneven_tone: "Uneven tone",
  blackheads: "Blackheads",
  thin_eyebrows: "Thin eyebrows",
  uneven_eyebrows: "Uneven eyebrows",
  hairline_thinning: "Hairline thinning",
  dry_frizzy_hair: "Dry or frizzy hair",
  dandruff_signs: "Dandruff signs",
};

export const REGION_LABELS: Record<ConcernRegion, string> = {
  forehead: "Forehead",
  left_cheek: "Left cheek",
  right_cheek: "Right cheek",
  nose: "Nose",
  chin: "Chin",
  jaw: "Jaw",
  under_eye_left: "Left under-eye",
  under_eye_right: "Right under-eye",
  brows: "Brows",
  hairline: "Hairline",
  scalp: "Scalp",
};

export const REGION_ANCHORS: Record<ConcernRegion, { x: number; y: number }> = {
  forehead: { x: 0.5, y: 0.24 },
  left_cheek: { x: 0.32, y: 0.5 },
  right_cheek: { x: 0.68, y: 0.5 },
  nose: { x: 0.5, y: 0.48 },
  chin: { x: 0.5, y: 0.74 },
  jaw: { x: 0.5, y: 0.66 },
  under_eye_left: { x: 0.38, y: 0.4 },
  under_eye_right: { x: 0.62, y: 0.4 },
  brows: { x: 0.5, y: 0.34 },
  hairline: { x: 0.5, y: 0.16 },
  scalp: { x: 0.5, y: 0.08 },
};

export const CONCERN_DISCLAIMER =
  "This is cosmetic guidance, not medical advice. See a dermatologist for severe, painful, or sudden changes.";

export function pillarForConcern(
  type: ConcernType,
): "skin" | "hair_grooming" | "jaw_neck" {
  if (
    type === "hairline_thinning" ||
    type === "dry_frizzy_hair" ||
    type === "dandruff_signs" ||
    type === "thin_eyebrows" ||
    type === "uneven_eyebrows"
  ) {
    return type === "thin_eyebrows" || type === "uneven_eyebrows"
      ? "jaw_neck"
      : "hair_grooming";
  }
  if (type === "dark_circles" || type === "under_eye_puffiness") {
    return "jaw_neck";
  }
  return "skin";
}

export function normalizeConcerns(value: unknown): FaceConcern[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const seen = new Set<string>();
  const concerns: FaceConcern[] = [];
  for (const item of value) {
    const parsed = faceConcernSchema.safeParse(item);
    if (!parsed.success) {
      continue;
    }
    const key = `${parsed.data.type}:${parsed.data.region}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    concerns.push({
      ...parsed.data,
      confidence: Math.round(parsed.data.confidence * 100) / 100,
      note: parsed.data.note.trim(),
      bbox: parsed.data.bbox ?? null,
    });
  }
  return concerns.slice(0, 8);
}
