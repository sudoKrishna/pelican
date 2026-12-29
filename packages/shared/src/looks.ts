import { z } from "zod";
import { faceConcernSchema } from "./concerns.js";

export const focusAreaSchema = z.enum([
  "jawline",
  "skin",
  "eyes",
  "hair",
  "posture",
  "leanness",
]);
export type FocusArea = z.infer<typeof focusAreaSchema>;

export const skinTypeSchema = z.enum(["oily", "dry", "combination", "normal"]);
export type SkinType = z.infer<typeof skinTypeSchema>;

export const skinConcernSchema = z.enum([
  "acne",
  "puffiness",
  "dark-circles",
  "texture",
  "dullness",
]);
export type SkinConcern = z.infer<typeof skinConcernSchema>;

export const sleepBandSchema = z.enum(["lt6", "6-7", "7-8", "8+"]);
export type SleepBand = z.infer<typeof sleepBandSchema>;

export const waterBandSchema = z.enum(["lt1.5", "1.5-2.5", "2.5-3.5", "3.5+"]);
export type WaterBand = z.infer<typeof waterBandSchema>;

export const faceShapeSchema = z.enum([
  "oval",
  "square",
  "round",
  "heart",
  "oblong",
  "diamond",
]);
export type FaceShape = z.infer<typeof faceShapeSchema>;

export const metricKeySchema = z.enum([
  "jawline",
  "skin",
  "symmetry",
  "eyes",
  "hair",
  "harmony",
]);
export type MetricKey = z.infer<typeof metricKeySchema>;

export const faceScanSchema = z.object({
  overall: z.number().min(1).max(10),
  potential: z.number().min(1).max(10),
  jawline: z.number().min(1).max(10),
  skin: z.number().min(1).max(10),
  symmetry: z.number().min(1).max(10),
  eyes: z.number().min(1).max(10),
  hair: z.number().min(1).max(10),
  harmony: z.number().min(1).max(10),
  faceShape: faceShapeSchema,
  bottleneckKey: metricKeySchema,
  bottleneckTitle: z.string(),
  bottleneckDetail: z.string(),
  scannedAt: z.string(),
  source: z.enum(["camera", "library", "guided"]),
  frontUri: z.string().nullable(),
  sideUri: z.string().nullable(),
  id: z.string().optional(),
  concerns: z.array(faceConcernSchema).optional(),
  scoringMode: z.enum(["deterministic", "vision"]).optional(),
});
export type FaceScanResult = z.infer<typeof faceScanSchema>;

export const FACE_SHAPES: FaceShape[] = [
  "oval",
  "square",
  "round",
  "heart",
  "oblong",
  "diamond",
];

export const METRIC_KEYS: MetricKey[] = [
  "jawline",
  "skin",
  "symmetry",
  "eyes",
  "hair",
  "harmony",
];

export const FOCUS_AREA_LABELS: Record<FocusArea, string> = {
  jawline: "Jawline & facial definition",
  skin: "Clear skin & texture",
  eyes: "Eye area & dark circles",
  hair: "Hair & grooming",
  posture: "Posture & neck",
  leanness: "Lean physique / debloat",
};

export const FACE_SHAPE_LABELS: Record<FaceShape, string> = {
  oval: "Oval",
  square: "Square",
  round: "Round",
  heart: "Heart",
  oblong: "Oblong",
  diamond: "Diamond",
};

export const METRIC_LABELS: Record<MetricKey, string> = {
  jawline: "Jawline",
  skin: "Skin",
  symmetry: "Symmetry",
  eyes: "Eyes",
  hair: "Hair",
  harmony: "Harmony",
};

function clampScore(value: number): number {
  return Math.round(Math.max(4.4, Math.min(9.3, value)) * 10) / 10;
}

function hashUnit(input: string): number {
  let hash = 2166136261;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) / 2 ** 32;
}

function jitter(seed: number, offset: number): number {
  const mixed = (seed * 17.13 + offset * 0.37) % 1;
  return mixed * 0.7 - 0.35;
}

function sleepAdjust(band: SleepBand | null): number {
  if (band === "8+") return 0.45;
  if (band === "7-8") return 0.25;
  if (band === "6-7") return -0.15;
  if (band === "lt6") return -0.55;
  return 0;
}

function waterAdjust(band: WaterBand | null): number {
  if (band === "3.5+") return 0.35;
  if (band === "2.5-3.5") return 0.15;
  if (band === "1.5-2.5") return -0.2;
  if (band === "lt1.5") return -0.5;
  return 0;
}

function pickFaceShape(answers: LooksProfile, seed: number): FaceShape {
  const sex = answers.sex ?? "female";
  const index = Math.floor(seed * FACE_SHAPES.length);
  const fallback = FACE_SHAPES[index] ?? "oval";
  if (sex === "male" && (fallback === "heart" || fallback === "diamond")) {
    return seed > 0.5 ? "square" : "oblong";
  }
  if (sex === "female" && fallback === "square" && seed < 0.35) {
    return "heart";
  }
  return fallback;
}

