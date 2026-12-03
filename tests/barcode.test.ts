import test from "node:test";
import assert from "node:assert/strict";
import { normalizeBarcode } from "../src/domain/barcode";
test("barcode input preserves leading zeroes and rejects non-product payloads", () => {
  assert.equal(normalizeBarcode(" 0012345678905 "), "0012345678905");
  assert.throws(() => normalizeBarcode("https://example.com"));
  assert.throws(() => normalizeBarcode("123"));
});
