import { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
  type ScrollViewInstance,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { kgToLbs, lbsToKg, type WeightUnit } from "@pelican/shared";
import { hapticSelection } from "../haptics";
import { useAnimatedValue } from "../motion";
import { editorial, onboarding } from "../theme";

const TICK = 7;
const FINE_STEP = 0.01;
const SETTLE_MS = 72;

export function snapGoalSpeed(
  kg: number,
  unit: WeightUnit,
  min: number,
  max: number,
): number {
  const display = unit === "lbs" ? kgToLbs(kg) : kg;
  const snappedDisplay = Math.round(display * 10) / 10;
  const snappedKg = unit === "lbs" ? lbsToKg(snappedDisplay) : snappedDisplay;
  return clamp(snappedKg, min, max);
}

export function GoalSpeedSlider({
  min,
  max,
  value,
  unit,
  onChange,
  onLiveChange,
  onDragStateChange,
}: {
  min: number;
  max: number;
  value: number;
  unit: WeightUnit;
  onChange: (value: number) => void;
  onLiveChange?: (value: number) => void;
  onDragStateChange?: (dragging: boolean) => void;
}) {
  const ref = useRef<ScrollViewInstance>(null);
  const interacting = useRef(false);
  const touching = useRef(false);
  const momentum = useRef(false);
  const ready = useRef(false);
  const settleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastOffset = useRef(0);
  const lastMajor = useRef<number | null>(null);
  const [width, setWidth] = useState(0);
  const [dragging, setDragging] = useState(false);
  const halo = useAnimatedValue(0);

  const ticks = useMemo(() => {
    const count = Math.round((max - min) / FINE_STEP);
    return Array.from({ length: count + 1 }, (_, index) =>
      Number((min + index * FINE_STEP).toFixed(2)),
    );
  }, [max, min]);

  const maxOffset = Math.max(0, (ticks.length - 1) * TICK);
  const sidePad = Math.max(0, width / 2 - TICK / 2);

  function offsetForKg(kg: number) {
    if (maxOffset <= 0 || max === min) {
      return 0;
    }
    const ratio = (clamp(kg, min, max) - min) / (max - min);
    return ratio * maxOffset;
  }

  function kgForOffset(offset: number) {
    if (maxOffset <= 0 || max === min) {
      return min;
    }
    const ratio = clamp(offset / maxOffset, 0, 1);
    return min + ratio * (max - min);
  }

  function majorMark(kg: number) {
    const display = unit === "lbs" ? kgToLbs(kg) : kg;
    return Math.round(display * 10) / 10;
  }

  function scrollToKg(kg: number, animated: boolean) {
    const x = offsetForKg(kg);
    lastOffset.current = x;
    ref.current?.scrollTo({ x, animated });
  }

  function setDragVisual(next: boolean) {
    setDragging(next);
    onDragStateChange?.(next);
    Animated.timing(halo, {
      toValue: next ? 1 : 0,
      duration: next ? 140 : 220,
      useNativeDriver: true,
    }).start();
  }

  function emitLive(kg: number) {
    const mark = majorMark(kg);
    if (lastMajor.current !== null && mark !== lastMajor.current) {
      void hapticSelection();
    }
    lastMajor.current = mark;
    onLiveChange?.(kg);
  }

  function clearSettleTimer() {
    if (settleTimer.current) {
      clearTimeout(settleTimer.current);
      settleTimer.current = null;
    }
  }

  function beginInteract() {
    interacting.current = true;
    momentum.current = false;
    clearSettleTimer();
    setDragVisual(true);
  }

  function settle() {
    clearSettleTimer();
    const live = kgForOffset(lastOffset.current);
    const snapped = snapGoalSpeed(live, unit, min, max);
    interacting.current = true;
    touching.current = false;
    lastMajor.current = majorMark(snapped);
    scrollToKg(snapped, true);
    if (Math.abs(snapped - value) > 0.0001) {
      void hapticSelection();
    }
    onChange(snapped);
    settleTimer.current = setTimeout(() => {
      onLiveChange?.(snapped);
      setDragVisual(false);
      interacting.current = false;
      settleTimer.current = null;
    }, 280);
  }

  function scheduleIdleSettle() {
    clearSettleTimer();
    settleTimer.current = setTimeout(() => {
      if (!touching.current && !momentum.current) {
        settle();
      }
    }, 120);
  }

  useEffect(() => {
    return () => {
      clearSettleTimer();
    };
  }, []);

  useEffect(() => {
    if (width <= 0 || interacting.current) {
      return;
    }
    ready.current = false;
    const timer = setTimeout(() => {
      scrollToKg(value, false);
      lastMajor.current = majorMark(value);
      ready.current = true;
    }, 16);
    return () => clearTimeout(timer);
    // Width and range changes need a resync; live drags must not fight the gesture.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, width, min, max, unit, ticks.length]);

  function onLayout(event: LayoutChangeEvent) {
    setWidth(event.nativeEvent.layout.width);
  }

  function onScroll(event: NativeSyntheticEvent<NativeScrollEvent>) {
    const offset = event.nativeEvent.contentOffset.x;
    const previous = lastOffset.current;
    lastOffset.current = offset;
    if (!ready.current) {
      return;
    }
    const expected = offsetForKg(value);
    const userMoved =
      touching.current ||
      interacting.current ||
      (Math.abs(offset - previous) > 0.5 && Math.abs(offset - expected) > 1.5);
    if (!userMoved) {
      return;
    }
    if (!interacting.current) {
      beginInteract();
    }
    emitLive(kgForOffset(offset));
    if (!touching.current) {
      scheduleIdleSettle();
    }
  }

  const minLabel = formatEdge(min, unit);
  const maxLabel = formatEdge(max, unit);

  return (
    <View style={styles.wrap} onLayout={onLayout}>
      <View style={styles.ruler}>
        <Animated.View
          pointerEvents="none"
          style={[
            styles.halo,
            {
              opacity: halo,
              transform: [
                {
                  scale: halo.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.86, 1],
                  }),
                },
              ],
            },
          ]}
        />
        <View pointerEvents="none" style={styles.needle} />
        <View
          pointerEvents="none"
          style={[styles.needleCap, dragging ? styles.needleCapOn : null]}
        />
        {width > 0 ? (
          <ScrollView
            ref={ref}
            horizontal
            nestedScrollEnabled
            directionalLockEnabled
            showsHorizontalScrollIndicator={false}
            decelerationRate="fast"
            scrollEventThrottle={16}
            contentOffset={{ x: offsetForKg(value), y: 0 }}
            onScroll={onScroll}
            onTouchStart={() => {
              touching.current = true;
              beginInteract();
            }}
            onTouchEnd={() => {
              touching.current = false;
              scheduleIdleSettle();
            }}
            onTouchCancel={() => {
              touching.current = false;
              scheduleIdleSettle();
            }}
            onScrollBeginDrag={() => {
              touching.current = true;
              beginInteract();
            }}
            onScrollEndDrag={() => {
              touching.current = false;
              settleTimer.current = setTimeout(() => {
                if (!momentum.current) {
                  settle();
                }
              }, SETTLE_MS);
            }}
            onMomentumScrollBegin={() => {
              momentum.current = true;
              interacting.current = true;
              clearSettleTimer();
            }}
            onMomentumScrollEnd={() => {
              momentum.current = false;
              settle();
            }}
            contentContainerStyle={{ paddingHorizontal: sidePad }}
          >
            {ticks.map((tick, tickIndex) => {
              const hundredths = Math.round(tick * 100);
              const major = hundredths % 10 === 0;
              const mid = hundredths % 5 === 0;
              return (
                <View key={`${tick}-${tickIndex}`} style={styles.tickWrap}>
                  <View
                    style={[
                      styles.tick,
                      major ? styles.major : mid ? styles.mid : styles.minor,
                    ]}
                  />
                </View>
              );
            })}
          </ScrollView>
        ) : null}
        <LinearGradient
          pointerEvents="none"
          colors={["#FFFFFF", "rgba(255,255,255,0)"]}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={styles.fadeLeft}
        />
        <LinearGradient
          pointerEvents="none"
          colors={["rgba(255,255,255,0)", "#FFFFFF"]}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={styles.fadeRight}
        />
      </View>
      <View style={styles.labels}>
        <Text style={styles.edge}>{minLabel}</Text>
        <Text style={styles.edge}>{maxLabel}</Text>
      </View>
    </View>
  );
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function formatEdge(kg: number, unit: WeightUnit) {
  const display = unit === "lbs" ? kgToLbs(kg) : kg;
  return `${display.toFixed(1)} ${unit}`;
}

const styles = StyleSheet.create({
  wrap: {
    width: "100%",
    marginTop: 4,
  },
  ruler: {
    height: 92,
    justifyContent: "flex-end",
    overflow: "hidden",
    backgroundColor: onboarding.canvas,
  },
  halo: {
    position: "absolute",
    alignSelf: "center",
    bottom: 10,
    width: 28,
    height: 72,
    borderRadius: 14,
    backgroundColor: editorial.peachFill,
    zIndex: 1,
  },
  needle: {
    position: "absolute",
    alignSelf: "center",
    bottom: 8,
    width: 2,
    height: 76,
    borderRadius: 1,
    backgroundColor: onboarding.ink,
    zIndex: 3,
  },
  needleCap: {
    position: "absolute",
    alignSelf: "center",
    top: 4,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: onboarding.ink,
    zIndex: 4,
  },
  needleCapOn: {
    backgroundColor: onboarding.peach,
  },
  tickWrap: {
    width: TICK,
    height: 84,
    alignItems: "center",
    justifyContent: "flex-end",
    paddingBottom: 8,
  },
  tick: {
    width: StyleSheet.hairlineWidth * 2,
    backgroundColor: editorial.hairline,
    borderRadius: 1,
  },
  minor: { height: 16 },
  mid: { height: 26, backgroundColor: "#C7C7CC" },
  major: { height: 40, width: 1.5, backgroundColor: onboarding.ink },
  fadeLeft: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    width: 56,
    zIndex: 2,
  },
  fadeRight: {
    position: "absolute",
    right: 0,
    top: 0,
    bottom: 0,
    width: 56,
    zIndex: 2,
  },
  labels: {
    marginTop: 10,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  edge: {
    color: onboarding.muted,
    fontSize: 12,
    fontWeight: "400",
    fontVariant: ["tabular-nums"],
    letterSpacing: 0.1,
  },
});
