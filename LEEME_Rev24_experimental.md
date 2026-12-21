# ECONOMÍA Argentina · Rev. 24 experimental

Base: Rev. 23 experimental. Consolidación sobre el plan de 30 puntos A20. No es una certificación estable ni una publicación; no se sustituyeron datos observados ni se introdujeron familias nuevas. La identidad del release de datos se conserva. Los originales EPH no están en el paquete: las bases compactas cubren exclusivamente 14 años y más. Conservar respaldo de la revisión anterior y de proyectos.

## Cambios efectivos y aceptación pendiente

**P** = avance parcial; **R** = defecto concreto corregido, no implica cierre del criterio integral; **N** = sin intervención sustantiva o no verificado. Ninguna fila acredita por sí sola producción.

| ID | Estado | Evidencia / aceptación restante |
|---|---|---|
| A20-01 | P | Referencias oficiales registradas aparte en `pruebas_rev24/fuentes_verificadas.json`; no se incorporaron niveles nuevos: recuperación HTTP de originales bloqueada por DNS. Falta calendario e ingestión real. |
| A20-02 | P | Se conservan distinciones de series originales y desestacionalizadas; falta contraste de niveles y consumidores. |
| A20-03 | P | Se conservan período parcial, corte y N del panorama; falta propagación universal. |
| A20-04 | R | Tasas 14+ excluyen estados no válidos y PONDERA no positivo, actividad/empleo sobre igual denominador; desocupación sobre PEA. Contraste independiente de nueve cortes compactos. No se pueden reconciliar tasas de población total sin originales de menores de 14 años. |
| A20-05 | N | No se recuperaron originales EPH; reconstrucción y linaje integral pendientes. |
| A20-06 | P | Se conserva rótulo fiscal estimado; reconciliación y sensibilidad pendientes. |
| A20-07 | P | Identidad Rev24 en interfaz y pie; sitio servido no probado. |
| A20-08 | N | Licencias y continuidad de fuentes no certificadas. |
| A20-09 | P | Se mantienen validaciones y calendarios previos; fuente viva no probada. |
| A20-10 | P | Se mantienen controles de cocientes y precios; exportaciones adversas no exhaustivas. |
| A20-11 | P | Se mantienen reglas de agregación; no se certifica todo el catálogo. |
| A20-12 | N | Eventos societarios, liquidación y vigencia por instrumento pendientes. |
| A20-13 | P | Se preservan advertencias de inferencia exploratoria; no se dispone de diseño de encuesta completo. |
| A20-14 | P | Deflactores previos conservados; falta contraste regional transversal. |
| A20-15 | P | Nueve cortes contrastados, universo 14+ explícito; faltan originales y reconciliación con agregados de población total. |
| A20-16 | P | Validación semántica común más estricta; adaptadores adicionales de simulación IV y descomposiciones Oaxaca/RIF; no toda familia ni toda proyección nativa está integrada o contrastada. |
| A20-17 | P | Se mantienen accesos por tarea; falta recorrido funcional completo de cada método. |
| A20-18 | P | Panorama anterior conservado; falta reorganización y validación completa. |
| A20-19 | R | Período y población del constructor visibles por defecto; recorrido Rev19 y caso dirigido. Falta aceptación universal de combinaciones. |
| A20-20 | R | Corrección de desbordamientos de Descomposiciones, factores específicos y Oates a siete anchos; las tablas anchas mantienen desplazamiento local. Falta aceptación de todas las vistas a todos los anchos, zoom y orientación. |
| A20-21 | P | Relevancia previa conservada; corpus ampliado pendiente. |
| A20-22 | P | Controles previos conservados; lector de pantalla y auditoría completa pendientes. |
| A20-23 | P | Recorrido inline no sustituye carga fría/historial de origen real. |
| A20-24 | P | Firma de compatibilidad de bloques, parámetros, muestras y privacidad reforzada; falta entidad transaccional universal y comparación de modelos distintos con pruebas adecuadas. |
| A20-25 | P | Accesos por tarea anteriores conservados; reorganización de todos los módulos pendiente. |
| A20-26 | P | Se conservan casos históricos del asistente; falta evaluación de todas las ambigüedades. |
| A20-27 | P | No se ejecutaron escenarios empresariales universales desde el asistente ni proveedor real. |
| A20-28 | P | DiD observado conserva período efectivo; CSV invalida salida y script al cambiar/fallar archivo, limita tamaño y descarta lecturas obsoletas. Falta paridad integral entre todas las exportaciones. |
| A20-29 | N | Sin certificación de IndexedDB real, Firefox/WebKit, HTTPS, recarga o restauración. Pruebas HTTP de seguridad del servidor no equivalen a E2E. |
| A20-30 | P | Huellas de aprobación ampliadas a componentes nuevos y suites adicionales; se registran timeouts explícitamente. Sin certificación de staging, dependencias, servicios vivos ni URL desplegada. |

