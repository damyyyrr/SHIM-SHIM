import test from "node:test";
import assert from "node:assert/strict";
import { calculateFood, mealFromFood, FoodProduct } from "../src/domain/food";
import {
  normalizeOFF,
  normalizeUSDA,
  createFoodService,
  FoodLookupError,
} from "../server/foods";
import { parseState } from "../src/data/schema";
import { createInitialState } from "../src/domain/seed";
import { nutritionTotals } from "../src/domain/meals";

const rawProduct = {
  code: "1234567890123",
  product_name: "Galletas de prueba",
  brands: "Marca de prueba",
  quantity: "120 g",
  serving_size: "30 g",
  countries_tags: ["en:uruguay"],
  nutriments: {
    "energy-kcal_100g": 500,
    proteins_100g: 6,
    carbohydrates_100g: 70,
    fat_100g: 21,
  },
};
const product = (): FoodProduct =>
  normalizeOFF(rawProduct, new Date("2026-12-02T12:00:00Z"))!;
test("half a package and multiple servings use the label basis, with immutable snapshots", () => {
  const p = product();
  const half = calculateFood(p, { amount: 0.5, unit: "package" });
  assert.equal(half.totals.calories, 300);
  assert.equal(
    calculateFood(p, { amount: 2, unit: "serving" }).totals.calories,
    300,
  );
  p.nutrients.calories = 100;
  assert.equal(half.product.nutrients.calories, 500);
});
test("liquids and portion-only labels require known unit conversions", () => {
  const p = product();
  p.basis = "100ml";
  p.packageSize = { amount: 1000, unit: "ml" };
  assert.equal(calculateFood(p, { amount: 250, unit: "ml" }).factor, 2.5);
  assert.throws(
    () => calculateFood(p, { amount: 250, unit: "g" }),
    /equivalencia/,
  );
  p.basis = "serving";
  p.servingSize = { amount: 50, unit: "ml" };
  assert.equal(calculateFood(p, { amount: 100, unit: "ml" }).factor, 2);
  assert.equal(calculateFood(p, { amount: 2, unit: "serving" }).factor, 2);
  p.packageSize = null;
  assert.throws(
    () => calculateFood(p, { amount: 1, unit: "package" }),
    /tamaño/,
  );
});
test("missing nutrients stay unknown, while explicit zero is retained", () => {
  const p = normalizeOFF({
    ...rawProduct,
    nutriments: { energy_100g: 418.4, proteins_100g: 0 },
  })!;
  assert.equal(p.nutrients.calories, 100);
  assert.equal(p.nutrients.protein, 0);
  assert.equal(p.nutrients.carbs, null);
  assert.equal(calculateFood(p, { amount: 50, unit: "g" }).totals.carbs, null);
  assert.throws(
    () =>
      mealFromFood(
        p,
        { amount: 50, unit: "g" },
        { id: "m", profileId: "me", date: "2026-12-02", slot: "Cena" },
      ),
    /incompletos/,
  );
  assert.equal(normalizeOFF({ product_name: "sin código" }), null);
});
test("a multipack is not guessed from the last grams in its description", () => {
  const p = normalizeOFF({
    ...rawProduct,
    quantity: "6 x 20 g",
    serving_size: "3 galletas (30 g)",
  })!;
  assert.equal(p.packageSize, null);
  assert.equal(p.servingSize, null);
  assert.equal(p.basis, "100unknown");
  assert.throws(
    () => calculateFood(p, { amount: 100, unit: "g" }),
    /no confirma/,
  );
});

