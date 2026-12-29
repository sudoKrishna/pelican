import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Platform,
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
import { submitFaceScan } from "../api";
import { compressPhoto } from "../photo";
import { useReduceMotion } from "../reduceMotion";
import { waitForScanCycle } from "../scanTiming";
import {
  clearScanDraft,
  readScanDraft,
  writeScanDraft,
  type ScanDraft,
  type ScanDraftAngle,
  type ScanDraftContext,
} from "../storage";
import { editorial } from "../theme";
import { FaceScanReveal } from "./FaceScanReveal";
import { ConcernMapScreen } from "../screens/ConcernMapScreen";
import { Glyph } from "./Glyph";
import { SCAN_MIN_MS, ScanAnimation } from "./ScanAnimation";

type Angle = ScanDraftAngle;
type Phase = "capture" | "scanning" | "reveal";

const PICKER_OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ["images"],
  quality: 0.6,
  allowsEditing: true,
  aspect: [3, 4],
  exif: false,
  base64: false,
};

function uriFromPickerResult(
  result:
    | ImagePicker.ImagePickerResult
    | ImagePicker.ImagePickerErrorResult
    | null,
): string | null {
  if (!result || !("canceled" in result) || result.canceled) {
    return null;
  }
  return result.assets[0]?.uri ?? null;
}

async function pickPhoto(mode: "camera" | "library"): Promise<string | null> {
  try {
    if (mode === "camera") {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        return null;
      }
      const result = await ImagePicker.launchCameraAsync(PICKER_OPTIONS);
      return uriFromPickerResult(result);
    }
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      return null;
    }
    const result = await ImagePicker.launchImageLibraryAsync(PICKER_OPTIONS);
    return uriFromPickerResult(result);
  } catch {
    return null;
  }
}

