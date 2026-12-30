import { useEffect, useState } from "react";
import { AppState, Pressable, StyleSheet, Text, View } from "react-native";
import type { ExerciseId } from "../exercises";
import { useReduceMotion } from "../reduceMotion";
import { editorial } from "../theme";
import { Glyph } from "./Glyph";
import { ExerciseIllustration } from "./ExerciseIllustration";

type Guide = {
  cues: [string, string, string];
  seconds: number;
  boundaries?: [number, number];
};
const GUIDES: Record<ExerciseId, Guide> = {
  mewing: {
    cues: [
      "Rest the tongue on the palate",
      "Hold gently · breathe through your nose",
      "Keep the jaw relaxed",
    ],
    seconds: 10,
  },
  "chin-tucks": {
    cues: [
      "Glide the chin straight back",
      "Hold for two seconds",
      "Return to neutral",
    ],
    seconds: 8,
    boundaries: [3 / 8, 5 / 8],
  },
  "jaw-clench-release": {
    cues: [
      "Gently close the teeth",
      "Hold without straining",
      "Release the jaw fully",
    ],
    seconds: 6,
    boundaries: [2 / 6, 4 / 6],
  },
  "tongue-press": {
    cues: [
      "Lift the tongue to the palate",
      "Press upward gently",
      "Relax the tongue",
    ],
    seconds: 8,
    boundaries: [2 / 8, 5 / 8],
  },
  "neck-curls": {
    cues: [
      "Make a small downward nod",
      "Keep the movement controlled",
      "Return slowly",
    ],
    seconds: 7,
  },
  "fish-face": {
    cues: ["Draw cheeks in and pucker", "Hold gently", "Release and relax"],
    seconds: 12,
    boundaries: [3 / 12, 8 / 12],
  },
  "cheek-puff": {
    cues: [
      "Fill the cheeks gently",
      "Move air from side to side",
      "Release slowly",
    ],
    seconds: 7,
  },
  "eye-focus": {
    cues: [
      "Focus on your thumb",
      "Shift focus to the distant target",
      "Return focus to the thumb",
    ],
    seconds: 8,
  },
  "wall-posture": {
    cues: [
      "Set your posture against the wall",
      "Keep the neck long · breathe",
      "Maintain the position for your timer",
    ],
    seconds: 10,
  },
  "lymphatic-depuff": {
    cues: [
      "Light strokes outward toward the ears",
      "Continue outward gently",
      "Finish down the neck · lift hands to reset",
    ],
    seconds: 10,
  },
};

