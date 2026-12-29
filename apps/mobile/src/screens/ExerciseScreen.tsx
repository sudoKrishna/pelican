import { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { ExerciseDemo } from "../components/ExerciseDemo";
import { Glyph } from "../components/Glyph";
import type { Exercise } from "../exercises";
import { hapticLight, hapticMedium, hapticSuccess } from "../haptics";
import { editorial } from "../theme";

export function ExerciseScreen({
  exercise,
  onClose,
}: {
  exercise: Exercise;
  onClose: () => void;
}) {
  const [remaining, setRemaining] = useState(exercise.seconds);
  const [running, setRunning] = useState(false);
  const finished = useRef(false);

  useEffect(() => {
    if (!running) {
      return;
    }
    const timer = setInterval(() => {
      setRemaining((current) => {
        if (current <= 1) {
          clearInterval(timer);
          setRunning(false);
          if (!finished.current) {
            finished.current = true;
            void hapticSuccess();
          }
          return 0;
        }
        if (current === 6) {
          void hapticMedium();
        }
        return current - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [running]);

  return (
    <View style={styles.root}>
      <View style={styles.head}>
        <Pressable onPress={onClose}>
          <Text style={styles.close}>Close</Text>
        </Pressable>
        <Text style={styles.headTitle}>{exercise.title}</Text>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <ExerciseDemo
          exercise={exercise}
          elapsed={exercise.seconds - remaining}
          running={running}
        />
        <View style={styles.meta}>
          <Glyph name={exercise.icon} size={18} />
          <Text style={styles.metaText}>
            {exercise.area} · {exercise.reps} · {exercise.seconds}s
          </Text>
        </View>
        <Text style={styles.timer}>{remaining}s</Text>
        <Pressable
          style={styles.cta}
          onPress={() => {
            void hapticLight();
            setRunning((value) => !value);
          }}
        >
          <Text style={styles.ctaLabel}>{running ? "Pause" : "Start timer"}</Text>
        </Pressable>
        <Text style={styles.section}>Steps</Text>
        {exercise.steps.map((step, index) => (
          <Text key={step} style={styles.line}>
            {index + 1}. {step}
          </Text>
        ))}
        <Text style={styles.section}>Common mistakes</Text>
        {exercise.mistakes.map((item) => (
          <Text key={item} style={styles.line}>
            {item}
          </Text>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: editorial.canvas },
  head: {
    paddingHorizontal: 20,
    paddingTop: 16,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  close: { color: editorial.subtitle, fontSize: 14 },
  headTitle: { fontSize: 16, fontWeight: "500", color: editorial.ink },
  content: { padding: 20, gap: 12, paddingBottom: 32 },
  meta: { flexDirection: "row", alignItems: "center", gap: 8 },
  metaText: { fontSize: 13, color: editorial.subtitle, textTransform: "capitalize" },
  timer: { fontSize: 40, fontWeight: "500", color: editorial.ink, letterSpacing: -1 },
  cta: {
    height: 52,
    borderRadius: 999,
    backgroundColor: editorial.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  ctaLabel: { color: "#FFFFFF", fontSize: 16, fontWeight: "500" },
  section: { marginTop: 8, fontSize: 15, fontWeight: "500", color: editorial.ink },
  line: { fontSize: 14, lineHeight: 20, color: editorial.subtitle },
});
