import { useRef, useState } from "react";
import {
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
  FACE_SHAPE_LABELS,
  formatScore,
  groomingNotes,
  type CustomPlan,
  type FaceScanResult,
  type OnboardingAnswers,
} from "@pelican/shared";
import { askCoachRemote } from "../api";
import { openManageSubscription } from "../billing";
import { LockRow } from "../components/LockRow";
import { useEntitlement } from "../entitlement";
import { hapticLight } from "../haptics";
import { coachReply } from "../protocol";
import type { CoachMessage } from "../storage";
import { editorial } from "../theme";

const PROMPTS = [
  "What haircut fits my face shape?",
  "Why am I puffy today?",
  "Simple 3-step skincare stack",
  "How do I sharpen my jawline?",
];

export function CoachTab({
  answers,
  plan,
  scan,
  messages,
  onMessages,
  onReplay,
  onOpenPaywall,
}: {
  answers: OnboardingAnswers;
  plan: CustomPlan;
  scan: FaceScanResult | null;
  messages: CoachMessage[];
  onMessages: (messages: CoachMessage[]) => void;
  onReplay: () => void;
  onOpenPaywall: () => void;
}) {
  const entitlement = useEntitlement();
  const [draft, setDraft] = useState("");
  const seq = useRef(0);
  const notes = scan ? groomingNotes(scan.faceShape) : null;

  async function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed) {
      return;
    }
    void hapticLight();
    seq.current += 1;
    const stamp = `${seq.current}`;
    const user: CoachMessage = {
      id: `u-${stamp}`,
      role: "user",
      text: trimmed,
      createdAt: stamp,
    };
    if (!entitlement.can("coach")) {
      onOpenPaywall();
      return;
    }
    const remote = await askCoachRemote({
      message: trimmed,
      answers,
      plan,
      scan,
    });
    const reply: CoachMessage = {
      id: `c-${stamp}`,
      role: "coach",
      text: remote ?? coachReply(trimmed, { answers, plan, scan }),
      createdAt: stamp,
    };
    onMessages([...messages, user, reply]);
    setDraft("");
  }

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.kicker}>Looks coach</Text>
        <Text style={styles.title}>Coach</Text>
        {!entitlement.can("coach") ? (
          <LockRow label="Looks Coach is on Pro" onPress={onOpenPaywall} />
        ) : null}
        {scan ? (
          <Text style={styles.context}>
            {formatScore(scan.overall)} overall · {FACE_SHAPE_LABELS[scan.faceShape]} ·{" "}
            {plan.dailyCalories} kcal
          </Text>
        ) : null}

        <View style={styles.prompts}>
          {PROMPTS.map((prompt) => (
            <Pressable key={prompt} style={styles.prompt} onPress={() => void send(prompt)}>
              <Text style={styles.promptLabel}>{prompt}</Text>
            </Pressable>
          ))}
        </View>

        {messages.map((message) => (
          <View
            key={message.id}
            style={[
              styles.bubble,
              message.role === "user" ? styles.user : styles.coach,
            ]}
          >
            <Text
              style={[
                styles.bubbleText,
                message.role === "user" ? styles.userText : null,
              ]}
            >
              {message.text}
            </Text>
          </View>
        ))}

        {scan && notes ? (
          <View style={styles.groom}>
            <Text style={styles.section}>Face-shape grooming</Text>
            <Text style={styles.groomTitle}>{FACE_SHAPE_LABELS[scan.faceShape]}</Text>
            <Text style={styles.groomCopy}>{notes.haircut}</Text>
            <Text style={styles.groomCopy}>{notes.beard}</Text>
            <Text style={styles.groomCopy}>{notes.brows}</Text>
          </View>
        ) : null}

        <View style={styles.profile}>
          <Text style={styles.section}>Profile & settings</Text>
          <Text style={styles.profileLine}>{plan.headline}</Text>
          <Text style={styles.profileMeta}>
            {plan.dailyCalories} kcal · {plan.proteinGrams}g protein · BMR {plan.bmr} · TDEE{" "}
            {plan.tdee}
          </Text>
          <Text style={styles.profileMeta}>
            Skin {answers.skinType ?? "unset"} · {answers.skinConcern ?? "no concern"} · sleep{" "}
            {answers.sleepBand ?? "unset"}
          </Text>
          <Pressable style={styles.replay} onPress={onOpenPaywall}>
            <Text style={styles.replayLabel}>Plans</Text>
          </Pressable>
          <Pressable
            style={styles.replay}
            onPress={() => {
              void openManageSubscription();
            }}
          >
            <Text style={styles.replayLabel}>Manage subscription</Text>
          </Pressable>
          <Pressable style={styles.replay} onPress={onReplay}>
            <Text style={styles.replayLabel}>Replay onboarding</Text>
          </Pressable>
        </View>
      </ScrollView>
      <View style={styles.composer}>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder="Ask about jawline, skin, or debloat"
          placeholderTextColor={editorial.muted}
          style={styles.input}
        />
        <Pressable style={styles.send} onPress={() => void send(draft)}>
          <Text style={styles.sendLabel}>Send</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: 20, paddingBottom: 20, gap: 10 },
  kicker: {
    marginTop: 8,
    fontSize: 12,
    letterSpacing: 1.3,
    color: editorial.muted,
    textTransform: "uppercase",
    fontWeight: "500",
  },
  title: { fontSize: 32, fontWeight: "500", letterSpacing: -0.8, color: editorial.ink },
  context: { fontSize: 13, color: editorial.subtitle },
  prompts: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  prompt: {
    borderRadius: 999,
    backgroundColor: editorial.surface,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  promptLabel: { fontSize: 13, color: editorial.ink },
  bubble: { borderRadius: 16, padding: 12, maxWidth: "92%" },
  user: { alignSelf: "flex-end", backgroundColor: editorial.ink },
  coach: { alignSelf: "flex-start", backgroundColor: editorial.surface },
  bubbleText: { fontSize: 15, lineHeight: 21, color: editorial.ink },
  userText: { color: "#FFFFFF" },
  groom: {
    marginTop: 8,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: editorial.hairline,
    padding: 16,
    gap: 6,
  },
  section: { fontSize: 16, fontWeight: "500", color: editorial.ink },
  groomTitle: { fontSize: 20, fontWeight: "500", color: editorial.ink },
  groomCopy: { fontSize: 14, lineHeight: 20, color: editorial.subtitle },
  profile: {
    backgroundColor: editorial.surface,
    borderRadius: 18,
    padding: 16,
    gap: 6,
  },
  profileLine: { fontSize: 15, fontWeight: "500", color: editorial.ink },
  profileMeta: { fontSize: 13, color: editorial.subtitle },
  replay: {
    marginTop: 8,
    height: 44,
    borderRadius: 999,
    backgroundColor: editorial.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  replayLabel: { color: "#FFFFFF", fontWeight: "500" },
  composer: {
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: editorial.hairline,
  },
  input: {
    flex: 1,
    height: 44,
    borderRadius: 999,
    backgroundColor: editorial.surface,
    paddingHorizontal: 14,
    color: editorial.ink,
  },
  send: {
    height: 44,
    paddingHorizontal: 16,
    borderRadius: 999,
    backgroundColor: editorial.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  sendLabel: { color: "#FFFFFF", fontWeight: "500" },
});
