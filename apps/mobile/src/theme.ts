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
    ink: "#111111",
    cta: "#111111",
    ctaLabel: "#FFFFFF",
    mutedCta: "#D1D1D6",
    selected: "#111111",
    selectedLabel: "#FFFFFF",
    overlay: "rgba(0,0,0,0.28)",
    danger: "#FF3B30",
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
    ink: "#F5F5F7",
    cta: "#F5F5F7",
    ctaLabel: "#111111",
    mutedCta: "#3A3A3C",
    selected: "#F5F5F7",
    selectedLabel: "#111111",
    overlay: "rgba(0,0,0,0.55)",
    danger: "#FF453A",
  },
} as const;

export type ThemeColors = (typeof themes)[ThemeName];

export const editorial = {
  radiusCard: 22,
  radiusPill: 999,
  screenPad: 24,
  titleSize: 34,
  titleTracking: -1.15,
  bodySize: 17,
} as const;
