# ECONOMÍA Argentina · Rev. 21 experimental

Base: ZIP exacto Rev. 20 experimental. Alcance: primera intervención de consolidación sobre los 30 puntos de la Auditoría Integral Rev. 20. No se agregaron nuevas familias de estimadores. No se tocó GitHub ni se sustituyeron datos observados por supuestos. El release de datos permanece 20261216T030215, ID 3ada740bc92d520341a0. No es una certificación estable.

## Matriz de implementación

**Corregido en el caso reproducido** significa que el defecto concreto fue corregido, no que toda su familia se certificó. **Parcial** significa que se modificó código pero falta parte de la aceptación de la auditoría. **Pendiente** significa que no se implementó la corrección sustantiva. Los 30 puntos se conservan; no se declaran cerrados los que no cumplen todos sus criterios.

| ID | Estado | Cambio efectivo / aceptación restante |
|---|---|---|
| A20-01 | Parcial | Alerta explícita y fechada de IPC, EMAE e IPI oficiales aún no incorporados. La lista procede de la auditoría del 16/12, no es un calendario automático. Falta ingestión real, reintentos y contraste automático. |
| A20-02 | Parcial | Etiquetas distinguen variación interanual desestacionalizada; falta incorporar series originales oficiales y comprobar cuadros del INDEC. |
| A20-03 | Parcial | Panorama separa período mensual completo de parcial posterior, con valor y corte; se observó en Chromium. Falta registrar N de observaciones del parcial y ampliar a todos los consumidores. |
| A20-04 | Pendiente | Se advierte que las tasas EPH calculadas y oficiales pueden diferir; no se reconciliaron denominadores ni se reprodujeron todas las tasas oficiales. |
| A20-05 | Parcial | Informes conservan procedencia EPH, nota metodológica e identidad/hash de la fuente cuando existe en manifiesto; falta cotejo transversal del asistente, fichas y todos los indicadores. |
| A20-06 | Parcial | Panorama fiscal marca estimado si depende de PIB estimado; captura verifica etiqueta. Falta reconciliación con PIB oficial, sensibilidad y validación de cada exportación dependiente. |
| A20-07 | Parcial | Versión de aplicación Rev21, fecha de release separada y pie corregido; falta validar identidad y tiempos en el sitio servido. |
| A20-08 | Pendiente | No se verificó renovación de todas las fuentes ni licencias comerciales. Conservar datos anteriores y reglas existentes; no dar por aprobado. |
| A20-09 | Corregido en el caso reproducido | Fechas imposibles/futuras y precios no válidos se rechazan; se conserva último cierre válido. Pruebas sintéticas. Falta validar sesión, desfases intradía y fuente viva. |
| A20-10 | Corregido en el caso reproducido | CCL cero y precios no positivos producen NA/null, sin infinito; se probaron casos de frontera. Falta recorrer todas las exportaciones de mercado con inputs adversos. |
| A20-11 | Corregido en el caso reproducido | Serie/regla inexistente e IPC de dominio imposible no producen cálculo válido ni TypeError; se conservan distinciones de flujos, tasas y series con signo. |
| A20-12 | Pendiente | No se certificaron vigencia por activo, fecha de rueda, calendario ADR, liquidación ni eventos societarios. Las validaciones A20-09/10 no sustituyen este trabajo. |
| A20-13 | Parcial | Conserva advertencias de inferencia exploratoria y omisión en cortes repetidos; no se valida diseño de encuesta completo, covarianzas ni cobertura. |
| A20-14 | Corregido en el caso reproducido | Deflactor IPC trimestral promedio opcional; ingresos reales en ARS del último trimestre seleccionado, unidades explícitas, confirmación al usar nominales de varios cortes. Se probó sobre bases reales; no es validación de deflactores regionales. |
| A20-15 | Corregido en el caso reproducido | Introducción y pie distinguen agregados e individuales, 2T2024–2T2026 para constructor; se conservan muestras efectivas por corte. |
| A20-16 | Parcial | Contrato EPH y registro de resultados, botón Registrar para informes, integración de coeficientes y advertencias PDF/XLSX, comparación descriptiva de EPH. Prueba del Logit y rechazo de alteración en registro de memoria Node; falta persistencia real de navegador, contrato de los demás estimadores y comparación compatible universal. |
| A20-17 | Pendiente | La plantilla común de todos los estimadores no se implementó. MCO y constructor EPH mantienen sus diseños; faltan ARIMA, VECM, DiD, panel, IV, Heckman y demás recorridos. |
| A20-18 | Parcial | Cuadrícula 4×2 en escritorio, fuentes plegables y ocho accesos a fichas; el encabezado de gráficos entra en la primera pantalla de 1440×900, pero el gráfico completo aún requiere desplazamiento. |
| A20-19 | Parcial | Regresores compactos, filtros avanzados plegados y acción Estimar al inicio; falta resumen vivo completo, etapas y pestañas homogéneas. |
| A20-20 | Parcial | Corrección de ancho de Dólar hoy a 390 px y acceso Guardar/Asistente en barra; faltan barrido completo 320–430 px, zoom y accesibilidad táctil. |
| A20-21 | Parcial | Mejora relevancia para PIB, Gini, fiscal y dólares financieros; aún falta distinguir toda operación y vista y ampliar corpus de relevancia. |
| A20-22 | Parcial | Autocompletado cierra al perder foco y deja Tab en orden lógico; falta lector de pantalla, etiquetas y patrón ARIA completo. |
| A20-23 | Parcial | Rutas de subvista y alias ARIMA/constructor; probados enlaces tras carga. Falta prueba en frío, historial completo y persistencia de especificación. |
| A20-24 | Parcial | Comparador disponible solo con dos análisis elegibles, incluye estimaciones EPH descriptivas. No es todavía una entidad de investigación transaccional única ni un comparador universal de muestras compatibles. |
| A20-25 | Pendiente | No se terminó la reorganización por tareas del simulador, mercados e informes. No se quitaron herramientas existentes. |
| A20-26 | Parcial | Año/trimestre explícito, inflación anual de calendario, Gini EPH, ambigüedad de dólares financieros; se prueban consultas concretas. Falta evaluación adversaria integral de semestres/rangos y cualquier entidad. |
| A20-27 | Parcial | Dirección TEA→TNA y acceso a Ramsey; se mantiene horizonte de pronóstico. No se ejecutan aún escenarios empresariales desde el asistente, ni se verificó proveedor real. |
| A20-28 | Parcial | Precisión de coeficientes/Gini mejorada, linaje EPH y resultado Logit en PDF/XLSX; se generaron archivos reales desde prueba Node, suite de informes aprobada. Falta cotejo completo de nuevos archivos con Excel y vista de producción. |
| A20-29 | Pendiente | Chromium inline, sin persistencia de origen real; no hay certificación Chrome/Firefox/WebKit, HTTPS, carga fría ni motor local conectado desde producción. |
| A20-30 | Pendiente | No se verifica sitio servido, licencias, proveedor real, privacidad ni restauración transaccional integral. No se hereda aprobación previa. |

