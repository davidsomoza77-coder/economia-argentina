# Reglas para quien trabaje en este repositorio

Leer primero STATUS.md (qué funciona), DECISIONS.md (por qué) y ROADMAP.md (qué sigue). Según la tarea, también `docs/PRINCIPIOS.md`, `docs/POLITICA_DE_DATOS.md`, `docs/ARQUITECTURA.md` y `docs/VARIABLES.md`. El Documento Maestro 2.0 prevalece sobre estos archivos. Los documentos de `docs/beta` son archivo histórico de la BETA.

## Siempre

- Distinguir propuesto, implementado, probado y desplegado. Nada se da por terminado sin una corrida real verificada.
- Ante una duda sobre un dato o un supuesto, preguntar antes de asumir. Las decisiones estratégicas las toma la dirección.
- No borrar historia, series ni archivos sin una orden explícita. No regenerar huellas para ocultar una diferencia.
- El repositorio de la BETA (`economia-argentina-beta`) no se modifica: solo se consulta y se copia.
- Las claves viven fuera de la página: FRED como secreto de GitHub; las de IA, en el servicio local o en variables de entorno.
- Los datos de la persona usuaria y de su empresa no salen del navegador sin autorización explícita.
- El servicio local escucha solo en 127.0.0.1. DolarApi se consulta a pedido, nunca en un bucle.

## Antes de publicar

1. Fusionar `main` y sincronizar crudos y releases desde la rama `datos-crudos`.
2. Correr la batería completa **después** de fusionar: `python tests/correr_todo.py --e2e`. Cualquier cambio de código o de pruebas invalida las huellas: se vuelve a correr entera.
3. Sellar y verificar con `set -o pipefail`: `inventario.py`, `empaquetar.py`, `observar_corrida.py --atestar`, `inventario.py --verificar`, `empaquetar.py --verificar .`, `empaquetar.py --registros`.
4. Publicar en `main` y disparar una corrida de datos para confirmar que la puerta de publicación aprueba.

## Dónde está cada cosa

- Actualizador: `actualizar_datos.py` (fuentes en `catalogo_series.json`), lectores de planillas `planillas.py` y `fuentes_indec.py`, auditoría independiente `auditar_historia.py`.
- EPH: `motor/eph_indicadores.py` y `herramientas/eph_fuentes.json`.
- Página: `index.html`, un archivo por módulo a medida que se ordenan (`simulacion.js`, `datos.js`, `analisis.js`, `panorama.js`, `empleo.js`, `mercados.js`, `empresas_modulo.js`, `mis_trabajos.js`; ver `docs/ARQUITECTURA.md`), el resto en `app*.js`, `core*.js` y `motor_nativo.js`.
- Cálculo de series: toda transformación o agregación nueva va en `nucleo_series.js`, nunca en `core6.js` ni en `motor_nativo.js` por separado. `tests/test_paridad_motores.cjs` lo controla.
- Pruebas: `tests/` (batería) y `pruebas_metodos/` (contrastes de métodos, muchos heredados de la BETA).
- Identidad visual (colores, tipografía, barra, gráficos, día y noche): `docs/IDENTIDAD_VISUAL.md` y las guías en `docs/identidad/`. Después de cambiar estilos, regenerar el modo noche con `python herramientas/generar_noche.py`.
