import fs from "node:fs/promises";
import { transcribeAudio } from "../server/transcribe";
async function main() {
  if (process.env.RUN_LIVE_EVAL !== "1")
    throw Error("Usá RUN_LIVE_EVAL=1: consume cuota de transcripción.");
  process.loadEnvFile(".env");
  const root = process.env.EVAL_ARTIFACTS!;
  const file = await fs.readFile(root + "/dictation-fixture.wav");
  const result = await transcribeAudio(
    { base64: file.toString("base64"), mime: "audio/wav", durationMs: 5000 },
    { GROQ_API_KEY: process.env.GROQ_API_KEY },
  );
  console.log(JSON.stringify(result));
  await fs.writeFile(
    root + "/voice-evaluation.json",
    JSON.stringify(result, null, 2),
  );
}
void main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
