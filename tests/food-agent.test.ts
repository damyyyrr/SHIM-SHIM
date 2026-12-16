import test from "node:test";
import assert from "node:assert/strict";
import { createInitialState } from "../src/domain/seed";
import { createFoodService } from "../server/foods";
import { executeFoodTool, FOOD_TOOL_CATALOG } from "../server/food-tools";
import { runAgent } from "../server/agent";
import {
  applyChanges,
  applyChangeSet,
  reverseChangeSet,
} from "../src/assistant/changes";
import { parseState } from "../src/data/schema";
import { ToolContext } from "../src/assistant/tools";

const product = {
  code: "1234567890123",
  product_name: "Galletas de prueba",
  brands: "Marca",
  quantity: "120 g",
  nutriments: {
    "energy-kcal_100g": 500,
    proteins_100g: 6,
    carbohydrates_100g: 70,
    fat_100g: 20,
  },
};
function setup() {
  let reads = 0;
  const service = createFoodService({}, async () => {
    reads++;
    return new Response(JSON.stringify({ product }));
  });
  const state = createInitialState();
  const ctx: ToolContext = {
    state,
    now: new Date("2026-12-02T12:00:00Z"),
    today: "2026-12-02",
    availableProfiles: [],
  };
  return { ctx, service, reads: () => reads };
}
test("the food tool surface cannot edit routines or fabricate source nutrients", async () => {
  const { ctx, service } = setup();
  assert.ok(!FOOD_TOOL_CATALOG.some((t) => t.function.name === "log_meal"));
  await assert.rejects(
    () => executeFoodTool("edit_exercise", {}, ctx, service),
    /no está disponible/,
  );
  await assert.rejects(() =>
    executeFoodTool(
      "record_food",
      {
        product_id: "off:1234567890123",
        quantity: { amount: 1, unit: "package" },
        nutrition: { calories: 999 },
      },
      ctx,
      service,
    ),
  );
});
test("calorie questions calculate without changing state, and display their source", async () => {
  const { ctx, service } = setup();
  const before = JSON.stringify(ctx.state);
  const result = await executeFoodTool(
    "calculate_food",
    {
      product_id: "off:1234567890123",
      quantity: { amount: 0.5, unit: "package" },
    },
    ctx,
    service,
  );
  assert.equal(JSON.stringify(result.state), before);
  assert.equal(result.action!.foodCalculation!.totals.calories, 300);
  assert.equal(
    result.action!.foodCalculation!.product.source.provider,
    "openfoodfacts",
  );
});
test("logging and correcting a package use one record and its historical source", async () => {
  const { ctx, service, reads } = setup();
  const first = await executeFoodTool(
    "record_food",
    {
      product_id: "off:1234567890123",
      quantity: { amount: 1, unit: "package" },
    },
    ctx,
    service,
  );
  ctx.state = first.state;
  const meal = ctx.state.meals[0];
  assert.equal(meal.nutrition.calories, 600);
  const corrected = await executeFoodTool(
    "record_food",
    {
      meal_id: meal.id,
      product_id: meal.food!.product.id,
      quantity: { amount: 0.5, unit: "package" },
    },
    ctx,
    service,
  );
  assert.equal(corrected.state.meals.length, 1);
  assert.equal(corrected.state.meals[0].nutrition.calories, 300);
  assert.equal(reads(), 1);
  assert.equal(
    applyChangeSet(corrected.state, reverseChangeSet(corrected.action!.change!))
      .meals[0].nutrition.calories,
    600,
  );
  assert.deepEqual(
    parseState(JSON.stringify(corrected.state)).meals,
    corrected.state.meals,
  );
});
test("estimates stay pending and cannot be logged as verified products", async () => {
  const { ctx, service } = setup();
  const result = await executeFoodTool(
    "prepare_food_estimate",
    {
      name: "Plato casero",
      portion_description: "Un plato mediano, cantidad asumida",
      nutrition: { calories: 500, protein: 20, carbs: 50, fat: 20 },
    },
    ctx,
    service,
  );
  assert.equal(result.action!.status, "pending");
  assert.equal(result.state.meals.length, 0);
  const accepted = applyChangeSet(result.state, result.action!.change!);
  assert.equal(accepted.meals[0].food!.product.source.provider, "estimate");
  await assert.rejects(
    () =>
      executeFoodTool(
        "record_food",
        {
          product_id: accepted.meals[0].food!.product.id,
          quantity: { amount: 1, unit: "serving" },
        },
        ctx,
        service,
      ),
    /identificador/,
  );
});
test("removing meals requires confirmation and cannot target another profile", async () => {
  const { ctx, service } = setup();
  const created = await executeFoodTool(
    "record_food",
    { product_id: "off:1234567890123", quantity: { amount: 30, unit: "g" } },
    ctx,
    service,
  );
  ctx.state = created.state;
  const removal = await executeFoodTool(
    "remove_food",
    { meal_id: ctx.state.meals[0].id },
    ctx,
    service,
  );
  assert.equal(removal.action!.status, "pending");
  assert.equal(removal.state.meals.length, 1);
  ctx.state = { ...ctx.state, activeProfileId: "partner" };
  await assert.rejects(
    () =>
      executeFoodTool(
        "remove_food",
        { meal_id: created.state.meals[0].id },
        ctx,
        service,
      ),
    /tu perfil/,
  );
});
test("food conversations route model calls through only food tools and return atomic patches", async () => {
  const { ctx, service } = setup();
  let calls = 0;
  const result = await runAgent(
    {
      state: ctx.state,
      mode: "food",
      today: ctx.today,
      requestId: "food-turn",
      messages: [
        {
          role: "user",
          text: "Registrá medio paquete del producto confirmado",
        },
      ],
    },
    async (messages, _signal, options) => {
      assert.ok(
        !options!.tools!.some((t) => t.function.name === "update_profile"),
      );
      if (++calls === 1)
        return {
          role: "assistant",
          content: "",
          tool_calls: [
            {
              id: "food-call",
              function: {
                name: "record_food",
                arguments: {
                  product_id: "off:1234567890123",
                  quantity: { amount: 0.5, unit: "package" },
                  _continue: false,
                },
              },
            },
          ],
        };
      assert.ok(
        messages.some((m) => m.role === "tool" && m.content.includes("300")),
      );
      return {
        role: "assistant",
        content: "Registré medio paquete: 300 kcal según la ficha.",
      };
    },
    "test",
    undefined,
    service,
  );
  assert.equal(result.mode, "food");
  assert.equal(ctx.state.meals.length, 0);
  assert.equal(
    applyChanges(
      ctx.state,
      result.actions
        .filter((a) => a.change && a.status === "applied")
        .map((a) => a.change!),
    ).meals[0].nutrition.calories,
    300,
  );
});
test("a failed follow-up prevents committing earlier food mutations in the same turn", async () => {
  const { ctx, service } = setup();
  let round = 0;
  await assert.rejects(
    () =>
      runAgent(
        {
          state: ctx.state,
          mode: "food",
          today: ctx.today,
          requestId: "aborted",
          messages: [{ role: "user", text: "Registrá mis comidas" }],
        },
        async () => {
          if (++round > 1) throw new Error("Provider unavailable");
          return {
            role: "assistant",
            content: "",
            tool_calls: [
              {
                id: "a",
                function: {
                  name: "record_food",
                  arguments: {
                    product_id: "off:1234567890123",
                    quantity: { amount: 30, unit: "g" },
                    _continue: true,
                  },
                },
              },
            ],
          };
        },
        "test",
        undefined,
        service,
      ),
    /Provider unavailable/,
  );
  assert.equal(ctx.state.meals.length, 0);
});

