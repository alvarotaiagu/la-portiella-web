/* La Portiella · genera las páginas a partir de sus fuentes *.src.html (utillaje de ../lagos-de-saliencia-web):
   1. <!--parte:partes/archivo--> → el contenido de ese archivo (si falta, un comentario y la web sigue).
   2. Una sola fuente de datos del negocio: data/portiella.json (de ref/DATOS-PORTIELLA.md).
   3. La portiella (portada, pie y 404): scripts/portilla.mjs dibuja los palos, los postes y la losa en SVG y calcula la
      sombra y la luz de la portilla abierta (lo que se ve sin JS y con movimiento reducido) y cerrada.
   4. «Hasta Brañagallones»: data/lugar-ruta.json (Lugar 3D) si existe; si no, el trazado de la PR.AS-66 de data/rutas.json.
   5. «Rutas desde la portiella» y «Cómo llegar»: data/rutas.json (OSM + OSRM + MDT25: scripts/rutas-*.mjs/.py).
   6. <img data-foto="nombre" ...> → <picture> WebP + JPG en los anchos de img/fotos/fotos.json. Cada <img> lleva su
      ancho real en --nat y el CSS no la deja pasar de ahí: NINGUNA foto se ve por encima de su tamaño.
   7. Los <link>/<script> propios que no existen se quitan con un aviso, SALVO los de Lugar 3D (css/lugar.css,
      js/lugar.js): se dejan siempre.
   8. Ejecuta versionar.mjs (?v=<huella> en CSS y JS).
   Se edita SIEMPRE el *.src.html (o la parte); el .html generado se sobrescribe. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { G, palos, TRAVESANOS, RIOSTRA, TRANCA, sombra, luces, LUZ, SOMBRA, sprite, usar } from './scripts/portilla.mjs';

const RAIZ = path.dirname(fileURLToPath(import.meta.url));
const existe = (f) => fs.existsSync(path.join(RAIZ, f));
const leer = (f) => fs.readFileSync(path.join(RAIZ, f), 'utf8');
const leerJson = (f) => JSON.parse(leer(f));
const leerSi = (f) => (existe(f) ? leerJson(f) : null);
const D = leerJson('data/portiella.json');
const FOTOS = new Map(leerJson('img/fotos/fotos.json').map((f) => [f.nombre, f]));
const R = leerJson('data/rutas.json');
const LR = leerSi('data/lugar-ruta.json');
if (!LR) console.warn('  (aún no está data/lugar-ruta.json, de Lugar 3D: «Hasta Brañagallones» usa el trazado de la PR.AS-66 de OSM)');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const num = (n) => String(n).replace('.', ',');
const ico = (n, t = 24) => `<svg class="ico" width="${t}" height="${t}" aria-hidden="true"><use href="#i-${n}" width="${t}" height="${t}"/></svg>`;
export const kmTxt = (v) => (v < 30 ? num((Math.round(v * 10) / 10).toFixed(1)).replace(/,0$/, '') : String(Math.round(v)));
export const tiempoTxt = (m) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ' ' + String(m % 60).padStart(2, '0') + ' min' : ''}` : `${m} min`);
const miles = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const PC = '<span class="pc">por confirmar</span>';
const C = D.contacto;
const TEL = `<a class="cifra" href="tel:${C.telefono.tel}">${C.telefono.texto}</a>`;
const CORREO = `<a href="mailto:${C.correo}">${C.correo}</a>`;
const NUEVA = '<span class="vh"> (se abre en otra pestaña)</span>';
const desde = (a) => Math.min(...Object.values(a.precios).map((p) => p[0]));
const CASA = R.casa;

/* ---------- fotos ---------- */
function picture(atrs) {
  const nombre = /data-foto="([^"]+)"/.exec(atrs)[1];
  const f = FOTOS.get(nombre);
  if (!f) throw new Error('Foto desconocida: ' + nombre);
  const set = (ext) => f.anchos.map((w) => `img/fotos/${nombre}-${w}.${ext} ${w}w`).join(', ');
  const sizes = (/\bsizes="([^"]+)"/.exec(atrs) || [, `${f.ancho}px`])[1];
  let resto = atrs.replace(/\s*data-foto="[^"]+"/, '').replace(/\s*\bsizes="[^"]+"/, '');
  if (!/\balt=/.test(resto)) resto += ` alt="${esc(f.alt)}"`;
  if (!/\bloading=/.test(resto)) resto += ' loading="lazy"';
  if (!/\bdecoding=/.test(resto)) resto += ' decoding="async"';
  const estilo = `--nat:${f.ancho}px;--nat-alto:${f.alto}px;--ar:${(f.ancho / f.alto).toFixed(4)}`;
  resto = /\bstyle="/.test(resto) ? resto.replace(/\bstyle="/, `style="${estilo};`) : resto + ` style="${estilo}"`;
  return `<picture data-foto="${nombre}"><source type="image/webp" srcset="${set('webp')}" sizes="${sizes}"><img src="img/fotos/${nombre}-${f.anchos[0]}.jpg" srcset="${set('jpg')}" sizes="${sizes}" width="${f.ancho}" height="${f.alto}"${resto}></picture>`;
}
const fotosDe = (id) => [...FOTOS.values()].filter((f) => f.apto === id);
const ESTANCIAS = ['salon', 'cocina', 'dormitorio', 'altillo', 'bano', 'terraza'];
const NOMBRE_ESTANCIA = { salon: 'Salón-cocina', cocina: 'Cocina', dormitorio: 'Dormitorios', altillo: 'Altillo', bano: 'Baño', terraza: 'Terraza' };
const nombreEstancia = (e, n) => (e === 'bano' && n > 1 ? 'Baños' : e === 'dormitorio' && n === 1 ? 'Dormitorio' : NOMBRE_ESTANCIA[e]);

/* ---------- 1. la portiella (portada, pie, 404) ----------
   La escena: dos postes de piedra seca, el hueco con la foto de la casa detrás, la losa del suelo con la sombra, y la
   portilla en 3D (CSS: cada palo es una caja con cuatro caras). Sin JS y con movimiento reducido se ve ABIERTA (--ang en
   el CSS); con JS y movimiento, html.mov la pone cerrada desde el primer fotograma y js/portada.js la mueve. */
