import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  Animated,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  generateCustomPlan,
  type AuthSession,
  type Blocker,
  type CustomPlan,
  type Diet,
  type HearAbout,
  type LanguageCode,
  type OnboardingAnswers,
  type OnboardingState,
  type Sex,
  type WorkoutBand,
} from "@pelican/shared";
import Svg, { Circle } from "react-native-svg";
import { AnimatedBackdrop } from "../components/AnimatedBackdrop";
import { ContinueButton } from "../components/ContinueButton";
import { CountUp } from "../components/CountUp";
import { FingerprintHold } from "../components/FingerprintHold";
import { IntensityDots } from "../components/IntensityDots";
import { LanguageSheet } from "../components/LanguageSheet";
import { MacroRings } from "../components/MacroRings";
import { OptionCard } from "../components/OptionCard";
import { PotentialGraph } from "../components/PotentialGraph";
import { ProgressHeader } from "../components/ProgressHeader";
import { ScreenTransition } from "../components/ScreenTransition";
import { hapticLight, hapticSelection } from "../haptics";
import { languageLabel, t } from "../i18n";
import { EASE_OUT, springTo, useAnimatedValue } from "../motion";
import { requestDailyReminderPermission } from "../notifications";
import { writeOnboardingState } from "../storage";
import type { ThemeColors } from "../theme";
import pelicanLogo from "../../assets/pelican-logo.jpg";

const HEAR_OPTIONS: { id: HearAbout; icon: string; key: Parameters<typeof t>[1] }[] =
  [
    { id: "instagram", icon: "◎", key: "instagram" },
    { id: "tiktok", icon: "♪", key: "tiktok" },
    { id: "youtube", icon: "▶", key: "youtube" },
    { id: "app-store", icon: "⌘", key: "appStore" },
    { id: "friend", icon: "☺", key: "friend" },
    { id: "x", icon: "𝕏", key: "x" },
    { id: "other", icon: "✦", key: "other" },
  ];

const BLOCKERS: { id: Blocker; key: Parameters<typeof t>[1] }[] = [
  { id: "unhealthy-habits", key: "unhealthy" },
  { id: "lack-of-consistency", key: "consistency" },
  { id: "busy-schedule", key: "busy" },
  { id: "lack-of-meal-inspiration", key: "inspiration" },
];

const DIETS: { id: Diet; key: Parameters<typeof t>[1] }[] = [
  { id: "balanced", key: "balanced" },
  { id: "mediterranean", key: "mediterranean" },
  { id: "vegan", key: "vegan" },
  { id: "low-carb", key: "lowCarb" },
  { id: "keto", key: "keto" },
  { id: "paleo", key: "paleo" },
];

