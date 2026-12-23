# Decisiones

Registro breve de las decisiones que condicionan el trabajo. Las más nuevas, arriba.

## 22/12/2026 · versión 33

- **Deflactar igual en todas las secciones.** Una sola regla decide qué series se pueden deflactar: solo las que están en pesos corrientes. Se excluyen las series en moneda extranjera, los precios entre monedas, los índices, las tasas y las que ya están en pesos constantes. Hay un solo cálculo, en `nucleo_series.js`: valor × IPC(base) / IPC(t), con el promedio de los meses del período y el último período con IPC completo como base. La opción «Real» y «Var. % interanual real» está en el mismo lugar en las 3 vistas: el Explorador, Econometría (especificaciones armadas y cualquier serie, en cualquier frecuencia) y el laboratorio de microdatos. Cuando una serie no se puede deflactar, la opción aparece desactivada con el motivo.
- **Ingresos de la EPH: IPC del mes anterior.** La EPH pregunta el ingreso del mes anterior a la entrevista y las entrevistas se reparten en el trimestre. Por eso el deflactor del trimestre es el promedio del IPC de los 3 meses anteriores a los de entrevista: para el 1T, diciembre, enero y febrero. Antes se usaba el promedio del mismo trimestre.

- **Etapa 6 cerrada: documentación de la BETA.** La síntesis del Documento Maestro, la política de datos, la arquitectura y la guía de variables quedan adaptadas a este repositorio en `docs/`. Los originales de la BETA no se borran: quedan sin cambios en `docs/beta` como archivo histórico, con un índice que remite a las versiones vigentes. Con esto se cierra el plan de integración de 6 etapas.

- **Etapa 4 cerrada: un solo núcleo de cálculo.** Las variaciones (período anterior e interanual), diferencias, logaritmos, índices base 100, sumas y promedios móviles, la capitalización de tasas y la agregación de un grupo de períodos (suma, media, cierre, capitalización) están en `nucleo_series.js`. Lo usan los dos calendarios: la malla mensual (`core6.js`) y la frecuencia original de cada serie (`motor_nativo.js`). Cada calendario solo dice cuál es el período anterior y qué períodos forman un grupo. `tests/test_paridad_motores.cjs` compara los dos calendarios en 42 casos (mensuales y trimestrales, con faltantes, ceros y negativos) y verifica que ambos llamen al núcleo. Antes de unificar daban lo mismo en 40 de 42 casos: la diferencia estaba en la base del índice = 100. Ahora rige una sola regla: la base es el primer valor distinto de cero y tiene que ser positiva, porque con base negativa el índice invierte el signo.

- **Una sola lista de series en pantalla.** La división entre series principales y «catálogo ampliado» queda solo en el almacenamiento: las 12.292 series de datos.gob.ar viven en la rama `datos-masivos` y se bajan cuando se buscan, para no cargar el sitio. En pantalla no hay rótulos de catálogo. El Explorador, el buscador global y Econometría muestran una sola lista. Cada fila dice quién publica la serie: el organismo con ✓ si la plataforma la lee de él y la verifica en cada actualización, u «organismo · datos.gob.ar» si llega por ese portal. A igual coincidencia, primero van las series con datos de los últimos 3 años. Las series de datos.gob.ar se abren con un clic en la misma ficha que las demás. Econometría tiene un solo buscador, que también trae las series que calcula la plataforma.

- **Cuentas nacionales de la BETA.** Se suman los 5 componentes reales de la demanda (base 2004, cuadro 1 del INDEC, con el lector general) y el PIB real histórico 1980–2005 (base 1993). Ese archivo es una edición cerrada: solo se acepta si coincide con la huella de su ficha oficial (`herramientas/cuentas_nacionales/archivo.json`). El PIB histórico anual no se publica aparte porque es el promedio de los trimestres: se obtiene con el conversor de frecuencias.
- **Trimestrales anualizados.** El PIB, el PIB nominal y los componentes pasan a anual con el promedio (antes figuraba «suma», que multiplicaba por 4).
- **Series con historia anterior a la malla.** Aparecen en el Explorador y en el buscador con su período real y se abren en su frecuencia original.
- **Fichas del catálogo ampliado.** Después de la depuración ya no anuncian copias idénticas que se borraron.
- **Revisión de datos.gob.ar.** Con la revisión completa se migraron 39 series más al organismo (IPI por rama, ISAC, intercambio comercial, canastas, utilización de la capacidad, gas y REM a 12 meses), casi todas con un mes más de datos.

