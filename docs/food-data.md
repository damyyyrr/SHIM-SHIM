# Datos de alimentos (issue #3)

El servidor ofrece `GET /api/foods/search?q=...&provider=openfoodfacts&market=uy` y `GET /api/foods/product?id=off:CODIGO`. El proveedor `usda` es opcional y usa `USDA_API_KEY` solo en servidor. En el sitio alojado estas rutas exigen la misma sesión privada que el asistente. No se necesita Groq para buscar un producto ni calcular una cantidad.

Open Food Facts utiliza búsqueda por texto con POST y lectura por código en su servicio oficial Search-a-licious, manteniendo la misma fuente de índice para ambos pasos. Si el detalle falla temporalmente, se intenta Product Opener v3.6; los datos ausentes siguen siendo desconocidos. La búsqueda se ejecuta por envío explícito, nunca por cada tecla. Hay caché de 15 minutos (un minuto para resultados vacíos), deduplicación y límites conservadores por instancia. No constituyen una cuota global entre instancias de Workers.

Cada producto mantiene presentación, mercados informados, tamaño de paquete/porción si están disponibles, valores normalizados y procedencia. Uruguay es una preferencia de orden, no una afirmación sobre el mercado de un producto importado. Se requiere confirmar presentación y porción antes de registrar. Un código identifica el registro del proveedor; los valores todavía deben contrastarse con el envase.

El cálculo admite gramos, mililitros, porciones y fracciones/múltiplos de paquete con equivalencias conocidas. No interpreta «6 x 20 g» como un paquete de 20 g ni convierte g/ml sin equivalencia. Nutrientes ausentes son `null`; los ceros expresos se mantienen. No se completa una etiqueta usando el modelo de lenguaje. Esta primera integración exige calorías y los tres macros para convertir una consulta en un registro, en lugar de guardar falsos ceros; una etiqueta incompleta puede consultarse y completarse manualmente.

Los nuevos registros guardan una copia de producto, cantidad y cálculo, con el total consumido y `portions=1`. Los anteriores conservan intacta la semántica de nutrientes por porción multiplicados por `portions`. La extensión opcional `food` del esquema v1 permite abrir SQLite/localStorage y respaldos previos sin reinterpretarlos. El parser comprueba que los nuevos totales coincidan con su copia de fuente. No cambiar la clave de almacenamiento al desplegar.

## Fuentes y atribución

- Open Food Facts y sus colaboradores: base ODbL 1.0 y contenidos DbCL. La procedencia permanece en cada producto/registro. Esta integración consulta datos; no redistribuye una base combinada ni imágenes.
- USDA Agricultural Research Service, FoodData Central: CC0 1.0. No configurar DEMO_KEY como dependencia de producción. Si no hay clave, el proveedor informa que no está configurado y se conserva la carga manual.
- [Documentación y límites de Open Food Facts](https://openfoodfacts.github.io/openfoodfacts-server/api/).
- [Guía de USDA](https://fdc.nal.usda.gov/api-guide/).

Las pruebas offline usan productos sintéticos y cubren normalización, ausencia de datos, conversiones, caché, cuotas, errores, copias y respaldos. La cobertura real de marcas/presentaciones uruguayas debe relevarse con búsquedas explícitas; no se promete cobertura completa ni exactitud por pertenecer a una base.

Verificación online del 02/12/2026: las búsquedas `oreo` y `conaprole` devolvieron diez resultados cada una y se recuperaron fichas de detalle. Hubo presentaciones con nutrientes o tamaño incompletos; la búsqueda no garantiza que el primer resultado sea el paquete comprado en Uruguay. El endpoint legado devolvió 503; Search-a-licious respondió correctamente. Repetir la prueba explícita con `npm run test:foods` cuando se necesite verificar disponibilidad, sin convertirla en dependencia de los tests offline.

En la integración conversacional se detectó que Product Opener podía devolver una ficha sin el campo nutriments mientras el índice oficial lo ofrecía. Se eligió el índice como fuente principal de búsqueda y detalle para evitar esa discrepancia. Se conserva su atribución y no se presenta el resultado como verificado contra el envase.
