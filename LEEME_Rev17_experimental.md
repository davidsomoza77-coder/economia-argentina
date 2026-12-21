# ECONOMÍA Argentina · compilación experimental sobre v30

Abrir `ecoarg/index.html` después de extraer el ZIP. Para probar cargas diferidas, usar un servidor local de confianza (por ejemplo, `python -m http.server 8000` dentro de ecoarg y abrir `http://localhost:8000`). No publicar ni sustituir la versión estable sin completar la validación. Se preservó el ZIP de origen. No se actualizaron fuentes reales ni se modificó GitHub.

## Recorridos nuevos

- Econometría: escribir en Buscar serie (dependiente) o Agregar regresor. Se despliegan coincidencias con unidad, fuente y frecuencia; seleccionar por clic o flechas + Enter. Las búsquedas admiten tildes, prefijos, sinónimos y errores ortográficos limitados. Ejemplos: inflasión, dolar bolza, pbi, riegso pais. Se conserva la selección hasta elegir otra. El buscador global, el Explorador, la biblioteca, selectores y buscador del asistente reutilizan el ranking; no es comprensión semántica libre.
- Microdatos EPH: nueva tarjeta «Relacionar EPH con otras fuentes». Seleccionar indicador agregado y Estimar regresión o Comparar series. Se incorporan ocho agregados de `eph_series.js` (actividad, empleo, desocupación, asalariados sin descuento jubilatorio, ingresos medio y mediano de la ocupación principal, IPCF mediano y Gini de IPCF). El calendario disponible depende de SR.idx. Estimación ilustrativa: desocupación EPH sobre inflación acumulada trimestral, 1T2017–2T2026, N=38, R²≈0,192. La frecuencia trimestral se elige explícitamente; las mensuales se agregan con su regla antes de transformar. Los valores trimestrales existen solo en el cierre. No es inferencia causal, no es una regresión individual ni un emparejamiento de personas. Los modelos microeconométricos originales se mantienen. No se crea todavía un constructor libre de regresiones individuales ni un enlace de exposición macro por persona/región; son desarrollos posteriores.
- Modelos: buscar ISLM, Solou, crecimiento económico, autor o tema. Elegir sugerencia. Ficha compacta distingue datos de referencia, supuestos y resultado condicional. No se eliminan ecuaciones ni modelos existentes.
- Informes: Paso 2, buscar serie y seleccionarla; después elegir transformación y Agregar. Se reutiliza el generador actual. Vista previa probada con PIB.
- Proyectos: instrucciones de guardar/recuperar, búsqueda de trabajos, acciones de inicio, apertura del presupuesto seleccionado y aviso de restauración de análisis. Sigue siendo almacenamiento de navegador: respaldar archivos. No es sincronización en la nube ni nuevo formato de proyecto.
- Explorador: comparaciones de inicio sugeridas, ranking común; no reemplaza las funciones de fórmulas ni el exportador existente.

## Estado de implementación (no equivale a aceptación integral)

