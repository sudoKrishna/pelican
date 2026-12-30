/* eslint-disable react-hooks/immutability -- Expo VideoPlayer is an imperative native player; its settings are changed in effects and event handlers. */
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useEvent } from "expo";
import { useVideoPlayer, VideoView, type VideoSource } from "expo-video";
import { EXERCISE_VIDEOS } from "../exerciseVideos";
import type { Exercise } from "../exercises";
import { editorial } from "../theme";
import { ExerciseAnimation } from "./ExerciseAnimation";

export function ExerciseDemo({
  exercise,
  elapsed,
  running,
  started,
  onToggle,
}: {
  exercise: Exercise;
  elapsed: number;
  running: boolean;
  started: boolean;
  onToggle: () => void;
}) {
  const source = EXERCISE_VIDEOS[exercise.id];
  return (
    <View style={styles.wrap}>
      {source ? (
        <Clip
          key={exercise.id}
          source={source}
          running={running}
          elapsed={elapsed}
          started={started}
          onToggle={onToggle}
        />
      ) : (
        <ExerciseAnimation
          key={exercise.id}
          id={exercise.id}
          session={{ running, started, onToggle }}
        />
      )}
    </View>
  );
}

function Clip({
  source,
  running,
  elapsed,
  started,
  onToggle,
}: {
  source: VideoSource;
  running: boolean;
  elapsed: number;
  started: boolean;
  onToggle: () => void;
}) {
  const [slow, setSlow] = useState(false);
  const player = useVideoPlayer(source, (instance) => {
    instance.loop = true;
    instance.muted = true;
  });
  const { status } = useEvent(player, "statusChange", {
    status: player.status,
  });
  const { isPlaying } = useEvent(player, "playingChange", {
    isPlaying: player.playing,
  });
  useEffect(() => {
    if (running) player.play();
    else player.pause();
  }, [player, running]);
  useEffect(() => {
    player.playbackRate = slow ? 0.5 : 1;
  }, [player, slow]);
  useEffect(() => {
    if (!running && elapsed === 0) player.currentTime = 0;
  }, [player, elapsed, running]);
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state !== "active") player.pause();
    });
    return () => subscription.remove();
  }, [player]);
  return (
    <View style={styles.wrap}>
      <View style={styles.stage}>
        <VideoView
          player={player}
          style={styles.video}
          nativeControls={false}
          contentFit="contain"
        />
        {status === "loading" ? (
          <View style={styles.overlay}>
            <ActivityIndicator color="#FFFFFF" />
            <Text style={styles.overlayLabel}>Loading demonstration…</Text>
          </View>
        ) : null}
        {status === "error" ? (
          <View style={styles.overlay}>
            <Text style={styles.overlayLabel}>
              Video could not load. Follow the steps below.
            </Text>
          </View>
        ) : null}
      </View>
      <View style={styles.controls}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            isPlaying ? "Pause demonstration" : "Play demonstration"
          }
          disabled={status === "error"}
          style={styles.chip}
          onPress={() => {
            if (started) onToggle();
            else if (isPlaying) player.pause();
            else player.play();
          }}
        >
          <Text style={styles.chipLabel}>
            {isPlaying ? "Pause video" : "Watch demo"}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: slow }}
          style={styles.chip}
          onPress={() => setSlow((value) => !value)}
        >
          <Text style={styles.chipLabel}>
            {slow ? "0.5× Slow" : "1× Normal"}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          style={styles.chip}
          onPress={() => player.replay()}
        >
          <Text style={styles.chipLabel}>Replay</Text>
        </Pressable>
      </View>
      <Text style={styles.note}>
        Loops automatically while playing. Preview at your own pace; the session
        timer is separate.
      </Text>
    </View>
  );
}
const styles = StyleSheet.create({
  wrap: { gap: 10 },
  stage: {
    width: "100%",
    aspectRatio: 3 / 4,
    borderRadius: 20,
    overflow: "hidden",
    backgroundColor: "#191919",
  },
  video: { width: "100%", height: "100%" },
  overlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
    gap: 12,
    backgroundColor: "#191919DD",
  },
  overlayLabel: { color: "#FFFFFF", textAlign: "center", fontSize: 14 },
  controls: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    minHeight: 44,
    justifyContent: "center",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: editorial.hairline,
    paddingHorizontal: 14,
  },
  chipLabel: { fontSize: 13, color: editorial.ink, fontWeight: "500" },
  note: { fontSize: 12, lineHeight: 18, color: editorial.subtitle },
});
