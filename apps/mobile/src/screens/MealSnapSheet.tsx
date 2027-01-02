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
import {
  matchIndianFood,
  searchIndianFoods,
  mealItemFromFood,
  recalculateMeal,
  type Diet,
  type MealAnalysis,
} from "@pelican/shared";
import samplePlate from "../../assets/food/food-dal-rice-bowl.jpg";
import { analyzeMealRemote, logMealRemote, saveMealCorrectionRemote } from "../api";
import { assessMealPhoto } from "../photoQuality";
import { FoodThumb } from "../components/FoodThumb";
import { SCAN_MIN_MS, ScanAnimation } from "../components/ScanAnimation";
import { hapticLight, hapticSuccess } from "../haptics";
import { estimateMealLocal } from "../mealEstimate";
import { EASE_OUT, useAnimatedValue } from "../motion";
import { photoPayload } from "../photo";
import { useReduceMotion } from "../reduceMotion";
import { waitForScanCycle } from "../scanTiming";
import { editorial } from "../theme";

type Phase = "pick" | "guide" | "review" | "scanning" | "result";
type MealSlot = "breakfast" | "lunch" | "dinner" | "snack";
type Cuisine = "north" | "south" | "west" | "east";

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
  const [manualCalories, setManualCalories] = useState("");
  const [localEstimate, setLocalEstimate] = useState(false);
  const [correcting, setCorrecting] = useState<number | null>(null);
  const [foodSearch, setFoodSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [mealSlot, setMealSlot] = useState<MealSlot | null>(null);
  const [cuisine, setCuisine] = useState<Cuisine | null>(null);
  const [secondUri, setSecondUri] = useState<string | null>(null);
  const [pendingMode, setPendingMode] = useState<"camera" | "library">("camera");

  async function analyzePhoto(uri: string, second?: string | null) {
    setPhotoUri(uri);
    setPhase("scanning");
    setNote(null);
    setAnalysis(null);
    setLocalEstimate(false);
    const startedAt = Date.now();
    setPortion(1);
    setCorrecting(null);
    let next: MealAnalysis | null = null;
    let failure =
      "Couldn't identify this plate. Pick or search a food below. No foods have been guessed.";
    if (uri === "sample-plate") {
      next = estimateMealLocal({ photoUri: uri });
      setLocalEstimate(true);
    } else {
      try {
        const compressed = await photoPayload(uri);
        if (!compressed?.base64) {
          failure =
            "Couldn't identify this photo. HEIC and other gallery photos need to convert to JPEG. Pick or search a food below.";
        } else {
          setPhotoUri(compressed.uri);
          const secondPhoto = second ? await photoPayload(second) : null;
          const remote = await analyzeMealRemote({
            photoBase64: compressed.base64,
            photoBase64Second: secondPhoto?.base64,
            diet,
            mealSlot: mealSlot ?? undefined,
            cuisine: cuisine ?? undefined,
          });
          if (
            remote.ok &&
            remote.data.scoringMode === "vision" &&
            remote.data.items.length > 0
          ) {
            next = remote.data;
          } else if (!remote.ok && remote.status === 402) {
            failure =
              "Photo analysis needs an active plan. You can enter the foods below.";
          }
        }
      } catch {
        // Failed scans must never be substituted with a canned meal.
      }
    }
    if (!next) {
      setNote(failure);
      setPhase("pick");
      return;
    }

    await waitForScanCycle(startedAt, reduceMotion ? 900 : SCAN_MIN_MS);
    void hapticSuccess();
    const low = next.items.findIndex((item) => item.checkThis);
    if (low >= 0) {
      setCorrecting(low);
    }
    setAnalysis({
      ...next,
      items: next.items.map((item) => ({
        ...item,
        sodiumMg:
          item.sodiumMg ??
          (next.totals.calories > 0
            ? (next.totals.sodiumMg * item.calories) / next.totals.calories
            : 0),
      })),
    });
    setPhase("result");
  }

  async function pick(mode: "camera" | "library", asSecond = false) {
    void hapticLight();
    setNote(null);
    try {
      const permission =
        mode === "camera"
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setNote(
          "Camera or photos are unavailable. You can enter the foods below or log this meal manually.",
        );
        return;
      }
      const result =
        mode === "camera"
          ? await ImagePicker.launchCameraAsync({
              mediaTypes: ["images"],
              quality: 0.7,
            })
          : await ImagePicker.launchImageLibraryAsync({
              mediaTypes: ["images"],
              quality: 0.7,
            });
      const uri = result.canceled ? null : result.assets[0]?.uri;
      if (!uri) {
        setPhase(asSecond ? "review" : "pick");
        return;
      }
      const quality = await assessMealPhoto(uri);
      if (!quality.ok) {
        setNote(quality.reason);
        setPhase(asSecond ? "review" : "pick");
        return;
      }
      if (asSecond) {
        setSecondUri(uri);
        setPhase("review");
        return;
      }
      setPhotoUri(uri);
      setSecondUri(null);
      setPhase("review");
    } catch {
      setNote(
        "Something went wrong. View demo plate or log the meal manually.",
      );
      setPhase("pick");
    }
  }

  async function logAnalyzed() {
    if (!analysis || analysis.items.length === 0 || saving) {
      return;
    }
    setSaving(true);
    const calories = Math.round(analysis.totals.calories * portion);
    const protein = Math.round(analysis.totals.proteinGrams * portion);
    const sodiumMg = Math.round(analysis.totals.sodiumMg * portion);
    await logMealRemote({
      name: analysis.items
        .map((item) => `${item.name} (${Math.round((item.grams ?? 0) * portion)} g)`)
        .join(", "),
      calories,
      proteinGrams: analysis.totals.proteinGrams * portion,
      carbGrams: analysis.totals.carbGrams * portion,
      fatGrams: analysis.totals.fatGrams * portion,
      sodiumMg,
      portionMultiplier: portion,
      items: analysis.items.map((item) => ({
        ...item,
        grams: Math.round((item.grams ?? 0) * portion),
        calories: item.calories * portion,
        proteinGrams: item.proteinGrams * portion,
        carbGrams: item.carbGrams * portion,
        fatGrams: item.fatGrams * portion,
      })),
    });
    onLogged({
      label: analysis.items.map((item) => item.name).join(", "),
      calories,
      protein,
      sodiumMg,
    });
  }

  async function logManual() {
    const calories = Number(manualCalories);
    if (
      !manualName.trim() ||
      !Number.isFinite(calories) ||
      calories <= 0 ||
      saving
    ) {
      setNote("Enter a meal name and a calorie amount greater than zero.");
      return;
    }
    setSaving(true);
    await logMealRemote({
      name: manualName.trim() || "Meal",
      calories,
      proteinGrams: 0,
      carbGrams: 0,
      fatGrams: 0,
      sodiumMg: 0,
    });
    onLogged({
      label: manualName.trim() || "Meal",
      calories,
      protein: 0,
      sodiumMg: 0,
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
        {note ? (
          <Text accessibilityRole="alert" style={styles.note}>
            {note}
          </Text>
        ) : null}
        {phase === "guide" ? (
          <View style={styles.manual}>
            <Text style={styles.manualTitle}>Before the shot</Text>
            <Text style={styles.note}>Hold the phone top-down, use good light, and keep the whole plate in frame.</Text>
            <Pressable
              style={styles.primary}
              onPress={() => void pick(pendingMode)}
            >
              <Text style={styles.primaryLabel}>Open camera</Text>
            </Pressable>
          </View>
        ) : null}

        {phase === "review" && photoUri ? (
          <View style={styles.manual}>
            <Text style={styles.manualTitle}>Ready to analyze</Text>
            <Text style={styles.note}>
              {secondUri ? "Two angles added." : "Add a second angle if the plate is crowded."}
            </Text>
            <View style={styles.actions}>
              <Pressable
                style={styles.secondary}
                onPress={() => void pick("camera", true)}
              >
                <Text style={styles.secondaryLabel}>Second angle</Text>
              </Pressable>
              <Pressable
                style={styles.primary}
                onPress={() => void analyzePhoto(photoUri, secondUri)}
              >
                <Text style={styles.primaryLabel}>Analyze plate</Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {phase === "pick" ? (
          <>
            <ChipRow
              label="Meal"
              options={["breakfast", "lunch", "dinner", "snack"]}
              value={mealSlot}
              onChange={setMealSlot}
            />
            <ChipRow
              label="Cuisine"
              options={["north", "south", "west", "east"]}
              value={cuisine}
              onChange={setCuisine}
            />
            <View style={styles.actions}>
              <Pressable
                style={styles.primary}
                onPress={() => {
                  setPendingMode("camera");
                  setPhase("guide");
                }}
              >
                <Text style={styles.primaryLabel}>Take photo</Text>
              </Pressable>
              <Pressable
                style={styles.secondary}
                onPress={() => void pick("library")}
              >
                <Text style={styles.secondaryLabel}>Choose photo</Text>
              </Pressable>
            </View>
            <Pressable
              onPress={() => {
                void hapticLight();
                void analyzePhoto("sample-plate");
              }}
            >
              <Text style={styles.sample}>View demo plate</Text>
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
              onPick={(index, to) => {
              const food = matchIndianFood(to);
              if (!food) return;
              const previous = analysis.items[index];
              const items = [...analysis.items];
              if (index === -1) items.push(mealItemFromFood(food));
              else items[index] = mealItemFromFood(food);
              setAnalysis(recalculateMeal(analysis, items));
              setLocalEstimate(true);
              setCorrecting(null);
              if (previous) {
                void saveMealCorrectionRemote({
                  description: previous.description ?? previous.name,
                  fromFoodId: previous.foodId,
                  toFoodId: food.id,
                });
              }
            }}
            onRemove={(index) => {
              setAnalysis(
                recalculateMeal(
                  analysis,
                  analysis.items.filter((_, i) => i !== index),
                ),
              );
              setCorrecting(null);
              setLocalEstimate(true);
            }}
            saving={saving}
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
          <Text style={styles.manualTitle}>Enter the foods on your plate</Text>
          <Text style={styles.note}>
            Search and add each food. Nutrition uses the listed serving size.
          </Text>
          <TextInput
            value={foodSearch}
            onChangeText={setFoodSearch}
            placeholder="Search aloo sabzi, rice, puri, halwa…"
            placeholderTextColor={editorial.muted}
            style={styles.input}
          />
          {foodSearch.trim()
            ? searchIndianFoods(foodSearch).map((food) => (
                <Pressable
                  key={food.id}
                  style={styles.foodOption}
                  onPress={() => {
                    const base =
                      analysis ??
                      estimateMealLocal({ photoUri: "sample-plate" })!;
                    setAnalysis(
                      recalculateMeal(base, [
                        ...(analysis?.items ?? []),
                        mealItemFromFood(food),
                      ]),
                    );
                    setPhase("result");
                    setLocalEstimate(true);
                    setFoodSearch("");
                    setNote(null);
                  }}
                >
                  <Text style={styles.itemName}>+ {food.name}</Text>
                  <Text style={styles.itemMeta}>
                    {food.serving} · {food.calories} kcal
                  </Text>
                </Pressable>
              ))
            : null}
          {foodSearch.trim() && searchIndianFoods(foodSearch).length === 0 ? (
            <Text style={styles.note}>No match. Use manual entry below.</Text>
          ) : null}
        </View>
        <View style={styles.manual}>
          <Text style={styles.manualTitle}>Log manually</Text>
          <Text style={styles.note}>
            Only the calories you enter are logged. Other nutrients are left
            uncounted.
          </Text>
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
          <Pressable
            style={styles.secondary}
            disabled={saving}
            onPress={() => void logManual()}
          >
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
  onRemove,
  saving,
}: {
  photoUri: string | null;
  analysis: MealAnalysis;
  portion: number;
  localEstimate: boolean;
  onPortion: (next: number | ((value: number) => number)) => void;
  onLog: () => void;
  correcting?: number | null;
  onCorrect?: (index: number) => void;
  onPick?: (index: number, to: string) => void;
  onRemove: (index: number) => void;
  saving: boolean;
  onAgain: () => void;
}) {
  const [correctionSearch, setCorrectionSearch] = useState("");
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
      style={[styles.card, { opacity: appear, transform: [{ translateY }] }]}
    >
      {photoUri && photoUri !== "sample-plate" ? (
        <Image source={{ uri: photoUri }} style={styles.photo} />
      ) : photoUri === "sample-plate" ? (
        <Image source={samplePlate} style={styles.photo} />
      ) : null}
      <Text style={styles.summary}>{analysis.summary}</Text>
      {analysis.confidence != null ? (
        <Text style={styles.itemMeta}>
          Confidence {Math.round(analysis.confidence * 100)}%
        </Text>
      ) : null}
      <Text style={styles.calories}>{Math.round(shownCalories)} kcal</Text>
      <View style={styles.macros}>
        <Macro
          label="Protein"
          value={`${Math.round(analysis.totals.proteinGrams * portion)}g`}
        />
        <Macro
          label="Carbs"
          value={`${Math.round(analysis.totals.carbGrams * portion)}g`}
        />
        <Macro
          label="Fat"
          value={`${Math.round(analysis.totals.fatGrams * portion)}g`}
        />
      </View>
      <View style={[styles.badge, riskTone]}>
        <Text style={styles.badgeLabel}>
          {analysis.bloatRisk} bloat · sodium{" "}
          {Math.round(analysis.totals.sodiumMg * portion)} mg
        </Text>
      </View>
      <Text style={styles.tip}>{analysis.bloatTip}</Text>
      {localEstimate ? (
        <Text style={styles.note}>
          {analysis.scoringMode === "deterministic"
            ? "Nutrition estimate from your selected foods. Review each serving before logging."
            : "Review the identified foods and portions before logging."}
        </Text>
      ) : null}
      {analysis.items.map((item, index) => (
        <View key={`${index}-${item.name}`} style={styles.item}>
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
                {item.grams ? ` · ${Math.round(item.grams * portion)} g` : ""}
              </Text>
              <Text style={styles.itemMeta}>
                {Math.round(item.calories * portion)} kcal
                {item.oily ? " · oily" : ""}
                {item.sweet ? " · sweet" : ""}
                {item.checkThis ? " · Check this" : ""}
              </Text>
            </View>
          </View>
          <View style={styles.actions}>
            <Pressable
              style={styles.foodOption}
              onPress={() => {
                onCorrect?.(index);
                setCorrectionSearch("");
              }}
            >
              <Text style={styles.itemMeta}>Change food</Text>
            </Pressable>
            <Pressable
              style={styles.foodOption}
              onPress={() => onRemove(index)}
            >
              <Text style={styles.itemMeta}>Remove</Text>
            </Pressable>
          </View>
          {correcting === index || item.checkThis ? (
            <View>
              {(item.candidates ?? []).slice(0, 3).map((candidate) => (
                <Pressable
                  key={`${candidate.foodId ?? candidate.name}`}
                  style={styles.foodOption}
                  onPress={() => onPick?.(index, candidate.name)}
                >
                  <Text style={styles.itemName}>{candidate.name}</Text>
                </Pressable>
              ))}
              <TextInput
                value={correctionSearch}
                onChangeText={setCorrectionSearch}
                placeholder="Search the correct food"
                style={styles.input}
              />
              {searchIndianFoods(correctionSearch).map((food) => (
                <Pressable
                  key={food.id}
                  style={styles.foodOption}
                  onPress={() => onPick?.(index, food.name)}
                >
                  <Text style={styles.itemName}>
                    {food.name} · {food.serving}
                  </Text>
                </Pressable>
              ))}
            </View>
          ) : null}
        </View>
      ))}
      <View style={styles.portion}>
        {([
          ["Small", 0.75],
          ["Regular", 1],
          ["Large", 1.25],
        ] as const).map(([label, value]) => (
          <Pressable key={label} onPress={() => onPortion(value)}>
            <Text style={styles.portionValue}>{label}</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.portion}>
        <Pressable
          onPress={() => onPortion((value) => Math.max(0.5, Math.round((value - 0.1) * 10) / 10))}
        >
          <Text style={styles.portionBtn}>−</Text>
        </Pressable>
        <Text style={styles.portionValue}>
          {Math.round(
            analysis.items.reduce((sum, item) => sum + (item.grams ?? 0), 0) * portion,
          )} g
        </Text>
        <Pressable
          onPress={() => onPortion((value) => Math.min(2.5, Math.round((value + 0.1) * 10) / 10))}
        >
          <Text style={styles.portionBtn}>+</Text>
        </Pressable>
      </View>
      {analysis.items.some((item) => item.estimate) ? (
        <Text style={styles.itemMeta}>Estimate</Text>
      ) : null}
      <Text style={styles.itemMeta}>
        Protein {Math.round(analysis.totals.proteinGrams)}g · sodium{" "}
        {analysis.totals.sodiumMg} mg
        {analysis.items.some((item) => item.oily)
          ? " · includes fried or oily food"
          : ""}
        {analysis.items.some((item) => item.sweet)
          ? " · includes a sweet dish"
          : ""}
      </Text>
      {analysis.suggestions.length ? (
        <Text style={styles.manualTitle}>Suggestions for next time</Text>
      ) : null}
      {analysis.suggestions.map((suggestion) => (
        <View key={suggestion.text} style={styles.suggest}>
          <FoodThumb iconKey={suggestion.iconKey} size={44} />
          <Text style={styles.suggestText}>{suggestion.text}</Text>
        </View>
      ))}
      <Pressable
        style={[
          styles.primary,
          (saving || !analysis.items.length) && { opacity: 0.5 },
        ]}
        disabled={saving || !analysis.items.length}
        onPress={onLog}
      >
        <Text style={styles.primaryLabel}>
          {saving ? "Saving…" : "Confirm foods and log"}
        </Text>
      </Pressable>
      <Pressable onPress={onAgain}>
        <Text style={styles.sample}>Scan another meal</Text>
      </Pressable>
    </Animated.View>
  );
}

function ChipRow<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: T[];
  value: T | null;
  onChange: (value: T | null) => void;
}) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.itemMeta}>{label}</Text>
      <View style={styles.actions}>
        {options.map((option) => (
          <Pressable
            key={option}
            style={value === option ? styles.primary : styles.secondary}
            onPress={() => onChange(value === option ? null : option)}
          >
            <Text style={value === option ? styles.primaryLabel : styles.secondaryLabel}>
              {option}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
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
  root: { flex: 1, backgroundColor: "transparent" },
  head: { paddingHorizontal: 20, paddingTop: 8, gap: 8 },
  close: { color: editorial.subtitle },
  title: {
    fontSize: 32,
    fontWeight: "600",
    letterSpacing: -0.8,
    color: editorial.ink,
  },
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
  primaryLabel: { color: "#FFFFFF", fontWeight: "600" },
  secondary: {
    flex: 1,
    height: 46,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: editorial.hairline,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryLabel: { color: editorial.ink, fontWeight: "600" },
  note: { fontSize: 13, color: editorial.subtitle },
  sample: {
    textAlign: "center",
    color: editorial.subtitle,
    fontSize: 14,
    marginTop: 4,
  },
  card: {
    backgroundColor: editorial.surface,
    borderRadius: 22,
    padding: 14,
    gap: 10,
  },
  photo: {
    width: "100%",
    height: 180,
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
  },
  summary: {
    fontSize: 16,
    lineHeight: 22,
    color: editorial.ink,
    fontWeight: "600",
  },
  calories: {
    fontSize: 32,
    fontWeight: "600",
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
  macroLabel: { fontSize: 11, color: editorial.muted, fontWeight: "600" },
  macroValue: { fontSize: 15, color: editorial.ink, fontWeight: "600" },
  badge: {
    alignSelf: "flex-start",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  badgeGood: { backgroundColor: editorial.peachFill },
  badgeWatch: { backgroundColor: "#FFFFFF" },
  badgeHigh: { backgroundColor: "#FDECEC" },
  badgeLabel: { fontSize: 12, fontWeight: "600", color: editorial.ink },
  tip: { fontSize: 13, lineHeight: 18, color: editorial.subtitle },
  item: { gap: 2 },
  foodOption: { paddingVertical: 12, paddingHorizontal: 4, minHeight: 44 },
  itemName: { fontSize: 14, color: editorial.ink, fontWeight: "600" },
  itemMeta: { fontSize: 12, color: editorial.subtitle },
  portion: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
  },
  portionBtn: { fontSize: 24, color: editorial.ink, paddingHorizontal: 8 },
  portionValue: { fontSize: 14, color: editorial.ink },
  suggest: { flexDirection: "row", alignItems: "center", gap: 10 },
  suggestText: { flex: 1, fontSize: 13, color: editorial.ink },
  manual: { gap: 8, marginTop: 8 },
  manualTitle: { fontSize: 16, fontWeight: "600", color: editorial.ink },
  input: {
    height: 44,
    borderRadius: 14,
    backgroundColor: editorial.surface,
    paddingHorizontal: 12,
    color: editorial.ink,
  },
});
