import { useEffect, useMemo, useRef } from "react";
import { Animated, PanResponder, StyleSheet, View } from "react-native";
import Svg, { Ellipse, Path } from "react-native-svg";
import {
  REGION_ANCHORS,
  type FaceConcern,
} from "@pelican/shared";
import { useAnimatedValue } from "../motion";
import { editorial } from "../theme";

const SIZE = 280;

function severitySize(severity: FaceConcern["severity"]): number {
  if (severity === "severe") return 28;
  if (severity === "moderate") return 22;
  return 16;
}

export function ConcernFace({
  concerns,
  heal,
  selectedKey,
  onSelect,
}: {
  concerns: FaceConcern[];
  heal: number;
  selectedKey: string | null;
  onSelect: (concern: FaceConcern) => void;
}) {
  const rotateX = useAnimatedValue(0);
  const rotateY = useAnimatedValue(0);
  const scale = useAnimatedValue(1);
  const pinchStart = useRef(1);
  const scaleRef = useRef(1);
  const pulse = useAnimatedValue(0.4);

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.35, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  const responder = useMemo(
    () =>
      // PanResponder reads pinch refs inside touch handlers, not during render.
      // eslint-disable-next-line react-hooks/refs
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (event) => {
          if (event.nativeEvent.touches.length === 2) {
            pinchStart.current = scaleRef.current;
          }
        },
        onPanResponderMove: (event, gesture) => {
          const touches = event.nativeEvent.touches;
          if (touches.length === 2 && touches[0] && touches[1]) {
            const dx = touches[0].pageX - touches[1].pageX;
            const dy = touches[0].pageY - touches[1].pageY;
            const distance = Math.sqrt(dx * dx + dy * dy);
            const next = Math.max(0.85, Math.min(1.6, pinchStart.current * (distance / 160)));
            scaleRef.current = next;
            scale.setValue(next);
            return;
          }
          rotateY.setValue(Math.max(-28, Math.min(28, gesture.dx / 6)));
          rotateX.setValue(Math.max(-18, Math.min(18, -gesture.dy / 8)));
        },
        onPanResponderRelease: () => {
          Animated.spring(rotateX, {
            toValue: 0,
            friction: 7,
            tension: 120,
            useNativeDriver: true,
          }).start();
          Animated.spring(rotateY, {
            toValue: 0,
            friction: 7,
            tension: 120,
            useNativeDriver: true,
          }).start();
        },
      }),
    [rotateX, rotateY, scale],
  );

  function focus(concern: FaceConcern) {
    const anchor = REGION_ANCHORS[concern.region];
    Animated.spring(rotateY, {
      toValue: (0.5 - anchor.x) * 36,
      friction: 7,
      tension: 120,
      useNativeDriver: true,
    }).start();
    Animated.spring(rotateX, {
      toValue: (anchor.y - 0.45) * 24,
      friction: 7,
      tension: 120,
      useNativeDriver: true,
    }).start();
    onSelect(concern);
  }

  const rotateXDeg = rotateX.interpolate({
    inputRange: [-18, 18],
    outputRange: ["-18deg", "18deg"],
  });
  const rotateYDeg = rotateY.interpolate({
    inputRange: [-28, 28],
    outputRange: ["-28deg", "28deg"],
  });

  return (
    <View style={styles.stage} {...responder.panHandlers}>
      <Animated.View
        style={[
          styles.face,
          {
            transform: [
              { perspective: 800 },
              { rotateX: rotateXDeg },
              { rotateY: rotateYDeg },
              { scale },
            ],
          },
        ]}
      >
        <Svg width={SIZE} height={SIZE} viewBox="0 0 280 280">
          <Ellipse cx="140" cy="148" rx="78" ry="96" fill="#F3E6DC" />
          <Ellipse cx="62" cy="150" rx="14" ry="22" fill="#E7D3C6" />
          <Ellipse cx="218" cy="150" rx="14" ry="22" fill="#E7D3C6" />
          <Path
            d="M78 118 C96 78, 184 78, 202 118 C188 92, 92 92, 78 118 Z"
            fill="#E4D2C4"
          />
          <Ellipse cx="112" cy="132" rx="10" ry="6" fill="#2A2A2A" />
          <Ellipse cx="168" cy="132" rx="10" ry="6" fill="#2A2A2A" />
          <Path d="M140 142 C136 158, 136 168, 140 176" stroke="#C9B2A4" strokeWidth="2" fill="none" />
          <Path d="M118 198 C132 208, 148 208, 162 198" stroke="#C4A090" strokeWidth="2.5" fill="none" />
        </Svg>
        <View pointerEvents="box-none" style={styles.hotspots}>
          {concerns.map((concern) => {
            const anchor = concern.bbox
              ? { x: concern.bbox.x + concern.bbox.w / 2, y: concern.bbox.y + concern.bbox.h / 2 }
              : REGION_ANCHORS[concern.region];
            const size = severitySize(concern.severity) * (1 - heal * 0.55);
            const key = `${concern.type}:${concern.region}`;
            return (
              <Animated.View
                key={key}
                onStartShouldSetResponder={() => true}
                onResponderRelease={() => focus(concern)}
                style={[
                  styles.hotspot,
                  {
                    width: size,
                    height: size,
                    borderRadius: size / 2,
                    left: anchor.x * SIZE - size / 2,
                    top: anchor.y * SIZE - size / 2,
                    opacity: pulse,
                    borderWidth: selectedKey === key ? 2 : 0,
                    transform: [{ scale: 1 - heal * 0.35 }],
                  },
                ]}
              />
            );
          })}
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: {
    height: 320,
    alignItems: "center",
    justifyContent: "center",
  },
  face: {
    width: SIZE,
    height: SIZE,
  },
  hotspots: {
    ...StyleSheet.absoluteFill,
  },
  hotspot: {
    position: "absolute",
    backgroundColor: editorial.peach,
    borderColor: editorial.ink,
    shadowColor: editorial.peach,
    shadowOpacity: 0.8,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 0 },
  },
});
