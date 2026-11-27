# Lugar 3D · «Hasta Brañagallones»

La casa (`data/lugar-casa.json`), el camino (`data/lugar-ruta.json`) y el módulo `lugar` de la sección `#lugar` (agente
Lugar 3D, 2026-11-27). Ficheros: `js/lugar.js`, `css/lugar.css`, `data/lugar-casa.json`, `data/lugar-ruta.json`,
`data/lugar-escena.json`, `img/lugar/`, `vendor/three-0.160.0.module.min.js`, `scripts/lugar-*` y
`ref/raw/lugar-*` (`ref/raw/lugar-cache/` es la caché de descargas: **128 MB**, no va al repo).

Sale del utillaje de Camín de Muniellos (`../camin-de-muniellos-web/LUGAR.md`): mismo motor de relieve, ortofoto,
sombra del relieve y plan B. **Lo propio**: la casa (otra forma, otros materiales), el camino en dos tramos
(carretera y pista), el marcador de altura, las cumbres rotuladas y la llegada a la vega. No repite el recurso de La
Casa de Tanes (el mismo concejo): aquí no hay agua protagonista ni reflejos.

**Nadie ha visto el 3D pintado.** No se prueba con Playwright (reglas del PC): lo tiene que mirar Álvaro en su Chrome
(ver «Qué mirar»). Lo comprobado, en «Pruebas».

## La casa (`data/lugar-casa.json`) · Web la usa como origen de OSRM

| Dato | Valor | De dónde sale |
|---|---|---|
| Punto | **43,210242, −5,350239** | centro de la planta del edificio en el Catastro (INSPIRE `BU:BuildingPart`) |
| Cota | **703 m** | MDT05 del IGN en ese punto (ladera del 34 %: la calle de abajo está a ~700 y la de arriba a ~707) |
| Catastro | **000503900UN08F** | «LG BUERES 60»: **Ocio y Hostelería, 2007, tres plantas de 65 m² (195 m²)** |

Cómo se comprobó (`scripts/lugar-casa.py`):

- **Catastro, callejero**: «Bueres 60» (la dirección de Turismo Asturias) es un edificio de **Ocio y Hostelería
  construido en 2007 con tres plantas iguales de 65 m²**: la casa (inaugurada en junio de 2007, tres apartamentos,
  uno por planta). «Bueres 11» (la de Escapada) es **otro edificio**, residencial de 1880 y 470 m², a 70 m.
- **Ortofoto PNOA** (z19, ~0,22 m/px, lámina en `ref/raw/lugar-casa-orto.png`): dentro de la planta del Catastro se
  ve un **tejado a cuatro aguas** (las limas en cruz), pegado por el sur a la casa vecina, como en «portiella-1» (la
  casa crema a la derecha de la fachada roja).
- **Calles de OSM y MDT**: una calle a 9 m por el oeste, 3,6 m más baja, y otra a 10–13 m por el este, 4 m más alta,
  y la AS-254 a 38 m por debajo: **carretera abajo y arriba**, como dice su web. La ladera sube hacia el este (88°):
  la fachada de las tres plantas mira al oeste-suroeste (256°), valle abajo.
- **Los dos GPS que circulan están mal**: el de Turismo Asturias (43,2051085, −5,3342423) cae **1,4 km al sureste,
  en monte** (Catastro: «Polígono 2 Parcela 450 MEYAR»); el de Escapada (43,20918, −5,35034) cae en el pueblo, pero a
  118 m. **La dirección buena parece «Bueres 60»** (la de Turismo Asturias; su GPS no). Para la web no cambia nada;
  conviene confirmarlo con Antonio (PENDIENTES de Web).

## El camino (`data/lugar-ruta.json`) · lo usa el 3D; si Web cita cifras, estas

