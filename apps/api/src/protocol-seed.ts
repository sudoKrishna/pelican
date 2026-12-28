import type {
  ApiFocusArea,
  ProtocolPillar,
  SkinType,
  TimeOfDay,
  UserProfile,
} from "@pelican/shared";

export type SeedProtocolItem = {
  title: string;
  detail: string;
  timeOfDay: TimeOfDay;
  pillar: ProtocolPillar;
  drillId: "chin-tucks" | "wall-posture" | "lymphatic" | null;
  sortOrder: number;
};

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

export function buildStarterProtocol(profile: UserProfile): SeedProtocolItem[] {
  const stack = skinStack(profile.skinType);
  const focuses = new Set<ApiFocusArea>(profile.focusAreas);
  const items: SeedProtocolItem[] = [
    {
      title: "500 ml water on waking",
      detail: "Start the debloat before coffee or a salty breakfast.",
      timeOfDay: "morning",
      pillar: "leanness_debloat",
      drillId: null,
      sortOrder: 1,
    },
    {
      title: "Lymphatic de-puff · 2 min",
      detail: "Clear overnight fluid from the jaw and under-eyes.",
      timeOfDay: "morning",
      pillar: "leanness_debloat",
      drillId: "lymphatic",
      sortOrder: 2,
    },
    {
      title: "Morning skincare stack",
      detail: stack.am,
      timeOfDay: "morning",
      pillar: "skin",
      drillId: null,
      sortOrder: 3,
    },
    {
      title: "Hit the water target",
      detail: "Keep sipping so afternoon puffiness does not settle in.",
      timeOfDay: "daytime",
      pillar: "leanness_debloat",
      drillId: null,
      sortOrder: 4,
    },
    {
      title: "Keep sodium under 2,000 mg",
      detail: "Restaurant salt is the fastest way to lose jaw definition.",
      timeOfDay: "daytime",
      pillar: "leanness_debloat",
      drillId: null,
      sortOrder: 5,
    },
    {
      title: "Wall posture hold · 90s",
      detail: "Reset the neck so the jawline reads cleaner in profile.",
      timeOfDay: "daytime",
      pillar: "posture",
      drillId: "wall-posture",
      sortOrder: 6,
    },
    {
      title: "Anchor meals with protein",
      detail: "Stay near the calorie plan without under-eating protein.",
      timeOfDay: "daytime",
      pillar: "leanness_debloat",
      drillId: null,
      sortOrder: 7,
    },
    {
      title: "Chin tucks · 60s",
      detail: "A short jaw and neck drill before the night stack.",
      timeOfDay: "night",
      pillar: "jaw_neck",
      drillId: "chin-tucks",
      sortOrder: 8,
    },
    {
      title: "Night skincare stack",
      detail: stack.pm,
      timeOfDay: "night",
      pillar: "skin",
      drillId: null,
      sortOrder: 9,
    },
    {
      title: "Sleep cutoff",
      detail:
        profile.sleepBand === "lt6" || profile.sleepBand === "6-7"
          ? "Screens down 45 minutes earlier than last night."
          : "Keep the same wind-down so the eye area stays rested.",
      timeOfDay: "night",
      pillar: "skin",
      drillId: null,
      sortOrder: 10,
    },
  ];

  if (focuses.has("eyes") || profile.skinConcern === "dark_circles") {
    items.splice(2, 0, {
      title: "Cool compress · 60s",
      detail: "Reduce under-eye fluid before the morning stack.",
      timeOfDay: "morning",
      pillar: "skin",
      drillId: null,
      sortOrder: 0,
    });
  }
  if (focuses.has("hair")) {
    items.push({
      title: "Hair and brow tidy",
      detail: "Shape the hairline and brows so they frame the scan.",
      timeOfDay: "daytime",
      pillar: "hair_grooming",
      drillId: null,
      sortOrder: 11,
    });
  } else {
    items.push({
      title: "Groom the frame",
      detail: "Keep the hairline, brows, and facial hair intentional.",
      timeOfDay: "daytime",
      pillar: "hair_grooming",
      drillId: null,
      sortOrder: 11,
    });
  }

  return items.map((item, index) => ({ ...item, sortOrder: index + 1 }));
}
