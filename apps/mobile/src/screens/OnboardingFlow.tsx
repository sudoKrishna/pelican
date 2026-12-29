import { useEffect, useMemo, useRef, useState } from "react";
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
import { LinearGradient } from "expo-linear-gradient";
import {
  ONBOARDING_STEP_COUNT,
  ageFromBirthDate,
  cmToFeetInches,
  dailyCaloriesForPace,
  estimateTdee,
  feetInchesToCm,
  FACE_SHAPE_LABELS,
  METRIC_KEYS,
  METRIC_LABELS,
  formatScore,
  generateCustomPlan,
  generateFaceScan,
  kgToLbs,
  lbsToKg,
  mifflinStJeorBmr,
  monthsToReachGoal,
  type Accomplish,
  type AuthSession,
  type Blocker,
  type CustomPlan,
  type Diet,
  type Goal,
  type HearAbout,
  type HeightUnit,
  type LanguageCode,
  type OnboardingAnswers,
  type OnboardingState,
  type Sex,
  type WeightUnit,
  type WorkoutBand,
} from "@pelican/shared";
import { ChoiceLayout, onboardingText } from "../components/ChoiceLayout";
import { CommitHold } from "../components/CommitHold";
import { ComparisonBars } from "../components/ComparisonBars";
import { ContinueButton } from "../components/ContinueButton";
import { CheckMark, Glyph } from "../components/Glyph";
import { GoalSpeedSlider, snapGoalSpeed } from "../components/GoalSpeedSlider";
import { LanguageSheet } from "../components/LanguageSheet";
import { OptionCard } from "../components/OptionCard";
import { PhoneMockup } from "../components/PhoneMockup";
import { PotentialChart } from "../components/PotentialChart";
import { ProgressHeader } from "../components/ProgressHeader";
import { ProjectedCurve } from "../components/ProjectedCurve";
import { RulerPicker } from "../components/RulerPicker";
import { ScreenTransition } from "../components/ScreenTransition";
import { SegmentedToggle } from "../components/SegmentedToggle";
import { WheelPicker } from "../components/WheelPicker";
import {
  displayWeightValue,
  formatPlanDate,
  formatWeight,
  round1,
  weightDirection,
} from "../format";
import { hapticLight, hapticSelection } from "../haptics";
import { languageShort, t, tf } from "../i18n";
import { useAnimatedValue } from "../motion";
import { readOnboardingState, writeOnboardingState } from "../storage";
import {
  accountEmail,
  createApiSession,
  saveOnboardingRemote,
  submitFaceScan,
} from "../api";
import { compressPhoto } from "../photo";
import { PaywallScreen } from "./PaywallScreen";
import { onboarding } from "../theme";
import pelicanLogo from "../../assets/pelican-logo.jpg";
import {
  FirstScanScreen,
  FocusAreasScreen,
  SkinProfileScreen,
  SleepHydrationScreen,
} from "./LooksOnboarding";

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const HEAR_OPTIONS: {
  id: HearAbout;
  icon: string;
  set?: "feather" | "ionicons" | "material";
  key: Parameters<typeof t>[1];
}[] = [
  { id: "instagram", icon: "instagram", key: "instagram" },
  { id: "facebook", icon: "facebook", key: "facebook" },
  { id: "tiktok", icon: "music", key: "tiktok" },
  { id: "youtube", icon: "youtube", key: "youtube" },
  { id: "google", icon: "search", key: "google" },
  { id: "x", icon: "twitter", key: "x" },
  { id: "friend", icon: "users", key: "friend" },
  { id: "play-store", icon: "play", key: "playStore" },
  { id: "tv", icon: "tv", key: "tv" },
  { id: "other", icon: "more-horizontal", key: "other" },
];

const BLOCKERS: {
  id: Blocker;
  icon: string;
  key: Parameters<typeof t>[1];
}[] = [
  { id: "lack-of-consistency", icon: "repeat", key: "consistency" },
  { id: "unhealthy-habits", icon: "slash", key: "unhealthy" },
  { id: "lack-of-support", icon: "user-x", key: "support" },
  { id: "busy-schedule", icon: "clock", key: "busy" },
  { id: "lack-of-meal-inspiration", icon: "book-open", key: "inspiration" },
];

const DIETS: { id: Diet; icon: string; set: "material"; key: Parameters<typeof t>[1] }[] =
  [
    { id: "balanced", icon: "food-apple-outline", set: "material", key: "balanced" },
    { id: "whole-food", icon: "leaf", set: "material", key: "wholeFood" },
    { id: "mediterranean", icon: "fish", set: "material", key: "mediterranean" },
    { id: "flexitarian", icon: "carrot", set: "material", key: "flexitarian" },
    { id: "pescatarian", icon: "fish", set: "material", key: "pescatarian" },
    { id: "vegetarian", icon: "sprout-outline", set: "material", key: "vegetarian" },
    { id: "vegan", icon: "leaf-maple", set: "material", key: "vegan" },
    { id: "low-carb", icon: "food-steak", set: "material", key: "lowCarb" },
    { id: "keto", icon: "cheese", set: "material", key: "keto" },
  ];

const ACCOMPLISH: {
  id: Accomplish;
  icon: string;
  key: Parameters<typeof t>[1];
}[] = [
  { id: "healthier", icon: "heart", key: "healthier" },
  { id: "energy", icon: "zap", key: "energy" },
  { id: "motivated", icon: "target", key: "motivated" },
  { id: "body", icon: "smile", key: "body" },
];

const PLAN_STEP = 26;
const AUTH_STEP = 27;
const PROGRESS_STEPS = 25;

function daysInMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate();
}

function parseBirth(birthDate: string) {
  const [year, month, day] = birthDate.split("-").map(Number);
  return {
    year: year || 2000,
    monthIndex: Math.max(0, (month || 3) - 1),
    day: day || 15,
  };
}

function toBirthDate(year: number, monthIndex: number, day: number): string {
  const maxDay = daysInMonth(year, monthIndex);
  const safeDay = Math.min(day, maxDay);
  return `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(safeDay).padStart(2, "0")}`;
}