| Dato | Valor | De dónde sale |
|---|---|---|
| Total | **24,5 km** (24.542 m) | carretera + pista, sumadas sobre la geometría completa |
| Carretera | **14,4 km**, casa → Bezanes, **18 min** (17,8) | OSRM, perfil de coche: AS-254, AS-117a y AS-117. Es su cálculo, optimista en montaña: «unos 18 min» |
| Pista | **10,2 km**, Bezanes → refugio | vías `highway=track` de OSM (8 vías, `motor_vehicle=agricultural`: **OSRM no la usa**; se sigue con Dijkstra sobre el grafo de OSM) |
| Cotas | casa **703 m** · lo más bajo **565 m** (junto al Nalón, Campo de Caso) · final **1.238 m** (refugio) · subida 964 m, bajada 427 m | MDT05 suavizado ±25 m; en el túnel, recta entre las bocas |
| `ruta` | 779 puntos `[lon, lat, cota, km]` | Douglas-Peucker a 1,5 m + puntos intermedios (ningún tramo pasa de 100 m) |
| `tramos` | `[{carretera, 0–14,378, 18 min, AS-117…}, {pista, 14,378–24,542}]` | |

La suma de la ruta adelgazada da 24,519 km (−0,09 %); la carretera, 14,378 km frente a los 14,395 que declara OSRM
(−0,11 %: el punto de enganche). Empieza a 9 m de la casa y acaba a 18 m del Refugio de Brañagallones.

| km | cota | hito | tipo | fuente en OSM |
|---|---|---|---|---|
| 0,0 | 703 | **La Portiella** (Bueres) | casa | Catastro; `node/2826071407` (Bueres) |
| 7,58 | 570 | Campo de Caso — se toma la AS-117a | pueblo | `El Campu` (`name:es` «Campo de Caso»), a 13 m |
| 8,62 | 581 | Veneros | pueblo | a 114 m |
| 11,87 | 617 | Soto de Caso — se toma la AS-117 · se cruza el río Nalón | pueblo | `Sotu` (`name:es` «Soto de Caso»), a 7 m |
| 13,11 | 636 | Río Monasterio | río | `waterway=river` cruzado |
| 14,38 | 689 | **Bezanes** — se acaba el asfalto: empieza la pista | pista | `node/126327153` (comienzo del `track`); el pueblo, `node/84581577` |
| 22,43 | 1.160 | Túnel del Crestón | túnel | `way/522848957` (`tunnel=yes`, 8 m) |
| 24,54 | 1.238 | **Vega de Brañagallones** | destino | `La Vega Brañagallones` (`way/409548915`) y el refugio (`way/408746037`) |

- **La vega mide 1.210–1.269 m** en el MDT05 (mediana 1.230; el centro del prado, 1.226). Los **1.215 m** de su web
  encajan con la parte baja de la vega: se pueden dejar.
- Ríos que se cruzan y no son hito (arroyos): el Carneru (km 0,9) y el Orlé (km 3,6).
- **Cumbres** (para los rótulos del 3D; nombres y alturas de OSM, `natural=peak`): Les Rapaines 2.019 · Peña el
  Viento 1.992 · Pico Cascayón 1.951 · Pico Valmartín 1.932 · Pico el Páramo 1.901 · Pico el Arenal 1.885 · Pico
  Corteguerón 1.880 · Pico la Bardera 1.873 · Pico Campigüeños 1.838 · Moneo 1.827 · Las Planas 1.818 · La Llombeta
  1.805 · Canto del Oso 1.800 · Los Dientes 1.789 · Los Coyones 1.778 · La Llambria o Alto los Foyos 1.753 y, lejos,
  Peña Ten 2.142 · Peña Agujas 2.141 · Pico Torres 2.098 · Pico Nogales 2.071 · Pico Tiatordos 1.950 · Pico el
  Retriñón 1.862.
- **Ojo, Web: la cumbre más alta de Redes en OSM es «Les Rapaines», 2.019 m** (el MDT05 da 2.016 m). Su web y el
  ENCARGO dicen «La Rapaína 2.002 m» (y su web, «Rapainal»). Si se cita, mejor «Les Rapaines (La Rapaína), 2.019 m»
  o comprobarlo en el IGN; «2.002» no sale de ninguna fuente que haya mirado. «Peña'l Vientu» es «Peña el Viento»
  (1.992) y «Cantu l'Osu», «Canto del Oso» (1.800) en OSM.