## Uso y reproducción

Extraer en carpeta nueva. Abrir `ecoarg/index.html` para funciones locales. Para registro con WebCrypto y motor Python usar el origen seguro indicado en la documentación del proyecto. No publicar como estable. `python empaquetar.py --verificar .` comprueba integridad del paquete extraído. `node tests/test_rev24.js`, `python tests/test_rev24_eph.py` y `python tests/test_rev24_ui.py` reproducen controles dirigidos; las pruebas de navegador requieren Playwright/Chromium. `python tests/correr_todo.py --e2e` ejecuta el corredor obligatorio (requiere dependencias y navegadores disponibles); `ECOARG_TIMEOUT_SUITE` ajusta el límite por suite. Resultados históricos no equivalen a pruebas sobre Rev24. Consultar los registros de `pruebas_rev24/` y `pruebas_resultado.json`.

## Resultado de esta intervención

1041 comprobaciones aprobadas en 31 de 31 suites intentadas (pueden existir solapamientos). 0 suite(s) no aprobada(s) o interrumpida(s): . Las pruebas se ejecutaron en etapas; no se certifica una corrida completa sobre el candidato final. El recorrido ampliado inline registró 80/80 rutas visibles y activas a 390 px, sin desbordamientos de documento ni excepciones JS. La prueba dirigida aprobó 28/28 comprobaciones (21 combinaciones vista/ancho y 7 controles de EPH/CSV/errores). Se conservan las evidencias de los intentos iniciales. No se reejecutó la suite histórica extensa de empaquetado; se verifica independientemente el ZIP final. No se probaron navegadores sobre origen real en esta intervención. Se compararon 8.966 archivos de datos y releases con Rev23: cero diferencias.

| Suite | Aprobadas | Estado |
|---|---:|---|
| run_tests.js | 301 | aprobada |
| test_actualizar.py | 69 | aprobada |
| contraste_scipy.py | 4 | aprobada |
| test_motor.py | 68 | aprobada |
| test_cointegracion.py | 31 | aprobada |
| test_contrato.py | 65 | aprobada |
| test_informes.py | 21 | aprobada |
| test_servicio.py | 45 | aprobada |
| test_asistente.js | 17 | aprobada |
| test_asistente_proveedor.py | 15 | aprobada |
| test_empresas.js | 47 | aprobada |
| test_vintages.py | 11 | aprobada |
| test_mercado.py | 29 | aprobada |
| test_cotizaciones.js | 23 | aprobada |
| test_cotizaciones.py | 26 | aprobada |
| test_rev17.js | 21 | aprobada |
| test_rev18.js | 20 | aprobada |
| contraste_rev18.py | 1 | aprobada |
| test_rev19.js | 22 | aprobada |
| contraste_rev19.py | 8 | aprobada |
| test_rev21.js | 20 | aprobada |
| test_rev22.py | 10 | aprobada |
| test_rev22_registro.js | 5 | aprobada |
| test_rev23.js | 10 | aprobada |
| test_rev23_seguridad.py | 10 | aprobada |
| test_rev24.js | 13 | aprobada |
| test_rev24_eph.py | 9 | aprobada |
| test_rev24_ui.py | 28 | aprobada |
| test_rev19_ui.py | 20 | aprobada |
| test_rev23_ui.py | 20 | aprobada |
| test_operacion.py | 52 | aprobada |
