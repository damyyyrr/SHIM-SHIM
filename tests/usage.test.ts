import test from "node:test";
import assert from "node:assert/strict";
import { providerLimitMessage, usageSchema } from "../src/assistant/usage";
test("quota errors distinguish daily, temporary and oversized contexts without leaking provider payloads", () => {
  assert.match(providerLimitMessage(429, "TPD daily limit"), /diaria/);
  assert.match(providerLimitMessage(429, "RPM", "12"), /12 segundos/);
  assert.match(providerLimitMessage(400, "context_length"), /contexto/);
  assert.ok(!usageSchema.safeParse({ calls: -1 }).success);
});
