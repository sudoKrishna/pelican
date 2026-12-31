import {
  ageFromBirthDate,
  computeDebloatStatus,
  computeMealBloatRisk,
  computeProtocolStreak,
  generateCustomPlan,
  hoursFromSleepBand,
  litersFromWaterBand,
  sleepBandFromHours,
  waterBandFromLiters,
  CONCERN_DISCLAIMER,
  CONCERN_LABELS,
  pillarForConcern,
  remedyFor,
  DRILL_CATALOG,
  DEFAULT_ONBOARDING_ANSWERS,
  type AnalyzeMealInput,
  type CompleteDrillInput,
  type CreateMealInput,
  type CreateProtocolItemInput,
  type CreateScanInput,
  type DebloatToday,
  type FaceScanRecord,
  type LogHydrationInput,
  type OnboardingProfileInput,
  type PatchProfileInput,
  type ProtocolChecklistItem,
  type ProtocolFromConcernInput,
  type ProtocolPillar,
  type ScanTrend,
  type TimeOfDay,
  type TodayDashboard,
  type ToggleProtocolInput,
  type MealAnalysis,
  type UserProfile,
} from "@pelican/shared";
import { generateCoachReply } from "./coach.js";
import {
  analyzeMealPhoto,
  hasCompleteMacros,
  mealInputFromAnalysis,
  scaleMealAnalysis,
} from "./meals-ai.js";
import {
  createCoachMessage,
  createDrill,
  createMeal,
  createProtocolItem,
  createScan,
  createUser,
  findUserByEmail,
  findUserById,
  findUserByToken,
  getDebloat,
  getProtocolItem,
  getScan,
  listCoachMessages,
  listCompletions,
  listMeals,
  listProtocolItems,
  listScans,
  publicProfile,
  replaceSeededProtocol,
  saveDebloat,
  updateUser,
  upsertCompletion,
  withCompletion,
  type StoredUser,
} from "./looks-data.js";
import { buildStarterProtocol } from "./protocol-seed.js";
import { todayIso } from "./runtime.js";
import { maybeVisionScore } from "./scoring.js";

function publicUser(user: StoredUser): UserProfile {
  return publicProfile(user);
}

function applyPlan(profile: UserProfile): Partial<UserProfile> {
  if (
    !profile.sex ||
    !profile.heightCm ||
    !profile.weightKg ||
    !profile.workoutFrequency ||
    !profile.goal
  ) {
    return {};
  }

  const answers = {
    ...DEFAULT_ONBOARDING_ANSWERS,
    sex: profile.sex,
    workouts: profile.workoutFrequency,
    heightCm: profile.heightCm,
    weightKg: profile.weightKg,
    birthDate:
      profile.birthDate ??
      `${new Date().getFullYear() - (profile.age ?? 29)}-01-01`,
    goal: profile.goal,
    desiredWeightKg: profile.targetWeightKg ?? profile.weightKg,
  };
  const plan = generateCustomPlan(answers);
  return {
    age: profile.age ?? ageFromBirthDate(answers.birthDate),
    bmr: plan.bmr,
    tdee: plan.tdee,
    dailyCalories: plan.dailyCalories,
    proteinGrams: plan.proteinGrams,
    carbGrams: plan.carbGrams,
    fatGrams: plan.fatGrams,
  };
}

export async function resolveUser(input: {
  userId?: string | null;
  token?: string | null;
}): Promise<StoredUser | null> {
  if (input.token) {
    const byToken = await findUserByToken(input.token);
    if (byToken) {
      return byToken;
    }
  }
  if (input.userId) {
    return findUserById(input.userId);
  }
  return null;
}

export async function createOrLoadSession(input: {
  email: string;
  displayName?: string;
}): Promise<{ userId: string; token: string; profile: UserProfile }> {
  const existing = await findUserByEmail(input.email.toLowerCase());
  const user =
    existing ??
    (await createUser({
      email: input.email.toLowerCase(),
      displayName: input.displayName,
    }));
  if (existing && input.displayName && existing.displayName !== input.displayName) {
    const updated = await updateUser(existing.id, { displayName: input.displayName });
    return {
      userId: updated.id,
      token: updated.sessionToken,
      profile: publicUser(updated),
    };
  }
  return {
    userId: user.id,
    token: user.sessionToken,
    profile: publicUser(user),
  };
}