export type LooksProfile = {
  sex: "male" | "female" | "other" | null;
  birthDate: string;
  goal: "lose" | "maintain" | "gain" | null;
  workouts: "0-2" | "3-5" | "6+" | null;
  focusAreas: FocusArea[];
  skinType: SkinType | null;
  skinConcern: SkinConcern | null;
  sleepBand: SleepBand | null;
  waterBand: WaterBand | null;
};

export function bottleneckCopy(
  key: MetricKey,
  answers: LooksProfile,
): { title: string; detail: string } {
  const lowWater =
    answers.waterBand === "lt1.5" || answers.waterBand === "1.5-2.5";
  const puffy =
    answers.skinConcern === "puffiness" ||
    answers.focusAreas.includes("leanness") ||
    lowWater;

  if (puffy && (key === "jawline" || key === "eyes" || key === "harmony")) {
    return {
      title: "Reduce morning puffiness",
      detail: "Hit 3.0L water and keep sodium under 2,000 mg.",
    };
  }

  switch (key) {
    case "jawline":
      return {
        title: "Sharpen jawline definition",
        detail: "Run the 3-minute chin-tuck drill and keep dinner sodium modest.",
      };
    case "skin":
      return {
        title: "Calm skin texture",
        detail: "Lock a 3-step stack matched to your skin type, morning and night.",
      };
    case "eyes":
      return {
        title: "Lift the eye area",
        detail: "Protect 7–8 hours of sleep and use a cool compress after waking.",
      };
    case "hair":
      return {
        title: "Tighten hair and grooming",
        detail: "Shape the cut to your face and keep the hairline and brows clean.",
      };
    case "symmetry":
      return {
        title: "Balance facial symmetry",
        detail: "Hold wall posture daily and chew evenly on both sides.",
      };
    default:
      return {
        title: "Bring the features into balance",
        detail: "Work the lowest score first, then keep the rest of the stack consistent.",
      };
  }
}

export function generateFaceScan(
  answers: LooksProfile,
  input: {
    frontUri?: string | null;
    sideUri?: string | null;
    source?: FaceScanResult["source"];
    previous?: FaceScanResult | null;
    scanIndex?: number;
  } = {},
  now = new Date(),
): FaceScanResult {
  const source = input.source ?? "guided";
  const seed = hashUnit(
    `${input.frontUri ?? "front"}|${input.sideUri ?? "side"}|${answers.sex ?? "x"}|${answers.birthDate}|${answers.skinType ?? "n"}|${source}`,
  );
  const sleep = sleepAdjust(answers.sleepBand);
  const water = waterAdjust(answers.waterBand);
  const photoBonus = source === "guided" ? 0 : 0.12;
  const progress = Math.min(0.45, (input.scanIndex ?? 0) * 0.08);

  let jawline = 6.9 + photoBonus + progress + jitter(seed, 1);
  let skin = 7.1 + sleep * 0.4 + photoBonus + progress + jitter(seed, 2);
  let symmetry = 7.3 + photoBonus + progress * 0.6 + jitter(seed, 3);
  let eyes = 7.0 + sleep + water * 0.4 + photoBonus + progress + jitter(seed, 4);
  let hair = 7.2 + photoBonus + progress * 0.5 + jitter(seed, 5);
  let harmony = 7.1 + photoBonus + progress + jitter(seed, 6);

  if (answers.skinConcern === "acne") skin -= 0.85;
  if (answers.skinConcern === "texture") skin -= 0.45;
  if (answers.skinConcern === "dullness") skin -= 0.35;
  if (answers.skinConcern === "puffiness") {
    jawline -= 0.35;
    eyes -= 0.25;
    harmony -= 0.2;
  }
  if (answers.skinConcern === "dark-circles") eyes -= 0.8;
  if (answers.skinType === "oily") skin -= 0.15;
  if (answers.skinType === "dry") skin -= 0.2;
  if (answers.focusAreas.includes("jawline")) jawline -= 0.25;
  if (answers.focusAreas.includes("hair")) hair -= 0.2;
  if (answers.focusAreas.includes("posture")) symmetry -= 0.15;
  if (answers.goal === "lose") jawline += 0.15;
  if (answers.workouts === "6+") {
    jawline += 0.15;
    harmony += 0.1;
  }
  jawline += water * 0.35;
  harmony += (sleep + water) * 0.2;

  if (input.previous) {
    jawline = (jawline + input.previous.jawline) / 2 + 0.08;
    skin = (skin + input.previous.skin) / 2 + 0.08;
    symmetry = (symmetry + input.previous.symmetry) / 2 + 0.05;
    eyes = (eyes + input.previous.eyes) / 2 + 0.08;
    hair = (hair + input.previous.hair) / 2 + 0.05;
    harmony = (harmony + input.previous.harmony) / 2 + 0.06;
  }

  const scores = {
    jawline: clampScore(jawline),
    skin: clampScore(skin),
    symmetry: clampScore(symmetry),
    eyes: clampScore(eyes),
    hair: clampScore(hair),
    harmony: clampScore(harmony),
  };
  const overall = clampScore(
    (scores.jawline +
      scores.skin +
      scores.symmetry +
      scores.eyes +
      scores.hair +
      scores.harmony) /
      6,
  );
  const potential = clampScore(Math.min(9.6, overall + 1.05 + (sleep > 0 ? 0.1 : 0)));
  const bottleneckKey = METRIC_KEYS.reduce((lowest, key) =>
    scores[key] < scores[lowest] ? key : lowest,
  );
  const copy = bottleneckCopy(bottleneckKey, answers);

  return {
    overall,
    potential,
    ...scores,
    faceShape: pickFaceShape(answers, seed),
    bottleneckKey,
    bottleneckTitle: copy.title,
    bottleneckDetail: copy.detail,
    scannedAt: now.toISOString(),
    source,
    frontUri: input.frontUri ?? null,
    sideUri: input.sideUri ?? null,
  };
}