test("Search-a-licious documents preserve localized names and country tags", () => {
  const p = normalizeOFF({
    ...rawProduct,
    product_name: { main: "Test", es: "Nombre local" },
    brands: ["xx:Marca"],
    countries_tags: undefined,
    countries: ["en:uruguay"],
  })!;
  assert.equal(p.name, "Nombre local");
  assert.equal(p.brand, "Marca");
  assert.deepEqual(p.markets, ["en:uruguay"]);
});
test("USDA supports search and detail nutrient formats without turning absence into zero", () => {
  const p = normalizeUSDA({
    fdcId: 123,
    description: "Test food",
    foodNutrients: [
      { nutrientId: 1008, value: 200 },
      { nutrientId: 1003, value: 10 },
    ],
  })!;
  assert.equal(p.nutrients.calories, 200);
  assert.equal(p.nutrients.fat, null);
  assert.equal(p.basis, "100g");
  assert.equal(
    normalizeUSDA({
      fdcId: 123,
      description: "Test",
      foodNutrients: [{ nutrient: { id: 1008 }, amount: 150 }],
    })!.nutrients.calories,
    150,
  );
});
test("version 1 backups preserve legacy totals and round-trip sourced meals", () => {
  const state = createInitialState();
  state.meals.push({
    id: "legacy",
    profileId: "me",
    date: "2026-12-02",
    slot: "Cena",
    name: "Anterior",
    nutrition: { calories: 100, protein: 10, carbs: 10, fat: 2 },
    portions: 1.5,
  });
  assert.equal(
    nutritionTotals(parseState(JSON.stringify(state)).meals).calories,
    150,
  );
  const meal = mealFromFood(
    product(),
    { amount: 0.5, unit: "package" },
    { id: "source", profileId: "me", date: "2026-12-02", slot: "Cena" },
  );
  state.meals.push(meal);
  const restored = parseState(JSON.stringify(state));
  assert.deepEqual(restored.meals, state.meals);
  assert.equal(nutritionTotals(restored.meals).calories, 450);
  meal.nutrition.calories = 999;
  assert.throws(() => parseState(JSON.stringify(state)), /no coincide/);
});
test("food lookup deduplicates requests, caches snapshots and preserves market identity", async () => {
  let calls = 0;
  const service = createFoodService({}, async () => {
    calls++;
    return new Response(
      JSON.stringify({
        hits: [
          rawProduct,
          {
            ...rawProduct,
            code: "1234567890124",
            quantity: "240 g",
            countries_tags: ["en:argentina"],
          },
        ],
      }),
    );
  });
  const [one, two] = await Promise.all([
    service.search("galletas"),
    service.search("galletas"),
  ]);
  assert.equal(calls, 1);
  assert.equal(one.length, 2);
  assert.notEqual(one[0].id, one[1].id);
  one[0].nutrients.calories = 0;
  assert.equal(two[0].nutrients.calories, 500);
  assert.equal((await service.search("galletas"))[0].nutrients.calories, 500);
  await assert.rejects(
    () => service.search("arroz", "usda"),
    /no está configurado/,
  );
});
test("food provider errors and local budgets fail clearly without retry storms", async () => {
  let calls = 0;
  const service = createFoodService({}, async () => {
    calls++;
    return new Response("{}", { status: 429 });
  });
  for (let i = 0; i < 8; i++)
    await assert.rejects(
      () => service.search("producto " + i),
      FoodLookupError,
    );
  await assert.rejects(() => service.search("otro producto"), /Demasiadas/);
  assert.equal(calls, 8);
  await assert.rejects(
    () => service.detail("https://arbitrary.example"),
    /identificador/,
  );
});
test("a not-found barcode is different from malformed product data", async () => {
  const service = createFoodService(
    {},
    async () => new Response(JSON.stringify({ status: 0 })),
  );
  assert.equal(await service.detail("off:1234567890123"), null);
  const broken = createFoodService(
    {},
    async () => new Response("invalid json"),
  );
  await assert.rejects(() => broken.search("galletas"), /no válidos/);
});

test("detail uses the same index as search, and only falls back after a temporary failure", async () => {
  const seen: string[] = [];
  const service = createFoodService({}, async (input) => {
    const url = String(input);
    seen.push(url);
    if (url.includes("search.openfoodfacts.org"))
      return new Response("{}", { status: 503 });
    return new Response(JSON.stringify({ product: rawProduct }));
  });
  assert.equal(
    (await service.detail("off:1234567890123"))!.nutrients.calories,
    500,
  );
  assert.ok(seen[0].includes("/document/1234567890123"));
  assert.ok(seen[1].includes("/api/v3.6/product/"));
});