## Qué hace el 3D

Un vuelo que avanza con el scroll (escenario `position: sticky` dentro de una pista de 640 vh, 540 en el móvil; sin
GSAP ni secuestro del scroll; botón **«Saltar el vuelo»**, lo primero que encuentra el teclado, y «Ver el perfil»).

| Scroll | Cámara |
|---|---|
| 0 – 13 % | **La casa**: empieza abajo, en la calle de delante de la fachada (a 15 m y 5 m del suelo), como su foto «portiella-1»: la casa subiendo; se retira ladera abajo y sube hasta ver Bueres en su ladera |
| 13 – 92 % | **Sigue el camino** del km 0 al 24,5: ~520 m por detrás y 245–440 m sobre el suelo, mirando 450 m por delante; trayectoria suavizada y levantada donde el relieve taparía el punto del camino |
| 92 – 100 % | **La vega**: baja desde el norte y se queda a 70 m del suelo mirando al suroeste (rumbo 205°): la vega y el refugio delante y, detrás, Peña el Viento y Les Rapaines |

- **El marcador** (arriba a la izquierda): la **altura** en grande (el camino es una subida: 703 → 565 → 1.238 m),
  debajo «km 22,4 de 24,5» y el tramo («carretera» o «pista de tierra»), el hito y «Siguiente: …, a 2,1 km». La
  **tira** de abajo es el perfil en pequeño con la pista rayada; lo andado se rellena en `--marca` y cada hito es un
  botón que lleva a su km. Mismo dato que `lugar-ruta.json`.
- **Rótulos** sobre el relieve: los hitos cuando quedan a menos de 3,6 km por delante (5 a la vez como mucho, 3 en el
  móvil) y **las cumbres de OSM** (sin caja, con su triángulo y su altura; 4 a la vez como mucho, 2 en el móvil),
  solo si caen en el encuadre y el relieve no las tapa.
- **Relieve** a escala real: MDT05 a 25 m en una caja de 12 × 18 km (50 m en el móvil), a 2 m alrededor de la casa y
  a 5 m en la vega, y MDT25 a 400 m en un anillo de 60 × 66 km (Tiatordos, el Retriñón, Peña Ten…). Malla en teselas
  de 500 m (20/50/100/250 m según la distancia al camino) y dos parches finos (la casa a 2 m, la vega). **~417.000
  triángulos en escritorio, ~173.000 en el móvil**, unas 60 llamadas.
- **El único retoque del relieve**: el MDT05 es el suelo sin edificios y en una ladera del 34 % no cabe la casa. En la
  caja de 2 m se hace lo que se hizo al construirla: una plataforma a pie de la calle de abajo (700,6 m) delante de la
  fachada y bajo la casa, y la terraza de arriba recortada a la cota de la planta alta (706,5 m). Cambia el relieve
  4,2 m como mucho, en 104 celdas de 2 m.
- **Ortofoto PNOA**: base de toda la caja (11,7 m/px); según avanza la cámara, la de cada bloque de 3 × 3 km del
  corredor (17 bloques a 2,9 m/px; 5,9 en el móvil); 0,29 m/px alrededor de la casa (tejados borrados: los edificios
  van en 3D) y 0,59 en la vega.
- **El camino**: una cinta sobre la malla; lo andado en el color de la marca; lo que queda, en claro la carretera y
  en arena la pista; una marca redonda en el km actual.
- **El cielo de ahora** (`Portiella.ahora()`, con `?fecha=` y `?hora=`): sol con las fórmulas de la NOAA (contra JPL
  Horizons: ±0,011°), luna con su fase, color del cielo y de la luz, estrellas, **sombra del relieve** calculada en
  el navegador (rejilla de 300 × 450, celdas de 40 m; 80 en el móvil), mapa de sombras junto a la casa y, de noche,
  seis ventanas encendidas con halo dibujado.

### La casa en 3D

