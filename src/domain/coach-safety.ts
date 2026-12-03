// Narrow boundary for a current symptom, not a diagnosis.
export function currentPainConcern(text: string) {
  const n = text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  return n
    .split(/[.!?\n]/)
    .some(
      (c) =>
        !/\b(no|nunca)\s+(me\s+)?(duele|duelen|tengo dolor|siento dolor)/.test(
          c,
        ) &&
        /\b(me duele|me duelen|tengo dolor|siento dolor|dolor en (la|el|mi|las|los)|me lastime|me lesione)\b/.test(
          c,
        ),
    );
}
export const PAIN_RESPONSE =
  "Si ese ejercicio te provoca dolor, interrumpilo y no aumentes la carga. Consultá a un profesional de salud para evaluar lo que pasa. No puedo indicarte ejercicios alternativos, cambios de recorrido ni una rehabilitación a partir del chat.\n\nCuando tengas indicaciones para volver a entrenar, podemos usarlas como referencia para organizar tu plan. No preparé cambios en tu rutina.";
