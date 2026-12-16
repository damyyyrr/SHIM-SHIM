import test from "node:test";
import assert from "node:assert/strict";
import { normalizeOFF, createFoodService } from "../server/foods";
import { mealFromFood } from "../src/domain/food";
import {
  templateFromMeal,
  mealFromTemplate,
  putFoodTemplate,
  findFoodTemplate,
} from "../src/domain/food-library";
import { createInitialState } from "../src/domain/seed";
import { parseState } from "../src/data/schema";
import { executeFoodTool } from "../server/food-tools";
function fixture() {
  const product = normalizeOFF({
    code: "1234567890123",
    product_name: "Prueba",
    quantity: "100 g",
    nutriments: {
      "energy-kcal_100g": 400,
      proteins_100g: 10,
      carbohydrates_100g: 60,
      fat_100g: 10,
    },
  })!;
  return mealFromFood(
    product,
    { amount: 50, unit: "g" },
    { id: "meal", profileId: "me", date: "2026-12-02", slot: "Desayuno" },
  );
}
test("personal aliases use confirmed portions and cannot collide or rewrite history", () => {
  const meal = fixture(),
    template = templateFromMeal(meal, "Mi desayuno", "favorite", [
      "lo de siempre",
    ]);
  assert.equal(
    findFoodTemplate([template], "  LO DE SIEMPRE ")[0].id,
    "favorite",
  );
  assert.throws(
    () => putFoodTemplate([template], { ...template, id: "other" }),
    /alias/,
  );
  const logged = mealFromTemplate(template, 2, {
    id: "new",
    profileId: "me",
    date: "2026-12-03",
    slot: "Desayuno",
  });
  assert.equal(logged.nutrition.calories, 400);
  template.ingredients[0].product.nutrients.calories = 999;
  assert.equal(logged.food!.product.nutrients.calories, 400);
  assert.equal(meal.nutrition.calories, 200);
});
test("recipes divide ingredient quantities by explicit yield and survive backups", () => {
  const meal = fixture(),
    template = {
      ...templateFromMeal(meal, "Receta", "r"),
      kind: "recipe" as const,
      ingredients: [meal.food!, meal.food!],
      yieldServings: 4,
    };
  const logged = mealFromTemplate(template, 2, {
    id: "recipe-meal",
    profileId: "me",
    date: "2026-12-03",
    slot: "Cena",
  });
  assert.equal(logged.nutrition.calories, 200);
  const state = createInitialState();
  state.profiles[0].foodLibrary = [template];
  state.meals = [logged];
  assert.deepEqual(parseState(JSON.stringify(state)).meals, state.meals);
});
test("library tools cannot reuse another profile meals or templates", async () => {
  const state = createInitialState();
  state.meals = [fixture()];
  const ctx = {
    state,
    today: "2026-12-02",
    now: new Date(),
    availableProfiles: [],
  };
  const service = createFoodService();
  const saved = await executeFoodTool(
    "save_food_template",
    { name: "Mi porción", meal_ids: ["meal"], kind: "product" },
    ctx,
    service,
  );
  ctx.state = saved.state;
  const key = ctx.state.profiles[0].foodLibrary![0].id;
  ctx.state = { ...ctx.state, activeProfileId: "partner" };
  await assert.rejects(
    () =>
      executeFoodTool(
        "log_food_template",
        { template_id: key, servings: 1 },
        ctx,
        service,
      ),
    /tu perfil/,
  );
  await assert.rejects(
    () =>
      executeFoodTool(
        "save_food_template",
        { name: "Ajeno", meal_ids: ["meal"], kind: "product" },
        ctx,
        service,
      ),
    /este perfil/,
  );
});
