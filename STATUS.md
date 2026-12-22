# Estado — ECONOMÍA Argentina

Actualizado el 22/12/2026 (versión 33). La guía completa está en el documento de la plataforma; este archivo resume qué funciona hoy y qué falta.

## Datos

- 516 series en el catálogo principal (510 hasta el 22/12/2026, más 6 de cuentas nacionales que tenía la BETA), certificadas en cada release por la auditoría histórica.
- 215 series tienen como fuente principal la planilla del organismo (INDEC, Ministerio de Trabajo, BCRA); en las que antes venían de datos.gob.ar, ese portal queda como respaldo. 126 siguen con datos.gob.ar como principal porque ninguna planilla oficial descargada las reproduce (revisión completa del 22/12/2026 sobre 557 planillas).
- Además: 12.292 series de datos.gob.ar (rama `datos-masivos`, se bajan al buscarlas) y 131 empalmadas. En pantalla forman una sola lista con las demás; cada serie indica quién la publica. La auditoría de utilizabilidad comprobó que las 12.879 del buscador cargan con calendario válido y que 12.831 sirven como dependiente y como regresor (48 anuales tienen menos de 7 datos). Las 1.227 series del navegador (incluidos 642 indicadores EPH) tienen datos, nombre y unidad, y corren en una regresión.
- 377 series del catálogo ampliado se completan en cada actualización desde el organismo (INDEC, BCRA, Secretaría de Trabajo, ENARGAS) con los períodos que datos.gob.ar todavía no publicó; en pantalla figuran con «✓» y el organismo. 57 que concluyeron por diseño (pronósticos del REM de años cerrados, tasas LIBOR) figuran como «terminadas». Con esta pasada se cierra el tema datos (detalle y exclusiones en DECISIONS.md).
- 642 indicadores trimestrales derivados de la EPH (2T2016 a 2T2026). Cada trimestre nuevo del INDEC entra solo, tanto en el catálogo de indicadores como en el laboratorio de microdatos (`herramientas/eph_laboratorio.py`: todo o nada, sin borrar trimestres).
- El escenario base del REM (simulador, Empresas, Finanzas) sale de la última encuesta publicada.
- Actualización automática: `actualizar_datos.yml` (datos), `actualizar_masivo.yml` (catálogo ampliado), `publicar_sitio.yml` (sitio).

## Interfaz

- Menú: Coyuntura, Explorador de series, Mercados y finanzas, Empresas, Econometría, Microdatos EPH, Modelos y simulación, Informes, Proyectos, Metodología y ayuda.
- Fechas con año de 4 dígitos (nov 2026) y trimestres como 1T2017.
- Ninguna vista muestra años de 2 dígitos (lo controla la prueba de navegación).
- Seis recorridos de investigación de punta a punta (`tests/test_recorridos.py`) bloquean cada cambio de código y se corren sobre el sitio armado antes de publicar.

## Pruebas

- Batería completa: `python tests/correr_todo.py --e2e` (unas 1.500 comprobaciones). En CI corren las de cálculo, actualizador, paquete, motor, cointegración, operación, navegación, recorridos y métodos.
- De las 59 pruebas de la BETA, 37 corren hoy (24 antes de la versión 33). Las otras 22 quedan sin conectar por las razones de DECISIONS.md.

## Pendiente

- Prueba de cuentas nacionales heredada de la BETA sin conectar (necesita su evidencia).
- Migración de infraestructura (servidor, almacenamiento por columnas): fuera de alcance por ahora.
- Ramas auxiliares `muestras-fuentes`, `muestras-indec` y `muestras-mercado`: borrarlas a mano (el entorno de trabajo no puede borrar ramas).
