export type ThemeName = "light" | "dark";

export const themes = {
  light: {
    canvas: "#F2F2F7",
    card: "#FFFFFF",
    divider: "#E5E5EA",
    accent: "#007AFF",
    green: "#34C759",
    label: "#000000",
    secondary: "#8E8E93",
    fill: "#E5E5EA",
  },
  dark: {
    canvas: "#000000",
    card: "#1C1C1E",
    divider: "#2C2C2E",
    accent: "#0A84FF",
    green: "#30D158",
    label: "#FFFFFF",
    secondary: "#8E8E93",
    fill: "#2C2C2E",
  },
} as const;

export type ThemeColors = (typeof themes)[ThemeName];
