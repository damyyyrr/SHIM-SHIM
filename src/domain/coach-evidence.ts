export const EVIDENCE_VERSION = "2026-12-02.1";
export type CoachEvidence = {
  id: string;
  title: string;
  authors: string;
  publishedAt: string | null;
  reviewedAt: string;
  url: string;
  population: string;
  claim: string;
  conditions: string;
  limitations: string;
  tags: string[];
};
const review = { reviewedAt: "2026-12-02" };
const acsm = {
  ...review,
  authors: "Currier et al. · ACSM",
  publishedAt: "2026-03-05",
  url: "https://doi.org/10.1249/MSS.0000000000003897",
  population:
    "Adultos sanos ≥18 años; revisión de revisiones de entrenamiento de fuerza.",
};
export const COACH_EVIDENCE: CoachEvidence[] = [
  {
    ...acsm,
    id: "consistency",
    title: "Constancia y preferencias",
    claim:
      "Un plan sostenible y adaptado a las preferencias facilita la práctica regular. La complejidad no garantiza mejores resultados.",
    conditions: "Acordar frecuencia y tiempo disponibles.",
    limitations: "No predice la adherencia ni los resultados de una persona.",
    tags: ["constancia", "frecuencia", "rutina", "plan", "tiempo"],
  },
  {
    ...acsm,
    id: "progression",
    title: "Progresión del entrenamiento",
    claim:
      "La progresión puede ajustar carga, repeticiones o volumen según el rendimiento.",
    conditions:
      "Revisar ejecución, esfuerzo y registros antes de cambiar el estímulo.",
    limitations:
      "No establece una fecha universal para aumentar peso ni valida el algoritmo individual de la app.",
    tags: ["peso", "carga", "progresion", "aumentar", "repeticiones"],
  },
  {
    ...acsm,
    id: "volume",
    title: "Volumen y respuesta individual",
    claim:
      "El volumen es una variable relevante para la hipertrofia; su utilidad depende de la respuesta y tolerancia individual.",
    conditions: "Revisar series semanales, recuperación y experiencia.",
    limitations:
      "Las medias de grupos no fijan un mínimo obligatorio para cada persona. No aumentar volumen automáticamente por la meta.",
    tags: ["volumen", "series", "musculo", "hipertrofia", "recuperacion"],
  },
  {
    ...review,
    id: "effort",
    authors: "Robinson et al.",
    publishedAt: "2024-07-06",
    title: "Esfuerzo y proximidad al fallo",
    url: "https://pubmed.ncbi.nlm.nih.gov/38970765/",
    population:
      "Estudios de entrenamiento incluidos en metarregresiones exploratorias con RIR estimado.",
    claim:
      "La proximidad al fallo puede influir en la hipertrofia. No obliga a llegar al fallo en cada serie.",
    conditions: "Usar el RIR declarado; un RIR ausente queda desconocido.",
    limitations:
      "Asociaciones exploratorias; el RIR fue estimado y no permite predicciones individuales fiables.",
    tags: ["rir", "esfuerzo", "fallo", "reserva"],
  },
  {
    ...review,
    id: "equipment",
    authors: "Haugen et al.",
    publishedAt: "2023-08-15",
    title: "Máquinas y pesos libres",
    url: "https://doi.org/10.1186/s13102-023-00713-4",
    population:
      "Adultos de 18–60 años, intervenciones ≥6 semanas; sin lesiones ni enfermedades crónicas en los estudios incluidos.",
    claim:
      "Ambas modalidades pueden desarrollar músculo; la ganancia de fuerza presenta especificidad de la modalidad.",
    conditions: "Elegir según objetivo, preferencias y equipo confirmado.",
    limitations:
      "No demuestra equivalencia entre ejercicios concretos ni entre los kilos de dos máquinas.",
    tags: [
      "maquina",
      "equipo",
      "sustituir",
      "reemplazar",
      "mancuerna",
      "barra",
    ],
  },
];
export function retrieveEvidence(query: string, limit = 3) {
  const words = query
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  return COACH_EVIDENCE.map((e) => ({
    e,
    score: e.tags.reduce((n, t) => n + (words.includes(t) ? 1 : 0), 0),
  }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.e);
}
export const COACH_POLICY = {
  version: EVIDENCE_VERSION,
  progression:
    "Doble progresión: todas las series al máximo del rango, RIR declarado suficiente y técnica cómoda; fechas solo condicionales. Regla de producto, no umbral universal demostrado.",
  pain: "Ante dolor provocado por un ejercicio, interrumpirlo y consultar a un profesional. No diagnosticar ni prescribir rehabilitación.",
  equipment:
    "Solo equipos activos confirmados; no transferir cargas entre máquinas o convenciones.",
  changes:
    "Toda recomendación que modifica el plan o la sesión queda pendiente de aprobación.",
};
