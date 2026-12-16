import React from "react";
import { Image, Pressable, View } from "react-native";

const poses = {
  happy: require("../../assets/copito/saludo.png"),
  train: require("../../assets/copito/pesas.png"),
  food: require("../../assets/copito/comida.png"),
  celebrate: require("../../assets/copito/festejo.png"),
  rest: require("../../assets/copito/siesta.png"),
  drink: require("../../assets/copito/agua.png"),
};

export function Pet({
  size = 180,
  mood = "happy",
  onPress,
}: {
  size?: number;
  mood?: keyof typeof poses;
  onPress?: () => void;
}) {
  const figure = (
    <Image
      accessible={false}
      source={poses[mood]}
      resizeMode="contain"
      style={{ width: size, height: size }}
    />
  );
  return onPress ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Hablar con Copito"
      onPress={onPress}
      style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}
    >
      {figure}
    </Pressable>
  ) : (
    <View pointerEvents="none">{figure}</View>
  );
}
