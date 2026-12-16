import test from "node:test";
import assert from "node:assert/strict";
import {
  COACH_EVIDENCE,
  retrieveEvidence,
  COACH_POLICY,
} from "../src/domain/coach-evidence";
test("reviewed evidence has unique identifiers, primary URLs and explicit limits", () => {
  assert.equal(
    new Set(COACH_EVIDENCE.map((e) => e.id)).size,
    COACH_EVIDENCE.length,
  );
  for (const e of COACH_EVIDENCE) {
    assert.ok(e.limitations);
    assert.ok(e.population);
    assert.ok(e.reviewedAt);
    assert.equal(new URL(e.url).protocol, "https:");
  }
  assert.equal(
    retrieveEvidence("¿Cuándo aumentar el peso?")[0].id,
    "progression",
  );
  assert.equal(retrieveEvidence("Tema ajeno").length, 0);
  assert.match(COACH_POLICY.progression, /producto/);
});
