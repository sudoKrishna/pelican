import { useEffect, useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import {
  FACE_SHAPE_LABELS,
  formatScore,
  type FaceScanResult,
  type OnboardingAnswers,
} from "@pelican/shared";
import { FaceScanCapture } from "../components/FaceScanCapture";
import { ConcernMapScreen } from "./ConcernMapScreen";
import { LockRow } from "../components/LockRow";
import { useEntitlement } from "../entitlement";
import { ScoreBars } from "../components/ScoreBars";
import { ShareScorecard } from "../components/ShareScorecard";
import { TrendChart } from "../components/TrendChart";
import {
  readDashboardUiState,
  writeDashboardUiState,
} from "../storage";
import { editorial } from "../theme";

export function ScanTab({
  answers,
  scans,
  onScan,
  onOpenPaywall,
}: {
  answers: OnboardingAnswers;
  scans: FaceScanResult[];
  onScan: (scan: FaceScanResult) => void;
  onOpenPaywall?: () => void;
}) {
  const entitlement = useEntitlement();
  const [capturing, setCapturing] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [concernsOpen, setConcernsOpen] = useState(false);
  const latest = scans[scans.length - 1] ?? answers.faceScan;
  const first = scans[0] ?? latest ?? null;
  const previous = scans.length > 1 ? scans[scans.length - 2] : null;
  const [seeAll, setSeeAll] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void readDashboardUiState().then((ui) => {
      if (!cancelled && ui.scanCapturing) {
        setCapturing(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  async function persistCapturing(next: boolean) {
    try {
      const ui = await readDashboardUiState();
      await writeDashboardUiState({ ...ui, tab: "scan", scanCapturing: next });
    } catch {
      // Scan capture UI should still open or close if persistence fails.
    }
  }

  if (capturing) {
    return (
      <FaceScanCapture
        answers={answers}
        previous={latest}
        scanIndex={scans.length}
        continueLabel="Save scan"
        draftContext="rescan"
        onBeforeCapture={() => persistCapturing(true)}
        onComplete={(scan) => {
          onScan(scan);
          setCapturing(false);
          void persistCapturing(false);
        }}
      />
    );
  }

  if (concernsOpen && latest) {
    return (
      <ConcernMapScreen
        scan={latest}
        previous={previous}
        onClose={() => setConcernsOpen(false)}
        onRescan={() => {
          setConcernsOpen(false);
          setCapturing(true);
          void persistCapturing(true);
        }}
      />
    );
  }

  if (!latest) {
    return (
      <View style={styles.empty}>
        <Text style={styles.title}>No scan yet</Text>
        <Pressable
          style={styles.cta}
          onPress={() => {
            setCapturing(true);
            void persistCapturing(true);
          }}
        >
          <Text style={styles.ctaLabel}>Start guided scan</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <Text style={styles.kicker}>Scan</Text>
      <Text style={styles.title}>
        {formatScore(latest.overall)} → {formatScore(latest.potential)}
      </Text>

      {!entitlement.can("faceScan") ? (
        <LockRow
          label="Face scans need a plan"
          onPress={() => onOpenPaywall?.()}
        />
      ) : (
        <Pressable
          style={styles.cta}
          onPress={() => {
            setCapturing(true);
            void persistCapturing(true);
          }}
        >
          <Text style={styles.ctaLabel}>Start rescan</Text>
        </Pressable>
      )}

      <Pressable style={styles.share} onPress={() => setConcernsOpen(true)}>
        <Text style={styles.shareLabel}>Open concern map</Text>
      </Pressable>

      <Pressable onPress={() => setSeeAll((value) => !value)}>
        <Text style={styles.shape}>{seeAll ? "Hide details" : "See all"}</Text>
      </Pressable>

      {seeAll ? (
        <>
          <Text style={styles.shape}>
            {FACE_SHAPE_LABELS[latest.faceShape]} face · {latest.bottleneckTitle}
          </Text>
          <ScoreBars scan={latest} />
          <TrendChart scans={scans.length > 0 ? scans : [latest]} />
          <View style={styles.compare}>
            <Text style={styles.section}>Before / After</Text>
            <View style={styles.compareRow}>
              {first ? <ComparePane label="Before" scan={first} /> : null}
              <ComparePane label="After" scan={latest} />
            </View>
          </View>
          <Pressable style={styles.share} onPress={() => setShareOpen(true)}>
            <Text style={styles.shareLabel}>Preview shareable scorecard</Text>
          </Pressable>
        </>
      ) : null}

      <ShareScorecard
        visible={shareOpen}
        scan={latest}
        onClose={() => setShareOpen(false)}
      />
    </ScrollView>
  );
}

function ComparePane({
  label,
  scan,
}: {
  label: string;
  scan: FaceScanResult;
}) {
  return (
    <View style={styles.pane}>
      {scan.frontUri ? (
        <Image
          source={{ uri: scan.frontUri }}
          style={styles.photo}
          fadeDuration={0}
        />
      ) : (
        <View style={styles.photoFallback}>
          <Text style={styles.fallbackScore}>{formatScore(scan.overall)}</Text>
        </View>
      )}
      <Text style={styles.paneLabel}>{label}</Text>
      <Text style={styles.paneMeta}>
        {new Date(scan.scannedAt).toLocaleDateString()}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingBottom: 28, gap: 14 },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12 },
  kicker: {
    marginTop: 8,
    fontSize: 12,
    letterSpacing: 1.3,
    color: editorial.muted,
    textTransform: "uppercase",
    fontWeight: "500",
  },
  title: {
    fontSize: 32,
    fontWeight: "500",
    letterSpacing: -0.8,
    color: editorial.ink,
  },
  card: {
    backgroundColor: editorial.surface,
    borderRadius: 18,
    padding: 16,
    gap: 8,
  },
  cardTitle: { fontSize: 17, fontWeight: "500", color: editorial.ink },
  cardCopy: { fontSize: 14, lineHeight: 20, color: editorial.subtitle },
  cta: {
    marginTop: 6,
    height: 46,
    borderRadius: 999,
    backgroundColor: editorial.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  ctaLabel: { color: "#FFFFFF", fontWeight: "500" },
  scoreHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  section: { fontSize: 16, fontWeight: "500", color: editorial.ink },
  overall: { color: editorial.peach, fontWeight: "500" },
  shape: { fontSize: 13, color: editorial.subtitle, marginTop: -6 },
  compare: { gap: 10 },
  compareRow: { flexDirection: "row", gap: 10 },
  pane: { flex: 1, gap: 6 },
  photo: { width: "100%", height: 160, borderRadius: 16, backgroundColor: editorial.surface },
  photoFallback: {
    height: 160,
    borderRadius: 16,
    backgroundColor: editorial.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  fallbackScore: { fontSize: 28, fontWeight: "500", color: editorial.ink },
  paneLabel: { fontSize: 14, fontWeight: "500", color: editorial.ink },
  paneMeta: { fontSize: 12, color: editorial.muted },
  share: {
    height: 48,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: editorial.hairline,
    alignItems: "center",
    justifyContent: "center",
  },
  shareLabel: { fontWeight: "500", color: editorial.ink },
});