- **Laboratorio EPH automático.** Se encadenan las herramientas de la BETA (vigencia, canastas, candidato, integración en aislamiento) y, si todo verifica, se publican los agregados, los microdatos del trimestre nuevo y el manifiesto de datos. La BETA dejaba el candidato en cuarentena para aprobarlo a mano; acá se publica solo porque las mismas verificaciones son las que lo habilitarían. Es todo o nada, no cambia trimestres ya publicados y no borra ninguno. La lista de trimestres del laboratorio sale del manifiesto de datos.

- **Explorador como sección propia.** Tiene entrada en el menú pero sigue en `#observatorio/cat`, así no se rompen los enlaces, los proyectos guardados ni las pruebas. «Coyuntura» siempre abre el tablero.
- **Vigencia y conciliación en Metodología y ayuda.** Sin el catálogo ampliado (una copia local), el panel lo explica en lugar de quedar vacío.
- **Una sola Econometría de series.** La vista de regresión muestra un estimador por vez: especificaciones armadas o cualquier serie. Las dos usan el mismo `E.ols`.
- **Fechas.** Meses con año completo («nov 2026»), trimestres «1T2017», hora de los datos en Buenos Aires.
- **Ventanas por defecto.** Las estimaciones arrancan hasta el último dato común de sus series, no hasta una fecha fija.
- **REM.** El escenario base sale de la última encuesta (hoja «Base de Datos Completa» del archivo histórico del BCRA). Si el archivo no trae algún valor, se conserva la base anterior; el valor fijo de noviembre de 2026 queda solo como respaldo.
- **Desocupación regional.** Se toma del informe trimestral de la EPH, que publica con un decimal; se aceptan diferencias de redondeo de hasta 1,2% contra la serie anterior.
- **Pruebas de la BETA.** Se conectaron las 13 que pasan sobre la plataforma sin cambios y no necesitan navegador. No se conectan:
  - las de navegador (`*_ui.cjs`, `masivo.cjs`, `navegacion.cjs`…), que usan Playwright para Node, no instalado en CI, y evidencia de la BETA (las cubren `e2e.py` y los recorridos);
  - `eventos.py`, que espera la tabla fija de la BETA; la plataforma usa `motor/eventos_societarios.json`, con fuente de cada evento;
  - `integrar_eph.py` y `replay_eph.py`, que rechazan `crudos` como enlace, y aquí lo es desde que los crudos viven en la rama `datos-crudos`;
  - `cuentas_nacionales_reference.py`, `variables*.py/.cjs` y `vigencia*.cjs`, que dependen de evidencia generada por la BETA.
- **El repositorio de la BETA no se modifica.** Solo se consulta y se copia.

- **Pasada final de datos: 377 series del catálogo ampliado se completan desde el organismo** (INDEC 186, BCRA 90, Secretaría de Trabajo 90, ENARGAS 11). Antes de exportar, `motor/completar_oficial.py` lee cada una en su planilla o en la API del BCRA y agrega los períodos que datos.gob.ar todavía no publicó; donde los dos tienen dato, manda el organismo. Si la fuente no responde, se conservan los datos anteriores y la ficha lo indica. El mapa está en `herramientas/canal_oficial_masivo.json`; la pasada en seco contra las fuentes reales trajo datos más nuevos en las 377.
- **Regla de emparejamiento.** 297 series cumplen la regla estricta (6 períodos comunes, error máximo 0,5%). Las otras 80 entran por mayoría: 24 períodos comunes o más, 90% dentro de 0,5% y error mediano de 0,1% o menos (planillas con revisiones o redondeos viejos). Las dos exigen que coincidan título, descripción y moneda, que la columna tenga un encabezado propio y que el organismo traiga datos más nuevos. Quedaron afuera 15 coincidencias numéricas de otro concepto, 18 columnas sin encabezado propio y 42 sin datos más nuevos.
- **Vigencia «terminada».** 57 series concluyeron por diseño y dejan de figurar como desactualizadas: 52 pronósticos del REM para años ya cerrados y 5 tasas LIBOR, que dejaron de publicarse (`herramientas/terminadas_masivo.json`).
- **Lo que queda en datos.gob.ar, con motivo.** 168 series del sistema financiero del BCRA (el organismo las publica en otro formato), el comercio exterior por posición arancelaria, UNCTAD (anual, al día con su última edición), Gasto Público Consolidado (anual, última edición 2023) y fuentes chicas como CAMMESA, ANSES y turismo. 4.851 series terminan antes de 2019: son historia y se marcan como tales.
- **Con esto se cierra el tema datos.** Una familia nueva se suma solo si el organismo publica una planilla equivalente.

