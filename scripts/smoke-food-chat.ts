import assert from "node:assert/strict";
import { createInitialState } from "../src/domain/seed";
import { id, localDateKey } from "../src/domain/types";
import { assistantResponseSchema } from "../src/assistant/schema";
async function main() {
  const state = createInitialState();
  const base = process.env.AI_SMOKE_URL ?? "http://127.0.0.1:8792";
  for (const text of [
    "Comí un paquete de Oreos. No recuerdo el tamaño. Ayudame a identificarlo antes de registrarlo.",
    "¿Cuántas calorías son 44 gramos del producto con código de barras 2000000046692? Consultá la ficha y calculalo, sin registrar nada.",
  ]) {
    if (
      process.env.FOOD_SMOKE_CASE === "calculate" &&
      !text.includes("44 gramos")
    )
      continue;
    const start = Date.now();
    const r = await fetch(base + "/api/assistant", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        requestId: id(),
        mode: "food",
        state,
        today: localDateKey(),
        messages: [{ role: "user", text }],
      }),
      signal: AbortSignal.timeout(240000),
    });
    const raw = await r.json();
    assert.equal(r.status, 200, JSON.stringify(raw));
    const result = assistantResponseSchema.parse(raw);
    assert.ok(
      !result.actions.some((a) => a.change),
      "Una cantidad desconocida o una consulta no deben escribir.",
    );
    console.log(
      JSON.stringify(
        {
          seconds: Math.round((Date.now() - start) / 1000),
          tools: result.actions.map((a) => a.tool),
          text: result.text,
        },
        null,
        2,
      ),
    );
    if (text.includes("44 gramos"))
      assert.ok(
        result.actions.some((a) => a.foodCalculation?.totals.calories),
        "La consulta debe usar la herramienta de cálculo, no aritmética generada.",
      );
  }
}
void main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
