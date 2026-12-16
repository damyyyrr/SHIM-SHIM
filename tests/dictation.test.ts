import test from "node:test";
import assert from "node:assert/strict";
import {
  audioRequestSchema,
  validateAudio,
  transcribeAudio,
} from "../server/transcribe";
test("dictation enforces duration and supported audio formats", () => {
  assert.ok(
    !audioRequestSchema.safeParse({
      base64: "AAAA",
      mime: "audio/webm",
      durationMs: 70000,
    }).success,
  );
  assert.throws(() => validateAudio(new Uint8Array([1, 2, 3]), "audio/webm"));
  validateAudio(new Uint8Array([26, 69, 223, 163]), "audio/webm");
});
test("transcription returns editable text and no application changes", async () => {
  const result = await transcribeAudio(
    {
      base64: Buffer.from([26, 69, 223, 163]).toString("base64"),
      mime: "audio/webm",
      durationMs: 1000,
    },
    { GROQ_API_KEY: "fixture" },
    undefined,
    (async (_url, init) => {
      assert.ok(init?.body instanceof FormData);
      assert.equal((init!.body as FormData).get("language"), "es");
      return new Response(
        JSON.stringify({ text: "Comí dos tostadas", duration: 1 }),
        { status: 200 },
      );
    }) as typeof fetch,
  );
  assert.equal(result.text, "Comí dos tostadas");
  assert.ok(!("actions" in result));
});
