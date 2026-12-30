import { useEffect, useReducer } from "react";
import {
  AppState,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { ExerciseDemo } from "../components/ExerciseDemo";
import { Glyph } from "../components/Glyph";
import type { Exercise } from "../exercises";
import {
  createExerciseSession,
  exerciseSessionReducer,
} from "../exerciseSession";
import { hapticLight, hapticMedium, hapticSuccess } from "../haptics";
import { editorial } from "../theme";

export function ExerciseScreen({
  exercise,
  onClose,
}: {
  exercise: Exercise;
  onClose: () => void;
}) {
  const [session, dispatch] = useReducer(
    exerciseSessionReducer,
    exercise.seconds,
    createExerciseSession,
  );
  const remaining = Math.ceil(session.remainingMs / 1000);
  const complete = session.started && remaining === 0;
  const progress = 1 - session.remainingMs / session.totalMs;
  const elapsed = Math.floor((session.totalMs - session.remainingMs) / 1000);
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state !== "active") dispatch({ type: "pause" });
    });
    return () => subscription.remove();
  }, []);
  useEffect(() => {
    if (!session.running) return;
    let previous = performance.now();
    const timer = setInterval(() => {
      const now = performance.now();
      dispatch({ type: "tick", deltaMs: now - previous });
      previous = now;
    }, 100);
    return () => clearInterval(timer);
  }, [session.running]);
  useEffect(() => {
    if (complete) void hapticSuccess();
  }, [complete]);
  useEffect(() => {
    if (remaining === 5 && session.running) void hapticMedium();
  }, [remaining, session.running]);
  const toggle = () => {
    void hapticLight();
    dispatch({ type: "toggle" });
  };
  return (
    <View style={styles.root}>
      <View style={styles.head}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back to routine"
          style={styles.back}
          onPress={onClose}
        >
          <Glyph name="arrow-left" size={20} />
        </Pressable>
        <Text style={styles.kicker}>YOUR DAILY PRACTICE</Text>
        <View style={styles.areaBadge}>
          <Glyph name={exercise.icon} size={17} color="#3C7665" />
        </View>
      </View>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.intro}>
          <Text style={styles.title}>{exercise.title}</Text>
          <View style={styles.meta}>
            <Text style={styles.metaText}>{exercise.area}</Text>
            <View style={styles.metaDot} />
            <Text style={styles.metaText}>{exercise.reps}</Text>
            <View style={styles.metaDot} />
            <Text style={styles.metaText}>{exercise.seconds}s</Text>
          </View>
        </View>
        <ExerciseDemo
          key={`${exercise.id}-${session.round}`}
          exercise={exercise}
          elapsed={elapsed}
          running={session.running}
          started={session.started}
          onToggle={toggle}
        />
        {complete ? (
          <View style={styles.complete} accessibilityLiveRegion="polite">
            <Glyph name="check-circle" size={24} color="#397C69" />
            <View style={styles.flex}>
              <Text style={styles.completeTitle}>Practice complete</Text>
              <Text style={styles.bodyText}>
                Take a moment to relax before your next exercise.
              </Text>
            </View>
          </View>
        ) : null}
        <View style={styles.sectionHead}>
          <Text style={styles.section}>How to do it</Text>
          <Text style={styles.sectionMeta}>
            {exercise.steps.length} simple steps
          </Text>
        </View>
        <View style={styles.steps}>
          {exercise.steps.map((step, index) => (
            <View
              key={step}
              style={[
                styles.stepRow,
                index !== exercise.steps.length - 1 && styles.stepDivider,
              ]}
            >
              <View style={styles.stepNumber}>
                <Text style={styles.stepNumberText}>
                  {String(index + 1).padStart(2, "0")}
                </Text>
              </View>
              <Text style={styles.stepText}>{step}</Text>
            </View>
          ))}
        </View>
        <View style={styles.tips}>
          <View style={styles.tipHead}>
            <Glyph name="info" size={16} color="#8E6D45" />
            <Text style={styles.tipTitle}>Keep in mind</Text>
          </View>
          {exercise.mistakes.map((item) => (
            <View key={item} style={styles.tipRow}>
              <Text style={styles.tipBullet}>–</Text>
              <Text style={styles.tipText}>
                Avoid {item.charAt(0).toLowerCase() + item.slice(1)}
              </Text>
            </View>
          ))}
        </View>
      </ScrollView>
      <View style={styles.footer}>
        <View style={styles.timerRow}>
          <View>
            <Text style={styles.timerLabel}>
              {complete
                ? "SESSION COMPLETE"
                : session.running
                  ? "TIME REMAINING"
                  : session.started
                    ? "SESSION PAUSED"
                    : "SESSION LENGTH"}
            </Text>
            <Text style={styles.timer}>
              {Math.floor(remaining / 60)
                .toString()
                .padStart(2, "0")}
              <Text style={styles.timerColon}>:</Text>
              {(remaining % 60).toString().padStart(2, "0")}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              complete
                ? "Repeat session"
                : session.running
                  ? "Pause session"
                  : session.started
                    ? "Resume session"
                    : "Start session"
            }
            style={styles.cta}
            onPress={toggle}
          >
            <Glyph
              name={
                complete ? "rotate-ccw" : session.running ? "pause" : "play"
              }
              size={18}
              color="#FFFFFF"
            />
            <Text style={styles.ctaLabel}>
              {complete
                ? "Repeat"
                : session.running
                  ? "Pause"
                  : session.started
                    ? "Resume"
                    : "Start session"}
            </Text>
          </Pressable>
        </View>
        <View
          accessibilityRole="progressbar"
          accessibilityValue={{
            min: 0,
            max: 100,
            now: Math.round(progress * 100),
          }}
          style={styles.progressTrack}
        >
          <View
            style={[styles.progressFill, { width: `${progress * 100}%` }]}
          />
        </View>
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: editorial.canvas },
  head: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  back: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#F4F6F4",
    alignItems: "center",
    justifyContent: "center",
  },
  kicker: {
    fontSize: 9,
    letterSpacing: 1.8,
    fontWeight: "600",
    color: "#829088",
  },
  areaBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#EFF5F0",
    justifyContent: "center",
    alignItems: "center",
  },
  content: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 24, gap: 18 },
  intro: { gap: 10 },
  title: {
    fontSize: 31,
    lineHeight: 37,
    fontWeight: "500",
    letterSpacing: -0.9,
    color: "#20362D",
  },
  meta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    flexWrap: "wrap",
  },
  metaText: { fontSize: 12, color: "#7D8A82", textTransform: "capitalize" },
  metaDot: { width: 3, height: 3, borderRadius: 2, backgroundColor: "#AFBAB3" },
  sectionHead: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 4,
  },
  section: { fontSize: 18, fontWeight: "500", color: "#20362D" },
  sectionMeta: { fontSize: 11, color: "#8C9890" },
  steps: {
    paddingHorizontal: 16,
    backgroundColor: "#FAFBF8",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#EDF0EB",
  },
  stepRow: {
    flexDirection: "row",
    gap: 12,
    alignItems: "flex-start",
    paddingVertical: 16,
  },
  stepDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#E5EBE5",
  },
  stepNumber: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: "#EAF0E9",
    alignItems: "center",
    justifyContent: "center",
  },
  stepNumberText: { fontSize: 10, fontWeight: "600", color: "#708B7B" },
  stepText: { flex: 1, fontSize: 14, lineHeight: 22, color: "#42584A" },
  tips: { backgroundColor: "#FBF6ED", borderRadius: 18, padding: 16, gap: 8 },
  tipHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 3,
  },
  tipTitle: { fontSize: 13, fontWeight: "500", color: "#806342" },
  tipRow: { flexDirection: "row", gap: 8 },
  tipBullet: { color: "#B39772" },
  tipText: { flex: 1, fontSize: 12, lineHeight: 19, color: "#8C775C" },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: "#E5EBE5",
    backgroundColor: "#FFFFFF",
    gap: 12,
  },
  timerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 14,
  },
  timerLabel: {
    fontSize: 8,
    letterSpacing: 1.3,
    fontWeight: "600",
    color: "#829088",
  },
  timer: {
    fontSize: 33,
    fontWeight: "500",
    fontVariant: ["tabular-nums"],
    letterSpacing: -1,
    color: "#274638",
  },
  timerColon: { color: "#A8B6AA" },
  cta: {
    minHeight: 50,
    paddingHorizontal: 22,
    flexDirection: "row",
    gap: 9,
    borderRadius: 26,
    backgroundColor: "#294E43",
    alignItems: "center",
    justifyContent: "center",
  },
  ctaLabel: { color: "#FFFFFF", fontSize: 14, fontWeight: "500" },
  progressTrack: {
    height: 3,
    backgroundColor: "#E9EFE9",
    borderRadius: 3,
    overflow: "hidden",
  },
  progressFill: { height: 3, backgroundColor: "#6F9D83" },
  complete: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 16,
    borderRadius: 18,
    backgroundColor: "#EBF5EC",
  },
  flex: { flex: 1, gap: 4 },
  completeTitle: { fontSize: 15, fontWeight: "500", color: "#315F43" },
  bodyText: { fontSize: 12, lineHeight: 18, color: "#69816F" },
});