export async function getProfile(user: StoredUser): Promise<UserProfile> {
  return publicUser(user);
}

async function persistProfile(
  user: StoredUser,
  patch: Partial<UserProfile>,
  seedProtocol: boolean,
): Promise<UserProfile> {
  const merged = { ...publicUser(user), ...patch };
  const planned = { ...merged, ...applyPlan(merged) };
  const updated = await updateUser(user.id, planned);
  if (seedProtocol) {
    await replaceSeededProtocol(user.id, buildStarterProtocol(publicUser(updated)));
  }
  return publicUser(updated);
}

export async function saveOnboarding(
  user: StoredUser,
  input: OnboardingProfileInput,
): Promise<UserProfile> {
  const sleepBand = input.sleepBand ?? sleepBandFromHours(input.sleepBaseline) ?? null;
  const waterBand =
    input.waterBand ?? waterBandFromLiters(input.hydrationBaselineLiters) ?? null;
  return persistProfile(
    user,
    {
      displayName: input.displayName ?? user.displayName,
      sex: input.sex,
      age: input.age ?? (input.birthDate ? ageFromBirthDate(input.birthDate) : user.age),
      birthDate: input.birthDate ?? user.birthDate,
      heightCm: input.heightCm,
      weightKg: input.weightKg,
      targetWeightKg: input.targetWeightKg,
      workoutFrequency: input.workoutFrequency,
      goal: input.goal,
      focusAreas: input.focusAreas,
      skinType: input.skinType,
      skinConcern: input.skinConcern,
      sleepBaseline: input.sleepBaseline ?? hoursFromSleepBand(sleepBand),
      sleepBand,
      hydrationBaselineLiters:
        input.hydrationBaselineLiters ?? litersFromWaterBand(waterBand) ?? 3,
      waterBand,
      faceShape: input.faceShape ?? user.faceShape,
      onboardingCompletedAt: new Date().toISOString(),
    },
    true,
  );
}

export async function patchProfile(
  user: StoredUser,
  input: PatchProfileInput,
): Promise<UserProfile> {
  const sleepBand =
    input.sleepBand ??
    (input.sleepBaseline != null ? sleepBandFromHours(input.sleepBaseline) : undefined);
  const waterBand =
    input.waterBand ??
    (input.hydrationBaselineLiters != null
      ? waterBandFromLiters(input.hydrationBaselineLiters)
      : undefined);

  return persistProfile(
    user,
    {
      ...(input.displayName !== undefined ? { displayName: input.displayName } : {}),
      ...(input.sex ? { sex: input.sex } : {}),
      ...(input.age ? { age: input.age } : {}),
      ...(input.birthDate ? { birthDate: input.birthDate } : {}),
      ...(input.heightCm ? { heightCm: input.heightCm } : {}),
      ...(input.weightKg ? { weightKg: input.weightKg } : {}),
      ...(input.targetWeightKg ? { targetWeightKg: input.targetWeightKg } : {}),
      ...(input.workoutFrequency ? { workoutFrequency: input.workoutFrequency } : {}),
      ...(input.goal ? { goal: input.goal } : {}),
      ...(input.focusAreas ? { focusAreas: input.focusAreas } : {}),
      ...(input.skinType ? { skinType: input.skinType } : {}),
      ...(input.skinConcern ? { skinConcern: input.skinConcern } : {}),
      ...(input.sleepBaseline != null ? { sleepBaseline: input.sleepBaseline } : {}),
      ...(sleepBand ? { sleepBand } : {}),
      ...(input.hydrationBaselineLiters != null
        ? { hydrationBaselineLiters: input.hydrationBaselineLiters }
        : {}),
      ...(waterBand ? { waterBand } : {}),
      ...(input.faceShape !== undefined ? { faceShape: input.faceShape } : {}),
    },
    false,
  );
}

