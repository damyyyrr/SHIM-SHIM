import test from "node:test";
import assert from "node:assert/strict";
import { estimateFood, foodIntent } from "../src/domain/food-estimate";
import { createInitialState } from "../src/domain/seed";
import { executeFoodTool, FOOD_TOOL_CATALOG } from "../server/food-tools";
import { parseState } from "../src/data/schema";
import { reverseChangeSet, applyChangeSet } from "../src/assistant/changes";
import { runAgent } from "../server/agent";
import { mediaRoute, MediaError } from "../server/media";
import type { ToolContext } from "../src/assistant/tools";
const meal = {
  name: "Tostadas con queso y café",
  items: [
    {
      name: "Tostada con queso",
      portion_description: "Una tostada mediana con queso común",
      quantity: 2,
      nutrition_per_portion: { calories: 140, protein: 6, carbs: 17, fat: 5 },
    },
    {
      name: "Café",
      portion_description: "Una taza sin azúcar ni leche",
      quantity: 1,
      nutrition_per_portion: { calories: 2, protein: 0, carbs: 0, fat: 0 },
    },
  ],
  assumptions: [
    "Dos tostadas medianas con queso común.",
    "Café sin azúcar ni leche.",
  ],
};
const service = {
  search: async () => {
    throw Error("No lookup expected");
  },
  detail: async () => {
    throw Error("No lookup expected");
  },
};
function ctx(intent: ToolContext["foodIntent"] = "read"): ToolContext {
  return {
    state: createInitialState(),
    today: "2026-12-03",
    now: new Date("2026-12-03T12:00:00Z"),
    availableProfiles: [],
    foodIntent: intent,
  };
}
test("natural food estimation multiplies ingredient portions, rounds, and preserves assumptions", () => {
  const s = estimateFood(meal);
  assert.equal(s.totals.calories, 280);
  assert.equal(s.totals.protein, 12);
  assert.equal(s.totals.carbs, 34);
  assert.equal(s.totals.fat, 10);
  assert.equal(s.product.source.provider, "estimate");
  assert.deepEqual(s.product.source.assumptions, meal.assumptions);
  assert.equal(s.product.source.estimateItems?.length, 2);
  assert.throws(() =>
    estimateFood({ ...meal, items: [{ ...meal.items[0], quantity: -1 }] }),
  );
});
test("informational and hypothetical requests stay read-only, while explicit consumption records", () => {
  for (const text of [
    "¿Cuánto tendría arroz con pollo?",
    "Comí dos tostadas, ¿cuántas calorías son?",
    "No registres nada, comí pasta",
    "Voy a comer una pizza",
  ])
    assert.equal(foodIntent(text), "read", text);
  for (const text of [
    "Comí dos tostadas",
    "Almorcé arroz con pollo",
    "Anotá mi desayuno",
    "¿Podés registrar mi cena?",
  ])
    assert.equal(foodIntent(text), "record", text);
  assert.equal(foodIntent("En realidad eran tres tostadas"), "correct");
});
test("a question cannot write even if the model requests apply", async () => {
  const c = ctx();
  const r = await executeFoodTool(
    "estimate_food",
    { ...meal, mode: "apply" },
    c,
    service,
  );
  assert.deepEqual(r.state, c.state);
  assert.equal(r.action?.status, "read");
  assert.equal(r.action?.foodCalculation?.totals.calories, 280);
  await assert.rejects(
    () =>
      executeFoodTool(
        "log_food_template",
        { template_id: "fake", servings: 1 },
        c,
        service,
      ),
    /informativa/,
  );
});
test("consumption logs once, corrections reuse its ID, undo and backup keep source details", async () => {
  const c = ctx("record");
  const first = await executeFoodTool(
    "estimate_food",
    { ...meal, mode: "preview" },
    c,
    service,
  );
  assert.equal(first.action?.status, "applied");
  const added = first.state.meals.find(
    (m) => !c.state.meals.some((old) => old.id === m.id),
  )!;
  assert.ok(added);
  c.state = first.state;
  c.foodIntent = "correct";
  const corrected = await executeFoodTool(
    "estimate_food",
    {
      ...meal,
      meal_id: added.id,
      items: [{ ...meal.items[0], quantity: 3 }, meal.items[1]],
    },
    c,
    service,
  );
  assert.equal(corrected.state.meals.length, c.state.meals.length);
  assert.equal(
    corrected.state.meals.find((m) => m.id === added.id)?.nutrition.calories,
    420,
  );
  const restored = applyChangeSet(
    corrected.state,
    reverseChangeSet(corrected.action!.change!),
  );
  assert.equal(
    restored.meals.find((m) => m.id === added.id)?.nutrition.calories,
    280,
  );
  assert.equal(
    parseState(JSON.stringify(corrected.state)).meals.find(
      (m) => m.id === added.id,
    )?.food?.product.source.estimateItems?.[0].quantity,
    3,
  );
  await assert.rejects(
    () => executeFoodTool("estimate_food", meal, c, service),
    /meal_id/,
  );
});
test("quantity correction scales the historical estimate without calling a provider", async () => {
  const c = ctx("record");
  const first = await executeFoodTool("estimate_food", meal, c, service);
  const added = first.state.meals.find(
    (m) => !c.state.meals.some((old) => old.id === m.id),
  )!;
  c.state = first.state;
  c.foodIntent = "correct";
  c.wholeMealResize = true;
  const r = await executeFoodTool(
    "correct_food_quantity",
    { meal_id: added.id, quantity: { amount: 0.5, unit: "serving" } },
    c,
    service,
  );
  assert.equal(
    r.state.meals.find((m) => m.id === added.id)?.nutrition.calories,
    140,
  );
  assert.equal(r.state.meals.length, first.state.meals.length);
});
test("changing two to three toast portions preserves the coffee and rejects multiplying the whole meal", async () => {
  const c = ctx("record");
  const first = await executeFoodTool("estimate_food", meal, c, service);
  const added = first.state.meals.find(
    (m) => !c.state.meals.some((old) => old.id === m.id),
  )!;
  c.state = first.state;
  c.foodIntent = "correct";
  await assert.rejects(
    () =>
      executeFoodTool(
        "correct_food_quantity",
        { meal_id: added.id, quantity: { amount: 3, unit: "serving" } },
        c,
        service,
      ),
    /TODA la comida/,
  );
  const corrected = await executeFoodTool(
    "revise_food_items",
    {
      meal_id: added.id,
      name: "Tres tostadas con queso y café",
      changes: [{ item_index: 1, quantity: 3 }],
      assumptions: ["Tres tostadas medianas con queso; el café no cambia."],
    },
    c,
    service,
  );
  const m = corrected.state.meals.find((m) => m.id === added.id)!;
  assert.equal(m.nutrition.calories, 420);
  assert.equal(m.food!.product.source.estimateItems![1].quantity, 1);
  assert.equal(corrected.state.meals.length, first.state.meals.length);
});
test("corrections cannot select another profile and old photo/label sources still restore", async () => {
  const c = ctx("correct");
  const other = {
    ...estimateFood(meal),
    product: {
      ...estimateFood(meal).product,
      source: {
        ...estimateFood(meal).product.source,
        provider: "label" as const,
      },
    },
  };
  const own = c.state.activeProfileId,
    partner = c.state.profiles.find((p) => p.id !== own)!.id;
  const foreign = {
    id: "foreign",
    profileId: partner,
    date: c.today,
    slot: "Otra comida",
    name: "Previous label",
    portions: 1,
    nutrition: other.totals as any,
    food: other,
  };
  c.state.meals.push(foreign);
  await assert.rejects(
    () =>
      executeFoodTool(
        "estimate_food",
        { ...meal, meal_id: "foreign" },
        c,
        service,
      ),
    /este perfil/,
  );
  assert.equal(
    parseState(JSON.stringify(c.state)).meals.find((m) => m.id === "foreign")
      ?.food?.product.source.provider,
    "label",
  );
});
test("the current food tool catalog does not require products, codes or photos", () => {
  const names = FOOD_TOOL_CATALOG.map((t) => t.function.name);
  assert.ok(names.includes("estimate_food"));
  for (const name of [
    "search_foods",
    "get_food_product",
    "record_food",
    "calculate_food",
  ])
    assert.ok(!names.includes(name));
});
test("retired image route rejects requests before invoking any provider", async () => {
  await assert.rejects(
    () => mediaRoute("/api/media/image", {}, {}, "test"),
    (e) => e instanceof MediaError && e.status === 404,
  );
});
test("the agent passes read-only intent to tools for a calorie question", async () => {
  const c = ctx();
  let calls = 0;
  const r = await runAgent(
    {
      state: c.state,
      mode: "food",
      messages: [
        {
          role: "user",
          text: "¿Cuántas calorías tendrían dos tostadas con queso?",
        },
      ],
      today: c.today,
      requestId: "natural-read",
    },
    async () =>
      ++calls === 1
        ? {
            role: "assistant",
            content: "",
            tool_calls: [
              {
                id: "e",
                function: {
                  name: "estimate_food",
                  arguments: { ...meal, mode: "apply", _continue: false },
                },
              },
            ],
          }
        : {
            role: "assistant",
            content:
              "Aproximadamente 280 kcal; asumí dos tostadas medianas con queso.",
          },
    "fixture",
    undefined,
    service,
  );
  assert.ok(r.actions.every((a) => !a.change));
  assert.equal(r.actions[0].foodCalculation?.totals.calories, 280);
  assert.equal(
    calls,
    1,
    "A complete estimate does not require a second model response.",
  );
  assert.match(r.text, /280/);
});
