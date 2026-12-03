import { z } from "zod";
import { foodNutrientsSchema, FoodProduct } from "./food";
const size = z
  .object({
    amount: z.number().finite().positive().max(100000),
    unit: z.enum(["g", "ml"]),
  })
  .nullable();
export const labelDraftSchema = z.object({
  name: z.string().max(150),
  brand: z
    .string()
    .max(200)
    .nullable()
    .transform((v) => v ?? ""),
  basis: z.enum(["100g", "100ml", "serving", "100unknown"]),
  energyUnit: z.enum(["kcal", "kJ", "unknown"]),
  nutrients: foodNutrientsSchema,
  packageSize: size,
  servingSize: size,
  warnings: z.array(z.string().max(500)).max(12),
});
export type LabelDraft = z.infer<typeof labelDraftSchema>;
export function productFromLabel(
  raw: LabelDraft,
  now = new Date(),
): FoodProduct {
  const d = labelDraftSchema.parse(raw);
  if (!d.name.trim()) throw Error("Confirmá el nombre del producto.");
  if (d.basis === "100unknown")
    throw Error("Confirmá si la tabla es por 100 g, 100 ml o porción.");
  if (d.energyUnit === "unknown" && d.nutrients.calories !== null)
    throw Error("Confirmá la unidad de energía.");
  return {
    id: `label:${now.getTime()}`,
    name: d.name,
    brand: d.brand,
    markets: [],
    packageSize: d.packageSize,
    servingSize: d.servingSize,
    basis: d.basis,
    nutrients: {
      ...d.nutrients,
      calories:
        d.nutrients.calories === null
          ? null
          : d.energyUnit === "kJ"
            ? Math.round((d.nutrients.calories / 4.184) * 10000) / 10000
            : d.nutrients.calories,
    },
    source: {
      provider: "label",
      recordId: `reviewed-${now.getTime()}`,
      retrievedAt: now.toISOString(),
      attribution: "Etiqueta fotografiada · valores revisados por vos",
      license: "Aporte personal",
    },
  };
}
