import {
  faceShapeSchema,
  generateFaceScan,
  metricKeySchema,
  metricNotesFor,
  normalizeConcerns,
  toLooksProfile,
  type CreateScanInput,
  type FaceScanRecord,
  type MetricKey,
  type UserProfile,
} from "@pelican/shared";
import { z } from "zod";
import {
  deepseekApiKey,
  deepseekJson,
  persistablePhotoUrl,
  toImageDataUrl,
} from "./deepseek.js";

const METRIC_KEYS: MetricKey[] = [
  "jawline",
  "skin",
  "symmetry",
  "eyes",
  "hair",
  "harmony",
];

const visionScanSchema = z.object({
  overall: z.number().optional(),
  potential: z.number().optional(),
  jawline: z.number(),
  skin: z.number(),
  symmetry: z.number(),
  eyes: z.number(),
  hair: z.number(),
  harmony: z.number(),
  faceShape: z.string(),
  bottleneckKey: z.string().optional(),
  bottleneckTitle: z.string().optional(),
  bottleneckAdvice: z.string().optional(),
  bottleneckDetail: z.string().optional(),
  notes: z
    .record(
      z.string(),
      z.object({
        note: z.string().optional(),
        guidance: z.string().optional(),
      }),
    )
    .optional(),
  jawlineNote: z.string().optional(),
  skinNote: z.string().optional(),
  symmetryNote: z.string().optional(),
  eyesNote: z.string().optional(),
  hairNote: z.string().optional(),
  harmonyNote: z.string().optional(),
  concerns: z.array(z.unknown()).optional(),
});

function asRecord(
  value: Record<string, unknown> | undefined,
): Record<string, unknown> | null {
  return value ?? null;
}

function clampScore(value: number): number {
  return Math.round(Math.max(0, Math.min(10, value)) * 10) / 10;
}

function photoSources(payload: CreateScanInput): string[] {
  return [
    payload.frontPhotoBase64,
    payload.sidePhotoBase64,
    payload.frontPhotoUrl,
    payload.sidePhotoUrl,
  ]
    .map((value) => (value ? toImageDataUrl(value) : null))
    .filter((value): value is string => Boolean(value));
}

