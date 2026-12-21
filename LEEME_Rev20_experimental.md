# ECONOMÍA Argentina · Rev. 20 experimental — navegación y revalidación

Base: `ECONOMIA_Argentina_v30_Rev19_experimental.zip`. No se modificó el ZIP original, GitHub ni las fuentes de datos.

## Cambio funcional

En Microdatos EPH, el rótulo gris «Investigación microeconométrica» se reemplaza por un botón seleccionable que abre el constructor personalizado. Conserva la clave `data-v=micro`, usada por proyectos guardados, enlaces internos y asistente. El botón tiene estado activo, foco de teclado y `aria-controls`. Se mantienen los accesos a Heckman y descomposiciones. El buscador global incorpora un acceso que reconoce «constructor personalizado». Archivos modificados de interfaz: `app15.js`, `app19.js`.

## Pruebas de esta intervención

Se invocaron las 22 suites de cálculo y validación enumeradas por `tests/correr_todo.py`, la suite E2E original, los tres recorridos específicos Rev17–19 y ambos benchmarks. Se añadieron cuatro aserciones de navegación al recorrido del constructor.

| Suite | Aprobadas | Fallidas |
|---|---:|---:|
| cálculo (JavaScript) | 301 | 0 |
| actualizador | 69 | 0 |
| paquete y manifiesto | 22 | 0 |
| contrastes con SciPy | 4 | 0 |
| motor de series temporales | 68 | 0 |
| cointegración y VECM | 31 | 0 |
| contratos de resultados | 65 | 0 |
| informes PDF y Excel | 21 | 0 |
| servicio local y VECM configurable | 45 | 0 |
| asistente y evaluación de 60 casos | 17 | 0 |
| proveedor del asistente | 15 | 0 |
| empresas, escenarios y contratos de dominio | 47 | 0 |
| vintages | 13 | 0 |
| datos de mercado al cierre | 29 | 0 |
| aprobación técnica y publicación | 52 | 0 |
| cotizaciones: dólar, soberanos y acciones (JavaScript) | 23 | 0 |
| cotizaciones: dólar, soberanos y acciones (actualizador) | 26 | 0 |
| Rev17 experimental: búsqueda, EPH, controles | 21 | 0 |
| Rev18 experimental: constructor EPH y asistente | 20 | 0 |
| Rev18 contraste NumPy EPH | 1 | 0 |
| Rev19 constructor no lineal EPH | 22 | 0 |
| Rev19 contraste independiente EPH | 8 | 0 |
| **Subtotal motores, contratos y paquete (22 suites)** | **920** | **0** |
| Rev18 interfaz Chromium inline | 17 | 0 |
| Rev20 interfaz EPH Chromium inline | 20 | 0 |
| Recorrido de apertura de vistas | 80 | 0 |
| **Total de comprobaciones contabilizadas** | **1.037** | **0** |

El recorrido Rev17 y el benchmark Node también finalizaron con código 0, sin contador de casos. El conteo de 20 aserciones de la prueba de interfaz Rev20 se obtiene del contador dinámico: no se suma el antiguo conteo fijo ni las repeticiones. Los 60 casos internos del asistente se incluyen en su suite, no se suman dos veces.

Se completaron los 45 casos del servicio Python, incluidos 100 trabajos fallidos simulados y cancelación de grupos de procesos, caché, cuotas y VECM configurable. La suite de vintages usó una copia temporal con el archivo `vintages/vintages.json` del ZIP operativo (5) del usuario. No se añadieron registros de una versión anterior al nuevo paquete. Las dos vistas EPH que agotaron el tiempo en la auditoría anterior abrieron correctamente en el recorrido de las 80 vistas.

### Incidencia y reintento

Al añadir la prueba de Heckman, la precarga del JSON reducido del constructor provocó una excepción porque ese JSON no contiene los campos de hijos y pareja. Se corrigió la preparación de la prueba para precargar los JS completos que usa la interfaz real. El recorrido final aprobó las 20 aserciones sin excepciones. Se conservan los logs de los intentos iniciales. La prueba también verifica apertura con Enter, estado activo, salida a Heckman y búsqueda global.

### Límites de la revalidación

- Chromium E2E original: ejecutable requerido por Playwright ausente; al probar con Chromium instalado, la navegación HTTP local devolvió ERR_BLOCKED_BY_ADMINISTRATOR.
- WebKit E2E: WebKitWebDriver no instalado (0 casos ejecutados).
- Medición de rendimiento del navegador: binario Playwright ausente. El benchmark Node sí finalizó.
- Los recorridos inline precargan HTML, scripts y bases originales, con almacenamiento efímero y sin red. No certifican carga diferida HTTP, contexto seguro, persistencia real, navegador WebKit ni sitio en producción. Apertura de una vista no significa que se probaron todas sus combinaciones de parámetros.
- No se actualizó ningún dato real, no se conectó un proveedor externo de IA ni se desplegó el sitio. No se hereda la aprobación integral de la v30. `pruebas_resultado.json` declara `completo:false`.

## Cómo probar

Extraer en una carpeta nueva y abrir `ecoarg/index.html`. Si el navegador restringe la carga local de bases, iniciar `python -m http.server 8000` desde `ecoarg` y abrir `http://localhost:8000` en un navegador que permita ese acceso. Ingresar a Microdatos EPH, pulsar «Investigación microeconométrica» y seleccionar un método o ejemplo. No es necesario pulsar un rótulo gris.

Las suites originales se pueden ejecutar mediante `python tests/correr_todo.py --e2e` con las dependencias y navegadores instalados; los recorridos específicos se ejecutan por separado con `python tests/test_rev17_ui.py`, `python tests/test_rev18_ui.py` y `python tests/test_rev19_ui.py`. `pruebas_rev20/` contiene los logs y `resultados_finales.json`. El runner original incluye los 22 conjuntos de cálculo y E2E, pero no incorpora automáticamente los tres recorridos inline. Mantener `completo:false` hasta disponer de evidencia E2E integral.