export function OnboardingFlow({
  initial,
  colors,
  onComplete,
}: {
  initial: OnboardingState;
  colors: ThemeColors;
  onComplete: (state: OnboardingState) => void;
}) {
  const [step, setStep] = useState(initial.session ? 14 : initial.step);
  const [direction, setDirection] = useState<"forward" | "back">("forward");
  const [answers, setAnswers] = useState<OnboardingAnswers>(initial.answers);
  const [plan, setPlan] = useState<CustomPlan | null>(initial.plan);
  const [languageOpen, setLanguageOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"choose" | "signup" | "signin">(
    initial.step === 14 && !initial.session ? "signin" : "choose",
  );
  const language = answers.language;

  useEffect(() => {
    void writeOnboardingState({
      completed: false,
      step,
      answers,
      plan,
      session: null,
    });
  }, [answers, plan, step]);

  function go(next: number, dir: "forward" | "back") {
    setDirection(dir);
    setStep(next);
  }

  function patch(partial: Partial<OnboardingAnswers>) {
    setAnswers((current) => ({ ...current, ...partial }));
  }

  async function finish(session: AuthSession) {
    const nextPlan = plan ?? generateCustomPlan(answers);
    const state: OnboardingState = {
      completed: true,
      step: 14,
      answers,
      plan: nextPlan,
      session,
    };
    await writeOnboardingState(state);
    onComplete(state);
  }

  const showChrome = step >= 2 && step <= 13;

  return (
    <View style={[styles.root, { backgroundColor: step === 1 ? "#050508" : colors.canvas }]}>
      {showChrome ? (
        <ProgressHeader
          step={step}
          colors={colors}
          onBack={() => go(Math.max(1, step - 1), "back")}
        />
      ) : null}
      <ScreenTransition key={step} direction={direction}>
        {step === 1 ? (
          <SplashScreen
            language={language}
            onStart={() => go(2, "forward")}
            onSignIn={() => {
              setAuthMode("signin");
              go(14, "forward");
            }}
            onOpenLanguage={() => setLanguageOpen(true)}
          />
        ) : null}
        {step === 2 ? (
          <ChoiceScreen
            title={t(language, "sexTitle")}
            subtitle={t(language, "sexSubtitle")}
            colors={colors}
            enabled={Boolean(answers.sex)}
            continueLabel={t(language, "continue")}
            onContinue={() => go(3, "forward")}
          >
            <View style={styles.sexRow}>
              {(["male", "female"] as Sex[]).map((value, index) => (
                <View key={value} style={styles.sexCard}>
                  <OptionCard
                    index={index}
                    large
                    title={t(language, value)}
                    selected={answers.sex === value}
                    colors={colors}
                    onPress={() => patch({ sex: value })}
                    leading={
                      <Text style={styles.sexGlyph}>{value === "male" ? "♂" : "♀"}</Text>
                    }
                  />
                </View>
              ))}
            </View>
          </ChoiceScreen>
        ) : null}
        {step === 3 ? (
          <ChoiceScreen
            title={t(language, "workoutsTitle")}
            subtitle={t(language, "workoutsSubtitle")}
            colors={colors}
            enabled={Boolean(answers.workouts)}
            continueLabel={t(language, "continue")}
            onContinue={() => go(4, "forward")}
          >
            {(
              [
                ["0-2", "workouts02", "workouts02Hint", 1],
                ["3-5", "workouts35", "workouts35Hint", 2],
                ["6+", "workouts6", "workouts6Hint", 3],
              ] as const
            ).map(([value, title, hint, dots], index) => (
              <OptionCard
                key={value}
                index={index}
                title={t(language, title)}
                subtitle={t(language, hint)}
                selected={answers.workouts === value}
                colors={colors}
                onPress={() => patch({ workouts: value as WorkoutBand })}
                trailing={
                  <IntensityDots
                    count={dots}
                    active={answers.workouts === value}
                    color={answers.workouts === value ? colors.selectedLabel : colors.accent}
                  />
                }
              />
            ))}
          </ChoiceScreen>
        ) : null}
        {step === 4 ? (
          <ChoiceScreen
            title={t(language, "hearTitle")}
            subtitle={t(language, "hearSubtitle")}
            colors={colors}
            enabled={Boolean(answers.hearAbout)}
            continueLabel={t(language, "continue")}
            onContinue={() => go(5, "forward")}
            skipLabel={t(language, "skip")}
            onSkip={() => go(5, "forward")}
          >
            {HEAR_OPTIONS.map((item, index) => (
              <HearRow
                key={item.id}
                index={index}
                icon={item.icon}
                title={t(language, item.key)}
                selected={answers.hearAbout === item.id}
                colors={colors}
                onPress={() => patch({ hearAbout: item.id })}
              />
            ))}
          </ChoiceScreen>
        ) : null}
        {step === 5 ? (
          <ChoiceScreen
            title={t(language, "blockersTitle")}
            subtitle={t(language, "blockersSubtitle")}
            colors={colors}
            enabled={answers.blockers.length > 0}
            continueLabel={t(language, "continue")}
            onContinue={() => go(6, "forward")}
          >
            {BLOCKERS.map((item, index) => {
              const selected = answers.blockers.includes(item.id);
              return (
                <OptionCard
                  key={item.id}
                  index={index}
                  title={t(language, item.key)}
                  selected={selected}
                  colors={colors}
                  onPress={() => {
                    const next = selected
                      ? answers.blockers.filter((entry) => entry !== item.id)
                      : [...answers.blockers, item.id];
                    patch({ blockers: next });
                  }}
                />
              );
            })}
          </ChoiceScreen>
        ) : null}
        {step === 6 ? (
          <ChoiceScreen
            title={t(language, "dietTitle")}
            subtitle={t(language, "dietSubtitle")}
            colors={colors}
            enabled={Boolean(answers.diet)}
            continueLabel={t(language, "continue")}
            onContinue={() => go(7, "forward")}
          >
            {DIETS.map((item, index) => (
              <OptionCard
                key={item.id}
                index={index}
                title={t(language, item.key)}
                selected={answers.diet === item.id}
                colors={colors}
                onPress={() => patch({ diet: item.id })}
              />
            ))}
          </ChoiceScreen>
        ) : null}
        {step === 7 ? (
          <ChoiceScreen
            title={t(language, "accomplishTitle")}
            subtitle={t(language, "accomplishSubtitle")}
            colors={colors}
            enabled={Boolean(answers.accomplish)}
            continueLabel={t(language, "continue")}
            onContinue={() => go(8, "forward")}
          >
            {(
              [
                ["healthier", "healthier", "🌿"],
                ["energy", "energy", "⚡"],
                ["body", "body", "✧"],
              ] as const
            ).map(([value, key, icon], index) => (
              <OptionCard
                key={value}
                index={index}
                title={t(language, key)}
                selected={answers.accomplish === value}
                colors={colors}
                onPress={() => patch({ accomplish: value })}
                leading={
                  <BounceIcon active={answers.accomplish === value} glyph={icon} />
                }
              />
            ))}
          </ChoiceScreen>
        ) : null}
        {step === 8 ? (
          <ChoiceScreen
            title={t(language, "potentialTitle")}
            subtitle={t(language, "potentialSubtitle")}
            colors={colors}
            enabled
            continueLabel={t(language, "continue")}
            onContinue={() => go(9, "forward")}
          >
            <PotentialGraph colors={colors} />
          </ChoiceScreen>
        ) : null}
        {step === 9 ? (
          <TrustScreen
            language={language}
            colors={colors}
            onContinue={() => go(10, "forward")}
          />
        ) : null}
        {step === 10 ? (
          <NotifyScreen
            language={language}
            colors={colors}
            onAllow={async () => {
              const granted = await requestDailyReminderPermission();
              patch({ notificationsEnabled: granted });
              go(11, "forward");
            }}
            onSkip={() => {
              patch({ notificationsEnabled: false });
              go(11, "forward");
            }}
          />
        ) : null}
        {step === 11 ? (
          <PrefsScreen
            language={language}
            colors={colors}
            answers={answers}
            onChange={patch}
            onContinue={() => go(12, "forward")}
          />
        ) : null}
        {step === 12 ? (
          <CommitScreen
            language={language}
            onCommitted={() => {
              patch({ committed: true });
              go(13, "forward");
            }}
          />
        ) : null}
        {step === 13 ? (
          <PlanScreen
            language={language}
            colors={colors}
            answers={answers}
            plan={plan}
            onPlan={setPlan}
            onContinue={() => go(14, "forward")}
          />
        ) : null}
        {step === 14 ? (
          <AuthScreen
            language={language}
            colors={colors}
            mode={authMode}
            onMode={setAuthMode}
            onFinish={finish}
          />
        ) : null}
      </ScreenTransition>
      <LanguageSheet
        visible={languageOpen}
        language={language}
        colors={colors}
        onClose={() => setLanguageOpen(false)}
        onSelect={(code: LanguageCode) => patch({ language: code })}
      />
    </View>
  );
}

function ChoiceScreen({
  title,
  subtitle,
  colors,
  enabled,
  continueLabel,
  onContinue,
  skipLabel,
  onSkip,
  children,
}: {
  title: string;
  subtitle: string;
  colors: ThemeColors;
  enabled: boolean;
  continueLabel: string;
  onContinue: () => void;
  skipLabel?: string;
  onSkip?: () => void;
  children: ReactNode;
}) {
  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={[styles.title, { color: colors.label }]}>{title}</Text>
        <Text style={[styles.subtitle, { color: colors.secondary }]}>{subtitle}</Text>
        <View style={styles.stack}>{children}</View>
      </ScrollView>
      <View style={styles.footer}>
        {skipLabel && onSkip ? (
          <Pressable onPress={onSkip} style={styles.skip}>
            <Text style={[styles.skipLabel, { color: colors.secondary }]}>{skipLabel}</Text>
          </Pressable>
        ) : null}
        <ContinueButton
          label={continueLabel}
          enabled={enabled}
          colors={colors}
          onPress={onContinue}
        />
      </View>
    </View>
  );
}

