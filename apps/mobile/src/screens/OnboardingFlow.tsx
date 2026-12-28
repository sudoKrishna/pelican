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
  generateCustomPlan,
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
import { GoalSpeedSlider } from "../components/GoalSpeedSlider";
import { LanguageSheet } from "../components/LanguageSheet";
import { NotificationPrompt } from "../components/NotificationPrompt";
import { OptionCard } from "../components/OptionCard";
import { PhoneMockup } from "../components/PhoneMockup";
import { PotentialChart } from "../components/PotentialChart";
import { ProgressHeader } from "../components/ProgressHeader";
import { ProjectedCurve } from "../components/ProjectedCurve";
import { RulerPicker } from "../components/RulerPicker";
import { ScreenTransition } from "../components/ScreenTransition";
import { SegmentedToggle } from "../components/SegmentedToggle";
import { StayOnTrackChart } from "../components/StayOnTrackChart";
import { WheelPicker } from "../components/WheelPicker";
import { displayWeightValue, formatPlanDate, formatWeight, round1 } from "../format";
import { hapticLight, hapticSelection } from "../haptics";
import { languageFlag, languageShort, t, tf } from "../i18n";
import { useAnimatedValue } from "../motion";
import { requestDailyReminderPermission } from "../notifications";
import { writeOnboardingState } from "../storage";
import { onboarding } from "../theme";
import pelicanLogo from "../../assets/pelican-logo.jpg";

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

const HEAR_OPTIONS: { id: HearAbout; icon: string; key: Parameters<typeof t>[1] }[] =
  [
    { id: "instagram", icon: "◎", key: "instagram" },
    { id: "facebook", icon: "f", key: "facebook" },
    { id: "tiktok", icon: "♪", key: "tiktok" },
    { id: "youtube", icon: "▶", key: "youtube" },
    { id: "google", icon: "G", key: "google" },
    { id: "x", icon: "𝕏", key: "x" },
    { id: "friend", icon: "☺", key: "friend" },
    { id: "play-store", icon: "▷", key: "playStore" },
    { id: "tv", icon: "▭", key: "tv" },
    { id: "other", icon: "✦", key: "other" },
  ];

const BLOCKERS: { id: Blocker; icon: string; key: Parameters<typeof t>[1] }[] = [
  { id: "lack-of-consistency", icon: "↻", key: "consistency" },
  { id: "unhealthy-habits", icon: "☰", key: "unhealthy" },
  { id: "lack-of-support", icon: "◌", key: "support" },
  { id: "busy-schedule", icon: "◷", key: "busy" },
  { id: "lack-of-meal-inspiration", icon: "✧", key: "inspiration" },
];

const DIETS: { id: Diet; icon: string; key: Parameters<typeof t>[1] }[] = [
  { id: "balanced", icon: "🥗", key: "balanced" },
  { id: "whole-food", icon: "🥑", key: "wholeFood" },
  { id: "mediterranean", icon: "🫒", key: "mediterranean" },
  { id: "flexitarian", icon: "🥕", key: "flexitarian" },
  { id: "pescatarian", icon: "🐟", key: "pescatarian" },
  { id: "vegetarian", icon: "🥦", key: "vegetarian" },
  { id: "vegan", icon: "🌱", key: "vegan" },
  { id: "low-carb", icon: "🥩", key: "lowCarb" },
  { id: "keto", icon: "🧀", key: "keto" },
];

