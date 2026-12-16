import test from "node:test";
import assert from "node:assert/strict";
import { assistantActionSchema } from "../src/assistant/schema";
import { providerLimitMessage } from "../src/assistant/usage";
import { createInitialState } from "../src/domain/seed";
import { executeCoachTool } from "../server/coach-tools";
import { runAgent } from "../server/agent";
test("nonexistent citations are rejected and upgrade-today wording is not a daily quota", () => {
  assert.equal(
    assistantActionSchema.safeParse({
      id: "x",
      tool: "x",
      label: "x",
      status: "read",
      evidenceIds: ["invented-study"],
    }).success,
    false,
  );
  assert.match(
    providerLimitMessage(429, "tokens per minute (TPM). Upgrade today", "19"),
    /19 segundos/,
  );
});
test("cancelling a turn after preparing a tool never returns a transaction", async () => {
  const abort = new AbortController();
  await assert.rejects(() =>
    runAgent(
      {
        state: createInitialState(),
        messages: [{ role: "user", text: "hola" }],
        today: "2026-12-02",
        requestId: "abort",
      },
      async () => {
        abort.abort();
        return {
          role: "assistant",
          content: "",
          tool_calls: [
            {
              id: "t",
              function: {
                name: "inspect_app",
                arguments: { section: "overview" },
              },
            },
          ],
        };
      },
      "fixture",
      abort.signal,
    ),
  );
});
test("source-controlled summaries cannot add model-invented progression conditions", async () => {
  const state = createInitialState();
  let calls = 0;
  const result = await runAgent(
    {
      state,
      mode: "coach",
      messages: [{ role: "user", text: "¿Cuándo subo peso?" }],
      today: "2026-12-02",
      requestId: "forecast",
    },
    async () =>
      ++calls === 1
        ? {
            role: "assistant",
            content: "",
            tool_calls: [
              {
                id: "t",
                function: {
                  name: "forecast_progression",
                  arguments: { _continue: false },
                },
              },
            ],
          }
        : {
            role: "assistant",
            content: "Subí siempre después de dos sesiones consecutivas.",
          },
    "fixture",
  );
  assert.ok(!result.text.includes("dos sesiones consecutivas"));
  assert.match(result.text, /sin una fecha|fecha garantizada/);
  assert.ok(result.actions.some((a) => a.forecasts));
});