export function groomingNotes(shape: FaceShape): {
  haircut: string;
  beard: string;
  brows: string;
} {
  switch (shape) {
    case "square":
      return {
        haircut: "Keep the sides tight and leave a little height so the jaw stays the hero.",
        beard: "A short boxed beard follows the jaw without adding extra width.",
        brows: "Straight, slightly thick brows match the square structure.",
      };
    case "round":
      return {
        haircut: "Add height on top and keep the sides close to lengthen the face.",
        beard: "A tapered beard with a slightly longer chin creates angles.",
        brows: "A gentle arch lifts the mid-face and reduces softness.",
      };
    case "heart":
      return {
        haircut: "Keep volume moderate on top and add weight around the jaw.",
        beard: "Light stubble or a fuller chin balances a wider forehead.",
        brows: "Soft, natural brows keep the upper face from looking sharp.",
      };
    case "oblong":
      return {
        haircut: "Avoid extra height. A textured crop or side part keeps proportions calm.",
        beard: "A fuller beard shortens the look of a long face.",
        brows: "Horizontal brows keep the face from reading even longer.",
      };
    case "diamond":
      return {
        haircut: "Add width at the forehead and jaw with a fringe or textured crop.",
        beard: "Chin-focused stubble balances prominent cheekbones.",
        brows: "Keep brows even; a strong peak can over-emphasize the cheeks.",
      };
    default:
      return {
        haircut: "Most cuts work. A clean taper with natural texture keeps the oval balanced.",
        beard: "Short stubble or a light boxed beard is enough definition.",
        brows: "Follow your natural brow line and keep the tails tidy.",
      };
  }
}

export function metricNote(key: MetricKey, score: number): string {
  const band = score >= 8 ? "strong" : score >= 6.8 ? "steady" : "open";
  const notes: Record<MetricKey, Record<typeof band, string>> = {
    jawline: {
      strong: "The jaw reads defined in both front and profile.",
      steady: "Definition is present, with room to sharpen the angle.",
      open: "Softness or puffiness is muting the jawline right now.",
    },
    skin: {
      strong: "Texture looks even and the complexion is calm.",
      steady: "Skin is workable; consistency will lift clarity.",
      open: "Texture, dullness, or congestion is the main drag.",
    },
    symmetry: {
      strong: "Left and right features sit in a clean balance.",
      steady: "Minor asymmetry is normal and still photogenic.",
      open: "Posture, chewing, or lighting is exaggerating imbalance.",
    },
    eyes: {
      strong: "The eye area looks rested and open.",
      steady: "Eyes are clear, with a little room on darkness or puffiness.",
      open: "Sleep, salt, or fluid is showing up under the eyes.",
    },
    hair: {
      strong: "Hair and grooming frame the face cleanly.",
      steady: "The cut is fine; edges and density can still improve.",
      open: "Shape, hairline, or grooming is competing with the face.",
    },
    harmony: {
      strong: "Features sit together without one trait dominating.",
      steady: "The face is balanced; one lever will raise the whole read.",
      open: "A single bottleneck is pulling overall harmony down.",
    },
  };
  return notes[key][band];
}

export function metricGuidance(key: MetricKey): string {
  switch (key) {
    case "jawline":
      return "Debloat first, then train the jaw and neck. Chin tucks, nasal breathing, and lower evening sodium move this score fastest.";
    case "skin":
      return "A cleanser, treatment, and moisturizer matched to skin type beat a long routine. Sleep and SPF keep the gains.";
    case "symmetry":
      return "Daily wall posture, even chewing, and consistent photo lighting make symmetry easier to read and improve.";
    case "eyes":
      return "Sleep duration, morning water, and a cool compress reduce dark circles and under-eye puffiness.";
    case "hair":
      return "Cut to the face shape, keep the neckline clean, and treat the scalp like skin.";
    default:
      return "Harmony rises when the lowest trait improves. Stay with the weekly bottleneck instead of chasing every score.";
  }
}

export function waterTargetMl(band: WaterBand | null): number {
  if (band === "3.5+") return 3500;
  if (band === "2.5-3.5") return 3000;
  if (band === "1.5-2.5") return 3000;
  return 3000;
}

export function formatScore(value: number): string {
  return value.toFixed(1);
}
