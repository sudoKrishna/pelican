import { Pressable, StyleSheet, Text, View } from "react-native";
import {
  type FocusArea,
  type OnboardingAnswers,
  type SkinConcern,
  type SkinType,
  type SleepBand,
  type WaterBand,
} from "@pelican/shared";
import { ChoiceLayout } from "../components/ChoiceLayout";
import { FaceScanCapture } from "../components/FaceScanCapture";
import { Glyph } from "../components/Glyph";
import { OptionCard } from "../components/OptionCard";
import { hapticSelection } from "../haptics";
import { onboarding } from "../theme";

const FOCUS: { id: FocusArea; title: string; icon: string }[] = [
  { id: "jawline", title: "Jawline & facial definition", icon: "triangle" },
  { id: "skin", title: "Clear skin & texture", icon: "droplet" },
  { id: "eyes", title: "Eye area & dark circles", icon: "eye" },
  { id: "hair", title: "Hair & grooming", icon: "scissors" },
  { id: "posture", title: "Posture & neck", icon: "align-center" },
  { id: "leanness", title: "Lean physique / debloat", icon: "activity" },
];

const SKIN_TYPES: { id: SkinType; title: string }[] = [
  { id: "oily", title: "Oily" },
  { id: "dry", title: "Dry" },
  { id: "combination", title: "Combination" },
  { id: "normal", title: "Normal" },
];

const CONCERNS: { id: SkinConcern; title: string }[] = [
  { id: "acne", title: "Acne" },
  { id: "puffiness", title: "Puffiness" },
  { id: "dark-circles", title: "Dark circles" },
  { id: "texture", title: "Texture" },
  { id: "dullness", title: "Dullness" },
];

const SLEEP: { id: SleepBand; title: string }[] = [
  { id: "lt6", title: "<6h" },
  { id: "6-7", title: "6–7h" },
  { id: "7-8", title: "7–8h" },
  { id: "8+", title: "8+h" },
];

const WATER: { id: WaterBand; title: string }[] = [
  { id: "lt1.5", title: "<1.5L" },
  { id: "1.5-2.5", title: "1.5–2.5L" },
  { id: "2.5-3.5", title: "2.5–3.5L" },
  { id: "3.5+", title: "3.5L+" },
];

export function FocusAreasScreen({
  answers,
  onChange,
  onContinue,
}: {
  answers: OnboardingAnswers;
  onChange: (partial: Partial<OnboardingAnswers>) => void;
  onContinue: () => void;
}) {
  function toggle(id: FocusArea) {
    const selected = answers.focusAreas.includes(id)
      ? answers.focusAreas.filter((item) => item !== id)
      : [...answers.focusAreas, id];
    onChange({ focusAreas: selected });
  }

  return (
    <ChoiceLayout
      title="Where should the glow-up start?"
      subtitle="Pick every area that matters. We will rank the highest-ROI lever after your scan."
      continueLabel="Continue"
      continueEnabled={answers.focusAreas.length > 0}
      onContinue={onContinue}
    >
      {FOCUS.map((item) => (
        <OptionCard
          key={item.id}
          title={item.title}
          selected={answers.focusAreas.includes(item.id)}
          onPress={() => toggle(item.id)}
          leading={<Glyph name={item.icon} />}
        />
      ))}
    </ChoiceLayout>
  );
}

export function SkinProfileScreen({
  answers,
  onChange,
  onContinue,
}: {
  answers: OnboardingAnswers;
  onChange: (partial: Partial<OnboardingAnswers>) => void;
  onContinue: () => void;
}) {
  return (
    <ChoiceLayout
      title="What is your skin profile?"
      subtitle="Skin type sets the stack. The top concern sets this week's focus."
      continueLabel="Continue"
      continueEnabled={Boolean(answers.skinType && answers.skinConcern)}
      onContinue={onContinue}
    >
      <Text style={styles.section}>Skin type</Text>
      <View style={styles.wrap}>
        {SKIN_TYPES.map((item) => (
          <Chip
            key={item.id}
            label={item.title}
            selected={answers.skinType === item.id}
            onPress={() => onChange({ skinType: item.id })}
          />
        ))}
      </View>
      <Text style={styles.section}>Top concern</Text>
      {CONCERNS.map((item) => (
        <OptionCard
          key={item.id}
          title={item.title}
          selected={answers.skinConcern === item.id}
          onPress={() => onChange({ skinConcern: item.id })}
        />
      ))}
    </ChoiceLayout>
  );
}

export function SleepHydrationScreen({
  answers,
  onChange,
  onContinue,
}: {
  answers: OnboardingAnswers;
  onChange: (partial: Partial<OnboardingAnswers>) => void;
  onContinue: () => void;
}) {
  return (
    <ChoiceLayout
      title="Sleep and hydration baseline"
      subtitle="These two numbers move puffiness, under-eyes, and jaw definition faster than almost anything else."
      continueLabel="Continue"
      continueEnabled={Boolean(answers.sleepBand && answers.waterBand)}
      onContinue={onContinue}
    >
      <Text style={styles.section}>Average sleep</Text>
      <View style={styles.wrap}>
        {SLEEP.map((item) => (
          <Chip
            key={item.id}
            label={item.title}
            selected={answers.sleepBand === item.id}
            onPress={() => onChange({ sleepBand: item.id })}
          />
        ))}
      </View>
      <Text style={styles.section}>Daily water</Text>
      <View style={styles.wrap}>
        {WATER.map((item) => (
          <Chip
            key={item.id}
            label={item.title}
            selected={answers.waterBand === item.id}
            onPress={() => onChange({ waterBand: item.id })}
          />
        ))}
      </View>
    </ChoiceLayout>
  );
}

export function FirstScanScreen({
  answers,
  onBeforeCapture,
  onComplete,
}: {
  answers: OnboardingAnswers;
  onBeforeCapture?: () => Promise<void>;
  onComplete: (scan: NonNullable<OnboardingAnswers["faceScan"]>) => void;
}) {
  return (
    <FaceScanCapture
      answers={answers}
      continueLabel="Save first scan"
      draftContext="onboarding"
      onBeforeCapture={onBeforeCapture}
      onComplete={onComplete}
    />
  );
}

function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={() => {
        void hapticSelection();
        onPress();
      }}
      style={[styles.chip, selected ? styles.chipOn : null]}
    >
      <Text style={[styles.chipLabel, selected ? styles.chipLabelOn : null]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: {
    marginTop: 8,
    fontSize: 13,
    fontWeight: "500",
    letterSpacing: 0.4,
    color: onboarding.muted,
    textTransform: "uppercase",
  },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: onboarding.border,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: "#FFFFFF",
  },
  chipOn: { backgroundColor: onboarding.ink, borderColor: onboarding.ink },
  chipLabel: { fontSize: 15, fontWeight: "500", color: onboarding.ink },
  chipLabelOn: { color: "#FFFFFF" },
});
