import { z } from "zod";
import {
  foodSnapshotSchema,
  FoodSnapshot,
  FoodProduct,
  mealFromFood,
  calculateFood,
} from "./food";
import type { MealEntry } from "./types";
const text = z.string().trim().min(1).max(150);
export const foodTemplateSchema = z
  .object({
    id: text,
    name: text,
    aliases: z.array(text).max(15),
    kind: z.enum(["product", "recipe"]),
    ingredients: z.array(foodSnapshotSchema).min(1).max(40),
    yieldServings: z.number().finite().positive().max(1000),
    updatedAt: z.string().datetime(),
  })
  .superRefine((t, ctx) => {
    if (
      t.kind === "product" &&
      (t.ingredients.length !== 1 || t.yieldServings !== 1)
    )
      ctx.addIssue({
        code: "custom",
        message: "Un habitual conserva una sola porción confirmada.",
      });
    for (const ingredient of t.ingredients) {
      try {
        const calculated = calculateFood(
          ingredient.product,
          ingredient.quantity,
        );
        if (
          Object.values(calculated.totals).some((n) => n === null) ||
          JSON.stringify(calculated.totals) !==
            JSON.stringify(ingredient.totals)
        )
          ctx.addIssue({
            code: "custom",
            message: "Revisá los nutrientes de los ingredientes.",
          });
      } catch {
        ctx.addIssue({
          code: "custom",
          message: "Un ingrediente no tiene una equivalencia válida.",
        });
      }
    }
  });
export const foodLibrarySchema = z
  .array(foodTemplateSchema)
  .max(100)
  .superRefine((items, ctx) => {
    const seen = new Map<string, string>();
    const ids = new Set<string>();
    for (const item of items) {
      if (ids.has(item.id))
        ctx.addIssue({
          code: "custom",
          message: "Identificador de habitual repetido.",
        });
      ids.add(item.id);
      for (const alias of new Set(
        [item.name, ...item.aliases].map(foodAlias),
      )) {
        if (seen.has(alias) && seen.get(alias) !== item.id)
          ctx.addIssue({
            code: "custom",
            message: "Ese nombre o alias ya identifica otro habitual.",
          });
        seen.set(alias, item.id);
      }
    }
  });
export type FoodTemplate = z.infer<typeof foodTemplateSchema>;
export function foodAlias(value: string) {
  return value
    .trim()
    .toLocaleLowerCase("es")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ");
}
export function findFoodTemplate(library: FoodTemplate[], query: string) {
  const q = foodAlias(query);
  return library.filter((t) =>
    [t.name, ...t.aliases].some((a) => foodAlias(a) === q),
  );
}
export function putFoodTemplate(
  library: FoodTemplate[],
  template: FoodTemplate,
) {
  return foodLibrarySchema.parse([
    ...library.filter((t) => t.id !== template.id),
    template,
  ]);
}
export function templateFromMeal(
  meal: MealEntry,
  name: string,
  templateId: string,
  aliases: string[] = [],
): FoodTemplate {
  if (!meal.food)
    throw new Error(
      "Este registro no tiene cantidad y fuente suficientes. Volvé a cargar su etiqueta para guardarlo como habitual.",
    );
  return foodTemplateSchema.parse({
    id: templateId,
    name,
    aliases,
    kind: "product",
    ingredients: [meal.food],
    yieldServings: 1,
    updatedAt: new Date().toISOString(),
  });
}
export function mealFromTemplate(
  raw: FoodTemplate,
  servings: number,
  identity: Pick<MealEntry, "id" | "profileId" | "date" | "slot">,
): MealEntry {
  const template = foodTemplateSchema.parse(raw);
  z.number().finite().positive().max(100).parse(servings);
  if (template.kind === "product") {
    const ingredient = template.ingredients[0];
    return {
      ...mealFromFood(
        ingredient.product,
        {
          ...ingredient.quantity,
          amount: ingredient.quantity.amount * servings,
        },
        identity,
      ),
      name: template.name,
      template,
    };
  }
  const nutrients = { calories: 0, protein: 0, carbs: 0, fat: 0 };
  for (const ingredient of template.ingredients)
    for (const key of Object.keys(nutrients) as (keyof typeof nutrients)[])
      nutrients[key] += ingredient.totals[key]! / template.yieldServings;
  const product: FoodProduct = {
    id: "recipe:" + template.id,
    name: template.name,
    brand: "Receta propia",
    markets: [],
    packageSize: null,
    servingSize: null,
    basis: "serving",
    nutrients,
    source: {
      provider: template.ingredients.some(
        (i) => i.product.source.provider === "estimate",
      )
        ? "estimate"
        : "manual",
      recordId: template.id,
      retrievedAt: template.updatedAt,
      attribution: template.ingredients.some(
        (i) => i.product.source.provider === "estimate",
      )
        ? "Receta propia · contiene ingredientes estimados"
        : "Receta propia · ingredientes y rendimiento confirmados",
      license: "Registro personal",
    },
  };
  return {
    ...mealFromFood(product, { amount: servings, unit: "serving" }, identity),
    template,
  };
}