## Pruebas

Los logs de `pruebas_rev21/` pertenecen a esta intervención. Los registros Rev20 y anteriores son históricos. La prueba de aceptación de esta revisión es `node tests/test_rev21.js`, incorporada al corredor general. El recorrido `python tests/test_rev21_ui.py` emplea Chromium local con HTML/JS inline y almacenamiento simulado; requiere Playwright y Chromium en la ruta indicada por el script. `tests/test_rev19_ui.py` abre el bloque avanzado y elige IPC para la especificación de cortes repetidos, a fin de probar los controles nuevos. No se cambian los resultados esperados del motor histórico. No se afirma que todas las suites originales se reejecutaron en esta revisión.

Los archivos de ejemplo `pruebas_rev21/informe_eph.pdf` y `.xlsx` se generan con un Logit de desocupación; no contienen filas individuales. El registro universal exige WebCrypto; abrir el HTML directamente puede no permitir el registro persistente. Usar un origen seguro conforme a la documentación previa. No se sustituyó la seguridad por una huella simulada.

## Uso

Extraer en carpeta nueva. Abrir ecoarg/index.html para las funciones locales; el registro con huellas y el motor Python requieren las condiciones de origen/conexión de la plataforma. Conservar backup de la Rev20 y de proyectos. No desplegar como estable: quedan aceptaciones y fuentes pendientes. No se modificaron datos de origen ni se publicó el sitio.

**Resultado de esta corrida: 595 aprobadas, 0 fallidas en 14 suites/recorridos completados.** No incluye las suites de Rev20 no reejecutadas.

| Suite | Aprobadas | Fallidas |
|---|---:|---:|
| contraste_rev18 | 1 | 0 |
| contraste_rev19 | 8 | 0 |
| run_tests | 301 | 0 |
| test_asistente | 17 | 0 |
| test_contrato | 65 | 0 |
| test_cotizaciones | 23 | 0 |
| test_empresas | 47 | 0 |
| test_informes | 21 | 0 |
| test_rev17 | 21 | 0 |
| test_rev18 | 20 | 0 |
| test_rev19 | 22 | 0 |
| test_rev19_ui | 20 | 0 |
| test_rev21 | 20 | 0 |
| test_rev21_ui | 9 | 0 |
