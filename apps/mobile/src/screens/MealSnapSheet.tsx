import { useEffect, useState } from "react";
import {
  Animated,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { matchIndianFood, type Diet, type MealAnalysis } from "@pelican/shared";
import samplePlate from "../../assets/food/food-dal-rice-bowl.jpg";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { analyzeMealRemote, logMealRemote } from "../api";

async function rememberMealHint(name: string) {
  try {
    const raw = await AsyncStorage.getItem("pelican.mealHints.v1");
    const current = raw ? (JSON.parse(raw) as string[]) : [];
    await AsyncStorage.setItem("pelican.mealHints.v1", JSON.stringify([name, ...current].slice(0, 8)));
  } catch {
    // Hints are optional.
  }
}
import { FoodThumb } from "../components/FoodThumb";
import { SCAN_MIN_MS, ScanAnimation } from "../components/ScanAnimation";
import { hapticLight, hapticSuccess } from "../haptics";
import { estimateMealLocal } from "../mealEstimate";
import { EASE_OUT, useAnimatedValue } from "../motion";
import { photoPayload } from "../photo";
import { useReduceMotion } from "../reduceMotion";
import { waitForScanCycle } from "../scanTiming";
import { editorial } from "../theme";

type Phase = "pick" | "scanning" | "result";

export function MealSnapSheet({
  diet,
  onClose,
  onLogged,
}: {
  diet: Diet | null;
  onClose: () => void;
  onLogged: (meal: {
    label: string;
    calories: number;
    protein: number;
    sodiumMg: number;
  }) => void;
}) {
  const reduceMotion = useReduceMotion();
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<MealAnalysis | null>(null);
  const [phase, setPhase] = useState<Phase>("pick");
  const [note, setNote] = useState<string | null>(null);
  const [portion, setPortion] = useState(1);
  const [manualName, setManualName] = useState("");
  const [manualCalories, setManualCalories] = useState("420");
  const [localEstimate, setLocalEstimate] = useState(false);
  const [correcting, setCorrecting] = useState<string | null>(null);

  async function analyzePhoto(uri: string) {
    setPhotoUri(uri);
    setPhase("scanning");
    setNote(null);
    setAnalysis(null);
    setLocalEstimate(false);
    const startedAt = Date.now();
    const compressed = uri === "sample-plate" ? null : await photoPayload(uri);
    const nextUri = compressed?.uri ?? uri;
    setPhotoUri(nextUri);

    let next: MealAnalysis | null = null;
    try {
      let hints: string[] = [];
      try {
        const raw = await AsyncStorage.getItem("pelican.mealHints.v1");
        hints = raw ? (JSON.parse(raw) as string[]) : [];
      } catch {
        hints = [];
      }
      const remote = await analyzeMealRemote({
        photoBase64: compressed?.base64,
        diet,
        hints,
      });
      if (remote.ok) {
        next = remote.data;
        if (compressed?.base64 && remote.data.scoringMode !== "vision") {
          setLocalEstimate(true);
          setNote(remote.data.summary);
        }
      } else if (remote.status === 402) {
        setNote("Snap a meal needs an active plan. You can still log this meal manually.");
      }
    } catch {
      next = null;
    }

    if (!next) {
      next = estimateMealLocal({ photoUri: nextUri, diet });
      setLocalEstimate(true);
    }

    await waitForScanCycle(startedAt, reduceMotion ? 900 : SCAN_MIN_MS);
    void hapticSuccess();
    setAnalysis(next);
    setPhase("result");
  }

  async function pick(mode: "camera" | "library") {
    void hapticLight();
    setNote(null);
    try {
      const permission =
        mode === "camera"
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setNote("Camera or photos are unavailable. You can scan a sample plate or log this meal manually.");
        return;
      }
      const result =
        mode === "camera"
          ? await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.7 })
          : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.7 });
      const uri = result.canceled ? null : result.assets[0]?.uri;
      if (!uri) {
        return;
      }
      await analyzePhoto(uri);
    } catch {
      setNote("Something went wrong. Scan a sample plate or log the meal manually.");
      setPhase("pick");
    }
  }

  async function logAnalyzed() {
    if (!analysis) {
      return;
    }
    const calories = Math.round(analysis.totals.calories * portion);
    const protein = Math.round(analysis.totals.proteinGrams * portion);
    const sodiumMg = Math.round(analysis.totals.sodiumMg * portion);
    await logMealRemote({
      name: analysis.items.map((item) => item.name).join(", "),
      calories,
      proteinGrams: analysis.totals.proteinGrams * portion,
      carbGrams: analysis.totals.carbGrams * portion,
      fatGrams: analysis.totals.fatGrams * portion,
      sodiumMg,
    });
    onLogged({
      label: analysis.summary,
      calories,
      protein,
      sodiumMg,
    });
  }

  async function logManual() {
    const calories = Math.max(0, Number(manualCalories) || 0);
    await logMealRemote({
      name: manualName.trim() || "Meal",
      calories,
      proteinGrams: 20,
      carbGrams: 40,
      fatGrams: 12,
      sodiumMg: 480,
    });
    onLogged({
      label: manualName.trim() || "Meal",
      calories,
      protein: 20,
      sodiumMg: 480,
    });
  }

  if (phase === "scanning") {
    return (
      <View style={styles.root}>
        <View style={styles.head}>
          <Text style={styles.title}>Scanning meal</Text>
        </View>
        <View style={styles.scanBody}>
          <ScanAnimation
            mode="meal"
            photoUri={photoUri && photoUri !== "sample-plate" ? photoUri : null}
            photoSource={photoUri === "sample-plate" ? samplePlate : undefined}
            running
          />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <View style={styles.head}>
        <Pressable onPress={onClose}>
          <Text style={styles.close}>Close</Text>
        </Pressable>
        <Text style={styles.title}>Scan meal</Text>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        {phase === "pick" ? (
          <>
            <View style={styles.actions}>
              <Pressable style={styles.primary} onPress={() => void pick("camera")}>
                <Text style={styles.primaryLabel}>Take photo</Text>
              </Pressable>
              <Pressable style={styles.secondary} onPress={() => void pick("library")}>
                <Text style={styles.secondaryLabel}>Choose photo</Text>
              </Pressable>
            </View>
            {note ? <Text style={styles.note}>{note}</Text> : null}
            <Pressable
              onPress={() => {
                void hapticLight();
                void analyzePhoto("sample-plate");
              }}
            >
              <Text style={styles.sample}>Scan a sample plate</Text>
            </Pressable>
          </>
        ) : null}

        {phase === "result" && analysis ? (
          <MealResultCard
            photoUri={photoUri}
            analysis={analysis}
            portion={portion}
            localEstimate={localEstimate}
            onPortion={setPortion}
            correcting={correcting}
            onCorrect={setCorrecting}
            onPick={(from, to) => {
              if (!analysis) return;
              const food = matchIndianFood(to);
              setAnalysis({
                ...analysis,
                items: analysis.items.map((item) =>
                  item.name === from && food
                    ? {
                        ...item,
                        name: food.name,
                        calories: food.calories,
                        proteinGrams: food.proteinGrams,
                        carbGrams: food.carbGrams,
                        fatGrams: food.fatGrams,
                        iconKey: food.iconKey,
                        oily: food.cooking === "fried" || food.cooking === "oily",
                        sweet: food.sweet,
                        foodId: food.id,
                      }
                    : item,
                ),
              });
              setCorrecting(null);
              void rememberMealHint(to);
            }}
            onLog={() => void logAnalyzed()}
            onAgain={() => {
              setPhase("pick");
              setAnalysis(null);
              setPhotoUri(null);
              setPortion(1);
            }}
          />
        ) : null}

        <View style={styles.manual}>
          <Text style={styles.manualTitle}>Log manually</Text>
          <TextInput
            value={manualName}
            onChangeText={setManualName}
            placeholder="Meal name"
            placeholderTextColor={editorial.muted}
            style={styles.input}
          />
          <TextInput
            value={manualCalories}
            onChangeText={setManualCalories}
            keyboardType="numeric"
            placeholder="Calories"
            placeholderTextColor={editorial.muted}
            style={styles.input}
          />
          <Pressable style={styles.secondary} onPress={() => void logManual()}>
            <Text style={styles.secondaryLabel}>Save manual meal</Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

function MealResultCard({
  photoUri,
  analysis,
  portion,
  localEstimate,
  onPortion,
  onLog,
  onAgain,
  correcting,
  onCorrect,
  onPick,
}: {
  photoUri: string | null;
  analysis: MealAnalysis;
  portion: number;
  localEstimate: boolean;
  onPortion: (next: number | ((value: number) => number)) => void;
  onLog: () => void;
  correcting?: string | null;
  onCorrect?: (name: string) => void;
  onPick?: (from: string, to: string) => void;
  onAgain: () => void;
}) {
  const reduceMotion = useReduceMotion();
  const appear = useAnimatedValue(0);
  const [calories, setCalories] = useState(0);
  const shownCalories = reduceMotion
    ? analysis.totals.calories * portion
    : calories;

  useEffect(() => {
    appear.setValue(0);
    Animated.timing(appear, {
      toValue: 1,
      duration: reduceMotion ? 160 : 380,
      easing: EASE_OUT,
      useNativeDriver: true,
    }).start();
  }, [appear, reduceMotion]);

  useEffect(() => {
    if (reduceMotion) {
      return;
    }
    const target = analysis.totals.calories * portion;
    const started = Date.now();
    let frame = 0;
    const tick = () => {
      const t = Math.min(1, (Date.now() - started) / 800);
      const eased = 1 - (1 - t) ** 3;
      setCalories(target * eased);
      if (t < 1) {
        frame = requestAnimationFrame(tick);
      }
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [analysis.totals.calories, portion, reduceMotion]);

  const translateY = appear.interpolate({
    inputRange: [0, 1],
    outputRange: [16, 0],
  });
  const riskTone =
    analysis.bloatRisk === "high"
      ? styles.badgeHigh
      : analysis.bloatRisk === "moderate"
        ? styles.badgeWatch
        : styles.badgeGood;

  return (
    <Animated.View
      style={[
        styles.card,
        { opacity: appear, transform: [{ translateY }] },
      ]}
    >
      {photoUri && photoUri !== "sample-plate" ? (
        <Image source={{ uri: photoUri }} style={styles.photo} />
      ) : (
        <Image source={samplePlate} style={styles.photo} />
      )}
      <Text style={styles.summary}>{analysis.summary}</Text>
      <Text style={styles.calories}>{Math.round(shownCalories)} kcal</Text>
      <View style={styles.macros}>
        <Macro label="Protein" value={`${Math.round(analysis.totals.proteinGrams * portion)}g`} />
        <Macro label="Carbs" value={`${Math.round(analysis.totals.carbGrams * portion)}g`} />
        <Macro label="Fat" value={`${Math.round(analysis.totals.fatGrams * portion)}g`} />
      </View>
      <View style={[styles.badge, riskTone]}>
        <Text style={styles.badgeLabel}>
          {analysis.bloatRisk} bloat · sodium {Math.round(analysis.totals.sodiumMg * portion)} mg
        </Text>
      </View>
      <Text style={styles.tip}>{analysis.bloatTip}</Text>
      {localEstimate ? (
        <Text style={styles.note}>
          {analysis.scoringMode === "deterministic"
            ? analysis.summary
            : "Estimated locally. Connect the API for photo analysis."}
        </Text>
      ) : null}
      {analysis.items.map((item) => (
        <View key={item.name} style={styles.item}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <FoodThumb
              iconKey={
                item.iconKey === "roti" ||
                item.iconKey === "dal-rice-bowl" ||
                item.iconKey === "paneer-tofu" ||
                item.iconKey === "curd-bowl" ||
                item.iconKey === "oats" ||
                item.iconKey === "poha" ||
                item.iconKey === "salad" ||
                item.iconKey === "rajma-rice" ||
                item.iconKey === "chicken" ||
                item.iconKey === "eggs" ||
                item.iconKey === "green-veg-bowl" ||
                item.iconKey === "fruit-bowl" ||
                item.iconKey === "milk-bottle"
                  ? item.iconKey
                  : null
              }
              size={44}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.itemName}>
                {item.name} · {item.portion}
              </Text>
              <Text style={styles.itemMeta}>
                {Math.round(item.calories * portion)} kcal
                {item.oily ? " · oily" : ""}
                {item.sweet ? " · sweet" : ""}
              </Text>
            </View>
          </View>
          <Pressable onPress={() => onCorrect?.(item.name)}>
            <Text style={styles.itemMeta}>Not right?</Text>
          </Pressable>
          {correcting === item.name
            ? (item.candidates ?? []).slice(0, 3).map((candidate) => (
                <Pressable key={candidate.name} onPress={() => onPick?.(item.name, candidate.name)}>
                  <Text style={styles.itemMeta}>{candidate.name}</Text>
                </Pressable>
              ))
            : null}
        </View>
      ))}
      <View style={styles.portion}>
        <Pressable onPress={() => onPortion((value) => Math.max(0.5, value - 0.25))}>
          <Text style={styles.portionBtn}>−</Text>
        </Pressable>
        <Text style={styles.portionValue}>{portion.toFixed(2)}x portion</Text>
        <Pressable onPress={() => onPortion((value) => Math.min(2, value + 0.25))}>
          <Text style={styles.portionBtn}>+</Text>
        </Pressable>
      </View>
      <Text style={styles.itemMeta}>
        Protein {Math.round(analysis.totals.proteinGrams)}g · sodium {analysis.totals.sodiumMg} mg
        {analysis.items.some((item) => item.oily) ? " · includes fried or oily food" : ""}
        {analysis.items.some((item) => item.sweet) ? " · includes a sweet dish" : ""}
      </Text>
      {analysis.items.some((item) => item.name === "Poori") ? (
        <View style={styles.suggest}>
          <FoodThumb iconKey="roti" size={44} />
          <Text style={styles.suggestText}>Replace poori with 2 roti and save about 200 kcal.</Text>
        </View>
      ) : null}
      {analysis.totals.proteinGrams < 20 ? (
        <View style={styles.suggest}>
          <FoodThumb iconKey="paneer-tofu" size={44} />
          <Text style={styles.suggestText}>Add curd or paneer for protein.</Text>
        </View>
      ) : null}
      {analysis.suggestions.map((suggestion) => (
        <View key={suggestion.text} style={styles.suggest}>
          <FoodThumb iconKey={suggestion.iconKey} size={44} />
          <Text style={styles.suggestText}>{suggestion.text}</Text>
        </View>
      ))}
      <Pressable style={styles.primary} onPress={onLog}>
        <Text style={styles.primaryLabel}>Log to today</Text>
      </Pressable>
      <Pressable onPress={onAgain}>
        <Text style={styles.sample}>Scan another meal</Text>
      </Pressable>
    </Animated.View>
  );
}

function Macro({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.macro}>
      <Text style={styles.macroLabel}>{label}</Text>
      <Text style={styles.macroValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: editorial.canvas },
  head: { paddingHorizontal: 20, paddingTop: 8, gap: 8 },
  close: { color: editorial.subtitle },
  title: { fontSize: 32, fontWeight: "500", letterSpacing: -0.8, color: editorial.ink },
  content: { padding: 20, gap: 12, paddingBottom: 32 },
  scanBody: { flex: 1, justifyContent: "center", paddingHorizontal: 20 },
  actions: { flexDirection: "row", gap: 8 },
  primary: {
    flex: 1,
    height: 46,
    borderRadius: 999,
    backgroundColor: editorial.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryLabel: { color: "#FFFFFF", fontWeight: "500" },
  secondary: {
    flex: 1,
    height: 46,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: editorial.hairline,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryLabel: { color: editorial.ink, fontWeight: "500" },
  note: { fontSize: 13, color: editorial.subtitle },
  sample: {
    textAlign: "center",
    color: editorial.subtitle,
    fontSize: 14,
    marginTop: 4,
  },
  card: { backgroundColor: editorial.surface, borderRadius: 18, padding: 14, gap: 10 },
  photo: { width: "100%", height: 180, borderRadius: 14, backgroundColor: "#FFFFFF" },
  summary: { fontSize: 16, lineHeight: 22, color: editorial.ink, fontWeight: "500" },
  calories: {
    fontSize: 32,
    fontWeight: "500",
    letterSpacing: -0.8,
    color: editorial.ink,
  },
  macros: { flexDirection: "row", gap: 8 },
  macro: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    paddingVertical: 10,
    alignItems: "center",
    gap: 2,
  },
  macroLabel: { fontSize: 11, color: editorial.muted, fontWeight: "500" },
  macroValue: { fontSize: 15, color: editorial.ink, fontWeight: "500" },
  badge: {
    alignSelf: "flex-start",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  badgeGood: { backgroundColor: editorial.peachFill },
  badgeWatch: { backgroundColor: "#FFFFFF" },
  badgeHigh: { backgroundColor: "#FDECEC" },
  badgeLabel: { fontSize: 12, fontWeight: "500", color: editorial.ink },
  tip: { fontSize: 13, lineHeight: 18, color: editorial.subtitle },
  item: { gap: 2 },
  itemName: { fontSize: 14, color: editorial.ink, fontWeight: "500" },
  itemMeta: { fontSize: 12, color: editorial.subtitle },
  portion: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 16 },
  portionBtn: { fontSize: 24, color: editorial.ink, paddingHorizontal: 8 },
  portionValue: { fontSize: 14, color: editorial.ink },
  suggest: { flexDirection: "row", alignItems: "center", gap: 10 },
  suggestText: { flex: 1, fontSize: 13, color: editorial.ink },
  manual: { gap: 8, marginTop: 8 },
  manualTitle: { fontSize: 16, fontWeight: "500", color: editorial.ink },
  input: {
    height: 44,
    borderRadius: 14,
    backgroundColor: editorial.surface,
    paddingHorizontal: 12,
    color: editorial.ink,
  },
});
