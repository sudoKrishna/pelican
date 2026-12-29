/* eslint-disable react-hooks/immutability -- Reanimated shared values are updated from effects. */
import { useEffect, useMemo, useState } from "react";
import { PanResponder, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedProps,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  Line,
  LinearGradient,
  Path,
  Stop,
} from "react-native-svg";
import { useVideoPlayer, VideoView } from "expo-video";
import { EXERCISE_VIDEOS } from "../exerciseVideos";
import type { Exercise, ExerciseId } from "../exercises";
import { editorial } from "../theme";

const AnimatedG = Animated.createAnimatedComponent(G);
const AnimatedEllipse = Animated.createAnimatedComponent(Ellipse);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedPath = Animated.createAnimatedComponent(Path);

type ViewMode = "front" | "side";

const BOTH_VIEWS: ExerciseId[] = ["jaw-clench-release", "neck-curls", "cheek-puff"];

function defaultView(id: ExerciseId): ViewMode {
  if (
    id === "chin-tucks" ||
    id === "mewing" ||
    id === "neck-curls" ||
    id === "wall-posture"
  ) {
    return "side";
  }
  return "front";
}

function targetReps(exercise: Exercise): number {
  const match = exercise.reps.match(/(\d+)/);
  return match ? Number(match[1]) : 1;
}

export function ExerciseDemo({
  exercise,
  elapsed,
  running,
}: {
  exercise: Exercise;
  elapsed: number;
  running: boolean;
}) {
  const source = EXERCISE_VIDEOS[exercise.id];
  const [slow, setSlow] = useState(false);
  const [view, setView] = useState<ViewMode>(defaultView(exercise.id));
  const canFlip = BOTH_VIEWS.includes(exercise.id);
  const reps = targetReps(exercise);
  const currentRep = Math.min(
    reps,
    Math.max(1, Math.ceil((elapsed / Math.max(1, exercise.seconds)) * reps) || 1),
  );

  const responder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gesture) => canFlip && Math.abs(gesture.dx) > 12,
        onPanResponderRelease: (_, gesture) => {
          if (!canFlip || Math.abs(gesture.dx) < 24) {
            return;
          }
          setView((current) => (current === "front" ? "side" : "front"));
        },
      }),
    [canFlip],
  );

  if (source) {
    return <Clip source={source} />;
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.stage} {...responder.panHandlers}>
        <Figure exercise={exercise} view={view} slow={slow} running={running} />
      </View>
      <View style={styles.controls}>
        <Text style={styles.rep}>
          Rep {running || elapsed > 0 ? currentRep : 0}/{reps}
        </Text>
        <Pressable style={styles.chip} onPress={() => setSlow((value) => !value)}>
          <Text style={styles.chipLabel}>{slow ? "Slow" : "Normal"}</Text>
        </Pressable>
        {canFlip ? <Text style={styles.hint}>Drag to turn</Text> : null}
      </View>
    </View>
  );
}

function Clip({ source }: { source: number }) {
  const player = useVideoPlayer(source, (instance) => {
    instance.loop = true;
    instance.muted = true;
    instance.play();
  });
  return (
    <VideoView player={player} style={styles.video} nativeControls={false} contentFit="cover" />
  );
}

function Figure({
  exercise,
  view,
  slow,
  running,
}: {
  exercise: Exercise;
  view: ViewMode;
  slow: boolean;
  running: boolean;
}) {
  const progress = useSharedValue(0);

  useEffect(() => {
    const duration = (slow ? 2400 : 1400);
    if (!running) {
      progress.value = withTiming(0, { duration: 280 });
      return;
    }
    progress.value = 0;
    progress.value = withRepeat(
      withTiming(1, { duration, easing: Easing.inOut(Easing.quad) }),
      -1,
      true,
    );
  }, [progress, running, slow]);

  if (exercise.id === "wall-posture") {
    return <WallFigure progress={progress} />;
  }

  return (
    <Svg width={260} height={240} viewBox="0 0 260 240">
      <Defs>
        <LinearGradient id="clay" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#F4F1EE" />
          <Stop offset="0.55" stopColor="#D9D3CE" />
          <Stop offset="1" stopColor="#B7B0AA" />
        </LinearGradient>
      </Defs>
      {view === "side" ? (
        <SideHead id={exercise.id} progress={progress} />
      ) : (
        <FrontHead id={exercise.id} progress={progress} />
      )}
    </Svg>
  );
}

function SideHead({
  id,
  progress,
}: {
  id: ExerciseId;
  progress: { value: number };
}) {
  const headProps = useAnimatedProps(() => {
    const tuck = id === "chin-tucks" ? progress.value * 22 : 0;
    const curl = id === "neck-curls" ? progress.value * 18 : 0;
    return {
      transform: `translate(${-tuck} ${curl})`,
    };
  });
  const tongueProps = useAnimatedProps(() => ({
    cy: 132 - (id === "mewing" ? progress.value * 16 : 0),
  }));
  const masseterProps = useAnimatedProps(() => ({
    opacity: id === "jaw-clench-release" ? 0.25 + progress.value * 0.7 : 0,
    rx: 10 + (id === "jaw-clench-release" ? progress.value * 4 : 0),
  }));

  return (
    <G>
      <Path d="M118 188 C118 150, 150 128, 150 128" stroke="#C8C2BC" strokeWidth="16" fill="none" />
      <AnimatedG animatedProps={headProps}>
        <Path
          d="M92 78 C92 42, 168 36, 176 78 C184 118, 168 150, 132 156 C104 160, 88 132, 92 78 Z"
          fill="url(#clay)"
        />
        <Circle cx="148" cy="96" r="4" fill="#2A2A2A" />
        <Path d="M168 112 C176 118, 176 126, 168 130" stroke="#8E8782" strokeWidth="2" fill="none" />
        <AnimatedEllipse
          animatedProps={masseterProps}
          cx="138"
          cy="128"
          ry="8"
          fill={editorial.peach}
        />
        {id === "mewing" ? (
          <>
            <Path d="M118 108 L162 104" stroke="#8E8782" strokeWidth="2" />
            <AnimatedEllipse animatedProps={tongueProps} cx="140" cy="132" rx="16" ry="6" fill={editorial.peach} />
          </>
        ) : null}
        {id === "chin-tucks" ? (
          <Line x1="70" y1="96" x2="188" y2="96" stroke={editorial.peach} strokeWidth="1.5" />
        ) : null}
      </AnimatedG>
    </G>
  );
}