function trendDelta(
  latest: FaceScanRecord | null,
  previous: FaceScanRecord | null,
): ScanTrend {
  const delta = (key: keyof ScanTrend, current?: number, prior?: number) =>
    current == null || prior == null ? null : Math.round((current - prior) * 10) / 10;
  return {
    overallScore: delta("overallScore", latest?.overallScore, previous?.overallScore),
    potentialScore: delta(
      "potentialScore",
      latest?.potentialScore,
      previous?.potentialScore,
    ),
    jawline: delta("jawline", latest?.jawline, previous?.jawline),
    skin: delta("skin", latest?.skin, previous?.skin),
    symmetry: delta("symmetry", latest?.symmetry, previous?.symmetry),
    eyes: delta("eyes", latest?.eyes, previous?.eyes),
    hair: delta("hair", latest?.hair, previous?.hair),
    harmony: delta("harmony", latest?.harmony, previous?.harmony),
  };
}

export async function listUserScans(user: StoredUser): Promise<{
  scans: FaceScanRecord[];
  trend: ScanTrend;
}> {
  const scans = await listScans(user.id);
  return {
    scans,
    trend: trendDelta(scans[0] ?? null, scans[1] ?? null),
  };
}

export async function createUserScan(
  user: StoredUser,
  payload: CreateScanInput,
): Promise<FaceScanRecord> {
  const existing = await listScans(user.id);
  const scored = await maybeVisionScore({
    user: publicUser(user),
    payload,
    previous: existing[0] ?? null,
    scanIndex: existing.length,
  });
  const scan = await createScan({ ...scored, userId: user.id });
  if (scan.faceShape !== user.faceShape) {
    await updateUser(user.id, { faceShape: scan.faceShape });
  }
  return scan;
}

export async function getUserScan(
  user: StoredUser,
  id: string,
): Promise<FaceScanRecord | null> {
  return getScan(user.id, id);
}

export async function getScanConcerns(user: StoredUser, id: string) {
  const scan = await getScan(user.id, id);
  if (!scan) {
    return null;
  }
  return {
    scanId: scan.id,
    scoringMode: scan.scoringMode,
    concerns: (scan.concerns ?? []).map((concern) => ({
      ...concern,
      label: CONCERN_LABELS[concern.type],
      remedy: remedyFor(concern.type),
    })),
    disclaimer: CONCERN_DISCLAIMER,
  };
}

export async function addProtocolFromConcern(
  user: StoredUser,
  input: ProtocolFromConcernInput,
) {
  const scan = await getScan(user.id, input.scanId);
  const concern = scan?.concerns.find((item) => item.type === input.concernType);
  if (!scan || !concern) {
    return null;
  }
  const remedy = remedyFor(concern.type);
  const pillar = pillarForConcern(concern.type);
  const lines = remedy[input.track].slice(0, 3);
  const created = [];
  for (const [index, line] of lines.entries()) {
    created.push(
      await addProtocolItem(user, {
        title: `${CONCERN_LABELS[concern.type]}: ${input.track}`,
        detail: line,
        timeOfDay: index === 0 ? "morning" : "night",
        pillar,
      }),
    );
  }
  return {
    items: created,
    disclaimer: CONCERN_DISCLAIMER,
  };
}

async function checklistFor(
  userId: string,
  date: string,
  filters?: { pillar?: ProtocolPillar; timeOfDay?: TimeOfDay },
): Promise<ProtocolChecklistItem[]> {
  const [items, completions] = await Promise.all([
    listProtocolItems(userId),
    listCompletions(userId, date),
  ]);
  return items
    .filter((item) => (filters?.pillar ? item.pillar === filters.pillar : true))
    .filter((item) => (filters?.timeOfDay ? item.timeOfDay === filters.timeOfDay : true))
    .map((item) =>
      withCompletion(
        item,
        completions.find((completion) => completion.protocolItemId === item.id),
      ),
    );
}

