# La Portiella · «La portiella»

Propuesta de web para los **Apartamentos rurales La Portiella** (Bueres, Caso, Parque Natural de Redes, Asturias;
registro AR0543, 3 llaves): una casa roja con la planta baja de piedra, en ladera, de 2007, con tres apartamentos, uno por
planta (El Cascayu, El Sucu y La Riestra, para 4, 6 y 8 personas). No la han encargado. Una sola página (`index.html`)
más legales y 404. **En local, sin publicar y sin commits.** `noindex, nofollow` en todas las páginas. Solo castellano.

Encargo: `ENCARGO.md`. Datos: `ref/DATOS-PORTIELLA.md` → `data/portiella.json` (lo que no está ahí, en
[`PENDIENTES.md`](PENDIENTES.md)). El 3D («Hasta Brañagallones»), la casa comprobada sobre el Catastro
(`data/lugar-casa.json`) y el camino a la vega (`data/lugar-ruta.json`) son del agente Lugar 3D: sus notas, en
[`LUGAR.md`](LUGAR.md).

## El concepto: «La portiella»

**Su nombre hecho objeto.** En asturiano, *portiella* es la portilla de madera de una cerca o de un muro. La portada es
una portilla de campo de verdad, dibujada en vector, colgada de un poste de piedra seca como los muros de sus terrazas;
entre los palos se ve la casa roja con el monte detrás. Es la entrada de la web, no una cortina: el nombre,
«Apartamentos rurales · Bueres · Parque Natural de Redes» y «Reservar» se leen desde el primer fotograma.

- **La pieza** (`scripts/portilla.mjs` dibuja, `css/portilla.css` monta, `js/portada.js` mueve): nueve tablas de
  castaño rajadas, de anchos y alturas distintos, con la cabeza gastada (en pico, sesgada o roma), su veta, sus nudos, una
  grieta arriba y la humedad del pie; dos travesaños, la riostra en diagonal, la **tranca** de madera con su grapa que
  entra en un agujero del poste, y dos **bisagras de fleje** con sus clavos y algo de óxido. Postes de **piedra seca**
  (piedras sin argamasa, en hiladas, con alguna mancha de musgo y una losa de remate) y la **losa** del suelo en
  perspectiva. Todo generado con semilla fija (siempre igual) y servido una vez en un sprite (`<symbol>`).
- **3D de verdad, en CSS**: cada palo es una caja con cuatro caras (delante, detrás y los dos cantos), los travesaños
  llevan su cara de arriba y de abajo; la portilla gira con `rotateY` sobre la bisagra del poste derecho y se abre **hacia
  quien mira**: al girar, los palos se ven de canto y se salen por la derecha, y la casa queda entera a la vista.
- **La luz y la sombra**: sol alto por la izquierda y un poco por detrás. Cada cara se oscurece según hacia dónde mira
  (una capa negra con su opacidad, calculada en cada fotograma) y la **sombra en la losa** es la proyección real de los
  palos y los travesaños para ese ángulo (una sola `<path>`, sin oscurecerse donde se pisan).
- **Al bajar** gira con el scroll (un muelle firme, para que pese); **al empujarla** (arrastrar en horizontal, ratón o
  dedo; `touch-action: pan-y`, así que en vertical la página baja) sigue al dedo; al soltar a medias **vuelve despacio**
  (muelle sin rebote) y, pasada la mitad (contando la inercia), **se queda abierta** con un rebote corto contra el tope.
  Un toque la abre o la cierra. **Teclado**: botón «Abrir la portiella» / «Cerrar la portiella» (Espacio e Intro).
- **La tranca**: antes de girar se quita (corre hacia la bisagra, 0,17 s); al cerrarse del todo da contra el poste,
  rebota un poco y la tranca vuelve a su agujero.
