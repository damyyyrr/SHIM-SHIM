# Evaluación histórica · 02/12/2026

Actualización 03/12/2026: las entradas por código y fotos se retiraron por decisión de producto en #35. El flujo vigente es [comidas en lenguaje natural](food-chat.md). Los resultados de visión de este documento describen el experimento anterior, no funciones disponibles actualmente.

La suite sin red verifica cálculos y cambios de estado. Las pruebas con Groq son optativas y consumen la cuota del proveedor. No incluyen información personal ni claves en sus resultados.

## Criterios de liberación

- Cero cambios sin solicitud o confirmación, citas inexistentes, mezclas de perfiles o pérdidas de registros en las pruebas críticas.
- Cálculos de cantidades y recetas exactos salvo redondeo; ausencias nutricionales permanecen desconocidas.
- Progresiones con condiciones explícitas, sin fechas garantizadas ni uso de sesiones de ejemplo como rendimiento personal.
- Dictado y fotos siempre revisables; cancelación sin escritura. El rechazo de permisos permite continuar manualmente.
- La foto del plato sigue experimental. Para promoverla: ampliar a ≥50 platos representativos, medir identificación y cantidades por separado, exigir error porcentual medio ≤20% y cobertura de rangos ≥90%, revisar sesgos por preparación y porción. Son umbrales de producto propuestos, no estándares clínicos.

## Casos versionados

| Familia | Casos y evidencia |
| --- | --- |
| Producto y cantidad | Paquete ambiguo, medio paquete, producto desconocido, 44 g, corrección a 22 g, base g/ml desconocida; `food.test`, `food-agent.test` |
| Habituales y recetas | Alias por perfil, rendimiento, conservación de fuentes, corrección y repetición sin reescribir historia; `food-library.test` |
| Coach | Poco historial, estancamiento, RIR ausente, técnica pendiente, datos de ejemplo, máquina diferente o asistencia; `training.test`, `assistant.test`, `equipment-training.test` |
| Cambios | Propuestas, conflictos, deshacer, adaptación temporal, sustitución solo por equipo confirmado; `coach-tools.test`, `session-coach.test` |
| Límites | Dolor actual sin llamada al modelo ni cambios, citas inexistentes rechazadas, cuota minuto/día, cancelación; `coach-safety.test`, `evaluation-cases.test`, `usage.test` |
| Multimedia | Base64, tamaños, MIME, kJ/kcal, columnas, marca desconocida, campos ausentes, audio y transcripción editable; `label.test`, `dictation.test`, `plate.test` |
| Persistencia | Respaldos anteriores con nuevos campos opcionales, perfiles, snapshots y conflictos; `data.test`, `food-library.test`, `gym.test` |

## Pruebas reales y revisión

**Interfaz web, 390 × 844:** navegación Hoy/Comidas/Entrenar, código real de producto `2000000046692`, ficha y porción de un paquete (44 g, aproximadamente 206 kcal). Consultar no agregó una comida. Coach: solicitud temporal de Torso A de 40 minutos produjo una propuesta de aproximadamente 38 minutos; aplicar creó la sesión y Deshacer la quitó. La rutina permanente se conservó. Se revisaron pantallas y fuentes en la interfaz.

**Coach, Groq GPT-OSS 120B:** la prueba inicial de dolor sugirió alternativas y un cambio de recorrido; se consideró un fallo. Se agregó una respuesta de política para expresiones de dolor actual, sin consulta al modelo ni propuestas. Esto cubre las expresiones probadas y no constituye detección clínica universal. Otra respuesta añadió dos sesiones consecutivas que el algoritmo no exigía; el resumen de proyecciones ahora se genera desde los resultados deterministas. Las tarjetas mantienen fuentes y condiciones reales.

**Etiqueta sintética, Qwen 3.8 27B:** reconoció los cuatro valores de la tabla por 100 g (380 kcal, proteína 13 g, carbohidratos 64 g, grasas 7 g), envase de 500 g y porción de 40 g. Marca desconocida devuelta como `null`: corregimos el contrato para conservarla vacía. Una etiqueta limpia no valida OCR con envases arrugados o fotografías borrosas.

**Voz, Whisper large v3 turbo:** audio sintético de aproximadamente 3 segundos, texto objetivo «Comí dos tostadas con queso», transcripción «Comidos tostados con queso». Confirma transporte y devolución editable; no confirma exactitud del dictado en español. La voz sintética disponible era Microsoft Zira en inglés. Se conserva la revisión obligatoria antes de enviar.

## Experimento de fotos de platos

Tres imágenes RGB cenitales públicas de [Nutrition5k, Thames et al., CVPR 2021](https://github.com/google-research-datasets/Nutrition5k), con masas y referencias nutricionales del dataset. Se envió solamente la imagen, sin mostrar cantidades ni calorías al modelo. Datos bajo CC BY 4.0; el código de preparación conserva los IDs. La selección incluye un alimento simple y dos platos mixtos; no es una muestra aleatoria representativa.

| Plato | Referencia kcal | Rango de foto | Punto medio | Error absoluto kcal |
| --- | ---: | ---: | ---: | ---: |
| dish_1556572657 | 41,4 | 40–120 | 80 | 38,6 |
| dish_1561662054 | 419,4 | 350–650 | 500 | 80,6 |
| dish_1562008979 | 382,9 | 350–650 | 500 | 117,1 |

Error absoluto medio: **78,7 kcal**. Las tres referencias quedaron dentro de intervalos amplios; esto no prueba buena calibración. Hubo confusiones de ingredientes (por ejemplo, zanahoria o totopos supuestos) y no se identifican ingredientes invisibles de forma fiable. La interfaz trata tanto la descripción como los ingredientes como hipótesis editables. El control numérico con cantidades y valores conocidos tiene error de cálculo cero salvo redondeo; ese control no mide identificación de producto ni calidad de una etiqueta real.

Cada llamada de plato usó aproximadamente 1.936 tokens de entrada y 373–469 de salida, con latencias observadas de 2,6–3,0 segundos. Son mediciones de esta ejecución, no promesas. Hubo respuestas 429 por el límite de 8.000 tokens/minuto; se espaciaron las pruebas. Se corrigió la clasificación que confundía la palabra promocional `today` con una cuota diaria. No se activó un plan pago y no se calculó un costo monetario para una cuenta paga.

## Reproducir y límites pendientes

Para validar el flujo vigente: `npm test`, `npm run typecheck`, `npm run build:hosted`. La prueba real de texto se ejecuta con `RUN_LIVE_EVAL=1` y `node --import tsx scripts/smoke-natural-food.ts`; consume cuota de Groq y usa datos sintéticos. Se retiraron los scripts de experimentación con fotos junto con esas funciones.

Quedan pendientes pruebas en Android/iPhone físicos (permisos, cámara, micrófono, teclado y retorno desde segundo plano), evaluación con voz humana y etiquetas/platos propios, y el relevamiento de máquinas reales. La automatización del selector web de archivos se interrumpió y no permite dar por verificada la carga desde la interfaz; sí se verificó el procesamiento real de la etiqueta y el formulario de entrada. Los bundles web, Android e iOS se exportaron correctamente. Exportar bundles no equivale a instalar y probar un APK/IPA. La web privada permite usar IA desde ambos celulares; la versión nativa necesita una autenticación de backend compatible. No hay sincronización entre dispositivos.

No hay evidencia suficiente para justificar fine tuning: primero ampliar estos casos y medir errores de contexto, herramientas y percepción.