const ACCOMPLISH: { id: Accomplish; icon: string; key: Parameters<typeof t>[1] }[] =
  [
    { id: "healthier", icon: "🌿", key: "healthier" },
    { id: "energy", icon: "⚡", key: "energy" },
    { id: "motivated", icon: "◎", key: "motivated" },
    { id: "body", icon: "✧", key: "body" },
  ];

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
  onComplete,
}: {
  initial: OnboardingState;
  onComplete: (state: OnboardingState) => void;
}) {
  const [step, setStep] = useState(
    initial.session ? ONBOARDING_STEP_COUNT : initial.step,
  );
  const [direction, setDirection] = useState<"forward" | "back">("forward");
  const [answers, setAnswers] = useState<OnboardingAnswers>(initial.answers);
  const [plan, setPlan] = useState<CustomPlan | null>(initial.plan);
  const [languageOpen, setLanguageOpen] = useState(false);
  const [notifyOpen, setNotifyOpen] = useState(false);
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
    const state: OnboardingState = {
      completed: true,
      step: ONBOARDING_STEP_COUNT,
      answers,
      plan: nextPlan,
      session,
    };
    await writeOnboardingState(state);
    onComplete(state);
  }

  const showChrome = step >= 2 && step <= 27;
  const progress = (step - 1) / 26;

  return (
    <View style={styles.root}>
      {showChrome ? (
        <ProgressHeader
          progress={progress}
          onBack={() => {
            if (step === 15 && answers.goal === "maintain") {
              go(13, "back");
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
            onSignIn={() => go(28, "forward")}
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
                ["male", "male", "♂"],
                ["female", "female", "♀"],
                ["other", "otherSex", "⠿"],
              ] as const
            ).map(([value, key, icon]) => (
              <OptionCard
                key={value}
                title={t(language, key)}
                selected={answers.sex === value}
                onPress={() => selectAndAdvance("sex", value as Sex, 3)}
                leading={<Text style={styles.icon}>{icon}</Text>}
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
                ["0-2", "workouts02", "workouts02Hint", "•"],
                ["3-5", "workouts35", "workouts35Hint", "••"],
                ["6+", "workouts6", "workouts6Hint", "•••"],
              ] as const
            ).map(([value, title, hint, icon]) => (
              <OptionCard
                key={value}
                title={t(language, title)}
                subtitle={t(language, hint)}
                selected={answers.workouts === value}
                onPress={() =>
                  selectAndAdvance("workouts", value as WorkoutBand, 4)
                }
                leading={<Text style={styles.icon}>{icon}</Text>}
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
                leading={<Text style={styles.icon}>{item.icon}</Text>}
              />
            ))}
          </ChoiceLayout>
        ) : null}
        {step === 5 ? (
          <ChoiceLayout title={t(language, "triedTitle")} hideContinue>
            <OptionCard
              title={t(language, "yes")}
              selected={answers.triedOtherApps === true}
              onPress={() => selectAndAdvance("triedOtherApps", true, 6)}
              leading={<Text style={styles.icon}>👍</Text>}
            />
            <OptionCard
              title={t(language, "no")}
              selected={answers.triedOtherApps === false}
              onPress={() => selectAndAdvance("triedOtherApps", false, 6)}
              leading={<Text style={styles.icon}>👎</Text>}
            />
          </ChoiceLayout>
        ) : null}
        {step === 6 ? (
          <ChoiceLayout
            title={t(language, "stayOnTrackTitle")}
            continueLabel={t(language, "continue")}
            continueEnabled
            onContinue={() => go(7, "forward")}
          >
            <StayOnTrackChart
              traditionalLabel={t(language, "traditionalDiet")}
              pelicanLabel={t(language, "pelican")}
              month1={t(language, "month1")}
              month6={t(language, "month6")}
              weightLabel={t(language, "yourWeight")}
            />
            <Text style={styles.caption}>{t(language, "stayOnTrackCaption")}</Text>
          </ChoiceLayout>
        ) : null}
        {step === 7 ? (
          <HeightScreen
            language={language}
            answers={answers}
            onChange={patch}
            onContinue={() => go(8, "forward")}
          />
        ) : null}
        {step === 8 ? (
          <WeightScreen
            language={language}
            answers={answers}
            onChange={patch}
            onContinue={() => go(9, "forward")}
          />
        ) : null}
        {step === 9 ? (
          <DobScreen
            language={language}
            answers={answers}
            onChange={patch}
            onContinue={() => go(10, "forward")}
          />
        ) : null}
        {step === 10 ? (
          <ChoiceLayout title={t(language, "trainerTitle")} hideContinue>
            <OptionCard
              title={t(language, "yes")}
              selected={answers.worksWithTrainer === true}
              onPress={() => selectAndAdvance("worksWithTrainer", true, 11)}
              leading={<Text style={styles.icon}>👍</Text>}
            />
            <OptionCard
              title={t(language, "no")}
              selected={answers.worksWithTrainer === false}
              onPress={() => selectAndAdvance("worksWithTrainer", false, 11)}
              leading={<Text style={styles.icon}>👎</Text>}
            />
          </ChoiceLayout>
        ) : null}
        {step === 11 ? (
          <ChoiceLayout
            title={t(language, "goalTitle")}
            subtitle={t(language, "goalSubtitle")}
            hideContinue
          >
            {(
              [
                ["lose", "loseWeight", "↓"],
                ["maintain", "maintain", "−"],
                ["gain", "gainWeight", "↑"],
              ] as const
            ).map(([value, key, icon]) => (
              <OptionCard
                key={value}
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
                  setTimeout(() => go(12, "forward"), 280);
                }}
                leading={<Text style={styles.icon}>{icon}</Text>}
              />
            ))}
          </ChoiceLayout>
        ) : null}
        {step === 12 ? (
          <DesiredWeightScreen
            language={language}
            answers={answers}
            onChange={patch}
            onContinue={() => go(13, "forward")}
          />
        ) : null}
        {step === 13 ? (
          <RealisticScreen
            language={language}
            answers={answers}
            onContinue={() =>
              go(answers.goal === "maintain" ? 15 : 14, "forward")
            }
          />
        ) : null}
        {step === 14 ? (
          <SpeedScreen
            language={language}
            answers={answers}
            onChange={patch}
            onContinue={() => go(15, "forward")}
          />
        ) : null}
        {step === 15 ? (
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
            onContinue={() => go(16, "forward")}
          >
            <ComparisonBars
              leftLabel={t(language, "withoutPelican")}
              rightLabel={t(language, "withPelican")}
            />
            <Text style={styles.caption}>{t(language, "compareCaption")}</Text>
          </ChoiceLayout>
        ) : null}
        {step === 16 ? (
          <ChoiceLayout title={t(language, "obstaclesTitle")} hideContinue>
            {BLOCKERS.map((item) => (
              <OptionCard
                key={item.id}
                title={t(language, item.key)}
                selected={answers.blockers[0] === item.id}
                onPress={() => {
                  patch({ blockers: [item.id] });
                  setTimeout(() => go(17, "forward"), 280);
                }}
                leading={<Text style={styles.icon}>{item.icon}</Text>}
              />
            ))}
          </ChoiceLayout>
        ) : null}
        {step === 17 ? (
          <ChoiceLayout title={t(language, "dietTitle")} hideContinue>
            {DIETS.map((item) => (
              <OptionCard
                key={item.id}
                title={t(language, item.key)}
                selected={answers.diet === item.id}
                onPress={() => selectAndAdvance("diet", item.id, 18)}
                leading={<Text style={styles.icon}>{item.icon}</Text>}
              />
            ))}
          </ChoiceLayout>
        ) : null}
        {step === 18 ? (
          <ChoiceLayout title={t(language, "accomplishTitle")} hideContinue>
            {ACCOMPLISH.map((item) => (
              <OptionCard
                key={item.id}
                title={t(language, item.key)}
                selected={answers.accomplish === item.id}
                onPress={() => selectAndAdvance("accomplish", item.id, 19)}
                leading={<Text style={styles.icon}>{item.icon}</Text>}
              />
            ))}
          </ChoiceLayout>
        ) : null}
        {step === 19 ? (
          <ChoiceLayout
            title={t(language, "potentialTitle")}
            continueLabel={t(language, "continue")}
            continueEnabled
            onContinue={() => go(20, "forward")}
          >
            <PotentialChart
              d3={t(language, "days3")}
              d7={t(language, "days7")}
              d30={t(language, "days30")}
            />
          </ChoiceLayout>
        ) : null}
        {step === 20 ? (
          <ThankYouScreen
            language={language}
            notifyOpen={notifyOpen}
            onOpenNotify={() => setNotifyOpen(true)}
            onAllow={async () => {
              const granted = await requestDailyReminderPermission();
              patch({ notificationsEnabled: granted });
              setNotifyOpen(false);
              go(21, "forward");
            }}
            onDeny={() => {
              patch({ notificationsEnabled: false });
              setNotifyOpen(false);
              go(21, "forward");
            }}
          />
        ) : null}
        {step === 21 ? (
          <BurnScreen
            language={language}
            onPick={(value) => {
              patch({ addCalorieBurn: value });
              go(22, "forward");
            }}
          />
        ) : null}
        {step === 22 ? (
          <RolloverScreen
            language={language}
            onPick={(value) => {
              patch({ rolloverCalories: value });
              go(23, "forward");
            }}
          />
        ) : null}
        {step === 23 ? (
          <SocialScreen
            language={language}
            onContinue={() => go(24, "forward")}
          />
        ) : null}
        {step === 24 ? (
          <ReferralScreen
            language={language}
            value={answers.referralCode}
            onChange={(referralCode) => patch({ referralCode })}
            onContinue={() => go(25, "forward")}
          />
        ) : null}
        {step === 25 ? (
          <CommitScreen
            language={language}
            answers={answers}
            plan={plan ?? generateCustomPlan(answers)}
            onCommitted={() => {
              patch({ committed: true });
              go(26, "forward");
            }}
          />
        ) : null}
        {step === 26 ? (
          <LoadingScreen
            language={language}
            answers={answers}
            onDone={(next) => {
              setPlan(next);
              go(27, "forward");
            }}
          />
        ) : null}
        {step === 27 ? (
          <PlanScreen
            language={language}
            answers={answers}
            plan={plan ?? generateCustomPlan(answers)}
            onContinue={() => go(28, "forward")}
          />
        ) : null}
        {step === 28 ? (
          <AuthScreen
            language={language}
            answers={answers}
            onChange={patch}
            onFinish={finish}
          />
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
          <Text style={styles.langFlag}>{languageFlag(language)}</Text>
          <Text style={styles.langCode}>{languageShort(language)}</Text>
        </Pressable>
        <View style={styles.mockWrap}>
          <PhoneMockup />
        </View>
      </View>
      <View style={styles.landingPanel}>
        <Text style={styles.landingTitle}>{t(language, "splashHeadline")}</Text>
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
    >
      <View style={styles.wheels}>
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
  const goalLabel =
    answers.goal === "gain"
      ? t(language, "gainWeightGoal")
      : answers.goal === "maintain"
        ? t(language, "maintainGoal")
        : t(language, "loseWeightGoal");

  return (
    <ChoiceLayout
      title={t(language, "desiredTitle")}
      continueLabel={t(language, "continue")}
      continueEnabled
      onContinue={onContinue}
    >
      <Text style={styles.goalEyebrow}>{goalLabel}</Text>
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
            desiredWeightKg:
              unit === "lbs" ? round1(lbsToKg(value)) : round1(value),
          })
        }
      />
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
  const pace = Math.min(max, Math.max(min, answers.paceKgPerWeek));
  const displayPace =
    answers.weightUnit === "lbs" ? round1(kgToLbs(pace)) : round1(pace);
  const unit = answers.weightUnit;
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

  return (
    <ChoiceLayout
      title={t(language, "speedTitle")}
      continueLabel={t(language, "continue")}
      continueEnabled
      onContinue={onContinue}
    >
      <View style={styles.speedIcons}>
        <SpeedAnchor label={t(language, "slow")} glyph="🦥" active={pace <= 0.3} />
        <SpeedAnchor
          label={t(language, "recommended")}
          glyph="🐇"
          active={pace > 0.3 && pace < 0.8}
        />
        <SpeedAnchor label={t(language, "fast")} glyph="🐆" active={pace >= 0.8} />
      </View>
      <Text style={styles.bigValue}>
        {displayPace.toFixed(1)} {unit} / week
      </Text>
      <GoalSpeedSlider
        min={min}
        max={max}
        value={pace}
        onChange={(paceKgPerWeek) => onChange({ paceKgPerWeek })}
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
          <Text style={styles.warningIcon}>⚠️</Text>
          <Text style={styles.warningText}>{t(language, "fastWarning")}</Text>
        </View>
      ) : null}
    </ChoiceLayout>
  );
}