function SplashScreen({
  language,
  onStart,
  onSignIn,
  onOpenLanguage,
}: {
  language: LanguageCode;
  onStart: () => void;
  onSignIn: () => void;
  onOpenLanguage: () => void;
}) {
  const logo = useAnimatedValue(0);
  const headline = useAnimatedValue(0);
  const cta = useAnimatedValue(0);

  useEffect(() => {
    Animated.timing(logo, {
      toValue: 1,
      duration: 420,
      easing: EASE_OUT,
      useNativeDriver: true,
    }).start();
    Animated.timing(headline, {
      toValue: 1,
      delay: 120,
      duration: 420,
      easing: EASE_OUT,
      useNativeDriver: true,
    }).start();
    Animated.timing(cta, {
      toValue: 1,
      delay: 240,
      duration: 420,
      easing: EASE_OUT,
      useNativeDriver: true,
    }).start();
  }, [cta, headline, logo]);

  return (
    <View style={styles.splash}>
      <AnimatedBackdrop />
      <Pressable onPress={onOpenLanguage} style={styles.langChip}>
        <Text style={styles.langChipLabel}>{languageLabel(language)}</Text>
      </Pressable>
      <View style={styles.splashBody}>
        <Animated.View
          style={{
            opacity: logo,
            transform: [
              {
                scale: logo.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.9, 1],
                }),
              },
            ],
          }}
        >
          <Image source={pelicanLogo} style={styles.splashLogo} />
        </Animated.View>
        <Animated.Text
          style={[
            styles.splashHeadline,
            {
              opacity: headline,
              transform: [
                {
                  translateY: headline.interpolate({
                    inputRange: [0, 1],
                    outputRange: [16, 0],
                  }),
                },
              ],
            },
          ]}
        >
          {t(language, "splashHeadline")}
        </Animated.Text>
      </View>
      <Animated.View
        style={[
          styles.splashFooter,
          {
            opacity: cta,
            transform: [
              {
                translateY: cta.interpolate({
                  inputRange: [0, 1],
                  outputRange: [18, 0],
                }),
              },
            ],
          },
        ]}
      >
        <Pressable
          onPressIn={() => void hapticLight()}
          onPress={onStart}
          style={styles.splashCta}
        >
          <Text style={styles.splashCtaLabel}>{t(language, "getStarted")}</Text>
        </Pressable>
        <Pressable onPress={onSignIn}>
          <Text style={styles.signInLink}>{t(language, "alreadyAccount")}</Text>
        </Pressable>
      </Animated.View>
    </View>
  );
}