async function streakFor(userId: string, today: string) {
  const completions = await listCompletions(userId);
  const completedDays = [
    ...new Set(
      completions.filter((item) => item.completed).map((item) => item.date),
    ),
  ];
  return computeProtocolStreak(completedDays, today);
}

export async function getProtocol(
  user: StoredUser,
  query: { date?: string; pillar?: ProtocolPillar; timeOfDay?: TimeOfDay },
) {
  const date = query.date ?? todayIso();
  const items = await checklistFor(user.id, date, query);
  return {
    date,
    items,
    streak: await streakFor(user.id, date),
  };
}

export async function addProtocolItem(
  user: StoredUser,
  input: CreateProtocolItemInput,
) {
  const existing = await listProtocolItems(user.id);
  const created = await createProtocolItem({
    userId: user.id,
    title: input.title,
    detail: input.detail ?? "",
    timeOfDay: input.timeOfDay,
    pillar: input.pillar,
    drillId: input.drillId ?? null,
    sortOrder: existing.length + 1,
    custom: true,
  });
  return withCompletion(created, undefined);
}

export async function toggleProtocolItem(
  user: StoredUser,
  id: string,
  input: ToggleProtocolInput,
) {
  const item = await getProtocolItem(user.id, id);
  if (!item) {
    return null;
  }
  const date = input.date ?? todayIso();
  const completions = await listCompletions(user.id, date);
  const current = completions.find((completion) => completion.protocolItemId === id);
  const completed = input.completed ?? !(current?.completed ?? false);
  const saved = await upsertCompletion({
    protocolItemId: id,
    userId: user.id,
    date,
    completed,
    completedAt: completed ? new Date().toISOString() : null,
  });
  return {
    item: withCompletion(item, saved),
    streak: await streakFor(user.id, date),
  };
}

export async function completeDrill(user: StoredUser, input: CompleteDrillInput) {
  const date = input.date ?? todayIso();
  const catalog = DRILL_CATALOG[input.drillId];
  const items = await listProtocolItems(user.id);
  const match =
    items.find((item) => item.drillId === input.drillId) ??
    items.find(
      (item) => item.pillar === catalog.pillar && item.timeOfDay === catalog.timeOfDay,
    ) ??
    null;

  const session = await createDrill({
    userId: user.id,
    drillId: input.drillId,
    title: catalog.title,
    durationSeconds: input.durationSeconds,
    protocolItemId: match?.id ?? null,
    completedAt: new Date().toISOString(),
  });

  let protocolItem: ProtocolChecklistItem | null = null;
  if (match) {
    const saved = await upsertCompletion({
      protocolItemId: match.id,
      userId: user.id,
      date,
      completed: true,
      completedAt: session.completedAt,
    });
    protocolItem = withCompletion(match, saved);
  }

  return {
    session,
    protocolItem,
    streak: await streakFor(user.id, date),
  };
}

async function ensureDebloat(user: StoredUser, date: string): Promise<DebloatToday> {
  const existing = await getDebloat(user.id, date);
  const target = user.hydrationBaselineLiters ?? 3;
  const base = existing ?? {
    date,
    hydrationLiters: 0,
    hydrationTargetLiters: target,
    sodiumMg: 0,
    calories: 0,
    proteinGrams: 0,
    debloatScore: 0,
    debloatStatus: "Needs water",
  };
  const computed = computeDebloatStatus({
    hydrationLiters: base.hydrationLiters,
    hydrationTargetLiters: base.hydrationTargetLiters || target,
    sodiumMg: base.sodiumMg,
  });
  const saved = await saveDebloat(user.id, {
    ...base,
    hydrationTargetLiters: base.hydrationTargetLiters || target,
    debloatScore: computed.score,
    debloatStatus: computed.status,
  });
  return {
    date: saved.date,
    hydrationLiters: saved.hydrationLiters,
    hydrationTargetLiters: saved.hydrationTargetLiters,
    sodiumMg: saved.sodiumMg,
    calories: saved.calories,
    proteinGrams: saved.proteinGrams,
    calorieTarget: user.dailyCalories,
    proteinTarget: user.proteinGrams,
    debloatScore: computed.score,
    status: computed.status,
    tone: computed.tone,
  };
}