const PALOS = palos();
const pct = (v, de) => +(v / de * 100).toFixed(3);
const luzVars = (ang, p = 'la') => { const l = luces(ang); return `--${p}-frente:${l.frente};--${p}-detras:${l.detras};--${p}-izq:${l.izq};--${p}-der:${l.der}`; };
function portillaHTML() {
  const palo = (p) => `<div class="palo" style="left:${pct(p.x, G.ancho)}%;width:${pct(p.w, G.ancho)}%;top:${pct(p.arriba, G.alto)}%;height:${pct(p.abajo - p.arriba, G.alto)}%"><i class="cara c-frente">${usar('pt-palo-' + p.i)}</i><i class="cara c-detras">${usar('pt-palo-' + p.i)}</i><i class="cara c-izq">${usar('pt-canto')}</i><i class="cara c-der">${usar('pt-canto')}</i></div>`;
  const tabla = (t, i) => `<div class="tabla" style="top:${pct(t.y, G.alto)}%;height:${pct(t.h, G.alto)}%"><i class="cara t-frente">${usar('pt-tabla-' + i)}</i><i class="cara t-arriba"></i><i class="cara t-abajo"></i><i class="fleje">${usar('pt-fleje')}</i></div>`;
  const L = Math.hypot(RIOSTRA.x1 - RIOSTRA.x2, RIOSTRA.y1 - RIOSTRA.y2), ang = Math.atan2(RIOSTRA.y1 - RIOSTRA.y2, RIOSTRA.x1 - RIOSTRA.x2) * 180 / Math.PI;
  const cx = (RIOSTRA.x1 + RIOSTRA.x2) / 2, cy = (RIOSTRA.y1 + RIOSTRA.y2) / 2;
  const riostra = `<div class="riostra" style="left:${pct(cx - L / 2, G.ancho)}%;width:${pct(L, G.ancho)}%;top:${pct(cy - RIOSTRA.w / 2, G.alto)}%;height:${pct(RIOSTRA.w, G.alto)}%;--rot:${ang.toFixed(2)}deg"><i class="cara t-frente">${usar('pt-riostra')}</i></div>`;
  const tranca = `<div class="tranca" style="left:${pct(TRANCA.x, G.ancho)}%;width:${pct(TRANCA.w, G.ancho)}%;top:${pct(TRANCA.y, G.alto)}%;height:${pct(TRANCA.h, G.alto)}%"><i class="cara t-frente">${usar('pt-tranca')}</i><i class="grapa"></i></div>`;
  return `<div class="portilla">${PALOS.map(palo).join('')}${TRAVESANOS.map(tabla).join('')}${riostra}${tranca}</div>`;
}
function escenaHTML({ pref, foto, invierno, pie }) {
  const abierta = G.abierta;
  const sombraDe = (a) => `<path d="${sombra(a, PALOS)}"/>`;
  return `<div class="escena__in">
${foto ? `            <div class="hueco"><img data-foto="${foto}" sizes="(max-width: 760px) 82vw, 760px" loading="eager" fetchpriority="high" decoding="async" draggable="false" class="hueco__foto">${invierno ? `<img data-foto="${invierno}" sizes="(max-width: 760px) 82vw, 760px" class="hueco__foto hueco__foto--invierno" alt="" hidden>` : ''}</div>` : '            <div class="hueco hueco--monte" aria-hidden="true"></div>'}
            <div class="suelo" aria-hidden="true">${usar('pt-suelo')}</div>
            <div class="sombra" aria-hidden="true"><div class="suelo-plano"><svg viewBox="0 0 ${G.escena} 900" preserveAspectRatio="none" focusable="false"><g class="sombra__viva">${sombraDe(0)}</g><g class="sombra__abierta">${sombraDe(abierta)}</g></svg></div></div>
            <div class="poste poste--izq" aria-hidden="true">${usar('pt-poste-izq')}<i class="poste__hoyo"></i></div>
            <div class="poste poste--der" aria-hidden="true">${usar('pt-poste-der')}<i class="gozne gozne--1"></i><i class="gozne gozne--2"></i></div>
            <div class="giro" aria-hidden="true" style="${luzVars(pie ? 0 : abierta)};${luzVars(0, 'lc')}">${portillaHTML()}</div>
          </div>`;
}

/* ---------- 2. la casa ---------- */
function casa() {
  return `      <div class="env casa__in">
        <figure class="casa__foto"><button type="button" class="casa__ver" data-visor="casa-terraza" data-apto="casa"><img data-foto="casa-terraza" sizes="(max-width: 760px) 92vw, 1100px"><span class="vh">Ver las fotos de la casa</span></button></figure>
        <div class="casa__texto">
          <h2 class="sec-tit" id="t-casa">Una casa roja en la ladera de Bueres</h2>
          <p class="casa__frase">Se hizo nueva en <span class="cifra">${D.anio}</span>, con la planta baja de piedra y las de arriba pintadas de rojo, como se pintan las casas en Asturias. Está en cuesta: por eso se llega en coche a la puerta del apartamento de abajo y a la del de arriba, cada uno por su carretera.</p>
          <dl class="casa__datos">
            <div><dt>Tres apartamentos</dt><dd>uno por planta, cada uno con su puerta</dd></div>
            <div><dt>Terrazas</dt><dd>de losa de piedra, con las mesas de mosaico y el valle delante</dd></div>
            <div><dt><span class="cifra">${D.llaves}</span> llaves</dt><dd>apartamentos rurales <span class="cifra">${D.registro}</span>, abiertos todo el año</dd></div>
          </dl>
        </div>
        <ul class="casa__mas" aria-label="Más fotos de fuera">
          <li><button type="button" data-visor="casa-frente" data-apto="casa"><img data-foto="casa-frente" sizes="(max-width: 760px) 44vw, 340px"><span class="vh">Ver más grande</span></button></li>
          <li><button type="button" data-visor="casa-vistas" data-apto="casa"><img data-foto="casa-vistas" sizes="(max-width: 760px) 44vw, 340px"><span class="vh">Ver más grande</span></button></li>
        </ul>
      </div>`;
}

/* ---------- 3. los tres apartamentos: la casa en su ladera como índice ----------
   Alzado: la ladera sube hacia el este (Lugar 3D: data/lugar-casa.json, ladera.subeHacia ≈ 89°). La carretera de abajo
   llega a la planta baja (El Cascayu) y la de arriba a la planta de arriba (La Riestra); El Sucu, en medio, por la
   escalera. Cada planta es un enlace a su ficha. */
