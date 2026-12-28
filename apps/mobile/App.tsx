import { useEffect, useMemo, useState } from "react";
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useColorScheme,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import {
  createSampleDashboard,
  getSpotlight,
  type Dashboard,
} from "@pelican/shared";
import { fetchDashboard, toggleMilestoneRemote } from "./src/api";
import {
  readLocalDashboard,
  toggleLocalMilestone,
  writeLocalDashboard,
} from "./src/fallback";
import { themes, type ThemeName } from "./src/theme";
import pelicanLogo from "./assets/pelican-logo.jpg";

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

export default function App() {
  const systemScheme = useColorScheme();
  const [themeName, setThemeName] = useState<ThemeName>(
    systemScheme === "dark" ? "dark" : "light",
  );
  const [dashboard, setDashboard] = useState<Dashboard>(createSampleDashboard);
  const [source, setSource] = useState<"live" | "local">("local");
  const [pendingId, setPendingId] = useState<string | null>(null);
  const colors = themes[themeName];
  const eyebrow = useMemo(() => formatEyebrow(new Date()), []);
  const spotlight = getSpotlight(dashboard.milestones);
  const upNext = dashboard.milestones.filter((item) => item.id !== spotlight?.id);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      const remote = await fetchDashboard();
      if (cancelled) {
        return;
      }

      if (remote) {
        setDashboard(remote);
        setSource("live");
        return;
      }

      setDashboard(await readLocalDashboard());
      setSource("local");
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  async function onToggle(id: string) {
    setPendingId(id);
    try {
      if (source === "live") {
        const remote = await toggleMilestoneRemote(id);
        if (remote) {
          setDashboard(remote);
          return;
        }
      }

      const next = await toggleLocalMilestone(id);
      setDashboard(next);
      setSource("local");
    } finally {
      setPendingId(null);
    }
  }

  useEffect(() => {
    if (source === "local") {
      void writeLocalDashboard(dashboard);
    }
  }, [dashboard, source]);

  return (
    <SafeAreaProvider>
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.canvas }]}>
        <StatusBar style={themeName === "dark" ? "light" : "dark"} />
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.header}>
            <View style={styles.brand}>
              <Image
                source={pelicanLogo}
                style={styles.logo}
                accessibilityLabel="Pelican"
              />
              <View>
                <Text style={[styles.eyebrow, { color: colors.secondary }]}>
                  {eyebrow}
                </Text>
                <Text style={[styles.title, { color: colors.label }]}>Today</Text>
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
                onPress={() =>
                  setThemeName((current) => (current === "dark" ? "light" : "dark"))
                }
              />
            </View>
          </View>

          <Text style={[styles.source, { color: colors.secondary }]}>
            {source === "live"
              ? "Synced with the Pelican API."
              : "Local preview — start the API and database to sync live milestones."}
          </Text>

          {spotlight ? (
            <View style={[styles.hero, { backgroundColor: colors.card }]}>
              <Text style={[styles.eyebrow, { color: colors.secondary }]}>
                DAILY SPOTLIGHT
              </Text>
              <Text style={[styles.heroTitle, { color: colors.label }]}>
                {spotlight.title}
              </Text>
              <Text style={[styles.heroSummary, { color: colors.secondary }]}>
                {spotlight.summary}
              </Text>
              <View style={styles.progressMeta}>
                <Text style={[styles.progressLabel, { color: colors.label }]}>
                  {dashboard.progress.completed} of {dashboard.progress.total} complete
                </Text>
                <Text style={{ color: colors.secondary }}>
                  {dashboard.progress.percent}%
                </Text>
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
                    spotlight.status === "DONE"
                      ? "Spotlight complete"
                      : "Mark spotlight done"
                  }
                  background={
                    spotlight.status === "DONE" ? colors.green : colors.accent
                  }
                  color="#FFFFFF"
                  disabled={pendingId === spotlight.id || spotlight.status === "DONE"}
                  onPress={() => void onToggle(spotlight.id)}
                />
              </View>
            </View>
          ) : null}

          <Text style={[styles.sectionTitle, { color: colors.secondary }]}>
            UP NEXT
          </Text>
          <View style={[styles.group, { backgroundColor: colors.card }]}>
            {upNext.map((item, index) => (
              <View
                key={item.id}
                style={[
                  styles.row,
                  index < upNext.length - 1
                    ? { borderBottomColor: colors.divider, borderBottomWidth: StyleSheet.hairlineWidth }
                    : null,
                ]}
              >
                <View style={[styles.badge, { backgroundColor: `${colors.accent}24` }]}>
                  <Text style={[styles.badgeLabel, { color: colors.accent }]}>
                    {item.sortOrder}
                  </Text>
                </View>
                <View style={styles.rowCopy}>
                  <Text style={[styles.rowTitle, { color: colors.label }]}>
                    {item.title}
                  </Text>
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
        </ScrollView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { paddingHorizontal: 16, paddingBottom: 32, gap: 16 },
  header: {
    paddingTop: 8,
    gap: 12,
  },
  brand: { flexDirection: "row", alignItems: "center", gap: 12 },
  logo: { width: 44, height: 44, borderRadius: 12 },
  eyebrow: {
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 1.6,
  },
  title: {
    fontSize: 34,
    fontWeight: "700",
    letterSpacing: -1.2,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  streak: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  streakLabel: { fontSize: 13, fontWeight: "700" },
  source: { fontSize: 13, lineHeight: 18 },
  hero: { borderRadius: 20, padding: 20, gap: 8 },
  heroTitle: { fontSize: 28, fontWeight: "700", letterSpacing: -0.6 },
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
  badgeLabel: { fontSize: 13, fontWeight: "700" },
  rowCopy: { flex: 1, minWidth: 0 },
  rowTitle: { fontSize: 16, fontWeight: "600" },
  rowSummary: { marginTop: 2, fontSize: 13, lineHeight: 18 },
  pill: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  pillLabel: { fontSize: 14, fontWeight: "700" },
});
