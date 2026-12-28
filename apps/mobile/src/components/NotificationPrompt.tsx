import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { onboarding } from "../theme";

export function NotificationPrompt({
  visible,
  title,
  body,
  allowLabel,
  denyLabel,
  onAllow,
  onDeny,
}: {
  visible: boolean;
  title: string;
  body: string;
  allowLabel: string;
  denyLabel: string;
  onAllow: () => void;
  onDeny: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.backdrop}>
        <View style={styles.alert}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.body}>{body}</Text>
          <View style={styles.divider} />
          <View style={styles.actions}>
            <Pressable onPress={onDeny} style={styles.action}>
              <Text style={styles.deny}>{denyLabel}</Text>
            </Pressable>
            <View style={styles.vDivider} />
            <Pressable onPress={onAllow} style={styles.action}>
              <Text style={styles.allow}>{allowLabel}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.28)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 42,
  },
  alert: {
    width: "100%",
    borderRadius: 14,
    backgroundColor: "rgba(242,242,247,0.96)",
    overflow: "hidden",
  },
  title: {
    marginTop: 18,
    paddingHorizontal: 16,
    textAlign: "center",
    fontSize: 17,
    fontWeight: "700",
    color: onboarding.ink,
  },
  body: {
    marginTop: 6,
    marginBottom: 16,
    paddingHorizontal: 16,
    textAlign: "center",
    fontSize: 13,
    lineHeight: 18,
    color: onboarding.ink,
  },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: "#C6C6C8" },
  actions: { flexDirection: "row", minHeight: 44 },
  action: { flex: 1, alignItems: "center", justifyContent: "center" },
  vDivider: { width: StyleSheet.hairlineWidth, backgroundColor: "#C6C6C8" },
  deny: { fontSize: 17, color: "#007AFF" },
  allow: { fontSize: 17, fontWeight: "700", color: "#007AFF" },
});
