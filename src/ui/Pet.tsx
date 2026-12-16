import React, { useCallback, useEffect, useRef } from "react";
import { Animated, Easing, Platform, Pressable, View } from "react-native";
import { Copito, Mood, Still } from "./Copito";
import { usePetMotion } from "./CopitoMotion";
import { Icon } from "./components";
import { colors } from "./theme";

export function Pet({
  size = 180,
  mood = "happy",
  onPress,
  interactive = false,
  completed = 0,
}: {
  size?: number;
  mood?: Mood;
  onPress?: () => void;
  interactive?: boolean;
  completed?: number;
}) {
  const animate = usePetMotion();
  const progress = useRef(new Animated.Value(0)).current;
  const lastCount = useRef(completed);
  const react = useCallback(() => {
    progress.setValue(0);
    Animated.timing(progress, {
      toValue: 1, duration: 1150, easing: Easing.linear,
      useNativeDriver: Platform.OS !== "web", isInteraction: false,
    }).start();
  }, [progress]);
  useEffect(() => {
    if (animate && completed > lastCount.current) react();
    lastCount.current = completed;
  }, [completed, animate, react]);
  useEffect(() => () => progress.stopAnimation(), [progress]);
  const playable = animate && interactive;
  const figure = (
    <View pointerEvents="none" style={{ width: size, height: size }}>
      {animate ? <Copito key={mood} mood={mood} size={size} /> : <Still mood={mood} size={size} />}
      {animate && (interactive || onPress || completed > 0) && (
        <Animated.View style={{
          position: "absolute", top: size * .16, right: size * .12,
          opacity: progress.interpolate({ inputRange: [0,.12,.7,1], outputRange: [0,1,1,0] }),
          transform: [
            { translateY: progress.interpolate({ inputRange: [0,1], outputRange: [0,-size*.23] }) },
            { scale: progress.interpolate({ inputRange: [0,.18,.32,.48,1], outputRange: [.3,1.24,.94,1,.8] }) },
            { rotate: "14deg" },
          ],
        }}>
          <Icon name="heart" size={Math.max(17, size * .18)} color={colors.roseInk} />
        </Animated.View>
      )}
    </View>
  );
  return onPress || playable ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={onPress ? "Hablar con Copito" : "Acariciar a Copito"}
      accessibilityHint={onPress && animate ? "Mantené presionado para acariciarlo" : undefined}
      onPress={onPress ?? react}
      onLongPress={animate && onPress ? react : undefined}
      style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}
    >
      {figure}
    </Pressable>
  ) : (
    figure
  );
}
