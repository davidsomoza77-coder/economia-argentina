# Identidad visual de Economía Argentina

Versión en texto de las dos guías que entregó la dirección en diciembre de 2026: `docs/identidad/Guia_Visual_Dia.pdf` (guía
general) y `docs/identidad/Guia_Visual_Noche.pdf` (modo noche). Las guías son la referencia de siempre: cualquier cambio de colores,
tipografía, barra o gráficos parte de acá.

## Dirección de arte vigente: Editorial A con Faustina (desde la v74)

La auditoría visual del 31/12/2026 manda sobre lo que sigue cuando difieren. Está en `editorial.css`, que se carga al final y se
activa con la clase `ea-editorial` de `<html>`.

Ajustes de la v78 (pedidos de la dirección): botones secundarios con fondo celeste claro #E3EDF5 (noche #203F58; al pasar el
mouse #CFE0EC / #2B5070), sin cambiar tipografía, marco ni esquinas. Tarjetas de indicadores con fondo #EDF4F9 (noche #1B3650) y
marco #9FB4C3, título en Faustina 600 de 17 px con la aclaración entre paréntesis en Faustina 400 de 14 px, y el detalle de
varios renglones como lista con viñeta cuadrada. Las grillas de tarjetas eligen sus columnas para no dejar media fila vacía.
Cabecera de módulo de 104 a 124 px con el grabado entero (2435 × 400) a la derecha. Valores negativos de Indicadores clave en
#B3261E de día.

- Esquinas rectas (0 px) en toda superficie, también en capas internas, seudoelementos y estados; sin sombras decorativas.
  Se conservan el sol, los puntos de datos y los controles nativos. Foco de 2 px separado 3 px.
- Marco de 1 px para cada unidad independiente y filete de 1 px dentro de un panel. Fichas: 14 px arriba y abajo, 16 px a los
  lados y 14 px entre fichas.
- Tipografía por función. Faustina 600 en títulos de módulo (32 a 48 px) y de bloque (21 px), Faustina 400 de 16 px en
  explicaciones y ayudas, y Faustina 600 de 17 px en los botones de acción. Manrope 800 en la ceja, 650 de 14 px en títulos de
  ficha y 600 de 13 px en rótulos. IBM Plex Sans 500 de 15 px en campos y selectores (16 px en celular), 600 de hasta 33 px en
  la cifra de la ficha, 500 de 14 px en tablas y 500 de 12 px en fechas y pies. Source Serif 4 en el menú y las pestañas.
- Paleta, día y noche: página #F5F8FA / #10263A; panel y campo #FFFFFF / #172F45; título y valor #092640 / #F2F6FA; explicación
  #334B5D / #D7E2EC; auxiliar #445D70 / #BDCDDB; enlace #085375 / #9DD3F8; marco #58748B / #7997AD; borde de campo #45657D /
  #8DA9BC; filete #B2C3CE / #45637A; acción #183E58 / #B5D9EE; texto sobre acción #FFFFFF / #092640; cursor encima #0A2942 /
  #D2E9F6; fondo secundario #E8EFF3 / #213F56; foco #115675 / #F2C757. Barra #09233D, filete dorado #D4AB55 y ceja #095591 /
  #8CC4F0, sin cambios.
- Controles de 41 px en escritorio y 44 px en pantallas táctiles (48 px el selector de pestaña).
- Cabecera de módulo: grabado panorámico de unos 96 % del ancho, proporcional, apoyado arriba en una franja de 118 a 164 px de
  alto, con fundido a los costados y abajo. Hasta 900 px de ancho se prioriza el título y el grabado no se muestra.

## Modo día

| Color | Hex | Uso |
|---|---|---|
| Azul tinta | `#09233D` | Fondo del menú |
| Blanco marfil | `#FAF8F2` | Nombre de la marca |
| Dorado | `#D4AB55` | Subrayado activo (y lo elegido en general) |
| Gris azulado claro | `#E9EEF3` | Texto del menú |
| Blanco | `#FFFFFF` | Opción seleccionada |
| Azul pizarra | `#34516A` | Separadores |
| Celeste argentino | `#83BDE8` | Bandera y acentos |
| Amarillo solar | `#F6B40E` | El disco y los 16 rayos del sol (solo el sol; el dorado queda para la interfaz) |