function HearRow({
  index,
  icon,
  title,
  selected,
  colors,
  onPress,
}: {
  index: number;
  icon: string;
  title: string;
  selected: boolean;
  colors: ThemeColors;
  onPress: () => void;
}) {
  const iconScale = useAnimatedValue(1);
  useEffect(() => {
    if (selected) {
      iconScale.setValue(0.8);
      Animated.sequence([springTo(iconScale, 1.18), springTo(iconScale, 1)]).start();
    }
  }, [iconScale, selected]);

  return (
    <OptionCard
      index={index}
      title={title}
      selected={selected}
      colors={colors}
      onPress={onPress}
      leading={
        <Animated.Text
          style={[
            styles.hearIcon,
            {
              color: selected ? colors.selectedLabel : colors.label,
              transform: [{ scale: iconScale }],
            },
          ]}
        >
          {icon}
        </Animated.Text>
      }
    />
  );
}

function BounceIcon({ active, glyph }: { active: boolean; glyph: string }) {
  const scale = useAnimatedValue(1);
  useEffect(() => {
    if (!active) {
      return;
    }
    scale.setValue(0.86);
    Animated.sequence([springTo(scale, 1.2), springTo(scale, 1)]).start();
  }, [active, scale]);
  return (
    <Animated.Text style={[styles.bounceIcon, { transform: [{ scale }] }]}>
      {glyph}
    </Animated.Text>
  );
}

function TrustScreen({
  language,
  colors,
  onContinue,
}: {
  language: LanguageCode;
  colors: ThemeColors;
  onContinue: () => void;
}) {
  const halo = useAnimatedValue(0);
  const copy = useAnimatedValue(0);

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(halo, {
          toValue: 1,
          duration: 1600,
          useNativeDriver: true,
        }),
        Animated.timing(halo, {
          toValue: 0,
          duration: 1600,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    Animated.timing(copy, {
      toValue: 1,
      delay: 180,
      duration: 520,
      easing: EASE_OUT,
      useNativeDriver: true,
    }).start();
    return () => loop.stop();
  }, [copy, halo]);

  return (
    <View style={styles.screen}>
      <View style={styles.trustBody}>
        <View style={styles.haloWrap}>
          <Animated.View
            style={[
              styles.halo,
              {
                backgroundColor: `${colors.accent}33`,
                opacity: halo.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.45, 0.85],
                }),
                transform: [
                  {
                    scale: halo.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.96, 1.05],
                    }),
                  },
                ],
              },
            ]}
          />
          <Image source={pelicanLogo} style={styles.trustLogo} />
        </View>
        <Animated.View
          style={{
            opacity: copy,
            transform: [
              {
                translateY: copy.interpolate({
                  inputRange: [0, 1],
                  outputRange: [12, 0],
                }),
              },
            ],
          }}
        >
          <Text style={[styles.title, { color: colors.label, textAlign: "center" }]}>
            {t(language, "trustTitle")}
          </Text>
          <Text style={[styles.subtitle, { color: colors.secondary, textAlign: "center" }]}>
            {t(language, "trustBody")}
          </Text>
          <Text style={[styles.privacy, { color: colors.label }]}>
            {t(language, "trustPrivacy")}
          </Text>
        </Animated.View>
      </View>
      <View style={styles.footer}>
        <ContinueButton
          label={t(language, "continue")}
          enabled
          colors={colors}
          onPress={onContinue}
        />
      </View>
    </View>
  );
}