function SpeedAnchor({
  label,
  glyph,
  active,
}: {
  label: string;
  glyph: string;
  active: boolean;
}) {
  return (
    <View style={styles.anchor}>
      <Text style={[styles.anchorGlyph, active ? styles.anchorOn : null]}>{glyph}</Text>
      <Text style={[styles.anchorLabel, active ? styles.anchorOn : null]}>{label}</Text>
    </View>
  );
}

function ThankYouScreen({
  language,
  notifyOpen,
  onOpenNotify,
  onAllow,
  onDeny,
}: {
  language: LanguageCode;
  notifyOpen: boolean;
  onOpenNotify: () => void;
  onAllow: () => void;
  onDeny: () => void;
}) {
  return (
    <View style={styles.interstitial}>
      <View style={styles.thankBody}>
        <LinearGradient
          colors={["#F4A6C8", "#8EB6F0"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.thankRing}
        >
          <View style={styles.thankInner}>
            <Text style={styles.thankGlyph}>♡</Text>
          </View>
        </LinearGradient>
        <Text style={styles.checkLine}>✓  {t(language, "allDone")}</Text>
        <Text style={[onboardingText.title, { textAlign: "center" }]}>
          {t(language, "thankYou")}
        </Text>
        <Text style={[onboardingText.subtitle, { textAlign: "center" }]}>
          {t(language, "personalize")}
        </Text>
      </View>
      <View style={styles.footer}>
        <ContinueButton
          label={t(language, "continue")}
          enabled
          onPress={onOpenNotify}
        />
      </View>
      <NotificationPrompt
        visible={notifyOpen}
        title={t(language, "notifyTitle")}
        body={t(language, "notifyBody")}
        allowLabel={t(language, "allow")}
        denyLabel={t(language, "dontAllow")}
        onAllow={onAllow}
        onDeny={onDeny}
      />
    </View>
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
        <Text style={styles.rollArrow}>→</Text>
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

function SocialScreen({
  language,
  onContinue,
}: {
  language: LanguageCode;
  onContinue: () => void;
}) {
  const reviews = [
    { name: "Maya R.", copy: t(language, "review1") },
    { name: "Jordan P.", copy: t(language, "review2") },
    { name: "Chris L.", copy: t(language, "review3") },
  ];
  return (
    <ChoiceLayout
      title={t(language, "socialTitle")}
      continueLabel={t(language, "continue")}
      continueEnabled
      onContinue={onContinue}
    >
      <View style={styles.ratingBadge}>
        <Text style={styles.stars}>★★★★★</Text>
        <Text style={styles.ratingCopy}>{t(language, "ratings")}</Text>
      </View>
      {reviews.map((review) => (
        <View key={review.name} style={styles.review}>
          <Text style={styles.reviewName}>{review.name}</Text>
          <Text style={styles.starsSmall}>★★★★★</Text>
          <Text style={styles.reviewCopy}>{review.copy}</Text>
        </View>
      ))}
    </ChoiceLayout>
  );
}

function ReferralScreen({
  language,
  value,
  onChange,
  onContinue,
}: {
  language: LanguageCode;
  value: string;
  onChange: (value: string) => void;
  onContinue: () => void;
}) {
  return (
    <KeyboardAvoidingView
      style={styles.screenPad}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <Text style={onboardingText.title}>{t(language, "referralTitle")}</Text>
      <View style={styles.referralBox}>
        <TextInput
          value={value}
          onChangeText={onChange}
          placeholder={t(language, "referralPlaceholder")}
          placeholderTextColor={onboarding.muted}
          autoCapitalize="characters"
          style={styles.referralInput}
        />
        <Pressable
          onPress={() => {
            void hapticLight();
            onContinue();
          }}
          style={styles.submitChip}
        >
          <Text style={styles.submitLabel}>{t(language, "submit")}</Text>
        </Pressable>
      </View>
      <View style={{ flex: 1 }} />
      <View style={styles.footer}>
        <ContinueButton
          label={t(language, "continue")}
          enabled
          onPress={onContinue}
        />
      </View>
    </KeyboardAvoidingView>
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
    t(language, "calories"),
    t(language, "carbs"),
    t(language, "protein"),
    t(language, "fats"),
    t(language, "healthScore"),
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
        {checks.map((label, index) => (
          <View key={label} style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>{label}</Text>
            <Text style={styles.summaryCheck}>
              {index < visibleChecks ? "✓" : ""}
            </Text>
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
        <View style={styles.planCard}>
          <Text style={styles.planCardTitle}>{t(language, "dailyRecommendation")}</Text>
          <Text style={styles.planCalories}>{plan.dailyCalories} cal</Text>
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
            <Text key={key} style={styles.benefit}>
              ✓  {t(language, key)}
            </Text>
          ))}
        </View>
        <View style={styles.pressStrip}>
          <Text style={styles.pressEyebrow}>{t(language, "trustedBy")}</Text>
          <Text style={styles.pressSeen}>{t(language, "asSeenIn")}</Text>
          <Text style={styles.pressMarks}>FORBES   ·   WIRED   ·   TECHCRUNCH</Text>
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
  answers,
  onChange,
  onFinish,
}: {
  language: LanguageCode;
  answers: OnboardingAnswers;
  onChange: (partial: Partial<OnboardingAnswers>) => void;
  onFinish: (session: AuthSession) => Promise<void>;
}) {
  const [emailOpen, setEmailOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function submitEmail() {
    if (!answers.acceptedTerms) {
      setError(t(language, "needTerms"));
      return;
    }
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

  async function submitGoogle() {
    if (!answers.acceptedTerms) {
      setError(t(language, "needTerms"));
      return;
    }
    await onFinish({
      method: "google",
      email: null,
      signedInAt: new Date().toISOString(),
    });
  }

  return (
    <KeyboardAvoidingView
      style={styles.auth}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <Image source={pelicanLogo} style={styles.authLogo} />
      <Text style={[onboardingText.title, { textAlign: "center" }]}>
        {t(language, "createAccount")}
      </Text>
      <Pressable
        onPress={() => void submitGoogle()}
        style={({ pressed }) => [
          styles.authBtn,
          pressed ? { transform: [{ scale: 0.97 }] } : null,
        ]}
      >
        <Text style={styles.googleG}>G</Text>
        <Text style={styles.authBtnLabel}>{t(language, "signInGoogle")}</Text>
      </Pressable>
      <Pressable
        onPress={() => setEmailOpen((open) => !open)}
        style={({ pressed }) => [
          styles.authBtn,
          pressed ? { transform: [{ scale: 0.97 }] } : null,
        ]}
      >
        <Text style={styles.mailIcon}>✉</Text>
        <Text style={styles.authBtnLabel}>{t(language, "signInEmail")}</Text>
      </Pressable>
      {emailOpen ? (
        <View style={styles.emailForm}>
          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder={t(language, "email")}
            placeholderTextColor={onboarding.muted}
            autoCapitalize="none"
            keyboardType="email-address"
            style={styles.input}
          />
          <TextInput
            value={password}
            onChangeText={setPassword}
            placeholder={t(language, "password")}
            placeholderTextColor={onboarding.muted}
            secureTextEntry
            style={styles.input}
          />
          <ContinueButton
            label={t(language, "continue")}
            enabled
            onPress={() => void submitEmail()}
          />
        </View>
      ) : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Checkbox
        checked={answers.acceptedTerms}
        label={t(language, "termsLabel")}
        onPress={() => onChange({ acceptedTerms: !answers.acceptedTerms })}
      />
      <Checkbox
        checked={answers.marketingOptIn}
        label={t(language, "marketingLabel")}
        onPress={() => onChange({ marketingOptIn: !answers.marketingOptIn })}
      />
    </KeyboardAvoidingView>
  );
}

function Checkbox({
  checked,
  label,
  onPress,
}: {
  checked: boolean;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={styles.checkRow}>
      <View style={[styles.box, checked ? styles.boxOn : null]}>
        {checked ? <Text style={styles.boxMark}>✓</Text> : null}
      </View>
      <Text style={styles.checkLabel}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: onboarding.canvas },
  icon: { fontSize: 18, color: onboarding.ink, fontWeight: "700" },
  caption: {
    marginTop: 8,
    fontSize: 14,
    lineHeight: 20,
    color: onboarding.subtitle,
    textAlign: "center",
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
  langFlag: { fontSize: 14 },
  langCode: { fontSize: 13, fontWeight: "700", color: onboarding.ink },
  mockWrap: { flex: 1, alignItems: "center", justifyContent: "center" },
  landingPanel: {
    paddingHorizontal: 24,
    paddingBottom: 28,
    paddingTop: 8,
    gap: 16,
    backgroundColor: onboarding.canvas,
  },
  landingTitle: {
    fontSize: 34,
    lineHeight: 40,
    fontWeight: "800",
    letterSpacing: -1,
    color: onboarding.ink,
  },
  landingCta: {
    height: 56,
    borderRadius: 999,
    backgroundColor: onboarding.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  landingCtaLabel: { color: "#FFFFFF", fontSize: 17, fontWeight: "700" },
  signInLine: {
    textAlign: "center",
    color: onboarding.subtitle,
    fontSize: 15,
    fontWeight: "500",
  },
  signInLink: {
    color: onboarding.ink,
    textDecorationLine: "underline",
    fontWeight: "700",
  },
  wheels: { flexDirection: "row", gap: 8, marginTop: 12 },
  bigValue: {
    marginTop: 18,
    textAlign: "center",
    fontSize: 40,
    fontWeight: "800",
    letterSpacing: -1.2,
    color: onboarding.ink,
  },
  goalEyebrow: {
    textAlign: "center",
    color: onboarding.subtitle,
    fontWeight: "600",
    fontSize: 15,
  },
  interstitial: { flex: 1, paddingHorizontal: 24 },
  interstitialBody: { flex: 1, justifyContent: "center" },
  peach: { color: onboarding.peach, fontWeight: "800" },
  footer: { paddingBottom: 16 },
  speedIcons: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  anchor: { alignItems: "center", flex: 1, gap: 4 },
  anchorGlyph: { fontSize: 28, opacity: 0.4 },
  anchorLabel: { fontSize: 12, fontWeight: "600", color: onboarding.muted },
  anchorOn: { opacity: 1, color: onboarding.ink },
  speedCopy: {
    marginTop: 18,
    textAlign: "center",
    fontSize: 16,
    color: onboarding.ink,
    fontWeight: "600",
  },
  calorieCard: {
    marginTop: 12,
    borderRadius: 16,
    backgroundColor: onboarding.surface,
    padding: 14,
  },
  calorieCardText: {
    textAlign: "center",
    fontSize: 16,
    fontWeight: "700",
    color: onboarding.ink,
  },
  warning: {
    marginTop: 12,
    borderRadius: 14,
    backgroundColor: onboarding.dangerSoft,
    padding: 12,
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
  },
  warningIcon: { fontSize: 16 },
  warningText: { flex: 1, color: onboarding.danger, fontWeight: "600" },
  thankBody: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12 },
  thankRing: {
    width: 132,
    height: 132,
    borderRadius: 66,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  thankInner: {
    width: 112,
    height: 112,
    borderRadius: 56,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  thankGlyph: { fontSize: 42, color: onboarding.ink },
  checkLine: { fontSize: 16, fontWeight: "700", color: onboarding.ink },
  screenPad: { flex: 1, paddingHorizontal: 24 },
  visualCard: {
    marginTop: 24,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: onboarding.border,
    padding: 18,
    gap: 10,
  },
  visualTitle: { fontSize: 20, fontWeight: "800", color: onboarding.ink },
  visualMeta: { color: onboarding.subtitle, fontWeight: "600" },
  visualRow: { flexDirection: "row", justifyContent: "space-between" },
  visualItem: { color: onboarding.ink, fontWeight: "600" },
  budget: {
    marginTop: 8,
    borderRadius: 14,
    backgroundColor: onboarding.surface,
    padding: 12,
  },
  budgetLabel: { color: onboarding.subtitle, fontWeight: "600" },
  budgetValue: { marginTop: 4, fontSize: 22, fontWeight: "800", color: onboarding.ink },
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
  dualNoLabel: { fontSize: 17, fontWeight: "700", color: onboarding.ink },
  dualYesLabel: { fontSize: 17, fontWeight: "700", color: "#FFFFFF" },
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
  rollEyebrow: { color: onboarding.subtitle, fontWeight: "700", fontSize: 12 },
  rollValue: { marginTop: 8, fontSize: 28, fontWeight: "800", color: onboarding.ink },
  rollMeta: { marginTop: 4, color: onboarding.subtitle, fontWeight: "600" },
  rollArrow: { fontSize: 22, color: onboarding.ink, fontWeight: "700" },
  ratingBadge: {
    alignSelf: "flex-start",
    backgroundColor: onboarding.surface,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
  },
  stars: { color: "#F5B942", fontSize: 14 },
  starsSmall: { color: "#F5B942", fontSize: 12, marginTop: 2 },
  ratingCopy: { fontWeight: "700", color: onboarding.ink },
  review: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: onboarding.border,
    padding: 14,
    gap: 4,
  },
  reviewName: { fontWeight: "800", color: onboarding.ink },
  reviewCopy: { color: onboarding.subtitle, lineHeight: 20 },
  referralBox: {
    marginTop: 24,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: onboarding.border,
    minHeight: 56,
    paddingLeft: 14,
    paddingRight: 6,
    flexDirection: "row",
    alignItems: "center",
  },
  referralInput: { flex: 1, fontSize: 16, color: onboarding.ink, paddingVertical: 12 },
  submitChip: {
    backgroundColor: onboarding.surface,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  submitLabel: { fontWeight: "700", color: onboarding.ink },
  commitRoot: { flex: 1, paddingHorizontal: 24 },
  commitCard: {
    marginTop: 16,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: onboarding.border,
    backgroundColor: "#FFFFFF",
    padding: 16,
  },
  commitCopy: { fontSize: 16, lineHeight: 24, color: onboarding.ink, fontWeight: "500" },
  percent: {
    marginTop: 24,
    fontSize: 64,
    fontWeight: "800",
    letterSpacing: -2,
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
  summaryRow: { flexDirection: "row", justifyContent: "space-between" },
  summaryLabel: { fontSize: 16, fontWeight: "600", color: onboarding.ink },
  summaryCheck: { fontSize: 16, fontWeight: "800", color: onboarding.ink },
  planCard: {
    marginTop: 16,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: onboarding.border,
    padding: 16,
    gap: 10,
  },
  planCardTitle: { fontSize: 16, fontWeight: "800", color: onboarding.ink },
  planCalories: { fontSize: 36, fontWeight: "800", color: onboarding.ink },
  macroRow: { flexDirection: "row", gap: 8 },
  macroChip: {
    flex: 1,
    borderRadius: 14,
    backgroundColor: onboarding.surface,
    padding: 10,
    alignItems: "center",
  },
  macroChipValue: { fontWeight: "800", color: onboarding.ink },
  macroChipLabel: { marginTop: 2, color: onboarding.subtitle, fontSize: 12 },
  infoRow: { flexDirection: "row", justifyContent: "space-between" },
  infoLabel: { color: onboarding.subtitle, fontWeight: "600" },
  infoValue: { color: onboarding.ink, fontWeight: "700" },
  benefit: { color: onboarding.ink, fontSize: 15, lineHeight: 22 },
  pressStrip: {
    marginTop: 18,
    alignItems: "center",
    gap: 6,
    paddingVertical: 12,
  },
  pressEyebrow: { fontWeight: "800", color: onboarding.ink },
  pressSeen: { color: onboarding.subtitle, fontWeight: "600" },
  pressMarks: {
    marginTop: 6,
    letterSpacing: 1.2,
    fontWeight: "800",
    color: onboarding.ink,
    fontSize: 12,
  },
  auth: { flex: 1, paddingHorizontal: 24, paddingTop: 24, gap: 12 },
  authLogo: { width: 64, height: 64, borderRadius: 16, alignSelf: "center" },
  authBtn: {
    height: 54,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: onboarding.ink,
    backgroundColor: "#FFFFFF",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  authBtnLabel: { fontSize: 16, fontWeight: "700", color: onboarding.ink },
  googleG: { fontSize: 18, fontWeight: "800", color: onboarding.ink },
  mailIcon: { fontSize: 16, color: onboarding.ink },
  emailForm: { gap: 8 },
  input: {
    height: 48,
    borderWidth: 1,
    borderColor: onboarding.border,
    borderRadius: 14,
    paddingHorizontal: 14,
    fontSize: 16,
    color: onboarding.ink,
  },
  error: { color: onboarding.danger, fontWeight: "600" },
  checkRow: { flexDirection: "row", gap: 10, alignItems: "flex-start" },
  box: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: onboarding.border,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  boxOn: { backgroundColor: onboarding.ink, borderColor: onboarding.ink },
  boxMark: { color: "#FFFFFF", fontSize: 12, fontWeight: "800" },
  checkLabel: { flex: 1, color: onboarding.subtitle, lineHeight: 20 },
});