## Tipografía (día y noche)

| Uso | Familia | Peso | Tamaño / interlineado |
|---|---|---|---|
| Marca en texto | Source Serif 4 | 700 | 20 / 21 px en dos líneas |
| Navegación | Source Serif 4 | 500 menú · 600 opción activa | 16 / 20 px |
| Títulos interiores | Faustina | 600 | 30 / 35 px |
| Textos y controles | Manrope | 400 texto · 500 controles | 16 / 24 px · 15 / 21 px |
| Tablas y cifras | IBM Plex Sans | 500 | 16 / 21 px, cifras tabulares |

El logo en SVG conserva el dibujo de sus letras. Libre Baskerville y Spectral quedan como alternativas para la marca.

## Barra y menú

- Altura 58–62 px (60 px de referencia); margen izquierdo de 20–24 px hasta la marca.
- Opción activa: blanco `#FFFFFF`, peso 600 y línea dorada de 2 px.
- Transición de 150 ms al pasar el cursor, respetando la reducción de movimiento.
- Cabeceras de 2.400 × 400 px; conservar la proporción 6:1 al escalar.

## Modo noche

| Color | Hex | Uso |
|---|---|---|
| Azul noche | `#081522` | Fondo general |
| Azul tinta | `#09233D` | Menú superior |
| Azul de panel | `#10263A` | Tablas y gráficos |
| Azul de selección | `#1B3953` | Filas resaltadas |
| Azul pizarra | `#34516A` | Separadores y grillas |
| Acero | `#7795AE` | Bordes de controles |
| Marfil | `#FAF8F2` | Marca y títulos |
| Gris azulado | `#E9EEF3` | Texto y cifras |
| Gris secundario | `#B3C6D8` | Fuentes, notas y ejes |
| Blanco | `#FFFFFF` | Opción activa del menú |
| Celeste argentino | `#83BDE8` | Enlaces, botones y foco |
| Dorado | `#D4AB55` | Menú y segunda serie |
| Amarillo solar | `#F6B40E` | Sol del logo y de las cabeceras |
| Verde menta | `#76D7AC` | Subas (+) y tercera serie |
| Coral | `#FFA697` | Bajas (−) y cuarta serie |

- Se activa con `data-theme="dark"` en `<html>`; el CSS nocturno se carga después del diurno.
- Barra en 60 px, margen de 22 px, transición de 150 ms. La cabecera de 2.400 × 400 px va al 84 % de opacidad sobre azul noche;
  el logo del menú, al 100 %.
- Gráficos: Faustina para el título y Manrope para ejes y leyendas. Con una sola serie sin bandas, la trama grabada sigue la curva
  hasta el cero (ondas de 0,84 px separadas 3,4 px, una de cada cuatro más intensa) y un fino espacio la separa del contorno
  celeste. Con dos o más curvas, o con bandas de confianza, se retira la trama. La marca de agua (sol y nombre) va al 24 % con una
  serie y al 16 % al comparar.
- Contrastes de referencia: texto sobre panel 13,22:1; notas sobre panel 8,81:1; texto del botón 9,13:1; borde sobre fondo 5,87:1.

## Dónde está cada cosa en la página

- Dirección de arte Editorial A: `editorial.css` (última hoja; se apaga quitando la clase `ea-editorial` de `<html>`).

- Modo día: capa `<style id="guia-visual">` al final de los estilos de `index.html`.
- Modo noche: `noche.css`, generado por `herramientas/generar_noche.py` desde los estilos de `index.html` más los ajustes a mano
  de `herramientas/noche_ajustes.css`. Después de tocar estilos, volver a generarlo (la prueba `tests/test_v61_temas.py` falla
  si quedó viejo).
- Botón día/noche y elección guardada: `tema.js` (clave `ecoarg_tema` en el navegador; sin elección, sigue al sistema).
- Colores de los gráficos de noche: `NOCHE_PAL` en `graficos_estilo.js`; fondo del área, grilla y marca de agua en `app.js`.
- Contraste: `python herramientas/auditar_contraste.py --tema noche --todas` (y `--tema dia`) recorre las 82 vistas.
