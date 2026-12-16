import assert from "node:assert/strict";
import { createInitialState } from "../src/domain/seed";
import { applyChanges } from "../src/assistant/changes";
import { assistantResponseSchema } from "../src/assistant/schema";
import { id, localDateKey } from "../src/domain/types";
async function main() {
  if (process.env.RUN_LIVE_EVAL !== "1")
    throw Error(
      "RUN_LIVE_EVAL=1 habilita esta prueba real y consume cuota de Groq.",
    );
  const base = process.env.AI_SMOKE_URL ?? "http://127.0.0.1:8792";
  let state = createInitialState();
  const messages: { role: "user" | "assistant"; text: string }[] = [];
  const results: unknown[] = [];
  const cases = [
    {
      text: "¿Cuántas calorías y macros tendría un plato mediano de arroz con pollo? No lo registres.",
      kind: "read",
    },
    { text: "Comí dos tostadas con queso y un café.", kind: "record" },
    {
      text: "En realidad eran tres tostadas con queso, el café igual. Corregí lo anterior.",
      kind: "correct",
    },
  ];
  let mealId: string | undefined;
  let originalCalories = 0;
  for (const [i, item] of cases.entries()) {
    if (i) await new Promise((r) => setTimeout(r, 25000));
    messages.push({ role: "user", text: item.text });
    const start = Date.now();
    const response = await fetch(base + "/api/assistant", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        requestId: id(),
        mode: "food",
        state,
        today: localDateKey(),
        messages,
      }),
      signal: AbortSignal.timeout(240000),
    });
    const data = await response.json();
    assert.equal(response.status, 200, JSON.stringify(data));
    const result = assistantResponseSchema.parse(data);
    const changes = result.actions
      .filter((a) => a.status === "applied" && a.change)
      .map((a) => a.change!);
    if (item.kind === "read") {
      assert.equal(changes.length, 0);
      assert.ok(result.actions.some((a) => a.foodCalculation));
    } else {
      assert.ok(
        changes.length > 0,
        "Debe registrar/corregir lo consumido sin pedir pesos innecesarios.",
      );
      state = applyChanges(state, changes);
      if (item.kind === "record") {
        const added = changes
          .flatMap((c) => c.patches)
          .find((p) => p.collection === "meals" && p.before === null);
        assert.ok(added);
        mealId = added.id;
        originalCalories = state.meals.find((m) => m.id === mealId)!.nutrition
          .calories;
      } else {
        assert.ok(
          changes.some((c) =>
            c.patches.some((p) => p.id === mealId && p.before !== null),
          ),
        );
        assert.equal(state.meals.filter((m) => m.id === mealId).length, 1);
        const calories = state.meals.find((m) => m.id === mealId)!.nutrition
          .calories;
        assert.ok(
          calories > originalCalories && calories < originalCalories * 2,
          "Cambiar dos a tres tostadas no debe triplicar toda la comida.",
        );
      }
    }
    messages.push({ role: "assistant", text: result.text });
    const report = {
      kind: item.kind,
      text: result.text,
      actions: result.actions.map((a) => ({ tool: a.tool, status: a.status })),
      usage: result.usage,
      elapsedMs: Date.now() - start,
    };
    results.push(report);
    console.log(JSON.stringify(report));
  }
  console.log("Natural language preview, recording and correction passed.");
}
void main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
