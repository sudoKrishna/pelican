import { useMemo, useState } from "react";
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  CONCERN_DISCLAIMER,
  CONCERN_LABELS,
  REGION_LABELS,
  pillarForConcern,
  remedyFor,
  type FaceConcern,
  type FaceScanResult,
} from "@pelican/shared";
import { addConcernToProtocolRemote } from "../api";
import { ConcernFace } from "../components/ConcernFace";
import { hapticLight, hapticSelection, hapticSuccess } from "../haptics";
import { appendProtocolExtras } from "../storage";
import { editorial } from "../theme";

const WEEKS = [0, 2, 4, 8] as const;
type Track = "natural" | "chemical" | "habits";

function healAmount(week: number): number {
  if (week >= 8) return 1;
  if (week >= 4) return 0.66;
  if (week >= 2) return 0.33;
  return 0;
}

function localPillar(type: FaceConcern["type"]): "skin" | "jaw" | "hair" {
  const pillar = pillarForConcern(type);
  if (pillar === "hair_grooming") return "hair";
  if (pillar === "jaw_neck") return "jaw";
  return "skin";
}

export function ConcernMapScreen({
  scan,
  onClose,
}: {
  scan: FaceScanResult;
  onClose: () => void;
}) {
  const concerns = useMemo(() => scan.concerns ?? [], [scan.concerns]);
  const [selected, setSelected] = useState<FaceConcern | null>(concerns[0] ?? null);
  const [track, setTrack] = useState<Track>("natural");
  const [week, setWeek] = useState<(typeof WEEKS)[number]>(0);
  const [onPhoto, setOnPhoto] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const remedy = selected ? remedyFor(selected.type) : null;
  const selectedKey = selected ? `${selected.type}:${selected.region}` : null;
  const heal = healAmount(week);

  const photoMarkers = concerns;

  async function addToProtocol() {
    if (!selected || !remedy) {
      return;
    }
    void hapticSuccess();
    const lines = remedy[track].slice(0, 3);
    await appendProtocolExtras(
      lines.map((line, index) => ({
        id: `concern-${selected.type}-${track}-${index}-${Date.now()}`,
        pillar: localPillar(selected.type),
        title: `${CONCERN_LABELS[selected.type]} · ${track}`,
        detail: line,
      })),
    );
    if (scan.id) {
      await addConcernToProtocolRemote({
        scanId: scan.id,
        concernType: selected.type,
        track,
      });
    }
    setNote("Added to your Protocol.");
  }

  return (
    <View style={styles.root}>
      <View style={styles.head}>
        <Pressable
          onPress={() => {
            void hapticLight();
            onClose();
          }}
        >
          <Text style={styles.close}>Close</Text>
        </Pressable>
        <Text style={styles.title}>Concern map</Text>
      </View>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.copy}>
          Drag to rotate. Pinch to zoom. Tap a peach marker to see where it sits and how to care for it.
        </Text>
        <View style={styles.toggles}>
          <Pressable
            style={[styles.chip, !onPhoto ? styles.chipOn : null]}
            onPress={() => {
              void hapticSelection();
              setOnPhoto(false);
            }}
          >
            <Text style={[styles.chipLabel, !onPhoto ? styles.chipLabelOn : null]}>Face map</Text>
          </Pressable>
          <Pressable
            style={[styles.chip, onPhoto ? styles.chipOn : null]}
            onPress={() => {
              void hapticSelection();
              setOnPhoto(true);
            }}
          >
            <Text style={[styles.chipLabel, onPhoto ? styles.chipLabelOn : null]}>On my photo</Text>
          </Pressable>
        </View>

        {onPhoto ? (
          <View style={styles.photoWrap}>
            {scan.frontUri ? (
              <Image source={{ uri: scan.frontUri }} style={styles.photo} />
            ) : (
              <Text style={styles.copy}>No front photo is saved for this scan.</Text>
            )}
            {photoMarkers.map((concern) => {
              const box = concern.bbox;
              if (!box || !scan.frontUri) {
                return null;
              }
              return (
                <Pressable
                  key={`${concern.type}:${concern.region}`}
                  onPress={() => {
                    void hapticSelection();
                    setSelected(concern);
                  }}
                  style={[
                    styles.marker,
                    {
                      left: `${box.x * 100}%`,
                      top: `${box.y * 100}%`,
                      width: `${box.w * 100}%`,
                      height: `${box.h * 100}%`,
                      opacity: 1 - heal * 0.7,
                    },
                  ]}
                />
              );
            })}
          </View>
        ) : (
          <ConcernFace
            concerns={concerns}
            heal={heal}
            selectedKey={selectedKey}
            onSelect={(concern) => {
              void hapticSelection();
              setSelected(concern);
            }}
          />
        )}

        <Text style={styles.section}>How it heals</Text>
        <View style={styles.weeks}>
          {WEEKS.map((item) => (
            <Pressable
              key={item}
              style={[styles.week, week === item ? styles.weekOn : null]}
              onPress={() => {
                void hapticSelection();
                setWeek(item);
              }}
            >
              <Text style={[styles.weekLabel, week === item ? styles.weekLabelOn : null]}>
                Week {item}
              </Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.copy}>
          Markers fade and shrink as a visual guide. Your photo is not altered.
        </Text>

        {concerns.length === 0 ? (
          <Text style={styles.copy}>
            This scan did not map a visible concern. A guided or offline scan cannot judge the photo.
          </Text>
        ) : null}

        {selected && remedy ? (
          <View style={styles.sheet}>
            <Text style={styles.kicker}>{REGION_LABELS[selected.region]}</Text>
            <Text style={styles.concernTitle}>{CONCERN_LABELS[selected.type]}</Text>
            <Text style={styles.meta}>
              {selected.severity} · confidence {Math.round(selected.confidence * 100)}%
            </Text>
            <Text style={styles.copy}>{selected.note}</Text>
            <View style={styles.toggles}>
              {(["natural", "chemical", "habits"] as Track[]).map((item) => (
                <Pressable
                  key={item}
                  style={[styles.chip, track === item ? styles.chipOn : null]}
                  onPress={() => {
                    void hapticSelection();
                    setTrack(item);
                  }}
                >
                  <Text style={[styles.chipLabel, track === item ? styles.chipLabelOn : null]}>
                    {item === "natural" ? "Natural" : item === "chemical" ? "Chemical" : "Habits"}
                  </Text>
                </Pressable>
              ))}
            </View>
            {remedy[track].map((line) => (
              <Text key={line} style={styles.line}>
                {line}
              </Text>
            ))}
            <Text style={styles.section}>AM</Text>
            <Text style={styles.copy}>{remedy.am}</Text>
            <Text style={styles.section}>PM</Text>
            <Text style={styles.copy}>{remedy.pm}</Text>
            <Text style={styles.section}>Timeline</Text>
            <Text style={styles.copy}>{remedy.expectedTimeline}</Text>
            <Text style={styles.section}>Cautions</Text>
            {remedy.cautions.map((line) => (
              <Text key={line} style={styles.line}>
                {line}
              </Text>
            ))}
            <Pressable style={styles.cta} onPress={() => void addToProtocol()}>
              <Text style={styles.ctaLabel}>Add to my Protocol</Text>
            </Pressable>
            {note ? <Text style={styles.copy}>{note}</Text> : null}
          </View>
        ) : null}

        <Text style={styles.disclaimer}>{CONCERN_DISCLAIMER}</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: editorial.canvas },
  head: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 8,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  close: { fontSize: 14, color: editorial.subtitle },
  title: { fontSize: 18, fontWeight: "500", color: editorial.ink },
  content: { paddingHorizontal: 20, paddingBottom: 32, gap: 12 },
  copy: { fontSize: 14, lineHeight: 20, color: editorial.subtitle },
  toggles: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  chip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: editorial.hairline,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  chipOn: { backgroundColor: editorial.ink, borderColor: editorial.ink },
  chipLabel: { fontSize: 13, color: editorial.ink },
  chipLabelOn: { color: "#FFFFFF" },
  photoWrap: {
    height: 320,
    borderRadius: 18,
    overflow: "hidden",
    backgroundColor: editorial.surface,
  },
  photo: { width: "100%", height: "100%" },
  marker: {
    position: "absolute",
    borderWidth: 1.5,
    borderColor: editorial.peach,
    backgroundColor: editorial.peachFill,
    borderRadius: 8,
  },
  section: { fontSize: 13, fontWeight: "500", color: editorial.ink, marginTop: 4 },
  weeks: { flexDirection: "row", gap: 8 },
  week: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: editorial.hairline,
    paddingVertical: 10,
    alignItems: "center",
  },
  weekOn: { backgroundColor: editorial.peachFill, borderColor: editorial.peach },
  weekLabel: { fontSize: 12, color: editorial.subtitle },
  weekLabelOn: { color: editorial.ink },
  sheet: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: editorial.hairline,
    padding: 16,
    gap: 8,
  },
  kicker: {
    fontSize: 12,
    letterSpacing: 1.2,
    textTransform: "uppercase",
    color: editorial.muted,
  },
  concernTitle: { fontSize: 24, fontWeight: "500", color: editorial.ink },
  meta: { fontSize: 13, color: editorial.subtitle },
  line: { fontSize: 14, lineHeight: 20, color: editorial.ink },
  cta: {
    marginTop: 8,
    height: 48,
    borderRadius: 999,
    backgroundColor: editorial.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  ctaLabel: { color: "#FFFFFF", fontSize: 15, fontWeight: "500" },
  disclaimer: { fontSize: 12, lineHeight: 18, color: editorial.muted },
});
