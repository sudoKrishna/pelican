import { useEffect, useState } from "react";
import { Animated, Text, type StyleProp, type TextStyle } from "react-native";
import { EASE_OUT, useAnimatedValue } from "../motion";

export function CountUp({
  value,
  duration = 900,
  style,
  suffix = "",
}: {
  value: number;
  duration?: number;
  style?: StyleProp<TextStyle>;
  suffix?: string;
}) {
  const anim = useAnimatedValue(0);
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    const id = anim.addListener(({ value: next }) => {
      setDisplay(Math.round(next));
    });
    anim.setValue(0);
    Animated.timing(anim, {
      toValue: value,
      duration,
      easing: EASE_OUT,
      useNativeDriver: false,
    }).start();
    return () => {
      anim.removeListener(id);
    };
  }, [anim, duration, value]);

  return (
    <Text style={style}>
      {display}
      {suffix}
    </Text>
  );
}
