import {
  FACE_SHAPE_LABELS,
  METRIC_LABELS,
  formatScore,
  groomingNotes,
  type CoachMessageRecord,
  type DebloatToday,
  type FaceScanRecord,
  type ProtocolChecklistItem,
  type UserProfile,
} from "@pelican/shared";
import { deepseekApiKey, deepseekChat } from "./deepseek.js";

export type CoachContext = {
  profile: UserProfile;
  scan: FaceScanRecord | null;
  debloat: DebloatToday | null;
  protocol: ProtocolChecklistItem[];
  history?: CoachMessageRecord[];
};

function ruleBasedReply(message: string, context: CoachContext): string {
  const text = message.toLowerCase();
  const scan = context.scan;
  const shape = scan ? FACE_SHAPE_LABELS[scan.faceShape] : "your face";
  const notes = scan ? groomingNotes(scan.faceShape) : null;
  const remaining = context.protocol.filter((item) => !item.completed).length;
  const bottleneck = scan
    ? `${scan.topBottleneck.title} — ${scan.topBottleneck.advice}`
    : "Finish a face scan so I can name the highest-ROI lever.";
  const calories = context.profile.dailyCalories;
  const protein = context.profile.proteinGrams;
  const water = context.debloat
    ? `${context.debloat.hydrationLiters.toFixed(1)}L of ${context.debloat.hydrationTargetLiters.toFixed(1)}L`
    : "your water target";

  if (text.includes("haircut") || text.includes("face shape")) {
    return notes
      ? `Your scan reads as ${shape}. ${notes.haircut} ${notes.beard}`
      : "Scan first, then I can match a cut to the detected face shape.";
  }
  if (text.includes("puffy") || text.includes("debloat") || text.includes("bloat")) {
    return `Puffiness is usually water, salt, and sleep. Today you are at ${water}, sodium ${context.debloat?.sodiumMg ?? 0} mg, status ${context.debloat?.status ?? "Needs water"}. Aim for 3.0L water and keep sodium under 2,000 mg.`;
  }
  if (text.includes("skin") || text.includes("skincare")) {
    const skinType = context.profile.skinType ?? "normal";
    return `Keep the stack short for ${skinType} skin. Finish the morning and night protocol items, and stay consistent for two weeks before judging texture.`;
  }
  if (text.includes("jaw")) {
    return `Jawline score is ${scan ? formatScore(scan.jawline) : "pending"}. Debloat first, then run chin tucks for 60 seconds. ${bottleneck}`;
  }
  if (text.includes("sleep") || text.includes("eye")) {
    return `Eye area score is ${scan ? formatScore(scan.eyes) : "pending"}. Protect 7–8 hours and use a cool compress after waking.`;
  }
  if (scan) {
    return `Overall ${formatScore(scan.overallScore)} with potential ${formatScore(scan.potentialScore)}. Face shape ${shape}. Lowest trait: ${METRIC_LABELS[scan.topBottleneck.key]}. ${bottleneck} ${remaining} protocol items left today.${calories ? ` Daily calories ${calories}` : ""}${protein ? `, protein ${protein}g` : ""}.`;
  }
  return `I can coach from your profile even before a rescan. Stay near ${calories ?? 2000} kcal and ${protein ?? 140}g protein, drink toward 3.0L, and keep the morning stack short.`;
}