- **Sin JS y con movimiento reducido**: abierta, quieta, con su luz y su sombra de abierta calculadas en `construir.mjs`
  y la casa visible; sin botón. Con JS y movimiento, el script bloqueante del `<head>` pone `html.mov` y la portilla
  empieza cerrada desde el primer fotograma (sin salto). Si el módulo falla, `html.sin-portada` la deja abierta.
- **Foto de invierno**: si la fecha (`Portiella.ahora()`, `?fecha=`) cae entre el 21 de diciembre y el 19 de marzo,
  detrás se ve `El-Sucu-3` (1440 px, nitidez 0,80: mide bien), la casa nevada, con «Foto de invierno: así se queda la
  casa con nieve.» No finge el tiempo de hoy. También con movimiento reducido (es contenido).
- **El pie cierra el objeto** (§5 bis): la misma portilla, cerrada y con la tranca puesta, «como se deja al irse». Con
  movimiento, llega entreabierta (38°) y se cierra al verla, con su golpe contra el poste y la tranca.
- **Distinta de la puerta de Los Mayorales y del portón de Pazo do Souto**: aquí no es una puerta de casa ni un portón
  que se abre en dos, sino una portilla de campo de palos con su tranca, que vive en la portada como objeto con el que se
  juega y que gira **hacia ti** en perspectiva con su sombra en el suelo.

