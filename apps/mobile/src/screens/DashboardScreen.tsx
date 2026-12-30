import { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import {
  FACE_SHAPE_LABELS,
  formatScore,
  generateFaceScan,
  type CustomPlan,
  type FaceScanResult,
  type OnboardingAnswers,
} from "@pelican/shared";
import {
  fetchProtocolRemote,
  logHydrationRemote,
  pingApi,
  toggleProtocolRemote,
} from "../api";
import { DrillTimer } from "../components/DrillTimer";
import { TabBar, type AppTab } from "../components/TabBar";
import { openManageSubscription } from "../billing";
import { exerciseById, type ExerciseId } from "../exercises";
import { ExerciseScreen } from "./ExerciseScreen";
import { hapticLight, hapticSuccess } from "../haptics";
import {
  DRILLS,
  buildDailyChecklist,
  type Drill,
  type DrillId,
} from "../protocol";
import {
  appendScan,
  emptyDailyState,
  readCoachMarksDone,
  readCoachMessages,
  readDailyState,
  readDashboardUiState,
  readScanHistory,
  writeCoachMarksDone,
  todayKey,
  writeCoachMessages,
  writeDailyState,
  writeDashboardUiState,
  writeScanHistory,
  type CoachMessage,
  type DailyState,
} from "../storage";
import { editorial } from "../theme";
import { CoachTab } from "./CoachTab";
import { MealsTab } from "./MealsTab";
import { MealPlanScreen } from "./MealPlanScreen";
import { MealSnapSheet } from "./MealSnapSheet";
import { PaywallScreen } from "./PaywallScreen";
import { ProtocolTab } from "./ProtocolTab";
import { ScanTab } from "./ScanTab";
import { TodayTab } from "./TodayTab";

function ensureScan(answers: OnboardingAnswers): FaceScanResult {
  return answers.faceScan ?? generateFaceScan(answers);
}

export function DashboardScreen({
  plan,
  answers,
  onReplay,
}: {
  plan: CustomPlan;
  answers: OnboardingAnswers;
  onReplay: () => void;
}) {
  const [tab, setTab] = useState<AppTab>("today");
  const [daily, setDaily] = useState<DailyState | null>(null);
  const [scans, setScans] = useState<FaceScanResult[]>([]);
  const [messages, setMessages] = useState<CoachMessage[]>([]);
  const [drill, setDrill] = useState<Drill | null>(null);
  const [exerciseId, setExerciseId] = useState<ExerciseId | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [coachStep, setCoachStep] = useState<number | null>(null);
  const [offline, setOffline] = useState(false);
  const [overlay, setOverlay] = useState<"meal-plan" | "snap" | "paywall" | null>(
    null,
  );
  const [protocolIds, setProtocolIds] = useState<Record<string, string>>({});
  const scan = scans[scans.length - 1] ?? ensureScan(answers);
  const checklist = useMemo(() => buildDailyChecklist(answers), [answers]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [nextDaily, history, coach, ui, online] = await Promise.all([
          readDailyState(),
          readScanHistory(),
          readCoachMessages(),
          readDashboardUiState(),
          pingApi(),
        ]);
        if (cancelled) {
          return;
        }
        setOffline(!online);
        const remoteProtocol = online ? await fetchProtocolRemote() : null;
        if (remoteProtocol) {
          const map: Record<string, string> = {};
          for (const item of checklist) {
            const match = remoteProtocol.find((remote) => remote.title === item.title);
            if (match) {
              map[item.id] = match.id;
            }
          }
          setProtocolIds(map);
        }
        const seeded =
          history.length > 0 ? history : [ensureScan(answers)];
        if (history.length === 0) {
          try {
            await writeScanHistory(seeded);
          } catch {
            // Dashboard should still render if scan history cannot be saved.
          }
        }
        setDaily(nextDaily);
        setScans(seeded);
        const marksDone = await readCoachMarksDone();
        if (!marksDone) {
          setCoachStep(0);
        }
        setTab(ui.scanCapturing ? "scan" : ui.tab);
        if (coach.length === 0) {
          const latest = seeded[seeded.length - 1];
          const welcome: CoachMessage[] = latest
            ? [
                {
                  id: "welcome",
                  role: "coach",
                  text: `Your scan is ${formatScore(latest.overall)} with potential ${formatScore(latest.potential)}. Face shape ${FACE_SHAPE_LABELS[latest.faceShape]}. This week's lever: ${latest.bottleneckTitle}. Plan: ${plan.dailyCalories} kcal and ${plan.proteinGrams}g protein.`,
                  createdAt: new Date().toISOString(),
                },
              ]
            : [];
          setMessages(welcome);
          void writeCoachMessages(welcome);
        } else {
          setMessages(coach);
        }
      } catch {
        if (!cancelled) {
          const seeded = [ensureScan(answers)];
          setDaily(emptyDailyState());
          setScans(seeded);
          setOffline(true);
        }
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [answers, checklist, plan.dailyCalories, plan.proteinGrams]);

  async function persistDaily(next: DailyState) {
    const today = todayKey();
    const doneCount = checklist.filter((item) => next.checklist[item.id]).length;
    const completedDays =
      doneCount > 0 && !next.completedDays.includes(today)
        ? [...next.completedDays, today]
        : next.completedDays;
    const saved = { ...next, date: today, completedDays };
    setDaily(saved);
    try {
      await writeDailyState(saved);
    } catch {
      // In-memory dashboard state already updated.
    }
  }

  async function toggleItem(id: string) {
    if (!daily) {
      return;
    }
    const checked = !daily.checklist[id];
    if (checked) {
      void hapticSuccess();
    }
    await persistDaily({
      ...daily,
      checklist: { ...daily.checklist, [id]: checked },
    });
    const remoteId = protocolIds[id];
    if (remoteId) {
      const ok = await toggleProtocolRemote(remoteId, checked);
      if (!ok) {
        setOffline(true);
      }
    }
  }

  async function markDrill(nextDrill: Drill) {
    if (!daily) {
      return;
    }
    await persistDaily({
      ...daily,
      checklist: { ...daily.checklist, [nextDrill.checklistId]: true },
    });
  }

  function logMealLocal(meal: {
    label: string;
    calories: number;
    protein: number;
    sodiumMg: number;
  }) {
    if (!daily) {
      return;
    }
    void persistDaily({
      ...daily,
      calories: daily.calories + meal.calories,
      protein: daily.protein + meal.protein,
      sodiumMg: daily.sodiumMg + meal.sodiumMg,
      meals: [
        ...daily.meals,
        {
          id: `meal-${daily.meals.length + 1}`,
          label: meal.label,
          calories: meal.calories,
          protein: meal.protein,
          sodiumMg: meal.sodiumMg,
          loggedAt: new Date().toISOString(),
        },
      ],
    });
  }

  if (!daily) {
    return <View style={styles.root} />;
  }

  if (overlay === "paywall") {
    return <PaywallScreen onDone={() => setOverlay(null)} onClose={() => setOverlay(null)} />;
  }
  if (overlay === "meal-plan") {
    return (
      <MealPlanScreen
        answers={answers}
        plan={plan}
        onClose={() => setOverlay(null)}
        onOpenPaywall={() => setOverlay("paywall")}
        onLogged={(meal) => {
          logMealLocal(meal);
          setOverlay(null);
        }}
      />
    );
  }
  if (exerciseId) {
    const exercise = exerciseById(exerciseId);
    if (exercise) {
      return <ExerciseScreen exercise={exercise} onClose={() => setExerciseId(null)} />;
    }
  }
  if (profileOpen) {
    return (
      <View style={styles.profile}>
        <Pressable onPress={() => setProfileOpen(false)}>
          <Text style={styles.profileClose}>Close</Text>
        </Pressable>
        <Text style={styles.profileTitle}>Profile</Text>
        <Text style={styles.profileLine}>{plan.headline}</Text>
        <Pressable
          style={styles.profileBtn}
          onPress={() => {
            setProfileOpen(false);
            setOverlay("paywall");
          }}
        >
          <Text style={styles.profileBtnLabel}>Plans</Text>
        </Pressable>
        <Pressable
          style={styles.profileBtn}
          onPress={() => {
            void openManageSubscription();
          }}
        >
          <Text style={styles.profileBtnLabel}>Manage subscription</Text>
        </Pressable>
        <Pressable style={styles.profileBtn} onPress={onReplay}>
          <Text style={styles.profileBtnLabel}>Replay onboarding</Text>
        </Pressable>
      </View>
    );
  }
  if (overlay === "snap") {
    return (
      <MealSnapSheet
        diet={answers.diet}
        onClose={() => setOverlay(null)}
        onLogged={(meal) => {
          logMealLocal(meal);
          setOverlay(null);
        }}
      />
    );
  }

  return (
    <View style={styles.root}>
      {offline ? <Text style={styles.offline}>Offline · using saved data</Text> : null}
      <View style={styles.body}>
        {tab === "today" ? (
          <TodayTab
            answers={answers}
            plan={plan}
            scan={scan}
            daily={daily}
            scans={scans}
            onToggle={(id) => void toggleItem(id)}
            onAddWater={() => {
              void hapticLight();
              void persistDaily({ ...daily, waterMl: daily.waterMl + 250 });
              void logHydrationRemote(0.25).then((ok) => {
                if (!ok) setOffline(true);
              });
            }}
            onLogMeal={() => {
              void hapticLight();
              setOverlay("snap");
            }}
            onOpenScan={() => setTab("scan")}
            onOpenPlan={() => setOverlay("meal-plan")}
            onOpenRoutine={() => setTab("protocol")}
            onOpenProfile={() => setProfileOpen(true)}
            onStartDrill={(id: DrillId) => {
              setDrill(DRILLS.find((item) => item.id === id) ?? null);
            }}
          />
        ) : null}
        {tab === "scan" ? (
          <ScanTab
            answers={answers}
            scans={scans}
            onOpenPaywall={() => setOverlay("paywall")}
            onScan={(next) => {
              void appendScan(next).then(setScans);
            }}
          />
        ) : null}
        {tab === "protocol" ? (
          <ProtocolTab
            answers={answers}
            onOpenExercise={(id) => setExerciseId(id)}
          />
        ) : null}
        {tab === "meals" ? <MealsTab daily={daily} plan={plan} onScan={() => setOverlay("snap")} onPlan={() => setOverlay("meal-plan")} /> : null}
        {tab === "coach" ? (
          <CoachTab
            answers={answers}
            plan={plan}
            scan={scan}
            messages={messages}
            onMessages={(next) => {
              setMessages(next);
              void writeCoachMessages(next);
            }}
            onReplay={onReplay}
            onOpenPaywall={() => setOverlay("paywall")}
          />
        ) : null}
      </View>
      {coachStep != null ? (
        <View style={styles.coach}>
          <Text style={styles.coachTitle}>
            {coachStep === 0
              ? "Start with Scan"
              : coachStep === 1
                ? "Then open Routine"
                : "Scan your food in Meals"}
          </Text>
          <Pressable
            style={styles.profileBtn}
            onPress={() => {
              if (coachStep >= 2) {
                setCoachStep(null);
                void writeCoachMarksDone();
                return;
              }
              setCoachStep(coachStep + 1);
            }}
          >
            <Text style={styles.profileBtnLabel}>{coachStep >= 2 ? "Got it" : "Next"}</Text>
          </Pressable>
        </View>
      ) : null}
      <TabBar
        tab={tab}
        onChange={(next) => {
          setTab(next);
          void readDashboardUiState().then((ui) =>
            writeDashboardUiState({ ...ui, tab: next }),
          );
        }}
      />
      <DrillTimer
        key={drill?.id ?? "idle"}
        drill={drill}
        visible={Boolean(drill)}
        onClose={() => setDrill(null)}
        onComplete={(finished) => {
          void markDrill(finished);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: editorial.canvas },
  body: { flex: 1 },
  offline: {
    textAlign: "center",
    fontSize: 12,
    color: editorial.muted,
    paddingTop: 6,
  },
  profile: { flex: 1, padding: 20, gap: 12, backgroundColor: editorial.canvas },
  profileClose: { color: editorial.subtitle },
  profileTitle: { fontSize: 28, fontWeight: "500", color: editorial.ink },
  profileLine: { fontSize: 15, color: editorial.subtitle },
  profileBtn: {
    height: 48,
    borderRadius: 999,
    backgroundColor: editorial.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  profileBtnLabel: { color: "#FFFFFF", fontWeight: "500" },
  coach: {
    position: "absolute",
    left: 16,
    right: 16,
    bottom: 84,
    backgroundColor: editorial.ink,
    borderRadius: 18,
    padding: 16,
    gap: 10,
  },
  coachTitle: { color: "#FFFFFF", fontSize: 16, fontWeight: "500" },
});
