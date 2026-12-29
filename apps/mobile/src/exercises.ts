export type ExerciseId =
  | "mewing"
  | "chin-tucks"
  | "jaw-clench-release"
  | "tongue-press"
  | "neck-curls"
  | "fish-face"
  | "cheek-puff"
  | "eye-focus"
  | "wall-posture"
  | "lymphatic-depuff";

export type Exercise = {
  id: ExerciseId;
  title: string;
  area: "jawline" | "neck" | "eyes" | "posture" | "face";
  icon: string;
  seconds: number;
  reps: string;
  steps: string[];
  mistakes: string[];
};

export const EXERCISES: Exercise[] = [
  {
    id: "mewing",
    title: "Mewing",
    area: "jawline",
    icon: "smile",
    seconds: 60,
    reps: "Hold 60s",
    steps: [
      "Close the lips and rest the whole tongue on the palate.",
      "Keep the teeth lightly together, not clenched.",
      "Breathe through the nose and hold.",
    ],
    mistakes: ["Pressing only the tongue tip.", "Clenching the jaw."],
  },
  {
    id: "chin-tucks",
    title: "Chin tucks",
    area: "neck",
    icon: "chevrons-left",
    seconds: 60,
    reps: "8 slow reps",
    steps: [
      "Sit tall and look straight ahead.",
      "Glide the chin straight back, as if making a gentle double chin.",
      "Hold two seconds, then release.",
    ],
    mistakes: ["Tilting the head down.", "Jutting the chin forward."],
  },
  {
    id: "jaw-clench-release",
    title: "Jaw clench and release",
    area: "jawline",
    icon: "minimize-2",
    seconds: 45,
    reps: "10 reps",
    steps: [
      "Gently close the teeth.",
      "Hold for two seconds without straining.",
      "Release fully and let the jaw hang soft.",
    ],
    mistakes: ["Biting hard.", "Holding the breath."],
  },
  {
    id: "tongue-press",
    title: "Tongue press",
    area: "jawline",
    icon: "arrow-up",
    seconds: 40,
    reps: "8 reps",
    steps: [
      "Place the tongue on the roof of the mouth.",
      "Press upward for three seconds.",
      "Relax and repeat.",
    ],
    mistakes: ["Pushing the tongue into the teeth.", "Tensing the neck."],
  },
  {
    id: "neck-curls",
    title: "Neck curls",
    area: "neck",
    icon: "rotate-ccw",
    seconds: 50,
    reps: "8 reps",
    steps: [
      "Lie back or sit tall.",
      "Nod the chin toward the chest in a small curl.",
      "Return slowly without dropping the head back.",
    ],
    mistakes: ["Using momentum.", "Curling too far."],
  },
  {
    id: "fish-face",
    title: "Fish face",
    area: "face",
    icon: "circle",
    seconds: 40,
    reps: "6 holds",
    steps: [
      "Suck the cheeks in gently.",
      "Pucker the lips and hold for five seconds.",
      "Release and relax the face.",
    ],
    mistakes: ["Straining the eyes.", "Holding the breath."],
  },
  {
    id: "cheek-puff",
    title: "Cheek puff",
    area: "face",
    icon: "wind",
    seconds: 40,
    reps: "8 reps",
    steps: [
      "Close the lips and fill the cheeks with air.",
      "Move the air from side to side.",
      "Release slowly.",
    ],
    mistakes: ["Puffing too hard.", "Letting air escape early."],
  },
  {
    id: "eye-focus",
    title: "Eye focus",
    area: "eyes",
    icon: "eye",
    seconds: 45,
    reps: "6 switches",
    steps: [
      "Hold a thumb about 20 cm from the face.",
      "Focus on the thumb, then on something far away.",
      "Switch slowly without squinting.",
    ],
    mistakes: ["Squinting.", "Moving the head instead of the eyes."],
  },
  {
    id: "wall-posture",
    title: "Wall posture",
    area: "posture",
    icon: "align-center",
    seconds: 90,
    reps: "Hold 90s",
    steps: [
      "Stand with heels, hips, shoulders, and head on the wall.",
      "Keep the ribs down and the neck long.",
      "Breathe slowly for the full hold.",
    ],
    mistakes: ["Arching the lower back.", "Pushing the chin forward."],
  },
  {
    id: "lymphatic-depuff",
    title: "Lymphatic de-puff",
    area: "face",
    icon: "droplet",
    seconds: 120,
    reps: "2 min",
    steps: [
      "Use clean hands and light pressure.",
      "Stroke from the center of the face out toward the ears.",
      "Finish with slow strokes down the neck.",
    ],
    mistakes: ["Pressing hard.", "Dragging dry skin."],
  },
];

export function exerciseById(id: string): Exercise | undefined {
  return EXERCISES.find((item) => item.id === id);
}
