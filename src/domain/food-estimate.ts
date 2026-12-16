import { z } from "zod";
import {
  foodEstimateItemSchema,
  foodProductSchema,
  calculateFood,
} from "./food";
export const foodEstimateSchema = z
  .object({
    name: z.string().trim().min(1).max(150),
    items: z.array(foodEstimateItemSchema).min(1).max(20),
    assumptions: z.array(z.string().trim().min(1).max(250)).min(1).max(8),
  })
  .strict();
export function estimateFood(raw: unknown, now = new Date()) {
  const input = foodEstimateSchema.parse(raw);
  const nutrients = { calories: 0, protein: 0, carbs: 0, fat: 0 };
  for (const item of input.items)
    for (const key of Object.keys(nutrients) as (keyof typeof nutrients)[])
      nutrients[key] += item.quantity * item.nutrition_per_portion[key];
  nutrients.calories = Math.round(nutrients.calories / 5) * 5;
  for (const key of ["protein", "carbs", "fat"] as const)
    nutrients[key] = Math.round(nutrients[key] * 10) / 10;
  const key = `text-estimate:${now.getTime()}`;
  const product = foodProductSchema.parse({
    id: key,
    name: input.name,
    brand: "",
    variant: "Porción relatada en la conversación",
    markets: [],
    packageSize: null,
    servingSize: null,
    basis: "serving",
    nutrients,
    source: {
      provider: "estimate",
      recordId: key,
      retrievedAt: now.toISOString(),
      attribution: "Estimación de Copito a partir de tu descripción",
      license: "Registro personal",
      assumptions: input.assumptions,
      estimateItems: input.items,
    },
  });
  return calculateFood(product, { amount: 1, unit: "serving" });
}
export type FoodIntent = "read" | "record" | "correct" | "propose";
export function wholeMealResizeRequested(text: string) {
  const s = text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  return /\b(mitad de (todo|la comida|el plato|ese plato|la porcion)|comi la mitad|fue la mitad|era la mitad|doble de (todo|la comida|el plato|la porcion)|triple de (todo|la comida|el plato|la porcion)|\d+ porciones (de esa comida|de ese plato|completas))\b/.test(
    s,
  );
}
export function foodIntent(text: string): FoodIntent {
  const s = text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  if (
    /\b(sin (guardar|registrar|anotar)|no (lo |la |los |las )?(guardes|anotes|registres|registrar|guardar))\b/.test(
      s,
    )
  )
    return "read";
  if (/\b(corregi|corrige|corregir|deshacer|deshace)\b/.test(s))
    return "correct";
  if (
    /\b(registra|registre|registrar|anota|anote|anotar|guarda|guardar|agrega|agregar|repeti|repite)\b/.test(
      s,
    )
  )
    return "record";
  if (
    /[?¿]/.test(s) ||
    /\b(cuantas|cuantos|cuanto|tendria|tendrian|si como|comeria|voy a comer|quiero comer)\b/.test(
      s,
    )
  )
    return "read";
  if (/\b(en realidad|me equivoque|eran|fueron)\b/.test(s)) return "correct";
  if (
    /\b(comi|comimos|me comi|he comido|desayune|almorce|merende|cene|tome|bebi)\b/.test(
      s,
    )
  )
    return "record";
  return "propose";
}