function coachSystemPrompt(context: CoachContext): string {
  const scan = context.scan;
  return [
    "You are Pelican's looks coach. Be concise, practical, constructive, and non-shaming.",
    "Never comment on ethnicity, race, or caste. Do not invent medical diagnoses.",
    `Profile: sex ${context.profile.sex ?? "unspecified"}, goal ${context.profile.goal ?? "unspecified"}, skin ${context.profile.skinType ?? "unknown"} / ${context.profile.skinConcern ?? "none"}, face shape ${context.profile.faceShape ?? scan?.faceShape ?? "unknown"}.`,
    `Plan: ${context.profile.dailyCalories ?? "unknown"} kcal, protein ${context.profile.proteinGrams ?? "unknown"}g, carbs ${context.profile.carbGrams ?? "unknown"}g, fat ${context.profile.fatGrams ?? "unknown"}g.`,
    scan
      ? `Latest scan overall ${scan.overallScore} potential ${scan.potentialScore}. Jawline ${scan.jawline}, skin ${scan.skin}, symmetry ${scan.symmetry}, eyes ${scan.eyes}, hair ${scan.hair}, harmony ${scan.harmony}. Bottleneck: ${scan.topBottleneck.title}. ${scan.topBottleneck.advice}`
      : "No face scan yet.",
    context.debloat
      ? `Today debloat: ${context.debloat.status}, water ${context.debloat.hydrationLiters}/${context.debloat.hydrationTargetLiters}L, sodium ${context.debloat.sodiumMg}mg, calories ${context.debloat.calories}, protein ${context.debloat.proteinGrams}g.`
      : "No debloat log yet.",
    `Open protocol items: ${context.protocol.filter((item) => !item.completed).map((item) => item.title).join(", ") || "none"}.`,
  ].join(" ");
}

async function deepseekReply(
  message: string,
  context: CoachContext,
): Promise<string | null> {
  if (!deepseekApiKey()) {
    return null;
  }
  const history = (context.history ?? []).slice(-8).map((item) => ({
    role: item.role,
    content: item.content,
  }));
  return deepseekChat({
    timeoutMs: 15_000,
    temperature: 0.4,
    maxTokens: 700,
    messages: [
      { role: "system", content: coachSystemPrompt(context) },
      ...history,
      { role: "user", content: message },
    ],
  });
}

async function llmReply(message: string, context: CoachContext): Promise<string | null> {
  const openai = process.env.OPENAI_API_KEY;
  const xai = process.env.XAI_API_KEY;
  const apiKey = openai ?? xai;
  if (!apiKey) {
    return null;
  }

  const endpoint = openai
    ? "https://api.openai.com/v1/chat/completions"
    : "https://api.x.ai/v1/chat/completions";
  const model = openai ? "gpt-4o-mini" : "grok-2-latest";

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
        temperature: 0.4,
        messages: [
          { role: "system", content: coachSystemPrompt(context) },
          { role: "user", content: message },
        ],
      }),
    });
    clearTimeout(timeout);
    if (!response.ok) {
      return null;
    }
    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = payload.choices?.[0]?.message?.content?.trim();
    return content || null;
  } catch {
    return null;
  }
}

export async function generateCoachReply(
  message: string,
  context: CoachContext,
): Promise<string> {
  return (
    (await deepseekReply(message, context)) ??
    (await llmReply(message, context)) ??
    ruleBasedReply(message, context)
  );
}

export function generateLegacyCoachReply(input: {
  message: string;
  calories?: number | null;
  protein?: number | null;
  scan?: {
    overall?: number;
    potential?: number;
    faceShape?: string;
    bottleneckTitle?: string;
    bottleneckDetail?: string;
  } | null;
}): string {
  const scan = input.scan;
  return [
    input.message ? `On "${input.message}":` : "Looks coach:",
    typeof scan?.overall === "number" && typeof scan.potential === "number"
      ? `Score ${scan.overall.toFixed(1)} with potential ${scan.potential.toFixed(1)}.`
      : "Use the latest face scan as the baseline.",
    typeof scan?.faceShape === "string" ? `Face shape ${scan.faceShape}.` : "",
    typeof scan?.bottleneckTitle === "string"
      ? `${scan.bottleneckTitle}. ${typeof scan.bottleneckDetail === "string" ? scan.bottleneckDetail : ""}`
      : "Prioritize water, sleep, and the daily protocol.",
    input.calories ? `Stay near ${input.calories} kcal.` : "",
  ]
    .filter(Boolean)
    .join(" ");
}