export async function getDebloatToday(user: StoredUser, date = todayIso()) {
  return ensureDebloat(user, date);
}

export async function logHydration(user: StoredUser, input: LogHydrationInput) {
  const date = input.date ?? todayIso();
  const current = await ensureDebloat(user, date);
  const hydrationLiters =
    input.mode === "set" ? input.liters : current.hydrationLiters + input.liters;
  const computed = computeDebloatStatus({
    hydrationLiters,
    hydrationTargetLiters: current.hydrationTargetLiters,
    sodiumMg: current.sodiumMg,
  });
  await saveDebloat(user.id, {
    date,
    hydrationLiters,
    hydrationTargetLiters: current.hydrationTargetLiters,
    sodiumMg: current.sodiumMg,
    calories: current.calories,
    proteinGrams: current.proteinGrams,
    debloatScore: computed.score,
    debloatStatus: computed.status,
  });
  return ensureDebloat(user, date);
}

export async function getMeals(user: StoredUser, date?: string) {
  return listMeals(user.id, date);
}

export async function analyzeUserMeal(
  user: StoredUser,
  payload: AnalyzeMealInput,
): Promise<MealAnalysis> {
  const date = todayIso();
  const current = await ensureDebloat(user, date);
  const { listMealCorrections } = await import("./meal-corrections.js");
  return analyzeMealPhoto({
    user: publicUser(user),
    payload,
    consumedCalories: current.calories,
    consumedProtein: current.proteinGrams,
    corrections: await listMealCorrections(user.id),
  });
}

async function resolveMealMacros(
  user: StoredUser,
  input: CreateMealInput,
): Promise<{
  name: string;
  calories: number;
  proteinGrams: number;
  carbGrams: number;
  fatGrams: number;
  sodiumMg: number;
  analysis: MealAnalysis | null;
}> {
  const wantsAi = Boolean(input.photoBase64 || input.photoUrl || input.description);
  if (wantsAi) {
    const analysis = await analyzeUserMeal(user, {
      photoBase64: input.photoBase64,
      photoUrl: input.photoUrl,
      description: input.description ?? input.name,
      diet: input.diet,
    });
    const scaled = scaleMealAnalysis(analysis, input.portionMultiplier ?? 1);
    if (scaled.scoringMode === "vision" || !hasCompleteMacros(input)) {
      const resolved = mealInputFromAnalysis(scaled, {
        name: input.name,
        date: input.date,
      });
      return { ...resolved, analysis: scaled };
    }
  }

  if (!hasCompleteMacros(input)) {
    const fallback = await analyzeUserMeal(user, {
      description: input.description ?? input.name ?? "Meal",
      diet: input.diet,
    });
    const scaled = scaleMealAnalysis(fallback, input.portionMultiplier ?? 1);
    return {
      ...mealInputFromAnalysis(scaled, { name: input.name, date: input.date }),
      analysis: scaled,
    };
  }

  const factor = input.portionMultiplier ?? 1;
  return {
    name: input.name ?? input.description ?? "Meal",
    calories: Math.round((input.calories ?? 0) * factor),
    proteinGrams: Math.round((input.proteinGrams ?? 0) * factor * 10) / 10,
    carbGrams: Math.round((input.carbGrams ?? 0) * factor * 10) / 10,
    fatGrams: Math.round((input.fatGrams ?? 0) * factor * 10) / 10,
    sodiumMg: Math.round((input.sodiumMg ?? 0) * factor),
    analysis: null,
  };
}