export function ExerciseAnimation({
  id,
  session,
}: {
  id: ExerciseId;
  session?: { running: boolean; started: boolean; onToggle: () => void };
}) {
  const reduceMotion = useReduceMotion();
  const [previewPlaying, setPreviewPlaying] = useState(true);
  const [slow, setSlow] = useState(false);
  const [time, setTime] = useState(0);
  const [zoom, setZoom] = useState(false);
  const [foreground, setForeground] = useState(true);
  const guide = GUIDES[id];
  const [moveEnd, holdEnd] = guide.boundaries ?? [0.25, 0.7];
  const hold = id === "mewing" || id === "wall-posture";
  const controlled = session?.started === true;
  const playing = controlled ? session.running : previewPlaying;
  const active = playing && foreground && !reduceMotion;
  const phase = hold ? Math.min(time, 0.9999) : time % 1;
  const internal = id === "mewing" || id === "tongue-press";
  const canZoom = !["wall-posture", "eye-focus", "lymphatic-depuff"].includes(
    id,
  );
  useEffect(() => {
    if (!active) return;
    let frame = 0;
    let previous: number | null = null;
    const tick = (now: number) => {
      if (previous !== null) {
        const delta = now - previous;
        setTime((value) => {
          const next =
            value +
            Math.min(delta, 100) / (guide.seconds * 1000 * (slow ? 2 : 1));
          return hold ? Math.min(1, next) : next;
        });
      }
      previous = now;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [active, guide.seconds, slow, hold]);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      setForeground(state === "active");
      if (state !== "active") setPreviewPlaying(false);
    });
    return () => sub.remove();
  }, []);
  const raw =
    phase < moveEnd
      ? phase / moveEnd
      : phase < holdEnd || hold
        ? 1
        : Math.max(0, (1 - phase) / (1 - holdEnd));
  const amount = raw * raw * (3 - 2 * raw);
  const step = phase < moveEnd ? 0 : phase < holdEnd ? 1 : 2;
  const labels = hold
    ? ["Position", "Hold", "Breathe"]
    : id === "lymphatic-depuff"
      ? ["Outward", "Continue", "Downward"]
      : ["Move", "Hold", "Release"];
  return (
    <View style={styles.wrap}>
      <View style={styles.stage}>
        <ExerciseIllustration
          id={id}
          amount={amount}
          phase={phase}
          zoom={zoom && canZoom}
        />
        <View style={styles.stageTop}>
          <View style={styles.badge}>
            <View style={[styles.dot, !active && styles.dotPaused]} />
            <Text style={styles.badgeText}>
              {internal ? "TONGUE CUTAWAY" : "FOLLOW ALONG"}
            </Text>
          </View>
          {canZoom ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                zoom ? "Show full illustration" : "Zoom in on face"
              }
              accessibilityState={{ selected: zoom }}
              onPress={() => setZoom((value) => !value)}
              style={styles.zoom}
            >
              <Glyph
                name={zoom ? "minimize-2" : "maximize-2"}
                size={17}
                color="#315F60"
              />
            </Pressable>
          ) : null}
        </View>
        <View style={styles.viewLabel}>
          <Text style={styles.viewLabelText}>
            {id === "wall-posture"
              ? "FULL BODY"
              : ["chin-tucks", "neck-curls", "mewing", "tongue-press"].includes(
                    id,
                  )
                ? "SIDE VIEW"
                : "FRONT VIEW"}
          </Text>
        </View>
      </View>
      <View style={styles.guideCard}>
        <View style={styles.phases}>
          {labels.map((label, index) => (
            <View key={label} style={styles.phase}>
              <View
                style={[styles.phaseTrack, index < step && styles.phaseDone]}
              >
                <View
                  style={[
                    styles.phaseFill,
                    {
                      width:
                        index < step
                          ? "100%"
                          : index > step
                            ? "0%"
                            : `${Math.min(100, ((phase - [0, moveEnd, holdEnd][index]!) / [moveEnd, holdEnd - moveEnd, 1 - holdEnd][index]!) * 100)}%`,
                    },
                  ]}
                />
              </View>
              <Text
                style={[
                  styles.phaseLabel,
                  index === step && styles.phaseLabelActive,
                ]}
              >
                {label}
              </Text>
            </View>
          ))}
        </View>
        <View style={styles.caption}>
          <Text style={styles.number}>{step + 1}</Text>
          <Text style={styles.cue}>{guide.cues[step]}</Text>
        </View>
        <View style={styles.controls}>
          <Pressable
            accessibilityRole="button"
            style={styles.primaryButton}
            onPress={() => {
              if (reduceMotion)
                setTime((value) =>
                  value % 1 < moveEnd
                    ? (moveEnd + holdEnd) / 2
                    : value % 1 < holdEnd
                      ? (holdEnd + 1) / 2
                      : 0,
                );
              else if (controlled) session.onToggle();
              else setPreviewPlaying((value) => !value);
            }}
          >
            <Glyph
              name={reduceMotion ? "skip-forward" : playing ? "pause" : "play"}
              size={17}
              color="#FFFFFF"
            />
            <Text style={styles.primaryLabel}>
              {reduceMotion ? "Next pose" : playing ? "Pause" : "Play"}
            </Text>
          </Pressable>
          {!reduceMotion ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Toggle demonstration speed"
              accessibilityState={{ selected: slow }}
              style={[styles.button, slow && styles.buttonSelected]}
              onPress={() => setSlow((value) => !value)}
            >
              <Text style={styles.buttonLabel}>{slow ? "0.5×" : "1×"}</Text>
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Reset the demonstration pose"
            style={styles.button}
            onPress={() => setTime(0)}
          >
            <Glyph name="rotate-ccw" size={17} color="#315F60" />
          </Pressable>
        </View>
      </View>
      <Text style={styles.note}>
        {internal
          ? "Simplified cutaway showing tongue position inside the mouth."
          : reduceMotion
            ? "Reduced motion is on. Step through each pose."
            : controlled
              ? "Playback follows your session. Speed changes the demo only."
              : "Preview the movement. Start your session when you’re ready."}
      </Text>
    </View>
  );
}
const styles = StyleSheet.create({
  wrap: { gap: 10 },
  stage: {
    width: "100%",
    aspectRatio: 1.08,
    borderRadius: 26,
    overflow: "hidden",
    backgroundColor: "#EDF3F0",
    borderWidth: 1,
    borderColor: "#E2EBE7",
  },
  stageTop: {
    position: "absolute",
    top: 14,
    left: 14,
    right: 14,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#FFFFFFE8",
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 18,
  },
  badgeText: {
    color: "#42646A",
    fontSize: 9,
    letterSpacing: 1.1,
    fontWeight: "600",
  },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: "#428A77" },
  dotPaused: { backgroundColor: "#9AABA6" },
  zoom: {
    minWidth: 44,
    minHeight: 44,
    borderRadius: 22,
    backgroundColor: "#FFFFFFE8",
    alignItems: "center",
    justifyContent: "center",
  },
  viewLabel: {
    position: "absolute",
    bottom: 12,
    left: 14,
    backgroundColor: "#FFFFFFCF",
    padding: 6,
    borderRadius: 8,
  },
  viewLabelText: {
    fontSize: 8,
    letterSpacing: 1.5,
    color: "#42646A",
    fontWeight: "600",
  },
  guideCard: {
    backgroundColor: "#F5F8F6",
    borderRadius: 20,
    padding: 16,
    gap: 16,
  },
  phases: { flexDirection: "row", gap: 8 },
  phase: { flex: 1, gap: 7 },
  phaseTrack: {
    height: 3,
    backgroundColor: "#DDE7E1",
    borderRadius: 3,
    overflow: "hidden",
  },
  phaseDone: { backgroundColor: "#91B5A7" },
  phaseFill: { height: 3, backgroundColor: "#397C69" },
  phaseLabel: {
    fontSize: 10,
    color: "#82958D",
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  phaseLabelActive: { color: "#315F50", fontWeight: "600" },
  caption: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 48,
  },
  number: {
    color: "#8BA699",
    fontSize: 29,
    fontWeight: "300",
    fontVariant: ["tabular-nums"],
  },
  cue: {
    flex: 1,
    fontSize: 17,
    lineHeight: 23,
    fontWeight: "500",
    color: "#203C33",
  },
  controls: { flexDirection: "row", gap: 8 },
  primaryButton: {
    flex: 1,
    flexDirection: "row",
    gap: 8,
    minHeight: 46,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#294E43",
    borderRadius: 25,
  },
  primaryLabel: { color: "#FFFFFF", fontSize: 14, fontWeight: "500" },
  button: {
    minWidth: 52,
    minHeight: 46,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#DAE6DF",
    borderRadius: 24,
    paddingHorizontal: 12,
  },
  buttonSelected: { backgroundColor: "#DCEBE2" },
  buttonLabel: { fontSize: 13, color: "#315F50", fontWeight: "500" },
  note: {
    fontSize: 11,
    lineHeight: 17,
    color: editorial.subtitle,
    paddingHorizontal: 4,
  },
});
