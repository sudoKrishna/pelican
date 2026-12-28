import { Pressable, StyleSheet, Text, View } from "react-native";
import { hapticSelection } from "../haptics";
import { onboarding } from "../theme";

export function SegmentedToggle<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { id: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <View style={styles.track}>
      {options.map((option) => {
        const selected = option.id === value;
        return (
          <Pressable
            key={option.id}
            onPress={() => {
              void hapticSelection();
              onChange(option.id);
            }}
            style={[styles.pill, selected ? styles.pillOn : null]}
          >
            <Text style={[styles.label, selected ? styles.labelOn : null]}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    alignSelf: "center",
    flexDirection: "row",
    backgroundColor: onboarding.surface,
    borderRadius: 999,
    padding: 4,
    gap: 4,
  },
  pill: {
    minWidth: 78,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    alignItems: "center",
  },
  pillOn: {
    backgroundColor: onboarding.canvas,
    shadowColor: "#000000",
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  label: {
    fontSize: 15,
    fontWeight: "600",
    color: onboarding.subtitle,
  },
  labelOn: {
    color: onboarding.ink,
  },
});
