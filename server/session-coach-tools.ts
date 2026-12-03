import { z } from "zod";
import { ToolContext, ToolResult } from "../src/assistant/tools";
import { id, Session } from "../src/domain/types";
import { startSession } from "../src/domain/training";
import {
  shortenSession,
  estimatedMinutes,
  weeklyReview,
} from "../src/domain/session-coach";
import { confirmedEquipment } from "../src/domain/gym";
const schemas = {
  adapt_session: z
    .object({
      routine_id: z.string(),
      minutes: z.number().int().min(10).max(180),
      priority_exercise_ids: z.array(z.string()).max(30).optional(),
    })
    .strict(),
  replace_equipment: z
    .object({
      routine_id: z.string(),
      exercise_id: z.string(),
      equipment_id: z.string(),
      scope: z.enum(["session", "routine"]),
      reason: z.string().min(1).max(500),
    })
    .strict(),
  review_training_week: z.object({}).strict(),
};
export const SESSION_COACH_CATALOG = Object.entries(schemas).map(
  ([name, schema]) => ({
    type: "function" as const,
    function: {
      name,
      description: (
        {
          adapt_session:
            "Prepara una sesión temporal más corta conservando prioridades y series hechas. Estima 45s por serie más descanso y 5min de preparación. No cambia la rutina.",
          replace_equipment:
            "Propone reemplazo por equipo confirmado. Elegir alcance temporal session o permanente routine; no transfiere cargas. Consultar al usuario si falta confirmar compatibilidad del movimiento.",
          review_training_week:
            "Resume siete días de sesiones reales: constancia, series, RIR ausente y técnica. No modifica el plan.",
        } as Record<string, string>
      )[name],
      parameters: { ...z.toJSONSchema(schema), $schema: undefined },
    },
  }),
);
export function executeSessionCoach(
  name: string,
  raw: unknown,
  ctx: ToolContext,
): ToolResult {
  const pid = ctx.state.activeProfileId;
  if (name === "review_training_week") {
    schemas.review_training_week.parse(raw);
    return {
      state: ctx.state,
      output: weeklyReview(ctx.state, ctx.today),
      action: {
        id: id(),
        tool: name,
        label: "Revisé tu semana de entrenamiento",
        status: "read",
      },
    };
  }
  const args = (
    name === "adapt_session" ? schemas.adapt_session : schemas.replace_equipment
  ).parse(raw);
  const routine = ctx.state.routines.find(
    (r) => r.id === args.routine_id && r.profileId === pid,
  );
  if (!routine) throw Error("No encontré la rutina en este perfil.");
  const beforeSession = ctx.state.activeSessions[pid];
  if (beforeSession && beforeSession.routineId !== routine.id)
    throw Error(
      "Hay otra rutina en curso. Terminá o cancelá esa sesión antes.",
    );
  let after: unknown,
    before: unknown,
    collection: "activeSessions" | "routines",
    patchId: string,
    label: string;
  if (name === "adapt_session") {
    const a = schemas.adapt_session.parse(raw);
    const s =
      beforeSession ?? startSession(routine, ctx.state.sessions, ctx.now);
    after = shortenSession(s, a.minutes, a.priority_exercise_ids);
    before = beforeSession ?? null;
    collection = "activeSessions";
    patchId = pid;
    label = `Sesión de hoy · aproximadamente ${estimatedMinutes(after as Session)} min (rutina sin cambios)`;
  } else {
    const a = schemas.replace_equipment.parse(raw),
      profile = ctx.state.profiles.find((p) => p.id === pid)!;
    const target = confirmedEquipment(profile.gym).find(
      (e) => e.id === a.equipment_id,
    );
    if (!target || !profile.gym)
      throw Error("El equipo debe estar confirmado y activo en tu gimnasio.");
    const original = routine.exercises.find((e) => e.id === a.exercise_id);
    if (!original) throw Error("No encontré ese ejercicio.");
    const replacement = {
      ...original,
      name: target.name,
      initialWeight: 0,
      increment: target.load.increment ?? 1,
      equipment: { gymId: profile.gym.id, snapshot: structuredClone(target) },
      notes: `${original.notes}\nCambio: ${a.reason}. Carga por confirmar; no se transfirió el peso anterior.`,
    };
    if (a.scope === "routine") {
      before = routine;
      after = {
        ...routine,
        exercises: routine.exercises.map((e) =>
          e.id === original.id ? replacement : e,
        ),
      };
      collection = "routines";
      patchId = routine.id;
      label = "Cambio permanente de equipo · carga por confirmar";
    } else {
      const s =
        beforeSession ?? startSession(routine, ctx.state.sessions, ctx.now);
      const item = s.exercises.find((e) => e.exercise.id === original.id);
      if (!item || item.sets.some((s) => s.done))
        throw Error(
          "No se puede reemplazar un ejercicio con series ya registradas.",
        );
      const next = structuredClone(s);
      const e = next.exercises.find((e) => e.exercise.id === original.id)!;
      e.exercise = replacement;
      e.sets = e.sets.map((s) => ({ ...s, weight: 0, rir: null, done: false }));
      after = next;
      before = beforeSession ?? null;
      collection = "activeSessions";
      patchId = pid;
      label = "Reemplazo solo para hoy · carga por confirmar";
    }
  }
  const change = {
    id: id(),
    profileId: pid,
    label,
    patches: [{ collection, id: patchId, before, after }],
  };
  return {
    state: ctx.state,
    output: {
      proposed: true,
      label,
      details: after,
      assumptions:
        "Tiempo aproximado; no incluye espera por máquinas. Confirmá movimiento, regulación y carga con el instructor.",
    },
    action: { id: id(), tool: name, label, status: "pending", change },
  };
}
