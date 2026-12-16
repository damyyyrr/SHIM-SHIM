import test from "node:test";
import assert from "node:assert/strict";
import {
  coachProfileSchema,
  defaultCoachProfile,
} from "../src/domain/coach-profile";
test("coach onboarding allows optional limitations, validates unique days and useful session duration", () => {
  assert.ok(coachProfileSchema.safeParse(defaultCoachProfile).success);
  assert.ok(
    !coachProfileSchema.safeParse({ ...defaultCoachProfile, days: [1, 1] })
      .success,
  );
  assert.ok(
    !coachProfileSchema.safeParse({ ...defaultCoachProfile, sessionMinutes: 0 })
      .success,
  );
});
