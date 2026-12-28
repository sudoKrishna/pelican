import { StyleSheet, View } from "react-native";
import Svg, { Defs, LinearGradient, Path, Stop } from "react-native-svg";
import { onboarding } from "../theme";

export function ProjectedCurve({ losing }: { losing: boolean }) {
  const line = losing
    ? "M 12 36 C 70 42, 120 78, 168 108 C 214 136, 258 146, 308 148"
    : "M 12 148 C 70 142, 120 108, 168 78 C 214 50, 258 40, 308 36";
  const area = `${line} L 308 168 L 12 168 Z`;

  return (
    <View style={styles.card}>
      <Svg width="100%" height={170} viewBox="0 0 320 170">
        <Defs>
          <LinearGradient id="planArea" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={onboarding.peach} stopOpacity="0.4" />
            <Stop offset="1" stopColor={onboarding.peachSoft} stopOpacity="0.04" />
          </LinearGradient>
        </Defs>
        <Path d={area} fill="url(#planArea)" />
        <Path
          d={line}
          stroke={onboarding.ink}
          strokeWidth={4}
          fill="none"
          strokeLinecap="round"
        />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: onboarding.border,
    overflow: "hidden",
    backgroundColor: onboarding.canvas,
  },
});
