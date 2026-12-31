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

## Capas de la interfaz (v45 a v61)

La página carga 108 scripts en orden. Los módulos `app*.js` arman cada vista; varias versiones posteriores reacomodan lo que arman otros. Para no pisarse, cada región tiene un solo dueño:

| Región | Dueño | Notas |
|---|---|---|
| Barra superior, panel de búsqueda, portada, firma y «Sobre el autor» | `index.html` (estructura) y `app25.js` (comportamiento) | Desde la v57 vienen escritos en el HTML; ningún script los crea ni los mueve (`tests/test_v57_base.py`). |
| Simulación (38 modelos, simulador, biblioteca, calibración, pestañas) | `simulacion.js`, en ocho partes (`ECO_SIM.correr`) | Desde la v63 (`tests/test_v63_simulacion.py`). «Transferencias y pobreza» se sumó en la v68 y las finanzas teóricas y la reubicación que hacía app14.js en la v69: Simulación ya no tiene piezas fuera de su archivo. |
| Datos (Explorador, fórmulas propias, Comparaciones frecuentes, Crear variables, Frecuencias, Empalmes, pestañas) | `datos.js`, en seis partes (`ECO_DATOS.correr`) | Desde la v64 (`tests/test_v64_datos.py`). El cálculo de Comparaciones frecuentes sigue en `observatorio_beta.js` (lo usan las pruebas en Node). El catálogo ampliado es la parte «catalogoAmpliado» (desde la v65); el modelo con cualquier serie, que venía con él en masivo_ui.js, está en analisis.js. El índice del Explorador se arma la primera vez que hace falta. |
| Análisis (constructor de modelos, regresión de series, VAR, pronóstico, ARIMA, cointegración, flujo, nowcast, Monte Carlo, panel, DiD, RD, IV, experimentos, CSV propio, ejemplos, modelo con cualquier serie, pestañas y registro del resultado) | `analisis.js`, en 17 partes (`ECO_ANALISIS.correr`) | Desde la v65 (`tests/test_v65_analisis.py`). Los motores siguen aparte (`constructor_motor.js`, `did_cortes.js`, `did_escalonado.js`, `panel_universal.js`, `motor_nativo.js`). Quedan compartidos app14.js (buscadores de series y grupos por objetivo) y app20.js (navegación por tarea). |
| Panorama (Resumen, Actividad, Inflación y expectativas, Fiscal, Monetario y externo, Regiones, nombres de pestañas) | `panorama.js`, en siete partes (`ECO_PANORAMA.correr`) | Desde la v66 (`tests/test_v66_panorama.py`). La ficha de cada indicador y la fecha del release siguen en `app16.js` (sección 6), porque las usan todos los módulos. La vista de series oculta desde la v26 (#obsSer) se retiró en la v67; carry trade y deuda se muestran en Mercados y Simulación (app14.js). |
| Empleo e ingresos (Evolución, Mercado laboral, Transiciones, Ingresos y desigualdad, Pobreza, filtros, laboratorio de microdatos, carga de trimestres de la EPH) | `empleo.js`, en siete partes (`ECO_EMPLEO.correr`) | Desde la v68 (`tests/test_v68_empleo.py`). Estados laborales, selección, duración y descomposición se muestran en Análisis › Aplicaciones empíricas, pero viven aquí porque comparten código con Transiciones. |
| Mercados (Monitor, curva de tasas, renta fija, acciones, dólar, Estrategias y calculadoras, títulos por pestaña) | `mercados.js`, en ocho partes (`ECO_MERCADOS.correr`) | Desde la v69 (`tests/test_v69_mercados.py`). Carry trade se registra en panorama.js y app14.js lo lleva a Estrategias. |
| Empresas (presupuesto bajo escenarios, valuación, pestañas, inicio y vistas abiertas) | `empresas_modulo.js`, en tres partes (`ECO_EMPRESAS.correr`); motores en `empresas.js` y `valuacion.js` | Desde la v70 (`tests/test_v70_empresas.py`). |
| Mis trabajos («Guardar análisis», proyectos y exportación reproducible, Guardados y respaldo, Informes de coyuntura y personalizados, informes de cada módulo) | `mis_trabajos.js`, en cinco partes (`ECO_TRABAJOS.correr`); motor de informes en `informes.js` | Desde la v71 (`tests/test_v71_trabajos.py`). «Guardar análisis» está en la cabecera de todos los módulos, pero su código vive aquí porque guarda en Mis trabajos. |
| Listas ocultas que se llenan después de cargar | `llenado_diferido.js` (`ECO_LLENADO`) | Desde la v65. Para un selector o un contenedor de casillas que guarda lo que elige otro control: abre con la opción elegida y se completa en reposo o al consultarlo. Guardar o restaurar un trabajo (`mis_trabajos.js`, parte «proyectos») las completa antes. |
| Modo día (guía visual) y modo noche | `index.html` (`<style id="guia-visual">`), `noche.css` (generado por `herramientas/generar_noche.py` + `herramientas/noche_ajustes.css`), `tema.js` (botón y elección) | Desde la v61. Después de tocar estilos: `python herramientas/generar_noche.py`; contraste: `herramientas/auditar_contraste.py --todas`. Ver `docs/IDENTIDAD_VISUAL.md`. |
| Cabecera común (`#modHead`) y pestañas de Panorama, Empleo e ingresos, Mercados, Empresas, Informes y Guardados | `index.html` (estructura) y `app25.js` (ceja, título, grabado y montaje de pestañas) | Desde la v58 (`tests/test_v58_cabecera.py`). La barra de Datos la arma `datos.js` (parte «pestanas»), la de Análisis `analisis.js` (parte «barra») y la de Simulación `simulacion.js` (parte «interfaz»). |
| Controles de cada vista (deslizadores con número, notas, pliegue en celular) | `app27.js` (`montarCtl`) | Corre primero y marca `data-ux45`. |
| Barra de control, «Más opciones», opciones avanzadas y variantes de Análisis, columnas de Simulación | `simplificar.js` | Espera a `data-ux45` y marca `data-ux51`. No reescribe controles: los pliega o los mueve. |
| Barra de tareas (registrar, descargar, guardar) | `app20.js` | Desde la v53 la crea directo al pie, como franja. `simplificar.js` le suma la presentación del módulo y la ficha del modelo. |
| Panorama › Resumen: titular e indicadores clave | `app5.js` (datos, `A.coyTitular`) y `simplificar.js` (presentación) | |
| Informes: motor, PDF y Excel | `informes.js` | Carátula, cabecera, fuentes incrustadas y títulos fijos. |
| Informes por módulo y «Informes por tema» | `mis_trabajos.js` (parte «informesModulos», antes `informes_modulos.js`) | Desde la v53 no reescribe textos de `app28.js` ni de `index.html`: vienen de su fuente. |
| Estilos | `<style>` del `<head>` | El último bloque (`estilo-ux51`) tiene prioridad; ahí van los cambios nuevos. |

Reglas para cambios nuevos: un texto se corrige en su fuente, no reescribiéndolo al cargar; una región nueva tiene un dueño y una marca `data-ux*` para no armarse dos veces; y antes de agregar una capa se revisa si el dueño puede hacerlo directo.

### Peso de la página (medido en la v53)

108 scripts, 6,3 MB sin comprimir y 1,8 MB comprimidos; `index.html`, 325 KB (75 KB comprimido, 109 KB de estilos en 17 bloques). Casi dos tercios del peso son datos que se cargan al abrir aunque la vista no los use: `data.js` (739 KB), `eph_desoc.js` (504 KB), `datos_meta.js` (431 KB), `laboratorio_series.js` (395 KB), `eph_indicadores.js` (366 KB) y `eph_aglo.js` (310 KB). La reducción grande es cargarlos a pedido, cuando se abre Empleo e ingresos o Análisis; exige que `app.js`, `app2.js`, `core4.js` y los paneles esperen esos datos en vez de leerlos al cargar. Queda planteada como una versión propia, con la medición antes y después.


### Carga a pedido y medición (v56)

`carga_diferida.js` define los datos que se cargan a pedido (`ECO_DIFERIDO.DEF`): hoy `eph_aglo.js` y `eph_desoc.js`. Quien los use llama `ECO_DIFERIDO.cargar(nombre)` (promesa) antes de leerlos, o `ECO_DIFERIDO.alCargar(nombre, fn)` para armar controles cuando llegan; la página los precarga en reposo después del evento `load`. Para sumar un archivo: agregarlo a `DEF`, sacar su `<script>` de `index.html` y revisar cada lector con `grep` del nombre global; la foto de referencia (`herramientas/foto_referencia.py`) tiene que dar igual.

Medición de la v56 (traza de la carga en Chrome, sin red): leer el HTML 0,55 s, ejecutar scripts 0,39 s, calcular la ubicación 0,23 s; la compilación de los 5,4 MB de scripts va en segundo plano (0,81 s). Con el procesador emulado de un celular de gama media la página queda armada a los 3,7 s. El siguiente salto de velocidad sale del HTML de base y de cargar los scripts de cada módulo al abrirlo, no de los datos.

### Arranque más liviano (v59)

Lo que no se ve al abrir no se calcula al abrir: los selectores de series (`app14.js`) arman su lista al abrirse, el riesgo país (`riesgo_diario.js`) se calcula al pedirlo, y los observadores de cambios de toda la página (`index.html`, `animaciones.js`, `app.js`) no recorren el documento entero en cada cambio. Para sumar un observador nuevo: mirar solo los nodos agregados, no `document`, y medir con el perfil de la CPU. Medición de la v59 con el procesador emulado 4 veces más lento: trabajo de la CPU al abrir de unos 4,0 a 3,0 s; celular emulado, página armada en 2,2–2,3 s (antes 2,7–3,1 s). `tests/test_v59_arranque.py` comprueba que el resultado es el mismo. En la v60 se sacaron cálculos repetidos (mes de inicio de cada serie en `core.js`, formateadores de números en `app.js` y `app27.js`): celular emulado, 2,0–2,3 s.

### Arquitectura por módulo (desde la v63)

Cada módulo pasa a tener todo su código en un archivo propio, sobre el núcleo compartido (`core*.js`, `nucleo_series.js`, `app.js` con datos, gráficos y rutas). Mientras quedan capas viejas, el código del módulo se divide en partes con nombre y cada parte corre en el mismo lugar de la carga que antes: el archivo de origen la llama con `ECO_SIM.correr(nombre, contexto)` y le pasa sus variables, o `index.html` la llama donde estaba el archivo que se retiró. Así se ordena sin cambiar ningún resultado. Para mover una parte: copiarla tal cual, comprobar con un analizador qué variables del origen usa y cuáles de las suyas se usan afuera, sacar la foto de las 82 vistas antes y después (tiene que dar igual) y correr la batería. Plan: Simulación (v63), Datos (v64), Análisis (v65), Empleo e ingresos (v68), Panorama (v66), Mercados (v69), Empresas (v70) y Mis trabajos (v71). Con eso, cada módulo tiene su archivo. En la v72 el catálogo de series (`E.catalogoSeries`, en `core.js`) se arma una sola vez durante la carga y cada pantalla recibe su copia. Ahí se cierra el reordenamiento: la ficha de indicadores (`app16.js`, sección 6), la barra de tareas (`app20.js`) y la ubicación de piezas que hace `app14.js` siguen compartidas porque las usan varios módulos.

