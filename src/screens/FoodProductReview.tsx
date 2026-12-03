import React, { useState, useRef } from "react";
import { View, Linking } from "react-native";
import {
  FoodProduct,
  FoodQuantity,
  calculateFood,
  mealFromFood,
} from "../domain/food";
import { useApp } from "../data/AppContext";
import { id, numberLabel } from "../domain/types";
import { Button, NumberField, T, shared } from "../ui/components";
export function FoodProductReview({
  product,
  date,
  onSaved,
}: {
  product: FoodProduct;
  date: string;
  onSaved: () => void;
}) {
  const { profile, addMeal } = useApp();
  const [amount, setAmount] = useState(1),
    [unit, setUnit] = useState<FoodQuantity["unit"]>(
      product.basis === "serving"
        ? "serving"
        : product.packageSize
          ? "package"
          : product.basis === "100ml"
            ? "ml"
            : "g",
    ),
    [error, setError] = useState("");
  const saved = useRef(false);
  let snap: ReturnType<typeof calculateFood> | null = null,
    calculationError = "";
  try {
    snap = calculateFood(product, { amount, unit });
  } catch (e) {
    calculationError = e instanceof Error ? e.message : "Revisá la cantidad.";
  }
  return (
    <View style={{ gap: 12 }}>
      <T style={shared.title}>{product.name}</T>
      <T muted>
        {product.brand} · {product.source.attribution}
      </T>
      {product.source.url && (
        <Button
          variant="ghost"
          onPress={() => void Linking.openURL(product.source.url!)}
        >
          Ver fuente del producto
        </Button>
      )}
      <T muted>
        Confirmá que coincidan el producto y la presentación. Envase:{" "}
        {product.packageSize
          ? `${product.packageSize.amount} ${product.packageSize.unit}`
          : "sin tamaño confirmado"}
        .
      </T>
      {product.source.uncertainty && (
        <T muted>
          Estimación por porción completa:{" "}
          {product.source.uncertainty.caloriesMin}–
          {product.source.uncertainty.caloriesMax} kcal.{" "}
          {product.source.uncertainty.assumptions.join(" · ")}
        </T>
      )}
      <NumberField
        label="Cantidad consumida"
        value={amount}
        min={0.01}
        max={100000}
        onChange={setAmount}
      />
      <View style={[shared.row, { flexWrap: "wrap" }]}>
        {(["g", "ml", "serving", "package"] as const).map((u, i) => (
          <Button
            key={u}
            variant={unit === u ? "primary" : "secondary"}
            onPress={() => setUnit(u)}
          >
            {["Gramos", "Mililitros", "Porciones", "Paquetes"][i]}
          </Button>
        ))}
      </View>
      {snap && (
        <T style={shared.title}>
          {snap.totals.calories === null
            ? "Calorías desconocidas"
            : `${numberLabel(snap.totals.calories, 0)} kcal`}
        </T>
      )}
      {snap && (
        <T muted>
          {(["protein", "carbs", "fat"] as const)
            .map(
              (k, i) =>
                `${["Proteína", "Carbohidratos", "Grasas"][i]}: ${snap!.totals[k] === null ? "sin dato" : numberLabel(snap!.totals[k]!) + " g"}`,
            )
            .join(" · ")}
        </T>
      )}
      {!!(error || calculationError) && (
        <T style={shared.error}>{error || calculationError}</T>
      )}
      <Button
        disabled={!snap}
        onPress={() => {
          if (saved.current || !snap) return;
          try {
            const meal = mealFromFood(snap.product, snap.quantity, {
              id: id(),
              profileId: profile.id,
              date,
              slot: "Otra comida",
            });
            saved.current = true;
            addMeal(meal);
            onSaved();
          } catch (e) {
            setError(
              e instanceof Error
                ? e.message
                : "Completá los valores antes de registrar.",
            );
          }
        }}
      >
        Confirmar y registrar
      </Button>
      <T muted style={{ fontSize: 12 }}>
        Si faltan valores, podés completar el registro manual o usar una foto de
        la etiqueta. Los datos desconocidos no se convierten en cero.
      </T>
    </View>
  );
}
