# Comidas en lenguaje natural · issue #35

La conversación de Comidas recibe una descripción cotidiana. El asistente estima valores por porción, declara los supuestos y usa `estimate_food`; la app multiplica cantidades, suma nutrientes y conserva el desglose. No hay cámara, fotos, escaneo ni ingreso de códigos. Las herramientas de búsqueda de productos siguen disponibles internamente para compatibilidad, pero no forman parte del catálogo que usa este modo.

- Una pregunta o «no registres» calcula sin escribir, incluso si el modelo intenta aplicar un registro.
- «Comí…», «almorcé…» o un pedido explícito registra una estimación con opción de deshacer.
- Una descripción sin intención clara deja una propuesta pendiente de aceptar.
- Si cambia un conteo de ingredientes, `revise_food_items` conserva sus valores por unidad y modifica solo los índices indicados. `correct_food_quantity` escala exclusivamente la comida completa cuando se pide explícitamente; no se puede usar tres porciones de toda la comida para representar tres tostadas. Si la composición es nueva, `estimate_food` recibe el `meal_id` existente. Conservan el ID y no duplican el registro.
- «Lo de siempre», alias, favoritos y recetas reutilizan cantidades personales guardadas.

Las porciones habituales evitan pedir gramos exactos. Solo se pide una aclaración cuando la diferencia sería importante, por ejemplo paquete individual o grande, o cuántas porciones de pizza. Las cifras se muestran como aproximadas; no equivalen a etiqueta nutricional ni a prescripción. Se conservan fuentes y registros históricos, incluidos los creados por las funciones retiradas.

Una estimación completa devuelve un resumen generado desde los resultados de las herramientas. Esto evita una segunda llamada al modelo para repetir números y reduce el consumo de cuota. Consultas encadenadas, correcciones y recetas pueden requerir más llamadas.

## Validación

`tests/natural-food.test.ts` cubre cálculo por ingredientes, supuestos, lectura sin escritura, registro, corrección de cantidad/composición, deshacer, respaldo, aislamiento y retiro de la ruta de imágenes. La suite completa también conserva las pruebas anteriores de fuentes y porciones.

La prueba real es optativa y consume cuota: iniciar el servidor y ejecutar `RUN_LIVE_EVAL=1 node --import tsx scripts/smoke-natural-food.ts` (en PowerShell, definir la variable con `$env:RUN_LIVE_EVAL='1'`). Usa comidas sintéticas y no envía registros personales.

Resultado del 03/12/2026: pregunta informativa de arroz con pollo sin escritura; dos tostadas con queso y café registradas en una llamada; corrección a tres tostadas mediante consulta del diario y cambio de un ingrediente, conservando el café y el ID. La prueba inicial descubrió un escalado de toda la comida; se bloqueó ese uso y se agregó regresión específica. La suite completa pasó 89 pruebas y TypeScript. La interfaz se revisó para confirmar que ya no aparecen códigos ni fotos. Las cifras de IA son estimaciones de porciones asumidas, no una validación de exactitud nutricional.