- **Pasada de correcciones después de la auditoría de experiencia (22/12/2026).**
  - Un solo formato de períodos para mostrar (`ECO.periodo`): «mar 2025», «2T2026», «2024», «15/03/2026». Se aplicó en Empresas, Microdatos, Ayuda, el buscador, las fichas y el Asistente, que mostraban «2027-01», «2026T2», «oct-2026» o «2025-03».
  - EPH: el INDEC publica la base de microdatos semanas después del informe de tasas y, mientras tanto, responde con una página HTML. El actualizador ahora lo informa como «todavía no publicado» en lugar de marcarlo como falla.
  - Tarjetas: en la línea chica, las variaciones con signo van en verde si suben y en rojo si bajan, por pedido de la dirección del proyecto. Se pinta un número con signo cuando abre la línea o cuando lo sigue una referencia de comparación ("en un año", "interanual", "frente a"); los niveles con signo que no son variaciones, como la tasa real o la brecha, quedan sin color. La regla es por signo y no por lectura económica: una suba de la inflación también va en verde.
  - Simulador de políticas: aviso automático cuando una variante no converge. La dirección del proyecto decidió que la estructuralista siga mostrando la espiral precios-dólar con el aviso, y que la keynesiana converja: su anclaje de expectativas pasa de 0,08 a 0,20 y la indexación cambiaria de 0,40 a 0,20. Con tasa nominal fija sigue divergiendo, como corresponde con expectativas adaptativas, y el aviso lo informa.
  - Empresas: la demostración abre con los escenarios calculados; la hora del cálculo va en hora de Buenos Aires y formato de 24 horas, sin versión ni código de verificación a la vista.
  - Campos de texto, mes, fecha y notas con el mismo estilo que el resto; formulario del presupuesto ordenado.
  - Coyuntura (`#observatorio`) abre siempre el Panorama; el aviso de enlace inválido se va al elegir otra herramienta; el Asistente se cierra al cambiar de sección en pantallas angostas.
  - Textos aclarados: crecimiento del PIB del trimestre contra el anual, universos de asalariados, provincias donde creció el empleo, comentario regional armado con los datos.
  - El buscador baja las series de otros países salvo que la búsqueda los nombre.

## 21–22/12/2026 · versión 32

- **Fuente principal en el organismo.** Una serie se lee del INDEC, Trabajo o el BCRA cuando la planilla reproduce lo publicado (al menos 6 períodos, error máximo 0,5%; 3% en los 3 últimos, que pueden ser provisorios). datos.gob.ar queda de respaldo. El encabezado de la columna se verifica en cada corrida.
- **Historia corta.** Si el organismo cubre menos años que lo publicado, manda donde cubre y la historia anterior se conserva de la otra fuente.
- **Crudos y releases fuera de `main`.** Viven en la rama `datos-crudos`; el paquete bajó de unos 18.000 archivos a unos 760.
- **No se borra historia para ocultar una diferencia**, ni se regeneran huellas.
- **Claves.** La de FRED vive solo como secreto de GitHub. Las de IA, solo en el servicio local o en variables de entorno, nunca en la página.
- **Datos privados.** Los CSV de la persona usuaria no salen del navegador sin autorización explícita.
