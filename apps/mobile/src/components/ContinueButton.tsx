import { useEffect, useRef } from "react";
import { Animated, Pressable, StyleSheet, Text } from "react-native";
import { hapticLight } from "../haptics";
import { springTo, useAnimatedValue } from "../motion";
import { onboarding } from "../theme";

export function ContinueButton({
  label,
  enabled,
  onPress,
}: {
  label: string;
  enabled: boolean;
  onPress: () => void;
}) {
  const scale = useAnimatedValue(1);
  const wasEnabled = useRef(enabled);

  useEffect(() => {
    if (enabled && !wasEnabled.current) {
      scale.setValue(0.96);
      Animated.sequence([springTo(scale, 1.03), springTo(scale, 1)]).start();
    }
    wasEnabled.current = enabled;
  }, [enabled, scale]);

  return (
    <Pressable
      disabled={!enabled}
      onPressIn={() => {
        if (!enabled) {
          return;
        }
        void hapticLight();
        springTo(scale, 0.97).start();
      }}
      onPressOut={() => springTo(scale, 1).start()}
      onPress={onPress}
    >
      <Animated.View
        style={[
          styles.button,
          {
            backgroundColor: enabled ? onboarding.ink : onboarding.disabled,
            transform: [{ scale }],
          },
        ]}
      >
        <Text
          style={[
            styles.label,
            { color: enabled ? onboarding.inkText : onboarding.muted },
          ]}
        >
          {label}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    height: 56,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },
  label: {
    fontSize: 17,
    fontWeight: "600",
    letterSpacing: -0.2,
  },
});
