import {
  kgToLbs,
  type Goal,
  type LanguageCode,
  type WeightUnit,
} from "@pelican/shared";

export function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function formatWeight(kg: number, unit: WeightUnit): string {
  if (unit === "lbs") {
    return `${round1(kgToLbs(kg)).toFixed(1)} lbs`;
  }
  return `${round1(kg).toFixed(1)} kg`;
}

export function displayWeightValue(kg: number, unit: WeightUnit): number {
  return unit === "lbs" ? round1(kgToLbs(kg)) : round1(kg);
}

export function formatPlanDate(isoDate: string, language: LanguageCode): string {
  const date = new Date(`${isoDate}T00:00:00`);
  const locale =
    language === "zh"
      ? "zh-CN"
      : language === "ja"
        ? "ja-JP"
        : language === "ko"
          ? "ko-KR"
          : language === "pt"
            ? "pt-BR"
            : language;
  return date.toLocaleDateString(locale, {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

export function goalVerb(goal: Goal | null): "losing" | "gaining" | "maintaining" {
  if (goal === "gain") {
    return "gaining";
  }
  if (goal === "maintain") {
    return "maintaining";
  }
  return "losing";
}

export function weightDirection(
  currentKg: number,
  desiredKg: number,
): "lose" | "gain" | "maintain" {
  const delta = desiredKg - currentKg;
  if (Math.abs(delta) < 0.15) {
    return "maintain";
  }
  return delta < 0 ? "lose" : "gain";
}
