import type { Forecast } from "./types";
export function coachForecastSummary(items: Forecast[]) {
  if (!items.length)
    return "Todavía no hay ejercicios para calcular una progresión. Cargá tu rutina y después registrá tus series, esfuerzo y técnica.";
  const sample = items.every((f) => f.sample || f.observations === 0);
  const details = items
    .slice(0, 3)
    .map(
      (f) =>
        `${f.exercise}: ${f.basis === "ready" ? "se cumplen las condiciones para evaluar la carga en la próxima sesión." : f.sessionsToQualify !== null ? `faltan ${f.missingReps} repeticiones totales; ${f.basis === "observed" ? "si se mantiene el ritmo registrado" : "como hipótesis de +1 repetición total por sesión"}, completarías el rango en ${f.sessionsToQualify} sesiones y evaluarías la carga en la siguiente.` : "faltan registros o condiciones; revisá el detalle de la tarjeta."}`,
    )
    .join("\n\n");
  return `${sample ? "Todavía no hay suficiente historial real: estos escenarios no son una predicción personal." : "Las tarjetas separan registros reales y escenarios condicionales."}\n\n${details}\n\nLa regla del plan requiere todas las series al máximo del rango, técnica cómoda y el RIR configurado. No hay una fecha garantizada.`;
}
