import { Pressable, StyleSheet, Text, View } from "react-native";
import { editorial } from "../theme";
import { Glyph } from "./Glyph";

export function LockRow({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable style={styles.row} onPress={onPress}>
      <View style={styles.icon}>
        <Glyph name="lock" size={14} color={editorial.ink} />
      </View>
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: editorial.surface,
    borderRadius: 20,
    padding: 12,
  },
  icon: {
    width: 28,
    height: 28,
    borderRadius: 10,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  label: { flex: 1, fontSize: 14, color: editorial.ink, fontWeight: "600" },
});