function NotifyScreen({
  language,
  colors,
  onAllow,
  onSkip,
}: {
  language: LanguageCode;
  colors: ThemeColors;
  onAllow: () => void;
  onSkip: () => void;
}) {
  const preview = useAnimatedValue(0);
  useEffect(() => {
    springTo(preview, 1, { friction: 8, tension: 70 }).start();
  }, [preview]);

  return (
    <View style={styles.screen}>
      <Animated.View
        style={[
          styles.notifyCard,
          {
            backgroundColor: colors.card,
            opacity: preview,
            transform: [
              {
                translateY: preview.interpolate({
                  inputRange: [0, 1],
                  outputRange: [-20, 0],
                }),
              },
            ],
          },
        ]}
      >
        <Image source={pelicanLogo} style={styles.notifyLogo} />
        <View style={{ flex: 1 }}>
          <Text style={[styles.notifyTitle, { color: colors.label }]}>
            {t(language, "notifyPreviewTitle")}
          </Text>
          <Text style={[styles.notifyBody, { color: colors.secondary }]}>
            {t(language, "notifyPreviewBody")}
          </Text>
        </View>
      </Animated.View>
      <Text style={[styles.title, { color: colors.label }]}>{t(language, "notifyTitle")}</Text>
      <Text style={[styles.subtitle, { color: colors.secondary }]}>
        {t(language, "notifyBody")}
      </Text>
      <View style={{ flex: 1 }} />
      <View style={styles.footer}>
        <ContinueButton
          label={t(language, "allow")}
          enabled
          colors={colors}
          onPress={onAllow}
        />
        <Pressable onPress={onSkip} style={styles.skip}>
          <Text style={[styles.skipLabel, { color: colors.secondary }]}>
            {t(language, "notNow")}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

function PrefsScreen({
  language,
  colors,
  answers,
  onChange,
  onContinue,
}: {
  language: LanguageCode;
  colors: ThemeColors;
  answers: OnboardingAnswers;
  onChange: (partial: Partial<OnboardingAnswers>) => void;
  onContinue: () => void;
}) {
  const enabled =
    answers.addCalorieBurn !== null && answers.rolloverCalories !== null;

  return (
    <ChoiceScreen
      title={t(language, "prefsTitle")}
      subtitle={t(language, "prefsSubtitle")}
      colors={colors}
      enabled={enabled}
      continueLabel={t(language, "continue")}
      onContinue={onContinue}
    >
      <PrefCard
        title={t(language, "burnTitle")}
        body={t(language, "burnBody")}
        value={answers.addCalorieBurn}
        colors={colors}
        yes={t(language, "yes")}
        no={t(language, "no")}
        onChange={(value) => onChange({ addCalorieBurn: value })}
      />
      <PrefCard
        title={t(language, "rolloverTitle")}
        body={t(language, "rolloverBody")}
        value={answers.rolloverCalories}
        colors={colors}
        yes={t(language, "yes")}
        no={t(language, "no")}
        onChange={(value) => onChange({ rolloverCalories: value })}
      />
      <View style={styles.previewPills}>
        <View style={[styles.previewPill, { backgroundColor: colors.card }]}>
          <Text style={{ color: colors.label, fontWeight: "700" }}>
            {answers.addCalorieBurn
              ? t(language, "previewBurnOn")
              : t(language, "previewBurnOff")}
          </Text>
        </View>
        <View style={[styles.previewPill, { backgroundColor: colors.card }]}>
          <Text style={{ color: colors.label, fontWeight: "700" }}>
            {answers.rolloverCalories
              ? t(language, "previewRollOn")
              : t(language, "previewRollOff")}
          </Text>
        </View>
      </View>
    </ChoiceScreen>
  );
}

function PrefCard({
  title,
  body,
  value,
  colors,
  yes,
  no,
  onChange,
}: {
  title: string;
  body: string;
  value: boolean | null;
  colors: ThemeColors;
  yes: string;
  no: string;
  onChange: (value: boolean) => void;
}) {
  return (
    <View style={[styles.prefCard, { backgroundColor: colors.card }]}>
      <Text style={[styles.prefTitle, { color: colors.label }]}>{title}</Text>
      <Text style={[styles.prefBody, { color: colors.secondary }]}>{body}</Text>
      <View style={styles.segment}>
        {[true, false].map((option) => {
          const selected = value === option;
          return (
            <Pressable
              key={String(option)}
              onPress={() => {
                void hapticSelection();
                onChange(option);
              }}
              style={[
                styles.segmentItem,
                {
                  backgroundColor: selected ? colors.selected : colors.fill,
                },
              ]}
            >
              <Text
                style={{
                  color: selected ? colors.selectedLabel : colors.label,
                  fontWeight: "700",
                }}
              >
                {option ? yes : no}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function CommitScreen({
  language,
  onCommitted,
}: {
  language: LanguageCode;
  onCommitted: () => void;
}) {
  const darken = useAnimatedValue(0);

  return (
    <View style={[styles.screen, { backgroundColor: "#0B0B10" }]}>
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundColor: "#050508",
            opacity: darken,
          },
        ]}
      />
      <Text style={[styles.title, { color: "#F5F5F7", textAlign: "center" }]}>
        {t(language, "commitTitle")}
      </Text>
      <View style={{ flex: 1, justifyContent: "center" }}>
        <FingerprintHold
          hint={t(language, "commitHint")}
          committedLabel={t(language, "committed")}
          onProgress={(value) => {
            darken.setValue(value);
          }}
          onCommitted={onCommitted}
        />
      </View>
    </View>
  );
}

function GeneratingRing({
  percent,
  colors,
}: {
  percent: number;
  colors: ThemeColors;
}) {
  const size = 148;
  const stroke = 10;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (percent / 100) * circumference;

  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <Svg width={size} height={size}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={colors.fill}
          strokeWidth={stroke}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={colors.ink}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <Text style={[styles.percent, { color: colors.label, position: "absolute" }]}>
        {percent}%
      </Text>
    </View>
  );
}

function PlanScreen({
  language,
  colors,
  answers,
  plan,
  onPlan,
  onContinue,
}: {
  language: LanguageCode;
  colors: ThemeColors;
  answers: OnboardingAnswers;
  plan: CustomPlan | null;
  onPlan: (plan: CustomPlan) => void;
  onContinue: () => void;
}) {
  const [stage, setStage] = useState(0);
  const [percent, setPercent] = useState(0);
  const reveal = useAnimatedValue(plan ? 1 : 0);
  const stages = useMemo(
    () => [t(language, "analyzing"), t(language, "bmr"), t(language, "metabolism")],
    [language],
  );

  useEffect(() => {
    if (plan) {
      return;
    }
    let current = 0;
    const timer = setInterval(() => {
      current += 2;
      setPercent(Math.min(100, current));
      if (current === 34 || current === 68 || current === 100) {
        setStage((value) => Math.min(3, value + 1));
        void hapticSelection();
      }
      if (current >= 100) {
        clearInterval(timer);
        const next = generateCustomPlan(answers);
        onPlan(next);
        Animated.spring(reveal, {
          toValue: 1,
          friction: 8,
          tension: 70,
          useNativeDriver: true,
        }).start();
      }
    }, 55);
    return () => clearInterval(timer);
  }, [answers, onPlan, plan, reveal]);

  if (!plan) {
    return (
      <View style={styles.screen}>
        <Text style={[styles.title, { color: colors.label }]}>
          {t(language, "generatingTitle")}
        </Text>
        <View style={styles.generateWrap}>
          <GeneratingRing percent={percent} colors={colors} />
          <Text style={[styles.subtitle, { color: colors.secondary }]}>
            {stages[Math.min(stage, 2)]}
          </Text>
        </View>
        <View style={styles.stack}>
          {stages.map((label, index) => (
            <View key={label} style={styles.stageRow}>
              <Text style={{ color: colors.label, fontSize: 16, fontWeight: "600" }}>
                {label}
              </Text>
              <Text style={{ color: stage > index ? colors.green : colors.secondary }}>
                {stage > index ? "✓" : "·"}
              </Text>
            </View>
          ))}
        </View>
      </View>
    );
  }

  return (
    <Animated.View
      style={[
        styles.screen,
        {
          opacity: reveal,
          transform: [
            {
              scale: reveal.interpolate({
                inputRange: [0, 1],
                outputRange: [0.96, 1],
              }),
            },
          ],
        },
      ]}
    >
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={[styles.eyebrow, { color: colors.secondary }]}>
          {t(language, "planReady")}
        </Text>
        <Text style={[styles.title, { color: colors.label }]}>{plan.headline}</Text>
        <View style={[styles.planCard, { backgroundColor: colors.card }]}>
          <Text style={[styles.subtitle, { color: colors.secondary }]}>
            {t(language, "dailyCalories")}
          </Text>
          <CountUp
            value={plan.dailyCalories}
            style={[styles.calorieValue, { color: colors.label }]}
          />
          <MacroRings
            protein={plan.proteinGrams}
            carbs={plan.carbGrams}
            fat={plan.fatGrams}
            colors={colors}
          />
        </View>
      </ScrollView>
      <View style={styles.footer}>
        <ContinueButton
          label={t(language, "letsGo")}
          enabled
          colors={colors}
          onPress={onContinue}
        />
      </View>
    </Animated.View>
  );
}

function AuthScreen({
  language,
  colors,
  mode,
  onMode,
  onFinish,
}: {
  language: LanguageCode;
  colors: ThemeColors;
  mode: "choose" | "signup" | "signin";
  onMode: (mode: "choose" | "signup" | "signin") => void;
  onFinish: (session: AuthSession) => Promise<void>;
}) {
  const sheet = useAnimatedValue(0);
  const form = useAnimatedValue(mode === "choose" ? 0 : 1);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    springTo(sheet, 1, { friction: 8, tension: 68 }).start();
  }, [sheet]);

  useEffect(() => {
    Animated.timing(form, {
      toValue: mode === "choose" ? 0 : 1,
      duration: 240,
      easing: EASE_OUT,
      useNativeDriver: false,
    }).start();
  }, [form, mode]);

  const formHeight = form.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 168],
  });

  async function submitEmail() {
    if (!email.includes("@") || password.length < 6) {
      setError(t(language, "invalidEmail"));
      return;
    }
    await onFinish({
      method: "email",
      email,
      signedInAt: new Date().toISOString(),
    });
  }

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <Animated.View
        style={[
          styles.authSheet,
          {
            backgroundColor: colors.card,
            opacity: sheet,
            transform: [
              {
                translateY: sheet.interpolate({
                  inputRange: [0, 1],
                  outputRange: [36, 0],
                }),
              },
            ],
          },
        ]}
      >
        <Image source={pelicanLogo} style={styles.authLogo} />
        <Text style={[styles.title, { color: colors.label, textAlign: "center" }]}>
          {t(language, "authTitle")}
        </Text>
        <Text style={[styles.subtitle, { color: colors.secondary, textAlign: "center" }]}>
          {t(language, "authSubtitle")}
        </Text>
        <Pressable
          onPressIn={() => void hapticLight()}
          onPress={() =>
            void onFinish({
              method: "google",
              email: null,
              signedInAt: new Date().toISOString(),
            })
          }
          style={[styles.google, { backgroundColor: colors.ink }]}
        >
          <Text style={[styles.googleLabel, { color: colors.ctaLabel }]}>
            {t(language, "google")}
          </Text>
        </Pressable>
        <Pressable
          onPress={() => onMode(mode === "signin" ? "signin" : "signup")}
          style={[styles.emailBtn, { borderColor: colors.divider }]}
        >
          <Text style={{ color: colors.label, fontWeight: "700", fontSize: 16 }}>
            {mode === "signin" ? t(language, "emailSignin") : t(language, "emailSignup")}
          </Text>
        </Pressable>
        <Animated.View style={{ height: formHeight, overflow: "hidden" }}>
          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder={t(language, "email")}
            placeholderTextColor={colors.secondary}
            autoCapitalize="none"
            keyboardType="email-address"
            style={[styles.input, { color: colors.label, borderColor: colors.divider }]}
          />
          <TextInput
            value={password}
            onChangeText={setPassword}
            placeholder={t(language, "password")}
            placeholderTextColor={colors.secondary}
            secureTextEntry
            style={[styles.input, { color: colors.label, borderColor: colors.divider }]}
          />
          {error ? <Text style={{ color: colors.danger }}>{error}</Text> : null}
          <ContinueButton
            label={mode === "signin" ? t(language, "signIn") : t(language, "signUp")}
            enabled
            colors={colors}
            onPress={() => void submitEmail()}
          />
        </Animated.View>
        <Pressable
          onPress={() => {
            if (mode === "choose") {
              onMode("signup");
              return;
            }
            onMode(mode === "signin" ? "signup" : "signin");
          }}
        >
          <Text style={[styles.authLink, { color: colors.accent }]}>
            {mode === "signin" ? t(language, "needAccount") : t(language, "haveAccount")}
          </Text>
        </Pressable>
      </Animated.View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  screen: { flex: 1, paddingHorizontal: 24 },
  scroll: { paddingBottom: 24, gap: 12 },
  title: {
    fontSize: 34,
    fontWeight: "700",
    letterSpacing: -1.15,
    lineHeight: 40,
    marginTop: 8,
  },
  subtitle: {
    marginTop: 8,
    marginBottom: 18,
    fontSize: 16,
    lineHeight: 22,
  },
  stack: { gap: 12 },
  footer: { paddingBottom: 18, gap: 10 },
  skip: { alignItems: "center", paddingVertical: 6 },
  skipLabel: { fontSize: 15, fontWeight: "600" },
  sexRow: { flexDirection: "row", gap: 12 },
  sexCard: { flex: 1 },
  sexGlyph: { fontSize: 28 },
  splash: { flex: 1, paddingHorizontal: 24, paddingTop: 12 },
  langChip: {
    alignSelf: "flex-end",
    backgroundColor: "rgba(255,255,255,0.12)",
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  langChipLabel: { color: "#FFFFFF", fontWeight: "700", fontSize: 13 },
  splashBody: { flex: 1, justifyContent: "center", alignItems: "center", gap: 22 },
  splashLogo: { width: 108, height: 108, borderRadius: 28 },
  splashHeadline: {
    color: "#FFFFFF",
    fontSize: 36,
    lineHeight: 42,
    fontWeight: "700",
    letterSpacing: -1.2,
    textAlign: "center",
  },
  splashFooter: { paddingBottom: 28, gap: 16 },
  splashCta: {
    height: 56,
    borderRadius: 999,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  splashCtaLabel: { color: "#111111", fontSize: 17, fontWeight: "700" },
  signInLink: {
    color: "rgba(255,255,255,0.78)",
    textAlign: "center",
    fontSize: 15,
    fontWeight: "600",
  },
  authLink: {
    textAlign: "center",
    fontSize: 15,
    fontWeight: "600",
    marginTop: 4,
  },
  hearIcon: { fontSize: 20, width: 28, textAlign: "center" },
  bounceIcon: { fontSize: 22 },
  trustBody: { flex: 1, justifyContent: "center", gap: 18 },
  haloWrap: { alignItems: "center", justifyContent: "center", height: 180 },
  halo: {
    position: "absolute",
    width: 168,
    height: 168,
    borderRadius: 84,
  },
  trustLogo: { width: 92, height: 92, borderRadius: 24 },
  privacy: {
    marginTop: 16,
    textAlign: "center",
    fontSize: 14,
    fontWeight: "700",
  },
  notifyCard: {
    marginTop: 12,
    marginBottom: 28,
    borderRadius: 20,
    padding: 14,
    flexDirection: "row",
    gap: 12,
    alignItems: "center",
  },
  notifyLogo: { width: 36, height: 36, borderRadius: 10 },
  notifyTitle: { fontSize: 15, fontWeight: "700" },
  notifyBody: { marginTop: 2, fontSize: 13, lineHeight: 18 },
  prefCard: { borderRadius: 22, padding: 16, gap: 8 },
  prefTitle: { fontSize: 17, fontWeight: "700", letterSpacing: -0.3 },
  prefBody: { fontSize: 14, lineHeight: 20 },
  segment: { flexDirection: "row", gap: 8, marginTop: 6 },
  segmentItem: {
    flex: 1,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  previewPills: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  previewPill: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
  generateWrap: { alignItems: "center", marginVertical: 28, gap: 8 },
  percent: { fontSize: 32, fontWeight: "700", letterSpacing: -1.2 },
  stageRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 10,
  },
  eyebrow: {
    marginTop: 8,
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1.4,
    textTransform: "uppercase",
  },
  planCard: { borderRadius: 28, padding: 20, gap: 16, marginTop: 8 },
  calorieValue: { fontSize: 48, fontWeight: "700", letterSpacing: -1.6 },
  authSheet: {
    marginTop: 28,
    borderRadius: 32,
    padding: 22,
    gap: 12,
  },
  authLogo: { width: 64, height: 64, borderRadius: 18, alignSelf: "center" },
  google: {
    height: 54,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
  },
  googleLabel: { fontSize: 16, fontWeight: "700" },
  emailBtn: {
    height: 54,
    borderRadius: 999,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  input: {
    height: 48,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    marginBottom: 8,
    fontSize: 16,
  },
});
