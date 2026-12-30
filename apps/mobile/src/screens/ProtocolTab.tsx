import { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import type { OnboardingAnswers } from "@pelican/shared";
import { ExerciseIllustration } from "../components/ExerciseIllustration";
import { ExerciseAnimation } from "../components/ExerciseAnimation";
import { Glyph } from "../components/Glyph";
import { EXERCISES, type ExerciseId } from "../exercises";
import { PILLARS, buildProtocol, type ProtocolPillar } from "../protocol";
import { readProtocolExtras, type ProtocolExtra } from "../storage";
import { editorial } from "../theme";

export function ProtocolTab({
  answers,
  onOpenExercise,
}: {
  answers: OnboardingAnswers;
  onOpenExercise: (id: ExerciseId) => void;
}) {
  const [pillar, setPillar] = useState<ProtocolPillar | "all">("all");
  const [extras, setExtras] = useState<ProtocolExtra[]>([]);
  const [seeAll, setSeeAll] = useState(false);
  const items = useMemo(() => buildProtocol(answers), [answers]);
  const visible = [
    ...extras
      .filter((item) => pillar === "all" || item.pillar === pillar)
      .map((item) => ({
        id: item.id,
        pillar: item.pillar,
        day: 0,
        title: item.title,
        detail: item.detail,
      })),
    ...items.filter((item) => pillar === "all" || item.pillar === pillar),
  ].slice(0, 24);

  useEffect(() => {
    void readProtocolExtras().then(setExtras);
  }, []);

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.kicker}>Routine</Text>
      <Text style={styles.title}>Today's practice</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filters}
      >
        <FilterChip
          label="All"
          active={pillar === "all"}
          onPress={() => setPillar("all")}
        />
        {PILLARS.map((item) => (
          <FilterChip
            key={item.id}
            label={item.label}
            active={pillar === item.id}
            onPress={() => setPillar(item.id)}
          />
        ))}
      </ScrollView>

      <ExerciseAnimation id="chin-tucks" />
      <Text style={styles.drillMeta}>
        Follow the movement guide, then choose your exercise below.
      </Text>
      <Text style={styles.section}>Exercises</Text>
      {EXERCISES.map((exercise) => (
        <Pressable
          key={exercise.id}
          accessibilityRole="button"
          accessibilityLabel={`Practice ${exercise.title}, ${exercise.seconds} seconds`}
          style={styles.drill}
          onPress={() => onOpenExercise(exercise.id)}
        >
          <View style={styles.drillThumb}>
            <ExerciseIllustration id={exercise.id} amount={0} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.drillTitle}>{exercise.title}</Text>
            <Text style={styles.drillMeta}>
              {exercise.area} · {exercise.reps}
            </Text>
          </View>
          <View style={styles.drillAction}>
            <Text style={styles.duration}>{exercise.seconds}s</Text>
            <View style={styles.play}>
              <Glyph name="play" size={15} color="#FFFFFF" />
            </View>
          </View>
        </Pressable>
      ))}

      <Pressable onPress={() => setSeeAll((value) => !value)}>
        <Text style={styles.drillMeta}>
          {seeAll ? "Hide month plan" : "See all"}
        </Text>
      </Pressable>
      {seeAll ? <Text style={styles.section}>This month</Text> : null}
      {(seeAll ? visible : visible.slice(0, 3)).map((item) => (
        <View key={item.id} style={styles.item}>
          <Text style={styles.day}>
            {item.day === 0 ? "Added" : `Day ${item.day}`}
          </Text>
          <Text style={styles.itemTitle}>{item.title}</Text>
          <Text style={styles.itemDetail}>{item.detail}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

function FilterChip({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.chip, active ? styles.chipOn : null]}
    >
      <Text style={[styles.chipLabel, active ? styles.chipLabelOn : null]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingBottom: 28, gap: 12 },
  kicker: {
    marginTop: 8,
    fontSize: 12,
    letterSpacing: 1.3,
    color: editorial.muted,
    textTransform: "uppercase",
    fontWeight: "500",
  },
  title: {
    fontSize: 32,
    fontWeight: "500",
    letterSpacing: -0.8,
    color: editorial.ink,
  },
  filters: { gap: 8, paddingVertical: 4 },
  chip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: editorial.hairline,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: "#FFFFFF",
  },
  chipOn: { backgroundColor: editorial.ink, borderColor: editorial.ink },
  chipLabel: { fontSize: 13, fontWeight: "500", color: editorial.ink },
  chipLabelOn: { color: "#FFFFFF" },
  section: {
    marginTop: 6,
    fontSize: 16,
    fontWeight: "500",
    color: editorial.ink,
  },
  drill: {
    backgroundColor: "#FAFCF9",
    borderWidth: 1,
    borderColor: "#E7EDE6",
    borderRadius: 20,
    padding: 10,
    gap: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  drillThumb: {
    width: 66,
    height: 72,
    borderRadius: 14,
    overflow: "hidden",
    backgroundColor: "#EEF3F0",
  },
  drillAction: { alignItems: "center", gap: 7, paddingHorizontal: 4 },
  duration: { fontSize: 10, color: "#829088" },
  play: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#315F50",
  },
  drillTitle: { fontSize: 16, fontWeight: "500", color: editorial.ink },
  drillMeta: { marginTop: 2, fontSize: 12, color: editorial.subtitle },
  item: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: editorial.hairline,
    paddingVertical: 10,
    gap: 2,
  },
  day: {
    fontSize: 11,
    letterSpacing: 0.8,
    color: editorial.muted,
    textTransform: "uppercase",
  },
  itemTitle: { fontSize: 15, fontWeight: "500", color: editorial.ink },
  itemDetail: { fontSize: 13, lineHeight: 18, color: editorial.subtitle },
});
