import test from "node:test";
import assert from "node:assert/strict";
import { addPlan, hasPlan, isRestDay, migrateTrainingPlan, newTrainingState, nextRoutine } from "../src/domain/four-day-plan";
import { createInitialState } from "../src/domain/seed";
import { startSession } from "../src/domain/training";
import { parseState } from "../src/data/schema";

test("the A/B week shares progression across repeat days and skips rest days", () => {
  const state = parseState(JSON.stringify(newTrainingState()));
  const [a, b] = state.routines;
  assert.equal(state.routines.length, 2);
  assert.deepEqual(state.routines.map(r => r.exercises.length), [8, 9]);
  assert.deepEqual(state.routines.map(r => r.exercises.reduce((n, e) => n + e.sets, 0)), [20, 22]);
  assert.ok(state.routines.every(r => r.exercises.every(e => e.minReps === 8 && e.maxReps === 10 && !e.holdSeconds)));
  assert.deepEqual(state.profiles[0].coach?.days, [1, 2, 4, 5]);
  const week = Array.from({ length: 7 }, (_, i) => new Date(2026, 11, 14 + i, 12));
  assert.deepEqual(week.map(d => nextRoutine(state, d).id), [a, b, a, a, b, a, a].map(r => r.id));
  assert.deepEqual(week.map(isRestDay), [false, false, true, false, false, true, true]);
  const session = startSession(a, [], week[0]);
  Object.assign(session.exercises[0].sets[0], { done: true, weight: 32, reps: 9 });
  state.sessions.push({ ...session, finishedAt: week[0].toISOString() });
  assert.equal(nextRoutine(state, week[0]), b);
  const thursday = startSession(nextRoutine(state, week[3]), state.sessions);
  assert.equal(thursday.exercises[0].sets[0].weight, 32);
});

test("upgrading removes only the owner's old templates and keeps recent loads, workouts and edits", () => {
  const state = createInitialState();
  const personal = { ...state.routines[0], id: "personal", name: "Movilidad", sample: false };
  const others = state.routines.filter(r => r.profileId !== "me");
  const old = [1, 2, 3, 4].map(n => ({
    ...personal, name: "Plan anterior", id: `plan-definitivo-me-${n}`,
    exercises: [{ ...personal.exercises[0], id: `press-${n}`, name: "Leg Press", initialWeight: 50 + n }],
  }));
  state.routines = [...old, ...others, personal];
  const completed = startSession(old[3], []);
  Object.assign(completed.exercises[0].sets[0], { weight: 87, done: true });
  state.sessions.push({ ...completed, finishedAt: new Date().toISOString() });
  state.activeSessions.me = startSession(old[2], []);
  state.activeProfileId = "partner";
  const migrated = migrateTrainingPlan(parseState(JSON.stringify(state)));
  assert.equal(migrated.activeProfileId, "partner");
  assert.deepEqual(migrated.profiles[1], state.profiles[1]);
  assert.deepEqual(migrated.routines.slice(2), [personal]);
  assert.deepEqual(migrated.sessions, state.sessions.filter(s => !s.sample));
  assert.deepEqual(migrated.activeSessions, state.activeSessions);
  const press = migrated.routines[0].exercises.find(e => e.name === "Leg Press")!;
  assert.equal(press.initialWeight, 54);
  assert.equal(press.id, "press-4");
  assert.equal(startSession(migrated.routines[0], migrated.sessions).exercises[5].sets[0].weight, 87);
  migrated.activeProfileId = "me";
  assert.ok(hasPlan(migrated));
  migrated.routines[0].exercises[0].initialWeight = 25;
  migrated.routines.splice(1, 1);
  const reloaded = migrateTrainingPlan(parseState(JSON.stringify(migrated)));
  assert.deepEqual(reloaded, migrated);
  const restored = addPlan(reloaded);
  assert.equal(restored.routines[0].exercises[0].initialWeight, 25);
  assert.deepEqual(addPlan(restored), restored);
});

test("an old timed session is still readable after replacing its routine", () => {
  const state = newTrainingState();
  const old = state.routines[1];
  old.id = "plan-definitivo-me-2";
  Object.assign(old.exercises[0], { name: "Plancha abdominal", holdSeconds: [30, 45] });
  const session = startSession(old, []);
  Object.assign(session.exercises[0].sets[0], { done: true, seconds: 41 });
  state.activeSessions.me = session;
  const saved = migrateTrainingPlan(parseState(JSON.stringify(state)));
  assert.equal(saved.activeSessions.me.exercises[0].sets[0].seconds, 41);
  assert.ok(hasPlan(saved));
});
