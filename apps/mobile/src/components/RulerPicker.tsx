import { useEffect, useMemo, useRef } from "react";
import {
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
  type ScrollViewInstance,
} from "react-native";
import { hapticSelection } from "../haptics";
import { onboarding } from "../theme";

const TICK = 8;

export function RulerPicker({
  min,
  max,
  step,
  value,
  onChange,
}: {
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (value: number) => void;
}) {
  const { width } = useWindowDimensions();
  const ref = useRef<ScrollViewInstance>(null);
  const ticks = useMemo(() => {
    const count = Math.round((max - min) / step);
    return Array.from({ length: count + 1 }, (_, index) => min + index * step);
  }, [max, min, step]);
  const index = Math.max(
    0,
    Math.min(ticks.length - 1, Math.round((value - min) / step)),
  );
  const sidePad = width / 2 - TICK / 2;

  useEffect(() => {
    const timer = setTimeout(() => {
      ref.current?.scrollTo({ x: index * TICK, animated: false });
    }, 16);
    return () => clearTimeout(timer);
  }, [index, min, max, step]);

  function settle(event: NativeSyntheticEvent<NativeScrollEvent>) {
    const nextIndex = Math.max(
      0,
      Math.min(
        ticks.length - 1,
        Math.round(event.nativeEvent.contentOffset.x / TICK),
      ),
    );
    const next = ticks[nextIndex];
    if (next === undefined) {
      return;
    }
    const rounded = Math.round(next / step) * step;
    if (Math.abs(rounded - value) >= step / 2) {
      void hapticSelection();
      onChange(Number(rounded.toFixed(1)));
    }
  }

  return (
    <View style={styles.wrap}>
      <View pointerEvents="none" style={styles.needle} />
      <ScrollView
        ref={ref}
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={TICK}
        decelerationRate="fast"
        onMomentumScrollEnd={settle}
        onScrollEndDrag={settle}
        onScroll={(event) => {
          const nextIndex = Math.round(event.nativeEvent.contentOffset.x / TICK);
          const next = ticks[nextIndex];
          if (next === undefined) {
            return;
          }
          const rounded = Number((Math.round(next / step) * step).toFixed(1));
          if (Math.abs(rounded - value) >= step / 2) {
            void hapticSelection();
            onChange(rounded);
          }
        }}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingHorizontal: sidePad }}
      >
        {ticks.map((tick, tickIndex) => {
          const major = Math.abs(tick - Math.round(tick)) < 0.001;
          const mid = Math.abs((tick * 10) % 5) < 0.001;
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
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    height: 92,
    justifyContent: "flex-end",
  },
  needle: {
    position: "absolute",
    alignSelf: "center",
    bottom: 8,
    width: 3,
    height: 72,
    borderRadius: 2,
    backgroundColor: onboarding.ink,
    zIndex: 2,
  },
  tickWrap: {
    width: TICK,
    height: 72,
    alignItems: "center",
    justifyContent: "flex-end",
  },
  tick: {
    width: 1.5,
    backgroundColor: "#C7C7CC",
    borderRadius: 1,
  },
  minor: { height: 18 },
  mid: { height: 28, backgroundColor: "#AEAEB2" },
  major: { height: 42, width: 2, backgroundColor: onboarding.ink },
});