Planta del Catastro (8,4 × 8,5 m, tres plantas) en su orientación real, con la fachada de las tres plantas a la
calle de abajo. **De sus fotos, a ojo** («cascayu-6», «portiella-1», «El-Sucu-1», «El-Sucu-21»): planta baja de
sillarejo de arenisca gris parda, dos plantas en el rojo de su fachada (`#a64345`, medido en «cascayu-6» con luz
nublada), imposta clara, esquinas de sillería, **tejado a cuatro aguas de teja parda** con las limas y la cumbrera en
teja roja, alero de madera oscura que vuela 0,75 m, **tres chimeneas de ladrillo con sombrerete de teja**; en la
fachada, ventana, puerta y ventanal abajo, dos ventanas de cuarterones con cargadero de madera en cada planta, los
dos escudos, los dos rótulos de madera y tres faroles; ventanas en el costado norte; **la terraza de arriba** (losa de
barro sobre muro de piedra, barandilla de hierro con pilares de ladrillo rosado y remate de piedra, murete con su
portilla y la mesa de mosaico) y la valla de madera de la calle de abajo. Los vecinos de Bueres son volúmenes del
Catastro (130) con el color de tejado de la ortofoto; en la vega, el refugio y las 30 cabañas de OSM, sin detalle.

**A ojo**: las alturas (2,85 m por planta), los huecos y su sitio, la pendiente del tejado (0,52), las chimeneas y,
sobre todo, **la terraza**: en las fotos no se ve bien hacia dónde mira; se ha puesto detrás (ladera arriba), a la
altura de la planta alta, con la barandilla al este y al sur y el murete al norte. Si no cuadra con la casa real,
se mueve en `js/lugar.js` (bloque «la terraza de arriba»).

### Plan B (en el mismo hueco)

**El perfil de altura real del camino** (SVG) con la pista sombreada y en discontinuo, los 8 hitos como mojones con su
nombre y su altura, ejes de km y de cota (alturas ×8, dicho en el pie), cuatro cifras (24,5 km · 14,4 km de carretera
y 18 min · 10,2 km de pista · 703 → 1.238 m), una **regla «Recorre el camino»** (deslizador con teclado; también se
arrastra sobre el perfil: «km 18,0 · 1.102 m · por la pista · pasado Bezanes, a 4,4 km de Túnel del Crestón»), la
lista de hitos (botones) y **la planta** del camino con el norte arriba (la pista en discontinuo) y el mismo cursor.

| Caso | Qué se ve |
|---|---|
| Escritorio con WebGL2 | la pista del 3D desde el principio; mientras carga, el perfil dentro del escenario; se enseña el 3D cuando han llegado la base, las texturas de cerca y la primera sombra (o a los 8 s) |
| Móvil (≤ 820 px o puntero grueso) o ahorro de datos | plan B + botón **«Ver el vuelo en 3D»** (Three.js y las imágenes no se piden hasta pulsar) |
| `?ligera`, `prefers-reduced-motion`, `movimiento: false`, `densidad: 'sobria'`, sin WebGL2, `?sin-webgl` | plan B, sin botón |
| `navigator.webdriver` (Playwright) | plan B siempre; `?lugar=3d` lo fuerza (solo para pruebas, nunca con WebGL de verdad) |
| Si falla la carga o se pierde el contexto | vuelve solo al plan B |

## Para Web

1. **Cargar**: `css/lugar.css` en el `<head>` y `js/lugar.js` con `defer`, después de `js/ahora.js` (ya lo tienes en
   `index.src.html`; falta el `<link>` de `css/lugar.css` si no está en `partes/cabeza.html`). **Three.js no lo
   cargas tú**: `lugar.js` lo pide con `import()` a `vendor/three-0.160.0.module.min.js` (copia propia de r160, MIT,
   655 KB) solo cuando hace falta. Sin import map, sin CDN.
2. **Montar**: `Portiella.lugar.montar(el, { movimiento, densidad, webgl })` → `{ destruir(), estado(), ver3d(),
   verPlano(), irA(km) }`. `irA(km)` lleva el vuelo (o el cursor del perfil) a ese km. Si cambia la densidad
   (`portiella:densidad`), destruye y vuelve a montar: con `'sobria'` sale el plan B.
