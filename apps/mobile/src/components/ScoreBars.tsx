import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import {
  METRIC_KEYS,
  METRIC_LABELS,
  formatScore,
  metricGuidance,
  metricNote,
  type FaceScanResult,
  type MetricKey,
} from "@pelican/shared";
import { hapticSelection } from "../haptics";
import { editorial } from "../theme";
import { Glyph } from "./Glyph";

export function ScoreBars({ scan }: { scan: FaceScanResult }) {
  const [open, setOpen] = useState<MetricKey | null>(null);

  return (
    <View style={styles.stack}>
      {METRIC_KEYS.map((key) => {
        const value = scan[key];
        const expanded = open === key;
        return (
          <Pressable
            key={key}
            onPress={() => {
              void hapticSelection();
              setOpen(expanded ? null : key);
            }}
            style={styles.row}
          >
            <View style={styles.meta}>
              <Text style={styles.label}>{METRIC_LABELS[key]}</Text>
              <Text style={styles.score}>{formatScore(value)}</Text>
            </View>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${(value / 10) * 100}%` }]} />
            </View>
            <Text style={styles.note}>{metricNote(key, value)}</Text>
            <View style={styles.more}>
              <Text style={styles.moreLabel}>What moves this score</Text>
              <Glyph
                name={expanded ? "chevron-up" : "chevron-down"}
                size={14}
                color={editorial.muted}
              />
            </View>
            {expanded ? (
              <Text style={styles.guide}>{metricGuidance(key)}</Text>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 10 },
  row: {
    backgroundColor: editorial.surface,
    borderRadius: 20,
    padding: 14,
    gap: 8,
  },
  meta: { flexDirection: "row", justifyContent: "space-between" },
  label: { fontSize: 15, fontWeight: "600", color: editorial.ink },
  score: { fontSize: 15, fontWeight: "600", color: editorial.peach },
  track: {
    height: 6,
    borderRadius: 999,
    backgroundColor: editorial.hairline,
    overflow: "hidden",
  },
  fill: { height: 6, borderRadius: 999, backgroundColor: editorial.ink },
  note: { fontSize: 13, lineHeight: 18, color: editorial.subtitle },
  more: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  moreLabel: { fontSize: 12, color: editorial.muted, fontWeight: "600" },
  guide: { fontSize: 13, lineHeight: 19, color: editorial.ink },
});
