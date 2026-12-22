# Principios del producto

Síntesis del Documento Maestro 2.0 aplicada a este repositorio. El documento original prevalece; esta página resume lo que guía el trabajo diario. Viene de `docs/beta/MASTER.md` y de las directivas de la BETA, adaptadas.

## Qué es la plataforma

ECONOMÍA Argentina es una herramienta de información, análisis e investigación económica para profesionales, estudiantes e investigadores. Tiene tres pilares del mismo peso: datos, robustez matemática y experiencia de usuario. Ayuda a trabajar más rápido con la economía argentina. No busca reemplazar a Stata, EViews, R o Python, y por eso prioriza la utilidad, la interoperabilidad (exportar CSV, Excel y código reproducible), la integración entre la EPH y la macroeconomía y la profundidad histórica.

Se preservan las secciones vigentes: Coyuntura, Explorador de series, Mercados y finanzas, Empresas, Econometría, Microdatos EPH, Modelos y simulación, Informes, Proyectos y Metodología y ayuda.

## Cómo se trabaja

- **Capas separadas.** Originales descargados, catálogo y normalización, servicios de cálculo e interfaz. Cada capa tiene contratos estables, pruebas y trazabilidad (ver [Arquitectura](ARQUITECTURA.md)).
- **Fuentes oficiales primero.** Se lee del organismo cuando publica una planilla que reproduce la serie. datos.gob.ar queda como respaldo o como canal cuando no hay otro (ver [Política de datos](POLITICA_DE_DATOS.md)).
- **Sin metas de cantidad.** Se incorporan fuentes, familias o conjuntos completos cuando son útiles, con descarga y validación por lotes y revisión focalizada de las excepciones.
- **Transformaciones explícitas.** Toda conversión de frecuencia, empalme o deflactación se declara y deja nota. Los originales siempre se pueden recuperar.
- **Econometría reproducible.** Cada resultado informa muestra, supuestos y diagnósticos, y se puede exportar para repetirlo fuera de la plataforma.
- **Interfaz incremental y consistente.** Una sola lista de series, un solo buscador, sin jerga técnica ni identificadores internos en pantalla, fechas con año de 4 dígitos.
- **Decisiones estratégicas.** Las aprueba la dirección del proyecto. Ante una duda sobre un dato o un supuesto, se pregunta antes de asumir.
- **Estados distintos.** Se distingue lo propuesto, lo implementado, lo probado y lo publicado. Nada se da por cerrado hasta verlo en una corrida real.
- **Nada destructivo sin orden.** No se borran originales ni se reconstruye en masa sin autorización. No se regeneran huellas para ocultar una alteración.

## Límites

- GitHub Pages sirve para publicar y probar. No es el límite de diseño: una migración a servidor o a almacenamiento por columnas queda fuera de alcance hasta que se decida.
- Las claves de servicios externos viven en secretos de GitHub o en el entorno local, nunca en el código ni en las páginas.
- Los datos privados (CSV propios, empresas) quedan en el navegador. Ningún CSV privado se envía sin autorización explícita.