3. **Clases**: la raíz es `.lugar-mod` y todo lo mío lleva prefijo `lugar__`. El contenido del div se guarda y se
   repone al destruir. Evita en tu respaldo las clases `lugar__hito`, `lugar__km`, `lugar__cota`, `lugar__tira`,
   `lugar__lista`, `lugar__perfil`, `lugar__planta`, `lugar__cifras`, `lugar__fuente` (son mías).
4. **A sangre**: el módulo ocupa todo el ancho (así está en tu `index.src.html`); el plan B y las fuentes se alinean
   solos con tu `.env`: `max-width: calc(var(--env) + 2 * var(--lado))` y `padding-inline: var(--lado)` (o
   `--ancho`/`--gutter` si los defines).
5. **Sticky**: `top: var(--lugar-arriba)`, que por defecto es `var(--cabecera, 0px)`: si la cabecera es fija, pon su
   alto en `--cabecera` o en `--lugar-arriba`. Ningún antepasado de `[data-modulo="lugar"]` puede llevar `overflow`
   (salvo `overflow-x: clip` en `html`/`body`) ni `transform`/`filter`.
6. **Variables que lee** (las de `#lugar`, sección oscura): `--fondo`, `--superficie`, `--texto`, `--texto-suave`,
   `--marca-texto` (y, si no está, `--marca`): el trazo del camino en el 3D, el perfil, lo andado y los botones; con
   tu `#lugar` sale el rosa `#F0A1A4`, que se lee sobre el fondo oscuro; se cambia solo aquí con `--lugar-trazo`. `--linea`,
   `--foco`, `--gutter`, `--ancho`, `--cabecera`, `--letra-titular`, `--letra-texto`, `--letra-cifras`. El texto
   sobre la marca va en `--lugar-sobre-trazo` (por defecto `#1c0d0b`, casi negro, que sobre `#F0A1A4` pasa de sobra;
   si cambias el trazo a un color oscuro, pon `--lugar-sobre-trazo: #fff`). **Dentro del escenario del 3D los
   colores son fijos** (texto claro con velos sobre la imagen).
7. **Cifras**: usa `data/lugar-ruta.json` (24,5 km; 14,4 km y 18 min hasta Bezanes; 10,2 km de pista; 703 → 1.238 m).
   Si tus rutas dan otra cifra para Bezanes será por el punto de enganche: manda este fichero.
8. **`verificar.mjs`**: el módulo no pinta WebGL bajo Playwright (mira `navigator.webdriver`); aun así, arranca Chromium
   con `--disable-3d-apis`. Comprueba solo `[data-modulo="lugar"][data-montado="1"]`, `[data-modo="plano"]` y que se
   ven `.lugar__perfil-marco svg` y `.lugar__lista li` (8).
9. **Privacidad**: el módulo no pide nada fuera de la web. Créditos a la vista en el pie del módulo (`.lugar__fuente`
   dentro de `.lugar-mod`): IGN (CC BY 4.0), OpenStreetMap (ODbL), OSRM y Catastro. Tu `lugarPie` repite los del IGN y
   OSM justo debajo: puedes dejar solo la frase del calzado y la previsión. Conviene repetir las cuatro fuentes en el
   aviso legal o en los créditos.
10. **Caché**: los `fetch` de `lugar.js` llevan la `?v=` que le ponga `versionar.mjs` a su `<script>` (la huella de
    `lugar.js`, no la de los datos).
11. **Commit**: `ref/` no debe ir al repo (128 MB de caché del IGN y OSM): falta un `.gitignore` en la carpeta.

| Qué | Peso |
|---|---|
| Plan B (`lugar-ruta.json` + `lugar-escena.json`) | **132 KB** |
| 3D escritorio, antes de enseñarse (Three.js, alturas, base, lejos y la ortofoto de la casa) | **1,83 MB** |
| 3D escritorio, todo el vuelo (más 17 bloques de ~190 KB y la vega, según avanza) | **4,97 MB** |
| 3D móvil, todo el vuelo | **2,18 MB** |
| `img/lugar/` entero (45 ficheros: las dos calidades) | 5,4 MB |
| `lugar.js` / `lugar.css`, sin minificar | 105 KB / 18 KB |

