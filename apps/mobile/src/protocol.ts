import {
  FACE_SHAPE_LABELS,
  METRIC_LABELS,
  formatScore,
  groomingNotes,
  type CustomPlan,
  type FaceScanResult,
  type FocusArea,
  type OnboardingAnswers,
  type SkinType,
} from "@pelican/shared";

export type ChecklistSlot = "morning" | "daytime" | "night";

export type ChecklistItem = {
  id: string;
  slot: ChecklistSlot;
  title: string;
  detail: string;
  drillId?: DrillId;
};

export type DrillId = "chin-tucks" | "wall-posture" | "lymphatic";

export type Drill = {
  id: DrillId;
  title: string;
  seconds: number;
  cue: string;
  checklistId: string;
};

export type ProtocolPillar =
  | "skin"
  | "jaw"
  | "hair"
  | "posture"
  | "leanness";

export type ProtocolItem = {
  id: string;
  pillar: ProtocolPillar;
  day: number;
  title: string;
  detail: string;
  drillId?: DrillId;
};

export const DRILLS: Drill[] = [
  {
    id: "chin-tucks",
    title: "Chin Tucks",
    seconds: 60,
    cue: "Glide the chin straight back, keep the jaw soft, breathe through the nose.",
    checklistId: "night-jaw",
  },
  {
    id: "wall-posture",
    title: "Wall Posture Hold",
    seconds: 90,
    cue: "Heels, hips, shoulders, and head on the wall. Ribs down, neck long.",
    checklistId: "day-posture",
  },
  {
    id: "lymphatic",
    title: "Morning Lymphatic De-Puff",
    seconds: 120,
    cue: "Light strokes from the center of the face out toward the ears and down the neck.",
    checklistId: "morning-depuff",
  },
];

export const PILLARS: { id: ProtocolPillar; label: string }[] = [
  { id: "skin", label: "Skin" },
  { id: "jaw", label: "Jaw & Neck" },
  { id: "hair", label: "Hair & Grooming" },
  { id: "posture", label: "Posture" },
  { id: "leanness", label: "Leanness / Debloat" },
];

function skinStack(skinType: SkinType | null): { am: string; pm: string } {
  if (skinType === "oily") {
    return {
      am: "Gel cleanser, niacinamide, light moisturizer, SPF.",
      pm: "Gel cleanser, BHA or retinoid, oil-free moisturizer.",
    };
  }
  if (skinType === "dry") {
    return {
      am: "Cream cleanser, hydrating serum, rich moisturizer, SPF.",
      pm: "Cream cleanser, barrier cream, optional facial oil.",
    };
  }
  if (skinType === "combination") {
    return {
      am: "Gentle cleanser, light moisturizer on dry zones, SPF.",
      pm: "Gentle cleanser, targeted treatment on the T-zone, moisturizer.",
    };
  }
  return {
    am: "Gentle cleanser, moisturizer, SPF.",
    pm: "Gentle cleanser, moisturizer, optional retinoid.",
  };
}

export function buildDailyChecklist(
  answers: OnboardingAnswers,
): ChecklistItem[] {
  const stack = skinStack(answers.skinType);
  const focuses = new Set<FocusArea>(answers.focusAreas);
  const items: ChecklistItem[] = [
    {
      id: "morning-water",
      slot: "morning",
      title: "500 ml water on waking",
      detail: "Start the debloat before coffee or a salty breakfast.",
    },
    {
      id: "morning-depuff",
      slot: "morning",
      title: "Lymphatic de-puff · 2 min",
      detail: "Clear overnight fluid from the jaw and under-eyes.",
      drillId: "lymphatic",
    },
    {
      id: "morning-skin",
      slot: "morning",
      title: "Morning skincare stack",
      detail: stack.am,
    },
    {
      id: "day-water",
      slot: "daytime",
      title: "Hit the 3.0L water target",
      detail: "Keep sipping so afternoon puffiness does not settle in.",
    },
    {
      id: "day-sodium",
      slot: "daytime",
      title: "Keep sodium under 2,000 mg",
      detail: "Restaurant salt is the fastest way to lose jaw definition.",
    },
    {
      id: "day-posture",
      slot: "daytime",
      title: "Wall posture hold · 90s",
      detail: "Reset the neck so the jawline reads cleaner in profile.",
      drillId: "wall-posture",
    },
    {
      id: "day-protein",
      slot: "daytime",
      title: "Anchor meals with protein",
      detail: "Stay near the calorie plan without under-eating protein.",
    },
    {
      id: "night-jaw",
      slot: "night",
      title: "Chin tucks · 60s",
      detail: "A short jaw and neck drill before the night stack.",
      drillId: "chin-tucks",
    },
    {
      id: "night-skin",
      slot: "night",
      title: "Night skincare stack",
      detail: stack.pm,
    },
    {
      id: "night-sleep",
      slot: "night",
      title: "Sleep cutoff",
      detail:
        answers.sleepBand === "lt6" || answers.sleepBand === "6-7"
          ? "Screens down 45 minutes earlier than last night."
          : "Keep the same wind-down so the eye area stays rested.",
    },
  ];

  if (focuses.has("hair")) {
    items.splice(6, 0, {
      id: "day-groom",
      slot: "daytime",
      title: "Hair and brow tidy",
      detail: "Shape the hairline and brows so they frame the scan.",
    });
  }
  if (focuses.has("eyes") || answers.skinConcern === "dark-circles") {
    items.splice(2, 0, {
      id: "morning-eyes",
      slot: "morning",
      title: "Cool compress · 60s",
      detail: "Reduce under-eye fluid before the morning stack.",
    });
  }
  return items;
}

