import { z } from "zod";
import { decodeMedia, MediaError, MediaConfig } from "./media";
import { providerLimitMessage } from "../src/assistant/usage";
export const audioRequestSchema = z
  .object({
    base64: z.string().min(4).max(6666668),
    mime: z.enum([
      "audio/mp4",
      "audio/m4a",
      "audio/x-m4a",
      "audio/webm",
      "audio/ogg",
      "audio/wav",
    ]),
    durationMs: z.number().finite().positive().max(65000),
  })
  .strict();
export function validateAudio(bytes: Uint8Array, mime: string) {
  const chars = (a: number, b: number) =>
    String.fromCharCode(...bytes.slice(a, b));
  const valid =
    mime.includes("mp4") || mime.includes("m4a")
      ? chars(4, 8) === "ftyp"
      : mime === "audio/webm"
        ? [26, 69, 223, 163].every((b, i) => bytes[i] === b)
        : mime === "audio/ogg"
          ? chars(0, 4) === "OggS"
          : chars(0, 4) === "RIFF" && chars(8, 12) === "WAVE";
  if (!valid)
    throw new MediaError(
      "La grabación no coincide con un formato de audio compatible.",
    );
}
export async function transcribeAudio(
  raw: unknown,
  config: MediaConfig,
  signal?: AbortSignal,
  transport: typeof fetch = fetch,
) {
  const a = audioRequestSchema.parse(raw),
    bytes = decodeMedia(a.base64, 5_000_000);
  validateAudio(bytes, a.mime);
  if (!config.GROQ_API_KEY)
    throw new MediaError(
      "El dictado requiere configurar Groq en el servidor.",
      503,
    );
  const form = new FormData();
  const ext =
    a.mime.includes("mp4") || a.mime.includes("m4a")
      ? "m4a"
      : a.mime.split("/")[1];
  form.append(
    "file",
    new Blob([bytes as BlobPart], { type: a.mime }),
    `comida.${ext}`,
  );
  form.append(
    "model",
    config.GROQ_TRANSCRIPTION_MODEL ?? "whisper-large-v3-turbo",
  );
  form.append("language", "es");
  form.append("response_format", "verbose_json");
  const r = await transport(
    "https://api.groq.com/openai/v1/audio/transcriptions",
    {
      method: "POST",
      headers: { Authorization: `Bearer ${config.GROQ_API_KEY}` },
      body: form,
      signal: signal
        ? AbortSignal.any([signal, AbortSignal.timeout(60000)])
        : AbortSignal.timeout(60000),
    },
  );
  const d = (await r.json()) as any;
  if (!r.ok)
    throw new MediaError(
      providerLimitMessage(
        r.status,
        d.error?.message ?? "",
        r.headers.get("retry-after"),
      ),
      r.status === 429 ? 429 : 503,
    );
  if (typeof d.text !== "string" || !d.text.trim() || d.text.length > 6000)
    throw new MediaError(
      "No pudimos reconocer una frase. Intentá de nuevo o escribila.",
      422,
    );
  if (typeof d.duration === "number" && d.duration > 65)
    throw new MediaError(
      "La grabación supera un minuto. Dictá una frase más corta.",
      422,
    );
  return {
    text: d.text.trim(),
    model: config.GROQ_TRANSCRIPTION_MODEL ?? "whisper-large-v3-turbo",
    audioSeconds: typeof d.duration === "number" ? d.duration : null,
  };
}