export function FaceScanCapture({
  answers,
  previous,
  scanIndex,
  continueLabel,
  draftContext,
  onBeforeCapture,
  onComplete,
}: {
  answers: OnboardingAnswers;
  previous?: FaceScanResult | null;
  scanIndex?: number;
  continueLabel: string;
  draftContext: ScanDraftContext;
  onBeforeCapture?: () => Promise<void>;
  onComplete: (scan: FaceScanResult) => void;
}) {
  const reduceMotion = useReduceMotion();
  const [angle, setAngle] = useState<Angle>("front");
  const [frontUri, setFrontUri] = useState<string | null>(null);
  const [sideUri, setSideUri] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [phase, setPhase] = useState<Phase>("capture");
  const [result, setResult] = useState<FaceScanResult | null>(null);
  const [concernsOpen, setConcernsOpen] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [restored, setRestored] = useState(false);
  const currentUri = angle === "front" ? frontUri : sideUri;
  const scanPhoto = frontUri ?? sideUri;

  function rememberDraft(next: ScanDraft) {
    setAngle(next.angle);
    setFrontUri(next.frontUri);
    setSideUri(next.sideUri);
  }

  async function persistDraft(next: ScanDraft) {
    try {
      await writeScanDraft(next);
    } catch {
      // Capture and navigation should continue if draft persistence fails.
    }
  }

  useEffect(() => {
    let cancelled = false;
    async function restore() {
      try {
        const stored = await readScanDraft();
        let next: ScanDraft =
          stored && stored.context === draftContext
            ? stored
            : {
                context: draftContext,
                frontUri: null,
                sideUri: null,
                angle: "front",
                pending: false,
              };

        if (Platform.OS === "android") {
          try {
            const pending = await ImagePicker.getPendingResultAsync();
            const recovered = uriFromPickerResult(pending);
            if (recovered) {
              next = {
                ...next,
                pending: false,
                frontUri: next.angle === "front" ? recovered : next.frontUri,
                sideUri: next.angle === "side" ? recovered : next.sideUri,
              };
            } else if (next.pending) {
              next = { ...next, pending: false };
            }
          } catch {
            if (next.pending) {
              next = { ...next, pending: false };
            }
          }
        } else if (next.pending) {
          next = { ...next, pending: false };
        }

        if (cancelled) {
          return;
        }
        rememberDraft(next);
        if (next.frontUri || next.sideUri || stored?.context === draftContext) {
          await persistDraft(next);
        }
      } finally {
        if (!cancelled) {
          setRestored(true);
        }
      }
    }
    void restore();
    return () => {
      cancelled = true;
    };
  }, [draftContext]);

  async function capture(mode: "camera" | "library") {
    if (!restored || busy || phase !== "capture") {
      return;
    }
    setBusy(true);
    setNote(null);
    void hapticLight();
    try {
      try {
        await onBeforeCapture?.();
      } catch {
        // Opening the camera should not depend on a successful storage flush.
      }
      await persistDraft({
        context: draftContext,
        frontUri,
        sideUri,
        angle,
        pending: true,
      });
      const uri = await pickPhoto(mode);
      if (!uri) {
        await persistDraft({
          context: draftContext,
          frontUri,
          sideUri,
          angle,
          pending: false,
        });
        setNote(
          mode === "camera"
            ? "Camera is unavailable here. Upload a photo or continue with the guided scan."
            : "Photo library is unavailable. Continue with the guided scan.",
        );
        return;
      }
      const nextFront = angle === "front" ? uri : frontUri;
      const nextSide = angle === "side" ? uri : sideUri;
      setFrontUri(nextFront);
      setSideUri(nextSide);
      await persistDraft({
        context: draftContext,
        frontUri: nextFront,
        sideUri: nextSide,
        angle,
        pending: false,
      });
    } finally {
      setBusy(false);
    }
  }

  async function finish(source: FaceScanResult["source"]) {
    if (phase !== "capture") {
      return;
    }
    setPhase("scanning");
    setNote(null);
    const startedAt = Date.now();
    const local = generateFaceScan(answers, {
      frontUri,
      sideUri,
      source,
      previous: previous ?? answers.faceScan,
      scanIndex,
    });
    let scan = local;
    try {
      const front = frontUri ? await compressPhoto(frontUri) : null;
      const side = sideUri ? await compressPhoto(sideUri) : null;
      const remote = await submitFaceScan({
        frontPhotoBase64: front?.base64,
        sidePhotoBase64: side?.base64,
        source,
        frontUri,
        sideUri,
      });
      scan = remote ?? local;
    } catch {
      scan = local;
    }
    await waitForScanCycle(startedAt, reduceMotion ? 900 : SCAN_MIN_MS);
    void hapticSuccess();
    void clearScanDraft();
    setResult(scan);
    setPhase("reveal");
  }

  function advance() {
    if (angle === "front") {
      const next: ScanDraft = {
        context: draftContext,
        frontUri,
        sideUri,
        angle: "side",
        pending: false,
      };
      setAngle("side");
      setNote(null);
      void persistDraft(next);
      return;
    }
    void finish(frontUri || sideUri ? (frontUri && sideUri ? "library" : "guided") : "guided");
  }

  if (phase === "scanning") {
    return (
      <View style={styles.scanRoot}>
        <ScanAnimation mode="face" photoUri={scanPhoto} running />
      </View>
    );
  }

  if (phase === "reveal" && result && concernsOpen) {
    return <ConcernMapScreen scan={result} onClose={() => setConcernsOpen(false)} />;
  }

  if (phase === "reveal" && result) {
    return (
      <FaceScanReveal
        scan={result}
        continueLabel={continueLabel}
        onContinue={() => onComplete(result)}
        onOpenConcerns={() => setConcernsOpen(true)}
      />
    );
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
            <Image
              source={{ uri: currentUri }}
              style={styles.preview}
              fadeDuration={0}
            />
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
        <Pressable
          style={styles.primary}
          disabled={!restored || busy}
          onPress={() => void capture("camera")}
        >
          <Glyph name="camera" size={16} color="#FFFFFF" />
          <Text style={styles.primaryLabel}>Capture photo</Text>
        </Pressable>
        <Pressable
          style={styles.secondary}
          disabled={!restored || busy}
          onPress={() => void capture("library")}
        >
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
          void finish("guided");
        }}
      >
        <Text style={styles.skip}>Use guided scan without photos</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, paddingHorizontal: 24, paddingBottom: 16 },
  scanRoot: {
    flex: 1,
    paddingHorizontal: 24,
    paddingBottom: 16,
    justifyContent: "center",
  },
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