function alzado() {
  const A = Object.fromEntries(D.apartamentos.map((a) => [a.id, a]));
  const x0 = 440, x1 = 780, pisos = { cascayu: [400, 510], sucu: [290, 400], riestra: [180, 290] };
  const ventanas = (y0, y1, piedra) => [0.18, 0.5, 0.82].map((f) => `<rect class="alz__ventana" x="${(x0 + (x1 - x0) * f - 24).toFixed(0)}" y="${y0 + 28}" width="48" height="${piedra ? 46 : 52}"/><path class="alz__parteluz" d="M${(x0 + (x1 - x0) * f).toFixed(0)} ${y0 + 28}v${piedra ? 46 : 52}"/>`).join('');
  const piso = (id) => {
    const [y0, y1] = pisos[id], a = A[id];
    return `<a class="alz__piso alz__piso--${id}" href="#apto-${id}" data-ir-apto="${id}" aria-label="${esc(a.nombre)}: ${esc(a.planta.toLowerCase())}, hasta ${a.personas} personas">
        <rect class="alz__muro" x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}"/>${id === 'cascayu' ? `<g class="alz__piedras">${Array.from({ length: 12 }, (_, k) => `<path d="M${x0} ${y0 + 9 * (k + 1)}H${x1}"/>`).join('')}</g>` : ''}
        ${ventanas(y0, y1, id === 'cascayu')}
        ${id === 'cascayu' ? `<rect class="alz__puerta" x="${x0 + 10}" y="${y1 - 64}" width="34" height="64"/>` : ''}
        ${id === 'riestra' ? `<rect class="alz__puerta" x="${x1 - 44}" y="${y1 - 64}" width="34" height="64"/>` : ''}
      </a>`;
  };
  const etiqueta = (id, x, y, ancla, linea2) => { const a = A[id]; return `<g class="alz__eti alz__eti--${id}" aria-hidden="true"><text x="${x}" y="${y}" text-anchor="${ancla}" class="alz__nombre">${esc(a.nombre)}</text><text x="${x}" y="${y + 26}" text-anchor="${ancla}" class="alz__dato">${a.personas} personas · ${a.m2} m²</text><text x="${x}" y="${y + 48}" text-anchor="${ancla}" class="alz__dato alz__dato--2">${esc(linea2)}</text></g>`; };
  return `      <figure class="alzado">
        <svg viewBox="0 0 1200 600" role="group" aria-label="La casa en su ladera: tres apartamentos, uno por planta">
          <path class="alz__monte" d="M0 260 L120 210 L260 230 L420 120 L560 160 L700 70 L860 130 L1000 60 L1200 140 L1200 600 L0 600Z"/>
          <path class="alz__ladera" d="M0 510 L${x0} 510 L${x0} 600 L0 600Z M${x1} 290 L1200 250 L1200 600 L${x0} 600 L${x0} 510 L${x1} 510Z"/>
          <path class="alz__tierra" d="M${x1} 290 L${x1} 510 L${x0 + 6} 510"/>
          <path class="alz__carretera" d="M0 510 H${x0}"/><path class="alz__carretera" d="M${x1} 290 L1200 252"/>
          <text class="alz__via" x="40" y="548">Carretera de abajo</text><text class="alz__via" x="1160" y="320" text-anchor="end">Carretera de arriba</text>
          <path class="alz__escalera" d="M${x0 - 6} 510 l-30 0 0 -16 -14 0 0 -16 -14 0 0 -16 -14 0 0 -16 -14 0 0 -16"/>
          <path class="alz__tejado" d="M${x0 - 34} 182 L${x0 + 60} 118 L${x1 - 60} 118 L${x1 + 34} 182Z"/>
          <rect class="alz__chimenea" x="${x0 + 70}" y="92" width="26" height="36"/><rect class="alz__chimenea" x="${x1 - 96}" y="92" width="26" height="36"/>
          ${['riestra', 'sucu', 'cascayu'].map(piso).join('\n          ')}
          ${etiqueta('riestra', x1 + 40, 196, 'start', 'Se llega en coche: carretera de arriba')}
          ${etiqueta('sucu', x0 - 40, 320, 'end', 'Por la escalera de fuera')}
          ${etiqueta('cascayu', x0 - 40, 420, 'end', 'Se llega en coche: carretera de abajo')}
        </svg>
        <figcaption class="fino">Alzado orientativo de la casa en su cuesta, dibujado a partir de sus fotos y del Catastro: tres plantas de unos 64 m² construidos.</figcaption>
      </figure>`;
}
function galeria(a) {
  const fs_ = fotosDe(a.id).filter((f) => f.nombre !== a.foto);
  const grupos = ESTANCIAS.map((e) => [e, [...(e === 'salon' ? [FOTOS.get(a.foto)] : []), ...fs_.filter((f) => f.estancia === e)]]).filter(([, l]) => l.length);
  const indice = grupos.map(([e, l]) => `<button type="button" class="galeria__ir" data-ir="${a.id}-${e}">${nombreEstancia(e, l.length)} <span class="cifra">${l.length}</span></button>`).join('');
  const fotos = grupos.map(([e, l]) => l.map((f, i) => `<li class="galeria__foto"${i === 0 ? ` id="g-${a.id}-${e}"` : ''} data-estancia="${a.id}-${e}"><button type="button" data-visor="${f.nombre}" data-apto="${a.id}"><img data-foto="${f.nombre}" sizes="${Math.round(260 * f.ancho / f.alto)}px"><span class="vh">Ver más grande</span></button></li>`).join('')).join('');
  return `          <div class="galeria">
            <div class="galeria__indice" role="group" aria-label="Fotos de ${esc(a.nombre)} por estancias">${indice}</div>
            <ol class="galeria__tira" aria-label="Fotos de ${esc(a.nombre)}">${fotos}</ol>
          </div>`;
}
const cifrasApto = (a) => [['personas', 'personas', a.personas], ['metros', 'm²', a.m2], ['puerta', a.dormitorios === 1 ? 'dormitorio' : 'dormitorios', a.dormitorios], ['ducha', a.banos === 1 ? 'baño' : 'baños', a.banos], ['euro', 'desde, la noche', desde(a) + ' €']];
function apto(a, i) {
  const forma = ['izquierda', 'derecha', 'ancha'][i];
  return `        <article class="apto apto--${forma}" id="apto-${a.id}" data-apto="${a.id}" aria-labelledby="t-${a.id}">
          <div class="apto__in env">
            <header class="apto__cab">
              <p class="apto__planta">${esc(a.planta)} · ${esc(a.acceso)}</p>
              <h3 class="apto__nombre" id="t-${a.id}">${esc(a.nombre)}</h3>
              <p class="apto__texto">${esc(a.texto)}</p>
            </header>
            <figure class="apto__foto"><button type="button" data-visor="${a.foto}" data-apto="${a.id}"><img data-foto="${a.foto}" sizes="(max-width: 760px) 92vw, ${i === 2 ? 1000 : 640}px"><span class="vh">Ver las fotos de ${esc(a.nombre)}</span></button></figure>
            <dl class="apto__cifras">${cifrasApto(a).map(([ic, t, v]) => `<div><dd class="cifra">${v}</dd><dt>${t}</dt></div>`).join('')}</dl>
            <div class="apto__detalle">
              <p class="apto__destaca">${ico(a.id === 'riestra' ? 'altillo' : a.id === 'cascayu' ? 'terraza' : 'ducha', 28)}<span>${esc(a.destaca)}</span></p>
              <ul class="apto__camas">${a.camas.map((c) => `<li>${esc(c)}</li>`).join('')}<li>Chimenea en el salón-cocina</li></ul>
              <p class="apto__acc"><a class="btn btn--marca" href="#reservar" data-reservar="${a.id}">Ver fechas<span class="vh"> de ${esc(a.nombre)}</span></a><span class="fino">Hasta ${a.personas} personas. Precio según cuántos seáis y la temporada.</span></p>
            </div>
${galeria(a)}
          </div>
        </article>`;
}
function apartamentos() {
  const filas = D.apartamentos.map((a) => `              <tr><th scope="row">${esc(a.nombre)}<small>${esc(a.planta)}</small></th><td class="cifra">${a.personas}</td><td class="cifra">${a.m2}</td><td class="cifra">${a.dormitorios}</td><td class="cifra">${a.banos}</td><td>${esc(a.destaca)}</td><td class="cifra">${desde(a)} €</td></tr>`).join('\n');
  return `      <div class="env aptos__cab">
        <h2 class="sec-tit" id="t-aptos">Tres apartamentos, uno por planta</h2>
        <p class="sec-sub">Cada uno con su puerta, su salón-cocina con chimenea y su terraza. Toca una planta para ir a ella.</p>
${alzado()}
      </div>
${D.apartamentos.map(apto).join('\n')}
      <div class="env vistazo">
        <h3 class="sub-tit">Los tres, de un vistazo</h3>
        <div class="tabla-caja" role="group" aria-label="Tabla comparativa de los tres apartamentos">
          <table class="tabla-datos">
            <caption class="vh">Los tres apartamentos comparados</caption>
            <thead><tr><th scope="col">Apartamento</th><th scope="col">Personas</th><th scope="col">m²</th><th scope="col">Dormitorios</th><th scope="col">Baños</th><th scope="col">Lo suyo</th><th scope="col">Desde</th></tr></thead>
            <tbody>
${filas}
            </tbody>
          </table>
        </div>
        <p class="fino">Personas como máximo y metros que da su web. Precio por noche en temporada baja para dos personas.</p>
      </div>`;
}

