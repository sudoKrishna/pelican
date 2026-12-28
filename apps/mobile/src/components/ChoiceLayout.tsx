import { type ReactNode } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { onboarding } from "../theme";
import { ContinueButton } from "./ContinueButton";

export function ChoiceLayout({
  title,
  subtitle,
  children,
  continueLabel,
  continueEnabled,
  onContinue,
  hideContinue,
  centered,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  continueLabel?: string;
  continueEnabled?: boolean;
  onContinue?: () => void;
  hideContinue?: boolean;
  centered?: boolean;
}) {
  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={[styles.scroll, centered ? styles.scrollCentered : null]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        <View style={[styles.stack, centered ? styles.stackCentered : null]}>
          {children}
        </View>
      </ScrollView>
      {!hideContinue && continueLabel && onContinue ? (
        <View style={styles.footer}>
          <ContinueButton
            label={continueLabel}
            enabled={Boolean(continueEnabled)}
            onPress={onContinue}
          />
        </View>
      ) : (
        <View style={styles.footerSpacer} />
      )}
    </View>
  );
}

export const onboardingText = StyleSheet.create({
  title: {
    fontSize: 30,
    lineHeight: 36,
    fontWeight: "600",
    letterSpacing: -0.6,
    color: onboarding.ink,
    textAlign: "left",
  },
  subtitle: {
    marginTop: 8,
    marginBottom: 8,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "400",
    color: onboarding.subtitle,
    textAlign: "left",
  },
});

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 24 },
  scroll: { paddingBottom: 24, gap: 8 },
  scrollCentered: {
    flexGrow: 1,
    justifyContent: "center",
    paddingBottom: 12,
  },
  title: onboardingText.title,
  subtitle: onboardingText.subtitle,
  stack: { marginTop: 16, gap: 12 },
  stackCentered: {
    alignItems: "center",
    width: "100%",
  },
  footer: { paddingBottom: 16, paddingTop: 8 },
  footerSpacer: { height: 16 },
});
