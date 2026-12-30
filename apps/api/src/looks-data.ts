import { prisma, type Prisma } from "@pelican/db";
import type {
  ApiFocusArea,
  ApiSkinConcern,
  CoachRole,
  DrillId,
  FaceScanRecord,
  FaceShape,
  Goal,
  MealLogRecord,
  ProtocolChecklistItem,
  ProtocolPillar,
  Sex,
  SkinType,
  SleepBand,
  TimeOfDay,
  UserProfile,
  WaterBand,
  WorkoutBand,
} from "@pelican/shared";
import {
  apiFocusAreaSchema,
  apiSkinConcernSchema,
  drillIdSchema,
  normalizeConcerns,
  protocolPillarSchema,
  timeOfDaySchema,
} from "@pelican/shared";
import { dateOnly, isoFromDate, newId, newToken, storeMode } from "./runtime.js";

export type StoredUser = UserProfile & { sessionToken: string };

export type StoredProtocolItem = {
  id: string;
  userId: string;
  title: string;
  detail: string;
  timeOfDay: TimeOfDay;
  pillar: ProtocolPillar;
  drillId: DrillId | null;
  sortOrder: number;
  custom: boolean;
  createdAt: string;
};

export type StoredCompletion = {
  protocolItemId: string;
  userId: string;
  date: string;
  completed: boolean;
  completedAt: string | null;
};

export type StoredDebloat = {
  date: string;
  hydrationLiters: number;
  hydrationTargetLiters: number;
  sodiumMg: number;
  calories: number;
  proteinGrams: number;
  debloatScore: number;
  debloatStatus: string;
};

export type StoredCoachMessage = {
  id: string;
  userId: string;
  role: CoachRole;
  content: string;
  createdAt: string;
};

export type StoredDrill = {
  id: string;
  userId: string;
  drillId: DrillId;
  title: string;
  durationSeconds: number;
  protocolItemId: string | null;
  completedAt: string;
};

type MemoryState = {
  users: StoredUser[];
  scans: FaceScanRecord[];
  protocol: StoredProtocolItem[];
  completions: StoredCompletion[];
  drills: StoredDrill[];
  debloat: Array<StoredDebloat & { userId: string }>;
  meals: MealLogRecord[];
  coach: StoredCoachMessage[];
};

const memory: MemoryState = {
  users: [],
  scans: [],
  protocol: [],
  completions: [],
  drills: [],
  debloat: [],
  meals: [],
  coach: [],
};

export function resetLooksMemory(): void {
  memory.users = [];
  memory.scans = [];
  memory.protocol = [];
  memory.completions = [];
  memory.drills = [];
  memory.debloat = [];
  memory.meals = [];
  memory.coach = [];
}

function asFocusAreas(values: string[]): ApiFocusArea[] {
  return values.filter((value): value is ApiFocusArea =>
    apiFocusAreaSchema.safeParse(value).success,
  );
}

function asConcern(value: string | null): ApiSkinConcern | null {
  return value && apiSkinConcernSchema.safeParse(value).success
    ? (value as ApiSkinConcern)
    : null;
}

function asWorkout(value: string | null): WorkoutBand | null {
  return value === "0-2" || value === "3-5" || value === "6+" ? value : null;
}

function asSleepBand(value: string | null): SleepBand | null {
  return value === "lt6" || value === "6-7" || value === "7-8" || value === "8+"
    ? value
    : null;
}

function asWaterBand(value: string | null): WaterBand | null {
  return value === "lt1.5" ||
    value === "1.5-2.5" ||
    value === "2.5-3.5" ||
    value === "3.5+"
    ? value
    : null;
}

function asDrill(value: string | null): DrillId | null {
  return value && drillIdSchema.safeParse(value).success ? (value as DrillId) : null;
}