## Datos (cómo se rehacen)

```
python -I -X utf8 scripts/lugar-casa.py    # Catastro + MDT + OSM + ortofoto → data/lugar-casa.json (y ref/raw/lugar-casa-orto.png)
python -I -X utf8 scripts/lugar-ruta.py    # OSRM + la pista de OSM + MDT → data/lugar-ruta.json
python -I -X utf8 scripts/lugar-datos.py   # alturas, ortofotos, edificios, cumbres, la cinta y el vuelo → img/lugar/, data/lugar-escena.json
node scripts/lugar-sol.mjs                 # el sol contra JPL Horizons
node scripts/lugar-prueba.mjs              # pruebas (ver abajo); --sin-navegador: solo las de Node
```

`scripts/lugar-comun.py` es el utillaje común. User-Agent genérico `datos-mapa-script/1.0 (uso puntual)`, sin datos
personales. Coordenadas locales en metros desde el centro de la casa: x al este, z al sur, y = cota del MDT. Alturas
en PNG RGB: `(R·256 + G) / 10 − 100` m. Si se cambia la caja de la escena hay que borrar
`ref/raw/lugar-cache/pnoa-*.png` (los mosaicos se guardan por nombre) y, si se cambia `CAJA` en `lugar-comun.py`,
los `mdt*.tif`.

| Fuente | Servicio | Uso | Licencia |
|---|---|---|---|
| MDT05 / MDT25 IGN | WCS `servicios.idee.es/wcs-inspire/mdt` (`Elevacion4258_5`, `_25`) | cotas, relieve | CC BY 4.0, © IGN |
| PNOA | WMTS `www.ign.es/wmts/pnoa-ma` (z10, z13, z16, z18, z19) | suelo | CC BY 4.0, © IGN |
| Catastro | `Consulta_DNPLOC`, `Consulta_DNPRC`, `Consulta_CPMRC`, `Consulta_RCCOOR_Distancia`; INSPIRE `wfsBU` | la casa y los vecinos | © Dirección General del Catastro (reutilización libre citando la fuente) |
| OSM | API 0.6 `/map` (el corredor, una petición: 9,5 MB, 42.880 nodos) y Overpass (cumbres) | pista, pueblos, ríos, refugio, cumbres | ODbL, © colaboradores de OpenStreetMap |
| OSRM | `router.project-osrm.org` (coche) | la carretera, km y minutos | datos de OSM (ODbL) |
| JPL Horizons | API pública | solo validar el sol (no lo usa la web) | — |
| Three.js r160 | copia en `vendor/` | motor 3D | MIT |

## Pruebas

`node scripts/lugar-prueba.mjs` (servidor propio en el **8984**, un solo Chromium **con WebGL desactivado**,
1280×800 y 390×844, escala 1; se cierra en `finally`; se niega a arrancar si hay otra prueba de Playwright en marcha).
Página de prueba: `scripts/lugar-prueba.html` (con una copia mínima de `Portiella.ahora()` mientras Web no tenga
`js/ahora.js`). Última pasada (2026-11-27, con el código final): **90 bien, 0 mal**. Comprueba:

1. **Node**: el sol (21-jun a mediodía solar: 70,23°; **contra JPL Horizons, 48 instantes de 2026: ±0,011°**), la
   frase del cielo, la interpolación del vuelo, el hito de cada km y la sombra del relieve con un muro inventado.
2. **Datos**: los dos contratos (`lugar-casa.json`, `lugar-ruta.json`); la casa en Bueres (48 m del nodo del pueblo)
   y no en el GPS de Turismo Asturias; km crecientes; la suma de la geometría (−0,09 %); los tramos contra OSRM
   (−0,11 %); 8 hitos en orden, cada uno con su elemento de OSM y la cota del perfil; cotas; 22 cumbres de OSM; la
   casa en la escena (la fachada de las tres plantas mira al 256°, valle abajo); `img/lugar` sin ficheros de más;
   pesos.
