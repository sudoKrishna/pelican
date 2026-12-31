import { Image, Modal, Pressable, Share, StyleSheet, Text, View } from "react-native";
import {
  FACE_SHAPE_LABELS,
  METRIC_LABELS,
  formatScore,
  type FaceScanResult,
} from "@pelican/shared";
import { hapticLight } from "../haptics";
import { editorial } from "../theme";
import pelicanLogo from "../../assets/pelican-logo.jpg";
import { Glyph } from "./Glyph";

export function ShareScorecard({
  visible,
  scan,
  onClose,
}: {
  visible: boolean;
  scan: FaceScanResult;
  onClose: () => void;
}) {
  async function share() {
    void hapticLight();
    try {
      await Share.share({
        message: `Pelican score ${formatScore(scan.overall)} → ${formatScore(scan.potential)} potential. Top trait: ${METRIC_LABELS[scan.bottleneckKey]}. Face shape: ${FACE_SHAPE_LABELS[scan.faceShape]}.`,
      });
    } catch {
      // Sharing is optional in simulators.
    }
  }

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.brand}>
            <Image source={pelicanLogo} style={styles.logo} />
            <Text style={styles.brandLabel}>Dark Obsidian Glide</Text>
          </View>
          <Text style={styles.kicker}>Pelican Scorecard</Text>
          <Text style={styles.score}>
            {formatScore(scan.overall)}
            <Text style={styles.potential}> → {formatScore(scan.potential)} Potential</Text>
          </Text>
          <Text style={styles.trait}>
            Top trait · {METRIC_LABELS[scan.bottleneckKey]}
          </Text>
          <Text style={styles.shape}>
            {FACE_SHAPE_LABELS[scan.faceShape]} face · {scan.bottleneckTitle}
          </Text>
          <View style={styles.metrics}>
            {(
              [
                ["Jawline", scan.jawline],
                ["Skin", scan.skin],
                ["Symmetry", scan.symmetry],
                ["Eyes", scan.eyes],
                ["Hair", scan.hair],
                ["Harmony", scan.harmony],
              ] as const
            ).map(([label, value]) => (
              <View key={label} style={styles.metric}>
                <Text style={styles.metricLabel}>{label}</Text>
                <Text style={styles.metricValue}>{formatScore(value)}</Text>
              </View>
            ))}
          </View>
          <Pressable style={styles.share} onPress={() => void share()}>
            <Glyph name="share" size={16} color="#FFFFFF" />
            <Text style={styles.shareLabel}>Share scorecard</Text>
          </Pressable>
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
    backgroundColor: "rgba(0,0,0,0.45)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  card: {
    width: "100%",
    backgroundColor: editorial.obsidian,
    borderRadius: 24,
    padding: 22,
    gap: 8,
  },
  brand: { flexDirection: "row", alignItems: "center", gap: 10 },
  logo: { width: 36, height: 36, borderRadius: 10 },
  brandLabel: { color: "rgba(255,255,255,0.7)", fontSize: 12, letterSpacing: 0.6 },
  kicker: {
    marginTop: 8,
    color: editorial.peach,
    fontSize: 12,
    letterSpacing: 1.4,
    textTransform: "uppercase",
  },
  score: { color: "#FFFFFF", fontSize: 36, fontWeight: "600", letterSpacing: -1 },
  potential: { color: editorial.peach, fontSize: 18 },
  trait: { color: "#FFFFFF", fontSize: 16, fontWeight: "600" },
  shape: { color: "rgba(255,255,255,0.68)", fontSize: 14, lineHeight: 20 },
  metrics: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8 },
  metric: {
    width: "30%",
    backgroundColor: "rgba(255,255,255,0.06)",
    borderRadius: 12,
    padding: 10,
  },
  metricLabel: { color: "rgba(255,255,255,0.55)", fontSize: 11 },
  metricValue: { color: "#FFFFFF", fontSize: 18, fontWeight: "600", marginTop: 2 },
  share: {
    marginTop: 10,
    height: 48,
    borderRadius: 999,
    backgroundColor: editorial.peach,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  shareLabel: { color: "#FFFFFF", fontSize: 15, fontWeight: "600" },
  close: {
    textAlign: "center",
    color: "rgba(255,255,255,0.7)",
    paddingVertical: 8,
  },
});
