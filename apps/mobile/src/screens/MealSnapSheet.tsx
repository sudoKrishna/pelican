import { useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import type { Diet, MealAnalysis } from "@pelican/shared";
import { analyzeMealRemote, logMealRemote } from "../api";
import { FoodThumb } from "../components/FoodThumb";
import { hapticLight } from "../haptics";
import { compressPhoto } from "../photo";
import { editorial } from "../theme";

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
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<MealAnalysis | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [portion, setPortion] = useState(1);
  const [manualName, setManualName] = useState("");
  const [manualCalories, setManualCalories] = useState("420");

  async function pick(mode: "camera" | "library") {
    void hapticLight();
    setNote(null);
    try {
      const permission =
        mode === "camera"
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setNote("Camera or photos are unavailable. You can log this meal manually.");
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
      setBusy(true);
      const compressed = await compressPhoto(uri);
      setPhotoUri(compressed?.uri ?? uri);
      const remote = await analyzeMealRemote({
        photoBase64: compressed?.base64,
        diet,
      });
      if (!remote.ok) {
        setNote(
          remote.status === 402
            ? "Snap-a-meal is locked on this plan. You can still log manually."
            : "Could not analyze that photo. Log the meal manually and keep going.",
        );
        setAnalysis(null);
        return;
      }
      setAnalysis(remote.data);
    } catch {
      setNote("Something went wrong. Log the meal manually.");
    } finally {
      setBusy(false);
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

  return (
    <View style={styles.root}>
      <View style={styles.head}>
        <Pressable onPress={onClose}>
          <Text style={styles.close}>Close</Text>
        </Pressable>
        <Text style={styles.title}>Snap a meal</Text>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.actions}>
          <Pressable style={styles.primary} onPress={() => void pick("camera")}>
            <Text style={styles.primaryLabel}>Take photo</Text>
          </Pressable>
          <Pressable style={styles.secondary} onPress={() => void pick("library")}>
            <Text style={styles.secondaryLabel}>Choose photo</Text>
          </Pressable>
        </View>
        {busy ? <ActivityIndicator color={editorial.ink} /> : null}
        {note ? <Text style={styles.note}>{note}</Text> : null}
        {photoUri && analysis ? (
          <View style={styles.card}>
            <Image source={{ uri: photoUri }} style={styles.photo} />
            <Text style={styles.summary}>{analysis.summary}</Text>
            {analysis.items.map((item) => (
              <View key={item.name} style={styles.item}>
                <Text style={styles.itemName}>
                  {item.name} · {item.portion}
                </Text>
                <Text style={styles.itemMeta}>
                  {Math.round(item.calories * portion)} kcal · {Math.round(item.proteinGrams * portion)}g protein
                </Text>
              </View>
            ))}
            <Text style={styles.meta}>
              {Math.round(analysis.totals.calories * portion)} kcal · sodium{" "}
              {Math.round(analysis.totals.sodiumMg * portion)} mg · {analysis.bloatRisk} bloat
            </Text>
            <View style={styles.portion}>
              <Pressable onPress={() => setPortion((value) => Math.max(0.5, value - 0.25))}>
                <Text style={styles.portionBtn}>−</Text>
              </Pressable>
              <Text style={styles.portionValue}>{portion.toFixed(2)}x portion</Text>
              <Pressable onPress={() => setPortion((value) => Math.min(2, value + 0.25))}>
                <Text style={styles.portionBtn}>+</Text>
              </Pressable>
            </View>
            {analysis.suggestions.map((suggestion) => (
              <View key={suggestion.text} style={styles.suggest}>
                <FoodThumb iconKey={suggestion.iconKey} size={44} />
                <Text style={styles.suggestText}>{suggestion.text}</Text>
              </View>
            ))}
            <Pressable style={styles.primary} onPress={() => void logAnalyzed()}>
              <Text style={styles.primaryLabel}>Log meal</Text>
            </Pressable>
          </View>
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

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: editorial.canvas },
  head: { paddingHorizontal: 20, paddingTop: 8, gap: 8 },
  close: { color: editorial.subtitle },
  title: { fontSize: 32, fontWeight: "500", letterSpacing: -0.8, color: editorial.ink },
  content: { padding: 20, gap: 12, paddingBottom: 32 },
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
  card: { backgroundColor: editorial.surface, borderRadius: 18, padding: 14, gap: 10 },
  photo: { width: "100%", height: 180, borderRadius: 14, backgroundColor: "#FFFFFF" },
  summary: { fontSize: 16, lineHeight: 22, color: editorial.ink, fontWeight: "500" },
  item: { gap: 2 },
  itemName: { fontSize: 14, color: editorial.ink, fontWeight: "500" },
  itemMeta: { fontSize: 12, color: editorial.subtitle },
  meta: { fontSize: 13, color: editorial.subtitle },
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
