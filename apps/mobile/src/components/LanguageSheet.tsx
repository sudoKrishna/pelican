import { useEffect } from "react";
import { Animated, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import type { LanguageCode } from "@pelican/shared";
import { hapticSelection } from "../haptics";
import { LANGUAGES, t } from "../i18n";
import { springTo, useAnimatedValue } from "../motion";
import { onboarding } from "../theme";

export function LanguageSheet({
  visible,
  language,
  onClose,
  onSelect,
}: {
  visible: boolean;
  language: LanguageCode;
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
      <Pressable style={styles.backdrop} onPress={onClose} />
      <Animated.View
        style={[
          styles.sheet,
          {
            opacity,
            transform: [{ translateY }],
          },
        ]}
      >
        <View style={styles.handle} />
        <Text style={styles.title}>{t(language, "language")}</Text>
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
              style={[styles.row, selected ? styles.rowSelected : null]}
            >
              <Text style={[styles.code, selected ? styles.rowLabelSelected : null]}>
                {item.code.toUpperCase()}
              </Text>
              <Text style={[styles.rowLabel, selected ? styles.rowLabelSelected : null]}>
                {item.label}
              </Text>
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
    backgroundColor: onboarding.overlay,
  },
  sheet: {
    position: "absolute",
    left: 12,
    right: 12,
    bottom: 18,
    borderRadius: 28,
    padding: 16,
    gap: 8,
    backgroundColor: onboarding.canvas,
  },
  handle: {
    alignSelf: "center",
    width: 42,
    height: 5,
    borderRadius: 999,
    backgroundColor: onboarding.border,
    marginBottom: 6,
  },
  title: {
    fontSize: 18,
    fontWeight: "600",
    color: onboarding.ink,
    marginBottom: 4,
    marginLeft: 4,
  },
  row: {
    minHeight: 52,
    borderRadius: 16,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: onboarding.surface,
  },
  rowSelected: {
    backgroundColor: onboarding.ink,
  },
  code: {
    width: 28,
    fontSize: 12,
    fontWeight: "500",
    letterSpacing: 0.4,
    color: onboarding.subtitle,
  },
  rowLabel: {
    fontSize: 17,
    fontWeight: "500",
    color: onboarding.ink,
  },
  rowLabelSelected: {
    color: onboarding.inkText,
  },
});
