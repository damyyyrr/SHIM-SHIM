import type { Exercise } from "./types";
import { equipmentSchema } from "./gym";
import { z } from "zod";
export const equipmentLinkSchema = z.object({
  gymId: z.string().min(1),
  snapshot: equipmentSchema,
});
export type EquipmentLink = z.infer<typeof equipmentLinkSchema>;
export function loadKey(e: Exercise) {
  const link = e.equipment;
  return link
    ? JSON.stringify([
        link.gymId,
        link.snapshot.id,
        link.snapshot.load.unit,
        link.snapshot.load.convention,
      ])
    : "legacy:kg";
}
export function sameEquipment(a: Exercise, b: Exercise) {
  return loadKey(a) === loadKey(b);
}
export function loadLabel(e: Exercise) {
  const l = e.equipment?.snapshot.load;
  return l
    ? `${l.unit === "unknown" ? "unidad por confirmar" : l.unit} · ${{ total: "total", "per-side": "por lado", "per-dumbbell": "por mancuerna", "added-to-bar": "agregado a la barra", assistance: "asistencia", unknown: "convención por confirmar" }[l.convention]}`
    : "kg";
}
export function equipmentGuidance(e: Exercise) {
  const s = e.equipment?.snapshot;
  return s
    ? `${s.name}${s.brand ? " · " + s.brand : ""}${s.model ? " " + s.model : ""}. Referencia: ${s.verification.reference}. ${s.notes} Confirmá regulación y recorrido con el instructor. No hay una guía del fabricante verificada para este modelo en la app.`
    : "Sin equipo vinculado. Vinculá una máquina confirmada para conservar la convención de carga.";
}
