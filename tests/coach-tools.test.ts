import test from "node:test";
import assert from "node:assert/strict";
import { createInitialState } from "../src/domain/seed";
import { executeCoachTool } from "../server/coach-tools";
import { runAgent } from "../server/agent";
function ctx() {
  const state = createInitialState();
  return { state, today: "2026-12-02", now: new Date(), availableProfiles: [] };
}
test("coach cannot edit meals or profiles and even explicit apply creates a pending proposal", () => {
  const c = ctx(),
    r = c.state.routines.find((r) => r.profileId === c.state.activeProfileId)!;
  assert.throws(() => executeCoachTool("save_meal", {}, c));
  assert.throws(() => executeCoachTool("update_profile", {}, c));
  const result = executeCoachTool(
    "edit_exercise",
    {
      routine_id: r.id,
      exercise_id: r.exercises[0].id,
      operation: "update",
      changes: { sets: 2 },
      mode: "apply",
    },
    c,
  );
  assert.equal(result.action?.status, "pending");
  assert.deepEqual(result.state, c.state);
});
test("coach context excludes partner and nutrition records", () => {
  const c = ctx(),
    result = executeCoachTool("inspect_training", {}, c);
  const data: any = result.output;
  assert.ok(!("meals" in data));
  assert.ok(
    data.routines.every((r: any) => r.profileId === c.state.activeProfileId),
  );
  assert.ok(!("foodLibrary" in data.profile));
});
test("coach attaches reviewed citations and reports actual model usage", async () => {
  const c = ctx();
  const result = await runAgent(
    {
      state: c.state,
      mode: "coach",
      messages: [{ role: "user", text: "¿Cuándo aumentar peso?" }],
      today: c.today,
      requestId: "coach-test",
    },
    async () => ({
      role: "assistant",
      content: "Revisemos tus registros antes de decidir.",
      usage: { inputTokens: 80, outputTokens: 12 },
    }),
    "fixture",
  );
  assert.ok(result.actions.some((a) => a.evidenceIds?.includes("progression")));
  assert.equal(result.usage?.inputTokens, 80);
  assert.equal(result.usage?.calls, 1);
});
