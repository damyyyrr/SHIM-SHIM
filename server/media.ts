import { transcribeAudio } from "./transcribe";
export type MediaConfig = {
  GROQ_API_KEY?: string;
  GROQ_TRANSCRIPTION_MODEL?: string;
};
export class MediaError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
export function decodeMedia(base64: string, max: number) {
  if (
    base64.length > Math.ceil(max / 3) * 4 ||
    !/^([A-Za-z0-9+/]{4})*([A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(base64)
  )
    throw new MediaError(
      "El archivo no es válido o supera el tamaño permitido.",
      413,
    );
  const raw = atob(base64);
  if (raw.length > max)
    throw new MediaError("El archivo es demasiado grande.", 413);
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}
const buckets = new Map<
  string,
  { count: number; until: number; active: boolean }
>();
export async function mediaRoute(
  path: string,
  raw: unknown,
  config: MediaConfig,
  identity: string,
  signal?: AbortSignal,
) {
  if (path !== "/api/media/transcribe")
    throw new MediaError("Ruta no disponible.", 404);
  const now = Date.now();
  for (const [k, v] of buckets)
    if (v.until < now && !v.active) buckets.delete(k);
  const b = buckets.get(identity) ?? {
    count: 0,
    until: now + 60000,
    active: false,
  };
  if (b.active || b.count >= 4)
    throw new MediaError(
      "Esperá un momento antes de analizar otro archivo. Podés seguir con el registro manual.",
      429,
    );
  b.count++;
  b.active = true;
  buckets.set(identity, b);
  try {
    if (path === "/api/media/transcribe")
      return await transcribeAudio(raw, config, signal);
    throw new MediaError("Ruta no disponible.", 404);
  } finally {
    b.active = false;
  }
}
