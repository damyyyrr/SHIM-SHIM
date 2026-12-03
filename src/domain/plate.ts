import { z } from "zod";
import { FoodProduct } from "./food";
const range = z
  .object({
    min: z.number().finite().nonnegative().max(20000),
    max: z.number().finite().nonnegative().max(20000),
  })
  .refine((v) => v.min <= v.max, "El mínimo supera el máximo.");
export const plateDraftSchema = z.object({
  description: z.string().min(1).max(500),
  calories: range,
  protein: range.nullable(),
  carbs: range.nullable(),
  fat: range.nullable(),
  assumptions: z.array(z.string().min(1).max(250)).min(1).max(8),
  questions: z.array(z.string().max(300)).max(5),
});
export type PlateDraft = z.infer<typeof plateDraftSchema>;
export function productFromPlate(
  raw: PlateDraft,
  confirmed: boolean,
  now = new Date(),
): FoodProduct {
  const d = plateDraftSchema.parse(raw);
  if (!confirmed)
    throw Error(
      "Revisá los ingredientes y confirmá los supuestos antes de registrar.",
    );
  const mid = (v: { min: number; max: number } | null) =>
    v === null ? null : Math.round(((v.min + v.max) / 2) * 100) / 100;
  return {
    id: `estimate:${now.getTime()}`,
    name: d.description.slice(0, 150),
    brand: "",
    markets: [],
    packageSize: null,
    servingSize: null,
    basis: "serving",
    nutrients: {
      calories: mid(d.calories),
      protein: mid(d.protein),
      carbs: mid(d.carbs),
      fat: mid(d.fat),
    },
    source: {
      provider: "estimate",
      recordId: `plate-${now.getTime()}`,
      retrievedAt: now.toISOString(),
      attribution: "Estimación de foto · punto medio del rango revisado",
      license: "Aporte personal",
      uncertainty: {
        caloriesMin: d.calories.min,
        caloriesMax: d.calories.max,
        assumptions: d.assumptions,
      },
    },
  };
}
