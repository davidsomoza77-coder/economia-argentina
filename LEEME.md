# Catálogo ampliado de ECONOMÍA Argentina

Rama de datos, separada de `main`. Contiene unas 19.500 series de 7 catálogos de la API de Series de Tiempo de
datos.gob.ar (sspm, agroindustria, energía, BCRA, turismo, transporte y SIEP), exportadas por bloques con su manifiesto
de huellas (`manifiesto.json`), el perfil de calidad (`calidad.json`), las revisiones entre versiones (`revisiones.json`)
y los alias hacia las series principales (`alias.json`).

La actualiza el flujo `actualizar-masivo` de `main`. La publicación del sitio la descarga y verifica cada archivo contra el
manifiesto antes de armar el sitio. No se edita a mano.

Versión inicial: copia del catálogo construido por la beta (corrida del 21/12/2026), sin cambios.