export function buildProtocol(answers: OnboardingAnswers): ProtocolItem[] {
  const stack = skinStack(answers.skinType);
  const items: ProtocolItem[] = [];
  for (let day = 1; day <= 30; day += 1) {
    items.push(
      {
        id: `skin-${day}`,
        pillar: "skin",
        day,
        title: day % 7 === 0 ? "Skin reset day" : "Daily skin stack",
        detail: day % 7 === 0 ? "Skip actives. Cleanse, moisturize, sleep." : stack.am,
      },
      {
        id: `jaw-${day}`,
        pillar: "jaw",
        day,
        title: "Chin tucks + neck glide",
        detail: "60 seconds of chin tucks, then a slow neck lengthener.",
        drillId: "chin-tucks",
      },
      {
        id: `hair-${day}`,
        pillar: "hair",
        day,
        title: day % 3 === 0 ? "Wash and reshape" : "Groom the frame",
        detail: "Keep the hairline, brows, and facial hair intentional.",
      },
      {
        id: `posture-${day}`,
        pillar: "posture",
        day,
        title: "Wall posture hold",
        detail: "90 seconds against the wall, then a 2-minute walk tall.",
        drillId: "wall-posture",
      },
      {
        id: `lean-${day}`,
        pillar: "leanness",
        day,
        title: day % 2 === 0 ? "Debloat plate" : "Protein-forward meals",
        detail: "Water first, sodium modest, calories inside the plan.",
      },
    );
  }
  if (answers.focusAreas.includes("leanness") || answers.skinConcern === "puffiness") {
    items.unshift({
      id: "lean-focus",
      pillar: "leanness",
      day: 1,
      title: "This week's debloat priority",
      detail: "3.0L water and sodium under 2,000 mg until morning puffiness drops.",
    });
  }
  return items;
}

export function greetingFor(now = new Date()): string {
  const hour = now.getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export function weekDays(now = new Date()): { key: string; label: string; date: string }[] {
  const day = now.getDay();
  const mondayOffset = day === 0 ? -6 : 1 - day;
  const monday = new Date(now);
  monday.setDate(now.getDate() + mondayOffset);
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(monday);
    date.setDate(monday.getDate() + index);
    const key = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][index] ?? "Mon";
    const iso = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    return { key, label: key, date: iso };
  });
}

export function currentStreak(completedDays: string[], today: string): number {
  const set = new Set(completedDays);
  let streak = 0;
  const cursor = new Date(`${today}T00:00:00`);
  if (!set.has(today)) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (true) {
    const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}-${String(cursor.getDate()).padStart(2, "0")}`;
    if (!set.has(key)) {
      break;
    }
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function debloatStatus(input: {
  waterMl: number;
  waterTarget: number;
  sodiumMg: number;
}): { label: string; tone: "good" | "watch" | "alert" } {
  if (input.sodiumMg > 2000) {
    return { label: "Sodium high", tone: "alert" };
  }
  if (input.waterMl < input.waterTarget * 0.45) {
    return { label: "Needs water", tone: "watch" };
  }
  if (input.waterMl >= input.waterTarget * 0.8 && input.sodiumMg <= 2000) {
    return { label: "Debloat on track", tone: "good" };
  }
  return { label: "Keep sipping", tone: "watch" };
}

export function coachReply(
  prompt: string,
  context: {
    answers: OnboardingAnswers;
    plan: CustomPlan;
    scan: FaceScanResult | null;
  },
): string {
  const text = prompt.toLowerCase();
  const scan = context.scan;
  const shape = scan ? FACE_SHAPE_LABELS[scan.faceShape] : "your face";
  const notes = scan ? groomingNotes(scan.faceShape) : null;
  const bottleneck = scan
    ? `${scan.bottleneckTitle} — ${scan.bottleneckDetail}`
    : "Finish a face scan so I can name the highest-ROI lever.";

  if (text.includes("haircut") || text.includes("face shape")) {
    return notes
      ? `Your scan reads as ${shape}. ${notes.haircut} ${notes.beard}`
      : "Scan first, then I can match a cut to the detected face shape.";
  }
  if (text.includes("puffy") || text.includes("debloat") || text.includes("bloat")) {
    return `Puffiness is usually water, salt, and sleep. Today aim for 3.0L water, keep sodium under 2,000 mg, and do the 2-minute morning de-puff. Your calorie target is ${context.plan.dailyCalories} kcal.`;
  }
  if (text.includes("skin") || text.includes("skincare")) {
    const stack = skinStack(context.answers.skinType);
    return `Keep it to three steps. Morning: ${stack.am} Night: ${stack.pm}`;
  }
  if (text.includes("jaw")) {
    return `Jawline score is ${scan ? formatScore(scan.jawline) : "pending"}. Debloat first, then run chin tucks for 60 seconds. ${bottleneck}`;
  }
  if (text.includes("sleep") || text.includes("eye")) {
    return `Eye area score is ${scan ? formatScore(scan.eyes) : "pending"}. Protect 7–8 hours and use a cool compress after waking.`;
  }
  if (scan) {
    return `Overall ${formatScore(scan.overall)} with potential ${formatScore(scan.potential)}. Face shape ${shape}. Lowest trait: ${METRIC_LABELS[scan.bottleneckKey]}. ${bottleneck} Daily calories ${context.plan.dailyCalories}, protein ${context.plan.proteinGrams}g.`;
  }
  return `I can coach from your plan even before a rescan. Stay near ${context.plan.dailyCalories} kcal and ${context.plan.proteinGrams}g protein, drink toward 3.0L, and keep the morning stack short.`;
}