function FrontHead({
  id,
  progress,
}: {
  id: ExerciseId;
  progress: { value: number };
}) {
  const cheekProps = useAnimatedProps(() => ({
    rx: id === "cheek-puff" ? 16 + progress.value * 10 : id === "fish-face" ? 16 - progress.value * 6 : 16,
  }));
  const lipProps = useAnimatedProps(() => ({
    ry: id === "fish-face" ? 4 + progress.value * 5 : 4,
    rx: id === "tongue-press" ? 10 : 14,
  }));
  const pupilProps = useAnimatedProps(() => ({
    cx: id === "eye-focus" ? 108 + progress.value * 6 : 108,
  }));
  const pupilRightProps = useAnimatedProps(() => ({
    cx: id === "eye-focus" ? 152 - progress.value * 6 : 152,
  }));
  const masseterProps = useAnimatedProps(() => ({
    opacity: id === "jaw-clench-release" ? 0.2 + progress.value * 0.75 : 0,
  }));
  const arrowProps = useAnimatedProps(() => ({
    opacity: id === "lymphatic-depuff" ? 0.35 + progress.value * 0.65 : 0,
    transform: `translate(${id === "lymphatic-depuff" ? progress.value * 18 : 0} 0)`,
  }));

  return (
    <G>
      <Ellipse cx="130" cy="118" rx="62" ry="74" fill="url(#clay)" />
      <Ellipse cx="68" cy="122" rx="12" ry="18" fill="#C8C2BC" />
      <Ellipse cx="192" cy="122" rx="12" ry="18" fill="#C8C2BC" />
      <Circle cx="108" cy="108" r="8" fill="#F7F7F7" />
      <Circle cx="152" cy="108" r="8" fill="#F7F7F7" />
      <AnimatedCircle animatedProps={pupilProps} cy="108" r="3.5" fill="#222" />
      <AnimatedCircle animatedProps={pupilRightProps} cy="108" r="3.5" fill="#222" />
      <AnimatedEllipse animatedProps={cheekProps} cx="98" cy="136" ry="12" fill="#E7DDD6" />
      <AnimatedEllipse animatedProps={cheekProps} cx="162" cy="136" ry="12" fill="#E7DDD6" />
      <AnimatedEllipse
        animatedProps={masseterProps}
        cx="96"
        cy="150"
        rx="12"
        ry="10"
        fill={editorial.peach}
      />
      <AnimatedEllipse
        animatedProps={masseterProps}
        cx="164"
        cy="150"
        rx="12"
        ry="10"
        fill={editorial.peach}
      />
      <AnimatedEllipse animatedProps={lipProps} cx="130" cy="158" fill="#C4A090" />
      {id === "lymphatic-depuff" ? (
        <AnimatedPath
          animatedProps={arrowProps}
          d="M130 128 C112 128, 96 136, 84 150"
          stroke={editorial.peach}
          strokeWidth="3"
          fill="none"
        />
      ) : null}
      {id === "tongue-press" ? (
        <Ellipse cx="130" cy="150" rx="12" ry="5" fill={editorial.peach} opacity={0.8} />
      ) : null}
    </G>
  );
}

function WallFigure({ progress }: { progress: { value: number } }) {
  const bodyProps = useAnimatedProps(() => ({
    transform: `translate(${progress.value * 2} 0)`,
  }));
  return (
    <Svg width={260} height={240} viewBox="0 0 260 240">
      <Line x1="188" y1="16" x2="188" y2="224" stroke="#111" strokeWidth="3" />
      <AnimatedG animatedProps={bodyProps}>
        <Circle cx="150" cy="48" r="18" fill="#D9D3CE" />
        <Path d="M150 66 L150 140" stroke="#C8C2BC" strokeWidth="14" />
        <Path d="M150 92 L118 124" stroke="#C8C2BC" strokeWidth="8" />
        <Path d="M150 140 L132 196" stroke="#C8C2BC" strokeWidth="8" />
        <Path d="M150 140 L168 196" stroke="#C8C2BC" strokeWidth="8" />
        <Circle cx="150" cy="78" r="8" fill={editorial.peach} opacity={0.85} />
      </AnimatedG>
    </Svg>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  stage: {
    height: 250,
    borderRadius: 18,
    backgroundColor: editorial.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  video: { width: "100%", height: 220, borderRadius: 18, backgroundColor: editorial.surface },
  controls: { flexDirection: "row", alignItems: "center", gap: 10 },
  rep: { flex: 1, fontSize: 14, fontWeight: "500", color: editorial.ink },
  chip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: editorial.hairline,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  chipLabel: { fontSize: 13, color: editorial.ink, fontWeight: "500" },
  hint: { fontSize: 12, color: editorial.muted },
});