export function OnboardingFlow({
  initial,
  onProgress,
  onComplete,
}: {
  initial: OnboardingState;
  onProgress?: (state: OnboardingState) => void;
  onComplete: (state: OnboardingState) => void;
}) {
  const [step, setStep] = useState(
    initial.session ? ONBOARDING_STEP_COUNT : initial.step,
  );
  const [direction, setDirection] = useState<"forward" | "back">("forward");
  const [answers, setAnswers] = useState<OnboardingAnswers>(initial.answers);
  const [plan, setPlan] = useState<CustomPlan | null>(initial.plan);
  const [languageOpen, setLanguageOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [pendingComplete, setPendingComplete] = useState<OnboardingState | null>(
    null,
  );
  const language = answers.language;
  const stepRef = useRef(step);

  useEffect(() => {
    stepRef.current = step;
  }, [step]);

  async function flushOnboardingState() {
    const state: OnboardingState = {
      completed: false,
      step,
      answers,
      plan,
      session: null,
    };
    try {
      await writeOnboardingState(state);
    } catch {
      // Camera capture should still open if persistence fails.
    }
    onProgress?.(state);
  }

  useEffect(() => {
    let cancelled = false;
    async function hydrate() {
      try {
        const stored = await readOnboardingState();
        if (cancelled) {
          return;
        }
        if (!stored.completed) {
          const nextStep = stored.session ? ONBOARDING_STEP_COUNT : stored.step;
          if (nextStep >= stepRef.current) {
            setStep(nextStep);
            setAnswers(stored.answers);
            setPlan(stored.plan);
          }
        }
      } catch {
        // Keep the in-memory onboarding state if hydration fails.
      } finally {
        if (!cancelled) {
          setHydrated(true);
        }
      }
    }
    void hydrate();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) {
      return;
    }
    const state: OnboardingState = {
      completed: false,
      step,
      answers,
      plan,
      session: null,
    };
    void writeOnboardingState(state).catch(() => {
      // Step changes should still update in-memory progress.
    });
    onProgress?.(state);
  }, [answers, hydrated, onProgress, plan, step]);

  function go(next: number, dir: "forward" | "back") {
    setDirection(dir);
    setStep(next);
  }

  function patch(partial: Partial<OnboardingAnswers>) {
    setAnswers((current) => ({ ...current, ...partial }));
  }

  function selectAndAdvance<K extends keyof OnboardingAnswers>(
    key: K,
    value: OnboardingAnswers[K],
    next: number,
  ) {
    patch({ [key]: value } as Partial<OnboardingAnswers>);
    setTimeout(() => go(next, "forward"), 280);
  }

  async function finish(session: AuthSession) {
    const nextPlan = plan ?? generateCustomPlan(answers);
    let faceScan = answers.faceScan ?? generateFaceScan(answers);
    const email = accountEmail(session.email ?? "user");
    try {
      const apiSession = await createApiSession({
        email,
        displayName: session.email ?? "Pelican",
      });
      if (apiSession) {
        await saveOnboardingRemote(answers, session.email ?? "Pelican");
        const front = faceScan.frontUri ? await compressPhoto(faceScan.frontUri) : null;
        const side = faceScan.sideUri ? await compressPhoto(faceScan.sideUri) : null;
        const remoteScan = await submitFaceScan({
          frontPhotoBase64: front?.base64,
          sidePhotoBase64: side?.base64,
          source: faceScan.source,
          frontUri: faceScan.frontUri,
          sideUri: faceScan.sideUri,
        });
        if (remoteScan) {
          faceScan = remoteScan;
        }
      }
    } catch {
      // Offline onboarding still continues with local scores.
    }
    const state: OnboardingState = {
      completed: true,
      step: ONBOARDING_STEP_COUNT,
      answers: { ...answers, faceScan },
      plan: nextPlan,
      session: { ...session, email },
    };
    try {
      await writeOnboardingState(state);
    } catch {
      // Completing onboarding should still open the dashboard.
    }
    setPendingComplete(state);
  }

  if (pendingComplete) {
    return (
      <PaywallScreen
        onDone={() => onComplete(pendingComplete)}
      />
    );
  }

  const showChrome = step >= 2 && step <= PLAN_STEP;
  const progress = (step - 1) / PROGRESS_STEPS;

  return (
    <View style={styles.root}>
      {showChrome ? (
        <ProgressHeader
          progress={progress}
          onBack={() => {
            if (step === 13 && answers.goal === "maintain") {
              go(11, "back");
              return;
            }
            go(Math.max(1, step - 1), "back");
          }}
        />
      ) : null}
      <ScreenTransition key={step} direction={direction}>
        {step === 1 ? (
          <LandingScreen
            language={language}
            onStart={() => go(2, "forward")}
            onSignIn={() => go(AUTH_STEP, "forward")}
            onOpenLanguage={() => setLanguageOpen(true)}
          />
        ) : null}
        {step === 2 ? (
          <ChoiceLayout
            title={t(language, "sexTitle")}
            subtitle={t(language, "sexSubtitle")}
            hideContinue
          >
            {(
              [
                ["male", "male", "male", "ionicons"],
                ["female", "female", "female", "ionicons"],
                ["other", "otherSex", "minus", "feather"],
              ] as const
            ).map(([value, key, icon, set]) => (
              <OptionCard
                key={value}
                title={t(language, key)}
                selected={answers.sex === value}
                onPress={() => selectAndAdvance("sex", value as Sex, 3)}
                leading={<Glyph name={icon} set={set} />}
              />
            ))}
          </ChoiceLayout>
        ) : null}
        {step === 3 ? (
          <ChoiceLayout
            title={t(language, "workoutsTitle")}
            subtitle={t(language, "workoutsSubtitle")}
            hideContinue
          >
            {(
              [
                ["0-2", "workouts02", "workouts02Hint"],
                ["3-5", "workouts35", "workouts35Hint"],
                ["6+", "workouts6", "workouts6Hint"],
              ] as const
            ).map(([value, title, hint], index) => (
              <OptionCard
                key={value}
                title={t(language, title)}
                subtitle={t(language, hint)}
                selected={answers.workouts === value}
                onPress={() =>
                  selectAndAdvance("workouts", value as WorkoutBand, 4)
                }
                leading={
                  <View style={styles.intensity}>
                    {Array.from({ length: 3 }, (_, dot) => (
                      <View
                        key={dot}
                        style={[
                          styles.intensityDot,
                          dot <= index ? styles.intensityDotOn : null,
                        ]}
                      />
                    ))}
                  </View>
                }
              />
            ))}
          </ChoiceLayout>
        ) : null}
        {step === 4 ? (
          <ChoiceLayout title={t(language, "hearTitle")} hideContinue>
            {HEAR_OPTIONS.map((item) => (
              <OptionCard
                key={item.id}
                title={t(language, item.key)}
                selected={answers.hearAbout === item.id}
                onPress={() => selectAndAdvance("hearAbout", item.id, 5)}
                leading={<Glyph name={item.icon} set={item.set} />}
              />
            ))}
          </ChoiceLayout>
        ) : null}
        {step === 5 ? (
          <HeightScreen
            language={language}
            answers={answers}
            onChange={patch}
            onContinue={() => go(6, "forward")}
          />
        ) : null}
        {step === 6 ? (
          <WeightScreen
            language={language}
            answers={answers}
            onChange={patch}
            onContinue={() => go(7, "forward")}
          />
        ) : null}
        {step === 7 ? (
          <DobScreen
            language={language}
            answers={answers}
            onChange={patch}
            onContinue={() => go(8, "forward")}
          />
        ) : null}
        {step === 8 ? (
          <ChoiceLayout title={t(language, "trainerTitle")} hideContinue>
            <OptionCard
              title={t(language, "yes")}
              selected={answers.worksWithTrainer === true}
              onPress={() => selectAndAdvance("worksWithTrainer", true, 9)}
            />
            <OptionCard
              title={t(language, "no")}
              selected={answers.worksWithTrainer === false}
              onPress={() => selectAndAdvance("worksWithTrainer", false, 9)}
            />
          </ChoiceLayout>
        ) : null}
        {step === 9 ? (
          <ChoiceLayout
            title={t(language, "goalTitle")}
            subtitle={t(language, "goalSubtitle")}
            hideContinue
            centered
          >
            <View style={styles.fullWidth}>
              {(
                [
                  ["lose", "loseWeight", "trending-down"],
                  ["maintain", "maintain", "minus"],
                  ["gain", "gainWeight", "trending-up"],
                ] as const
              ).map(([value, key, icon]) => (
                <View key={value} style={styles.goalCard}>
                  <OptionCard
                    title={t(language, key)}
                    selected={answers.goal === value}
                    onPress={() => {
                      const desired =
                        value === "maintain"
                          ? answers.weightKg
                          : value === "gain"
                            ? round1(answers.weightKg + 4)
                            : round1(Math.max(40, answers.weightKg - 4));
                      patch({ goal: value as Goal, desiredWeightKg: desired });
                      setTimeout(() => go(10, "forward"), 280);
                    }}
                    leading={<Glyph name={icon} />}
                  />
                </View>
              ))}
            </View>
          </ChoiceLayout>
        ) : null}
        {step === 10 ? (
          <DesiredWeightScreen
            language={language}
            answers={answers}
            onChange={patch}
            onContinue={() => go(11, "forward")}
          />
        ) : null}
        {step === 11 ? (
          <RealisticScreen
            language={language}
            answers={answers}
            onContinue={() =>
              go(answers.goal === "maintain" ? 13 : 12, "forward")
            }
          />
        ) : null}
        {step === 12 ? (
          <SpeedScreen
            language={language}
            answers={answers}
            onChange={patch}
            onContinue={() => go(13, "forward")}
          />
        ) : null}
        {step === 13 ? (
          <ChoiceLayout
            title={
              answers.goal === "gain"
                ? t(language, "compareGainTitle")
                : answers.goal === "maintain"
                  ? t(language, "compareMaintainTitle")
                  : t(language, "compareTitle")
            }
            continueLabel={t(language, "continue")}
            continueEnabled
            onContinue={() => go(14, "forward")}
            centered
          >
            <View style={styles.compareWrap}>
              <ComparisonBars
                leftLabel={t(language, "withoutPelican")}
                rightLabel={t(language, "withPelican")}
              />
              <Text style={styles.caption}>{t(language, "compareCaption")}</Text>
            </View>
          </ChoiceLayout>
        ) : null}
        {step === 14 ? (
          <ChoiceLayout title={t(language, "obstaclesTitle")} hideContinue>
            {BLOCKERS.map((item) => (
              <OptionCard
                key={item.id}
                title={t(language, item.key)}
                selected={answers.blockers[0] === item.id}
                onPress={() => {
                  patch({ blockers: [item.id] });
                  setTimeout(() => go(15, "forward"), 280);
                }}
                leading={<Glyph name={item.icon} />}
              />
            ))}
          </ChoiceLayout>
        ) : null}
        {step === 15 ? (
          <ChoiceLayout title={t(language, "dietTitle")} hideContinue>
            {DIETS.map((item) => (
              <OptionCard
                key={item.id}
                title={t(language, item.key)}
                selected={answers.diet === item.id}
                onPress={() => selectAndAdvance("diet", item.id, 16)}
                leading={<Glyph name={item.icon} set={item.set} />}
              />
            ))}
          </ChoiceLayout>
        ) : null}
        {step === 16 ? (
          <ChoiceLayout title={t(language, "accomplishTitle")} hideContinue>
            {ACCOMPLISH.map((item) => (
              <OptionCard
                key={item.id}
                title={t(language, item.key)}
                selected={answers.accomplish === item.id}
                onPress={() => selectAndAdvance("accomplish", item.id, 17)}
                leading={<Glyph name={item.icon} />}
              />
            ))}
          </ChoiceLayout>
        ) : null}
        {step === 17 ? (
          <ChoiceLayout
            title={t(language, "potentialTitle")}
            continueLabel={t(language, "continue")}
            continueEnabled
            onContinue={() => go(18, "forward")}
            centered
          >
            <PotentialChart
              currentKg={answers.weightKg}
              desiredKg={
                answers.goal === "maintain"
                  ? answers.weightKg
                  : answers.desiredWeightKg
              }
              paceKgPerWeek={answers.paceKgPerWeek}
              goal={answers.goal ?? "lose"}
              unit={answers.weightUnit}
              d3={t(language, "days3")}
              d7={t(language, "days7")}
              d30={t(language, "days30")}
            />
          </ChoiceLayout>
        ) : null}
        {step === 18 ? (
          <BurnScreen
            language={language}
            onPick={(value) => {
              patch({ addCalorieBurn: value });
              go(19, "forward");
            }}
          />
        ) : null}
        {step === 19 ? (
          <RolloverScreen
            language={language}
            onPick={(value) => {
              patch({ rolloverCalories: value });
              go(20, "forward");
            }}
          />
        ) : null}
        {step === 20 ? (
          <FocusAreasScreen
            answers={answers}
            onChange={patch}
            onContinue={() => go(21, "forward")}
          />
        ) : null}
        {step === 21 ? (
          <SkinProfileScreen
            answers={answers}
            onChange={patch}
            onContinue={() => go(22, "forward")}
          />
        ) : null}
        {step === 22 ? (
          <SleepHydrationScreen
            answers={answers}
            onChange={patch}
            onContinue={() => go(23, "forward")}
          />
        ) : null}
        {step === 23 ? (
          <FirstScanScreen
            answers={answers}
            onBeforeCapture={flushOnboardingState}
            onComplete={(faceScan) => {
              patch({ faceScan });
              go(24, "forward");
            }}
          />
        ) : null}
        {step === 24 ? (
          <CommitScreen
            language={language}
            answers={answers}
            plan={plan ?? generateCustomPlan(answers)}
            onCommitted={() => {
              patch({ committed: true });
              go(25, "forward");
            }}
          />
        ) : null}
        {step === 25 ? (
          <LoadingScreen
            language={language}
            answers={answers}
            onDone={(next) => {
              setPlan(next);
              patch({ faceScan: answers.faceScan ?? generateFaceScan(answers) });
              go(PLAN_STEP, "forward");
            }}
          />
        ) : null}
        {step === PLAN_STEP ? (
          <PlanScreen
            language={language}
            answers={answers}
            plan={plan ?? generateCustomPlan(answers)}
            onContinue={() => go(AUTH_STEP, "forward")}
          />
        ) : null}
        {step === AUTH_STEP ? (
          <AuthScreen language={language} onFinish={finish} />
        ) : null}
      </ScreenTransition>
      <LanguageSheet
        visible={languageOpen}
        language={language}
        onClose={() => setLanguageOpen(false)}
        onSelect={(code: LanguageCode) => patch({ language: code })}
      />
    </View>
  );
}

