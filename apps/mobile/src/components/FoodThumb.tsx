import { Image, StyleSheet, View } from "react-native";
import type { FoodIconKey } from "@pelican/shared";
import { foodIconSource } from "../foodIcons";
import { editorial } from "../theme";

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
    <Image
      source={source}
      style={{ width: size, height: size, borderRadius: 13, backgroundColor: editorial.surface }}
    />
  );
}

const styles = StyleSheet.create({
  fallback: {
    borderRadius: 13,
    backgroundColor: editorial.surface,
  },
});
