import {
  CONCERN_DISCLAIMER,
  CONCERN_TYPES,
  type ConcernType,
} from "./concerns.js";

export type RemedyTrack = "natural" | "chemical" | "habits";

export const CARE_NOTICE =
  "Consult a dermatologist or doctor before using, especially if you have sensitive skin, are pregnant, or take other medication. Patch test first.";

export const NUTRITION_NOTICE =
  "Consult a doctor or dietitian before changing diet or taking a supplement, especially with a medical condition, pregnancy, or very low calories.";

export type ConcernRemedy = {
  type: ConcernType;
  natural: string[];
  chemical: string[];
  habits: string[];
  am: string;
  pm: string;
  expectedTimeline: string;
  cautions: string[];
};

const BASE_HABITS = [
  "Sleep 7-9 hours and keep a consistent bedtime.",
  "Drink water through the day instead of catching up at night.",
  "Change the pillowcase twice a week.",
  "Do not pick, scrub, or squeeze the area.",
];

export const REMEDY_LIBRARY: Record<ConcernType, ConcernRemedy> = {
  acne: {
    type: "acne",
    natural: [
      "Raw honey as a thin 10-minute mask, then rinse.",
      "Diluted tea tree on a cotton bud, only on spots.",
      "Aloe vera gel as a light layer after cleansing.",
    ],
    chemical: [
      "Salicylic acid 2% on oily, clogged areas.",
      "Benzoyl peroxide 2.5% as a thin spot layer.",
      "Adapalene 0.1% at night. It is OTC in some countries.",
      "Niacinamide 5-10% in the morning. Example: Minimalist niacinamide 10%.",
      "Salicylic acid 2% example: Minimalist salicylic acid 2%.",
    ],
    habits: BASE_HABITS,
    am: "Gentle cleanser, niacinamide, light moisturizer, SPF 50.",
    pm: "Gentle cleanser, salicylic acid or adapalene, moisturizer.",
    expectedTimeline: "Visible change in 4-8 weeks",
    cautions: [
      "Patch test new products on the jaw for 24 hours.",
      "Do not layer benzoyl peroxide and adapalene in the same step.",
      "See a dermatologist for severe, painful, or cystic acne.",
    ],
  },
  dark_spots: {
    type: "dark_spots",
    natural: [
      "Aloe vera gel on clean skin.",
      "Rose water as a light toner.",
      "Vitamin-C rich kitchen care is optional; sunscreen does more.",
    ],
    chemical: [
      "Vitamin C serum in the morning.",
      "Alpha arbutin on marks.",
      "Niacinamide 5-10%.",
      "Azelaic acid if the skin tolerates it.",
      "SPF 50 every morning, even indoors near windows.",
    ],
    habits: [
      ...BASE_HABITS,
      "Do not pick healing spots. Marks last longer after picking.",
    ],
    am: "Cleanser, vitamin C or niacinamide, moisturizer, SPF 50.",
    pm: "Cleanser, alpha arbutin or azelaic acid, moisturizer.",
    expectedTimeline: "Visible change in 6-8 weeks",
    cautions: [
      "Patch test acids and vitamin C.",
      "Do not combine strong acids with a retinoid on the same night at first.",
      "See a dermatologist if spots change shape, bleed, or spread quickly.",
    ],
  },
  acne_scars: {
    type: "acne_scars",
    natural: [
      "Aloe vera gel to keep the skin comfortable.",
      "Rose water if the skin feels tight.",
    ],
    chemical: [
      "Niacinamide 5-10%.",
      "Azelaic acid.",
      "Adapalene 0.1% at night. It is OTC in some countries.",
      "SPF 50 so marks do not darken.",
    ],
    habits: BASE_HABITS,
    am: "Cleanser, niacinamide, moisturizer, SPF 50.",
    pm: "Cleanser, adapalene two or three nights a week, moisturizer.",
    expectedTimeline: "Texture change in 8-12 weeks",
    cautions: [
      "Patch test retinoids and start slowly.",
      "Do not pick at scars or use harsh scrubs.",
      "See a dermatologist for deep or widespread scarring.",
    ],
  },
  dark_circles: {
    type: "dark_circles",
    natural: [
      "Chilled cucumber slices for 5 minutes.",
      "Cold green tea bags, squeezed and rested on closed eyes.",
      "A little almond oil tapped under the eyes at night.",
    ],
    chemical: [
      "Caffeine eye serum in the morning.",
      "A gentle ceramide moisturizer around the eyes.",
      "SPF 50, kept off the lash line.",
    ],
    habits: [
      "Sleep 7-9 hours.",
      "Raise the pillow slightly if mornings look puffy.",
      "Limit late salty meals.",
    ],
    am: "Cool compress, caffeine eye serum, moisturizer, SPF.",
    pm: "Gentle cleanse, light eye moisturizer, optional almond oil.",
    expectedTimeline: "Visible change in 3-6 weeks",
    cautions: [
      "Patch test oils near the eyes and keep them out of the eye.",
      "Stop if the eye area stings or swells.",
      "See a doctor for sudden swelling or pain.",
    ],
  },
  under_eye_puffiness: {
    type: "under_eye_puffiness",
    natural: [
      "Cold green tea bags for 5 minutes.",
      "Chilled cucumber slices.",
      "A cool spoon compress after washing the face.",
    ],
    chemical: [
      "Caffeine eye serum.",
      "Ceramide moisturizer if the skin is dry.",
    ],
    habits: [
      "Sleep on a slightly higher pillow.",
      "Keep evening sodium modest.",
      "Drink water earlier in the day.",
    ],
    am: "Cool compress, caffeine eye serum, light moisturizer.",
    pm: "Gentle cleanse, no heavy cream piled under the eyes.",
    expectedTimeline: "Visible change in 1-3 weeks",
    cautions: [
      "Do not rub the under-eye area.",
      "See a doctor for sudden one-sided swelling.",
    ],
  },
  oily_skin: {
    type: "oily_skin",
    natural: [
      "Multani mitti mask once or twice a week, not every day.",
      "Rose water after cleansing.",
      "Aloe vera gel instead of a heavy cream.",
    ],
    chemical: [
      "Niacinamide 5-10%.",
      "Salicylic acid 2% two or three nights a week.",
      "Oil-free ceramide moisturizer.",
      "SPF 50 gel or fluid.",
    ],
    habits: [
      "Wash twice a day, not more.",
      "Blot oil. Do not keep washing it off.",
      ...BASE_HABITS.slice(2),
    ],
    am: "Gel cleanser, niacinamide, light moisturizer, SPF 50.",
    pm: "Gel cleanser, salicylic acid on oily zones, light moisturizer.",
    expectedTimeline: "Visible change in 2-4 weeks",
    cautions: [
      "Over-washing can make oil worse.",
      "Patch test salicylic acid.",
      "Do not combine several acids on the same night.",
    ],
  },
  dry_skin: {
    type: "dry_skin",
    natural: [
      "Aloe vera gel under moisturizer.",
      "A few drops of almond oil on damp skin.",
      "Raw honey mask for 10 minutes, then rinse.",
    ],
    chemical: [
      "Ceramide moisturizer morning and night.",
      "A gentle non-foaming cleanser.",
      "SPF 50 cream.",
    ],
    habits: [
      "Use lukewarm water, not hot.",
      "Moisturize while the skin is still damp.",
      "Keep indoor air from getting too dry if you can.",
    ],
    am: "Cream cleanser, ceramide moisturizer, SPF 50.",
    pm: "Cream cleanser, richer moisturizer, optional almond oil.",
    expectedTimeline: "Visible change in 1-3 weeks",
    cautions: [
      "Patch test oils.",
      "Pause acids if the skin stings or flakes more.",
      "See a dermatologist if cracks or rash persist.",
    ],
  },
  redness: {
    type: "redness",
    natural: [
      "Aloe vera gel.",
      "Rose water.",
      "A cool compress, not ice directly on skin.",
    ],
    chemical: [
      "Azelaic acid if tolerated.",
      "Niacinamide 5%.",
      "Ceramide moisturizer.",
      "SPF 50.",
    ],
    habits: [
      "Skip scrubs and hot water.",
      "Keep the routine short while the skin is reactive.",
      ...BASE_HABITS.slice(0, 2),
    ],
    am: "Gentle cleanser, niacinamide, ceramide moisturizer, SPF 50.",
    pm: "Gentle cleanser, azelaic acid if calm, moisturizer.",
    expectedTimeline: "Visible change in 3-6 weeks",
    cautions: [
      "Patch test and introduce one product at a time.",
      "Do not combine multiple acids while the skin is red.",
      "See a dermatologist if redness is painful, spreading, or sudden.",
    ],
  },
  uneven_tone: {
    type: "uneven_tone",
    natural: [
      "Aloe vera gel.",
      "Rose water.",
    ],
    chemical: [
      "Vitamin C in the morning.",
      "Niacinamide 5-10%.",
      "Alpha arbutin.",
      "SPF 50 every day.",
    ],
    habits: [
      "Wear sunscreen daily.",
      "Do not pick at spots.",
      ...BASE_HABITS.slice(0, 2),
    ],
    am: "Cleanser, vitamin C, moisturizer, SPF 50.",
    pm: "Cleanser, niacinamide or alpha arbutin, moisturizer.",
    expectedTimeline: "Visible change in 6-8 weeks",
    cautions: [
      "Patch test brightening products.",
      "Sunscreen matters more than any single serum.",
      "See a dermatologist for sudden patches of color change.",
    ],
  },
  blackheads: {
    type: "blackheads",
    natural: [
      "Multani mitti mask once a week.",
      "A warm cloth compress before cleansing, without squeezing.",
    ],
    chemical: [
      "Salicylic acid 2%.",
      "Niacinamide 5-10%.",
      "Light moisturizer and SPF 50.",
    ],
    habits: [
      "Do not squeeze blackheads.",
      "Cleanse after sweating.",
      "Change pillowcases twice a week.",
    ],
    am: "Gel cleanser, niacinamide, light moisturizer, SPF 50.",
    pm: "Gel cleanser, salicylic acid on the nose and chin, moisturizer.",
    expectedTimeline: "Visible change in 4-6 weeks",
    cautions: [
      "Patch test salicylic acid.",
      "Pore strips can irritate. Use them rarely, if at all.",
      "See a dermatologist if the nose stays inflamed.",
    ],
  },
  thin_eyebrows: {
    type: "thin_eyebrows",
    natural: [
      "Castor oil brushed lightly on brows at night.",
      "Keep the brow hairs conditioned, not stripped.",
    ],
    chemical: [
      "A gentle brow serum is optional.",
      "Do not use minoxidil on brows unless a doctor says so.",
    ],
    habits: [
      "Stop over-plucking.",
      "Brush brows up and out.",
      "Give trimmed hairs a few weeks to fill in.",
    ],
    am: "Brush brows into place. Skip heavy oils before the day.",
    pm: "A thin layer of castor oil on clean brows.",
    expectedTimeline: "Visible change in 6-8 weeks",
    cautions: [
      "Patch test castor oil and keep it out of the eyes.",
      "See a doctor for sudden patchy brow loss.",
    ],
  },
  uneven_eyebrows: {
    type: "uneven_eyebrows",
    natural: [
      "Brush both brows and compare in even light.",
      "Castor oil on sparse areas only.",
    ],
    chemical: [
      "Tint or pencil can even the look while hair grows.",
    ],
    habits: [
      "Pluck or trim one brow, then match the other.",
      "Take a front photo once a week instead of checking all day.",
    ],
    am: "Brush and fill only the sparse side.",
    pm: "Castor oil on the thinner brow.",
    expectedTimeline: "Visible change in 4-8 weeks",
    cautions: [
      "Do not chase perfect symmetry by over-plucking.",
      "See a doctor for sudden loss on one side.",
    ],
  },
  hairline_thinning: {
    type: "hairline_thinning",
    natural: [
      "Rosemary oil diluted in a carrier oil, massaged into the scalp.",
      "Gentle scalp massage for 4 minutes.",
      "Onion juice is a traditional option. Rinse well; the smell lingers.",
    ],
    chemical: [
      "Minoxidil 5%. Consult a doctor first.",
      "A gentle shampoo that does not leave the scalp tight.",
    ],
    habits: [
      "Avoid tight styles that pull the hairline.",
      "Eat regular meals with enough protein.",
      "Take weekly photos in the same light.",
    ],
    am: "Gentle cleanse if needed. Keep styles loose at the hairline.",
    pm: "Scalp massage. Rosemary oil two or three nights a week.",
    expectedTimeline: "Visible change in 8-12 weeks",
    cautions: [
      "Patch test rosemary oil.",
      "Consult a doctor before minoxidil, especially with other conditions.",
      "See a doctor for sudden or patchy hair loss.",
    ],
  },
  dry_frizzy_hair: {
    type: "dry_frizzy_hair",
    natural: [
      "Coconut oil as a pre-wash mask on mid-lengths and ends.",
      "Aloe vera gel mixed with a little water as a light leave-in.",
    ],
    chemical: [
      "A moisturizing conditioner.",
      "A light leave-in or serum on the ends.",
    ],
    habits: [
      "Wash with lukewarm water.",
      "Detangle on wet, conditioned hair.",
      "Sleep on a smooth pillowcase.",
    ],
    am: "A drop of serum on dry ends. Avoid brushing dry frizz hard.",
    pm: "Conditioner on wash nights. Loose braid or bonnet if useful.",
    expectedTimeline: "Visible change in 2-4 weeks",
    cautions: [
      "Keep oils off an oily scalp if the roots get flat.",
      "Patch test coconut oil if the scalp is sensitive.",
    ],
  },
  dandruff_signs: {
    type: "dandruff_signs",
    natural: [
      "Neem rinse or diluted neem oil on the scalp, then wash.",
      "Aloe vera gel on an itchy scalp.",
    ],
    chemical: [
      "Ketoconazole shampoo, left on for 3-5 minutes.",
      "Use it two or three times a week, then less often.",
    ],
    habits: [
      "Do not scratch flakes off with nails.",
      "Rinse shampoo fully.",
      "Wash hats and pillowcases regularly.",
    ],
    am: "If flakes are visible, a short ketoconazole wash, then rinse.",
    pm: "On other nights, a gentle shampoo or just water.",
    expectedTimeline: "Visible change in 2-4 weeks",
    cautions: [
      "Patch test neem.",
      "Stop ketoconazole if the scalp burns and see a doctor.",
      "See a doctor if flaking is severe, painful, or spreading.",
    ],
  },
};

export function remedyFor(type: ConcernType): ConcernRemedy {
  return REMEDY_LIBRARY[type];
}

export function remedyLibraryComplete(): boolean {
  return CONCERN_TYPES.every((type) => {
    const remedy = REMEDY_LIBRARY[type];
    return Boolean(
      remedy &&
        remedy.natural.length > 0 &&
        remedy.chemical.length > 0 &&
        remedy.habits.length > 0 &&
        remedy.am &&
        remedy.pm &&
        remedy.expectedTimeline &&
        remedy.cautions.length > 0,
    );
  });
}

export { CONCERN_DISCLAIMER };
