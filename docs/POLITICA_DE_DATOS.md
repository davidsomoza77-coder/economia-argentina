# Política de datos

Cómo se eligen, incorporan, unen y conservan las series. Adapta `docs/beta/DATA_POLICY.md` a este repositorio.

## Criterios

Se prioriza la pertinencia económica, la fuente oficial, la profundidad histórica, la actualización efectiva y el uso. No hay metas de cantidad de series. La identidad económica de dos series se decide con metadatos y observaciones; que se correlacionen no las hace equivalentes.

## Fuente de cada serie

- Cada serie principal tiene una ficha en `catalogo_series.json` con su fuente principal (`indec`, `bcra`, `bcracamb`, `bcraplanilla`, `trabajo`, `fred`, `argdatos` o `datosgob`) y, cuando corresponde, un respaldo.
- Una serie pasa de datos.gob.ar a la planilla del organismo solo si coinciden al menos 6 períodos comunes, con un error de 0,5% como máximo y de 3% como máximo en los últimos 3 períodos. Si el organismo publica una historia corta, rige donde cubre y la historia anterior sigue viniendo de datos.gob.ar.
- En pantalla, las series que la plataforma lee del organismo y verifica en cada actualización llevan ✓. Las que llegan por datos.gob.ar dicen «organismo · datos.gob.ar».

## Actualización

- `actualizar_datos.yml` descarga, audita y publica todos los días. Cada serie queda certificada o degradada; una consulta fallida no reemplaza datos válidos por incompletos.
- Se distinguen tres hechos: que la consulta fue exitosa, que entraron períodos nuevos y que la serie sigue vigente para el organismo.
- Los originales descargados se guardan con su huella en la rama `datos-crudos`. Las series de datos.gob.ar viven en la rama `datos-masivos` y se actualizan con `actualizar_masivo.yml`.
- Los conectores son idempotentes: repetir una corrida con las mismas fuentes da los mismos archivos.

## Empalmes y base única

- Antes de unir dos tramos se comprueban definición, población, geografía, unidad, frecuencia, base, ajuste estacional, solapamiento y rupturas (`empalmes.py`). Cada tramo conserva su método, sus parámetros y su procedencia. Si falta evidencia, las series quedan separadas.
- La depuración (`depurar_masivo.py`) saca de la lista las copias idénticas, las series sin datos útiles y las que ya están empalmadas. El detalle queda en `depuracion.json` y los originales se conservan.
- Una coincidencia numérica entre series es una alerta para revisar, nunca una fusión automática.

## Transformaciones y conversiones

- Toda transformación o cambio de frecuencia es explícito y deja nota. Las reglas de agregación dependen de la naturaleza de la serie: suma para flujos, media para niveles, cierre para stocks y capitalización para tasas.
- El cálculo vive en un solo lugar, `nucleo_series.js`, que usan la malla mensual y la frecuencia original de cada serie.

## EPH

Cada indicador declara universo, ponderador (`PONDERA`, o `PONDIIO` para ingresos), filtros, trimestre, versión de la base y comparabilidad. El laboratorio de microdatos incorpora cada trimestre nuevo del INDEC con un proceso de todo o nada que no borra trimestres anteriores.

## Datos privados

Los CSV propios y los datos de empresas quedan en el navegador. Ningún CSV privado se envía sin autorización explícita.
