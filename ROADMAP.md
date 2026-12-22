# Hoja de ruta

Orden acordado con la dirección del proyecto. Un punto se cierra cuando está publicado y verificado en una corrida real.

| # | Punto | Estado |
| --- | --- | --- |
| 1 | Variables derivadas de la EPH utilizables como series y carga automática de todas las fuentes (INDEC, BCRA, Trabajo, EPH) | Hecho (v32–v33) |
| 2 | Interfaz: un solo Explorador como sección propia, una sola Econometría, vigencia en Metodología, sin jerga, años de 4 dígitos, recorridos de investigación reales | Hecho (v33) |
| 3 | Métodos de la BETA: inventario e integración selectiva | Hecho (v33): 37 de 59 pruebas conectadas, el resto con motivo en DECISIONS.md |
| 4 | Documentación breve del repositorio (este archivo, STATUS.md, DECISIONS.md, AGENTS.md) | Hecho (v33) |
| 5 | Laboratorio de microdatos EPH: bases de los trimestres nuevos automáticas | Hecho (v33); se verá en vivo con el 3T2026 |

## Plan de integración de la BETA (6 etapas, cerrado)

| # | Etapa | Estado |
| --- | --- | --- |
| 1 | Código de la BETA en este repositorio | Hecha (v32) |
| 2 | Datos masivos: series de datos.gob.ar, EPH histórica, cuentas nacionales | Hecha (v32–v33) |
| 3 | Catálogo único | Hecha: una sola lista en los datos (v32) y en la pantalla (v33) |
| 4 | Motor único | Hecha (v33): una malla, un conversor de frecuencias y un núcleo de cálculo (`nucleo_series.js`) |
| 5 | Métodos de la BETA | Hecha (v33): es el punto 3 de la hoja de ruta |
| 6 | Correcciones de la BETA y documentación | Hecha (v33): correcciones de pantalla y documentos adaptados en `docs/` (principios, política de datos, arquitectura, variables); `docs/beta` queda como archivo histórico |

## Próximos candidatos (a decidir)

- Datos: cerrado con la pasada final de la versión 33 (377 series completadas desde el organismo). Solo se reabre si un organismo publica una planilla equivalente para una familia que hoy queda en datos.gob.ar (sistema financiero del BCRA, comercio exterior por posición, fuentes chicas).
- Migración de infraestructura (servidor, almacenamiento por columnas): fuera de alcance hasta nueva decisión.
