import { AppState, Session } from "./types";
import{cloneData}from'./clone';
export function estimatedMinutes(session: Session) {
  return Math.ceil(
    5 +
      session.exercises.reduce(
        (n, e) => n + (e.sets.length * (45 + e.exercise.restSeconds)) / 60,
        0,
      ),
  );
}
export function shortenSession(
  session: Session,
  minutes: number,
  priorityIds: string[] = [],
) {
  if (minutes < 10 || minutes > 180 || !Number.isInteger(minutes))
    throw Error("Elegí entre 10 y 180 minutos.");
  if (
    priorityIds.some(
      (id) => !session.exercises.some((e) => e.exercise.id === id),
    )
  )
    throw Error("No encontré un ejercicio prioritario.");
  const next = cloneData(session);
  // Preserve completed work and priorities. Remove last uncompleted accessory sets first.
  const order = [...next.exercises]
    .reverse()
    .sort(
      (a, b) =>
        Number(priorityIds.includes(a.exercise.id)) -
        Number(priorityIds.includes(b.exercise.id)),
    );
  for (const e of order) {
    while (
      estimatedMinutes(next) > minutes &&
      e.sets.length > 1 &&
      !e.sets.at(-1)!.done
    )
      e.sets.pop();
  }
  for (const e of order) {
    if (estimatedMinutes(next) <= minutes) break;
    if (
      !priorityIds.includes(e.exercise.id) &&
      !e.sets.some((s) => s.done) &&
      next.exercises.length > 1
    )
      next.exercises = next.exercises.filter((x) => x !== e);
  }
  if (estimatedMinutes(next) > minutes)
    throw Error(
      "No entra en ese tiempo sin quitar prioridades o series ya realizadas. Elegí menos prioridades o más tiempo.",
    );
  next.exercises.forEach((e) => (e.exercise.sets = e.sets.length));
  return next;
}
export function weeklyReview(state: AppState, today: string) {
  const end = new Date(`${today}T23:59:59Z`).getTime(),
    start = end - 7 * 86400000;
  const s = state.sessions.filter(
    (s) =>
      s.profileId === state.activeProfileId &&
      !s.sample &&
      s.finishedAt &&
      Date.parse(s.finishedAt) > start &&
      Date.parse(s.finishedAt) <= end,
  );
  const sets = s.flatMap((s) =>
    s.exercises.flatMap((e) => e.sets.filter((x) => x.done)),
  );
  return {
    from: new Date(start + 1).toISOString().slice(0, 10),
    through: today,
    realSessions: s.length,
    completedSets: sets.length,
    setsWithoutRir: sets.filter((s) => s.rir === null).length,
    techniqueFlags: s.flatMap((s) => s.exercises).filter((e) => !e.technique)
      .length,
    goal: state.profiles.find((p) => p.id === state.activeProfileId)?.goal,
    note: "Solo registros reales finalizados. Una semana sin registros no demuestra falta de esfuerzo. No implica cambiar el plan.",
  };
}
