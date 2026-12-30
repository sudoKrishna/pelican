import { Pressable, StyleSheet, Text, View } from "react-native";
import { hapticSelection } from "../haptics";
import { editorial } from "../theme";
import { Glyph } from "./Glyph";

export type AppTab = "today" | "scan" | "protocol" | "meals" | "coach";

const TABS: { id: AppTab; label: string; icon: string }[] = [
  { id: "today", label: "Home", icon: "home" },
  { id: "scan", label: "Scan", icon: "aperture" },
  { id: "protocol", label: "Routine", icon: "check-circle" },
  { id: "meals", label: "Meals", icon: "coffee" },
  { id: "coach", label: "Coach", icon: "message-circle" },
];

export function TabBar({
  tab,
  onChange,
}: {
  tab: AppTab;
  onChange: (tab: AppTab) => void;
}) {
  return (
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
              color={active ? editorial.ink : editorial.muted}
            />
            <Text style={[styles.label, active ? styles.labelOn : null]}>
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: editorial.hairline,
    backgroundColor: "#FFFFFF",
    paddingTop: 8,
    paddingBottom: 10,
  },
  item: { minHeight: 44, flex: 1, alignItems: "center", gap: 4 },
  label: { fontSize: 11, color: editorial.muted, fontWeight: "500" },
  labelOn: { color: editorial.ink },
});