/* ---------- 4. lo que va incluido ---------- */
function incluido() {
  const uno = (s, cls = '') => `          <li class="inc${cls}">${ico(s.icono, 40)}<h3>${esc(s.nombre)}</h3><p>${esc(s.detalle)}</p></li>`;
  return `    <div class="env inc__in">
      <div class="inc__cab">
        <h2 class="sec-tit" id="t-incluido">Lo que va incluido</h2>
        <p class="sec-sub">En el precio de la noche, sin suplementos.</p>
        <p class="inc__lav">${ico('lavanderia', 56)}<span><b>Te lavan la ropa.</b> Además de cambiar las sábanas y las toallas, lavan y planchan la ropa de quien se aloja. Pocas casas lo hacen.</span></p>
      </div>
      <ul class="inc__lista">
${D.incluido.filter((s) => s.id !== 'lavanderia').map((s) => uno(s)).join('\n')}
      </ul>
      <div class="inc__duda">
        <h3 class="sub-tit">Por confirmar con la casa</h3>
        <ul>
${D.porConfirmar.map((s) => `          <li>${ico(s.icono, 28)}<span><b>${esc(s.nombre)}</b> ${esc(s.detalle)}</span></li>`).join('\n')}
        </ul>
      </div>
    </div>`;
}

/* ---------- 5. hasta Brañagallones: texto y respaldo del 3D ----------
   Las cifras salen de data/lugar-ruta.json (Lugar 3D) si existe; si no, del coche de OSRM hasta Bezanes y del trazado
   de la PR.AS-66 (OSM + MDT25). Así son las mismas cifras en toda la web. */
