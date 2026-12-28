import { useEffect, useRef } from "react";
import {
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ScrollViewInstance,
} from "react-native";
import { hapticSelection } from "../haptics";
import { onboarding } from "../theme";

const ITEM_HEIGHT = 44;
const VISIBLE = 5;

export function WheelPicker({
  items,
  value,
  onChange,
  width,
}: {
  items: string[];
  value: string;
  onChange: (value: string) => void;
  width?: number;
}) {
  const ref = useRef<ScrollViewInstance>(null);
  const index = Math.max(0, items.indexOf(value));
  const padding = ITEM_HEIGHT * Math.floor(VISIBLE / 2);

  useEffect(() => {
    const timer = setTimeout(() => {
      ref.current?.scrollTo({ y: index * ITEM_HEIGHT, animated: false });
    }, 16);
    return () => clearTimeout(timer);
  }, [index, items.length]);

  function settle(event: NativeSyntheticEvent<NativeScrollEvent>) {
    const nextIndex = Math.max(
      0,
      Math.min(items.length - 1, Math.round(event.nativeEvent.contentOffset.y / ITEM_HEIGHT)),
    );
    const next = items[nextIndex];
    if (next && next !== value) {
      void hapticSelection();
      onChange(next);
    }
  }

  return (
    <View style={[styles.wrap, width ? { width } : { flex: 1 }]}>
      <View pointerEvents="none" style={styles.highlight} />
      <ScrollView
        ref={ref}
        showsVerticalScrollIndicator={false}
        snapToInterval={ITEM_HEIGHT}
        decelerationRate="fast"
        onMomentumScrollEnd={settle}
        onScrollEndDrag={settle}
        contentContainerStyle={{ paddingVertical: padding }}
      >
        {items.map((item) => {
          const selected = item === value;
          return (
            <View key={item} style={styles.item}>
              <Text style={[styles.label, selected ? styles.labelOn : null]}>{item}</Text>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    height: ITEM_HEIGHT * VISIBLE,
    overflow: "hidden",
  },
  highlight: {
    position: "absolute",
    left: 6,
    right: 6,
    top: ITEM_HEIGHT * 2,
    height: ITEM_HEIGHT,
    borderRadius: 12,
    backgroundColor: onboarding.surface,
  },
  item: {
    height: ITEM_HEIGHT,
    alignItems: "center",
    justifyContent: "center",
  },
  label: {
    fontSize: 18,
    color: onboarding.muted,
    fontWeight: "500",
  },
  labelOn: {
    color: onboarding.ink,
    fontSize: 22,
    fontWeight: "700",
  },
});
