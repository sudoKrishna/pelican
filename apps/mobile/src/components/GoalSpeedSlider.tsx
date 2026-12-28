import { useState } from "react";
import { StyleSheet, Text, View, type GestureResponderEvent, type LayoutChangeEvent } from "react-native";
import { hapticSelection } from "../haptics";
import { onboarding } from "../theme";

export function GoalSpeedSlider({
  min,
  max,
  value,
  onChange,
}: {
  min: number;
  max: number;
  value: number;
  onChange: (value: number) => void;
}) {
  const [width, setWidth] = useState(1);

  function update(event: GestureResponderEvent) {
    const ratio = Math.max(0, Math.min(1, event.nativeEvent.locationX / width));
    const next = Math.round((min + ratio * (max - min)) * 10) / 10;
    if (next !== value) {
      void hapticSelection();
      onChange(next);
    }
  }

  function onLayout(event: LayoutChangeEvent) {
    setWidth(event.nativeEvent.layout.width);
  }

  const ratio = (value - min) / (max - min);

  return (
    <View
      style={styles.wrap}
      onLayout={onLayout}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderGrant={update}
      onResponderMove={update}
    >
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${Math.max(4, ratio * 100)}%` }]} />
      </View>
      <View style={[styles.thumb, { left: `${ratio * 100}%` }]} />
      <View style={styles.labels}>
        <Text style={styles.edge}>{min.toFixed(1)}</Text>
        <Text style={styles.edge}>{max.toFixed(1)}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    height: 56,
    justifyContent: "center",
  },
  track: {
    height: 6,
    borderRadius: 999,
    backgroundColor: onboarding.surface,
    overflow: "hidden",
  },
  fill: {
    height: 6,
    backgroundColor: onboarding.ink,
  },
  thumb: {
    position: "absolute",
    marginLeft: -14,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: onboarding.ink,
    top: 8,
  },
  labels: {
    marginTop: 18,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  edge: {
    color: onboarding.muted,
    fontSize: 12,
    fontWeight: "600",
  },
});