export async function logMeal(user: StoredUser, input: CreateMealInput) {
  const date = input.date ?? todayIso();
  const resolved = await resolveMealMacros(user, input);
  const risk = computeMealBloatRisk({
    sodiumMg: resolved.sodiumMg,
    calories: resolved.calories,
  });
  const meal = await createMeal({
    userId: user.id,
    name: resolved.name,
    calories: resolved.calories,
    proteinGrams: resolved.proteinGrams,
    carbGrams: resolved.carbGrams,
    fatGrams: resolved.fatGrams,
    sodiumMg: resolved.sodiumMg,
    bloatRisk: resolved.analysis?.bloatRisk ?? risk.risk,
    bloatScore: resolved.analysis?.bloatScore ?? risk.score,
    bloatTip: resolved.analysis?.bloatTip ?? risk.tip,
    date,
  });

  const current = await ensureDebloat(user, date);
  const sodiumMg = current.sodiumMg + resolved.sodiumMg;
  const calories = current.calories + resolved.calories;
  const proteinGrams = current.proteinGrams + resolved.proteinGrams;
  const computed = computeDebloatStatus({
    hydrationLiters: current.hydrationLiters,
    hydrationTargetLiters: current.hydrationTargetLiters,
    sodiumMg,
  });
  await saveDebloat(user.id, {
    date,
    hydrationLiters: current.hydrationLiters,
    hydrationTargetLiters: current.hydrationTargetLiters,
    sodiumMg,
    calories,
    proteinGrams,
    debloatScore: computed.score,
    debloatStatus: computed.status,
  });

  return {
    meal,
    debloat: await ensureDebloat(user, date),
    analysis: resolved.analysis,
  };
}

export async function getCoachHistory(user: StoredUser) {
  return listCoachMessages(user.id);
}

export async function postCoachMessage(user: StoredUser, content: string) {
  const date = todayIso();
  const [scans, protocol, debloat, history] = await Promise.all([
    listScans(user.id),
    checklistFor(user.id, date),
    ensureDebloat(user, date),
    listCoachMessages(user.id),
  ]);
  const userMessage = await createCoachMessage({
    userId: user.id,
    role: "user",
    content,
  });
  const reply = await generateCoachReply(content, {
    profile: publicUser(user),
    scan: scans[0] ?? null,
    debloat,
    protocol,
    history,
  });
  const assistant = await createCoachMessage({
    userId: user.id,
    role: "assistant",
    content: reply,
  });
  return { userMessage, assistant, reply };
}

export async function getTodayDashboard(user: StoredUser): Promise<TodayDashboard> {
  const date = todayIso();
  const [scans, protocol, debloat, streak] = await Promise.all([
    listScans(user.id),
    checklistFor(user.id, date),
    ensureDebloat(user, date),
    streakFor(user.id, date),
  ]);
  const latest = scans[0] ?? null;
  const previous = scans[1] ?? null;
  const focuses = user.focusAreas;
  const banner = latest
    ? {
        title: latest.topBottleneck.title,
        advice: latest.topBottleneck.advice,
        key: latest.topBottleneck.key,
      }
    : {
        title: focuses[0]
          ? `Focus: ${focuses[0].replace("_", " ")}`
          : "Finish onboarding and take a scan",
        advice: "Water, sleep, and the daily protocol move the first score.",
        key: null,
      };

  return {
    date,
    profile: publicUser(user),
    latestScan: latest,
    score: {
      overall: latest?.overallScore ?? null,
      potential: latest?.potentialScore ?? null,
      delta:
        latest && previous
          ? Math.round((latest.overallScore - previous.overallScore) * 10) / 10
          : null,
    },
    focusBanner: banner,
    streak,
    debloat,
    protocol: {
      morning: protocol.filter((item) => item.timeOfDay === "morning"),
      daytime: protocol.filter((item) => item.timeOfDay === "daytime"),
      night: protocol.filter((item) => item.timeOfDay === "night"),
    },
    nutrition: {
      calories: debloat.calories,
      calorieTarget: user.dailyCalories,
      proteinGrams: debloat.proteinGrams,
      proteinTarget: user.proteinGrams,
      hydrationLiters: debloat.hydrationLiters,
      hydrationTargetLiters: debloat.hydrationTargetLiters,
    },
  };
}
