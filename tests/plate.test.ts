import test from "node:test";
import assert from "node:assert/strict";
import {
  plateDraftSchema,
  productFromPlate,
  PlateDraft,
} from "../src/domain/plate";
import { mealFromFood } from "../src/domain/food";
const plate: PlateDraft = {
  description: "Plato de ejemplo",
  calories: { min: 400, max: 700 },
  protein: { min: 20, max: 30 },
  carbs: { min: 40, max: 70 },
  fat: { min: 10, max: 20 },
  assumptions: ["Porción completa, aceite sin pesar"],
  questions: [],
};
test("experimental photo estimates need explicit review and preserve uncertainty in historical records", () => {
  assert.throws(() => productFromPlate(plate, false));
  const p = productFromPlate(plate, true);
  assert.equal(p.nutrients.calories, 550);
  const meal = mealFromFood(
    p,
    { amount: 1, unit: "serving" },
    { id: "m", profileId: "p", date: "2026-12-02", slot: "Otra comida" },
  );
  assert.equal(meal.food?.product.source.uncertainty?.caloriesMin, 400);
  assert.equal(meal.food?.product.source.provider, "estimate");
  assert.ok(
    !plateDraftSchema.safeParse({ ...plate, calories: { min: 700, max: 400 } })
      .success,
  );
});
