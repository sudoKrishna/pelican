import { useEffect } from "react";
import {
  Animated,
  Modal,
  Pressable,
  StyleSheet,
  Text,
} from "react-native";
import { BlurView } from "expo-blur";
import type { LanguageCode } from "@pelican/shared";
import { hapticSelection } from "../haptics";
import { LANGUAGES, t } from "../i18n";
import { springTo, useAnimatedValue } from "../motion";
import type { ThemeColors } from "../theme";

export function LanguageSheet({
  visible,
  language,
  colors,
  onClose,
  onSelect,
}: {
  visible: boolean;
  language: LanguageCode;
  colors: ThemeColors;
  onClose: () => void;
  onSelect: (code: LanguageCode) => void;
}) {
  const translateY = useAnimatedValue(40);
  const opacity = useAnimatedValue(0);

  useEffect(() => {
    if (!visible) {
      return;
    }
    translateY.setValue(48);
    opacity.setValue(0);
    Animated.parallel([
      springTo(translateY, 0, { friction: 8, tension: 80 }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 180,
        useNativeDriver: true,
      }),
    ]).start();
  }, [opacity, translateY, visible]);

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <BlurView intensity={28} tint="dark" style={StyleSheet.absoluteFill} />
      </Pressable>
      <Animated.View
        style={[
          styles.sheet,
          {
            backgroundColor: colors.card,
            opacity,
            transform: [{ translateY }],
          },
        ]}
      >
        <Text style={[styles.title, { color: colors.label }]}>
          {t(language, "language")}
        </Text>
        {LANGUAGES.map((item) => {
          const selected = item.code === language;
          return (
            <Pressable
              key={item.code}
              onPress={() => {
                void hapticSelection();
                onSelect(item.code);
                onClose();
              }}
              style={[
                styles.row,
                {
                  backgroundColor: selected ? colors.fill : "transparent",
                },
              ]}
            >
              <Text style={[styles.rowLabel, { color: colors.label }]}>
                {item.label}
              </Text>
              {selected ? (
                <Text style={{ color: colors.accent, fontWeight: "700" }}>✓</Text>
              ) : null}
            </Pressable>
          );
        })}
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(0,0,0,0.28)",
  },
  sheet: {
    position: "absolute",
    left: 16,
    right: 16,
    bottom: 28,
    borderRadius: 28,
    padding: 16,
    gap: 4,
  },
  title: {
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: 1.2,
    textTransform: "uppercase",
    marginBottom: 8,
    marginLeft: 8,
  },
  row: {
    minHeight: 48,
    borderRadius: 14,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  rowLabel: {
    fontSize: 17,
    fontWeight: "600",
  },
});
