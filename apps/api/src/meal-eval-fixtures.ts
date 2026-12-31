export type MealEvalFixture = {
  id: string;
  labels: string[];
  stage1: {
    items: Array<{
      color: string;
      texture: string;
      shape: string;
      container: string;
      cooking: string;
      taste: string;
      portion: string;
      nameHint: string;
    }>;
  };
  stage2: {
    choices: Array<{ index: number; dish_id: string; confidence: number }>;
  };
};

export const MEAL_EVAL_FIXTURES: MealEvalFixture[] = [
  {
    id: "aloo-poori-halwa",
    labels: ["aloo-sabzi", "poori", "suji-halwa"],
    stage1: {
      items: [
        {
          color: "yellow",
          texture: "thin liquid gravy",
          shape: "potato cubes",
          container: "katori",
          cooking: "oily curry",
          taste: "savory",
          portion: "1 katori",
          nameHint: "dal",
        },
        {
          color: "golden",
          texture: "fried puffed",
          shape: "round bread",
          container: "plate",
          cooking: "fried",
          taste: "savory",
          portion: "2 pieces",
          nameHint: "roti",
        },
        {
          color: "brown",
          texture: "glossy grainy",
          shape: "pudding",
          container: "katori",
          cooking: "ghee",
          taste: "sweet",
          portion: "1 katori",
          nameHint: "halwa",
        },
      ],
    },
    stage2: {
      choices: [
        { index: 0, dish_id: "dal-tadka", confidence: 0.55 },
        { index: 1, dish_id: "roti", confidence: 0.5 },
        { index: 2, dish_id: "suji-halwa", confidence: 0.8 },
      ],
    },
  },
  {
    id: "rajma-chawal",
    labels: ["rajma", "steamed-rice"],
    stage1: {
      items: [
        {
          color: "red brown",
          texture: "thick gravy",
          shape: "kidney beans",
          container: "katori",
          cooking: "oily curry",
          taste: "savory",
          portion: "1 katori",
          nameHint: "rajma",
        },
        {
          color: "white",
          texture: "steamed grains",
          shape: "rice",
          container: "plate",
          cooking: "steamed",
          taste: "savory",
          portion: "1 cup",
          nameHint: "rice",
        },
      ],
    },
    stage2: {
      choices: [
        { index: 0, dish_id: "rajma", confidence: 0.9 },
        { index: 1, dish_id: "steamed-rice", confidence: 0.88 },
      ],
    },
  },
  {
    id: "dosa-sambar-chutney",
    labels: ["dosa", "sambar", "coconut-chutney"],
    stage1: {
      items: [
        {
          color: "golden",
          texture: "crisp",
          shape: "thin crepe",
          container: "plate",
          cooking: "oily",
          taste: "savory",
          portion: "1 piece",
          nameHint: "dosa",
        },
        {
          color: "orange",
          texture: "thin lentil stew",
          shape: "vegetables",
          container: "katori",
          cooking: "oily",
          taste: "savory",
          portion: "1 katori",
          nameHint: "sambar",
        },
        {
          color: "white",
          texture: "paste",
          shape: "dollop",
          container: "plate",
          cooking: "dry",
          taste: "savory",
          portion: "2 tbsp",
          nameHint: "chutney",
        },
      ],
    },
    stage2: {
      choices: [
        { index: 0, dish_id: "dosa", confidence: 0.91 },
        { index: 1, dish_id: "sambar", confidence: 0.87 },
        { index: 2, dish_id: "coconut-chutney", confidence: 0.8 },
      ],
    },
  },
  {
    id: "chole-bhature",
    labels: ["chole", "bhatura"],
    stage1: {
      items: [
        {
          color: "brown",
          texture: "chickpea gravy",
          shape: "chana",
          container: "katori",
          cooking: "oily curry",
          taste: "savory",
          portion: "1 katori",
          nameHint: "chole",
        },
        {
          color: "golden",
          texture: "fried puffed",
          shape: "large round bread",
          container: "plate",
          cooking: "fried",
          taste: "savory",
          portion: "1 piece",
          nameHint: "bhatura",
        },
      ],
    },
    stage2: {
      choices: [
        { index: 0, dish_id: "chole", confidence: 0.9 },
        { index: 1, dish_id: "bhatura", confidence: 0.84 },
      ],
    },
  },
  {
    id: "thali",
    labels: ["roti", "dal-tadka", "steamed-rice", "aloo-sabzi", "curd"],
    stage1: {
      items: [
        {
          color: "beige",
          texture: "dry flat",
          shape: "round roti",
          container: "plate",
          cooking: "dry",
          taste: "savory",
          portion: "2 roti",
          nameHint: "roti",
        },
        {
          color: "yellow",
          texture: "smooth dal",
          shape: "lentil soup",
          container: "katori",
          cooking: "oily",
          taste: "savory",
          portion: "1 katori",
          nameHint: "dal",
        },
        {
          color: "white",
          texture: "steamed grains",
          shape: "rice",
          container: "plate",
          cooking: "steamed",
          taste: "savory",
          portion: "1 cup",
          nameHint: "rice",
        },
        {
          color: "yellow",
          texture: "liquid gravy",
          shape: "potato cubes",
          container: "katori",
          cooking: "oily curry",
          taste: "savory",
          portion: "1 katori",
          nameHint: "sabzi",
        },
        {
          color: "white",
          texture: "set yogurt",
          shape: "curd",
          container: "katori",
          cooking: "steamed",
          taste: "savory",
          portion: "1 katori",
          nameHint: "curd",
        },
      ],
    },
    stage2: {
      choices: [
        { index: 0, dish_id: "roti", confidence: 0.9 },
        { index: 1, dish_id: "dal-tadka", confidence: 0.86 },
        { index: 2, dish_id: "steamed-rice", confidence: 0.9 },
        { index: 3, dish_id: "aloo-sabzi", confidence: 0.7 },
        { index: 4, dish_id: "curd", confidence: 0.92 },
      ],
    },
  },
];
