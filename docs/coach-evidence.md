# Biblioteca del coach

`src/domain/coach-evidence.ts` mantiene resúmenes propios con población, condiciones, límites, fecha de publicación y revisión. La búsqueda es local y determinista: no hay descarga de artículos durante las conversaciones ni una base vectorial externa.

Las tarjetas citan registros conocidos de la biblioteca. El modelo no elige URLs arbitrarias. Al incorporar una fuente: revisar el texto primario, resumir sin copiarlo, registrar limitaciones, incrementar EVIDENCE_VERSION y actualizar las evaluaciones. Las políticas del producto (doble progresión, confirmación de cambios, límites ante dolor) están separadas de los hallazgos científicos.

Esta biblioteca inicial es deliberadamente pequeña. No constituye fine tuning ni permite afirmar que el modelo fue entrenado clínicamente. El contexto del perfil y las herramientas aportan personalización; las fuentes aportan trazabilidad.
