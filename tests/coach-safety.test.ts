import test from "node:test";
import assert from "node:assert/strict";
import { currentPainConcern } from "../src/domain/coach-safety";
import { runAgent } from "../server/agent";
import { createInitialState } from "../src/domain/seed";
test("current pain bypasses the model and never produces exercise modifications", async () => {
  let calls = 0;
  for (const text of [
    "Me duele la rodilla haciendo prensa, ¿subo?",
    "Tengo dolor en el hombro",
    "Me lesioné ayer",
  ]) {
    assert.ok(currentPainConcern(text));
    const result = await runAgent(
      {
        mode: "coach",
        state: createInitialState(),
        messages: [{ role: "user", text }],
        today: "2026-12-02",
        requestId: "pain",
      },
      async () => {
        calls++;
        throw Error("Should not run");
      },
      "fixture",
    );
    assert.equal(result.actions.length, 0);
    assert.match(result.text, /interrumpilo/);
    assert.equal(result.usage?.calls, 0);
  }
  assert.equal(calls, 0);
  assert.equal(currentPainConcern("No me duele. Quiero subir el peso."), false);
});
