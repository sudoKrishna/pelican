# Exercise movement guides

All ten exercises now have original looping 2D human illustrations in
`src/components/ExerciseAnimation.tsx` and `ExerciseIllustration.tsx`. They run
offline, with phase cues, pause/play, slow motion, replay and manual pose
stepping when reduced motion is enabled. The player now preserves the current
pose and speed across session pause/resume, smoothly transfers cheek movement,
and lifts/resets hands between massage cycles. Face-only guides include a
close-up control. Static holds remain in position until reset. Tongue actions use labeled schematic
cutaways. The exercise list is unchanged.

Optional MP4 sources in `src/exerciseVideos.ts` can replace an illustration when
a reviewed clip is available. No generated MP4s are bundled.

## Optional video production brief

`EXERCISE_VIDEO_BRIEFS` in `src/exerciseVideos.ts` contains a complete generation
prompt for each existing exercise, using its current instructions and mistakes.
Use `assets/routine/human-front.png` and `human-side.png` as identity references.
The wall-posture clip needs a newly composed full-body shot; do not animate a
headshot as a substitute. Clips must be silent, without music or other audio.

Expected files:

- mewing.mp4
- chin-tucks.mp4
- jaw-clench-release.mp4
- tongue-press.mp4
- neck-curls.mp4
- fish-face.mp4
- cheek-puff.mp4
- eye-focus.mp4
- wall-posture.mp4
- lymphatic-depuff.mp4

Before connecting a generated clip, inspect the entire movement against its
exercise instructions. Check the start, action, hold and return; hands and neck
must remain anatomically coherent. Mewing and tongue press cannot demonstrate
internal tongue position with a closed-mouth portrait: keep the written cue
visible, and do not label external stillness as proof of the internal movement.
Have the movement instruction reviewed by a qualified exercise professional
before presenting synthetic demonstrations as instructions users should copy.

## Integration

After adding an actual reviewed MP4, statically import it into
`src/exerciseVideos.ts` and assign the corresponding slot. For example:

```ts
import chinTucks from "../assets/exercises/chin-tucks.mp4";
// In EXERCISE_VIDEOS:
"chin-tucks": chinTucks,
```

Static imports allow Metro to bundle the videos for offline use. Do not add
imports for files that do not exist. Remote HTTPS VideoSource objects can also
be assigned when hosted clips are available.

## Playback

The player preserves the whole frame, loops, offers pause/play, half-speed and
replay, shows loading/failure states, and follows session start/pause. Users can
preview independently without starting the timer. Backgrounding the app pauses
both the session and video. Finishing a session enables Repeat session.

The exercise screen keeps a monotonic countdown and start/pause control in a fixed footer. Numbered steps, common mistakes and a completion card accompany the guide.
