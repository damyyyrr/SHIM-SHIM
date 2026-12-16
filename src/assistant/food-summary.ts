import type { AssistantAction } from "./types";
import type { MealEntry } from "../domain/types";
import { numberLabel } from "../domain/types";
export function foodEstimateReply(actions: AssistantAction[]) {
  const snapshots = actions.flatMap((a) =>
    a.foodCalculation
      ? [a.foodCalculation]
      : (a.change?.patches ?? [])
          .filter((p) => p.collection === "meals" && p.after)
          .map((p) => (p.after as MealEntry).food)
          .filter((s): s is NonNullable<typeof s> => !!s),
  );
  if (!snapshots.length) return null;
  const totals = snapshots.reduce(
    (n, s) => ({
      calories: n.calories + (s.totals.calories ?? 0),
      protein: n.protein + (s.totals.protein ?? 0),
      carbs: n.carbs + (s.totals.carbs ?? 0),
      fat: n.fat + (s.totals.fat ?? 0),
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 },
  );
  const estimate = snapshots.some(
    (s) => s.product.source.provider === "estimate",
  );
  const assumptions = snapshots.flatMap(
    (s) => s.product.source.assumptions ?? [],
  );
  const applied = actions.some((a) => a.status === "applied"),
    pending = actions.some((a) => a.status === "pending");
  const correction = actions.some((a) =>
    a.change?.patches.some(
      (p) => p.collection === "meals" && p.before !== null,
    ),
  );
  return `${estimate ? "Estimo unas" : "Son"} ${numberLabel(totals.calories, 0)} kcal: ${numberLabel(totals.protein)} g de proteína, ${numberLabel(totals.carbs)} g de carbohidratos y ${numberLabel(totals.fat)} g de grasas.${assumptions.length ? "\n\nAsumí: " + assumptions[0] : ""}\n\n${applied ? (correction ? "Corregí la comida anterior, sin duplicarla. Podés deshacer el cambio." : "Lo registré como estimación. Si fue otra porción o preparación, decímelo y lo ajustamos.") : pending ? "Te dejo la propuesta para que puedas registrarla si querés." : "No registré nada; es solo una estimación."}`;
}
