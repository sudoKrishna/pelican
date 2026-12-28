import { type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { hapticSelection } from "../haptics";
import { onboarding } from "../theme";

export function OptionCard({
  title,
  subtitle,
  selected,
  onPress,
  leading,
}: {
  title: string;
  subtitle?: string;
  selected: boolean;
  onPress: () => void;
  leading?: ReactNode;
}) {
  return (
    <Pressable
      onPress={() => {
        void hapticSelection();
        onPress();
      }}
      style={({ pressed }) => [
        styles.card,
        selected ? styles.selected : null,
        pressed ? styles.pressed : null,
      ]}
    >
      {leading ? <View style={styles.leading}>{leading}</View> : null}
      <View style={styles.copy}>
        <Text style={styles.title}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      <View style={[styles.radio, selected ? styles.radioOn : null]}>
        {selected ? <View style={styles.dot} /> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: 68,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: onboarding.border,
    backgroundColor: onboarding.canvas,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  selected: {
    borderWidth: 2,
    borderColor: onboarding.ink,
  },
  pressed: {
    transform: [{ scale: 0.97 }],
  },
  leading: {
    width: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  copy: { flex: 1, minWidth: 0 },
  title: {
    fontSize: 17,
    fontWeight: "600",
    color: onboarding.ink,
    letterSpacing: -0.2,
  },
  subtitle: {
    marginTop: 3,
    fontSize: 13,
    lineHeight: 18,
    color: onboarding.subtitle,
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: onboarding.border,
    alignItems: "center",
    justifyContent: "center",
  },
  radioOn: {
    borderColor: onboarding.ink,
    borderWidth: 2,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: onboarding.ink,
  },
});
