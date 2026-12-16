# SHIM-SHIM

App de gimnasio en React Native, Expo y TypeScript para Android, iOS y web. La navegación reúne Hoy, Comidas, Entrenar e Historial. Copito ayuda a registrar alimentos y actúa como coach del perfil activo. La dirección visual Compañero usa verdes suaves, tipografía redondeada y una mascota animada.

## Probar online

La versión web se aloja con un servidor de IA online y acceso privado mediante Sites. No necesita que la computadora esté encendida. La clave de Groq se configura como secreto del servidor, nunca en el código del celular. El acceso inicial está limitado al propietario; compartir con otra persona requiere invitarla al sitio.

Los perfiles y registros se guardan en este dispositivo: `localStorage` en web y SQLite en Android/iOS. Todavía no hay sincronización ni cuentas propias de SHIM-SHIM. Dos perfiles locales no constituyen una barrera de seguridad entre personas que usan el mismo navegador. Exportá un respaldo antes de borrar datos o cambiar de dispositivo.

En **Perfil → Tu gimnasio** se puede preparar el catálogo de Smart Fit Ciudad de la Costa, con fichas confirmadas o pendientes y cargas opcionales. El inventario inicial está vacío hasta relevar los equipos reales. Ver [catálogo y relevamiento](docs/gym-catalog.md).

## Conversar con Copito

En **Comidas → Registrar con Copito** contás qué comiste en lenguaje natural. Copito estima calorías y macros con porciones habituales y supuestos visibles, sin exigir gramos ni identificar un producto exacto. «Comí dos tostadas con queso» registra una estimación reversible; «¿cuánto tendría arroz con pollo?» solo la calcula. Se pueden corregir cantidades o ingredientes sin duplicar comidas. Favoritos, recetas y dictado siguen disponibles. Se retiraron códigos de barras, fotos de etiquetas y fotos de platos.


En **Hoy → Consultar a mi coach** revisa progresiones, historial real y evidencia. Puede preparar una sesión más corta, proponer cambios de rutina, reemplazar equipos confirmados o revisar la semana. Todas las modificaciones del coach requieren aplicar la tarjeta y se pueden deshacer mientras no haya conflictos. El entrenamiento y las series se registran desde sus pantallas.

El perfil del coach incluye experiencia, días, tiempo, preferencias y tono. Para modificar su estilo se edita `server/coach-personality.ts`; para las reglas y fuentes, `server/coach-tools.ts` y `src/domain/coach-evidence.ts`. La personalización usa contexto y herramientas, no fine tuning.

Groq GPT-OSS 120B estima a partir del texto y Whisper transcribe el dictado. Los totales se suman con herramientas y la respuesta de una estimación terminada no necesita otra llamada al modelo. La clave permanece en el servidor. Cada perfil conserva sus datos; el servidor limita herramientas según el modo y el cliente valida cambios atómicos antes de persistirlos. Los mensajes muestran llamadas, tokens reales y latencia cuando el proveedor informa su consumo. Las cuotas pueden variar y provocar esperas; no se activa un plan pago.

Ver [evidencia del coach](docs/coach-evidence.md), [habituales y recetas](docs/food-library.md), [datos de alimentos](docs/food-data.md) y [resultados y límites de evaluación](docs/evaluation.md).

## Desarrollo local

Node.js 22.6 o superior y npm. Copiar `.env.example` a `.env`, completar `GROQ_API_KEY` y mantener ese archivo fuera de Git.

```powershell
npm ci
npm run build:hosted
npm run ai
```

Abrir `http://127.0.0.1:8787` (o el puerto `AI_PORT` de `.env`). Para editar con recarga rápida, ejecutar además `npm run web`; Metro reenvía `/api` al servidor local. El servidor de desarrollo escucha solo en loopback. La web alojada usa su propio servidor protegido y no depende de este proceso.

Ollama queda disponible como alternativa local mediante `AI_PROVIDER=ollama` y `OLLAMA_MODEL`; necesita la computadora encendida y un modelo instalado. La opción online elegida no necesita Ollama.

## Android e iOS

```powershell
npm start
```

El proyecto comparte la interfaz y persistencia nativas. La integración online alojada usa la sesión del navegador de Sites: una compilación nativa necesita un backend y autenticación compatibles; configurar una URL por sí solo no reemplaza ese inicio de sesión. Por ahora, para usar la IA online en ambos celulares, abrir la versión web.

`eas.json` incluye un perfil preview para generar un APK después de configurar Expo y firma. No hay APK/IPA generado ni pruebas físicas de esta versión. La distribución iOS necesita la firma correspondiente de Apple.

## Progresión y comidas

La progresión doble exige todas las series al máximo del rango, técnica cómoda y RIR suficiente antes de sugerir subir el incremento configurado. Los ejercicios guardan una copia en cada sesión, de modo que editar una rutina no reescribe el historial.

Las proyecciones usan historial real cuando existe. Sin suficientes observaciones, muestran un escenario condicional de una repetición total adicional por sesión; los datos de ejemplo se identifican y no justifican fechas personales. Si faltan dos repeticiones totales, el escenario contempla dos sesiones para completarlas y evaluar la carga en la tercera.

Los objetivos nutricionales empiezan sin definir. El catálogo tiene valores ilustrativos por porción; registrar una comida o editar objetivos funciona, pero no existe una prescripción dietaria automática basada solo en la meta. Copito pide datos faltantes y debe presentar las estimaciones como propuestas.

## Validación y alojamiento

```powershell
npm test
npm run typecheck
npm run build:hosted
npm run test:ai
```

`test:ai` usa la API real y consume cuota; trabaja con datos sintéticos y verifica una consulta de progresión y un cambio de objetivo semanal. Las pruebas automáticas cubren progresión, respaldos, separación de perfiles, conflictos, propuestas, deshacer, comidas, sesiones completas por herramientas y transporte de llamadas a Groq.

`build:hosted` exporta la web e incorpora sus recursos en un Worker ESM (`dist/server/index.js`). `.openai/hosting.json` vincula el repositorio con el sitio existente. Los secretos se inyectan en ejecución; no se incluyen en el bundle ni en el archivo de despliegue. El Worker exige la identidad que proporciona el acceso privado de Sites para las rutas de IA.

```text
src/assistant/           Herramientas, cambios, proyecciones y tarjetas
src/domain/              Entrenamiento, comidas, tipos y ejemplos
src/data/                Persistencia, respaldos y estado compartido
src/screens/             Conversación y vistas de gestión
server/                  Agente, proveedor Groq/Ollama y servidor local
worker/                  Servidor alojado con acceso privado
scripts/                 Build y prueba de IA real
tests/                   Pruebas de dominio e integración de herramientas
```