function LandingScreen({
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
  return (
    <View style={styles.landing}>
      <View style={styles.landingTop}>
        <Pressable onPress={onOpenLanguage} style={styles.langChip}>
          <Text style={styles.langCode}>{languageShort(language)}</Text>
        </Pressable>
        <View style={styles.mockWrap}>
          <PhoneMockup />
        </View>
      </View>
      <View style={styles.landingPanel}>
        <Text style={styles.landingTitle}>{t(language, "splashHeadline")}</Text>
        <Text style={styles.landingSubtitle}>{t(language, "splashSubtitle")}</Text>
        <Pressable
          onPressIn={() => void hapticLight()}
          onPress={onStart}
          style={({ pressed }) => [
            styles.landingCta,
            pressed ? { transform: [{ scale: 0.97 }] } : null,
          ]}
        >
          <Text style={styles.landingCtaLabel}>{t(language, "getStarted")}</Text>
        </Pressable>
        <Pressable onPress={onSignIn}>
          <Text style={styles.signInLine}>
            {t(language, "alreadyAccount")}{" "}
            <Text style={styles.signInLink}>{t(language, "signIn")}</Text>
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

function HeightScreen({
  language,
  answers,
  onChange,
  onContinue,
}: {
  language: LanguageCode;
  answers: OnboardingAnswers;
  onChange: (partial: Partial<OnboardingAnswers>) => void;
  onContinue: () => void;
}) {
  const imperial = cmToFeetInches(answers.heightCm);
  const feetItems = useMemo(
    () => Array.from({ length: 5 }, (_, index) => `${index + 3} ft`),
    [],
  );
  const inchItems = useMemo(
    () => Array.from({ length: 12 }, (_, index) => `${index} in`),
    [],
  );
  const cmItems = useMemo(
    () => Array.from({ length: 111 }, (_, index) => `${index + 120} cm`),
    [],
  );

  return (
    <ChoiceLayout
      title={t(language, "heightTitle")}
      subtitle={t(language, "heightSubtitle")}
      continueLabel={t(language, "continue")}
      continueEnabled
      onContinue={onContinue}
    >
      <SegmentedToggle<HeightUnit>
        value={answers.heightUnit}
        options={[
          { id: "imperial", label: t(language, "ftIn") },
          { id: "metric", label: t(language, "cm") },
        ]}
        onChange={(heightUnit) => onChange({ heightUnit })}
      />
      {answers.heightUnit === "imperial" ? (
        <View style={styles.wheels}>
          <WheelPicker
            items={feetItems}
            value={`${imperial.feet} ft`}
            onChange={(value) => {
              const feet = Number(value.replace(" ft", ""));
              onChange({ heightCm: feetInchesToCm(feet, imperial.inches) });
            }}
          />
          <WheelPicker
            items={inchItems}
            value={`${imperial.inches} in`}
            onChange={(value) => {
              const inches = Number(value.replace(" in", ""));
              onChange({ heightCm: feetInchesToCm(imperial.feet, inches) });
            }}
          />
        </View>
      ) : (
        <WheelPicker
          items={cmItems}
          value={`${Math.round(answers.heightCm)} cm`}
          onChange={(value) =>
            onChange({ heightCm: Number(value.replace(" cm", "")) })
          }
        />
      )}
    </ChoiceLayout>
  );
}

function WeightScreen({
  language,
  answers,
  onChange,
  onContinue,
}: {
  language: LanguageCode;
  answers: OnboardingAnswers;
  onChange: (partial: Partial<OnboardingAnswers>) => void;
  onContinue: () => void;
}) {
  const unit = answers.weightUnit;
  const display = displayWeightValue(answers.weightKg, unit);
  const min = unit === "lbs" ? 80 : 35;
  const max = unit === "lbs" ? 400 : 180;

  return (
    <ChoiceLayout
      title={t(language, "weightTitle")}
      continueLabel={t(language, "continue")}
      continueEnabled
      onContinue={onContinue}
    >
      <SegmentedToggle<WeightUnit>
        value={unit}
        options={[
          { id: "lbs", label: t(language, "lbs") },
          { id: "kg", label: t(language, "kg") },
        ]}
        onChange={(weightUnit) => onChange({ weightUnit })}
      />
      <Text style={styles.bigValue}>
        {display.toFixed(1)} {unit}
      </Text>
      <RulerPicker
        min={min}
        max={max}
        step={0.1}
        value={display}
        onChange={(value) =>
          onChange({
            weightKg: unit === "lbs" ? round1(lbsToKg(value)) : round1(value),
          })
        }
      />
    </ChoiceLayout>
  );
}

function DobScreen({
  language,
  answers,
  onChange,
  onContinue,
}: {
  language: LanguageCode;
  answers: OnboardingAnswers;
  onChange: (partial: Partial<OnboardingAnswers>) => void;
  onContinue: () => void;
}) {
  const parsed = parseBirth(answers.birthDate);
  const years = useMemo(
    () => Array.from({ length: 70 }, (_, index) => String(2013 - index)),
    [],
  );
  const days = useMemo(
    () =>
      Array.from(
        { length: daysInMonth(parsed.year, parsed.monthIndex) },
        (_, index) => String(index + 1),
      ),
    [parsed.monthIndex, parsed.year],
  );

  return (
    <ChoiceLayout
      title={t(language, "dobTitle")}
      continueLabel={t(language, "continue")}
      continueEnabled
      onContinue={onContinue}
      centered
    >
      <View style={styles.wheelsCentered}>
        <WheelPicker
          items={MONTHS}
          value={MONTHS[parsed.monthIndex] ?? "March"}
          onChange={(value) => {
            const monthIndex = MONTHS.indexOf(value);
            onChange({
              birthDate: toBirthDate(parsed.year, monthIndex, parsed.day),
            });
          }}
        />
        <WheelPicker
          items={days}
          value={String(Math.min(parsed.day, days.length))}
          onChange={(value) =>
            onChange({
              birthDate: toBirthDate(parsed.year, parsed.monthIndex, Number(value)),
            })
          }
        />
        <WheelPicker
          items={years}
          value={String(parsed.year)}
          onChange={(value) =>
            onChange({
              birthDate: toBirthDate(Number(value), parsed.monthIndex, parsed.day),
            })
          }
        />
      </View>
    </ChoiceLayout>
  );
}

function DesiredWeightScreen({
  language,
  answers,
  onChange,
  onContinue,
}: {
  language: LanguageCode;
  answers: OnboardingAnswers;
  onChange: (partial: Partial<OnboardingAnswers>) => void;
  onContinue: () => void;
}) {
  const unit = answers.weightUnit;
  const display = displayWeightValue(answers.desiredWeightKg, unit);
  const min = unit === "lbs" ? 80 : 35;
  const max = unit === "lbs" ? 400 : 180;
  const direction = weightDirection(answers.weightKg, answers.desiredWeightKg);
  const status =
    direction === "gain"
      ? t(language, "gainingWeight")
      : direction === "maintain"
        ? t(language, "maintainingWeight")
        : t(language, "losingWeight");
  const delta = formatWeight(
    Math.abs(answers.desiredWeightKg - answers.weightKg),
    unit,
  );

  return (
    <ChoiceLayout
      title={t(language, "desiredTitle")}
      continueLabel={t(language, "continue")}
      continueEnabled
      onContinue={onContinue}
      centered
    >
      <Text style={styles.statusLabel}>{status}</Text>
      <Text style={styles.statusDelta}>
        {direction === "maintain"
          ? formatWeight(answers.weightKg, unit)
          : tf(language, "liveDelta", { delta })}
      </Text>
      <Text style={styles.bigValue}>
        {display.toFixed(1)} {unit}
      </Text>
      <View style={styles.fullWidth}>
        <RulerPicker
          min={min}
          max={max}
          step={0.1}
          value={display}
          onChange={(value) =>
            onChange({
              desiredWeightKg:
                unit === "lbs" ? round1(lbsToKg(value)) : round1(value),
            })
          }
        />
      </View>
    </ChoiceLayout>
  );
}

function RealisticScreen({
  language,
  answers,
  onContinue,
}: {
  language: LanguageCode;
  answers: OnboardingAnswers;
  onContinue: () => void;
}) {
  const delta = formatWeight(
    Math.abs(answers.desiredWeightKg - answers.weightKg),
    answers.weightUnit,
  );
  const template =
    answers.goal === "gain"
      ? t(language, "realisticGain")
      : answers.goal === "maintain"
        ? t(language, "realisticMaintain")
        : t(language, "realisticLose");
  const [before, after] = template.split("{delta}");

  return (
    <View style={styles.interstitial}>
      <View style={styles.interstitialBody}>
        <Text style={onboardingText.title}>
          {before}
          {answers.goal === "maintain" ? null : (
            <Text style={styles.peach}>{delta}</Text>
          )}
          {after ?? ""}
        </Text>
        <Text style={[onboardingText.subtitle, { marginTop: 16 }]}>
          {t(language, "realisticSubtitle")}
        </Text>
      </View>
      <View style={styles.footer}>
        <ContinueButton
          label={t(language, "continue")}
          enabled
          onPress={onContinue}
        />
      </View>
    </View>
  );
}

function SpeedScreen({
  language,
  answers,
  onChange,
  onContinue,
}: {
  language: LanguageCode;
  answers: OnboardingAnswers;
  onChange: (partial: Partial<OnboardingAnswers>) => void;
  onContinue: () => void;
}) {
  const min = 0.1;
  const max = answers.goal === "gain" ? 0.6 : 1.0;
  const committed = Math.min(max, Math.max(min, answers.paceKgPerWeek));
  const unit = answers.weightUnit;
  const [livePace, setLivePace] = useState(committed);
  const [dragging, setDragging] = useState(false);
  const pace = dragging ? livePace : committed;
  const displayPace = unit === "lbs" ? kgToLbs(pace) : pace;
  const paceDigits = dragging
    ? displayPace.toFixed(2)
    : round1(displayPace).toFixed(1);
  const sex = answers.sex ?? "female";
  const workouts = answers.workouts ?? "3-5";
  const age = ageFromBirthDate(answers.birthDate);
  const bmr = mifflinStJeorBmr({
    sex,
    weightKg: answers.weightKg,
    heightCm: answers.heightCm,
    age,
  });
  const tdee = estimateTdee(bmr, workouts);
  const calories = dailyCaloriesForPace({
    tdee,
    goal: answers.goal ?? "lose",
    paceKgPerWeek: pace,
    sex,
  });
  const months = monthsToReachGoal({
    currentKg: answers.weightKg,
    desiredKg: answers.desiredWeightKg,
    paceKgPerWeek: pace,
  });
  const fast = pace >= max - 0.15;
  const monthsLabel =
    months >= 1
      ? `${months} ${months === 1 ? "month" : "months"}`
      : `${Math.max(7, Math.round(months * 30))} days`;

  function commitPace(paceKgPerWeek: number) {
    const snapped = snapGoalSpeed(paceKgPerWeek, unit, min, max);
    setLivePace(snapped);
    onChange({ paceKgPerWeek: snapped });
  }

  return (
    <ChoiceLayout
      title={t(language, "speedTitle")}
      continueLabel={t(language, "continue")}
      continueEnabled
      onContinue={() => {
        commitPace(livePace);
        onContinue();
      }}
    >
      <View style={styles.speedBlock}>
        <View style={styles.speedIcons}>
          <SpeedAnchor
            label={t(language, "slow")}
            icon="chevrons-right"
            active={pace <= 0.3}
          />
          <SpeedAnchor
            label={t(language, "recommended")}
            icon="activity"
            active={pace > 0.3 && pace < 0.8}
          />
          <SpeedAnchor
            label={t(language, "fast")}
            icon="wind"
            active={pace >= 0.8}
          />
        </View>
        <View style={styles.paceReadout}>
          <Text style={styles.paceValue}>{paceDigits}</Text>
          <Text style={styles.paceUnit}>{unit} / week</Text>
        </View>
        <GoalSpeedSlider
          min={min}
          max={max}
          value={committed}
          unit={unit}
          onLiveChange={setLivePace}
          onDragStateChange={(next) => {
            if (next) {
              setLivePace(committed);
            }
            setDragging(next);
          }}
          onChange={commitPace}
        />
        <Text style={styles.speedCopy}>
          {tf(language, "reachGoalIn", { months: "" }).replace("{months}", "")}
          <Text style={styles.peach}>{monthsLabel}</Text>
        </Text>
        <View style={styles.calorieCard}>
          <Text style={styles.calorieCardText}>
            {tf(language, "dailyCalorieGoal", { calories })}
          </Text>
        </View>
        {fast ? (
          <View style={styles.warning}>
            <Glyph name="alert-triangle" size={16} color={onboarding.danger} />
            <Text style={styles.warningText}>{t(language, "fastWarning")}</Text>
          </View>
        ) : null}
      </View>
    </ChoiceLayout>
  );
}

function SpeedAnchor({
  label,
  icon,
  active,
}: {
  label: string;
  icon: string;
  active: boolean;
}) {
  const highlight = useAnimatedValue(active ? 1 : 0);

  useEffect(() => {
    Animated.timing(highlight, {
      toValue: active ? 1 : 0,
      duration: 180,
      useNativeDriver: true,
    }).start();
  }, [active, highlight]);

  return (
    <Animated.View
      style={[
        styles.anchor,
        {
          opacity: highlight.interpolate({
            inputRange: [0, 1],
            outputRange: [0.42, 1],
          }),
        },
      ]}
    >
      <Glyph
        name={icon}
        size={20}
        color={active ? onboarding.ink : onboarding.muted}
      />
      <Text style={[styles.anchorLabel, active ? styles.anchorOn : null]}>{label}</Text>
    </Animated.View>
  );
}

function DualButtons({
  noLabel,
  yesLabel,
  onPick,
}: {
  noLabel: string;
  yesLabel: string;
  onPick: (value: boolean) => void;
}) {
  return (
    <View style={styles.dual}>
      <Pressable
        onPress={() => {
          void hapticSelection();
          onPick(false);
        }}
        style={({ pressed }) => [
          styles.dualNo,
          pressed ? { transform: [{ scale: 0.97 }] } : null,
        ]}
      >
        <Text style={styles.dualNoLabel}>{noLabel}</Text>
      </Pressable>
      <Pressable
        onPress={() => {
          void hapticSelection();
          onPick(true);
        }}
        style={({ pressed }) => [
          styles.dualYes,
          pressed ? { transform: [{ scale: 0.97 }] } : null,
        ]}
      >
        <Text style={styles.dualYesLabel}>{yesLabel}</Text>
      </Pressable>
    </View>
  );
}

function BurnScreen({
  language,
  onPick,
}: {
  language: LanguageCode;
  onPick: (value: boolean) => void;
}) {
  return (
    <View style={styles.screenPad}>
      <Text style={onboardingText.title}>{t(language, "burnTitle")}</Text>
      <View style={styles.visualCard}>
        <Text style={styles.visualTitle}>Morning Run</Text>
        <Text style={styles.visualMeta}>32 min  ·  +320 cal</Text>
        <View style={styles.visualRow}>
          <Text style={styles.visualItem}>Yoga 20 min</Text>
          <Text style={styles.peach}>+90 cal</Text>
        </View>
        <View style={styles.visualRow}>
          <Text style={styles.visualItem}>Steps 12,430</Text>
          <Text style={styles.peach}>+80 cal</Text>
        </View>
        <View style={styles.budget}>
          <Text style={styles.budgetLabel}>Daily calorie budget</Text>
          <Text style={styles.budgetValue}>2,500 → 2,990</Text>
        </View>
      </View>
      <View style={{ flex: 1 }} />
      <DualButtons
        noLabel={t(language, "no")}
        yesLabel={t(language, "yes")}
        onPick={onPick}
      />
    </View>
  );
}

function RolloverScreen({
  language,
  onPick,
}: {
  language: LanguageCode;
  onPick: (value: boolean) => void;
}) {
  return (
    <View style={styles.screenPad}>
      <Text style={onboardingText.title}>{t(language, "rolloverTitle")}</Text>
      <View style={styles.rollRow}>
        <View style={styles.rollCard}>
          <Text style={styles.rollEyebrow}>{t(language, "yesterday")}</Text>
          <Text style={styles.rollValue}>150</Text>
          <Text style={styles.rollMeta}>cal left</Text>
        </View>
        <Glyph name="arrow-right" size={18} />
        <View style={[styles.rollCard, styles.rollCardOn]}>
          <Text style={[styles.rollEyebrow, { color: "#FFFFFF" }]}>
            {t(language, "todayLabel")}
          </Text>
          <Text style={[styles.rollValue, { color: "#FFFFFF" }]}>2,650</Text>
          <Text style={[styles.rollMeta, { color: "rgba(255,255,255,0.72)" }]}>
            +150 rollover
          </Text>
        </View>
      </View>
      <View style={{ flex: 1 }} />
      <DualButtons
        noLabel={t(language, "no")}
        yesLabel={t(language, "yes")}
        onPick={onPick}
      />
    </View>
  );
}

function CommitScreen({
  language,
  answers,
  plan,
  onCommitted,
}: {
  language: LanguageCode;
  answers: OnboardingAnswers;
  plan: CustomPlan;
  onCommitted: () => void;
}) {
  const darken = useAnimatedValue(0);
  const delta = formatWeight(Math.abs(plan.weightDeltaKg), answers.weightUnit);
  const date = formatPlanDate(plan.targetDate, language);
  const summary =
    answers.goal === "gain"
      ? tf(language, "commitGain", { delta, date })
      : answers.goal === "maintain"
        ? tf(language, "commitMaintain", {
            weight: formatWeight(answers.weightKg, answers.weightUnit),
            date,
          })
        : tf(language, "commitLose", { delta, date });
  const goalLabel =
    plan.goalKind === "gain"
      ? t(language, "gainWeight")
      : plan.goalKind === "maintain"
        ? t(language, "maintain")
        : t(language, "loseWeight");

  return (
    <View style={styles.commitRoot}>
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: "#000000", opacity: darken },
        ]}
      />
      <Text style={onboardingText.title}>{t(language, "commitTitle")}</Text>
      <View style={styles.commitCard}>
        <View style={styles.commitRow}>
          <Text style={styles.commitMeta}>{t(language, "commitGoal")}</Text>
          <Text style={styles.commitValue}>{goalLabel}</Text>
        </View>
        <View style={styles.commitRow}>
          <Text style={styles.commitMeta}>{t(language, "commitDelta")}</Text>
          <Text style={styles.commitValue}>
            {plan.goalKind === "maintain"
              ? formatWeight(answers.weightKg, answers.weightUnit)
              : delta}
          </Text>
        </View>
        <View style={styles.commitRow}>
          <Text style={styles.commitMeta}>{t(language, "commitDate")}</Text>
          <Text style={styles.commitValue}>{date}</Text>
        </View>
        <View style={styles.commitRow}>
          <Text style={styles.commitMeta}>{t(language, "commitCalories")}</Text>
          <Text style={styles.commitValue}>{plan.dailyCalories} cal</Text>
        </View>
        <Text style={styles.commitCopy}>{summary}</Text>
      </View>
      <View style={{ flex: 1, justifyContent: "center" }}>
        <CommitHold
          holdLabel={t(language, "commitHold")}
          keepHolding={t(language, "keepHolding")}
          almostThere={t(language, "almostThere")}
          committedLabel={t(language, "committed")}
          onProgress={(value) => darken.setValue(value)}
          onCommitted={onCommitted}
        />
      </View>
    </View>
  );
}

