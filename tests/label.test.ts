import test from "node:test";
import assert from "node:assert/strict";
import {
  productFromLabel,
  LabelDraft,
  labelDraftSchema,
} from "../src/domain/label";
import { decodeMedia, validateImage } from "../server/media";
const label: LabelDraft = {
  name: "Ejemplo",
  brand: "",
  basis: "100g",
  energyUnit: "kJ",
  nutrients: { calories: 418.4, protein: null, carbs: 10, fat: 2 },
  packageSize: null,
  servingSize: null,
  warnings: [],
};
test("unknown brand from vision remains an empty optional name, never fabricated nutrition", () => {
  assert.equal(labelDraftSchema.parse({ ...label, brand: null }).brand, "");
});
test("label energy conversion preserves unknown nutrients and requires explicit basis", () => {
  assert.equal(productFromLabel(label).nutrients.calories, 100);
  assert.equal(productFromLabel(label).nutrients.protein, null);
  assert.throws(() => productFromLabel({ ...label, basis: "100unknown" }));
  assert.throws(() => productFromLabel({ ...label, energyUnit: "unknown" }));
});
test("media rejects invalid base64, oversized payloads and disguised formats before provider calls", () => {
  assert.throws(() => decodeMedia("!!!", 100));
  assert.throws(() => decodeMedia("AAAA", 1));
  assert.throws(() => validateImage(new Uint8Array([1, 2, 3]), "image/jpeg"));
  validateImage(new Uint8Array([255, 216, 255]), "image/jpeg");
});
