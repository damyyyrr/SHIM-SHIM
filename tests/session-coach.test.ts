import test from "node:test";
import assert from "node:assert/strict";
import { createInitialState } from "../src/domain/seed";
import { startSession } from "../src/domain/training";
import {
  shortenSession,
  estimatedMinutes,
  weeklyReview,
} from "../src/domain/session-coach";
import { executeSessionCoach } from "../server/session-coach-tools";
test("shortened sessions preserve completed work and leave routines untouched", () => {
  const state = createInitialState(),
    r = state.routines.find((r) => r.profileId === state.activeProfileId)!,
    s = startSession(r, []);
  s.exercises[0].sets[0].done = true;
  const raw = JSON.stringify(r),
    short = shortenSession(s, 15, [s.exercises[0].exercise.id]);
  assert.ok(estimatedMinutes(short) <= 15);
  assert.ok(short.exercises[0].sets[0].done);
  assert.equal(JSON.stringify(r), raw);
  assert.equal(s.exercises[0].sets.length, r.exercises[0].sets);
});
test("session adaptation only proposes and weekly review excludes sample and partner sessions", () => {
  const state = createInitialState(),
    r = state.routines.find((r) => r.profileId === state.activeProfileId)!;
  const result = executeSessionCoach(
    "adapt_session",
    { routine_id: r.id, minutes: 40 },
    { state, today: "2026-12-02", now: new Date(), availableProfiles: [] },
  );
  assert.equal(result.action?.status, "pending");
  assert.equal(result.action?.change?.patches[0].collection, "activeSessions");
  assert.equal(weeklyReview(state, "2026-12-02").realSessions, 0);
  assert.throws(() =>
    executeSessionCoach(
      "replace_equipment",
      {
        routine_id: r.id,
        exercise_id: r.exercises[0].id,
        equipment_id: "invented",
        scope: "session",
        reason: "occupied",
      },
      { state, today: "2026-12-02", now: new Date(), availableProfiles: [] },
    ),
  );
});
