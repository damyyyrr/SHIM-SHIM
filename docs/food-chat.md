# Comidas con Mimo (issue #4)

Desde Comidas → Registrar con Mimo se abre una conversación separada de la general y del resto de los perfiles. El servidor recibe `mode=food` y expone solo búsqueda, identificación, cálculo, diario, registro/corrección, propuesta de estimación, eliminación confirmada y deshacer. Un nombre de herramienta de entrenamiento enviado en este modo se rechaza aunque el modelo lo solicite.

Un identificador de producto solo permite consultar fuentes permitidas. `record_food` recupera la ficha, calcula la cantidad y produce un cambio validado. La IA no puede enviar nutrientes propios a ese comando. Corregir con `meal_id` conserva la copia de fuente original y reemplaza un registro, sin agregar otra comida. Las estimaciones se crean con otra herramienta y siempre quedan pendientes de aceptación; no se pueden presentar como productos verificados ni aplicar automáticamente.

Las fichas conservan sus limitaciones de datos, presentación y mercado. Hace falta aclarar el tamaño cuando el mensaje solo dice «un paquete». Los nutrientes desconocidos no se reemplazan por ceros. Consultar una cantidad muestra una tarjeta calculada, sin escribir. Las tarjetas de registro y propuesta permiten corregir cantidad, aceptar/descartar o deshacer según su estado.

El controlador informa al modelo qué cambios se aplicaron realmente. Leer una ficha o calcular no equivale a guardar, y el agente conserva las herramientas para completar una escritura solicitada. El turno se confirma en el cliente solo después de recibir y validar la respuesta completa. Las conversaciones anteriores sin modo se conservan como generales, sin copiarlas al contexto de alimentos.

## Verificación

- Pruebas offline de cálculo sin escritura, registro y corrección con fuente histórica, deshacer, estimaciones pendientes, herramientas fuera de alcance, aislamiento y fallos a mitad de turno.
- `npm run test:food-chat` ejecuta casos sintéticos con Groq y Open Food Facts reales y consume sus cuotas; requiere el servidor local. `AI_SMOKE_URL` configura la URL y `FOOD_SMOKE_CASE=calculate` ejecuta solo el cálculo.
- Prueba real de una cantidad desconocida: pidió aclaración y no produjo cambios. Consulta de 44 g de un producto identificado: usó la herramienta de cálculo y no escribió.
- QA web en viewport de 390×844: registro de 44 g, corrección a 22 g, una única comida en el diario y total actualizado, con fuente visible. No sustituye pruebas físicas de Android/iPhone.

El inicio y la navegación global aún conservan la estructura del prototipo; su reorganización está en #6. Favoritos y recetas son parte de #5; cámara/etiquetas/voz tienen sus propios issues. No se incorporaron aquí ni se activaron proveedores pagos.
