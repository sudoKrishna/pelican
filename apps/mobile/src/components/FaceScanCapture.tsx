import { useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import {
  generateFaceScan,
  type FaceScanResult,
  type OnboardingAnswers,
} from "@pelican/shared";
import { hapticLight, hapticSuccess } from "../haptics";
import { editorial } from "../theme";
import { Glyph } from "./Glyph";

type Angle = "front" | "side";

async function pickPhoto(
  mode: "camera" | "library",
): Promise<string | null> {
  try {
    if (mode === "camera") {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        return null;
      }
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ["images"],
        quality: 0.7,
        allowsEditing: true,
        aspect: [3, 4],
      });
      if (result.canceled) {
        return null;
      }
      return result.assets[0]?.uri ?? null;
    }
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      return null;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.7,
      allowsEditing: true,
      aspect: [3, 4],
    });
    if (result.canceled) {
      return null;
    }
    return result.assets[0]?.uri ?? null;
  } catch {
    return null;
  }
}

export function FaceScanCapture({
  answers,
  previous,
  scanIndex,
  continueLabel,
  onComplete,
}: {
  answers: OnboardingAnswers;
  previous?: FaceScanResult | null;
  scanIndex?: number;
  continueLabel: string;
  onComplete: (scan: FaceScanResult) => void;
}) {
  const [angle, setAngle] = useState<Angle>("front");
  const [frontUri, setFrontUri] = useState<string | null>(null);
  const [sideUri, setSideUri] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const currentUri = angle === "front" ? frontUri : sideUri;

  async function capture(mode: "camera" | "library") {
    setBusy(true);
    setNote(null);
    void hapticLight();
    const uri = await pickPhoto(mode);
    setBusy(false);
    if (!uri) {
      setNote(
        mode === "camera"
          ? "Camera is unavailable here. Upload a photo or continue with the guided scan."
          : "Photo library is unavailable. Continue with the guided scan.",
      );
      return;
    }
    if (angle === "front") {
      setFrontUri(uri);
    } else {
      setSideUri(uri);
    }
  }

  function finish(source: FaceScanResult["source"]) {
    const scan = generateFaceScan(answers, {
      frontUri,
      sideUri,
      source,
      previous: previous ?? answers.faceScan,
      scanIndex,
    });
    void hapticSuccess();
    onComplete(scan);
  }

  function advance() {
    if (angle === "front") {
      setAngle("side");
      setNote(null);
      return;
    }
    finish(frontUri || sideUri ? (frontUri && sideUri ? "library" : "guided") : "guided");
  }

  return (
    <View style={styles.root}>
      <Text style={styles.kicker}>
        {angle === "front" ? "Front alignment" : "Side profile"}
      </Text>
      <Text style={styles.title}>
        {angle === "front"
          ? "Center your face in the frame"
          : "Turn to a clean side profile"}
      </Text>
      <Text style={styles.subtitle}>
        Soft light, hair off the jaw, camera at eye level. Expo Go can upload a
        photo or run a guided scan if the camera is blocked.
      </Text>

      <View style={styles.frameWrap}>
        <View style={styles.frame}>
          {currentUri ? (
            <Image source={{ uri: currentUri }} style={styles.preview} />
          ) : (
            <View style={styles.placeholder}>
              <Glyph name="user" size={42} color={editorial.muted} />
            </View>
          )}
          <View style={styles.oval} />
          <View style={[styles.corner, styles.tl]} />
          <View style={[styles.corner, styles.tr]} />
          <View style={[styles.corner, styles.bl]} />
          <View style={[styles.corner, styles.br]} />
        </View>
      </View>

      {note ? <Text style={styles.note}>{note}</Text> : null}
      {busy ? <ActivityIndicator color={editorial.ink} /> : null}

      <View style={styles.actions}>
        <Pressable style={styles.primary} onPress={() => void capture("camera")}>
          <Glyph name="camera" size={16} color="#FFFFFF" />
          <Text style={styles.primaryLabel}>Capture photo</Text>
        </Pressable>
        <Pressable style={styles.secondary} onPress={() => void capture("library")}>
          <Glyph name="image" size={16} />
          <Text style={styles.secondaryLabel}>Upload photo</Text>
        </Pressable>
      </View>

      <Pressable
        style={styles.continue}
        onPress={() => {
          void hapticLight();
          if (!currentUri && angle === "front" && !frontUri) {
            setNote("No photo yet. You can still continue with a guided scan.");
          }
          advance();
        }}
      >
        <Text style={styles.continueLabel}>
          {angle === "front" ? "Continue to side profile" : continueLabel}
        </Text>
      </Pressable>
      <Pressable
        onPress={() => {
          void hapticLight();
          finish("guided");
        }}
      >
        <Text style={styles.skip}>Use guided scan without photos</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 24, paddingBottom: 16 },
  kicker: {
    marginTop: 4,
    fontSize: 12,
    letterSpacing: 1.4,
    fontWeight: "500",
    color: editorial.muted,
    textTransform: "uppercase",
  },
  title: {
    marginTop: 8,
    fontSize: 28,
    lineHeight: 34,
    fontWeight: "500",
    letterSpacing: -0.6,
    color: editorial.ink,
  },
  subtitle: {
    marginTop: 8,
    fontSize: 15,
    lineHeight: 21,
    color: editorial.subtitle,
  },
  frameWrap: { flex: 1, alignItems: "center", justifyContent: "center" },
  frame: {
    width: 240,
    height: 300,
    borderRadius: 28,
    overflow: "hidden",
    backgroundColor: editorial.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  preview: { width: "100%", height: "100%" },
  placeholder: { alignItems: "center", justifyContent: "center" },
  oval: {
    position: "absolute",
    width: 168,
    height: 220,
    borderRadius: 90,
    borderWidth: 1.5,
    borderColor: editorial.peach,
  },
  corner: {
    position: "absolute",
    width: 22,
    height: 22,
    borderColor: editorial.ink,
  },
  tl: { top: 14, left: 14, borderTopWidth: 1.5, borderLeftWidth: 1.5 },
  tr: { top: 14, right: 14, borderTopWidth: 1.5, borderRightWidth: 1.5 },
  bl: { bottom: 14, left: 14, borderBottomWidth: 1.5, borderLeftWidth: 1.5 },
  br: { bottom: 14, right: 14, borderBottomWidth: 1.5, borderRightWidth: 1.5 },
  note: {
    marginBottom: 8,
    fontSize: 13,
    lineHeight: 18,
    color: editorial.subtitle,
    textAlign: "center",
  },
  actions: { flexDirection: "row", gap: 10, marginBottom: 10 },
  primary: {
    flex: 1,
    height: 48,
    borderRadius: 999,
    backgroundColor: editorial.ink,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  primaryLabel: { color: "#FFFFFF", fontSize: 15, fontWeight: "500" },
  secondary: {
    flex: 1,
    height: 48,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: editorial.hairline,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#FFFFFF",
  },
  secondaryLabel: { color: editorial.ink, fontSize: 15, fontWeight: "500" },
  continue: {
    height: 52,
    borderRadius: 999,
    backgroundColor: editorial.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  continueLabel: { color: "#FFFFFF", fontSize: 16, fontWeight: "500" },
  skip: {
    marginTop: 12,
    textAlign: "center",
    color: editorial.subtitle,
    fontSize: 14,
  },
});
