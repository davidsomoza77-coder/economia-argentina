# Variables y proyectos de MCO

Cómo guardar variables propias y repetir una estimación. Adapta `docs/beta/variables.md` a este repositorio.

## Recorrido

En el Explorador de series abrí **Comparar series de distintas frecuencias** y luego **Mis variables y proyectos**. **Armar ejemplo de empleo, ITCRM y dummy** guarda tres variables de muestra. Debajo del gráfico, **Preparar MCO** envía las columnas a Econometría, donde **Estimar MCO** da el resultado con la muestra, el CSV de casos completos y el JSON reproducible. **Guardar proyecto MCO** permite reabrir la estimación después en el mismo navegador. El ejemplo sirve para probar el flujo; no identifica efectos causales.

## Decisiones de cálculo

- **Asalariados (EPH).** Suma de `PONDERA` positivo para personas de 14 años o más, ocupadas y asalariadas, declaren o no ingresos. La tasa divide por los ocupados ponderados del mismo universo. Representa los aglomerados relevados.
- **Cobertura.** Por defecto se usan los aglomerados disponibles en cada trimestre. La alternativa común usa los que aparecen en todos los trimestres. Ninguna de las dos elimina el cambio de modalidad del relevamiento de 2020.
- **ITCRM.** El promedio trimestral exige los 3 meses. Las variaciones interanuales se calculan sobre el calendario completo antes de filtrar. Sin período de comparación, o con base cero, el resultado queda vacío.
- **Dummy.** Vale 1 en el trimestre elegido y 0 en el resto del calendario declarado; se usa en niveles. Se rechazan regresores constantes o repetidos en la muestra.
- **Otros orígenes.** Cualquier serie del buscador, fórmulas del Explorador y CSV de dos columnas (fecha ISO al inicio del período y valor).

## Reproducción y límites

El registro conserva niveles sin redondear, fuentes, parámetros y la transformación. Una copia idéntica se reconoce por su huella SHA-256. Si la fuente cambia, **Actualizar** crea otra edición y las anteriores conservan sus valores. El almacenamiento es local al navegador: descargá el JSON antes de borrar los datos del navegador. La copia de variables puede incluir series privadas.

Para repetir los controles sobre un sitio armado (`python armar_sitio.py /tmp/sitio`):

```sh
mkdir -p /tmp/evidencia
python pruebas_metodos/variables_reference.py /tmp/sitio /tmp/evidencia/referencia.json
node pruebas_metodos/variables.cjs /tmp/sitio /tmp/evidencia/referencia.json
node herramientas/inventario_variables.cjs /tmp/sitio /tmp/evidencia --matriz
```

## Descontar la inflación

Cualquier serie en pesos corrientes se pasa a pesos constantes con «Real (descontada la inflación)» o «Var. % interanual real». La opción está en el Explorador y en el selector de transformación de cada variable de Econometría, en cualquier frecuencia. Se usa el IPC nacional, con el promedio de los meses de cada período, y la base es el último período con IPC completo. Los ingresos de la EPH usan el IPC del mes anterior a la entrevista. Las series en dólares, los índices, las tasas y las que ya están en pesos constantes muestran la opción desactivada, con el motivo.

## PIB real histórico

Buscá **PIB real histórico** en el buscador general. La serie trimestral 1980–2005 (base 1993) se abre en su frecuencia original con sus 104 trimestres; la anual sale de convertir la trimestral con el promedio de los niveles anualizados. Desde **Comparar esta serie** se puede guardar una copia, sumar otras variables de la misma frecuencia y enviarlas a MCO.
