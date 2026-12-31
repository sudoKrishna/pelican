import { useEffect, useState } from "react";
import { ActivityIndicator, Image, StyleSheet, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import {
  generateCustomPlan,
  generateFaceScan,
  type OnboardingState,
} from "@pelican/shared";
import { EntitlementProvider } from "./src/entitlement";
import { ScreenCanvas } from "./src/components/ui";
import { DashboardScreen } from "./src/screens/DashboardScreen";
import { OnboardingFlow } from "./src/screens/OnboardingFlow";
import {
  EMPTY_ONBOARDING_STATE,
  readOnboardingState,
  resetOnboardingState,
  writeScanHistory,
} from "./src/storage";
import pelicanLogo from "./assets/pelican-logo.jpg";

export default function App() {
  const [ready, setReady] = useState(false);
  const [onboarding, setOnboarding] = useState<OnboardingState | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const state = await readOnboardingState();
        if (!cancelled) {
          setOnboarding(state);
          setReady(true);
        }
      } catch {
        if (!cancelled) {
          setOnboarding({
            ...EMPTY_ONBOARDING_STATE,
            answers: { ...EMPTY_ONBOARDING_STATE.answers },
          });
          setReady(true);
        }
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
      <EntitlementProvider key={onboarding?.completed ? "dashboard":"setup"}>
      <SafeAreaView style={styles.safe}>
        <StatusBar style="dark" />
        {!ready || !onboarding ? (
          <View style={styles.boot}>
            <Image source={pelicanLogo} style={styles.bootLogo} />
            <ActivityIndicator color="#000000" />
          </View>
        ) : showDashboard && onboarding.plan ? (
          <DashboardScreen
            plan={onboarding.plan}
            answers={onboarding.answers}
            onReplay={() => {
              void resetOnboardingState(onboarding.answers.language)
                .then(setOnboarding)
                .catch(() => {
                  setOnboarding({
                    completed: false,
                    step: 1,
                    answers: onboarding.answers,
                    plan: null,
                    session: null,
                  });
                });
            }}
          />
        ) : (
          <ScreenCanvas>
          <OnboardingFlow
            initial={onboarding}
            onProgress={setOnboarding}
            onComplete={(state) => {
              const plan = state.plan ?? generateCustomPlan(state.answers);
              const faceScan =
                state.answers.faceScan ?? generateFaceScan(state.answers);
              const answers = { ...state.answers, faceScan };
              setOnboarding({ ...state, answers, plan, completed: true });
              void writeScanHistory([faceScan]).catch(() => {
                // Dashboard navigation already happened with in-memory state.
              });
            }}
          />
          </ScreenCanvas>
        )}
      </SafeAreaView>
      </EntitlementProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F7F6F4" },
  boot: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 18,
    backgroundColor: "#F7F6F4",
  },
  bootLogo: { width: 84, height: 84, borderRadius: 22 },
});