function LoadingScreen({
  language,
  answers,
  onDone,
}: {
  language: LanguageCode;
  answers: OnboardingAnswers;
  onDone: (plan: CustomPlan) => void;
}) {
  const [percent, setPercent] = useState(4);
  const plan = useMemo(() => generateCustomPlan(answers), [answers]);
  const onDoneRef = useRef(onDone);

  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);
  const checks = [
    { label: t(language, "bmr"), value: `${plan.bmr} kcal` },
    { label: t(language, "tdee"), value: `${plan.tdee} kcal` },
    { label: t(language, "dailyCalories"), value: `${plan.dailyCalories} cal` },
    { label: t(language, "protein"), value: `${plan.proteinGrams}g` },
    { label: t(language, "carbs"), value: `${plan.carbGrams}g` },
    { label: t(language, "fats"), value: `${plan.fatGrams}g` },
    {
      label: t(language, "targetWeight"),
      value: formatWeight(
        answers.goal === "maintain" ? answers.weightKg : answers.desiredWeightKg,
        answers.weightUnit,
      ),
    },
    {
      label: t(language, "targetDate"),
      value: formatPlanDate(plan.targetDate, language),
    },
  ];
  const visibleChecks = Math.min(
    checks.length,
    Math.floor(((percent - 4) / 96) * checks.length),
  );

  useEffect(() => {
    let current = 4;
    const timer = setInterval(() => {
      current += 2;
      setPercent(Math.min(100, current));
      if (current >= 100) {
        clearInterval(timer);
        setTimeout(() => onDoneRef.current(plan), 420);
      }
    }, 48);
    return () => clearInterval(timer);
  }, [plan]);

  return (
    <View style={styles.screenPad}>
      <Text style={styles.percent}>{percent}%</Text>
      <Text style={onboardingText.title}>{t(language, "generatingTitle")}</Text>
      <View style={styles.loadTrack}>
        <LinearGradient
          colors={[onboarding.peach, onboarding.ink]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={[styles.loadFill, { width: `${percent}%` }]}
        />
      </View>
      <View style={styles.summaryCard}>
        {checks.map((item, index) => (
          <View key={item.label} style={styles.summaryRow}>
            <View>
              <Text style={styles.summaryLabel}>{item.label}</Text>
              <Text style={styles.summaryValue}>{item.value}</Text>
            </View>
            {index < visibleChecks ? <CheckMark size={16} /> : <View style={styles.checkSlot} />}
          </View>
        ))}
      </View>
    </View>
  );
}

