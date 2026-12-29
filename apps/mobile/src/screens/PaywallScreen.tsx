import { useMemo, useState } from "react";
import {
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  PLAN_CATALOG,
  TRIAL_CONFIG,
  planById,
  type PlanId,
} from "@pelican/shared";
import { startPlanCheckout } from "../billing";
import { useEntitlement } from "../entitlement";
import { hapticLight, hapticSelection, hapticSuccess } from "../haptics";
import { springTo, useAnimatedValue } from "../motion";
import { editorial } from "../theme";

export function PaywallScreen({
  onDone,
  onClose,
}: {
  onDone: () => void;
  onClose?: () => void;
}) {
  const entitlement = useEntitlement();
  const [selected, setSelected] = useState<PlanId>("pro");
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const scale = useAnimatedValue(1);
  const plan = useMemo(() => planById(selected), [selected]);

  async function startTrial() {
    if (busy) {
      return;
    }
    setBusy(true);
    setConfirming(true);
    setNote(null);
    void hapticSuccess();
    try {
      const result = await startPlanCheckout(selected);
      if (result.ok) {
        await entitlement.refresh();
        onDone();
        return;
      }
      if (result.offline) {
        setNote("Checkout is unavailable. Continuing with local access for now.");
        await entitlement.setLocalPlan(selected, "trial");
        onDone();
        return;
      }
      setNote(
        result.message ??
          "Checkout could not start. Try another plan, or try again in a moment.",
      );
    } catch {
      setNote("Checkout could not start. Try another plan, or try again in a moment.");
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  }

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.kicker}>Pelican plans</Text>
        <Text style={styles.title}>Start with a 3-day trial</Text>
        <Text style={styles.subtitle}>
          ₹{TRIAL_CONFIG.priceInr} today, then the plan you choose. Cancel anytime.
        </Text>

        {PLAN_CATALOG.map((item) => {
          const active = item.id === selected;
          return (
            <Pressable
              key={item.id}
              onPress={() => {
                void hapticSelection();
                setSelected(item.id);
                springTo(scale, 1).start();
              }}
              style={[styles.card, active ? styles.cardOn : null]}
            >
              <View style={styles.cardHead}>
                <Text style={styles.planName}>{item.name}</Text>
                {item.badge ? <Text style={styles.badge}>{item.badge}</Text> : null}
              </View>
              <Text style={styles.price}>₹{item.priceInr}/mo</Text>
              <Text style={styles.summary}>{item.summary}</Text>
              {item.features.map((feature) => (
                <Text key={feature} style={styles.feature}>
                  {feature}
                </Text>
              ))}
            </Pressable>
          );
        })}

        <View style={styles.timeline}>
          <Text style={styles.timelineTitle}>Trial timeline</Text>
          <Text style={styles.timelineLine}>Today · ₹{TRIAL_CONFIG.priceInr}</Text>
          <Text style={styles.timelineLine}>Day 2 · reminder</Text>
          <Text style={styles.timelineLine}>Day 3 · {plan.name} starts</Text>
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <Animated.View style={{ transform: [{ scale }] }}>
          <Pressable
            style={styles.cta}
            onPress={() => {
              springTo(scale, 0.98).start(() => springTo(scale, 1).start());
              void startTrial();
            }}
          >
            <Text style={styles.ctaLabel}>
              {confirming
                ? "Confirming payment…"
                : busy
                  ? "Starting trial…"
                  : `Start 3-day trial for ₹${TRIAL_CONFIG.priceInr}`}
            </Text>
          </Pressable>
        </Animated.View>
        <Text style={styles.fine}>
          then ₹{plan.priceInr}/month, cancel anytime
        </Text>
        {note ? <Text style={styles.fine}>{note}</Text> : null}
        <View style={styles.links}>
          <Pressable
            onPress={() => {
              void hapticLight();
              void entitlement.refresh();
            }}
          >
            <Text style={styles.link}>Restore</Text>
          </Pressable>
          <Pressable onPress={() => void hapticLight()}>
            <Text style={styles.link}>Terms</Text>
          </Pressable>
          <Pressable onPress={() => void hapticLight()}>
            <Text style={styles.link}>Privacy</Text>
          </Pressable>
        </View>
        {onClose ? (
          <Pressable onPress={onClose}>
            <Text style={styles.close}>Not now</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: editorial.canvas },
  content: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 24, gap: 12 },
  kicker: {
    fontSize: 12,
    letterSpacing: 1.3,
    color: editorial.muted,
    textTransform: "uppercase",
    fontWeight: "500",
  },
  title: { fontSize: 32, fontWeight: "500", letterSpacing: -0.8, color: editorial.ink },
  subtitle: { fontSize: 15, lineHeight: 21, color: editorial.subtitle },
  card: {
    backgroundColor: editorial.surface,
    borderRadius: 18,
    padding: 16,
    gap: 6,
    borderWidth: 1.5,
    borderColor: "transparent",
  },
  cardOn: { borderColor: editorial.ink, backgroundColor: "#FFFFFF" },
  cardHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  planName: { fontSize: 18, fontWeight: "500", color: editorial.ink },
  badge: {
    fontSize: 11,
    fontWeight: "500",
    color: editorial.ink,
    backgroundColor: editorial.peachFill,
    overflow: "hidden",
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  price: { fontSize: 22, fontWeight: "500", color: editorial.ink },
  summary: { fontSize: 13, color: editorial.subtitle },
  feature: { fontSize: 13, color: editorial.ink },
  timeline: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: editorial.hairline,
    padding: 16,
    gap: 6,
  },
  timelineTitle: { fontSize: 15, fontWeight: "500", color: editorial.ink },
  timelineLine: { fontSize: 13, color: editorial.subtitle },
  footer: { paddingHorizontal: 20, paddingBottom: 16, gap: 8 },
  cta: {
    height: 54,
    borderRadius: 999,
    backgroundColor: editorial.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  ctaLabel: { color: "#FFFFFF", fontSize: 16, fontWeight: "500" },
  fine: { textAlign: "center", fontSize: 12, color: editorial.muted },
  links: { flexDirection: "row", justifyContent: "center", gap: 18 },
  link: { fontSize: 13, color: editorial.subtitle },
  close: { textAlign: "center", fontSize: 13, color: editorial.muted, marginTop: 4 },
});
