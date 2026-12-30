import type { VideoSource } from "expo-video";
import { EXERCISES, type ExerciseId } from "./exercises";

// Populate only with clips that have been generated and checked against the
// exercise steps. Local MP4 imports work offline; HTTPS VideoSources also work.
export const EXERCISE_VIDEOS: Record<ExerciseId, VideoSource | null> = {
  mewing: null,
  "chin-tucks": null,
  "jaw-clench-release": null,
  "tongue-press": null,
  "neck-curls": null,
  "fish-face": null,
  "cheek-puff": null,
  "eye-focus": null,
  "wall-posture": null,
  "lymphatic-depuff": null,
};

const SHOTS: Record<ExerciseId, string> = {
  mewing:
    "Side-profile head and shoulders. External posture only; tongue position cannot be seen through closed lips. Do not imply a visible jaw transformation.",
  "chin-tucks":
    "Strict side profile, head and upper torso fully in frame. Show the head gliding back and returning, with the torso still. Do not substitute a downward nod.",
  "jaw-clench-release":
    "Front three-quarter close-up with entire face visible. Show a subtle gentle close and relaxed release, with no exaggerated jaw expansion or teeth grinding.",
  "tongue-press":
    "Side-profile head and shoulders. External posture only. Do not fabricate visible tongue movement through closed lips; explain the internal action with app text.",
  "neck-curls":
    "Side-profile view of the seated demonstration, including head, neck and torso. Show a small controlled nod and return, without a dropped-back head.",
  "fish-face":
    "Front close-up of the entire face. Show gentle cheek draw-in and lip pucker, a hold, then a clear return to neutral. Keep the eyes relaxed.",
  "cheek-puff":
    "Front close-up of the entire face. Show cheeks gently filling, air moving from one side to the other, then releasing to neutral.",
  "eye-focus":
    "Three-quarter view including the face and the raised thumb. Show the near-thumb and distant gaze targets clearly. Head remains still; no dramatic eye crossing.",
  "wall-posture":
    "Full-body side view, including heels, hips, shoulders, head and the wall. Show the person positioning themselves at the wall and maintaining the posture with natural breathing.",
  "lymphatic-depuff":
    "Front three-quarter view including face, neck and both hands throughout. Show light outward strokes toward the ears followed by downward neck strokes. No missing fingers or forceful skin pulling.",
};

// Provider-neutral production brief, one independently reviewable clip per drill.
export const EXERCISE_VIDEO_BRIEFS = EXERCISES.map((exercise) => ({
  id: exercise.id,
  filename: `${exercise.id}.mp4`,
  title: exercise.title,
  prompt: [
    "Create a silent, realistic human exercise demonstration, not a talking avatar or a camera pan over a still image.",
    "Use the adult human in the supplied front/side reference images, charcoal shirt, ivory studio setting and fixed camera. Vertical 3:4 composition, 720p or better, 24–30fps.",
    SHOTS[exercise.id],
    `Demonstrate this sequence: ${exercise.steps.join(" Then: ")}`,
    `Avoid: ${exercise.mistakes.join(" ")}`,
    "Show one complete movement cycle, including the stated hold when applicable, with a neutral start and finish that can loop smoothly. For long static holds, show setup and a representative 8–12-second hold; the app manages the full session timer.",
    "No music, audio, baked-in captions, logos, jump cuts, speed ramps, anatomy distortion, or before-and-after claims. Keep all relevant body parts in frame.",
  ].join(" "),
}));
