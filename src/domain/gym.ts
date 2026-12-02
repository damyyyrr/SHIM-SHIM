import { z } from "zod";
const text = (max = 150) => z.string().trim().min(1).max(max);
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
export const equipmentSchema = z
  .object({
    id: text(),
    name: text(),
    aliases: z.array(text()).max(20),
    kind: z.enum([
      "machine",
      "free-weight",
      "bench",
      "accessory",
      "cardio",
      "unknown",
    ]),
    brand: z.string().max(100).optional(),
    model: z.string().max(150).optional(),
    movement: z.string().max(250).optional(),
    notes: z.string().max(1500),
    load: z.object({
      unit: z.enum(["kg", "lb", "plates", "unknown"]),
      convention: z.enum([
        "total",
        "per-side",
        "per-dumbbell",
        "added-to-bar",
        "assistance",
        "unknown",
      ]),
      minimum: z.number().finite().nonnegative().max(10000).optional(),
      maximum: z.number().finite().nonnegative().max(10000).optional(),
      increment: z.number().finite().positive().max(1000).optional(),
    }),
    verification: z.object({
      status: z.enum(["proposed", "confirmed"]),
      source: z.enum(["user", "photo", "manufacturer", "official-site"]),
      reference: text(1000),
      checkedOn: date.optional(),
    }),
    active: z.boolean(),
  })
  .superRefine((e, ctx) => {
    if (
      e.load.minimum !== undefined &&
      e.load.maximum !== undefined &&
      e.load.minimum > e.load.maximum
    )
      ctx.addIssue({
        code: "custom",
        message: "La carga mínima no puede superar la máxima.",
        path: ["load"],
      });
    if (
      e.load.unit === "unknown" &&
      [e.load.minimum, e.load.maximum, e.load.increment].some(
        (n) => n !== undefined,
      )
    )
      ctx.addIssue({
        code: "custom",
        message: "Indicá la unidad de las cargas; no la podemos suponer.",
        path: ["load", "unit"],
      });
    if (e.verification.status === "confirmed" && !e.verification.checkedOn)
      ctx.addIssue({
        code: "custom",
        message: "Falta la fecha en que confirmaste el equipo.",
        path: ["verification"],
      });
  });
export const gymCatalogSchema = z
  .object({
    id: text(),
    name: text(),
    address: z.string().max(500),
    hours: z.array(text()).max(14),
    source: z.object({
      url: z.string().url(),
      checkedOn: date,
      scope: z.string().max(500),
    }),
    equipment: z.array(equipmentSchema).max(300),
  })
  .superRefine((g, ctx) => {
    if (new Set(g.equipment.map((e) => e.id)).size !== g.equipment.length)
      ctx.addIssue({
        code: "custom",
        message: "Hay equipos con el mismo identificador.",
        path: ["equipment"],
      });
  });
export type Equipment = z.infer<typeof equipmentSchema>;
export type GymCatalog = z.infer<typeof gymCatalogSchema>;
export const equipmentKinds = {
  machine: "Máquina",
  "free-weight": "Peso libre",
  bench: "Banco",
  accessory: "Accesorio",
  cardio: "Cardio",
  unknown: "Por confirmar",
} as const;
export const loadConventions = {
  total: "Carga total",
  "per-side": "Por lado",
  "per-dumbbell": "Por mancuerna",
  "added-to-bar": "Añadido a la barra",
  assistance: "Asistencia",
  unknown: "Por confirmar",
} as const;
export function createSmartFitCatalog(): GymCatalog {
  return gymCatalogSchema.parse({
    id: "smart-fit-ciudad-de-la-costa",
    name: "Smart Fit Ciudad de la Costa",
    address: "Av. Ingeniero Luis Giannattasio 3404, Solar 6",
    hours: [
      "Lunes a viernes · 06:00–23:00",
      "Sábados · 09:00–17:00",
      "Domingos y feriados · 09:00–15:00",
    ],
    source: {
      url: "https://www.smartfit.com.uy/gimnasios/ciudad-de-la-costa",
      checkedOn: "2026-12-02",
      scope:
        "Dirección, horarios y áreas generales. No confirma marcas, modelos ni inventario de máquinas.",
    },
    equipment: [],
  });
}
export function saveEquipment(
  catalog: GymCatalog,
  equipment: Equipment,
): GymCatalog {
  const item = equipmentSchema.parse(equipment);
  return gymCatalogSchema.parse({
    ...catalog,
    equipment: catalog.equipment.some((e) => e.id === item.id)
      ? catalog.equipment.map((e) => (e.id === item.id ? item : e))
      : [...catalog.equipment, item],
  });
}
export function setEquipmentActive(
  catalog: GymCatalog,
  id: string,
  active: boolean,
): GymCatalog {
  const equipment = catalog.equipment.find((e) => e.id === id);
  if (!equipment) throw new Error("No encontré ese equipo en este gimnasio.");
  return saveEquipment(catalog, { ...equipment, active });
}
export function confirmedEquipment(catalog?: GymCatalog) {
  return (
    catalog?.equipment.filter(
      (e) => e.active && e.verification.status === "confirmed",
    ) ?? []
  );
}
