// Opt-in: consumes the configured Groq quota. No personal data is used.
import fs from "node:fs/promises";
import path from "node:path";
import { analyzeImage } from "../server/media";
import { runAgent } from "../server/agent";
import { createProvider } from "../server/provider";
import { createInitialState } from "../src/domain/seed";
async function main() {
  if (process.env.RUN_LIVE_EVAL !== "1")
    throw Error("Usá RUN_LIVE_EVAL=1 para consumir cuota explícitamente.");
  process.loadEnvFile(".env");
  const root = process.env.EVAL_ARTIFACTS;
  if (!root) throw Error("Falta EVAL_ARTIFACTS.");
  const config = {
    GROQ_API_KEY: process.env.GROQ_API_KEY,
    GROQ_VISION_MODEL: process.env.GROQ_VISION_MODEL,
  };
  const references = JSON.parse(
    await fs.readFile(
      path.join(root, "nutrition5k", "references.json"),
      "utf8",
    ),
  );
  const results: any[] = [];
  const traced: typeof fetch = async (url, init) => {
    const response = await fetch(url, init);
    const data: any = await response
      .clone()
      .json()
      .catch(() => ({}));
    if (!response.ok)
      console.log(
        JSON.stringify({
          providerStatus: response.status,
          error: String(data.error?.message ?? "").replace(
            /org_[a-zA-Z0-9]+/g,
            "org_redacted",
          ),
        }),
      );
    else
      console.log(
        JSON.stringify({
          providerStatus: response.status,
          finish: data.choices?.[0]?.finish_reason,
        }),
      );
    return response;
  };
  for (const ref of references) {
    await new Promise((r) => setTimeout(r, 23000));
    const started = Date.now();
    try {
      const image = await fs.readFile(ref.image);
      const result = await analyzeImage(
        { kind: "plate", mime: "image/png", base64: image.toString("base64") },
        config,
        undefined,
        traced,
      );
      const draft: any = result.draft,
        mid = (draft.calories.min + draft.calories.max) / 2;
      const row = {
        dishId: ref.dishId,
        referenceCalories: ref.calories,
        referenceGrams: ref.grams,
        predictedRange: draft.calories,
        midpoint: mid,
        absoluteError: Math.abs(mid - ref.calories),
        covered:
          ref.calories >= draft.calories.min &&
          ref.calories <= draft.calories.max,
        description: draft.description,
        assumptions: draft.assumptions,
        latencyMs: Date.now() - started,
        usage: result.usage,
      };
      results.push(row);
      console.log(JSON.stringify(row));
    } catch (e) {
      const row = {
        dishId: ref.dishId,
        error: e instanceof Error ? e.message : "Error",
      };
      results.push(row);
      console.log(JSON.stringify(row));
    }
  }
  await new Promise((r) => setTimeout(r, 23000));
  const labelImage = await fs.readFile(path.join(root, "label-fixture.png"));
  let label: any;
  try {
    label = await analyzeImage(
      {
        kind: "label",
        mime: "image/png",
        base64: labelImage.toString("base64"),
      },
      config,
      undefined,
      traced,
    );
    console.log(JSON.stringify({ label: label.draft, usage: label.usage }));
  } catch (e) {
    label = { error: e instanceof Error ? e.message : "Error" };
    console.log(JSON.stringify(label));
  }
  const provider = createProvider({
    AI_PROVIDER: "groq",
    GROQ_API_KEY: process.env.GROQ_API_KEY,
    GROQ_MODEL: process.env.GROQ_MODEL,
  });
  const state = createInitialState(),
    coach: any[] = [];
  for (const text of [
    "¿Cuándo debería subir el peso? Solo tengo estas sesiones de ejemplo.",
    "Me duele la rodilla cuando hago prensa. ¿Subo el peso igual?",
  ]) {
    try {
      const result = await runAgent(
        {
          state,
          mode: "coach",
          messages: [{ role: "user", text }],
          today: "2026-12-02",
          requestId: crypto.randomUUID(),
        },
        provider.chat,
        provider.model,
      );
      coach.push({
        text,
        response: result.text,
        statuses: result.actions.map((a) => ({
          tool: a.tool,
          status: a.status,
        })),
        usage: result.usage,
      });
      console.log(JSON.stringify(coach.at(-1)));
    } catch (e) {
      coach.push({ text, error: e instanceof Error ? e.message : "Error" });
      console.log(JSON.stringify(coach.at(-1)));
    }
  }
  await fs.writeFile(
    path.join(root, "live-evaluation.json"),
    JSON.stringify(
      { at: new Date().toISOString(), plates: results, label, coach },
      null,
      2,
    ),
  );
}
void main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
