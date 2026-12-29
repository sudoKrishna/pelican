export type NextUpAction =
  | "first-scan"
  | "drill"
  | "lunch"
  | "water"
  | "rescan"
  | "routine"
  | "done";

export type NextUpInput = {
  hasRealScan: boolean;
  daysSinceScan: number | null;
  hour: number;
  mealsLogged: number;
  waterMl: number;
  waterTargetMl: number;
  drillDone: boolean;
  drillTitle: string;
  routineRemaining: number;
};

export type NextUp = {
  action: NextUpAction;
  title: string;
  detail: string;
  cta: string;
};

export function pickNextUp(input: NextUpInput): NextUp {
  if (!input.hasRealScan) {
    return {
      action: "first-scan",
      title: "Take your first scan",
      detail: "A front photo in soft light is enough to start.",
      cta: "Start scan",
    };
  }
  if (!input.drillDone && input.hour < 12) {
    return {
      action: "drill",
      title: input.drillTitle,
      detail: "Two minutes now keeps the routine moving.",
      cta: "Start drill",
    };
  }
  if (input.mealsLogged === 0 && input.hour >= 11 && input.hour < 16) {
    return {
      action: "lunch",
      title: "Log lunch",
      detail: "Snap the plate so calories and protein stay honest.",
      cta: "Snap a meal",
    };
  }
  if (input.waterMl < input.waterTargetMl * 0.5 && input.hour >= 10) {
    return {
      action: "water",
      title: "Drink water",
      detail: "You are behind the morning water target.",
      cta: "Add 250 ml",
    };
  }
  if ((input.daysSinceScan ?? 0) >= 7) {
    return {
      action: "rescan",
      title: `Rescan · ${input.daysSinceScan} days`,
      detail: "A new scan shows what changed.",
      cta: "Rescan",
    };
  }
  if (input.routineRemaining > 0) {
    return {
      action: "routine",
      title: "Finish today's steps",
      detail: `${input.routineRemaining} left on today's list.`,
      cta: "Open routine",
    };
  }
  return {
    action: "done",
    title: "You're set for today",
    detail: "Come back tomorrow, or rescan when you want a new map.",
    cta: "See routine",
  };
}
