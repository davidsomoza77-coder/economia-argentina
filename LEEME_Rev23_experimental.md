# ECONOMÍA Argentina · Rev. 23 experimental

Base exacta: Rev. 22 experimental. Se priorizó integración sin sustituir los contratos científicos existentes, y una organización incremental sin eliminar herramientas. Release de datos conservado: 20261216T030215, ID 3ada740bc92d520341a0. No hay despliegue ni certificación de producción.

## 1. Contrato de resultados

- `resultados_comunes.js`: envolvente común v1 y nuevo tipo de registro `estimacion`, con especificación, muestra, bloques de coeficientes, métricas, diagnósticos disponibles, pronósticos, procedencia, advertencias, privacidad e integridad SHA-256. Estadísticos no disponibles quedan nulos; no se inventan. Los contratos nativos MCO, ARIMA, VECM, EPH y escenarios conservan su validación; se les añade una proyección común (no una sustitución de contrato). No todos tienen las mismas propiedades ni la misma acreditación de insumos.
- Se conectaron adaptadores de captura para regresión de series, VAR, AR, Logit/Probit/MPL, DiD, panel, DiD escalonado, RDD, estimación CSV (incluido IV, efectos fijos, cuantil), multinomial, Heckman/Tobit y duración. ARIMA/VECM y constructor EPH se enlazan al contrato nativo. Las capturas de los nuevos adaptadores son agregadas; el hash se calcula sobre insumos y no se guardan filas originales en el resultado. No todos los adaptadores se recorrieron de punta a punta: la presencia del código no certifica que todos registren correctamente toda configuración. No se registran todos los diagnósticos/IRF/descomposiciones. Las descomposiciones y las demás herramientas sin adaptador siguen pendientes.
- Registro común con verificación de integridad, exportación JSON, selector directo en informes, vista de comparación de dos resultados únicamente si coinciden método, insumos, especificación y muestra. Se conserva el contrato original. La vigencia de una instantánea nueva no se acredita automáticamente; se excluyen de informes resultados privados, simulados, sin fecha final o con distinta identidad de datos. La comparación no es un contraste estadístico.
- Las regresiones EPH mantienen advertencia de inferencia exploratoria. No se certificó el diseño de encuesta ni se actualizaron fuentes. Falta cerrar contrato universal, contrastes independientes por adaptador, reproducibilidad y cobertura completa del asistente.

## 2. Experiencia de usuario

- Barras por tarea de econometría, microdatos, modelos, mercados e informes, accesos a configuración y resultados en vista activa, registro y descarga común donde hay adaptador, controles táctiles de 44 px y manejo de desbordamiento. Selector directo de resultados en informes sincronizado con Proyectos; mensaje explícito si el registro no está disponible. Corrección de carreras al cargar cortes EPH.
- Se mantiene la navegación y los formularios propios. Es una reorganización incremental, no una plantilla de siete etapas implantada en todas las pantallas. Falta ordenar todos los formularios por etapas, revisar todos los modelos y módulos en móvil, verificar lectores de pantalla, historiales, errores y estados de carga. El barrido móvil medido solo corresponde a Dólar hoy (320, 360, 390 y 430 px).

## 3. Seguridad y producción

- Peticiones del motor local con endpoint validado, sin credenciales implícitas ni redirecciones ni referer; cotización en vivo pasa a ser opt-in si no había autorización previa. Se rechaza Content-Length negativo en el servidor. Se conservan controles loopback/token/Host/Origin; `null` sigue permitido en la configuración heredada para uso local, no equivale a certificación de aislamiento. Se mantienen secretos fuera del ZIP según exclusiones anteriores.
- Pruebas HTTP reales mediante cliente Python local: capacidades, token, Host, Origin, JSON inválido, tipo de contenido, cabeceras y preflight. No es una prueba de navegador ni de seguridad integral.
- Navegación HTTP de Chromium bloqueada por política del entorno (`ERR_BLOCKED_BY_ADMINISTRATOR`). Chromium inline con localStorage simulado no certifica IndexedDB, HTTPS ni recarga real. No se dispone de Firefox/WebKit instalados; tampoco se verificó sitio desplegado, servicio externo vivo, licencia, rendimiento real, ni integración navegador-motor. No se publicaron archivos ni se contactó ningún proveedor comercial. No aprobar producción.

## Pruebas ejecutadas

Registros nuevos en `pruebas_rev23/`. Resultados de ejecuciones de esta revisión, no acumulados históricos:

| Suite | Aprobadas | Fallidas | Alcance |
|---|---:|---:|---|
| Motor JS histórico | 301 | 0 | Núcleo y regresiones |
| Informes histórico | 21 | 0 | PDF/XLSX y LibreOffice |
| Interfaz Rev22 inline | 13 | 0 | Recorrido anterior, incluido en el nuevo recorrido |
| Contrato común Rev23 | 10 | 0 | MCO de prueba, hash, mutación, memoria, privacidad, informes |
| Seguridad HTTP loopback Rev23 | 10 | 0 | Peticiones reales al servidor Python |
| Interfaz Rev23 inline | 20 | 0 | Navegación, barras, selector, Dólar hoy; no persistencia real |
| Navegador con origen HTTP | — | — | Bloqueada por política del entorno |

375 comprobaciones aprobadas en seis ejecuciones completas (13 del recorrido anterior se solapan con las 20 del nuevo; no son pruebas únicas). La primera corrida de la nueva interfaz detectó selector ausente sin almacenamiento y fue corregida; log final conserva la reejecución. El motor histórico y los informes históricos se ejecutaron durante la intervención, antes de los ajustes finales de interfaz y RDD. No se reejecutó toda la batería histórica. Los logs de otras revisiones son históricos. Nuevas suites incorporadas al corredor general.

## Estado de aceptación

| Frente | Estado | Cierre pendiente |
|---|---|---|
| Integración universal | Parcial | Todos los adaptadores, diagnósticos, contratos nativos y comparación/reproducción validados |
| Experiencia de usuario | Parcial | Reorganización pantalla por pantalla y accesibilidad real |
| Producción | No certificada | Navegadores reales, IndexedDB, HTTPS, privacidad, servicios vivos, sitio servido y batería completa |

Extraer en una carpeta nueva, conservar backup de proyectos y de Rev22. Para registro persistente usar origen seguro y navegador compatible; no interpretar memoria simulada como persistencia. No reemplazar una versión estable con esta experimental.
