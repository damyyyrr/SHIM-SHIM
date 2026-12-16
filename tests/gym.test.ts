import test from "node:test";
import assert from "node:assert/strict";
import {
  createSmartFitCatalog,
  equipmentSchema,
  gymCatalogSchema,
  saveEquipment,
  setEquipmentActive,
  confirmedEquipment,
  Equipment,
} from "../src/domain/gym";
import { createInitialState } from "../src/domain/seed";
import { parseState } from "../src/data/schema";
import { readableProfile, scopeState } from "../src/assistant/context";
import { executeTool } from "../src/assistant/tools";
const equipment = (patch: Partial<Equipment> = {}): Equipment => ({
  id: "test-equipment",
  name: "Equipo de prueba",
  aliases: [],
  kind: "unknown",
  notes: "Caso sintético, no inventario real",
  active: true,
  load: { unit: "unknown", convention: "unknown" },
  verification: {
    status: "proposed",
    source: "photo",
    reference: "Foto de prueba",
  },
  ...patch,
});
test("the official gym seed contains general facts and no invented equipment", () => {
  const one = createSmartFitCatalog(),
    two = createSmartFitCatalog();
  assert.equal(one.equipment.length, 0);
  assert.match(one.source.scope, /No confirma/);
  assert.equal(one.source.checkedOn, "2026-12-02");
  one.name = "Cambio local";
  assert.notEqual(two.name, one.name);
});
test("unknown loads stay absent and inferred machines are not eligible as confirmed", () => {
  const catalog = saveEquipment(createSmartFitCatalog(), equipment());
  assert.equal(catalog.equipment[0].load.increment, undefined);
  assert.equal(confirmedEquipment(catalog).length, 0);
  assert.throws(
    () =>
      equipmentSchema.parse(
        equipment({
          load: { unit: "unknown", convention: "unknown", increment: 5 },
        }),
      ),
    /unidad/,
  );
});
test("confirmed equipment requires provenance, date, and valid ranges", () => {
  assert.throws(
    () =>
      equipmentSchema.parse(
        equipment({
          verification: {
            status: "confirmed",
            source: "user",
            reference: "Lo vi",
          },
        }),
      ),
    /fecha/,
  );
  assert.throws(
    () =>
      equipmentSchema.parse(
        equipment({
          load: { unit: "kg", convention: "total", minimum: 40, maximum: 20 },
        }),
      ),
    /mínima/,
  );
  assert.throws(() =>
    equipmentSchema.parse(
      equipment({ load: { unit: "kg", convention: "total", increment: 0 } }),
    ),
  );
  const catalog = saveEquipment(
    createSmartFitCatalog(),
    equipment({
      load: { unit: "kg", convention: "per-side", increment: 2.5 },
      verification: {
        status: "confirmed",
        source: "user",
        reference: "Placa revisada",
        checkedOn: "2026-12-02",
      },
    }),
  );
  assert.equal(confirmedEquipment(catalog).length, 1);
});
test("retiring equipment preserves its identity, source and ability to restore", () => {
  const catalog = saveEquipment(
    createSmartFitCatalog(),
    equipment({
      verification: {
        status: "confirmed",
        source: "user",
        reference: "Confirmación sintética",
        checkedOn: "2026-12-02",
      },
    }),
  );
  const retired = setEquipmentActive(catalog, "test-equipment", false);
  assert.equal(retired.equipment.length, 1);
  assert.equal(confirmedEquipment(retired).length, 0);
  assert.equal(catalog.equipment[0].active, true);
  assert.equal(
    confirmedEquipment(setEquipmentActive(retired, "test-equipment", true))
      .length,
    1,
  );
});
test("new catalogs round-trip without rewriting routine and workout history or legacy backups", () => {
  const state = createInitialState(),
    before = structuredClone(state.sessions),
    original = parseState(JSON.stringify(state));
  assert.equal(original.profiles[0].gym, undefined);
  state.profiles[0].gym = saveEquipment(createSmartFitCatalog(), equipment());
  const restored = parseState(JSON.stringify(state));
  assert.deepEqual(restored.profiles, state.profiles);
  assert.deepEqual(restored.sessions, before);
  assert.equal(restored.profiles[1].gym, undefined);
  assert.throws(
    () =>
      gymCatalogSchema.parse({
        ...state.profiles[0].gym,
        equipment: [equipment(), equipment()],
      }),
    /identificador/,
  );
});
test("assistant profile reads exclude proposed or retired machines but do not alter stored state", () => {
  const state = createInitialState();
  state.profiles[0].gym = saveEquipment(createSmartFitCatalog(), equipment());
  const ctx = {
    state,
    today: "2026-12-02",
    now: new Date(),
    availableProfiles: [],
  };
  assert.equal(readableProfile(state.profiles[0]).gym!.equipment.length, 0);
  const output = executeTool("inspect_app", { section: "profile" }, ctx)
    .output as (typeof state.profiles)[0];
  assert.equal(output.gym!.equipment.length, 0);
  assert.equal(state.profiles[0].gym.equipment.length, 1);
  assert.ok(
    scopeState({ ...state, activeProfileId: "partner" }).profiles.every(
      (p) => p.gym === undefined,
    ),
  );
});
