import { createProvider, ProviderConfig } from "../server/provider";
import { runAgent } from "../server/agent";
import { assistantRequestSchema } from "../server/request";
import { parseState } from "../src/data/schema";
import { mediaRoute, MediaError, MediaConfig } from "../server/media";
import {
  createFoodService,
  FoodConfig,
  FoodLookupError,
  foodRoute,
  FoodService,
} from "../server/foods";
// Generated only for deployment; no environment values or user data are embedded.
// @ts-ignore generated after expo export
import { assets } from "./assets.generated";

const active = new Set<string>();
const recent = new Map<string, { expires: number; value: unknown }>();
let foods: FoodService | undefined;
const json = (value: unknown, status = 200) =>
  new Response(JSON.stringify(value), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
export default {
  async fetch(
    request: Request,
    env: ProviderConfig & FoodConfig & MediaConfig,
  ): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) {
      const identity = request.headers.get("oai-authenticated-user-id");
      if (!identity)
        return json({ error: "Iniciá sesión para usar tu asistente." }, 401);
      const origin = request.headers.get("origin");
      if (origin && origin !== url.origin)
        return json({ error: "Origen no permitido." }, 403);
      if (url.pathname.startsWith("/api/media/") && request.method === "POST") {
        try {
          if (
            !request.headers.get("content-type")?.includes("application/json")
          )
            throw new MediaError("Se requiere JSON.", 415);
          if (Number(request.headers.get("content-length")) > 7_000_000)
            throw new MediaError("Archivo demasiado grande.", 413);
          const reader = request.body?.getReader();
          if (!reader) throw new MediaError("Falta el archivo.");
          let size = 0;
          const chunks: Uint8Array[] = [];
          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            size += value.byteLength;
            if (size > 7_000_000) {
              await reader.cancel();
              throw new MediaError("Archivo demasiado grande.", 413);
            }
            chunks.push(value);
          }
          const bytes = new Uint8Array(size);
          let offset = 0;
          for (const c of chunks) {
            bytes.set(c, offset);
            offset += c.length;
          }
          return json(
            await mediaRoute(
              url.pathname,
              JSON.parse(new TextDecoder().decode(bytes)),
              env,
              identity,
              request.signal,
            ),
          );
        } catch (e) {
          return json(
            {
              error:
                e instanceof MediaError
                  ? e.message
                  : "No pudimos procesar el archivo. Revisá el formato y probá de nuevo.",
            },
            e instanceof MediaError ? e.status : 400,
          );
        }
      }
      if (url.pathname.startsWith("/api/foods/") && request.method === "GET") {
        try {
          foods ??= createFoodService(env);
          return json(await foodRoute(url, foods, request.signal));
        } catch (error) {
          return json(
            {
              error:
                error instanceof FoodLookupError
                  ? error.message
                  : "Revisá la búsqueda o el código del alimento.",
            },
            error instanceof FoodLookupError ? error.status : 400,
          );
        }
      }
      const provider = createProvider({ ...env, AI_PROVIDER: "groq" });
      if (url.pathname === "/api/health" && request.method === "GET")
        return json(await provider.health());
      if (url.pathname !== "/api/assistant" || request.method !== "POST")
        return json({ error: "Ruta no disponible." }, 404);
      if (!request.headers.get("content-type")?.includes("application/json"))
        return json({ error: "Se requiere JSON." }, 415);
      if (active.has(identity))
        return json(
          { error: "Ya hay una consulta en curso. Esperá a que termine." },
          429,
        );
      let acquired = false;
      try {
        const raw = await request.text();
        if (raw.length > 2_000_000)
          return json({ error: "La consulta es demasiado grande." }, 413);
        const input = assistantRequestSchema.parse(JSON.parse(raw));
        const state = parseState(JSON.stringify(input.state));
        const key = `${identity}:${state.activeProfileId}:${input.requestId}`;
        for (const [id, item] of recent)
          if (item.expires < Date.now()) recent.delete(id);
        if (recent.has(key)) return json(recent.get(key)!.value);
        active.add(identity);
        acquired = true;
        const result = await runAgent(
          { ...input, state },
          provider.chat,
          provider.model,
          request.signal,
          (foods ??= createFoodService(env)),
        );
        recent.set(key, { expires: Date.now() + 300000, value: result });
        if (recent.size > 15) recent.delete(recent.keys().next().value!);
        return json(result);
      } catch (error) {
        return json(
          {
            error:
              error instanceof Error && !("issues" in error)
                ? error.message
                : "Los datos enviados no son válidos. No apliqué cambios.",
          },
          503,
        );
      } finally {
        if (acquired) active.delete(identity);
      }
    }
    if (!["GET", "HEAD"].includes(request.method))
      return new Response(null, { status: 405 });
    const name = url.pathname === "/" ? "/index.html" : url.pathname;
    const asset = (assets as Record<string, { type: string; base64: string }>)[
      name
    ];
    if (!asset) return new Response("No encontrado", { status: 404 });
    const binary = atob(asset.base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new Response(request.method === "HEAD" ? null : bytes, {
      headers: {
        "Content-Type": asset.type,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control":
          name === "/index.html" ? "no-cache" : "private, max-age=3600",
      },
    });
  },
};
