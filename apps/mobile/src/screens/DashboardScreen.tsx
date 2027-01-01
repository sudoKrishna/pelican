import { useEffect, useMemo, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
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
import { ScreenCanvas } from "../components/ui";
import { tokens } from "../theme";
import { CoachTab } from "./CoachTab";
import { MealPlanScreen } from "./MealPlanScreen";
import { ProgressTab } from "./ProgressTab";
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
  const [coachOpen, setCoachOpen] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);
  const [plusOpen, setPlusOpen] = useState(false);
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
        setTab(ui.tab);
        if (ui.scanCapturing) {
          setScanOpen(true);
        }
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
    return (
      <ScreenCanvas>
        <PaywallScreen onDone={() => setOverlay(null)} onClose={() => setOverlay(null)} />
      </ScreenCanvas>
    );
  }
  if (overlay === "meal-plan") {
    return (
      <ScreenCanvas>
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
      </ScreenCanvas>
    );
  }
  if (exerciseId) {
    const exercise = exerciseById(exerciseId);
    if (exercise) {
      return (
        <ScreenCanvas>
          <ExerciseScreen exercise={exercise} onClose={() => setExerciseId(null)} />
        </ScreenCanvas>
      );
    }
  }
  if (scanOpen) {
    return (
      <ScreenCanvas>
        <ScanTab
          answers={answers}
          scans={scans}
          onOpenPaywall={() => setOverlay("paywall")}
          onScan={(next) => {
            void appendScan(next).then(setScans);
          }}
        />
        <Pressable style={styles.closeScan} onPress={() => setScanOpen(false)}>
          <Text style={styles.profileClose}>Close scan</Text>
        </Pressable>
      </ScreenCanvas>
    );
  }
  if (coachOpen) {
    return (
      <ScreenCanvas>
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
        <Pressable style={styles.closeScan} onPress={() => setCoachOpen(false)}>
          <Text style={styles.profileClose}>Close coach</Text>
        </Pressable>
      </ScreenCanvas>
    );
  }
  if (overlay === "snap") {
    return (
      <ScreenCanvas>
        <MealSnapSheet
          diet={answers.diet}
          onClose={() => setOverlay(null)}
          onLogged={(meal) => {
            logMealLocal(meal);
            setOverlay(null);
          }}
        />
      </ScreenCanvas>
    );
  }

  const addWater = () => {
    void hapticLight();
    void persistDaily({ ...daily, waterMl: daily.waterMl + 250 });
    void logHydrationRemote(0.25).then((ok) => {
      if (!ok) setOffline(true);
    });
  };

  return (
    <ScreenCanvas>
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
            onAddWater={addWater}
            onLogMeal={() => {
              void hapticLight();
              setOverlay("snap");
            }}
            onOpenScan={() => setScanOpen(true)}
            onOpenPlan={() => setOverlay("meal-plan")}
            onOpenRoutine={() => setTab("protocol")}
            onOpenProfile={() => setTab("profile")}
            onOpenCoach={() => setCoachOpen(true)}
            onStartDrill={(id) => {
              setDrill(DRILLS.find((item) => item.id === id) ?? null);
            }}
          />
        ) : null}
        {tab === "progress" ? (
          <ProgressTab answers={answers} plan={plan} daily={daily} scans={scans} />
        ) : null}
        {tab === "protocol" ? (
          <ProtocolTab
            answers={answers}
            onOpenExercise={(id) => setExerciseId(id)}
          />
        ) : null}
        {tab === "profile" ? (
          <View style={styles.profile}>
            <Text style={styles.profileTitle}>Profile</Text>
            <Text style={styles.profileLine}>{plan.headline}</Text>
            <Pressable style={styles.profileBtn} onPress={() => setOverlay("paywall")}>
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
        ) : null}
      </View>
      {coachStep != null ? (
        <View style={styles.coach}>
          <Text style={styles.coachTitle}>
            {coachStep === 0
              ? "Start with Scan from the plus button"
              : coachStep === 1
                ? "Then open Routine"
                : "Tap plus to snap a meal"}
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
        onPlus={() => setPlusOpen(true)}
        onChange={(next) => {
          setTab(next);
          void readDashboardUiState().then((ui) =>
            writeDashboardUiState({ ...ui, tab: next }),
          );
        }}
      />
      <Modal visible={plusOpen} transparent animationType="slide" onRequestClose={() => setPlusOpen(false)}>
        <Pressable style={styles.sheetScrim} onPress={() => setPlusOpen(false)}>
          <View style={styles.sheet}>
            {[
              { label: "Snap a meal", run: () => setOverlay("snap") },
              { label: "Scan face", run: () => setScanOpen(true) },
              { label: "Log water", run: addWater },
              { label: "Log weight", run: () => setTab("progress") },
              { label: "Search food", run: () => setOverlay("snap") },
              { label: "Coach", run: () => setCoachOpen(true) },
            ].map((action) => (
              <Pressable
                key={action.label}
                style={styles.sheetRow}
                onPress={() => {
                  setPlusOpen(false);
                  action.run();
                }}
              >
                <Text style={styles.sheetLabel}>{action.label}</Text>
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>
      <DrillTimer
        key={drill?.id ?? "idle"}
        drill={drill}
        visible={Boolean(drill)}
        onClose={() => setDrill(null)}
        onComplete={(finished) => {
          void markDrill(finished);
        }}
      />
    </ScreenCanvas>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  body: { flex: 1 },
  offline: {
    textAlign: "center",
    fontSize: 12,
    color: tokens.color.muted,
    paddingTop: 6,
  },
  profile: { flex: 1, padding: 20, gap: 12 },
  profileClose: { color: tokens.color.secondary, padding: 16 },
  closeScan: { position: "absolute", top: 8, right: 8 },
  profileTitle: { fontSize: 28, fontWeight: "700", color: tokens.color.ink },
  profileLine: { fontSize: 15, color: tokens.color.secondary },
  profileBtn: {
    height: 48,
    borderRadius: 999,
    backgroundColor: tokens.color.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  profileBtnLabel: { color: "#FFFFFF", fontWeight: "600" },
  coach: {
    position: "absolute",
    left: 16,
    right: 16,
    bottom: 96,
    backgroundColor: tokens.color.ink,
    borderRadius: 22,
    padding: 16,
    gap: 10,
  },
  coachTitle: { color: "#FFFFFF", fontSize: 16, fontWeight: "600" },
  sheetScrim: { flex: 1, justifyContent: "flex-end", backgroundColor: tokens.color.overlay },
  sheet: {
    backgroundColor: tokens.color.card,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 20,
    gap: 8,
    paddingBottom: 28,
  },
  sheetRow: {
    minHeight: 52,
    borderRadius: 20,
    backgroundColor: tokens.color.canvasTop,
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  sheetLabel: { fontSize: 16, fontWeight: "600", color: tokens.color.ink },
});
