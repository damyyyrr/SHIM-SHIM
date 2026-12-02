# Catálogo de Smart Fit (issue #8)

Perfil → Tu gimnasio permite seleccionar Smart Fit Ciudad de la Costa y cargar fichas de equipos. Se parte de dirección y horarios publicados por la sede, con URL, fecha y alcance; la plantilla no contiene máquinas, marcas, modelos ni incrementos supuestos.

El catálogo pertenece al perfil y viaja dentro del respaldo existente. Cada ficha tiene ID estable, nombre/alias, tipo, marca/modelo opcionales, movimiento, notas, unidad y convención de registro, rango/incremento opcionales y procedencia. Las cargas desconocidas quedan ausentes; no se permite guardar números sin indicar su unidad. La interpretación de una foto se puede anotar como propuesta, sin fingir que fue confirmada.

«Guardar ficha» actualiza el borrador del perfil; «Guardar mi perfil» persiste el conjunto. Se pueden editar fichas y marcar equipos retirados o volver a usarlos. Retirar conserva ID y datos; no altera rutinas ni sesiones. Se rechazan IDs duplicados, rangos invertidos y confirmaciones sin fecha/fuente. Las consultas de perfil del asistente omiten equipos propuestos o retirados como disponibles, conservando el estado completo para cambios y respaldos.

Este issue no implementa identificación automática por foto ni integra cargas de máquinas con ejercicios. Esas vinculaciones y guías corresponden a #9, y las recomendaciones específicas a #12/#13. No se consulta la cuenta de Smart Fit ni se interpreta su gráfico de asistencia como ocupación de equipos.

## Relevamiento pendiente

El propietario aportará nombres que recuerda y podrá enviar fotos para ayudar a identificar equipos. Registrar la fuente de cada identificación y mantener sin confirmar el modelo, la carga inicial o el incremento si no se ven de forma fiable. No completar el inventario copiando el de otra sucursal.

[Ficha oficial de la sede](https://www.smartfit.com.uy/gimnasios/ciudad-de-la-costa), consultada el 02/12/2026. El inventario real continúa pendiente; el mecanismo de carga, persistencia y confirmación se puede probar con fichas sintéticas sin agregarlas a la plantilla pública.

QA web a 390×844: seleccionar la sede, crear una ficha sintética con marca/unidad pendientes, guardar el perfil, reabrirlo y marcar la ficha retirada. El estado y los contadores se conservaron sin inventar equipos en la plantilla. Las pruebas offline cubren copia/restauración del catálogo e historial, procedencia, cargas desconocidas, rangos, retiro y exclusión de propuestas en lecturas del asistente. Faltan pruebas físicas en los celulares y el relevamiento aportado por el usuario.