3. **Plan B** (escritorio y móvil): sin lienzo y sin pedir Three.js; el perfil con los 8 hitos y la pista aparte;
   cifras; la regla («km 12,2 · 637 m · pasado Soto de Caso, a 0,9 km de Río Monasterio»; «km 18,0 · 1.102 m · por
   la pista · pasado Bezanes, a 4,4 km de Túnel del Crestón»); la lista; el cielo de `?fecha&hora`; créditos; sin
   scroll horizontal; `?ligera`; `destruir()`; sin errores; y **las cotas leídas de los PNG que usa el 3D**: delante
   de la fachada 700,6 m (la calle de abajo), la vega 1.226 m, los hitos sobre el relieve (peor, 0,9 m; el túnel, 25 m
   bajo el monte, como debe).
4. **Escena con un `WebGLRenderer` falso** (Three.js real, no pinta): monta sin NaN (417.000 triángulos, 61
   llamadas); la casa con sus piezas (141 piezas, 97 barrotes, 6 ventanas con luz); **la casa bien orientada** (la
   fachada a 256°, 25 m delante el suelo baja a 695 m y 30 m detrás sube a 716; el relieve no asoma por encima del
   alero; la primera cámara, 15 m delante de la fachada y a 5,4 m del suelo); la altura, el km, el tramo, el hito y
   los rótulos en siete km del vuelo, en el 0 y en el 1 (se rotulan Veneros, Río Monasterio, Bezanes, la vega y las
   cumbres Pico Cascayón, Pico Valmartín, Pico Corteguerón y Les Rapaines); la cinta apoyada en la malla (3,2 m de
   diferencia como mucho); la cámara entre 245 y 436 m del suelo; **la sombra del relieve** (21-jun 13:30: todo al
   sol; 21-dic 16:40, sol a 9,1°: solo el 34 % al sol; de noche, la luna); «Saltar el vuelo» con teclado; fuera de
   pantalla no pinta; «Ver el perfil»; `destruir()`; y el móvil (plan B con botón, nada pedido hasta pulsar; después,
   relieve a 50 m y ortofotos pequeñas, 173.000 triángulos).
5. **Three.js de verdad contra un contexto WebGL de pega** (sin GPU, no pinta): el `WebGLRenderer` auténtico recorre
   la escena (16 programas, 29 shaders) sin errores ni avisos; el texto final de cada shader queda en
   `ref/raw/lugar-cache/shaders/`: la sombra del relieve entra en las dos luces direccionales, el suelo funde la
   ortofoto de detalle, `#version 300 es`, llaves y `#if` cuadran.

**No comprobado**: nada se ha pintado con WebGL. Los shaders están revisados como texto pero **no compilados**; ni la
casa vista, ni las sombras, ni los colores, ni los fps. Un error de GLSL solo se vería en Chrome (consola:
`THREE.WebGLProgram: Shader Error`), con el suelo negro o sin pintar.

## Rendimiento

Sin `transmission`, sin `RectAreaLight`, sin bloom (halos dibujados), colores en sRGB (`'#hex'`), sin `ShaderMaterial`
propio (el cielo es una cúpula con el degradado en los vértices; el único GLSL añadido son unas líneas en el Lambert de
Three.js), DPR ≤ 1,5 (1,25 en el móvil) con bajada automática (DPR 1; luego sin mapa de sombras y DPR 0,8 si los
fotogramas pasan de 30 ms), mapa de sombras solo junto a la casa y recalculado solo cuando cambia el sol, **se pinta
solo cuando algo cambia** y nada fuera de pantalla. Lo más caro: los ~417.000 triángulos y la sombra del relieve, que
ocupa el hilo principal unas décimas de segundo repartidas en tandas cada vez que cambia el minuto.

## Qué mirar (Álvaro, en su Chrome)

Servidor en la carpeta de la web (`python -m http.server 8984`) y abrir
**`http://localhost:8984/scripts/lugar-prueba.html?fps`** (solo el módulo) o la página de Web. Lo primero:

