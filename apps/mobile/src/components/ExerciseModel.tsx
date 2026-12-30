import { useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import humanFront from "../../assets/routine/human-front.png";
import humanSide from "../../assets/routine/human-side.png";
import { exerciseById, type ExerciseId } from "../exercises";
import { editorial } from "../theme";

export function ExerciseModel({ id }: { id: ExerciseId }) {
  const [view, setView] = useState<"front" | "side">(
    ["chin-tucks", "neck-curls", "wall-posture", "mewing"].includes(id)
      ? "side"
      : "front",
  );
  const exercise = exerciseById(id);
  return (
    <View style={styles.wrap}>
      <View style={styles.stage}>
        <Image
          source={view === "front" ? humanFront : humanSide}
          style={styles.image}
          resizeMode="cover"
          accessibilityLabel={`AI-generated human posture reference, ${view} view. This is a still image.`}
        />
        <View style={styles.badge}>
          <Text style={styles.badgeLabel}>HUMAN REFERENCE</Text>
        </View>
        <View style={styles.switcher}>
          {(["front", "side"] as const).map((mode) => (
            <Pressable
              key={mode}
              accessibilityRole="button"
              accessibilityState={{ selected: mode === view }}
              accessibilityLabel={`${mode} view`}
              onPress={() => setView(mode)}
              style={[styles.switch, view === mode && styles.selected]}
            >
              <Text
                style={[
                  styles.switchLabel,
                  view === mode && styles.selectedLabel,
                ]}
              >
                {mode === "front" ? "Front" : "Side"}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
      <View style={styles.caption}>
        <Text style={styles.title}>
          {exercise?.area === "neck" || exercise?.area === "posture"
            ? "Find your neutral posture"
            : "Relax your face. Begin gently."}
        </Text>
        <Text style={styles.note}>
          AI-generated reference · Follow the exercise steps for movement.
        </Text>
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  wrap: { borderRadius: 24, overflow: "hidden", backgroundColor: "#F3EDE5" },
  stage: { width: "100%", aspectRatio: 0.95 },
  image: { width: "100%", height: "100%" },
  badge: {
    position: "absolute",
    top: 16,
    left: 16,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 16,
    backgroundColor: "#FFFFFFDD",
  },
  badgeLabel: {
    fontSize: 9,
    letterSpacing: 1.4,
    fontWeight: "600",
    color: editorial.ink,
  },
  switcher: {
    position: "absolute",
    bottom: 16,
    alignSelf: "center",
    flexDirection: "row",
    padding: 4,
    borderRadius: 30,
    backgroundColor: "#FFFFFFEE",
  },
  switch: {
    minHeight: 44,
    minWidth: 80,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  selected: { backgroundColor: editorial.ink },
  switchLabel: { fontSize: 13, color: editorial.subtitle },
  selectedLabel: { color: "#FFFFFF" },
  caption: { padding: 18, gap: 6 },
  title: { fontSize: 18, fontWeight: "500", color: editorial.ink },
  note: { fontSize: 12, lineHeight: 18, color: editorial.subtitle },
});
