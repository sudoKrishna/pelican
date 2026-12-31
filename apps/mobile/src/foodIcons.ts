import type { ImageSourcePropType } from "react-native";
import type { FoodIconKey } from "@pelican/shared";
import banana from "../assets/food/food-banana.jpg";
import chicken from "../assets/food/food-chicken.jpg";
import curdBowl from "../assets/food/food-curd-bowl.jpg";
import dalRiceBowl from "../assets/food/food-dal-rice-bowl.jpg";
import eggs from "../assets/food/food-eggs.jpg";
import fruitBowl from "../assets/food/food-fruit-bowl.jpg";
import greenVegBowl from "../assets/food/food-green-veg-bowl.jpg";
import milkBottle from "../assets/food/food-milk-bottle.jpg";
import nuts from "../assets/food/food-nuts.jpg";
import oats from "../assets/food/food-oats.jpg";
import omelette from "../assets/food/food-omelette.jpg";
import paneerTofu from "../assets/food/food-paneer-tofu.jpg";
import peanutButter from "../assets/food/food-peanut-butter.jpg";
import poha from "../assets/food/food-poha.jpg";
import rajmaRice from "../assets/food/food-rajma-rice.jpg";
import roti from "../assets/food/food-roti.jpg";
import proteinIcon from "../assets/food/macro-protein.jpg";
import carbsIcon from "../assets/food/macro-carbs.jpg";
import fatsIcon from "../assets/food/macro-fats.jpg";
import salad from "../assets/food/food-salad.jpg";
import shake from "../assets/food/food-shake.jpg";
import sprouts from "../assets/food/food-sprouts.jpg";
import waterGlass from "../assets/food/food-water-glass.jpg";

export const FOOD_ICONS: Record<FoodIconKey, ImageSourcePropType> = {
  "green-veg-bowl": greenVegBowl,
  "milk-bottle": milkBottle,
  "paneer-tofu": paneerTofu,
  banana,
  "curd-bowl": curdBowl,
  "dal-rice-bowl": dalRiceBowl,
  eggs,
  "water-glass": waterGlass,
  oats,
  roti,
  chicken,
  "peanut-butter": peanutButter,
  nuts,
  sprouts,
  shake,
  salad,
  "fruit-bowl": fruitBowl,
  poha,
  "rajma-rice": rajmaRice,
  omelette,
};

export const MACRO_ICONS = {
  protein: proteinIcon,
  carbs: carbsIcon,
  fats: fatsIcon,
};

export function foodIconSource(
  key: FoodIconKey | null | undefined,
): ImageSourcePropType | null {
  return key ? FOOD_ICONS[key] : null;
}
