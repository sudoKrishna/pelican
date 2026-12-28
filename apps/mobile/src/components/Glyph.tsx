import { Feather, Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { onboarding } from "../theme";

type IconSet = "feather" | "ionicons" | "material";

export function Glyph({
  name,
  set = "feather",
  size = 18,
  color = onboarding.ink,
}: {
  name: string;
  set?: IconSet;
  size?: number;
  color?: string;
}) {
  if (set === "ionicons") {
    return (
      <Ionicons
        name={name as keyof typeof Ionicons.glyphMap}
        size={size}
        color={color}
      />
    );
  }
  if (set === "material") {
    return (
      <MaterialCommunityIcons
        name={name as keyof typeof MaterialCommunityIcons.glyphMap}
        size={size}
        color={color}
      />
    );
  }
  return (
    <Feather
      name={name as keyof typeof Feather.glyphMap}
      size={size}
      color={color}
    />
  );
}

export function CheckMark({
  size = 16,
  color = onboarding.ink,
}: {
  size?: number;
  color?: string;
}) {
  return <Feather name="check" size={size} color={color} />;
}
