import { useEffect, useMemo, useState } from "react";
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  computeProgress,
  createPlanMilestones,
  getSpotlight,
  SAMPLE_STREAK,
  type CustomPlan,
  type Dashboard,
  type OnboardingAnswers,
} from "@pelican/shared";
import { MacroRings } from "../components/MacroRings";
import {
  readLocalDashboard,
  toggleLocalMilestone,
  writeLocalDashboard,
} from "../fallback";
import { t } from "../i18n";
import type { ThemeColors, ThemeName } from "../theme";
import pelicanLogo from "../../assets/pelican-logo.jpg";

function formatEyebrow(date: Date) {
  return date
    .toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
    })
    .toUpperCase();
}

function Pill({
  label,
  onPress,
  background,
  color,
  disabled,
}: {
  label: string;
  onPress?: () => void;
  background: string;
  color: string;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[styles.pill, { backgroundColor: background, opacity: disabled ? 0.55 : 1 }]}
    >
      <Text style={[styles.pillLabel, { color }]}>{label}</Text>
    </Pressable>
  );
}

function dashboardFromPlan(plan: CustomPlan): Dashboard {
  const milestones = createPlanMilestones(plan);
  return {
    milestones,
    progress: computeProgress(milestones, SAMPLE_STREAK),
    spotlightId: getSpotlight(milestones)?.id ?? null,
  };
}

