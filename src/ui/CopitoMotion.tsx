import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, AppState, Easing, Platform, StyleSheet } from "react-native";

const native = Platform.OS !== "web";

export function usePetMotion() {
  const [enabled, setEnabled] = useState(false);
  const [active, setActive] = useState(AppState.currentState !== "background");
  useEffect(() => {
    let mounted = true;
    const change = (reduced: boolean) => {
      if (mounted) setEnabled(!reduced);
    };
    void AccessibilityInfo.isReduceMotionEnabled().then(change, () => change(true));
    const preference = AccessibilityInfo.addEventListener("reduceMotionChanged", change);
    const visibility = AppState.addEventListener("change", state => setActive(state === "active"));
    return () => {
      mounted = false;
      preference?.remove();
      visibility.remove();
    };
  }, []);
  return enabled && active;
}

const Clock = createContext<{ time: Animated.Value; size: number } | null>(null);

// One clock per rabbit keeps its joints in phase. Times are in seconds.
export function Cycle({ size, children }: { size: number; children: React.ReactNode }) {
  const time = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(time, {
      toValue: 6, duration: 6000, easing: Easing.linear,
      useNativeDriver: native, isInteraction: false,
    }));
    loop.start();
    return () => loop.stop();
  }, [time]);
  return <Clock.Provider value={{ time, size }}>{children}</Clock.Provider>;
}

// Pivots and displacements use the 512 × 512 coordinates of the plush artwork.
type Frame = [time: number, x: number, y: number, angle?: number, opacity?: number, scale?: number];

export function Motion({ pivot = [256, 256], frames, children }: {
  pivot?: [number, number];
  frames: Frame[];
  children: React.ReactNode;
}) {
  const { time, size } = useContext(Clock)!;
  const unit = size / 512;
  const inputRange = frames.map(f => f[0]);
  const track = (column: 1 | 2 | 4 | 5, factor = 1) => time.interpolate({
    inputRange,
    outputRange: frames.map(f => (f[column] ?? 1) * factor),
    extrapolate: "clamp",
  });
  return (
    <Animated.View style={[StyleSheet.absoluteFill, {
      transformOrigin: [pivot[0] * unit, pivot[1] * unit, 0],
      opacity: frames.some(f => f[4] !== undefined) ? track(4) : 1,
      transform: [
        { translateX: track(1, unit) },
        { translateY: track(2, unit) },
        { rotate: time.interpolate({
          inputRange, outputRange: frames.map(f => (f[3] ?? 0) + "deg"), extrapolate: "clamp",
        }) },
        { scale: frames.some(f => f[5] !== undefined) ? track(5) : 1 },
      ],
    }]}>
      {children}
    </Animated.View>
  );
}