export function scoreFaceScan(input: {
  user: UserProfile;
  payload: CreateScanInput;
  previous: FaceScanRecord | null;
  scanIndex: number;
  now?: Date;
}): Omit<FaceScanRecord, "id" | "userId" | "createdAt"> {
  const looks = toLooksProfile(input.user);
  const generated = generateFaceScan(
    looks,
    {
      frontUri: persistablePhotoUrl(input.payload.frontPhotoUrl) ?? null,
      sideUri: persistablePhotoUrl(input.payload.sidePhotoUrl) ?? null,
      source: input.payload.source ?? "guided",
      previous: input.previous
        ? {
            overall: input.previous.overallScore,
            potential: input.previous.potentialScore,
            jawline: input.previous.jawline,
            skin: input.previous.skin,
            symmetry: input.previous.symmetry,
            eyes: input.previous.eyes,
            hair: input.previous.hair,
            harmony: input.previous.harmony,
            faceShape: input.previous.faceShape,
            bottleneckKey: input.previous.topBottleneck.key,
            bottleneckTitle: input.previous.topBottleneck.title,
            bottleneckDetail: input.previous.topBottleneck.advice,
            scannedAt: input.previous.scannedAt,
            source: (input.previous.source as "camera" | "library" | "guided") ?? "guided",
            frontUri: input.previous.frontPhotoUrl,
            sideUri: input.previous.sidePhotoUrl,
          }
        : null,
      scanIndex: input.scanIndex,
    },
    input.now ?? new Date(),
  );

  const scores: Record<MetricKey, number> = {
    jawline: generated.jawline,
    skin: generated.skin,
    symmetry: generated.symmetry,
    eyes: generated.eyes,
    hair: generated.hair,
    harmony: generated.harmony,
  };

  return {
    frontPhotoUrl: persistablePhotoUrl(
      input.payload.frontPhotoUrl ?? input.payload.frontPhotoBase64,
    ),
    sidePhotoUrl: persistablePhotoUrl(
      input.payload.sidePhotoUrl ?? input.payload.sidePhotoBase64,
    ),
    frontMeta: asRecord(input.payload.frontMeta),
    sideMeta: asRecord(input.payload.sideMeta),
    overallScore: generated.overall,
    potentialScore: generated.potential,
    jawline: generated.jawline,
    skin: generated.skin,
    symmetry: generated.symmetry,
    eyes: generated.eyes,
    hair: generated.hair,
    harmony: generated.harmony,
    topBottleneck: {
      key: generated.bottleneckKey,
      title: generated.bottleneckTitle,
      advice: generated.bottleneckDetail,
    },
    faceShape: input.payload.faceShape ?? generated.faceShape,
    metricNotes: metricNotesFor(scores),
    source: generated.source,
    scoringMode: "deterministic",
    concerns: [],
    scannedAt: generated.scannedAt,
  };
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function applyVisionScores(
  fallback: Omit<FaceScanRecord, "id" | "userId" | "createdAt">,
  parsed: z.infer<typeof visionScanSchema>,
): Omit<FaceScanRecord, "id" | "userId" | "createdAt"> | null {
  const scores = {
    jawline: clampScore(parsed.jawline),
    skin: clampScore(parsed.skin),
    symmetry: clampScore(parsed.symmetry),
    eyes: clampScore(parsed.eyes),
    hair: clampScore(parsed.hair),
    harmony: clampScore(parsed.harmony),
  };
  const overall =
    parsed.overall != null
      ? clampScore(parsed.overall)
      : Math.round(
          ((scores.jawline +
            scores.skin +
            scores.symmetry +
            scores.eyes +
            scores.hair +
            scores.harmony) /
            6) *
            10,
        ) / 10;
  const potential =
    parsed.potential != null
      ? clampScore(parsed.potential)
      : Math.min(10, Math.round((overall + 1.1) * 10) / 10);
  const faceShape = faceShapeSchema.safeParse(parsed.faceShape);
  const bottleneckKeyParsed = metricKeySchema.safeParse(parsed.bottleneckKey);
  const bottleneckKey = bottleneckKeyParsed.success
    ? bottleneckKeyParsed.data
    : METRIC_KEYS.reduce((lowest, key) =>
        scores[key] < scores[lowest] ? key : lowest,
      );
  const notes = metricNotesFor(scores);
  for (const key of METRIC_KEYS) {
    const fromMap = parsed.notes?.[key];
    const flat = parsed[`${key}Note` as keyof typeof parsed];
    notes[key] = {
      note:
        fromMap?.note?.trim() ||
        (typeof flat === "string" ? flat : notes[key].note),
      guidance: fromMap?.guidance?.trim() || notes[key].guidance,
    };
  }

  return {
    ...fallback,
    ...scores,
    overallScore: overall,
    potentialScore: potential,
    faceShape: faceShape.success ? faceShape.data : fallback.faceShape,
    topBottleneck: {
      key: bottleneckKey,
      title: parsed.bottleneckTitle?.trim() || fallback.topBottleneck.title,
      advice:
        parsed.bottleneckAdvice?.trim() ||
        parsed.bottleneckDetail?.trim() ||
        fallback.topBottleneck.advice,
    },
    metricNotes: notes,
    scoringMode: "vision",
    concerns: normalizeConcerns(parsed.concerns),
  };
}

async function deepseekVisionScore(input: {
  payload: CreateScanInput;
  fallback: Omit<FaceScanRecord, "id" | "userId" | "createdAt">;
}): Promise<Omit<FaceScanRecord, "id" | "userId" | "createdAt"> | null> {
  if (!deepseekApiKey()) {
    console.info("[scan] concerns source=fallback reason=no-key");
    return null;
  }
  const photos = photoSources(input.payload);
  if (photos.length === 0) {
    console.info("[scan] concerns source=none reason=no-photo");
    return null;
  }

  const raw = await deepseekJson({
    timeoutMs: 30_000,
    temperature: 0.2,
    maxTokens: 2200,
    messages: [
      {
        role: "system",
        content: [
          "You are Pelican's face-scan coach. Score visible traits only.",
          "Be constructive and non-shaming. Never comment on ethnicity, race, caste, or skin color as identity.",
          "Use a 0-10 scale with one decimal. Reply with JSON only in this shape:",
          '{"overall":7.2,"potential":8.3,"jawline":6.8,"skin":7.1,"symmetry":7.4,"eyes":6.9,"hair":7.0,"harmony":7.2,"faceShape":"oval","bottleneckKey":"jawline","bottleneckTitle":"Reduce morning puffiness","bottleneckAdvice":"Hit 3.0L water and keep sodium modest.","notes":{"jawline":{"note":"...","guidance":"..."},"skin":{"note":"...","guidance":"..."},"symmetry":{"note":"...","guidance":"..."},"eyes":{"note":"...","guidance":"..."},"hair":{"note":"...","guidance":"..."},"harmony":{"note":"...","guidance":"..."}}}',
          "faceShape must be one of oval, square, round, heart, oblong, diamond.",
          "bottleneckKey must be one of jawline, skin, symmetry, eyes, hair, harmony.",
          "Also include concerns: an array of visible skin, face, and hair findings only.",
          "Each concern: {type, severity, confidence, region, bbox, note}.",
          "type must be one of acne, dark_spots, acne_scars, dark_circles, under_eye_puffiness, oily_skin, dry_skin, redness, uneven_tone, blackheads, thin_eyebrows, uneven_eyebrows, hairline_thinning, dry_frizzy_hair, dandruff_signs.",
          "severity is mild, moderate, or severe. confidence is 0 to 1.",
          "region must be one of forehead, left_cheek, right_cheek, nose, chin, jaw, under_eye_left, under_eye_right, brows, hairline, scalp.",
          "bbox is optional normalized {x,y,w,h} on the front photo, values 0 to 1.",
          "Only report what is visible. If a concern cannot be judged from the photo, omit it. Never diagnose medical conditions. If nothing is clearly visible, return concerns: [].",
        ].join(" "),
      },
      {
        role: "user",
        content: [
          {
            type: "text",
            text: "Score the front photo and, if present, the side profile. Return JSON only.",
          },
          ...photos.map((url) => ({
            type: "image_url" as const,
            image_url: { url, detail: "high" as const },
          })),
        ],
      },
    ],
  });

  const parsed = visionScanSchema.safeParse(raw);
  if (!parsed.success) {
    console.info("[scan] concerns source=fallback reason=invalid-json");
    return null;
  }
  const scored = applyVisionScores(input.fallback, parsed.data);
  console.info(
    `[scan] concerns source=ai count=${scored?.concerns.length ?? 0}`,
  );
  return scored;
}

async function legacyVisionScore(input: {
  payload: CreateScanInput;
  fallback: Omit<FaceScanRecord, "id" | "userId" | "createdAt">;
}): Promise<Omit<FaceScanRecord, "id" | "userId" | "createdAt"> | null> {
  const apiKey = process.env.OPENAI_API_KEY ?? process.env.XAI_API_KEY;
  const photo = input.payload.frontPhotoUrl ?? input.payload.sidePhotoUrl;
  if (!apiKey || !photo || !/^https?:\/\//.test(photo)) {
    return null;
  }

  const endpoint = process.env.OPENAI_API_KEY
    ? "https://api.openai.com/v1/chat/completions"
    : "https://api.x.ai/v1/chat/completions";
  const model = process.env.OPENAI_API_KEY ? "gpt-4o-mini" : "grok-2-vision-latest";

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const response = await fetch(endpoint, {
      method: "POST",
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        messages: [
          {
            role: "user",
            content: [
              {
                type: "text",
                text: "Score this face from 1-10 for jawline, skin, symmetry, eyes, hair, and harmony. Reply with JSON only: {jawline,skin,symmetry,eyes,hair,harmony,faceShape}.",
              },
              { type: "image_url", image_url: { url: photo } },
            ],
          },
        ],
      }),
    });
    clearTimeout(timeout);
    if (!response.ok) {
      return null;
    }
    const payload = (await readJson(response)) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = payload.choices?.[0]?.message?.content;
    if (!content) {
      return null;
    }
    const parsed = visionScanSchema
      .partial()
      .required({
        jawline: true,
        skin: true,
        symmetry: true,
        eyes: true,
        hair: true,
        harmony: true,
      })
      .safeParse(JSON.parse(content.replace(/```json|```/g, "").trim()));
    if (!parsed.success) {
      return null;
    }
    return applyVisionScores(input.fallback, {
      ...parsed.data,
      faceShape: parsed.data.faceShape ?? input.fallback.faceShape,
    });
  } catch {
    return null;
  }
}

export async function maybeVisionScore(input: {
  user: UserProfile;
  payload: CreateScanInput;
  previous: FaceScanRecord | null;
  scanIndex: number;
}): Promise<Omit<FaceScanRecord, "id" | "userId" | "createdAt">> {
  const fallback = scoreFaceScan(input);
  const deepseek = await deepseekVisionScore({
    payload: input.payload,
    fallback,
  });
  if (deepseek) {
    return deepseek;
  }
  const legacy = await legacyVisionScore({
    payload: input.payload,
    fallback,
  });
  return legacy ?? fallback;
}
