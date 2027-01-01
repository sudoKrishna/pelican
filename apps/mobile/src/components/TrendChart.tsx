import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { formatScore, type FaceScanResult } from "@pelican/shared";
import { editorial } from "../theme";

export function TrendChart({ scans }: { scans: FaceScanResult[] }) {
  const width = 320;
  const height = 140;
  const pad = 16;
  const values = scans.map((scan) => scan.overall);
  const min = Math.min(...values, 5);
  const max = Math.max(...values, 9);
  const span = Math.max(0.6, max - min);

  const points = values.map((value, index) => {
    const x =
      values.length === 1
        ? width / 2
        : pad + (index / (values.length - 1)) * (width - pad * 2);
    const y = height - pad - ((value - min) / span) * (height - pad * 2);
    return { x, y, value };
  });

  const d = points
    .map((point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`)
    .join(" ");

  return (
    <View style={styles.card}>
      <Text style={styles.kicker}>Overall trend</Text>
      {scans.length === 0 ? (
        <Text style={styles.empty}>Complete a scan to start the timeline.</Text>
      ) : (
        <>
          <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
            <Path
              d={d}
              stroke={editorial.peach}
              strokeWidth={2}
              fill="none"
            />
            {points.map((point, index) => (
              <Circle
                key={`${point.x}-${index}`}
                cx={point.x}
                cy={point.y}
                r={3.5}
                fill={editorial.ink}
              />
            ))}
          </Svg>
          <View style={styles.legend}>
            <Text style={styles.legendText}>
              First {formatScore(scans[0]?.overall ?? 0)}
            </Text>
            <Text style={styles.legendText}>
              Latest {formatScore(scans[scans.length - 1]?.overall ?? 0)}
            </Text>
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: editorial.surface,
    borderRadius: 22,
    padding: 16,
  },
  kicker: {
    fontSize: 12,
    letterSpacing: 1.2,
    fontWeight: "600",
    color: editorial.muted,
    textTransform: "uppercase",
    marginBottom: 8,
  },
  empty: { color: editorial.subtitle, fontSize: 14 },
  legend: { flexDirection: "row", justifyContent: "space-between" },
  legendText: { fontSize: 12, color: editorial.subtitle },
});
