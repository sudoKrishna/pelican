import { useEffect, type ReactNode } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import { hapticSelection } from "../haptics";
import { EASE_OUT, springTo, useAnimatedValue } from "../motion";
import type { ThemeColors } from "../theme";

export function OptionCard({
  index,
  title,
  subtitle,
  selected,
  colors,
  onPress,
  leading,
  trailing,
  large,
}: {
  index: number;
  title: string;
  subtitle?: string;
  selected: boolean;
  colors: ThemeColors;
  onPress: () => void;
  leading?: ReactNode;
  trailing?: ReactNode;
  large?: boolean;
}) {
  const enter = useAnimatedValue(0);
  const scale = useAnimatedValue(1);
  const check = useAnimatedValue(selected ? 1 : 0);

  useEffect(() => {
    Animated.timing(enter, {
      toValue: 1,
      delay: index * 45,
      duration: 320,
      easing: EASE_OUT,
      useNativeDriver: true,
    }).start();
  }, [enter, index]);

  useEffect(() => {
    if (selected) {
      scale.setValue(0.97);
      Animated.sequence([springTo(scale, 1.03), springTo(scale, 1)]).start();
      check.setValue(0);
      Animated.sequence([
        springTo(check, 1.15),
        springTo(check, 1),
      ]).start();
    } else {
      Animated.timing(check, {
        toValue: 0,
        duration: 140,
        useNativeDriver: true,
      }).start();
    }
  }, [check, scale, selected]);

  const translateY = enter.interpolate({
    inputRange: [0, 1],
    outputRange: [16, 0],
  });

  return (
    <Animated.View
      style={{
        opacity: enter,
        transform: [{ translateY }, { scale }],
      }}
    >
      <Pressable
        onPressIn={() => springTo(scale, 0.97).start()}
        onPressOut={() => springTo(scale, selected ? 1 : 1).start()}
        onPress={() => {
          void hapticSelection();
          onPress();
        }}
        style={[
          styles.card,
          large ? styles.large : null,
          {
            backgroundColor: selected ? colors.selected : colors.card,
            borderColor: selected ? colors.accent : colors.divider,
          },
        ]}
      >
        {leading}
        <View style={styles.copy}>
          <Text
            style={[
              styles.title,
              { color: selected ? colors.selectedLabel : colors.label },
            ]}
          >
            {title}
          </Text>
          {subtitle ? (
            <Text
              style={[
                styles.subtitle,
                {
                  color: selected ? colors.selectedLabel : colors.secondary,
                },
              ]}
            >
              {subtitle}
            </Text>
          ) : null}
        </View>
        {trailing}
        <Animated.View
          style={[
            styles.check,
            {
              opacity: check,
              transform: [{ scale: check }],
              backgroundColor: selected ? colors.accent : "transparent",
            },
          ]}
        >
          <Text style={styles.checkLabel}>✓</Text>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: 68,
    borderRadius: 22,
    borderWidth: 1.5,
    paddingHorizontal: 18,
    paddingVertical: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  large: {
    minHeight: 132,
    justifyContent: "center",
  },
  copy: { flex: 1, minWidth: 0 },
  title: {
    fontSize: 18,
    fontWeight: "700",
    letterSpacing: -0.3,
  },
  subtitle: {
    marginTop: 4,
    fontSize: 14,
    lineHeight: 19,
  },
  check: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  checkLabel: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800",
  },
});