function serializeUser(row: {
  id: string;
  email: string;
  displayName: string | null;
  sessionToken: string;
  sex: Sex | null;
  age: number | null;
  heightCm: number | null;
  weightKg: number | null;
  targetWeightKg: number | null;
  workoutFrequency: string | null;
  goal: Goal | null;
  birthDate: string | null;
  bmr: number | null;
  tdee: number | null;
  dailyCalories: number | null;
  proteinGrams: number | null;
  carbGrams: number | null;
  fatGrams: number | null;
  focusAreas: string[];
  skinType: SkinType | null;
  skinConcern: string | null;
  sleepBaseline: number | null;
  sleepBand: string | null;
  hydrationBaselineLiters: number | null;
  waterBand: string | null;
  faceShape: FaceShape | null;
  onboardingCompletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}): StoredUser {
  return {
    id: row.id,
    email: row.email,
    displayName: row.displayName,
    sessionToken: row.sessionToken,
    sex: row.sex,
    age: row.age,
    heightCm: row.heightCm,
    weightKg: row.weightKg,
    targetWeightKg: row.targetWeightKg,
    workoutFrequency: asWorkout(row.workoutFrequency),
    goal: row.goal,
    birthDate: row.birthDate,
    bmr: row.bmr,
    tdee: row.tdee,
    dailyCalories: row.dailyCalories,
    proteinGrams: row.proteinGrams,
    carbGrams: row.carbGrams,
    fatGrams: row.fatGrams,
    focusAreas: asFocusAreas(row.focusAreas),
    skinType: row.skinType,
    skinConcern: asConcern(row.skinConcern),
    sleepBaseline: row.sleepBaseline,
    sleepBand: asSleepBand(row.sleepBand),
    hydrationBaselineLiters: row.hydrationBaselineLiters,
    waterBand: asWaterBand(row.waterBand),
    faceShape: row.faceShape,
    onboardingCompletedAt: row.onboardingCompletedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function jsonRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  return value as Record<string, unknown>;
}

function serializeScan(row: {
  id: string;
  userId: string;
  frontPhotoUrl: string | null;
  sidePhotoUrl: string | null;
  frontMeta: unknown;
  sideMeta: unknown;
  overallScore: number;
  potentialScore: number;
  jawlineScore: number;
  skinScore: number;
  symmetryScore: number;
  eyesScore: number;
  hairScore: number;
  harmonyScore: number;
  topBottleneckTitle: string;
  topBottleneckAdvice: string;
  bottleneckKey: string;
  faceShape: FaceShape;
  metricNotes: unknown;
  source: string | null;
  scoringMode: string;
  concerns?: unknown;
  scannedAt: Date;
  createdAt: Date;
}): FaceScanRecord {
  return {
    id: row.id,
    userId: row.userId,
    frontPhotoUrl: row.frontPhotoUrl,
    sidePhotoUrl: row.sidePhotoUrl,
    frontMeta: jsonRecord(row.frontMeta),
    sideMeta: jsonRecord(row.sideMeta),
    overallScore: row.overallScore,
    potentialScore: row.potentialScore,
    jawline: row.jawlineScore,
    skin: row.skinScore,
    symmetry: row.symmetryScore,
    eyes: row.eyesScore,
    hair: row.hairScore,
    harmony: row.harmonyScore,
    topBottleneck: {
      key: (row.bottleneckKey as FaceScanRecord["topBottleneck"]["key"]) ?? "harmony",
      title: row.topBottleneckTitle,
      advice: row.topBottleneckAdvice,
    },
    faceShape: row.faceShape,
    metricNotes: (row.metricNotes ?? {}) as FaceScanRecord["metricNotes"],
    source: row.source,
    scoringMode: row.scoringMode === "vision" ? "vision" : "deterministic",
    concerns: normalizeConcerns(row.concerns),
    scannedAt: row.scannedAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
  };
}

export async function findUserByEmail(email: string): Promise<StoredUser | null> {
  if ((await storeMode()) === "memory") {
    return memory.users.find((user) => user.email === email) ?? null;
  }
  const row = await prisma.userProfile.findUnique({ where: { email } });
  return row ? serializeUser(row) : null;
}

export async function findUserById(id: string): Promise<StoredUser | null> {
  if ((await storeMode()) === "memory") {
    return memory.users.find((user) => user.id === id) ?? null;
  }
  const row = await prisma.userProfile.findUnique({ where: { id } });
  return row ? serializeUser(row) : null;
}

export async function findUserByToken(token: string): Promise<StoredUser | null> {
  if ((await storeMode()) === "memory") {
    return memory.users.find((user) => user.sessionToken === token) ?? null;
  }
  const row = await prisma.userProfile.findUnique({ where: { sessionToken: token } });
  return row ? serializeUser(row) : null;
}

export async function createUser(input: {
  email: string;
  displayName?: string;
}): Promise<StoredUser> {
  const now = new Date();
  if ((await storeMode()) === "memory") {
    const user: StoredUser = {
      id: newId("user"),
      email: input.email,
      displayName: input.displayName ?? null,
      sessionToken: newToken(),
      sex: null,
      age: null,
      heightCm: null,
      weightKg: null,
      targetWeightKg: null,
      workoutFrequency: null,
      goal: null,
      birthDate: null,
      bmr: null,
      tdee: null,
      dailyCalories: null,
      proteinGrams: null,
      carbGrams: null,
      fatGrams: null,
      focusAreas: [],
      skinType: null,
      skinConcern: null,
      sleepBaseline: null,
      sleepBand: null,
      hydrationBaselineLiters: null,
      waterBand: null,
      faceShape: null,
      onboardingCompletedAt: null,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };
    memory.users.push(user);
    return user;
  }

  const row = await prisma.userProfile.create({
    data: {
      email: input.email,
      displayName: input.displayName,
      sessionToken: newToken(),
      focusAreas: [],
    },
  });
  return serializeUser(row);
}

export async function updateUser(
  id: string,
  data: Partial<Omit<StoredUser, "id" | "email" | "sessionToken" | "createdAt">>,
): Promise<StoredUser> {
  if ((await storeMode()) === "memory") {
    const index = memory.users.findIndex((user) => user.id === id);
    const current = memory.users[index];
    if (!current) {
      throw new Error("User not found");
    }
    const next = {
      ...current,
      ...data,
      updatedAt: new Date().toISOString(),
    };
    memory.users[index] = next;
    return next;
  }

  const row = await prisma.userProfile.update({
    where: { id },
    data: {
      displayName: data.displayName,
      sex: data.sex,
      age: data.age,
      heightCm: data.heightCm,
      weightKg: data.weightKg,
      targetWeightKg: data.targetWeightKg,
      workoutFrequency: data.workoutFrequency,
      goal: data.goal,
      birthDate: data.birthDate,
      bmr: data.bmr,
      tdee: data.tdee,
      dailyCalories: data.dailyCalories,
      proteinGrams: data.proteinGrams,
      carbGrams: data.carbGrams,
      fatGrams: data.fatGrams,
      focusAreas: data.focusAreas,
      skinType: data.skinType,
      skinConcern: data.skinConcern,
      sleepBaseline: data.sleepBaseline,
      sleepBand: data.sleepBand,
      hydrationBaselineLiters: data.hydrationBaselineLiters,
      waterBand: data.waterBand,
      faceShape: data.faceShape,
      onboardingCompletedAt: data.onboardingCompletedAt
        ? new Date(data.onboardingCompletedAt)
        : data.onboardingCompletedAt === null
          ? null
          : undefined,
    },
  });
  return serializeUser(row);
}

export async function listScans(userId: string): Promise<FaceScanRecord[]> {
  if ((await storeMode()) === "memory") {
    return memory.scans
      .filter((scan) => scan.userId === userId)
      .sort((a, b) => b.scannedAt.localeCompare(a.scannedAt));
  }
  const rows = await prisma.faceScan.findMany({
    where: { userId },
    orderBy: { scannedAt: "desc" },
  });
  return rows.map(serializeScan);
}

export async function getScan(
  userId: string,
  id: string,
): Promise<FaceScanRecord | null> {
  if ((await storeMode()) === "memory") {
    return memory.scans.find((scan) => scan.userId === userId && scan.id === id) ?? null;
  }
  const row = await prisma.faceScan.findFirst({ where: { id, userId } });
  return row ? serializeScan(row) : null;
}

export async function createScan(
  scan: Omit<FaceScanRecord, "id" | "createdAt">,
): Promise<FaceScanRecord> {
  const createdAt = new Date().toISOString();
  if ((await storeMode()) === "memory") {
    const stored: FaceScanRecord = { ...scan, id: newId("scan"), createdAt };
    memory.scans.push(stored);
    return stored;
  }
  const row = await prisma.faceScan.create({
    data: {
      userId: scan.userId,
      frontPhotoUrl: scan.frontPhotoUrl,
      sidePhotoUrl: scan.sidePhotoUrl,
      frontMeta: (scan.frontMeta ?? undefined) as Prisma.InputJsonValue | undefined,
      sideMeta: (scan.sideMeta ?? undefined) as Prisma.InputJsonValue | undefined,
      overallScore: scan.overallScore,
      potentialScore: scan.potentialScore,
      jawlineScore: scan.jawline,
      skinScore: scan.skin,
      symmetryScore: scan.symmetry,
      eyesScore: scan.eyes,
      hairScore: scan.hair,
      harmonyScore: scan.harmony,
      topBottleneckTitle: scan.topBottleneck.title,
      topBottleneckAdvice: scan.topBottleneck.advice,
      bottleneckKey: scan.topBottleneck.key,
      faceShape: scan.faceShape,
      metricNotes: scan.metricNotes as Prisma.InputJsonValue,
      source: scan.source,
      scoringMode: scan.scoringMode,
      concerns: (scan.concerns ?? []) as Prisma.InputJsonValue,
      scannedAt: new Date(scan.scannedAt),
    },
  });
  return serializeScan(row);
}

export async function listProtocolItems(userId: string): Promise<StoredProtocolItem[]> {
  if ((await storeMode()) === "memory") {
    return memory.protocol
      .filter((item) => item.userId === userId)
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }
  const rows = await prisma.protocolItem.findMany({
    where: { userId },
    orderBy: { sortOrder: "asc" },
  });
  return rows.map((row) => ({
    id: row.id,
    userId: row.userId,
    title: row.title,
    detail: row.detail,
    timeOfDay: timeOfDaySchema.parse(row.timeOfDay),
    pillar: protocolPillarSchema.parse(row.pillar),
    drillId: asDrill(row.drillId),
    sortOrder: row.sortOrder,
    custom: row.custom,
    createdAt: row.createdAt.toISOString(),
  }));
}

export async function replaceSeededProtocol(
  userId: string,
  items: Array<Omit<StoredProtocolItem, "id" | "userId" | "createdAt" | "custom">>,
): Promise<void> {
  if ((await storeMode()) === "memory") {
    memory.protocol = memory.protocol.filter(
      (item) => item.userId !== userId || item.custom,
    );
    const createdAt = new Date().toISOString();
    for (const item of items) {
      memory.protocol.push({
        ...item,
        id: newId("proto"),
        userId,
        custom: false,
        createdAt,
      });
    }
    return;
  }

  await prisma.protocolItem.deleteMany({ where: { userId, custom: false } });
  await prisma.protocolItem.createMany({
    data: items.map((item) => ({
      userId,
      title: item.title,
      detail: item.detail,
      timeOfDay: item.timeOfDay,
      pillar: item.pillar,
      drillId: item.drillId,
      sortOrder: item.sortOrder,
      custom: false,
    })),
  });
}

export async function createProtocolItem(
  item: Omit<StoredProtocolItem, "id" | "createdAt">,
): Promise<StoredProtocolItem> {
  const createdAt = new Date().toISOString();
  if ((await storeMode()) === "memory") {
    const stored = { ...item, id: newId("proto"), createdAt };
    memory.protocol.push(stored);
    return stored;
  }
  const row = await prisma.protocolItem.create({
    data: {
      userId: item.userId,
      title: item.title,
      detail: item.detail,
      timeOfDay: item.timeOfDay,
      pillar: item.pillar,
      drillId: item.drillId,
      sortOrder: item.sortOrder,
      custom: item.custom,
    },
  });
  return {
    id: row.id,
    userId: row.userId,
    title: row.title,
    detail: row.detail,
    timeOfDay: timeOfDaySchema.parse(row.timeOfDay),
    pillar: protocolPillarSchema.parse(row.pillar),
    drillId: asDrill(row.drillId),
    sortOrder: row.sortOrder,
    custom: row.custom,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function getProtocolItem(
  userId: string,
  id: string,
): Promise<StoredProtocolItem | null> {
  const items = await listProtocolItems(userId);
  return items.find((item) => item.id === id) ?? null;
}

export async function listCompletions(
  userId: string,
  date?: string,
): Promise<StoredCompletion[]> {
  if ((await storeMode()) === "memory") {
    return memory.completions.filter(
      (item) => item.userId === userId && (!date || item.date === date),
    );
  }
  const rows = await prisma.protocolCompletion.findMany({
    where: {
      userId,
      ...(date ? { date: dateOnly(date) } : {}),
    },
  });
  return rows.map((row) => ({
    protocolItemId: row.protocolItemId,
    userId: row.userId,
    date: isoFromDate(row.date),
    completed: row.completed,
    completedAt: row.completedAt?.toISOString() ?? null,
  }));
}

export async function upsertCompletion(input: StoredCompletion): Promise<StoredCompletion> {
  if ((await storeMode()) === "memory") {
    const index = memory.completions.findIndex(
      (item) =>
        item.protocolItemId === input.protocolItemId && item.date === input.date,
    );
    if (index >= 0) {
      memory.completions[index] = input;
    } else {
      memory.completions.push(input);
    }
    return input;
  }

  const row = await prisma.protocolCompletion.upsert({
    where: {
      protocolItemId_date: {
        protocolItemId: input.protocolItemId,
        date: dateOnly(input.date),
      },
    },
    create: {
      userId: input.userId,
      protocolItemId: input.protocolItemId,
      date: dateOnly(input.date),
      completed: input.completed,
      completedAt: input.completedAt ? new Date(input.completedAt) : null,
    },
    update: {
      completed: input.completed,
      completedAt: input.completedAt ? new Date(input.completedAt) : null,
    },
  });
  return {
    protocolItemId: row.protocolItemId,
    userId: row.userId,
    date: isoFromDate(row.date),
    completed: row.completed,
    completedAt: row.completedAt?.toISOString() ?? null,
  };
}

export async function createDrill(session: Omit<StoredDrill, "id">): Promise<StoredDrill> {
  if ((await storeMode()) === "memory") {
    const stored = { ...session, id: newId("drill") };
    memory.drills.push(stored);
    return stored;
  }
  const row = await prisma.drillSession.create({
    data: {
      userId: session.userId,
      drillId: session.drillId,
      title: session.title,
      durationSeconds: session.durationSeconds,
      protocolItemId: session.protocolItemId,
      completedAt: new Date(session.completedAt),
    },
  });
  return {
    id: row.id,
    userId: row.userId,
    drillId: drillIdSchema.parse(row.drillId),
    title: row.title,
    durationSeconds: row.durationSeconds,
    protocolItemId: row.protocolItemId,
    completedAt: row.completedAt.toISOString(),
  };
}

export async function getDebloat(
  userId: string,
  date: string,
): Promise<StoredDebloat | null> {
  if ((await storeMode()) === "memory") {
    const row = memory.debloat.find((item) => item.userId === userId && item.date === date);
    return row ?? null;
  }
  const row = await prisma.dailyDebloatLog.findUnique({
    where: { userId_date: { userId, date: dateOnly(date) } },
  });
  if (!row) {
    return null;
  }
  return {
    date,
    hydrationLiters: row.hydrationLiters,
    hydrationTargetLiters: row.hydrationTargetLiters,
    sodiumMg: row.sodiumMg,
    calories: row.calories,
    proteinGrams: row.proteinGrams,
    debloatScore: row.debloatScore,
    debloatStatus: row.debloatStatus,
  };
}

export async function saveDebloat(
  userId: string,
  log: StoredDebloat,
): Promise<StoredDebloat> {
  if ((await storeMode()) === "memory") {
    const index = memory.debloat.findIndex(
      (item) => item.userId === userId && item.date === log.date,
    );
    const stored = { ...log, userId };
    if (index >= 0) {
      memory.debloat[index] = stored;
    } else {
      memory.debloat.push(stored);
    }
    return log;
  }

  const row = await prisma.dailyDebloatLog.upsert({
    where: { userId_date: { userId, date: dateOnly(log.date) } },
    create: {
      userId,
      date: dateOnly(log.date),
      hydrationLiters: log.hydrationLiters,
      hydrationTargetLiters: log.hydrationTargetLiters,
      sodiumMg: log.sodiumMg,
      calories: log.calories,
      proteinGrams: log.proteinGrams,
      debloatScore: log.debloatScore,
      debloatStatus: log.debloatStatus,
    },
    update: {
      hydrationLiters: log.hydrationLiters,
      hydrationTargetLiters: log.hydrationTargetLiters,
      sodiumMg: log.sodiumMg,
      calories: log.calories,
      proteinGrams: log.proteinGrams,
      debloatScore: log.debloatScore,
      debloatStatus: log.debloatStatus,
    },
  });
  return {
    date: log.date,
    hydrationLiters: row.hydrationLiters,
    hydrationTargetLiters: row.hydrationTargetLiters,
    sodiumMg: row.sodiumMg,
    calories: row.calories,
    proteinGrams: row.proteinGrams,
    debloatScore: row.debloatScore,
    debloatStatus: row.debloatStatus,
  };
}

export async function listMeals(userId: string, date?: string): Promise<MealLogRecord[]> {
  if ((await storeMode()) === "memory") {
    return memory.meals
      .filter((meal) => meal.userId === userId && (!date || meal.date === date))
      .sort((a, b) => b.loggedAt.localeCompare(a.loggedAt));
  }
  const rows = await prisma.mealLog.findMany({
    where: {
      userId,
      ...(date ? { date: dateOnly(date) } : {}),
    },
    orderBy: { loggedAt: "desc" },
  });
  return rows.map((row) => ({
    id: row.id,
    userId: row.userId,
    name: row.name,
    calories: row.calories,
    proteinGrams: row.proteinGrams,
    carbGrams: row.carbGrams,
    fatGrams: row.fatGrams,
    sodiumMg: row.sodiumMg,
    bloatRisk: row.bloatRisk,
    bloatScore: row.bloatScore,
    bloatTip: row.bloatTip,
    date: isoFromDate(row.date),
    loggedAt: row.loggedAt.toISOString(),
  }));
}

export async function createMeal(
  meal: Omit<MealLogRecord, "id" | "loggedAt">,
): Promise<MealLogRecord> {
  const loggedAt = new Date().toISOString();
  if ((await storeMode()) === "memory") {
    const stored = { ...meal, id: newId("meal"), loggedAt };
    memory.meals.push(stored);
    return stored;
  }
  const row = await prisma.mealLog.create({
    data: {
      userId: meal.userId,
      name: meal.name,
      calories: meal.calories,
      proteinGrams: meal.proteinGrams,
      carbGrams: meal.carbGrams,
      fatGrams: meal.fatGrams,
      sodiumMg: meal.sodiumMg,
      bloatRisk: meal.bloatRisk,
      bloatScore: meal.bloatScore,
      bloatTip: meal.bloatTip,
      date: dateOnly(meal.date),
    },
  });
  return {
    id: row.id,
    userId: row.userId,
    name: row.name,
    calories: row.calories,
    proteinGrams: row.proteinGrams,
    carbGrams: row.carbGrams,
    fatGrams: row.fatGrams,
    sodiumMg: row.sodiumMg,
    bloatRisk: row.bloatRisk,
    bloatScore: row.bloatScore,
    bloatTip: row.bloatTip,
    date: isoFromDate(row.date),
    loggedAt: row.loggedAt.toISOString(),
  };
}

export async function listCoachMessages(userId: string): Promise<StoredCoachMessage[]> {
  if ((await storeMode()) === "memory") {
    return memory.coach
      .filter((message) => message.userId === userId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }
  const rows = await prisma.coachMessage.findMany({
    where: { userId },
    orderBy: { createdAt: "asc" },
  });
  return rows.map((row) => ({
    id: row.id,
    userId: row.userId,
    role: row.role,
    content: row.content,
    createdAt: row.createdAt.toISOString(),
  }));
}

export async function createCoachMessage(
  message: Omit<StoredCoachMessage, "id" | "createdAt">,
): Promise<StoredCoachMessage> {
  const createdAt = new Date().toISOString();
  if ((await storeMode()) === "memory") {
    const stored = { ...message, id: newId("coach"), createdAt };
    memory.coach.push(stored);
    return stored;
  }
  const row = await prisma.coachMessage.create({
    data: {
      userId: message.userId,
      role: message.role,
      content: message.content,
    },
  });
  return {
    id: row.id,
    userId: row.userId,
    role: row.role,
    content: row.content,
    createdAt: row.createdAt.toISOString(),
  };
}

export function publicProfile(user: StoredUser): UserProfile {
  const { sessionToken: _token, ...profile } = user;
  return profile;
}

export function withCompletion(
  item: StoredProtocolItem,
  completion: StoredCompletion | undefined,
): ProtocolChecklistItem {
  return {
    ...item,
    completed: completion?.completed ?? false,
    completedAt: completion?.completed ? completion.completedAt : null,
  };
}

export async function revokeSession(user:StoredUser){
 const sessionToken=newToken();
 if (memory.users.includes(user)) {user.sessionToken=sessionToken;return;}
 await prisma.userProfile.updateMany({where:{id:user.id,sessionToken:user.sessionToken},data:{sessionToken}});
}
