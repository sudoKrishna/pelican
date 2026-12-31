import { Image, StyleSheet, View } from "react-native";
import type { FoodIconKey } from "@pelican/shared";
import { foodIconSource } from "../foodIcons";
import { tokens } from "../theme";

export function FoodThumb({
  iconKey,
  size = 52,
}: {
  iconKey: FoodIconKey | null | undefined;
  size?: number;
}) {
  const source = foodIconSource(iconKey);
  if (!source) {
    return <View style={[styles.fallback, { width: size, height: size }]} />;
  }
  return (
    <View style={[styles.cutout, { width: size, height: size, borderRadius: size * 0.28 }]}>
      <Image source={source} style={{ width: size, height: size }} resizeMode="cover" />
    </View>
  );
}

const styles = StyleSheet.create({
  cutout: {
    overflow: "hidden",
    backgroundColor: tokens.color.card,
  },
  fallback: {
    borderRadius: 16,
    backgroundColor: tokens.color.track,
  },
});