test("reading or calculating does not disable the tools needed to finish a requested write", async () => {
  const { ctx, service } = setup();
  let round = 0;
  const result = await runAgent(
    {
      state: ctx.state,
      mode: "food",
      today: ctx.today,
      requestId: "finish-write",
      messages: [{ role: "user", text: "Registrá 30 gramos" }],
    },
    async (_messages, _signal, options) => {
      round++;
      if (round === 1)
        return {
          role: "assistant",
          content: "",
          tool_calls: [
            {
              id: "read",
              function: {
                name: "calculate_food",
                arguments: {
                  product_id: "off:1234567890123",
                  quantity: { amount: 30, unit: "g" },
                  _continue: false,
                },
              },
            },
          ],
        };
      if (round === 2) {
        assert.equal(options!.allowTools, true);
        return {
          role: "assistant",
          content: "",
          tool_calls: [
            {
              id: "write",
              function: {
                name: "record_food",
                arguments: {
                  product_id: "off:1234567890123",
                  quantity: { amount: 30, unit: "g" },
                  _continue: false,
                },
              },
            },
          ],
        };
      }
      return { role: "assistant", content: "Registrado." };
    },
    "test",
    undefined,
    service,
  );
  assert.equal(
    result.actions.filter((a) => a.change && a.status === "applied").length,
    1,
  );
});

test("estimates cannot use a meal category that would disappear from the diary", async () => {
  const { ctx, service } = setup();
  await assert.rejects(() =>
    executeFoodTool(
      "prepare_food_estimate",
      {
        name: "Prueba",
        portion_description: "Una porción",
        nutrition: { calories: 100, protein: 10, carbs: 10, fat: 1 },
        slot: "invisible-category",
      },
      ctx,
      service,
    ),
  );
  assert.equal(ctx.state.meals.length, 0);
});
