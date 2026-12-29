import { useEffect, useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import {
  FACE_SHAPE_LABELS,
  formatScore,
  generateFaceScan,
  type CustomPlan,
  type FaceScanResult,
  type OnboardingAnswers,
} from "@pelican/shared";
import { DrillTimer } from "../components/DrillTimer";
import { TabBar, type AppTab } from "../components/TabBar";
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
  readCoachMessages,
  readDailyState,
  readDashboardUiState,
  readScanHistory,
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
  const scan = scans[scans.length - 1] ?? ensureScan(answers);
  const checklist = useMemo(() => buildDailyChecklist(answers), [answers]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [nextDaily, history, coach, ui] = await Promise.all([
          readDailyState(),
          readScanHistory(),
          readCoachMessages(),
          readDashboardUiState(),
        ]);
        if (cancelled) {
          return;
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
        }
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [answers, plan.dailyCalories, plan.proteinGrams]);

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

  if (!daily) {
    return <View style={styles.root} />;
  }

  return (
    <View style={styles.root}>
      <View style={styles.body}>
        {tab === "today" ? (
          <TodayTab
            answers={answers}
            plan={plan}
            scan={scan}
            daily={daily}
            onToggle={(id) => void toggleItem(id)}
            onAddWater={() => {
              void hapticLight();
              void persistDaily({ ...daily, waterMl: daily.waterMl + 250 });
            }}
            onLogMeal={() => {
              void hapticLight();
              const meal = {
                id: `meal-${daily.meals.length + 1}`,
                label: "Debloat plate",
                calories: 420,
                protein: 32,
                sodiumMg: 480,
                loggedAt: new Date().toISOString(),
              };
              void persistDaily({
                ...daily,
                calories: daily.calories + meal.calories,
                protein: daily.protein + meal.protein,
                sodiumMg: daily.sodiumMg + meal.sodiumMg,
                meals: [...daily.meals, meal],
              });
            }}
            onOpenScan={() => setTab("scan")}
            onStartDrill={(id: DrillId) => {
              setDrill(DRILLS.find((item) => item.id === id) ?? null);
            }}
          />
        ) : null}
        {tab === "scan" ? (
          <ScanTab
            answers={answers}
            scans={scans}
            onScan={(next) => {
              void appendScan(next).then(setScans);
            }}
          />
        ) : null}
        {tab === "protocol" ? (
          <ProtocolTab
            answers={answers}
            onStartDrill={(id) => {
              setDrill(DRILLS.find((item) => item.id === id) ?? null);
            }}
          />
        ) : null}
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
          />
        ) : null}
      </View>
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
});