| ID | Cambio | Alcance |
|---|---|---|
| 182,198 | Búsqueda común y sugerencias seleccionables | Probadas consultas representativas; falta corpus más amplio, rendimiento y accesibilidad en otros navegadores. |
| 184 | Conversión de caja a USD en tabla de Empresas con escala explícita | Pesos/miles/millones; unidad no reconocida no se convierte. Falta homologar todos los formatos y exportaciones empresariales. |
| 185 | Bloqueo ante celda inválida en editor | Implementación localizada; falta validar todas las entradas y navegación/recarga. |
| 187 | Limpieza de gráficos, tabla y descomposición en filtro EPH con <30 ingresos | Inspección; sin prueba con microdatos reales de cada filtro. |
| 194 | Limpieza de tabla, gráficos, tarjetas y script de regresión inválida | Comprobado al quitar regresores. No cubre aún todos los estimadores. |
| 195 | Días positivos enteros, tasas esperadas >−100%, limpieza de tablas y gráfico | Implementación local; validar recorrido completo de todos los tipos de tasa. |
| 199–201 | Mes sin preposición, dólar bolsa, búsqueda común, acumulación no se confunde con tasa mensual | Casos del planificador probados. La acumulación requiere todavía una operación propia del asistente; se informa la limitación. No se amplía automáticamente al proveedor externo. |
| 203 | Brecha compatible por fecha; histórico incorpora cada cotización en su fecha | Prueba de función; falta comprobar sesiones reales e intradía. |
| 204 | Se diferencia última consulta, último valor y consulta fallida | Parcial: falta regla completa de vigencia por mercado, calendario y fuente. |
| 205 | Variación diaria calculada con precio elegido | Prueba de función. |
| 206 | Raíz TIR en log(1+TIR), admite TIR negativa/nula | Motor probado; límites de publicación existentes aún necesitan revisión financiera. |
| 207 | Nuevos saltos sin confirmación no ajustan precios; retorno dudoso no se publica | Pruebas simuladas revisadas; falta fuente documentada de eventos, validación y reconstrucción histórica. No se corrigieron los precios archivados. |
| 208 | Calendario ADR | Pendiente: fuente fechada y calendario NYSE/Nasdaq. |
| 209 | CSV/XLSX histórico de dólar usa selección, rango y transformación del gráfico | Implementado; falta contraste visual y de archivos con cotizaciones cargadas en origen real. |
| 210 | Sin fecha no desplaza cierre válido | Probado. |
| 211 | Rango de meses ajustado a último día del mes | Probado 31 de marzo → 28 de febrero. |
| 212 | Mediana par correcta; excluye no finitos | Probado. |

UX: se avanzó en 54, 58, 60, 61–64 y 66 mediante nuevos recorridos, sin dar por cumplidas todas sus condiciones. Pendientes anteriores no enumerados como modificados conservan su estado. En particular: 179–181, 183, 186, 188–193, 196–197, 202, validación integral de mercado, seguridad, derechos de uso, publicación, proveedor IA, instalación Python y pruebas de usabilidad. No se agregaron estimadores ni se amplió el universo de fuentes descargadas.

## Evidencia

- Baterías ejecutadas localmente: cálculo JS 301/301, Empresas 47/47, asistente 17/17 (60/60 casos y 36/36 críticos), cotizaciones JS 23/23 y Python 26/26, nuevos casos Rev17 21/21. Total 435 pruebas de suites; la evaluación interna de 60 casos no se suma otra vez.
- Recorridos Chromium de una copia HTML con scripts inline, red bloqueada y almacenamiento efímero: sugerencias seleccionadas con Enter, EPH–inflación 38 observaciones, tabla vacía tras invalidar regresión, selección PIB e informe en pantalla, crear presupuesto y abrirlo desde Proyectos. Sin excepciones JavaScript observadas en esos recorridos. No es una sesión real de producción ni prueba de persistencia entre navegadores, conexión Python, cálculo empresarial completo desde UI o API real. Los logs de esta ejecución se conservan como `pruebas_rev17_*.log`.
- `pruebas_referencia_v30.json` es el registro de 1.129 pruebas de la versión base. `pruebas_resultado.json` informa solo las suites reejecutadas de la compilación experimental, `completo:false`. No se emite atestación técnica nueva. El sello de integridad no constituye aprobación científica ni operativa.
- No se identificó inequívocamente el producto AMI referido; no se atribuyen funciones a ese producto. El puente EPH se basa en los datos, contratos y metodología del ZIP.

## Para continuar

Ejecutar `node tests/test_rev17.js`, `python tests/test_cotizaciones.py`, las demás suites de `tests/correr_todo.py --e2e`, recorridos reales con HTTP seguro, verificación de fuentes y revisión del código antes de publicar. La aprobación depende de resultados, no del transcurso de días.
