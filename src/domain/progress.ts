import { planDays } from './four-day-plan';
import type { AppState, Session } from './types';

export function trainingHistory(state: AppState) {
  const sessions = state.sessions
    .filter(s => s.profileId === state.activeProfileId && s.finishedAt && !s.sample)
    .sort((a, b) => Date.parse(b.finishedAt!) - Date.parse(a.finishedAt!));
  const days = planDays(state);
  const exercises = days.flatMap(day => day.exercises);
  const ids = new Set(exercises.map(e => e.id));
  const latest = sessions
    .map(s => s.exercises.find(item =>
      ids.has(item.exercise.id) && item.sets.some(set => set.done)))
    .find(Boolean);
  return { sessions, days, exercises, defaultId: latest?.exercise.id ?? exercises[0]?.id };
}

// The chart runs oldest to newest. Leave out sessions without completed sets
// for this exercise, but keep genuine zero-weight sets.
export function exerciseProgress(sessions: Session[], exerciseId: string) {
  return [...sessions].reverse().flatMap(session => {
    const sets = session.exercises
      .filter(item => item.exercise.id === exerciseId)
      .flatMap(item => item.sets.filter(set => set.done));
    if (!sets.length) return [];
    return [{
      time: Date.parse(session.finishedAt!),
      weight: Math.max(...sets.map(set => set.weight)),
      reps: sets.reduce((sum, set) => sum + set.reps, 0),
      volume: sets.reduce((sum, set) => sum + set.weight * set.reps, 0),
    }];
  });
}
