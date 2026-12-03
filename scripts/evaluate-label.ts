import fs from "node:fs/promises";
import { analyzeImage } from "../server/media";
async function main() {
  if (process.env.RUN_LIVE_EVAL !== "1")
    throw Error("Requiere RUN_LIVE_EVAL=1; consume cuota.");
  process.loadEnvFile(".env");
  const root = process.env.EVAL_ARTIFACTS!;
  const file = await fs.readFile(root + "/label-fixture.png");
  const transport: typeof fetch = async (url, init) => {
    const r = await fetch(url, init),
      d: any = await r.clone().json();
    console.log(
      JSON.stringify({
        status: r.status,
        error: String(d.error?.message ?? "").replace(
          /org_[a-zA-Z0-9]+/g,
          "org_redacted",
        ),
        content: d.choices?.[0]?.message?.content,
      }),
    );
    await fs.writeFile(
      root + "/label-provider-response.json",
      JSON.stringify(d.choices?.[0]?.message ?? { status: r.status }, null, 2),
    );
    return r;
  };
  const result = await analyzeImage(
    { kind: "label", mime: "image/png", base64: file.toString("base64") },
    { GROQ_API_KEY: process.env.GROQ_API_KEY },
    undefined,
    transport,
  );
  console.log(JSON.stringify(result));
  await fs.writeFile(
    root + "/label-evaluation.json",
    JSON.stringify(result, null, 2),
  );
}
void main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
