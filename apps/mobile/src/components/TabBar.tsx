import { Pressable, StyleSheet, Text, View } from "react-native";
import { hapticMedium, hapticSelection } from "../haptics";
import { tokens } from "../theme";
import { Glyph } from "./Glyph";

export type AppTab = "today" | "progress" | "protocol" | "profile";

const TABS: { id: AppTab; label: string; icon: string }[] = [
  { id: "today", label: "Home", icon: "home" },
  { id: "progress", label: "Progress", icon: "bar-chart-2" },
  { id: "protocol", label: "Routine", icon: "check-circle" },
  { id: "profile", label: "Profile", icon: "user" },
];

export function TabBar({
  tab,
  onChange,
  onPlus,
}: {
  tab: AppTab;
  onChange: (tab: AppTab) => void;
  onPlus: () => void;
}) {
  return (
    <View style={styles.wrap}>
      <View style={styles.bar}>
        {TABS.map((item) => {
          const active = item.id === tab;
          return (
            <Pressable
              key={item.id}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              onPress={() => {
                void hapticSelection();
                onChange(item.id);
              }}
              style={styles.item}
            >
              <Glyph
                name={item.icon}
                size={20}
                color={active ? tokens.color.ink : tokens.color.muted}
              />
              <Text style={[styles.label, active ? styles.labelOn : null]}>{item.label}</Text>
            </Pressable>
          );
        })}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Add"
        style={styles.plus}
        onPress={() => {
          void hapticMedium();
          onPlus();
        }}
      >
        <Glyph name="plus" size={26} color="#FFFFFF" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingBottom: 10,
    paddingTop: 6,
    gap: 10,
  },
  bar: {
    flex: 1,
    flexDirection: "row",
    backgroundColor: tokens.color.card,
    borderRadius: 28,
    paddingVertical: 8,
    ...tokens.shadow.card,
  },
  item: { minHeight: 44, flex: 1, alignItems: "center", gap: 3 },
  label: { fontSize: 11, color: tokens.color.muted, fontWeight: "500" },
  labelOn: { color: tokens.color.ink },
  plus: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: tokens.color.plus,
    alignItems: "center",
    justifyContent: "center",
    ...tokens.shadow.plus,
  },
});
