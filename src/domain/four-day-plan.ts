import { defaultCoachProfile } from "./coach-profile";
import { AppState, Exercise, Routine, localDateKey } from "./types";

type Template = {
  key: "A" | "B";
  weekdays: number[];
  name: string;
  focus: string;
  exercises: [name: string, sets: number, muscle: string][];
};

const templates: Template[] = [
  {
    key: "A",
    weekdays: [1, 4],
    name: "Día A · Lunes y jueves",
    focus: "Pecho, hombros, tríceps, cuádriceps y gemelos",
    exercises: [
      ["Chest Press", 3, "Pecho"],
      ["Incline Chest Press", 2, "Pecho superior"],
      ["Shoulder Press Machine", 2, "Hombro anterior"],
      ["Vuelos laterales con mancuernas", 3, "Hombro lateral"],
      ["Triceps Extension Machine", 2, "Tríceps"],
      ["Leg Press", 3, "Cuádriceps"],
      ["Leg Extension", 2, "Cuádriceps"],
      ["Gemelos en prensa (Calf Press)", 3, "Gemelos"],
    ],
  },
  {
    key: "B",
    weekdays: [2, 5],
    name: "Día B · Martes y viernes",
    focus: "Espalda, bíceps, hombro posterior, cadena posterior y abdomen",
    exercises: [
      ["Lat Pulldown", 3, "Espalda"],
      ["Seated Row", 3, "Espalda"],
      ["Reverse Pec Deck", 2, "Hombro posterior"],
      ["Biceps Curl Machine", 3, "Bíceps"],
      ["Seated Leg Curl", 3, "Isquiotibiales"],
      ["Glute Machine", 2, "Glúteos"],
      ["Hip Adductor", 2, "Aductores"],
      ["Hip Abductor", 2, "Abductores"],
      ["Abdominal Crunch Machine", 2, "Abdomen"],
    ],
  },
];

const routineId = (profileId: string, template: Template) =>
  `plan-ab-${profileId}-${template.key}`;

function isPreviousPlan(r: Routine, profileId: string) {
  return r.profileId === profileId && [1, 2, 3, 4].some(
    day => r.id === `plan-definitivo-${profileId}-${day}`,
  );
}

export function hasPlan(state: AppState) {
  return templates.every(t => state.routines.some(r =>
    r.profileId === state.activeProfileId && r.id === routineId(state.activeProfileId, t)));
}

export function planDays(state: AppState) {
  const profileId = state.activeProfileId;
  return templates.flatMap(template => {
    const routine = state.routines.find(r => !r.sample && r.profileId === profileId &&
      r.id === routineId(profileId, template));
    return routine ? [{ key: template.key, exercises: routine.exercises }] : [];
  });
}

function installPlan(state: AppState, profileId: string): AppState {
  const old = state.routines.filter(r => isPreviousPlan(r, profileId));
  const previous = old.flatMap(r => r.exercises);
  // Some movements had separate IDs on different days. Keep the most recently
  // trained variant so lastPerformance still finds its original session.
  const recent = state.sessions
    .filter(s => s.profileId === profileId && s.finishedAt && !s.sample)
    .sort((a, b) => Date.parse(b.finishedAt!) - Date.parse(a.finishedAt!))
    .flatMap(s => s.exercises.filter(e => e.sets.some(set => set.done)));
  const plan = templates.map((template): Routine => {
    const id = routineId(profileId, template);
    const saved = state.routines.find(r => r.profileId === profileId && r.id === id);
    if (saved) return saved;
    const exercises = template.exercises.map(([name, sets, muscle], index): Exercise => {
      const matches = previous.filter(e => e.name === name && !e.holdSeconds);
      const latest = recent.find(item => matches.some(e => e.id === item.exercise.id));
      const source = matches.find(e => e.id === latest?.exercise.id)
        ?? matches.find(e => e.initialWeight > 0) ?? matches[0];
      return {
        id: source?.id ?? `${id}-${index + 1}`,
        name, sets, minReps: 8, maxReps: 10,
        initialWeight: source?.initialWeight ?? 0,
        increment: source?.increment ?? 2.5,
        targetRir: source?.targetRir ?? 2,
        restSeconds: source?.restSeconds ?? 90,
        ...(source?.equipment && { equipment: source.equipment }),
        notes: muscle,
      };
    });
    return { id, profileId, name: template.name, focus: template.focus, exercises };
  });
  return {
    ...state,
    profiles: state.profiles.map(p => p.id !== profileId ? p : {
      ...p, weeklyTarget: 4,
      coach: { ...(p.coach ?? defaultCoachProfile), days: [1, 2, 4, 5] },
    }),
    routines: [...plan, ...state.routines.filter(r =>
      r.profileId !== profileId || (!isPreviousPlan(r, profileId) &&
        !r.sample && !plan.some(day => day.id === r.id)))],
  };
}

export function addPlan(state: AppState) {
  return installPlan(state, state.activeProfileId);
}

// Upgrade just the owner's original plan, even when another profile is open.
// Once the old IDs are gone, subsequent loads respect edits and deletions.
export function migrateTrainingPlan(state: AppState) {
  const owner = state.routines.filter(r => r.profileId === "me");
  const upgraded = owner.some(r => isPreviousPlan(r, "me")) ||
    (owner.length > 0 && owner.every(r => r.sample))
    ? installPlan(state, "me")
    : state;
  // Remove legacy demo data only after identifying sample-only installations.
  // Real sessions can refer to a demo or deleted routine and remain valid.
  return {
    ...upgraded,
    routines: upgraded.routines.filter(r => !r.sample),
    sessions: upgraded.sessions.filter(s => !s.sample),
    activeSessions: Object.fromEntries(
      Object.entries(upgraded.activeSessions).filter(([, s]) => !s.sample),
    ),
  };
}

export function newTrainingState(): AppState {
  return addPlan({
    version: 1, activeProfileId: "me",
    profiles: [{ id: "me", name: "Tu perfil", goal: "muscle", weeklyTarget: 4,
      nutritionTargets: { calories: 0, protein: 0, carbs: 0, fat: 0 } }],
    routines: [], sessions: [], activeSessions: {}, meals: [], messages: [],
  });
}

export function isRestDay(now = new Date()) {
  return !templates.some(t => t.weekdays.includes(now.getDay()));
}

export function nextRoutine(state: AppState, now = new Date()) {
  const profileId = state.activeProfileId;
  const routines = state.routines.filter(r => r.profileId === profileId);
  const active = state.activeSessions[profileId];
  if (active) return routines.find(r => r.id === active.routineId) ?? routines[0];
  for (let offset = 0; offset <= 7; offset++) {
    const template = templates.find(t => t.weekdays.includes((now.getDay() + offset) % 7));
    if (!template) continue;
    const routine = routines.find(r => r.id === routineId(profileId, template));
    if (!routine) continue;
    if (offset === 0 && state.sessions.some(s => s.profileId === profileId &&
      s.routineId === routine.id && !s.sample && s.finishedAt &&
      localDateKey(new Date(s.finishedAt)) === localDateKey(now))) continue;
    return routine;
  }
  return routines[0];
}
