import {
  generateFaceScan,
  metricNotesFor,
  toLooksProfile,
  type CreateScanInput,
  type FaceScanRecord,
  type MetricKey,
  type UserProfile,
} from "@pelican/shared";

function asRecord(
  value: Record<string, unknown> | undefined,
): Record<string, unknown> | null {
  return value ?? null;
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
      frontUri: input.payload.frontPhotoUrl ?? null,
      sideUri: input.payload.sidePhotoUrl ?? null,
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
    frontPhotoUrl: input.payload.frontPhotoUrl ?? null,
    sidePhotoUrl: input.payload.sidePhotoUrl ?? null,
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

export async function maybeVisionScore(input: {
  user: UserProfile;
  payload: CreateScanInput;
  previous: FaceScanRecord | null;
  scanIndex: number;
}): Promise<Omit<FaceScanRecord, "id" | "userId" | "createdAt">> {
  const fallback = scoreFaceScan(input);
  const apiKey = process.env.OPENAI_API_KEY ?? process.env.XAI_API_KEY;
  const photo = input.payload.frontPhotoUrl ?? input.payload.sidePhotoUrl;
  if (!apiKey || !photo || !/^https?:\/\//.test(photo)) {
    return fallback;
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
      return fallback;
    }
    const payload = (await readJson(response)) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = payload.choices?.[0]?.message?.content;
    if (!content) {
      return fallback;
    }
    const parsed = JSON.parse(content.replace(/```json|```/g, "").trim()) as Partial<
      Record<MetricKey, number>
    > & { faceShape?: FaceScanRecord["faceShape"] };
    const keys: MetricKey[] = ["jawline", "skin", "symmetry", "eyes", "hair", "harmony"];
    if (keys.some((key) => typeof parsed[key] !== "number")) {
      return fallback;
    }
    const scores = Object.fromEntries(
      keys.map((key) => [key, Math.max(1, Math.min(10, Number(parsed[key])))]),
    ) as Record<MetricKey, number>;
    const overall =
      Math.round(
        ((scores.jawline +
          scores.skin +
          scores.symmetry +
          scores.eyes +
          scores.hair +
          scores.harmony) /
          6) *
          10,
      ) / 10;
    const bottleneckKey = keys.reduce((lowest, key) =>
      scores[key] < scores[lowest] ? key : lowest,
    );
    return {
      ...fallback,
      ...scores,
      overallScore: overall,
      potentialScore: Math.min(9.6, Math.round((overall + 1.1) * 10) / 10),
      faceShape: parsed.faceShape ?? fallback.faceShape,
      topBottleneck: {
        ...fallback.topBottleneck,
        key: bottleneckKey,
      },
      metricNotes: metricNotesFor(scores),
      scoringMode: "vision",
    };
  } catch {
    return fallback;
  }
}