export function DashboardScreen({
  colors,
  themeName,
  plan,
  answers,
  onToggleTheme,
  onReplay,
}: {
  colors: ThemeColors;
  themeName: ThemeName;
  plan: CustomPlan;
  answers: OnboardingAnswers;
  onToggleTheme: () => void;
  onReplay: () => void;
}) {
  const [dashboard, setDashboard] = useState<Dashboard>(() => dashboardFromPlan(plan));
  const [pendingId, setPendingId] = useState<string | null>(null);
  const eyebrow = useMemo(() => formatEyebrow(new Date()), []);
  const spotlight = getSpotlight(dashboard.milestones);
  const upNext = dashboard.milestones.filter((item) => item.id !== spotlight?.id);
  const language = answers.language;

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const seeded = dashboardFromPlan(plan);
      const local = await readLocalDashboard(seeded);
      if (cancelled) {
        return;
      }

      const usingPlan = local.milestones.every((item) =>
        item.id.startsWith("plan-"),
      );
      const next = usingPlan ? local : seeded;
      setDashboard(next);
      await writeLocalDashboard(next);
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [plan]);

  async function onToggle(id: string) {
    setPendingId(id);
    try {
      const next = await toggleLocalMilestone(id);
      setDashboard(next);
    } finally {
      setPendingId(null);
    }
  }

  useEffect(() => {
    void writeLocalDashboard(dashboard);
  }, [dashboard]);

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <View style={styles.brand}>
          <Image source={pelicanLogo} style={styles.logo} accessibilityLabel="Pelican" />
          <View>
            <Text style={[styles.eyebrow, { color: colors.secondary }]}>{eyebrow}</Text>
            <Text style={[styles.title, { color: colors.label }]}>
              {t(language, "today")}
            </Text>
          </View>
        </View>
        <View style={styles.headerActions}>
          <View style={[styles.streak, { backgroundColor: colors.card }]}>
            <Text style={[styles.streakLabel, { color: colors.green }]}>
              {dashboard.progress.streak.currentStreak} day streak
            </Text>
          </View>
          <Pill
            label={themeName === "dark" ? "Light" : "Dark"}
            background={colors.fill}
            color={colors.label}
            onPress={onToggleTheme}
          />
        </View>
      </View>

      <View style={[styles.planCard, { backgroundColor: colors.card }]}>
        <Text style={[styles.eyebrow, { color: colors.secondary }]}>
          {t(language, "planEyebrow")}
        </Text>
        <Text style={[styles.heroTitle, { color: colors.label }]}>{plan.headline}</Text>
        <Text style={[styles.calorie, { color: colors.label }]}>
          {plan.dailyCalories}{" "}
          <Text style={[styles.calorieUnit, { color: colors.secondary }]}>
            {t(language, "caloriesLeft")}
          </Text>
        </Text>
        <MacroRings
          protein={plan.proteinGrams}
          carbs={plan.carbGrams}
          fat={plan.fatGrams}
          colors={colors}
        />
        <Text style={[styles.prefLine, { color: colors.secondary }]}>
          {t(language, "healthScore")}: {plan.healthScore}/10
          {"  ·  "}
          {answers.addCalorieBurn ? t(language, "previewBurnOn") : t(language, "previewBurnOff")}
          {"  ·  "}
          {answers.rolloverCalories
            ? t(language, "previewRollOn")
            : t(language, "previewRollOff")}
        </Text>
      </View>

      {spotlight ? (
        <View style={[styles.hero, { backgroundColor: colors.card }]}>
          <Text style={[styles.eyebrow, { color: colors.secondary }]}>DAILY SPOTLIGHT</Text>
          <Text style={[styles.heroTitle, { color: colors.label }]}>{spotlight.title}</Text>
          <Text style={[styles.heroSummary, { color: colors.secondary }]}>
            {spotlight.summary}
          </Text>
          <View style={styles.progressMeta}>
            <Text style={[styles.progressLabel, { color: colors.label }]}>
              {dashboard.progress.completed} of {dashboard.progress.total} complete
            </Text>
            <Text style={{ color: colors.secondary }}>{dashboard.progress.percent}%</Text>
          </View>
          <View style={[styles.progressTrack, { backgroundColor: colors.fill }]}>
            <View
              style={[
                styles.progressFill,
                {
                  width: `${dashboard.progress.percent}%`,
                  backgroundColor: colors.green,
                },
              ]}
            />
          </View>
          <View style={styles.heroCta}>
            <Pill
              label={
                spotlight.status === "DONE" ? "Spotlight complete" : "Mark spotlight done"
              }
              background={spotlight.status === "DONE" ? colors.green : colors.accent}
              color="#FFFFFF"
              disabled={pendingId === spotlight.id || spotlight.status === "DONE"}
              onPress={() => void onToggle(spotlight.id)}
            />
          </View>
        </View>
      ) : null}

      <Text style={[styles.sectionTitle, { color: colors.secondary }]}>UP NEXT</Text>
      <View style={[styles.group, { backgroundColor: colors.card }]}>
        {upNext.map((item, index) => (
          <View
            key={item.id}
            style={[
              styles.row,
              index < upNext.length - 1
                ? {
                    borderBottomColor: colors.divider,
                    borderBottomWidth: StyleSheet.hairlineWidth,
                  }
                : null,
            ]}
          >
            <View style={[styles.badge, { backgroundColor: `${colors.accent}24` }]}>
              <Text style={[styles.badgeLabel, { color: colors.accent }]}>
                {item.sortOrder}
              </Text>
            </View>
            <View style={styles.rowCopy}>
              <Text style={[styles.rowTitle, { color: colors.label }]}>{item.title}</Text>
              <Text style={[styles.rowSummary, { color: colors.secondary }]}>
                {item.summary}
              </Text>
            </View>
            <Pill
              label={item.status === "DONE" ? "Done" : "Open"}
              background={
                item.status === "DONE" ? `${colors.green}2E` : `${colors.accent}24`
              }
              color={item.status === "DONE" ? colors.green : colors.accent}
              disabled={pendingId === item.id}
              onPress={() => void onToggle(item.id)}
            />
          </View>
        ))}
      </View>

      <Pressable
        onPress={onReplay}
        style={[styles.replay, { backgroundColor: colors.card }]}
      >
        <Text style={[styles.replayLabel, { color: colors.label }]}>
          {t(language, "replay")}
        </Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 32, gap: 16 },
  header: { paddingTop: 8, gap: 12 },
  brand: { flexDirection: "row", alignItems: "center", gap: 12 },
  logo: { width: 44, height: 44, borderRadius: 12 },
  eyebrow: { fontSize: 11, fontWeight: "600", letterSpacing: 1.6 },
  title: { fontSize: 34, fontWeight: "600", letterSpacing: -1.2 },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  streak: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  streakLabel: { fontSize: 13, fontWeight: "500" },
  planCard: { borderRadius: 24, padding: 20, gap: 10 },
  calorie: { fontSize: 40, fontWeight: "500", letterSpacing: -1.4 },
  calorieUnit: { fontSize: 16, fontWeight: "600" },
  prefLine: { fontSize: 13, fontWeight: "600" },
  hero: { borderRadius: 20, padding: 20, gap: 8 },
  heroTitle: { fontSize: 28, fontWeight: "600", letterSpacing: -0.6 },
  heroSummary: { fontSize: 15, lineHeight: 22 },
  progressMeta: {
    marginTop: 8,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  progressLabel: { fontSize: 14, fontWeight: "600" },
  progressTrack: { height: 8, borderRadius: 999, overflow: "hidden" },
  progressFill: { height: 8, borderRadius: 999 },
  heroCta: { marginTop: 8, alignItems: "flex-start" },
  sectionTitle: {
    marginLeft: 12,
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 0.8,
  },
  group: { borderRadius: 16, overflow: "hidden" },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  badge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeLabel: { fontSize: 13, fontWeight: "500" },
  rowCopy: { flex: 1, minWidth: 0 },
  rowTitle: { fontSize: 16, fontWeight: "600" },
  rowSummary: { marginTop: 2, fontSize: 13, lineHeight: 18 },
  pill: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
  pillLabel: { fontSize: 14, fontWeight: "500" },
  replay: {
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: "center",
  },
  replayLabel: { fontSize: 15, fontWeight: "500" },
});
