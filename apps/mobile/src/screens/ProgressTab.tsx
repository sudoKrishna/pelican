import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  compareConcerns,
  projectWeight,
  type CustomPlan,
  type FaceScanResult,
  type OnboardingAnswers,
} from "@pelican/shared";
import { Card, PressScale } from "../components/ui";
import { currentStreak } from "../protocol";
import type { DailyState } from "../storage";
import { todayKey } from "../storage";
import { tokens } from "../theme";

const WEIGHT_KEY = "pelican.weighins.v1";

type WeighIn = { date: string; kg: number };

export function ProgressTab({
  answers,
  plan,
  daily,
  scans,
}: {
  answers: OnboardingAnswers;
  plan: CustomPlan;
  daily: DailyState;
  scans: FaceScanResult[];
}) {
  const [weighIns, setWeighIns] = useState<WeighIn[]>([]);
  const [draft, setDraft] = useState("");
  const streak = currentStreak(daily.completedDays, todayKey());
  const startKg = answers.weightKg ?? 70;
  const projection = projectWeight({
    startKg,
    tdee: plan.tdee,
    dailyCalories: plan.dailyCalories,
    weeks: 12,
  });
  const latest = scans[scans.length - 1];
  const previous = scans[scans.length - 2];
  const trends =
    latest && previous ? compareConcerns(previous.concerns ?? [], latest.concerns ?? []) : [];

  useEffect(() => {
    void AsyncStorage.getItem(WEIGHT_KEY).then((raw) => {
      if (!raw) return;
      try {
        setWeighIns(JSON.parse(raw) as WeighIn[]);
      } catch {
        setWeighIns([]);
      }
    });
  }, []);

  async function saveWeight() {
    const kg = Number(draft);
    if (!Number.isFinite(kg) || kg <= 0) return;
    const next = [...weighIns.filter((item) => item.date !== todayKey()), { date: todayKey(), kg }];
    setWeighIns(next);
    setDraft("");
    await AsyncStorage.setItem(WEIGHT_KEY, JSON.stringify(next));
  }

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.title}>Progress</Text>
      <Card>
        <Text style={styles.label}>Streak</Text>
        <Text style={styles.hero}>{streak} days</Text>
      </Card>
      <Card style={{ gap: 8 }}>
        <Text style={styles.label}>Weight</Text>
        <Text style={styles.hero}>
          {(weighIns[weighIns.length - 1]?.kg ?? startKg).toFixed(1)} kg
        </Text>
        <Text style={styles.copy}>
          12-week estimate {projection.expectedKg} kg, band {projection.lowKg}–{projection.highKg} kg.
        </Text>
        <View style={styles.chart}>
          {[4, 8, 12].map((weeks) => {
            const point = projectWeight({
              startKg,
              tdee: plan.tdee,
              dailyCalories: plan.dailyCalories,
              weeks,
            });
            return (
              <View key={weeks} style={styles.barWrap}>
                <View style={[styles.bar, { height: Math.max(18, 90 - (startKg - point.expectedKg) * 8) }]} />
                <Text style={styles.copy}>{weeks}w</Text>
              </View>
            );
          })}
        </View>
        {weighIns.map((item) => (
          <Text key={item.date} style={styles.copy}>
            {item.date} · {item.kg} kg
          </Text>
        ))}
        <TextInput
          value={draft}
          onChangeText={setDraft}
          keyboardType="numeric"
          placeholder="Log weight kg"
          placeholderTextColor={tokens.color.muted}
          style={styles.input}
          onSubmitEditing={() => void saveWeight()}
        />
        <PressScale onPress={() => void saveWeight()} style={styles.save}>
          <Text style={styles.saveLabel}>Save weigh-in</Text>
        </PressScale>
      </Card>
      <Card style={{ gap: 8 }}>
        <Text style={styles.label}>Scan scores</Text>
        {scans.length === 0 ? (
          <Text style={styles.copy}>No scans yet.</Text>
        ) : (
          scans.slice(-6).map((scan) => (
            <Text key={scan.id ?? scan.scannedAt} style={styles.copy}>
              {scan.scannedAt.slice(0, 10)} · {scan.overall.toFixed(1)}
            </Text>
          ))
        )}
      </Card>
      <Card style={{ gap: 8 }}>
        <Text style={styles.label}>Concern trends</Text>
        {trends.length === 0 ? (
          <Text style={styles.copy}>Scan twice to compare concerns.</Text>
        ) : (
          trends.map((trend) => (
            <Text key={`${trend.type}-${trend.region}`} style={styles.copy}>
              {trend.type.replaceAll("_", " ")} · {trend.change}
            </Text>
          ))
        )}
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 14, paddingBottom: 32 },
  title: { fontSize: 28, fontWeight: "700", color: tokens.color.ink },
  label: { fontSize: 13, color: tokens.color.secondary, fontWeight: "600" },
  hero: { fontSize: 32, fontWeight: "700", color: tokens.color.ink },
  copy: { fontSize: 14, color: tokens.color.secondary },
  chart: { flexDirection: "row", alignItems: "flex-end", gap: 16, height: 110 },
  barWrap: { alignItems: "center", gap: 6 },
  bar: { width: 28, borderRadius: 8, backgroundColor: tokens.color.ink },
  input: {
    height: 46,
    borderRadius: 16,
    backgroundColor: tokens.color.track,
    paddingHorizontal: 12,
    color: tokens.color.ink,
  },
  save: {
    height: 46,
    borderRadius: 999,
    backgroundColor: tokens.color.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  saveLabel: { color: "#FFFFFF", fontWeight: "600" },
});
