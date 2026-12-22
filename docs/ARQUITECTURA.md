# Arquitectura

Cómo está armada la plataforma, de la descarga a la pantalla. Adapta `docs/beta/ARCHITECTURE.md` a este repositorio.

## Ramas

| Rama | Contenido |
| --- | --- |
| `main` | Código, catálogo, datos publicados (`data.js`, `datos_meta.js`), pruebas y documentación. Un push publica el sitio. |
| `datos-crudos` | Originales descargados y releases con sus huellas. La corrida diaria los trae para auditar y volver atrás. |
| `datos-masivos` | Las 12.292 series de datos.gob.ar, las 131 empalmadas, su calidad y sus revisiones. |

## Capas

1. **Originales.** `actualizar_datos.py` descarga de cada fuente. `fuentes_indec.py` y `planillas.py` leen las planillas del INDEC, del BCRA y de Trabajo con verificación por valores. `cuentas_nacionales.py` lee el archivo histórico del PIB 1980–2005 con control de huella. Cada original queda en `datos-crudos`.
2. **Catálogo y normalización.** `catalogo_series.json` define cada serie principal. `auditar_historia.py` reconstruye la historia de forma independiente y certifica cada release. `motor/construir_masivo.py` arma el catálogo de datos.gob.ar; `empalmes.py` y `depurar_masivo.py` lo unen y lo depuran.
3. **Cálculo.** En el navegador, `nucleo_series.js` hace todas las transformaciones y agregaciones; `core*.js` trabaja sobre la malla mensual (desde enero de 2017, extensible hacia atrás con `malla.js`); `motor_nativo.js` trabaja cada serie en su frecuencia original. Las regresiones usan un solo `E.ols`. En Python, `motor/` estima ARIMA y VECM y replica los cálculos para contrastarlos.
4. **Interfaz.** `index.html` y los módulos `app*.js`. El Explorador y el buscador global consultan el catálogo de datos.gob.ar con `acceso_masivo.js` solo cuando alguien busca, para que el sitio cargue rápido.

## Flujos de GitHub

| Flujo | Qué hace |
| --- | --- |
| `actualizar_datos.yml` | Corrida diaria de datos y laboratorio EPH (`herramientas/eph_laboratorio.py`); audita, sella y publica en `main`. |
| `actualizar_masivo.yml` | Actualiza el catálogo de datos.gob.ar en `datos-masivos`. |
| `publicar_sitio.yml` | Arma el sitio con `armar_sitio.py` (código de `main` más series de `datos-masivos`), corre los recorridos y las pruebas de pantalla sobre el sitio armado, publica en GitHub Pages y verifica lo servido. |
| `pruebas.yml` | Batería de pruebas en cada cambio. |

## Sellado

Antes de cada publicación manual: batería completa (`tests/correr_todo.py --e2e`), `inventario.py`, `empaquetar.py`, `observar_corrida.py --atestar` y las verificaciones del inventario y del paquete. La atestación cubre código e interfaz; los datos que regenera cada actualización tienen su propia certificación.

## Lo que queda afuera

Un servicio separado con base de datos, o almacenamiento por columnas, queda diferido hasta que lo justifiquen métricas de volumen, latencia y concurrencia, y hasta que se decida.
