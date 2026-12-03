import test from "node:test";
import assert from "node:assert/strict";
import { sameEquipment, loadKey } from "../src/domain/equipment-training";
import { suggestProgression } from "../src/domain/training";
test("machine identities and load conventions prevent transferring progression", () => {
  const base: any = {
    id: "e",
    sets: 1,
    minReps: 8,
    maxReps: 12,
    initialWeight: 5,
    increment: 2,
    targetRir: 2,
  };
  const a = {
    ...base,
    equipment: {
      gymId: "g",
      snapshot: { id: "a", load: { unit: "kg", convention: "total" } },
    },
  };
  const b = {
    ...a,
    equipment: {
      ...a.equipment,
      snapshot: { ...a.equipment.snapshot, id: "b" },
    },
  };
  assert.equal(sameEquipment(a, b), false);
  assert.notEqual(loadKey(a), loadKey(b));
  assert.equal(
    suggestProgression(a, {
      exercise: b,
      technique: true,
      sets: [{ id: "s", weight: 80, reps: 12, rir: 2, done: true }],
    }).weight,
    5,
  );
});
