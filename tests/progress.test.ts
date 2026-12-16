import test from 'node:test';
import assert from 'node:assert/strict';
import { parseState } from '../src/data/schema';
import { migrateTrainingPlan, newTrainingState } from '../src/domain/four-day-plan';
import { exerciseProgress, trainingHistory } from '../src/domain/progress';
import { createInitialState } from '../src/domain/seed';
import { startSession } from '../src/domain/training';

test('loading an old backup clears only marked examples and keeps personal records', () => {
  const legacy = createInitialState();
  const workout = startSession(legacy.routines[0], []);
  workout.exercises[0].sets[0].done = true;
  const saved = { ...workout, finishedAt: new Date().toISOString() };
  legacy.sessions.push(saved);
  legacy.activeSessions.me = startSession(legacy.routines[0], []);
  legacy.activeSessions.partner = { ...startSession(legacy.routines[2], []), sample: true };
  const migrated = migrateTrainingPlan(parseState(JSON.stringify(legacy)));
  assert.deepEqual(migrated.sessions, [saved]);
  assert.deepEqual(migrated.activeSessions, { me: legacy.activeSessions.me });
  assert.equal(migrated.routines.some(r => r.sample), false);
  const { exercises, sessions, days } = trainingHistory(migrated);
  assert.deepEqual(days.map(d => [d.key, d.exercises.length]), [['A', 8], ['B', 9]]);
  assert.equal(exercises.some(e => e.name === 'Press de banca'), false);
  assert.deepEqual(sessions, [saved]);
  assert.deepEqual(migrateTrainingPlan(migrated), migrated);
});

test('the picker follows the current A/B exercises even before the first workout', () => {
  const state = newTrainingState();
  const [a, b] = state.routines;
  state.routines.push({ ...a, id: 'personal', name: 'Extra', exercises: [
    { ...a.exercises[0], id: 'other', name: 'Press de banca' },
  ] });
  state.sessions = createInitialState().sessions;
  assert.deepEqual(trainingHistory(state).sessions, []);
  assert.equal(trainingHistory(state).exercises.length, 17);
  a.exercises.shift();
  b.exercises[0].name = 'Jalón personalizado';
  assert.deepEqual(trainingHistory(state).exercises, [...a.exercises, ...b.exercises]);
  state.activeProfileId = 'partner';
  assert.deepEqual(trainingHistory(state).exercises, []);
});

test('progress uses only completed sets per exercise and session in chronological order', () => {
  const state = newTrainingState();
  const b = state.routines[1];
  const first = startSession(b, []);
  const last = startSession(b, []);
  Object.assign(first.exercises[1].sets[0], { done: true, weight: 0, reps: 8 });
  Object.assign(last.exercises[1].sets[0], { done: true, weight: 30, reps: 10 });
  Object.assign(last.exercises[1].sets[1], { done: true, weight: 32.5, reps: 8 });
  Object.assign(last.exercises[1].sets[2], { done: false, weight: 120, reps: 12 });
  Object.assign(last.exercises[2].sets[0], { done: true, weight: 90, reps: 9 });
  const earlier = { ...first, finishedAt: '2026-12-01T12:00:00Z' };
  const later = { ...last, finishedAt: '2026-12-04T12:00:00Z' };
  state.sessions = [earlier, last, later, { ...later, sample: true }, { ...later, profileId: 'partner' }];
  const { sessions, defaultId } = trainingHistory(state);
  assert.deepEqual(sessions, [later, earlier]);
  assert.equal(defaultId, b.exercises[1].id);
  assert.deepEqual(exerciseProgress(sessions, b.exercises[0].id), []);
  assert.deepEqual(exerciseProgress(sessions, b.exercises[1].id), [
    { time: Date.parse(earlier.finishedAt), weight: 0, reps: 8, volume: 0 },
    { time: Date.parse(later.finishedAt), weight: 32.5, reps: 18, volume: 560 },
  ]);
});