const RB = R.rutas.find((r) => r.id === 'branagallones');
function tramoBrana() {
  if (LR && LR.hitos && LR.ruta && LR.tramos) {
    const car = LR.tramos.find((t) => t.nombre === 'carretera'), pista = LR.tramos.find((t) => t.nombre === 'pista');
    const fin = LR.hitos.find((h) => h.tipo === 'destino') || LR.hitos[LR.hitos.length - 1];
    let sube = 0, prev = null;
    for (const p of LR.ruta) { if (p[3] >= pista.desde - 1e-6) { if (prev !== null && p[2] > prev) sube += p[2] - prev; prev = p[2]; } }
    return { kmTotal: LR.kmTotal, kmBezanes: car.hasta, minCoche: car.minutosCoche, cotaFin: fin.cota, kmPista: pista.hasta - pista.desde, sube: Math.round(sube / 10) * 10, fuente: 'lugar' };
  }
  return { kmTotal: RB.coche.km + RB.perfil.km, kmBezanes: RB.coche.km, cotaFin: RB.perfil.max, minCoche: RB.coche.minutos, kmPista: RB.perfil.km, sube: RB.perfil.sube, fuente: 'rutas' };
}
const TB = tramoBrana();
function lugarTexto() {
  const T = TB;
  return `    <div class="env lugar__cab">
      <h2 class="sec-tit" id="t-lugar">Hasta Brañagallones</h2>
      <p class="lugar__frase">Bueres está dentro del Parque Natural de Redes (<span class="cifra">${D.redes.parque}</span>), Reserva de la Biosfera desde <span class="cifra">${D.redes.biosfera}</span>: el alto Nalón, con Les Rapaines (<span class="cifra">${miles(D.redes.rapaines)}</span> m en OpenStreetMap) como techo. De la casa se baja a Bezanes${T.kmBezanes ? ` (<span class="cifra">${kmTxt(T.kmBezanes)} km</span>${T.minCoche ? `, <span class="cifra">${T.minCoche} min</span> en coche` : ''})` : ''} y de allí sale la pista a la vega de Brañagallones, a <span class="cifra">${miles(T.cotaFin)} m</span>${T.kmPista ? `: <span class="cifra">${kmTxt(T.kmPista)} km</span> a pie y <span class="cifra">${miles(T.sube)} m</span> de subida` : ''}.</p>
    </div>`;
}
function perfilSVG(m, kmT, hitos, etiqueta) {
  const W = 1200, H = 300, mi = 64, md = 30, ar = 60, ab = 250;
  const cmin = Math.floor(Math.min(...m) / 100) * 100, cmax = Math.ceil(Math.max(...m) / 100) * 100;
  const X = (k) => mi + (k / kmT) * (W - mi - md), Y = (c) => ab - ((c - cmin) / (cmax - cmin)) * (ab - ar);
  const linea = 'M' + m.map((c, i) => `${X(i / (m.length - 1) * kmT).toFixed(1)} ${Y(c).toFixed(1)}`).join('L');
  const area = linea + `L${X(kmT).toFixed(1)} ${ab}L${X(0).toFixed(1)} ${ab}Z`;
  const ejes = [cmin, cmax].map((c) => `<path class="perfil__reja" d="M${mi} ${Y(c).toFixed(1)}H${W - md}"/><text class="perfil__cota" x="${mi - 8}" y="${(Y(c) + 4).toFixed(1)}" text-anchor="end">${miles(c)} m</text>`).join('');
  const marcas = hitos.map((h, i) => `<g class="perfil__hito"><circle cx="${X(h.km).toFixed(1)}" cy="${Y(h.cota).toFixed(1)}" r="5"/><text x="${X(h.km).toFixed(1)}" y="${(Y(h.cota) - 14).toFixed(1)}" text-anchor="${i === 0 ? 'start' : i === hitos.length - 1 ? 'end' : 'middle'}">${esc(h.nombre)}</text></g>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(etiqueta)}">${ejes}<path class="perfil__area" d="${area}"/><path class="perfil__linea" d="${linea}"/>${marcas}<text class="perfil__km" x="${mi}" y="${H - 18}">0 km</text><text class="perfil__km" x="${W - md}" y="${H - 18}" text-anchor="end">${kmTxt(kmT)} km</text></svg>`;
}
function lugarRespaldo() {
  if (LR && LR.ruta && LR.ruta.length && LR.hitos) {
    const R_ = LR.ruta, kmT = R_[R_.length - 1][3];
    const N = 120, m = Array.from({ length: N }, (_, i) => { const k = i / (N - 1) * kmT; let j = R_.findIndex((p) => p[3] >= k); if (j < 0) j = R_.length - 1; return R_[j][2]; });
    const hitos = LR.hitos.filter((h, i) => i === 0 || i === LR.hitos.length - 1 || /Bezanes|Campo/i.test(h.nombre)).map((h) => ({ km: h.km, cota: h.cota, nombre: h.nombre }));
    return `      <div class="lugar__respaldo env">
        <figure class="perfil">${perfilSVG(m, kmT, hitos, `Perfil del camino de la casa a Brañagallones: ${kmTxt(kmT)} kilómetros, hasta ${miles(Math.max(...m))} metros`)}<figcaption>De la casa a la vega: la carretera hasta Bezanes y la pista. Cotas del MDT del IGN.</figcaption></figure>
      </div>`;
  }
  const P = RB.perfil;
  return `      <div class="lugar__respaldo env">
        <figure class="perfil">${perfilSVG(P.m, P.km, [{ km: 0, cota: P.inicio, nombre: 'Bezanes' }, { km: P.km, cota: P.fin, nombre: 'Brañagallones' }], `Perfil de la pista de Bezanes a Brañagallones: ${kmTxt(P.km)} kilómetros, de ${miles(P.inicio)} a ${miles(P.max)} metros`)}<figcaption>La PR.AS-66 de Bezanes a la vega de Brañagallones (trazado de OpenStreetMap, cotas del MDT25 del IGN).</figcaption></figure>
      </div>`;
}
const lugarPie = () => `    <p class="env fino lugar__aviso">Para subir a la vega, calzado de monte y la previsión del tiempo: arriba cambia deprisa.</p>`;

/* ---------- 6. rutas desde la portiella ---------- */
const TRAMOS = {
  branagallones: 'Bezanes, Texu la Oración, Argallu\'l Llobu, Brañagallones',
  calzada: 'Rioseco, Calzada Romana, Gamonal, Callau Unquero, Rioseco',
  taballon: 'Tarna, cruce de Terreros, Llanu\'l Toru, El Tabayón',
  isornu: 'Soto de Agues, El Retortoriu, Collada Isornu, Los Fresnos, Soto de Agues',
  vientu: 'Brañagallones, Valdebezón, Peña\'l Vientu, Mericueria, Brañagallones',
  arrudos: 'Caleao, La Fontona, lago Ubales, La Infiesta',
  alba: 'Soto de Agues, puente del Retortoriu, Cruz de los Ríos',
  castaneru: 'Rioseco, área recreativa del Castrín, El Castañeru de Montes, Rioseco',
  cuyargayos: 'Agues, Ladines, Collau Imblenes, Feleches, Agues',
  vegabaxu: 'Pendones, Las Gasgasas, Fallaza, La Texera, Vega Baxu',
};
const PUEBLO = { cuyargayos: 'Agues', canandi: 'Bueres', sellon: 'Bueres' };
function datosRutas() {
  const rutas = R.rutas.map((r) => {
    const o = { id: r.id, ref: r.ref, nombre: r.nombre, pueblo: PUEBLO[r.id] || r.pueblo, tramos: TRAMOS[r.id] || null, puerta: r.puerta, web_km: r.web_km || null };
    if (r.id === 'vientu') { o.acceso = 'Empieza en la vega de Brañagallones: se sube a pie desde Bezanes por la PR.AS-66.'; o.coche = null; o.cocheA = { pueblo: 'Bezanes', km: TB.kmBezanes, minutos: TB.minCoche }; o.destino = RB.salida; }
    else if (r.puerta) { o.aPie = r.a_pie; o.destino = { lat: r.cerca.lat, lon: r.cerca.lon }; o.acceso = r.id === 'sellon' ? `El camino real pasa por encima de Bueres: se coge a ${kmTxt(r.a_pie.km)} km andando de la casa. Son ${kmTxt(r.perfil.km)} km en total, por etapas.` : `Se coge andando desde la casa, a ${kmTxt(r.a_pie.km)} km.`; }
    else { o.coche = r.coche && { km: r.coche.km, minutos: r.coche.minutos }; o.destino = r.salida && { lat: r.salida.lat, lon: r.salida.lon }; o.soloPueblo = !!(r.salida && r.salida.soloPueblo); }
    if (r.comprobada && r.perfil) {
      const P = r.perfil;
      o.largo = r.modo === 'idavuelta' ? { km: +(P.km * 2).toFixed(1), como: 'ida y vuelta', ida: P.km } : r.modo === 'circular' ? { km: P.km, como: 'circular' } : r.id === 'sellon' ? { km: P.km, como: 'por etapas' } : { km: P.km, como: r.modo === 'trazado' ? 'el trazado' : 'de punta a punta' };
      o.sube = r.modo === 'idavuelta' ? P.sube : P.sube; o.max = P.max; o.min = P.min; o.perfil = P.m; o.perfilKm = P.km;
    } else o.motivo = r.motivo || 'sin comprobar';
    // la PR.AS-66 (Bezanes - Brañagallones) es el último tramo del 3D: coche, subida y cota de Lugar, las mismas cifras en toda la web
    if (r.id === 'branagallones' && TB.fuente === 'lugar') { o.coche = { km: TB.kmBezanes, minutos: TB.minCoche }; o.sube = TB.sube; o.max = Math.max(o.max || 0, TB.cotaFin); }
    return o;
  });
  const sitios = Object.entries(R.sitios).filter(([, s]) => s.grupo !== 'llegar' && s.coche).map(([id, s]) => ({ id, nombre: s.nombre, tipo: s.tipo, grupo: s.grupo, destino: { lat: s.lat, lon: s.lon }, coche: { km: s.coche.km, minutos: s.coche.minutos } }));
  return { casa: { lat: CASA.lat, lon: CASA.lon }, fecha: R.fecha, rutas, sitios };
}
const DR = datosRutas();
const mapsRuta = (d, pie) => `https://www.google.com/maps/dir/?api=1&origin=${CASA.lat},${CASA.lon}&destination=${d.lat},${d.lon}&travelmode=${pie ? 'walking' : 'driving'}`;
function rutas() {
  const largoTxt = (o) => (o.largo ? `${kmTxt(o.largo.km)} km, ${o.largo.como}` : PC);
  const accesoTxt = (o) => (o.aPie ? `A pie: <span class="cifra">${kmTxt(o.aPie.km)} km</span>, <span class="cifra">${tiempoTxt(o.aPie.minutos)}</span>` : o.coche ? `<span class="cifra">${tiempoTxt(o.coche.minutos)}</span> en coche hasta ${esc(o.pueblo)}` : o.cocheA ? `<span class="cifra">${tiempoTxt(o.cocheA.minutos)}</span> en coche hasta Bezanes y a pie` : PC);
  const filas = DR.rutas.map((o) => `              <tr data-item="${o.id}"><th scope="row">${esc(o.nombre)}<small>${esc(o.ref)}${o.pueblo ? ` · sale de ${esc(o.pueblo)}` : ''}</small></th><td>${accesoTxt(o)}</td><td>${o.largo ? `<span class="cifra">${kmTxt(o.largo.km)} km</span> ${esc(o.largo.como)}` : PC}</td><td>${o.sube ? `<span class="cifra">${miles(o.sube)} m</span>` : PC}</td><td><a href="${mapsRuta(o.destino, !!o.aPie)}" target="_blank" rel="noopener">Google Maps${NUEVA}</a></td></tr>`).join('\n');
  const filasS = DR.sitios.map((s) => `              <tr data-item="${s.id}"><th scope="row">${esc(s.nombre)}<small>${esc(s.tipo)}</small></th><td><span class="cifra">${tiempoTxt(s.coche.minutos)}</span> en coche</td><td><span class="cifra">${kmTxt(s.coche.km)} km</span></td><td></td><td><a href="${mapsRuta(s.destino)}" target="_blank" rel="noopener">Google Maps${NUEVA}</a></td></tr>`).join('\n');
  const fecha = new Date(R.fecha).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
  void largoTxt;
  return `    <div class="env">
      <h2 class="sec-tit" id="t-rutas">Rutas desde la portiella</h2>
      <p class="sec-sub">Las diez rutas de su web y los sitios que recomiendan, medidos desde la puerta de la casa. Elige qué tiempo tienes.</p>
      <div class="rutas" data-modulo="rutas">
        <div class="tabla-caja" role="group" aria-label="Tabla de rutas y sitios desde la casa">
          <table class="tabla-datos rutas__tabla">
            <caption class="vh">Rutas y sitios desde La Portiella: cómo se llega, longitud y subida</caption>
            <thead><tr><th scope="col">Ruta o sitio</th><th scope="col">Desde la casa</th><th scope="col">Longitud</th><th scope="col">Subida</th><th scope="col">Mapa</th></tr></thead>
            <tbody>
${filas}
${filasS}
            </tbody>
          </table>
        </div>
      </div>
      <p class="fino rutas__nota">Coche y a pie: OSRM sobre OpenStreetMap, calculado el ${fecha} desde la casa, sin tráfico ni paradas. Longitud y subida: trazado de OpenStreetMap y cotas del MDT25 del IGN, solo donde el trazado cuadra con lo que dice su web; donde no, «por confirmar». Las rutas de su web que no están en OpenStreetMap, solo con el coche hasta el pueblo donde salen.</p>
    </div>`;
}

/* ---------- 7. lo que dicen ---------- */
function opiniones() {
  return `    <div class="env dicen__in">
      <div class="dicen__nota">
        <h2 class="sec-tit" id="t-dicen">Lo que dicen</h2>
        <p class="nota"><span class="nota__num cifra">${D.escapada.nota}</span><span class="nota__de">de 5 en Escapada Rural</span></p>
        <p><a class="enlace-flecha" href="${D.escapada.url}" target="_blank" rel="noopener">Leer las opiniones en Escapada Rural${NUEVA}</a></p>
      </div>
      <ul class="dicen__citas">
${D.opiniones.map((o) => `        <li><blockquote><p>«${esc(o.texto)}»</p></blockquote><p class="dicen__quien">${esc(o.autor)}, ${esc(o.fecha)}</p></li>`).join('\n')}
      </ul>
    </div>`;
}

/* ---------- 8. reservar ---------- */
function reservar() {
  const T = D.temporada;
  return `    <div class="env">
      <h2 class="sec-tit" id="t-reservar">Reservar</h2>
      <p class="demo" role="note">${ico('info', 22)}<span><b>Demostración:</b> así funcionaría su motor de reservas; no envía nada. Los días ocupados son de ejemplo; para reservar de verdad, su motor de casasrurales.net, el teléfono o el correo.</span></p>
      <div class="reservar__in">
        <div class="sim" data-modulo="reserva">
          <div class="sim__respaldo">
            <p>Precio por noche y apartamento, según cuántos seáis (temporada baja / alta):</p>
            <div class="tabla-caja" role="group" aria-label="Tarifas por apartamento">
              <table class="tabla-datos">
                <caption class="vh">Tarifas por noche</caption>
                <thead><tr><th scope="col">Apartamento</th><th scope="col">2 personas</th><th scope="col">4 personas</th><th scope="col">6 personas</th><th scope="col">8 personas</th></tr></thead>
                <tbody>
${D.apartamentos.map((a) => `                  <tr><th scope="row">${esc(a.nombre)}</th>${['2', '4', '6', '8'].map((n) => `<td class="cifra">${a.precios[n] ? `${a.precios[n][0]} / ${a.precios[n][1]} €` : '-'}</td>`).join('')}</tr>`).join('\n')}
                </tbody>
              </table>
            </div>
            <p class="fino">Temporada alta: ${esc(T.alta)}, con un mínimo de ${T.minimoAlta} noches. Se confirma con una señal del ${T.senal} %.</p>
          </div>
        </div>
        <aside class="directo" aria-labelledby="t-directo">
          <h3 class="sub-tit" id="t-directo">Reservar de verdad</h3>
          <p>Su motor de reservas está en casasrurales.net. O directamente con Antonio:</p>
          <p><a class="btn btn--marca" href="${esc(D.ebooking)}" target="_blank" rel="noopener">Reservar de verdad${NUEVA}</a></p>
          <ul class="directo__medios">
            <li>${ico('tel', 24)}${TEL}<small>Teléfono</small></li>
            <li>${ico('correo', 24)}${CORREO}<small>Correo</small></li>
          </ul>
          <p class="fino">Se confirma con una señal del ${T.senal} % del total. Esta página no guarda ni envía nada.</p>
        </aside>
      </div>
    </div>`;
}

/* ---------- 9. cómo llegar y contacto ---------- */
function contacto() {
  const S = R.sitios;
  const t = (id) => (S[id] && S[id].coche ? `<span class="cifra">${tiempoTxt(S[id].coche.minutos)}</span> · <span class="cifra">${kmTxt(S[id].coche.km)} km</span>` : PC);
  const q = `Apartamentos rurales La Portiella, ${D.lugar.pueblo}, ${D.lugar.concejo}, ${D.lugar.provincia}`;
  return `    <div class="env contacto__in">
      <div class="contacto__texto">
        <h2 class="sec-tit" id="t-contacto">Cómo llegar</h2>
        <p class="contacto__dir">${esc(D.lugar.pueblo)}, ${esc(D.lugar.concejo)} (${esc(D.lugar.provincia)})<br><span class="fino">Código postal ${PC}: su web dice 33990 y Turismo Asturias, 33993.</span></p>
        <dl class="llegar">
          <div><dt>Desde Oviedo</dt><dd>${t('oviedo')}</dd></div>
          <div><dt>Desde Gijón</dt><dd>${t('gijon')}</dd></div>
          <div><dt>Desde el aeropuerto</dt><dd>${t('aeropuerto')}</dd></div>
        </dl>
        <ul class="indicaciones">
          <li><b>Desde Laviana</b> por la AS-17, a la que se llega por la A-8 en dirección Santander.</li>
          <li><b>Desde Infiesto</b> por la AS-254.</li>
          <li><b>Desde Riaño</b> (CL-635), por el puerto de Tarna y la AS-17.</li>
          <li><b>Desde León</b>, por Puente Villarente y Boñar, y la LE-331 hasta el puerto de Tarna.</li>
        </ul>
        <p class="fino">Indicaciones de la casa. Tiempos y kilómetros de OSRM (OpenStreetMap), sin tráfico: orientativos.</p>
        <ul class="contacto__medios">
          <li>${ico('tel', 24)}${TEL}<small>Teléfono</small></li>
          <li>${ico('correo', 24)}${CORREO}<small>Correo</small></li>
          <li>${ico('pin', 24)}<a href="${D.googleMaps}" target="_blank" rel="noopener">Abrir en Google Maps${NUEVA}</a><small>Su ficha</small></li>
        </ul>
      </div>
      <div class="mapa" id="mapa" data-q="${esc(q)}">
        <button class="mapa__btn" type="button" id="mapa-btn">${ico('mapa', 34)}<b>Ver el mapa</b><small>Se carga Google Maps, que puede poner sus cookies.</small></button>
      </div>
    </div>`;
}

function creditos() {
  return `    <div class="pie__creditos">
      <h2 class="pie__h">Fotos y datos</h2>
      <p>Fotos: las de la casa en su web. Logotipo: el suyo. Relieve, cotas y ortofoto: © Instituto Geográfico Nacional (MDT y PNOA, CC BY 4.0). Carreteras, rutas y sitios: © colaboradores de OpenStreetMap (ODbL), con OSRM. Parcela de la casa: Dirección General del Catastro. Nota y opiniones: Escapada Rural. Letra: Sofia Sans (SIL OFL). Iconos: Phosphor (MIT).</p>
    </div>`;
}

/* ---------- los datos que leen los módulos ---------- */
function datos() {
  const json = (id, o) => `<script type="application/json" id="${id}">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
  const fotos = {};
  for (const a of D.apartamentos) {
    const lista = [FOTOS.get(a.foto), ...ESTANCIAS.flatMap((e) => fotosDe(a.id).filter((f) => f.estancia === e && f.nombre !== a.foto))];
    fotos[a.id] = { nombre: a.nombre, fotos: lista.map((f) => ({ n: f.nombre, alt: f.alt, e: NOMBRE_ESTANCIA[f.estancia].replace(/s$/, ''), anchos: f.anchos, ancho: f.ancho, alto: f.alto })) };
  }
  fotos.casa = { nombre: 'La casa', fotos: ['casa-terraza', 'casa-frente', 'casa-monte', 'casa-losa', 'casa-vistas'].map((n) => FOTOS.get(n)).map((f) => ({ n: f.nombre, alt: f.alt, e: 'Fuera', anchos: f.anchos, ancho: f.ancho, alto: f.alto })) };
  const res = {
    ebooking: D.ebooking, contacto: { tel: C.telefono.tel, telTxt: C.telefono.texto, correo: C.correo }, temporada: D.temporada,
    apartamentos: D.apartamentos.map((a) => ({ id: a.id, nombre: a.nombre, personas: a.personas, precios: a.precios, planta: a.planta })),
  };
  const portilla = { G, LUZ, SOMBRA, palos: PALOS.map(({ x, w, arriba, abajo }) => ({ x, w, arriba, abajo })), travesanos: TRAVESANOS };
  return [json('datos-fotos', fotos), json('datos-reserva', res), json('datos-rutas', DR), json('datos-portilla', portilla)].join('\n');
}

/* ---------- partes y ausentes ---------- */
const partes = (html, prof = 0) => html.replace(/<!--parte:([^\s>]+)\s*-->/g, (m, ruta) => {
  const f = path.join(RAIZ, ruta);
  if (!fs.existsSync(f)) { console.warn('  (falta ' + ruta + ')'); return `<!-- sin ${ruta} -->`; }
  if (prof > 3) throw new Error('Partes anidadas de más: ' + ruta);
  return partes(fs.readFileSync(f, 'utf8').trim(), prof + 1);
});
const DE_LUGAR = new Set(['css/lugar.css', 'js/lugar.js']);
const quitarAusentes = (html) => html
  .replace(/[ \t]*<link rel="stylesheet" href="(css\/[^"?]+)"[^>]*>\r?\n?/g, (m, r) => (DE_LUGAR.has(r) || existe(r) ? m : (console.warn('  (sin ' + r + ': se quita su <link>)'), '')))
  .replace(/[ \t]*<script src="(js\/[^"?]+)"[^>]*><\/script>\r?\n?/g, (m, r) => (DE_LUGAR.has(r) || existe(r) ? m : (console.warn('  (sin ' + r + ': se quita su <script>)'), '')));
for (const r of DE_LUGAR) if (!existe(r)) console.warn(`  (aún no está ${r}, de Lugar 3D: la etiqueta se queda y la página usa el respaldo)`);

const fuentes = fs.readdirSync(RAIZ).filter((f) => f.endsWith('.src.html'));
for (const src of fuentes) {
  let html = quitarAusentes(partes(fs.readFileSync(path.join(RAIZ, src), 'utf8')));
  const rep = (marca, fn) => { if (html.includes(marca)) html = html.split(marca).join(fn()); };
  rep('<!--sprite-portilla-->', () => sprite(PALOS));
  rep('<!--escena-portada-->', () => escenaHTML({ pref: 'a', foto: 'portada', invierno: 'portada-invierno' }));
  rep('<!--escena-pie-->', () => escenaHTML({ pref: 'p', foto: null, pie: true }));
  rep('<!--escena-404-->', () => escenaHTML({ pref: 'n', foto: null }));
  rep('<!--casa-->', casa);
  rep('<!--apartamentos-->', apartamentos);
  rep('<!--incluido-->', incluido);
  rep('<!--lugar-texto-->', lugarTexto);
  rep('<!--lugar-respaldo-->', lugarRespaldo);
  rep('<!--lugar-pie-->', lugarPie);
  rep('<!--rutas-->', rutas);
  rep('<!--opiniones-->', opiniones);
  rep('<!--reservar-->', reservar);
  rep('<!--contacto-->', contacto);
  rep('<!--creditos-->', creditos);
  rep('<!--menu-contacto-->', () => `${TEL}${CORREO}`);
  rep('<!--pie-donde-->', () => `${esc(D.lugar.pueblo)}, ${esc(D.lugar.concejo)}<br>${esc(D.lugar.provincia)}`);
  rep('<!--pie-contacto-->', () => `${TEL}<br>${CORREO}`);
  rep('<!--pie-registro-->', () => `Apartamentos rurales de <span class="cifra">${D.llaves}</span> llaves<br>Registro de turismo <span class="cifra">${D.registro}</span>`);
  rep('<!--pie-titular-->', () => `© <span id="anno">${new Date().getFullYear()}</span> ${esc(D.titular)} · ${esc(D.nombreLargo)} · Registro <span class="cifra">${D.registro}</span>`);
  rep('<!--datos-->', datos);
  html = html.replace(/<img\b([^>]*\bdata-foto="[^"]+"[^>]*)>/g, (m, a) => picture(a.replace(/\s*\/$/, '')));
  const destino = src.replace('.src.html', '.html');
  fs.writeFileSync(path.join(RAIZ, destino), html);
  console.log(`${src} → ${destino} (${(html.length / 1024).toFixed(0)} KB)`);
}
execFileSync(process.execPath, [path.join(RAIZ, 'versionar.mjs')], { stdio: 'inherit' });
