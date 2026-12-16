import { z } from "zod";
export const usageSchema = z.object({
  calls: z.number().int().nonnegative(),
  inputTokens: z.number().int().nonnegative().nullable(),
  outputTokens: z.number().int().nonnegative().nullable(),
  latencyMs: z.number().nonnegative(),
});
export type AIUsage = z.infer<typeof usageSchema>;
export const isDailyLimit=(message:string)=>/\b(daily|TPD|RPD)\b|per day/i.test(message);
export function providerLimitMessage(
  status: number,
  message: string,
  retryAfter?: string | null,
) {
  if (status === 429 && isDailyLimit(message))
    return "Se agotó la cuota diaria de Groq. Podés seguir registrando manualmente y volver a consultar cuando se renueve. No se activó ningún plan pago.";
  if (/request too large|context_length|maximum context/i.test(message))
    return "La consulta supera el contexto permitido. Pedime revisar un ejercicio o una comida por vez.";
  if (status === 429)
    return `Llegamos al límite temporal de Groq. Probá en ${Math.max(1, Math.ceil(Number(retryAfter) || 60))} segundos. Podés seguir usando el registro manual.`;
  if (status === 401 || status === 403)
    return "El proveedor rechazó la conexión. Revisá la configuración de la clave en el servidor.";
  return `El proveedor no pudo completar la consulta (${status}). No apliqué cambios.`;
}
