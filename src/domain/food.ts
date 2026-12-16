import { z } from "zod";
import type { MealEntry, Nutrition } from "./types";

const value = z.number().finite().nonnegative().max(20000);
export const foodEstimateItemSchema = z
  .object({
    name: z.string().trim().min(1).max(150),
    portion_description: z.string().trim().min(1).max(200),
    quantity: z.number().finite().positive().max(100),
    nutrition_per_portion: z
      .object({ calories: value, protein: value, carbs: value, fat: value })
      .strict(),
  })
  .strict();
export const foodNutrientsSchema = z.object({
  calories: value.nullable(),
  protein: value.nullable(),
  carbs: value.nullable(),
  fat: value.nullable(),
});
export const foodQuantitySchema = z.object({
  amount: z.number().finite().positive().max(100000),
  unit: z.enum(["g", "ml", "serving", "package"]),
});
export const foodProductSchema = z.object({
  id: z.string().min(1).max(150),
  name: z.string().min(1).max(250),
  brand: z.string().max(200),
  variant: z.string().max(200).optional(),
  barcode: z
    .string()
    .regex(/^\d{8,14}$/)
    .optional(),
  markets: z.array(z.string().max(100)).max(100),
  packageSize: z
    .object({
      amount: z.number().finite().positive().max(100000),
      unit: z.enum(["g", "ml"]),
    })
    .nullable(),
  servingSize: z
    .object({
      amount: z.number().finite().positive().max(100000),
      unit: z.enum(["g", "ml"]),
    })
    .nullable(),
  basis: z.enum(["100g", "100ml", "100unknown", "serving"]),
  nutrients: foodNutrientsSchema,
  source: z.object({
    assumptions: z.array(z.string().trim().min(1).max(250)).max(8).optional(),
    estimateItems: z.array(foodEstimateItemSchema).min(1).max(20).optional(),
    uncertainty: z
      .object({
        caloriesMin: z.number().finite().nonnegative(),
        caloriesMax: z.number().finite().nonnegative(),
        assumptions: z.array(z.string().max(250)).max(8),
      })
      .refine((v) => v.caloriesMin <= v.caloriesMax)
      .optional(),
    provider: z.enum(["openfoodfacts", "usda", "label", "manual", "estimate"]),
    recordId: z.string().min(1).max(150),
    url: z.string().url().optional(),
    retrievedAt: z.string().datetime(),
    attribution: z.string().max(500),
    license: z.string().max(150),
  }),
});
export const foodSnapshotSchema = z.object({
  product: foodProductSchema,
  quantity: foodQuantitySchema,
  factor: z.number().finite().positive(),
  totals: foodNutrientsSchema,
});
export type FoodProduct = z.infer<typeof foodProductSchema>;
export type FoodQuantity = z.infer<typeof foodQuantitySchema>;
export type FoodSnapshot = z.infer<typeof foodSnapshotSchema>;
export type FoodNutrients = z.infer<typeof foodNutrientsSchema>;
const keys = ["calories", "protein", "carbs", "fat"] as const;

export function calculateFood(
  raw: FoodProduct,
  quantity: FoodQuantity,
): FoodSnapshot {
  const product = foodProductSchema.parse(raw),
    consumed = foodQuantitySchema.parse(quantity);
  if (product.basis === "100unknown")
    throw new Error(
      "La fuente no confirma si los valores son por 100 g o 100 ml. Revisá la ficha o la etiqueta antes de calcular.",
    );
  let unit = consumed.unit,
    amount = consumed.amount;
  if (
    unit === "package" ||
    (unit === "serving" && product.basis !== "serving")
  ) {
    const size = unit === "package" ? product.packageSize : product.servingSize;
    if (!size)
      throw new Error(
        unit === "package"
          ? "Falta el tamaño del paquete. Indicá los gramos o mililitros consumidos."
          : "Falta el tamaño de la porción. Indicá gramos o mililitros.",
      );
    amount *= size.amount;
    unit = size.unit;
  }
  let factor: number;
  if (product.basis === "serving") {
    if (unit === "serving") factor = amount;
    else {
      if (!product.servingSize || product.servingSize.unit !== unit)
        throw new Error(
          "No se puede convertir esa cantidad a porciones sin una equivalencia de la etiqueta.",
        );
      factor = amount / product.servingSize.amount;
    }
  } else {
    if (unit !== (product.basis === "100g" ? "g" : "ml"))
      throw new Error(
        "No se pueden convertir gramos y mililitros sin una equivalencia confirmada.",
      );
    factor = amount / 100;
  }
  if (!Number.isFinite(factor) || factor <= 0)
    throw new Error("La cantidad no es válida.");
  const totals = Object.fromEntries(
    keys.map((key) => [
      key,
      product.nutrients[key] === null
        ? null
        : Math.round(product.nutrients[key]! * factor * 10000) / 10000,
    ]),
  ) as FoodNutrients;
  return foodSnapshotSchema.parse({
    product,
    quantity: consumed,
    factor,
    totals,
  });
}

// Legacy entries retain nutrients per portion × portions. New product entries
// store the computed consumed total once, with portions=1 and a source snapshot.
export function mealFromFood(
  product: FoodProduct,
  quantity: FoodQuantity,
  identity: Pick<MealEntry, "id" | "profileId" | "date" | "slot">,
): MealEntry {
  const food = calculateFood(product, quantity);
  const missing = keys.filter((key) => food.totals[key] === null);
  if (missing.length)
    throw new Error(
      `El producto tiene datos nutricionales incompletos (${missing.join(", ")}). Completá la etiqueta antes de registrarlo; un dato ausente no es cero.`,
    );
  return {
    ...identity,
    name: product.name,
    portions: 1,
    nutrition: food.totals as Nutrition,
    food,
  };
}

export function validateFoodMeal(entry: MealEntry) {
  if (!entry.food) return;
  const calculated = calculateFood(entry.food.product, entry.food.quantity);
  if (
    entry.portions !== 1 ||
    Math.abs(calculated.factor - entry.food.factor) > 1e-8 ||
    keys.some(
      (key) =>
        calculated.totals[key] === null ||
        Math.abs(calculated.totals[key]! - entry.nutrition[key]) > 0.001 ||
        calculated.totals[key] !== entry.food!.totals[key],
    )
  )
    throw new Error(
      "El registro de alimentos no coincide con la cantidad y los datos de su fuente.",
    );
}