function PlanScreen({
  language,
  answers,
  plan,
  onContinue,
}: {
  language: LanguageCode;
  answers: OnboardingAnswers;
  plan: CustomPlan;
  onContinue: () => void;
}) {
  const follow =
    plan.goalKind === "gain"
      ? t(language, "planFollowGain")
      : plan.goalKind === "maintain"
        ? t(language, "planFollowMaintain")
        : t(language, "planFollowLose");
  const targetKg =
    plan.goalKind === "maintain" ? answers.weightKg : answers.desiredWeightKg;
  const scan = answers.faceScan;
  const info = [
    [t(language, "infoWeight"), formatWeight(answers.weightKg, answers.weightUnit)],
    [
      t(language, "infoHeight"),
      answers.heightUnit === "metric"
        ? `${Math.round(answers.heightCm)} cm`
        : `${cmToFeetInches(answers.heightCm).feet} ft ${cmToFeetInches(answers.heightCm).inches} in`,
    ],
    [
      t(language, "infoGoal"),
      plan.goalKind === "gain"
        ? t(language, "gainWeight")
        : plan.goalKind === "maintain"
          ? t(language, "maintain")
          : t(language, "loseWeight"),
    ],
    [t(language, "targetWeight"), formatWeight(targetKg, answers.weightUnit)],
    [t(language, "targetDate"), formatPlanDate(plan.targetDate, language)],
    [t(language, "bmr"), `${plan.bmr} kcal`],
    [t(language, "tdee"), `${plan.tdee} kcal`],
    [
      t(language, "infoActivity"),
      answers.workouts === "6+"
        ? t(language, "workouts6Hint")
        : answers.workouts === "0-2"
          ? t(language, "workouts02Hint")
          : t(language, "workouts35Hint"),
    ],
  ] as const;

  return (
    <View style={styles.screenPad}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>
        <Text style={onboardingText.title}>{plan.headline}</Text>
        <Text style={onboardingText.subtitle}>{follow}</Text>
        <ProjectedCurve losing={plan.goalKind !== "gain"} />
        {scan ? (
          <View style={styles.planCard}>
            <Text style={styles.planCardTitle}>Face scan</Text>
            <Text style={styles.planCalories}>
              {formatScore(scan.overall)}
              <Text style={styles.peach}>
                {" "}
                → {formatScore(scan.potential)} Potential
              </Text>
            </Text>
            <Text style={styles.infoLabel}>
              {FACE_SHAPE_LABELS[scan.faceShape]} face · {scan.bottleneckTitle}
            </Text>
            <Text style={styles.benefit}>{scan.bottleneckDetail}</Text>
            {METRIC_KEYS.map((key) => (
              <View key={key} style={styles.infoRow}>
                <Text style={styles.infoLabel}>{METRIC_LABELS[key]}</Text>
                <Text style={styles.infoValue}>{formatScore(scan[key])}</Text>
              </View>
            ))}
          </View>
        ) : null}
        <View style={styles.planCard}>
          <Text style={styles.planCardTitle}>{t(language, "dailyRecommendation")}</Text>
          <Text style={styles.planCalories}>{plan.dailyCalories} cal</Text>
          {plan.explanation ? (
            <Text style={styles.benefit}>{plan.explanation}</Text>
          ) : null}
          <View style={styles.macroRow}>
            <MacroChip label={t(language, "protein")} value={`${plan.proteinGrams}g`} />
            <MacroChip label={t(language, "carbs")} value={`${plan.carbGrams}g`} />
            <MacroChip label={t(language, "fats")} value={`${plan.fatGrams}g`} />
          </View>
        </View>
        <View style={styles.planCard}>
          <Text style={styles.planCardTitle}>{t(language, "yourInfo")}</Text>
          {info.map(([label, value]) => (
            <View key={label} style={styles.infoRow}>
              <Text style={styles.infoLabel}>{label}</Text>
              <Text style={styles.infoValue}>{value}</Text>
            </View>
          ))}
        </View>
        <View style={styles.planCard}>
          <Text style={styles.planCardTitle}>{t(language, "benefitsTitle")}</Text>
          {(
            ["benefit1", "benefit2", "benefit3", "benefit4"] as const
          ).map((key) => (
            <View key={key} style={styles.benefitRow}>
              <CheckMark size={15} />
              <Text style={styles.benefit}>{t(language, key)}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
      <View style={styles.footer}>
        <ContinueButton
          label={t(language, "continue")}
          enabled
          onPress={onContinue}
        />
      </View>
    </View>
  );
}

function MacroChip({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.macroChip}>
      <Text style={styles.macroChipValue}>{value}</Text>
      <Text style={styles.macroChipLabel}>{label}</Text>
    </View>
  );
}

function AuthScreen({
  language,
  onFinish,
}: {
  language: LanguageCode;
  onFinish: (session: AuthSession) => Promise<void>;
}) {
  const [entry, setEntry] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const canSubmit = entry.trim().length > 0 && !submitting;

  async function handleSubmit() {
    const value = entry.trim();
    if (!value || submitting) {
      return;
    }
    setSubmitting(true);
    try {
      await onFinish({
        method: "email",
        email: value,
        signedInAt: new Date().toISOString(),
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.auth}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={styles.authBody}>
        <Image source={pelicanLogo} style={styles.authLogo} />
        <Text style={styles.authTitle}>{t(language, "createAccount")}</Text>
        <TextInput
          value={entry}
          onChangeText={setEntry}
          placeholder={t(language, "quickEntryPlaceholder")}
          placeholderTextColor="#8E8E93"
          autoCapitalize="sentences"
          autoCorrect
          returnKeyType="done"
          onSubmitEditing={handleSubmit}
          style={styles.input}
        />
        <ContinueButton
          label={t(language, "continue")}
          enabled={canSubmit}
          onPress={() => void handleSubmit()}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: onboarding.canvas },
  caption: {
    marginTop: 8,
    fontSize: 14,
    lineHeight: 20,
    color: onboarding.subtitle,
    textAlign: "center",
    fontWeight: "400",
  },
  landing: { flex: 1, backgroundColor: onboarding.canvas },
  landingTop: { flex: 1, paddingTop: 8 },
  langChip: {
    alignSelf: "flex-end",
    marginRight: 18,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: onboarding.surface,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  langCode: { fontSize: 13, fontWeight: "500", color: onboarding.ink },
  mockWrap: { flex: 1, alignItems: "center", justifyContent: "center" },
  landingPanel: {
    paddingHorizontal: 24,
    paddingBottom: 28,
    paddingTop: 8,
    gap: 12,
    backgroundColor: onboarding.canvas,
  },
  landingTitle: {
    fontSize: 32,
    lineHeight: 38,
    fontWeight: "600",
    letterSpacing: -0.7,
    color: onboarding.ink,
  },
  landingSubtitle: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "400",
    color: onboarding.subtitle,
  },
  landingCta: {
    height: 56,
    borderRadius: 999,
    backgroundColor: onboarding.ink,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  landingCtaLabel: { color: "#FFFFFF", fontSize: 17, fontWeight: "600" },
  signInLine: {
    textAlign: "center",
    color: onboarding.subtitle,
    fontSize: 15,
    fontWeight: "400",
  },
  signInLink: {
    color: onboarding.ink,
    textDecorationLine: "underline",
    fontWeight: "500",
  },
  wheels: { flexDirection: "row", gap: 8, marginTop: 12 },
  wheelsCentered: {
    width: "100%",
    flexDirection: "row",
    justifyContent: "center",
    gap: 8,
  },
  fullWidth: { width: "100%", gap: 12 },
  goalCard: { width: "100%" },
  compareWrap: { width: "100%", marginTop: 28, gap: 12 },
  intensity: { flexDirection: "row", gap: 3, width: 28, justifyContent: "center" },
  intensityDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: onboarding.border,
  },
  intensityDotOn: { backgroundColor: onboarding.ink },
  bigValue: {
    marginTop: 12,
    textAlign: "center",
    fontSize: 36,
    fontWeight: "500",
    letterSpacing: -0.8,
    color: onboarding.ink,
  },
  statusLabel: {
    textAlign: "center",
    color: onboarding.ink,
    fontWeight: "500",
    fontSize: 16,
  },
  statusDelta: {
    textAlign: "center",
    color: onboarding.subtitle,
    fontWeight: "400",
    fontSize: 14,
  },
  interstitial: { flex: 1, paddingHorizontal: 24 },
  interstitialBody: { flex: 1, justifyContent: "center" },
  peach: { color: onboarding.peach, fontWeight: "500" },
  footer: { paddingBottom: 16 },
  speedBlock: {
    width: "100%",
    alignItems: "center",
  },
  speedIcons: {
    width: "100%",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 18,
  },
  anchor: { alignItems: "center", flex: 1, gap: 6 },
  anchorLabel: { fontSize: 12, fontWeight: "400", color: onboarding.muted },
  anchorOn: { color: onboarding.ink, fontWeight: "500" },
  paceReadout: {
    minHeight: 72,
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "center",
    gap: 8,
  },
  paceValue: {
    minWidth: 108,
    textAlign: "right",
    fontSize: 52,
    lineHeight: 58,
    fontWeight: "300",
    letterSpacing: -1.4,
    color: onboarding.ink,
    fontVariant: ["tabular-nums"],
  },
  paceUnit: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "400",
    color: onboarding.muted,
    letterSpacing: 0.1,
  },
  speedCopy: {
    marginTop: 20,
    textAlign: "center",
    fontSize: 16,
    lineHeight: 22,
    color: onboarding.ink,
    fontWeight: "400",
  },
  calorieCard: {
    marginTop: 14,
    width: "100%",
    borderRadius: 16,
    backgroundColor: onboarding.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: onboarding.border,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  calorieCardText: {
    textAlign: "center",
    fontSize: 16,
    fontWeight: "400",
    color: onboarding.ink,
    fontVariant: ["tabular-nums"],
  },
  warning: {
    marginTop: 12,
    width: "100%",
    borderRadius: 14,
    backgroundColor: onboarding.dangerSoft,
    padding: 12,
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
  },
  warningText: { flex: 1, color: onboarding.danger, fontWeight: "400" },
  screenPad: { flex: 1, paddingHorizontal: 24 },
  visualCard: {
    marginTop: 24,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: onboarding.border,
    padding: 18,
    gap: 10,
  },
  visualTitle: { fontSize: 18, fontWeight: "500", color: onboarding.ink },
  visualMeta: { color: onboarding.subtitle, fontWeight: "400" },
  visualRow: { flexDirection: "row", justifyContent: "space-between" },
  visualItem: { color: onboarding.ink, fontWeight: "400" },
  budget: {
    marginTop: 8,
    borderRadius: 14,
    backgroundColor: onboarding.surface,
    padding: 12,
  },
  budgetLabel: { color: onboarding.subtitle, fontWeight: "400" },
  budgetValue: { marginTop: 4, fontSize: 22, fontWeight: "500", color: onboarding.ink },
  dual: { flexDirection: "row", gap: 12, paddingBottom: 16 },
  dualNo: {
    flex: 1,
    height: 56,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: onboarding.ink,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
  },
  dualYes: {
    flex: 1,
    height: 56,
    borderRadius: 999,
    backgroundColor: onboarding.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  dualNoLabel: { fontSize: 17, fontWeight: "500", color: onboarding.ink },
  dualYesLabel: { fontSize: 17, fontWeight: "500", color: "#FFFFFF" },
  rollRow: {
    marginTop: 36,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  rollCard: {
    width: 132,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: onboarding.border,
    padding: 16,
    backgroundColor: "#FFFFFF",
  },
  rollCardOn: { backgroundColor: onboarding.ink, borderColor: onboarding.ink },
  rollEyebrow: { color: onboarding.subtitle, fontWeight: "500", fontSize: 12 },
  rollValue: { marginTop: 8, fontSize: 28, fontWeight: "500", color: onboarding.ink },
  rollMeta: { marginTop: 4, color: onboarding.subtitle, fontWeight: "400" },
  commitRoot: { flex: 1, paddingHorizontal: 24 },
  commitCard: {
    marginTop: 16,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: onboarding.border,
    backgroundColor: "#FFFFFF",
    padding: 16,
    gap: 10,
  },
  commitRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
  },
  commitMeta: { color: onboarding.subtitle, fontWeight: "400", fontSize: 14 },
  commitValue: { color: onboarding.ink, fontWeight: "500", fontSize: 14 },
  commitCopy: {
    marginTop: 6,
    fontSize: 15,
    lineHeight: 22,
    color: onboarding.ink,
    fontWeight: "400",
  },
  percent: {
    marginTop: 24,
    fontSize: 56,
    fontWeight: "500",
    letterSpacing: -1.6,
    color: onboarding.ink,
  },
  loadTrack: {
    marginTop: 18,
    height: 8,
    borderRadius: 999,
    backgroundColor: onboarding.surface,
    overflow: "hidden",
  },
  loadFill: { height: 8, borderRadius: 999 },
  summaryCard: {
    marginTop: 28,
    borderRadius: 18,
    backgroundColor: onboarding.surface,
    padding: 16,
    gap: 12,
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  summaryLabel: { fontSize: 14, fontWeight: "400", color: onboarding.subtitle },
  summaryValue: { marginTop: 2, fontSize: 16, fontWeight: "500", color: onboarding.ink },
  checkSlot: { width: 16, height: 16 },
  planCard: {
    marginTop: 16,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: onboarding.border,
    padding: 16,
    gap: 10,
  },
  planCardTitle: { fontSize: 16, fontWeight: "500", color: onboarding.ink },
  planCalories: { fontSize: 34, fontWeight: "500", color: onboarding.ink },
  macroRow: { flexDirection: "row", gap: 8 },
  macroChip: {
    flex: 1,
    borderRadius: 14,
    backgroundColor: onboarding.surface,
    padding: 10,
    alignItems: "center",
  },
  macroChipValue: { fontWeight: "500", color: onboarding.ink },
  macroChipLabel: { marginTop: 2, color: onboarding.subtitle, fontSize: 12 },
  infoRow: { flexDirection: "row", justifyContent: "space-between" },
  infoLabel: { color: onboarding.subtitle, fontWeight: "400" },
  infoValue: { color: onboarding.ink, fontWeight: "500" },
  benefitRow: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  benefit: { flex: 1, color: onboarding.ink, fontSize: 15, lineHeight: 22, fontWeight: "400" },
  auth: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 24,
  },
  authBody: {
    flex: 1,
    justifyContent: "center",
    gap: 16,
  },
  authLogo: { width: 56, height: 56, borderRadius: 14, alignSelf: "center" },
  authTitle: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: "400",
    letterSpacing: -0.6,
    color: "#000000",
    textAlign: "center",
  },
  input: {
    height: 52,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "#E5E5EA",
    borderRadius: 14,
    paddingHorizontal: 16,
    fontSize: 16,
    color: "#000000",
    fontWeight: "400",
    backgroundColor: "#FFFFFF",
  },
});