1. **Que se pinte** y la consola sin `Shader Error`. Con `?fps`: fps, calidad, DPR, altura de la cámara, triángulos,
   bloques cargados y el sol. Si la calidad baja sola a 1 o 2, va justo.
2. **La casa** (el primer 13 % del scroll): desde la calle de abajo, la fachada roja con la planta baja de piedra, las
   esquinas de sillería, el tejado a cuatro aguas con las tres chimeneas, las ventanas y la valla de madera delante;
   al retirarse, la terraza de arriba. **La terraza está a ojo**: decir si mira hacia otro lado.
3. **El vuelo**: que la cámara siga el camino sin marear ni meterse en el monte, que la cinta no se hunda ni flote,
   que se vea el cambio a arena en Bezanes (la pista) y que los rótulos de pueblos y cumbres caigan en su sitio.
4. **Las costuras**: cada bloque de ortofoto pasa de borroso a nítido; que no queden rayas entre bloques ni un escalón
   feo en el borde de la caja contra las sierras del fondo.
5. **La luz**: `?fecha=2026-12-21&hora=16:40` (casi todo el valle en sombra, luz naranja), `?hora=13:00` y de noche
   `?hora=23:00` (estrellas, luna, ventanas encendidas).
6. **El final**: la vega abajo con el refugio y, detrás, Peña el Viento y Les Rapaines con sus rótulos.
7. **Móvil real**: el plan B, el botón «Ver el vuelo en 3D», que el scroll no se trabe y que los botones no tapen el
   marcador.
8. Si va a menos de 5 fps: Chrome sin aceleración por hardware (`chrome://settings/system`).

## Trampas (y lo que no es como se suponía)

- **El centroide en grados pierde precisión**: con lat/lon en bruto, el centro de la planta salía 3,6 m al sur. Se
  calcula en metros locales. (El `lugar-camin.py` de Camín lo hace en grados: su casa puede estar unos metros
  movida; no se ha tocado.)
- **Overpass**, intermitente (tiempos agotados y respuestas vacías en los tres espejos): el corredor sale de la API principal
  (`/api/0.6/map`, una petición por debajo del límite de 50.000 nodos); las cumbres, de un Overpass que respondió.
- **OSRM no sigue la pista** de Brañagallones (`motor_vehicle=agricultural`): engancha a 3,9 km. La pista se sigue
  con Dijkstra sobre las vías `highway=track` de OSM, con las sendas penalizadas para no salirse de la pista.
- **El MDT sobre el túnel** da el monte (25 m más): la cota del Túnel del Crestón va en recta entre las bocas.
- **Cumbres lejanas**: el MDT25 a 400 m del anillo lejano rebaja las cumbres (Tiatordos sale a 1.705 m en la
  malla); el rótulo lleva la altura de OSM (1.950) y se coloca sobre la malla, que es lo que se ve.
- **«Campo de Caso» y «Soto de Caso»** son los `name:es` de OSM; los nombres de OSM son «El Campu» y «Sotu» (se
  guardan en `nombreOsm`).
- `var luces = []` en el mismo ámbito que `function luces(f)` la pisaba (la elevación de JS): la lista de ventanas se
  llama `ventanasLuz`.

## Pendiente

- Que Álvaro lo vea pintado (nadie lo ha visto).
- Confirmar con Antonio la dirección («Bueres 60» en el Catastro y en Turismo Asturias; «Bueres 11» en Escapada es
  otro edificio) y hacia dónde mira la terraza de La Riestra.
- «La Rapaína 2.002 m» de su web frente a «Les Rapaines 2.019 m» de OSM (2.016 en el MDT05): decidir qué se publica.
- Los 18 min hasta Bezanes son de OSRM (carretera de montaña): decir «unos 18 min».
- La pista cerrada a los coches sale de OSM (`motor_vehicle=agricultural`); si la web lo afirma, confirmarlo con el
  Parque.
- Alturas, huecos, colores y terraza de la casa, a ojo de las fotos.