Lectura de diseño (`design-taste-frontend`): alojamiento rural para parejas, familias y grupos que deciden y reservan;
lenguaje de materiales (castaño, piedra seca, losa) sobre el rojo de su fachada; diales **7 / 6 / 3**. Tema claro de
piedra, con dos tramos de monte (el 3D y el pie). Todo recto (radio 0), como las tablas cortadas a escuadra. Sin GSAP ni
Lenis. Sin modo oscuro del sistema (la marca es la piedra y el rojo de la casa; #lugar y el pie ya son oscuros).

### La letra (autoalojada en `fuentes/`, SIL OFL; `scripts/fuentes.py`)

**Sofia Sans**, una superfamilia: **Extra Condensed** gruesa en el nombre y los titulares (alta y estrecha, como los palos
de la portilla puestos uno al lado del otro), **Condensed** en las cifras (tabulares) y la de anchura normal en el texto.
Tiene €, ñ, tildes y « ». No se había usado en ninguna de las últimas webs de la carpeta.

### Los colores (`css/base.css`; `node scripts/paleta.mjs`: todas las parejas llegan)

| Uso | Color |
|---|---|
| **Rojo de la fachada** (marca): medido en sus fotos a buena luz (cascayu-6 `#A24245`, sucu-16 `#B75259`, Portiella-7 `#B14B51`; las de atardecer, no) | `#A9454B` (texto blanco encima 5,8:1) · al pasar `#8C3439` |
| El rojo como **texto** (enlaces, la nota): ajustado hasta su contraste | `#973B41` (5,9:1 sobre la piedra) |
| Piedra (fondo) / tramo alterno / fichas | `#ECEDE9` · `#E1E3DD` · `#F7F7F4` |
| Monte (tinta) / secundario | `#17201A` · `#4A524C` |
| Castaño (portilla, barandillas, «Te lavan la ropa») | `#6E5A47` · `#9B8670` |
| Monte de noche (el 3D y el pie) | fondo `#131A15`, texto `#ECEFE9`, enlaces `#F0A1A4` |

Ningún texto se apaga con opacidad: se apaga con color.

## Las secciones

1. **Portada** «La portiella» (arriba). Texto a la izquierda; la escena a la derecha (en el móvil, debajo), del tamaño
   que quepa en la primera pantalla. La foto (`portiella-1`, 1600 px) cubre el hueco sin ampliarse (en 1280 px se ve a
   ~570 px de ancho).
2. **La casa**: `Portiella-7` grande (hasta 1100 px, con margen; nunca a sangre) y, encima de su esquina, la ficha: 2007,
   roja con la planta baja de piedra, en cuesta, se llega en coche arriba y abajo, terrazas de losa con las mesas de
   mosaico, 3 llaves y AR0543. Debajo, la fachada entera y las vistas.
3. **Los tres apartamentos**: el índice es **la casa en su ladera**, un alzado: la cuesta sube hacia el este (dato de
   Lugar), la carretera de abajo llega a la planta baja (El Cascayu) y la de arriba a la planta de arriba (La Riestra);
   El Sucu, en medio, por la escalera. Cada planta es un enlace y se marca la del apartamento que se ve. Fichas con
   cifras grandes (personas, m², dormitorios, baños, «desde … la noche»), lo suyo de cada uno (el dormitorio con terraza
   de El Cascayu, los dos baños de El Sucu, el altillo de La Riestra), camas y chimenea, «Ver fechas» (abre el simulador
   con ese apartamento) y **galería por estancias** (índice que marca la que se ve, fotos sin marcos a la misma altura).
   Tres composiciones: foto a la izquierda, a la derecha y ancha. **Sin significado de los nombres**: ninguno está
   comprobado en el diccionario de la Academia de la Llingua (a PENDIENTES).
4. **Lo que va incluido**: la lavandería destacada en un bloque de castaño («Te lavan la ropa»), y recepción, limpieza,
   aparcamiento, cocina y calefacción con icono; mascotas y cuna aparte, «por confirmar con la casa» (solo lo dice
   Escapada Rural).
5. **Hasta Brañagallones** (`#lugar`, Lugar 3D). Texto de la Web con Redes (1996, 2001 y Les Rapaines, 2.019 m en OSM: el «La Rapaína 2.002 m» de su web no sale en ninguna fuente) y las cifras
   de `data/lugar-ruta.json`: 14,4 km y 18 min en coche hasta Bezanes, la pista a la vega (1.238 m en el MDT), 10,2 km a
   pie y 660 m de subida. Respaldo de la Web: el perfil real del camino con Campo de Caso, Bezanes y la vega.
6. **Rutas desde la portiella** (`js/rutas.js`): **cada ruta es una salida por una portilla**. Lista con una portilla
   pequeña en cada fila que se abre al elegirla y, al lado, su ficha: cuánto se tarda desde la casa (OSRM), longitud,
   subida acumulada y punto más alto, el perfil (MDT25), si se sale andando, y «Cómo llegar en Google Maps» desde la casa.
   Filtros: «Todas», «Salgo andando», «Menos de 20 min en coche», «Media jornada» (rutas de hasta 12 km con el coche a
   menos de media hora y sitios a menos de una hora), «Día entero» (rutas de más de 12 km y sitios a más de una hora).
   Teclado: listbox con flechas, Inicio y Fin. Sin JS, una tabla. Lo que hay dentro:
   - **Sus diez rutas**. Siete están en OSM como relación de senderismo con su código. **Longitud y subida solo donde el
     trazado de OSM cuadra con su web (±10 %, o el doble si es de ida y vuelta)**: Brañagallones (10,2 km de ida, 20,4 ida
     y vuelta), Los Arrudos (21,9), Ruta del Alba (7,1 de ida, 14,2 ida y vuelta) y Cuyargayos (13,3, circular). No
     cuadran: Peña'l Vientu (OSM 14,9 / web 13,2), Pendones-Vega Baxu (5,5 / 13) y el Tabayón (trazado cortado). No están en
     OSM: Calzada Romana, Collada de Isornu y Castañeru de Montes. De esas seis, solo el coche hasta el pueblo y «por
     confirmar».
   - **Dos que salen andando de la puerta** (no están en su web; son las rutas de OSM que pasan a menos de 1,5 km de la
     casa): la PR.AS-125 Ruta de Cañandi y el GR-102 Camino Real del Sellón, a 2,2 y 2,0 km a pie.
   - **Los sitios que recomienda su web** (Centro de Interpretación, Museo de la Madreña, MUMI, Ecomuseo de Samuño,
     Museo de la Siderurgia) y los lejanos (Oviedo, Gijón, Avilés, aeropuerto, Covadonga, Ribadesella, Llanes).
   - **Su «todo a menos de 1 hora» no es verdad** (OSRM: Oviedo 63 min, Gijón 67, Avilés 77, aeropuerto 83, Covadonga
     102): no se dice.
7. **Lo que dicen**: nota **4,5** de Escapada Rural, **sin recuento** (son cuatro: no se dice), tres citas cortas con nombre
   y fecha, y el enlace a sus opiniones.
8. **Reservar** (`js/reserva.js`): el **simulador**, rotulado «Demostración: así funcionaría su motor de reservas; no
   envía nada». Los tres apartamentos, calendario de dos meses con días ocupados **de ejemplo** (fijos por apartamento) y
   la temporada alta marcada en cada día, personas hasta el máximo de cada uno, **sus tarifas reales por número de
   personas y temporada**, el desglose baja/alta, el total y la **señal del 30 %**; mínimo de 5 noches en alta. Supuestos
   marcados: Navidad (23 dic - 7 ene), Semana Santa (Jueves Santo - Lunes de Pascua, calculada), puentes nacionales y
   mínimo de 2 noches en baja. **«Reservar de verdad»** abre su eBooking de casasrurales.net en otra pestaña (no admite
   fechas en la dirección: se eligen allí otra vez); «Pedirlo por correo» abre un `mailto:` con las fechas escritas;
   teléfono. Sin datos personales. **Sin el IBAN.**
9. **Cómo llegar**: tiempos de OSRM desde Oviedo (63 min), Gijón (67) y el aeropuerto (83), sus indicaciones desde
   Laviana, Infiesto, Riaño y León, contacto y Google Maps solo al pulsar. Pie (oscuro) con la portilla cerrada, el logo
   tal cual (blanco), AR0543 y créditos.

Legales (`scripts/legales.mjs`) con «[titular por confirmar]». 404 «Esta portiella no da a ningún sitio» (la misma
portilla, abierta, sin casa detrás).

## Datos (cómo se rehacen)

```
python -I -X utf8 scripts/fuentes.py        # Sofia Sans → fuentes/ y css/fuentes.css (y los TTF a ref/raw/fuentes/)
python -I -X utf8 scripts/fotos.py          # img/fotos/ (WebP y JPG a 800 y a su ancho real) + fotos.json
python -I -X utf8 scripts/marca.py          # favicons (su favicon tal cual), logos, manifest e img/og.jpg
node scripts/iconos.mjs                     # Phosphor «light» (MIT) → partes/iconos.html
node scripts/rutas-buscar.mjs               # búsqueda de las rutas de senderismo en OSM (solo para fijar sus ids)
node scripts/rutas-osm.mjs                  # trazados (OSM) y coche/a pie (OSRM) desde la casa → ref/raw/rutas-geo.json
node scripts/distancias-rutas.mjs           # sitios y «Cómo llegar» (OSRM) → ref/raw/sitios.json
python -I -X utf8 scripts/rutas-perfil.py   # perfiles (MDT25 del IGN), comprobación de longitudes → data/rutas.json
node scripts/legales.mjs                    # *.src.html de las legales y el 404
node scripts/paleta.mjs                     # contraste WCAG + APCA (sale con 1 si algo no llega)
node construir.mjs                          # partes + datos → *.html; versionar.mjs pone ?v=<huella>
node verificar.mjs                          # Playwright, puerto 8983 (PUERTO=… si está ocupado)
```

- **La casa** es la de `data/lugar-casa.json` (Lugar 3D: Catastro «Bueres 60», 000503900UN08F). El GPS de Turismo
  Asturias cae a 1,4 km, en el monte; no se usa. **Si Lugar cambia sus JSON**: `node scripts/rutas-osm.mjs && node
  scripts/distancias-rutas.mjs && python -I -X utf8 scripts/rutas-perfil.py && node construir.mjs`.
- **Las mismas cifras en toda la web**: «Hasta Brañagallones» y la ficha de la PR.AS-66 toman de `data/lugar-ruta.json`
  el coche hasta Bezanes, la subida de la pista y la cota de la vega.
- **Las fotos**: solo las suyas de `ref/origen/web/`, con el apartamento que dice su web (las `El-Sucu-*` son de La
  Riestra y se renombran). Las exteriores y terrazas dudosas van a «La casa», no a un apartamento. Las repetidas (la misma
  vista en dos ficheros) no se usan. Gradación suave y común en los interiores (un tercio del tinte fuera, gamma 0,94).
  **Ninguna foto se ve por encima de su tamaño**: cada `<img>` lleva su ancho real en `--nat` (lo comprueba
  `verificar.mjs` en toda la página a 1280 y 390, con `object-fit: cover` incluido, y en el visor).
- **Distancias y tiempos: solo OSRM y OSM**, nunca a ojo. El Museo de la Madreña es el de Pendones (el que dice su web);
  en OSM hay otro «Museo de la Madera y de la Madreña» cerca de Campo de Caso (a PENDIENTES).

## Módulos y contrato con Lugar 3D

| Módulo | Agente | Hueco | Ficheros |
|---|---|---|---|
| `portada` | Web | `.portada .escena[data-modulo="portada"]` (respaldo: la portilla abierta) | `js/portada.js`, `css/portilla.css` |
| `lugar` | Lugar 3D | `#lugar [data-modulo="lugar"]` (respaldo: el perfil del camino) | `js/lugar.js`, `css/lugar.css`, `img/lugar/`, `data/lugar*.json` |
| `rutas` | Web | `[data-modulo="rutas"]` (respaldo: la tabla) | `js/rutas.js` |
| `reserva` | Web | `[data-modulo="reserva"]` (respaldo: la tabla de tarifas) | `js/reserva.js` |
| `cierre` | Web | `.escena--pie[data-modulo="cierre"]` (respaldo: la portilla cerrada) | `js/portada.js` |

`Portiella.<mod>.montar(el, { movimiento, densidad, webgl })` → `{ destruir() }`. `main.js` monta la portada al cargar y el
resto al acercarse (900 px); si un módulo falla, vuelve su respaldo. `js/ahora.js` va el primero: `Portiella.ahora()`
con `?fecha=` y `?hora=`. Eventos: `portiella:resize` (resizes de verdad, no la barra del móvil) y `portiella:densidad`.
La Web no carga Three.js. Puerto de la Web: **8983**.

## Mando de densidades (solo con `?revision`)

`index.html?revision` enseña «Versión: **Portilla** / **Sobria**» abajo a la izquierda (se aparta mientras está el aviso
de cookies). Sin `?revision` no existe. No guarda nada en el navegador (va en la dirección: `&densidad=sobria`).

- **Portilla** (cargada): cada ruta lleva su portilla pequeña, que se abre al elegirla.
- **Sobria**: las portillas pequeñas se cambian por los minutos en grande (dato en vez de dibujo) y **añade** la tabla
  «Los tres, de un vistazo» en los apartamentos. La portilla de la portada y la del pie se quedan en las dos: son el
  concepto, no adorno.

### Receta de borrado (antes de enseñársela al cliente como web suya)

1. `partes/cabeza.html`: borrar desde `// MANDO DE MAQUETA` hasta `// fin del MANDO DE MAQUETA`.
2. `partes/pie.html`: borrar desde `<!-- MANDO DE MAQUETA` hasta `<!-- fin del MANDO DE MAQUETA -->`.
3. `js/main.js`: borrar el bloque `/* ============ 11. MANDO DE MAQUETA` … `/* fin del MANDO DE MAQUETA */`.
4. `css/estilos.css`: borrar desde `/* ============ MANDO DE MAQUETA` hasta `/* fin del MANDO DE MAQUETA */`.
5. `node construir.mjs && node verificar.mjs` (el bloque 1 comprueba esta receta sobre copias en memoria).

## Nivel (§5 bis) y «no repetir» (§3 bis)

- **Fórmula rota**: sin cortina, sin pila sticky, sin marquesina, sin cursor propio, sin letra a letra, sin botones
  magnéticos, sin GSAP ni Lenis. **Pieza propia**: la portiella, una portilla de castaño en 3D con su tranca, su luz y su
  sombra que gira sobre su bisagra al bajar o al empujarla; y su eco en las rutas (cada una, una portilla pequeña).
- **Gesto táctil del hero**: arrastrar en horizontal la empuja, en vertical baja la página (`pan-y`); un toque la abre o
  la cierra; al soltar, muelle hacia abierta o cerrada según la mitad y la inercia (probado con toques reales por CDP,
  bloque 12).
- **El objeto se completa en el pie**: la misma portilla, cerrada y con la tranca puesta.
- **Foco con la forma del motivo**: un marco recto con un travesaño grueso debajo (`outline` + `box-shadow` a 11 px).
- **Menú §5 bis**: **inactividad**. Arriba, cerrada y sin tocar 18 s, el aire la mueve un poco contra la tranca (tres
  veces como mucho). No guarda nada.

`node ../plantillas-negocios-web/scripts/repeticion.mjs ../la-portiella-web` (2026-11-27): en las últimas diez webs no
domina ninguna pieza; «la-portiella-web usa: ninguna del kit» → **Repite 0 de las dominantes (tope 2).** (El script anota
el fondo `#ECEDE9` en la columna «crema + acento», pero no lo cuenta: es piedra fría, no crema, y el rojo no es chillón.)

## Rendimiento

Medido el 2026-11-27 en `verificar.mjs` (bloque 11: 412×915, escala 1, CPU ×4, 4G lenta 1,6 Mb/s y 150 ms, 3D vacío,
con movimiento, servidor local sin comprimir): **LCP 1,98 s** (la foto de la portada, precargada en el `<head>` y en WebP
a calidad 70, 74 KB), **CLS 0**, una tarea larga de 81 ms al cargar. **INP sin medir.**
- **La portilla girando con el scroll, CPU ×4**: mediana 48 ms y p90 66 ms por paso. Ojo: el Chromium de las pruebas no
  usa la tarjeta gráfica, así que compone el 3D con la CPU; en un móvil de verdad lo compone la GPU. No hay bajada de
  calidad automática porque no hay canvas ni DPR: si en un móvil lento se notara, lo primero es quitar los cantos
  (`.c-der`) y la sombra viva por debajo de cierto ancho.
- La portilla: unos 60 elementos con `transform` en 3D (compuestos por la GPU en un móvil de verdad); en cada fotograma
  de giro se cambian ocho propiedades CSS y una `<path>`. No hay bucle: el muelle corre mientras se mueve y se para al
  llegar. Sin canvas ni WebGL en la parte de la Web: no hay DPR que topar.
- `index.html` pesa unos 175 KB sin comprimir (42 del sprite de la portilla, 19 de iconos, 16 de datos); las fotos van en
  WebP con JPG de respaldo, perezosas salvo la de la portada.

## Verificación

`node verificar.mjs` (2026-11-27, puerto 8983, una pasada completa con el navegador libre): **177 bien, 0 mal**
(`ref/raw/verificar-final.log`). Doce bloques: archivos, textos, fotos y contrato con Lugar; la portada quieta a cuatro
tamaños (abierta, nombre y «Reservar» en la primera pantalla, foto sin ampliar) y la foto de invierno con `?fecha=`; la
casa, el alzado, las fichas, la galería y el visor (cada una de las 37 fotos abre la suya; ninguna ampliada en toda la
página a 1280 y 390); mapa y cookies; el hueco del 3D (sin pintar WebGL: `js/lugar.js` y `css/lugar.css` se sirven
vacíos); las rutas (filtros, las doce fichas, teclado); el simulador (baja 3 × 90 = 270 € y señal 81 €; alta 5 × 120 =
600 €; mínimo de 5 noches en alta; las fechas de alta; máximo de personas); móvil (menú y barra del navegador); sin JS,
legales y 404; foco y mando; rendimiento; y, con movimiento, la portilla al bajar (se quita la tranca, los palos de
canto, la sombra), con el ratón a medias (vuelve) y más de la mitad (se queda), con el teclado, con el dedo de verdad
(CDP: en horizontal la empuja, en vertical la página baja), el pie que se cierra y la recarga.

Antes, por bloques, salieron fallos y se arreglaron: **la página medía 4.123 px de ancho** (el texto oculto `.vh`,
absoluto, de cada foto de la galería se salía de la tira con scroll; ahora la tira y sus fotos son `position: relative`);
en el móvil, las rejillas crecían con la tabla de tarifas (`min-width: 0` en sus hijos); el LCP daba 3,04 s (los
sprites iban antes de la portada en el HTML: ahora van al final, y la foto se precarga); y **con el dedo la portilla se
soltaba sola**: el navegador captura el puntero en el elemento tocado y, al pasarlo a la escena, el aviso
`lostpointercapture` de ese elemento subía hasta la escena y se tomaba como «soltar» (ahora solo cuenta si lo pierde la
propia escena).

## Qué mirar en Chrome

**Nadie ha visto la web pintada**: las pruebas miden comportamiento, no aspecto (sin capturas, por las reglas del PC).
Lo único mirado a ojo: las fotos de origen (hojas de contacto) y la imagen og.

1. **La portada**: que la portilla se lea como portilla de campo de castaño (no como valla de jardín ni como persiana);
   los palos de canto al girar; la sombra en la losa; la tranca al quitarse y ponerse; el rebote al cerrar. Si los palos
   salen muy oscuros cerrados (contraluz), subir el `0.7` de `luces()` en `scripts/portilla.mjs` y `js/portada.js`.
2. **El gesto**: arrastrar con el ratón a medias y soltar (vuelve despacio), más de la mitad (se queda), un toque, y en el
   móvil con el dedo. Que bajar con el dedo encima de la portilla siga bajando la página.
3. **El alzado** de los tres apartamentos (proporciones de la casa, la escalera, las carreteras) y las tres fichas.
4. **Rutas**: los filtros y la portilla pequeña de cada fila.
5. **Reservar**: elegir fechas en baja y en alta, y pulsar «Reservar de verdad» una vez (no se ha abierto su eBooking).
6. `?fecha=2027-01-15` (la foto de invierno), `?revision` → **Sobria**, y el **foco** con Tab.

## Decisiones tomadas (y por qué)

- **La portilla se abre hacia quien mira** y por la derecha: así, al abrirse, sale del cuadro y deja la casa entera; si
  se abriera hacia la casa, quedaría en medio de la foto.
- **Sin significados** de Cascayu, Sucu y Riestra (no comprobados en la Academia de la Llingua).
- **Plazas**: las de su web (4, 6 y 8), como «hasta»; Turismo Asturias dice 9 en total (a PENDIENTES).
- **Brañagallones a 1.238 m** (MDT, dato de Lugar), no los 1.215 de su web: se usan las cifras del 3D en toda la web.
- **El código postal** sale «por confirmar» (33990 en su web y Escapada, 33993 en Turismo Asturias).
- **Sin control de paleta** (la marca es el rojo real de su fachada; el PLIEGO lo pide en plantillas ficticias), **sin
  modo oscuro del sistema**, **sin WhatsApp** (no consta), **sin redes** (sus botones no enlazan a nada).
- **El logo no se redibuja**: su chalé no es su casa. Va tal cual en el pie (blanco) y en el favicon.
