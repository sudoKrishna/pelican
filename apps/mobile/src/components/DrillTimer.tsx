import { useEffect, useRef, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { hapticLight, hapticMedium, hapticSuccess } from "../haptics";
import type { Drill } from "../protocol";
import { editorial } from "../theme";

export function DrillTimer({
  drill,
  visible,
  onClose,
  onComplete,
}: {
  drill: Drill | null;
  visible: boolean;
  onClose: () => void;
  onComplete: (drill: Drill) => void;
}) {
  const [remaining, setRemaining] = useState(drill?.seconds ?? 0);
  const [running, setRunning] = useState(false);
  const finished = useRef(false);

  useEffect(() => {
    if (!running || !drill) {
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
            onComplete(drill);
          }
          return 0;
        }
        if (current === 11 || current === 6) {
          void hapticMedium();
        }
        return current - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [drill, onComplete, running]);

  if (!drill) {
    return null;
  }

  const minutes = Math.floor(remaining / 60);
  const seconds = String(remaining % 60).padStart(2, "0");

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <Text style={styles.kicker}>Guided drill</Text>
          <Text style={styles.title}>{drill.title}</Text>
          <Text style={styles.cue}>{drill.cue}</Text>
          <Text style={styles.clock}>
            {minutes}:{seconds}
          </Text>
          <View style={styles.row}>
            <Pressable
              style={styles.primary}
              onPress={() => {
                void hapticLight();
                setRunning((value) => !value);
              }}
            >
              <Text style={styles.primaryLabel}>{running ? "Pause" : "Start"}</Text>
            </Pressable>
            <Pressable
              style={styles.secondary}
              onPress={() => {
                void hapticLight();
                setRunning(false);
                setRemaining(drill.seconds);
                finished.current = false;
              }}
            >
              <Text style={styles.secondaryLabel}>Reset</Text>
            </Pressable>
          </View>
          <Pressable onPress={onClose}>
            <Text style={styles.close}>Close</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "flex-end",
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    gap: 10,
  },
  kicker: {
    fontSize: 12,
    letterSpacing: 1.2,
    color: editorial.muted,
    textTransform: "uppercase",
    fontWeight: "600",
  },
  title: { fontSize: 26, fontWeight: "600", color: editorial.ink, letterSpacing: -0.5 },
  cue: { fontSize: 15, lineHeight: 21, color: editorial.subtitle },
  clock: {
    marginVertical: 8,
    fontSize: 56,
    fontWeight: "600",
    letterSpacing: -1.5,
    color: editorial.ink,
    textAlign: "center",
  },
  row: { flexDirection: "row", gap: 10 },
  primary: {
    flex: 1,
    height: 50,
    borderRadius: 999,
    backgroundColor: editorial.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryLabel: { color: "#FFFFFF", fontSize: 16, fontWeight: "600" },
  secondary: {
    flex: 1,
    height: 50,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: editorial.hairline,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryLabel: { color: editorial.ink, fontSize: 16, fontWeight: "600" },
  close: { textAlign: "center", color: editorial.subtitle, paddingVertical: 8 },
});
