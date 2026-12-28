import { useEffect, useState } from "react";
import { ActivityIndicator, Image, StyleSheet, View, useColorScheme } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import {
  generateCustomPlan,
  type OnboardingState,
} from "@pelican/shared";
import { DashboardScreen } from "./src/screens/DashboardScreen";
import { OnboardingFlow } from "./src/screens/OnboardingFlow";
import {
  readOnboardingState,
  resetOnboardingState,
} from "./src/storage";
import { themes, type ThemeName } from "./src/theme";
import pelicanLogo from "./assets/pelican-logo.jpg";

export default function App() {
  const systemScheme = useColorScheme();
  const [themeName, setThemeName] = useState<ThemeName>(
    systemScheme === "dark" ? "dark" : "light",
  );
  const [ready, setReady] = useState(false);
  const [onboarding, setOnboarding] = useState<OnboardingState | null>(null);
  const colors = themes[themeName];

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const state = await readOnboardingState();
      if (!cancelled) {
        setOnboarding(state);
        setReady(true);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const showDashboard = Boolean(onboarding?.completed && onboarding.plan);

  return (
    <SafeAreaProvider>
      <SafeAreaView
        style={[
          styles.safe,
          {
            backgroundColor:
              !ready || !showDashboard ? (onboarding?.step === 1 || !ready ? "#050508" : colors.canvas) : colors.canvas,
          },
        ]}
      >
        <StatusBar
          style={
            !ready || !showDashboard
              ? onboarding?.step === 1 || !onboarding
                ? "light"
                : themeName === "dark"
                  ? "light"
                  : "dark"
              : themeName === "dark"
                ? "light"
                : "dark"
          }
        />
        {!ready || !onboarding ? (
          <View style={styles.boot}>
            <Image source={pelicanLogo} style={styles.bootLogo} />
            <ActivityIndicator color="#FFFFFF" />
          </View>
        ) : showDashboard && onboarding.plan ? (
          <DashboardScreen
            colors={colors}
            themeName={themeName}
            plan={onboarding.plan}
            answers={onboarding.answers}
            onToggleTheme={() =>
              setThemeName((current) => (current === "dark" ? "light" : "dark"))
            }
            onReplay={() => {
              void resetOnboardingState(onboarding.answers.language).then(setOnboarding);
            }}
          />
        ) : (
          <OnboardingFlow
            initial={onboarding}
            colors={colors}
            onComplete={(state) => {
              const plan = state.plan ?? generateCustomPlan(state.answers);
              setOnboarding({ ...state, plan, completed: true });
            }}
          />
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  boot: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 18,
    backgroundColor: "#050508",
  },
  bootLogo: { width: 84, height: 84, borderRadius: 22 },
});
