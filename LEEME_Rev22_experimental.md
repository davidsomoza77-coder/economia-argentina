# ECONOMÍA Argentina · Rev. 22 experimental

Base: ZIP Rev21 proporcionado por el usuario. Se mantiene el release de datos y no se han renovado fuentes. Candidato experimental, no aprobado para producción. No hubo publicación ni acceso a credenciales o proveedor real. El registro Rev21 queda como antecedente, no como prueba actual.

## Cambios efectivos

- Econometría: navegación común a configuración, resultados visibles y guardar especificación. No es un contrato único para todas las familias de estimadores. El acceso a resultados localiza una tarjeta visible con tabla o gráfico; no reemplaza la navegación específica.
- EPH: resumen vivo del método, variable dependiente, regresores, muestra temporal, edad, sexo, región, ponderación, errores, deflactor y efectos. Se conserva el constructor y el registro EPH de Rev21.
- Proyectos: prevalidación de estructura, huella y contrato; se descartan referencias a registros no incluidos o conflictivos, no se sobrescriben IDs existentes. Importación atómica en una transacción IndexedDB de dos almacenes; el backend memoria usa un lote y no comunica éxito ante fallo. La interfaz de proyectos simples informa fallo de persistencia en vez de éxito ficticio. Límite 20 MB para importaciones simples. No se certificó concurrencia ni restauración completa desde el navegador real.
- Búsqueda: nombre accesible de combobox, anuncios de cantidad de resultados y Enter no interceptado si no hay selección. No constituye auditoría de lector de pantalla.
- Mercados: calendario regular independiente NYSE con zona America/New_York y margen poscierre de 30 minutos incluso en medias ruedas; no cubre cierres excepcionales. La fecha de fuente ADR sigue siendo inferida por descarga, no acreditada. Rechazo de cierres futuros/no positivos/no finitos y CCL no válido en acciones.
- Dólar: etiqueta reciente (hasta 15 minutos desde timestamp de la fuente), atrasada o cierre histórico. Una consulta reciente no garantiza precio reciente ni negociabilidad. Dato parcial del panorama muestra N cuando figura en catálogo; si falta, se indica explícitamente.
- Publicación: comparación SHA256 de todos los archivos de carpeta pública salvo marcador .nojekyll, incluso subcarpetas; falta de index es error. Separación del candidato del último despliegue exitoso registrado. No se hizo verificación remota.
- Móvil: ajuste del gráfico Dólar hoy a 320 px, y comprobaciones 320/360/390/430 px. Pruebas Chromium inline con red bloqueada y almacenamiento simulado.
- Runner: nuevas pruebas, errores de ejecución no se pueden contar como éxito; las pruebas inline/HTTP Rev22 se incluyen con --e2e. Se conserva la validación de fecha de cotización de Rev21; fixture futuro de E2E actualizado a hora real simulada.

## Matriz de aceptación (30 puntos de auditoría Rev20)

| ID | Estado en Rev22 | Aceptación pendiente |
|---|---|---|
| A20-01 | Parcial anterior | Ingestión real de IPC/EMAE/IPI y cotejo independiente |
| A20-02 | Parcial anterior | Series originales INDEC y reconciliación |
| A20-03 | Mejora | N del parcial si disponible; falta todos los consumidores |
| A20-04 | Pendiente | Denominadores y contraste de tasas EPH oficiales |
| A20-05 | Parcial anterior | Linaje transversal asistente y fichas |
| A20-06 | Parcial anterior | PIB oficial y sensibilidad fiscal |
| A20-07 | Mejora | Identidad de candidato vs despliegue; sitio real pendiente |
| A20-08 | Pendiente | Renovación de fuentes y licencias |
| A20-09 | Mejora | Calendario y timestamp; sesión/fuente viva no certificadas |
| A20-10 | Mejora | CCL y cierres adversos; exportaciones restantes |
| A20-11 | Caso corregido Rev21 | Reejecución completa del motor |
| A20-12 | Mejora | NY regular/DST; fechas por activo, eventos, medias ruedas y licencias |
| A20-13 | Parcial anterior | Diseño muestral, varianzas y cobertura |
| A20-14 | Caso corregido Rev21 | Validación deflactores regionales |
| A20-15 | Caso corregido Rev21 | Auditoría de cobertura completa |
| A20-16 | Mejora | Atomicidad implementada; prueba real de IndexedDB bloqueada y contratos restantes |
| A20-17 | Mejora | Accesos comunes; falta plantilla y contrato universal |
| A20-18 | Parcial anterior | Gráfico completo en primera pantalla |
| A20-19 | Mejora | Resumen dinámico; etapas y pestañas homogéneas |
| A20-20 | Caso corregido | Dólar hoy 320–430 px inline; falta barrido todas las pantallas y táctil |
| A20-21 | Parcial anterior | Corpus amplio de relevancia |
| A20-22 | Mejora | Nombre accesible y anuncios; lector de pantalla pendiente |
| A20-23 | Parcial anterior | Historial y carga en frío HTTP pendientes |
| A20-24 | Mejora | Importación transaccional; entidad única/comparador universal pendientes |
| A20-25 | Pendiente | Reorganización por tareas |
| A20-26 | Parcial anterior | Evaluación adversaria de rangos |
| A20-27 | Parcial anterior | Escenarios empresariales en asistente y proveedor real |
| A20-28 | Parcial anterior | Cotejo Excel/PDF completo y producción |
| A20-29 | Bloqueado | HTTP local ERR_BLOCKED_BY_ADMINISTRATOR; no se reemplaza por simulación |
| A20-30 | Mejora | Verificador de todos los archivos; HTTPS/privacidad/licencias/producción pendientes |

## Pruebas de esta intervención

58 comprobaciones aprobadas en 6 suites completadas (4 SciPy, 11 vintages, 15 proveedor simulado, 10 mercados/publicación, 5 registro con doble explícito de contrato, 13 interfaz inline). Cinco suites excedieron 120 segundos en ejecución concurrente; otras no se completaron al detener el corredor. La prueba HTTP real fue bloqueada por la política de Chromium del entorno; no se certifican almacenamiento real, despliegue, Firefox o WebKit. Los resultados del intento se incluyen en pruebas_rev22. Los archivos de pruebas Rev21 y anteriores son históricos.

Para repetir: `python tests/correr_todo.py --e2e` desde ecoarg, con Python/Node y dependencias del proyecto instaladas; Chromium ejecutable configurado por ECOARG_CHROMIUM cuando corresponda. El modo local servido es necesario para prueba real de persistencia. No usar esta revisión como release estable.
