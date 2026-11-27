/* Verificación de la web de La Portiella (Playwright, UN navegador, ventanas pequeñas, escala 1).
   Uso: node verificar.mjs            (puerto 8983, o el de la variable PUERTO; todo)
        node verificar.mjs 3 7        (solo esos bloques, para depurar)
   Sin capturas: lo que hay que mirar a ojo va en el README. El 3D NO se pinta: el navegador arranca con
   --disable-3d-apis, la página se abre con ?sin-webgl y js/lugar.js, js/lugar/, css/lugar.css y vendor/ se sirven VACÍOS
   (del 3D solo se comprueba que existe su contenedor y que el respaldo se ve). Google Maps se sirve falso y cualquier otra
   petición a terceros se corta y se apunta: no se hace ninguna petición de verdad fuera.
   Todo va con movimiento reducido salvo el bloque 12, una vez y al final. Mide comportamiento, no aspecto.
   Las comprobaciones de la lista de trampas (memoria feedback_checklist_web_desde_cero) llevan su número entre corchetes. */
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const require = createRequire('C:/Users/alvar/Desktop/WEBS NEGOCIOS/alvarotaiagu.github.io/');
const { chromium } = require('playwright');

const RAIZ = path.dirname(fileURLToPath(import.meta.url));
const PUERTO = +process.env.PUERTO || 8983;
const SOLO = process.argv.slice(2).map(Number).filter(Boolean);
const toca = (n) => !SOLO.length || SOLO.includes(n);
const TIPOS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json',
  '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const VACIOS = new Set(['/js/lugar.js', '/css/lugar.css']);
const servidor = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]).replace(/^\/la-portiella-web(?=\/)/, '');
  if (p === '/') p = '/index.html';
  if (VACIOS.has(p) || p.startsWith('/vendor/') || p.startsWith('/js/lugar/')) { res.writeHead(200, { 'Content-Type': TIPOS[path.extname(p)] || 'text/plain' }); res.end(''); return; }
  const f = path.join(RAIZ, p);
  if (!f.startsWith(RAIZ) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('no'); return; }
  res.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
servidor.on('error', (e) => { console.error(`El puerto ${PUERTO} está ocupado (¿otra sesión?): ${e.message}`); process.exit(2); });
await new Promise((r) => servidor.listen(PUERTO, r));
const BASE = `http://localhost:${PUERTO}/`;
const PAG = BASE + 'index.html?sin-webgl';

const fallos = [];
let nOk = 0;
const comprobar = (cond, m, detalle) => { if (cond) { nOk++; console.log('  ok     ' + m); } else { fallos.push(m); console.log('  FALLO  ' + m + (detalle !== undefined ? ' → ' + JSON.stringify(detalle).slice(0, 700) : '')); } };
const nota = (m) => console.log('  ·      ' + m);
const LLAVE = 'portiella-cookies';
const sinCookies = `try { localStorage.setItem('${LLAVE}', 'si'); } catch (e) {}`;
const existe = (f) => fs.existsSync(path.join(RAIZ, f));
const leer = (f) => fs.readFileSync(path.join(RAIZ, f), 'utf8');
const json = (f) => JSON.parse(leer(f));
const textoDe = (h) => h.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const D = json('data/portiella.json');
const RU = json('data/rutas.json');
const FOT = json('img/fotos/fotos.json');
const LR = existe('data/lugar-ruta.json') ? json('data/lugar-ruta.json') : null;
const kmTxt = (v) => (v < 30 ? (Math.round(v * 10) / 10).toFixed(1).replace('.', ',').replace(/,0$/, '') : String(Math.round(v)));
const tiempoTxt = (m) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ' ' + String(m % 60).padStart(2, '0') + ' min' : ''}` : `${m} min`);
const ABIERTA = 104;
const angDe = (tr) => { // ángulo de rotateY de una matriz 3D computada
  const m = /matrix3d\(([^)]+)\)/.exec(tr || '');
  if (!m) return /matrix\(1, 0, 0, 1/.test(tr || '') || tr === 'none' ? 0 : null;
  const v = m[1].split(',').map(Number);
  return Math.round(Math.atan2(-v[2], v[0]) * 180 / Math.PI * 10) / 10;
};

/* ================= 1. archivos (sin navegador) ================= */
if (toca(1)) {
  console.log('\n1. Archivos, textos, fotos y contrato');
  const htmls = fs.readdirSync(RAIZ).filter((f) => f.endsWith('.html') && !f.endsWith('.src.html'));
  comprobar(['index.html', '404.html', 'aviso-legal.html', 'privacidad.html', 'cookies.html', 'accesibilidad.html'].every((f) => htmls.includes(f)), 'están la página, el 404 y las cuatro legales');
  for (const f of htmls) {
    const s = leer(f);
    comprobar(/^<!DOCTYPE html>\s*<html lang="es">\s*<head>\s*<meta charset="utf-8">\s*<meta name="robots" content="noindex, nofollow">/.test(s), `${f}: charset lo primero, noindex, nofollow detrás y lang="es"`);
    const ids = [...s.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
    const rep = ids.filter((x, i) => ids.indexOf(x) !== i);
    comprobar(rep.length === 0 && !/<!--parte:/.test(s) && !/<!--[a-z0-9-]+-->/.test(s), `${f}: sin ids repetidos y con todas las partes puestas`, [...new Set(rep)].slice(0, 6));
  }
  comprobar(['.nojekyll', 'manifest.json', 'img/og.jpg', 'marca/favicon.svg', 'marca/favicon-32.png', 'marca/apple-touch-icon.png', 'marca/icono-512.png', 'marca/logo.png', 'marca/logo-blanco.png', 'css/fuentes.css'].every(existe), 'están .nojekyll, manifest, og, favicons, logos y la letra');
  const html = leer('index.html');
  const rutas = new Set();
  for (const m of html.matchAll(/(src|srcset|href)="([^"]+)"/g)) for (const parte of (/srcset/.test(m[1]) ? m[2].split(',') : [m[2]])) {
    const r = parte.trim().split(/\s+/)[0].split('?')[0];
    if (r && r !== './' && !/^(https?:|mailto:|tel:|#|data:)/.test(r)) rutas.add(r);
  }
  const faltan = [...rutas].filter((r) => !existe(r));
  comprobar(faltan.length === 0, `index.html: existen los ${rutas.size} archivos que enlaza`, faltan);
  const fuentesCss = leer('css/fuentes.css');
  comprobar([...fuentesCss.matchAll(/url\(\.\.\/(fuentes\/[^)]+)\)/g)].every((m) => existe(m[1])) && !/fonts\.(googleapis|gstatic)\.com/.test(html + fuentesCss), 'la letra va autoalojada (Sofia Sans): ninguna llamada a Google Fonts');
  // FOTOS: la regla dura del encargo
  const vetadas = /bueres|valle-caso|branagallones|ladines|ecomuseo|mumi|museo-madrena|P02_231|casa_amparo|candas|catedral|^er-/i;
  comprobar(FOT.every((f) => !vetadas.test(f.origen)), 'fotos: ninguna de las que DATOS dice que no (Bueres, valle, Brañagallones, museos, banco, otros clientes, copias de Escapada)');
  const faltanF = []; for (const f of FOT) for (const ww of f.anchos) for (const e of ['webp', 'jpg']) if (!existe(`img/fotos/${f.nombre}-${ww}.${e}`)) faltanF.push(`${f.nombre}-${ww}.${e}`);
  const anchosReales = FOT.filter((f) => !f.anchos.every((ww) => ww <= f.ancho) || f.anchos[f.anchos.length - 1] !== f.ancho);
  comprobar(faltanF.length === 0 && anchosReales.length === 0 && FOT.every((f) => f.ancho <= 1600), `las ${FOT.length} fotos existen en WebP y JPG a su ancho real (1600 como mucho) y a 800: ninguna ampliada en el fichero`, { faltanF: faltanF.slice(0, 4), anchosReales: anchosReales.map((f) => f.nombre) });
  comprobar(FOT.filter((f) => f.apto === 'riestra').every((f) => /^El-Sucu-/.test(f.origen)) && FOT.filter((f) => f.apto === 'sucu').every((f) => /^sucu-/.test(f.origen)) && FOT.filter((f) => f.apto === 'cascayu').every((f) => /^(cascayu|Portiella)-/.test(f.origen)), 'cada foto con su apartamento: las El-Sucu-* son de La Riestra (renombradas), las sucu-* de El Sucu y las cascayu-* de El Cascayu');
  const imgs = [...html.matchAll(/<img\b[^>]*>/g)].map((m) => m[0]).filter((t) => /img\/fotos\//.test(t));
  comprobar(imgs.length > 30 && imgs.every((t) => /--nat:\d+px/.test(t) && /\bwidth="\d+"/.test(t) && /\bheight="\d+"/.test(t)), `cada foto (${imgs.length}) lleva su ancho real en --nat y width/height: el CSS no la deja crecer`);
  comprobar(['cascayu', 'sucu', 'riestra'].every((id) => FOT.filter((f) => f.apto === id).length >= 8 && new Set(FOT.filter((f) => f.apto === id).map((f) => f.estancia)).size >= 4), 'cada apartamento tiene su galería por estancias (8 fotos o más, 4 estancias o más)');
  // TEXTOS
  const texto = textoDe(html);
  const alts = [...html.matchAll(/(?:alt|aria-label|title)="([^"]*)"/g)].map((m) => m[1]).join(' ');
  const cadenas = ['js/portada.js', 'js/rutas.js', 'js/reserva.js', 'js/main.js'].map((f) => leer(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')).join('');
  comprobar(!/[—–]/.test(texto + alts) && !/[—–]/.test(cadenas) && !/[—–]/.test(JSON.stringify(RU)), 'ni una raya (— ni –) en el texto, los alt, los módulos ni los datos de las rutas');
  comprobar(!/TODO|\[PENDIENTE\]/.test(texto) && !/lorem ipsum/i.test(texto), 'sin TODO ni texto de relleno');
  comprobar(/661 431 659/.test(texto) && /info@laportiella\.com/.test(texto) && /AR0543/.test(texto) && /Bueres, Caso/.test(texto), 'teléfono, correo, Bueres (Caso) y registro AR0543 de DATOS');
  comprobar(/\[titular por confirmar\]/.test(texto) && /\[titular por confirmar\]/.test(leer('aviso-legal.html')) && /\[titular por confirmar\]/.test(leer('privacidad.html')), 'el titular sale «[titular por confirmar]» en el pie, el aviso legal y la privacidad');
  comprobar(!/ES\d{2}[\s\d]{10,}|IBAN/i.test(html), 'sin el IBAN (su web lo publica; aquí, «se confirma con una señal del 30 %»)');
  comprobar(/4,5<\/span><span class="nota__de">de 5 en Escapada Rural/.test(html) && !/\b(4|cuatro) opiniones|\b(1|una)( sola| única)? (reseña|opinión)|la (primera|segunda) (reseña|opinión)/i.test(texto) && !/aggregateRating/.test(html), '[res] «Lo que dicen»: nota 4,5 de Escapada Rural, SIN recuento (ni «4 opiniones») y sin datos estructurados de nota');
  comprobar((html.match(/<li><blockquote>/g) || []).length === 3 && /Sabina, julio de 2020/.test(texto) && /Chema Pérez, septiembre de 2019/.test(texto), 'tres citas cortas con nombre y fecha (DATOS)');
  comprobar(!/menos de (1|una) hora/i.test(texto), 'no se dice «todo a menos de 1 hora» (OSRM: Oviedo 63 min, Gijón 67, aeropuerto 83)');
  comprobar(!/wa\.me|whatsapp/i.test(html), 'sin WhatsApp (no consta)');
  comprobar(!/significa|quiere decir/i.test(texto), 'ningún significado de los nombres asturianos (sin comprobar en la Academia de la Llingua)');
  comprobar((html.match(/<article class="apto /g) || []).length === 3 && ['cascayu', 'sucu', 'riestra'].every((id) => html.includes(`id="apto-${id}"`)), 'las tres fichas, una por apartamento');
  const fichaDe = (id) => html.slice(html.indexOf(`id="apto-${id}"`), html.indexOf('</article>', html.indexOf(`id="apto-${id}"`)));
  comprobar(D.apartamentos.every((a) => { const f = fichaDe(a.id); return new RegExp(`<dd class="cifra">${a.personas}</dd><dt>personas`).test(f) && new RegExp(`<dd class="cifra">${a.m2}</dd><dt>m²`).test(f) && new RegExp(`<dd class="cifra">${Math.min(...Object.values(a.precios).map((p) => p[0]))} €</dd>`).test(f) && f.includes(`data-reservar="${a.id}"`); }), 'cada ficha: personas, m², «desde» con su precio más bajo de su web y «Ver fechas»');
  comprobar(/altillo/i.test(fichaDe('riestra')) && /terraza/i.test(fichaDe('cascayu')) && /Dos baños/.test(fichaDe('sucu')), 'lo de cada uno: el altillo de La Riestra, el dormitorio con terraza de El Cascayu, los dos baños de El Sucu');
  comprobar(/<h1 class="portada__tit" id="t-portada">La Portiella<\/h1>/.test(html) && /Apartamentos rurales · Bueres · Parque Natural de Redes/.test(texto) && /<a class="btn btn--marca" href="#reservar">Reservar<\/a>/.test(html), 'portada: «La Portiella», «Apartamentos rurales · Bueres · Parque Natural de Redes» y «Reservar», en el HTML (se leen sin esperar a nada)');
  comprobar(/<b>Demostración:<\/b> así funcionaría su motor de reservas; no envía nada\./.test(html), 'el simulador va marcado con la frase del encargo');
  comprobar(html.includes(D.ebooking.replace(/&/g, '&amp;')) && /Reservar de verdad/.test(html), '«Reservar de verdad» con su eBooking real de casasrurales.net');
  comprobar(/te lavan|lavan y planchan/i.test(texto) && /Mascotas/.test(texto) && /Cuna/.test(texto) && /Por confirmar con la casa/.test(texto), '«Lo que va incluido»: la lavandería, y mascotas y cuna como «por confirmar»');
  comprobar(!/<iframe/.test(html), 'ningún iframe en el HTML (el mapa se crea al pedirlo)');
  comprobar(/1996/.test(texto) && /2001/.test(texto) && /Les Rapaines \(\s*2\.019\s*m en OpenStreetMap\)/.test(texto) && !/2\.002/.test(texto), 'Redes: Parque Natural 1996, Reserva de la Biosfera 2001 y Les Rapaines 2.019 m (OSM, como Lugar); NO el «La Rapaína 2.002 m» de su web, sin fuente');
  // la portiella: vector, en el HTML, abierta por defecto
  const portilla = html.slice(html.indexOf('<div class="portilla">'), html.indexOf('<div class="portilla">') + 200000);
  comprobar((portilla.match(/class="palo"/g) || []).length >= 9 && /class="tabla"/.test(portilla) && /class="riostra"/.test(portilla) && /class="tranca"/.test(portilla) && /class="fleje"/.test(portilla) && /poste--izq/.test(html) && /gozne/.test(html), 'la portilla en vector: nueve palos de castaño (cuatro caras cada uno), travesaños, riostra, tranca, flejes de las bisagras y los postes de piedra seca');
  comprobar(/--ang: 104deg;/.test(leer('css/portilla.css')) && /html\.mov \.escena:not\(\.escena--quieta\) \{ --ang: 0deg; --tranca: 0; \}/.test(leer('css/portilla.css')) && /h\.classList\.add\('mov'\)/.test(html), 'sin JS y con movimiento reducido, ABIERTA (CSS); cerrada solo con «mov» (JS y movimiento), puesta en el script bloqueante');
  // CONTRATO con Lugar 3D
  const scripts = [...html.matchAll(/<script src="(js\/[a-z]+\.js)[^"]*" defer><\/script>/g)].map((m) => m[1]);
  comprobar(scripts[0] === 'js/ahora.js' && scripts.includes('js/lugar.js') && scripts[scripts.length - 1] === 'js/main.js' && /<link rel="stylesheet" href="css\/lugar\.css/.test(html), 'contrato: ahora.js antes que los demás, lugar.js con defer, lugar.css en el head y main.js el último', scripts);
  comprobar(!/three(\.module)?(\.min)?\.js/.test(html), 'la Web no carga Three.js (lo carga Lugar)');
  comprobar(/<section class="lugar" id="lugar"[\s\S]*?<div data-modulo="lugar">\s*<div class="lugar__respaldo/.test(html), 'el hueco del 3D: <section id="lugar"> con <div data-modulo="lugar"> y el respaldo de la Web dentro');
  const base = leer('css/base.css');
  comprobar(['--fondo', '--superficie', '--texto', '--texto-suave', '--marca', '--acento', '--linea', '--letra-titular', '--letra-texto', '--letra-cifras'].every((v) => base.includes(v + ':')) && /#lugar, \.noche \{[^}]*--fondo:[^}]*--texto:[^}]*--texto-suave:/.test(base), 'variables comunes en base.css; redefinidas para fondo oscuro dentro de #lugar');
  comprobar(/C\.ahora = function/.test(leer('js/ahora.js')) && /get\('fecha'\)/.test(leer('js/ahora.js')) && /w\.Portiella = w\.Portiella/.test(leer('js/ahora.js')), 'js/ahora.js: Portiella.ahora() con ?fecha= y ?hora=');
  // RUTAS: solo OSRM, desde la casa de Lugar
  comprobar(/lugar-casa\.json/.test(RU.casa.fuente), 'rutas y sitios medidos desde la casa de data/lugar-casa.json (Catastro), no desde el GPS provisional', RU.casa.fuente);
  const diez = ['branagallones', 'calzada', 'taballon', 'isornu', 'vientu', 'arrudos', 'alba', 'castaneru', 'cuyargayos', 'vegabaxu'];
  comprobar(diez.every((id) => RU.rutas.find((r) => r.id === id)) && RU.rutas.filter((r) => diez.includes(r.id)).every((r) => r.coche && r.coche.minutos > 0), 'las diez rutas de su web, cada una con el coche de OSRM hasta su salida');
  comprobar(RU.rutas.filter((r) => r.comprobada && !r.puerta).every((r) => { const k = r.perfil.km, w_ = r.web_km; return r.modo === 'idavuelta' ? Math.abs(2 * k - w_) / w_ <= 0.1 : Math.abs(k - w_) / w_ <= 0.1; }), 'longitud y subida solo donde el trazado de OSM cuadra con su web (±10 %, o el doble si es de ida y vuelta)');
  comprobar(RU.rutas.filter((r) => !r.comprobada).every((r) => !r.perfil), 'las que no cuadran o no están en OSM no llevan longitud, subida ni perfil');
  const tabla = html.match(/<table class="tabla-datos rutas__tabla">[\s\S]*?<\/table>/)[0];
  comprobar(RU.rutas.every((r) => tabla.includes(`data-item="${r.id}"`)) && Object.entries(RU.sitios).filter(([, s]) => s.grupo !== 'llegar').every(([id]) => tabla.includes(`data-item="${id}"`)), 'sin JS, la tabla de rutas y sitios, con todas');
  comprobar(['oviedo', 'gijon', 'aeropuerto'].every((id) => texto.includes(tiempoTxt(RU.sitios[id].coche.minutos) + ' · ' + kmTxt(RU.sitios[id].coche.km) + ' km')), 'Cómo llegar: tiempos de OSRM desde Oviedo, Gijón y el aeropuerto');
  comprobar(/Desde Laviana/.test(texto) && /Desde Infiesto/.test(texto) && /Desde Riaño/.test(texto) && /Desde León/.test(texto), 'y sus indicaciones desde Laviana, Infiesto, Riaño y León');
  if (LR) {
    const car = LR.tramos.find((t) => t.nombre === 'carretera');
    comprobar(html.includes(`<span class="cifra">${kmTxt(car.hasta)} km</span>, <span class="cifra">${car.minutosCoche} min</span>`), `«Hasta Brañagallones»: los mismos km y minutos a Bezanes que el 3D (${kmTxt(car.hasta)} km, ${car.minutosCoche} min, de data/lugar-ruta.json)`);
  } else nota('aún no está data/lugar-ruta.json (Lugar 3D)');
  // la receta de borrado del mando (README), comprobada sobre copias en memoria
  const quitar = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); return i < 0 || j < 0 ? null : s.slice(0, i) + s.slice(j + b.length); };
  const cab = quitar(leer('partes/cabeza.html'), '// MANDO DE MAQUETA', '// fin del MANDO DE MAQUETA');
  const pie = quitar(leer('partes/pie.html'), '<!-- MANDO DE MAQUETA', '<!-- fin del MANDO DE MAQUETA -->');
  const mj = quitar(leer('js/main.js'), '/* ============ 11. MANDO DE MAQUETA', '/* fin del MANDO DE MAQUETA */');
  const css = quitar(leer('css/estilos.css'), '/* ============ MANDO DE MAQUETA', '/* fin del MANDO DE MAQUETA */');
  const restos = [cab, pie, mj, css].map((s, i) => (s === null ? 'falta un bloque en ' + i : /revision|#mando|data-densidad|q\.get\('densidad'\)/.test(s) ? 'queda rastro en ' + i : '')).filter(Boolean);
  comprobar(restos.length === 0 && existe('README.md') && /Receta de borrado/.test(leer('README.md')), 'receta de borrado del mando (README): tras quitar los cuatro bloques no queda rastro', restos);
  let pal = 0; try { execFileSync(process.execPath, [path.join(RAIZ, 'scripts/paleta.mjs')], { stdio: 'pipe' }); } catch (e) { pal = e.status; }
  comprobar(pal === 0, 'scripts/paleta.mjs: todas las parejas de color llegan (WCAG; el rojo de la fachada como texto y como fondo de botón, ajustado)');
}

/* ================= navegador ================= */
const necesitaNav = !SOLO.length || SOLO.some((n) => n > 1);
let browser = null;
const externas = [];
async function nueva(op = {}) {
  const ctxN = await browser.newContext({ viewport: op.viewport || { width: 1280, height: 800 }, deviceScaleFactor: 1, reducedMotion: op.movimiento ? 'no-preference' : 'reduce', hasTouch: !!op.touch, isMobile: !!op.movil, locale: 'es-ES', timezoneId: 'Europe/Madrid', javaScriptEnabled: op.sinJs ? false : true });
  if (!op.cookies) await ctxN.addInitScript(sinCookies);
  await ctxN.route('**/*', (route) => {
    const u = new URL(route.request().url());
    if (u.hostname === 'localhost') return route.continue();
    if (u.hostname === 'www.google.com') return route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>google falso</title><p>google falso</p>' });
    externas.push(u.href);
    return route.abort();
  });
  const page = await ctxN.newPage();
  const errores = [];
  page.on('pageerror', (e) => errores.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED|Failed to load resource/.test(m.text())) errores.push(m.text()); });
  page.on('response', (r) => { if (r.status() >= 400 && new URL(r.url()).hostname === 'localhost') errores.push('404 ' + r.url()); });
  page.errores = errores;
  return { ctx: ctxN, page };
}
const ir = async (page, url) => { await page.goto(url, { waitUntil: 'load' }); await page.waitForFunction(() => window.Portiella && window.Portiella.web); };
const montar = async (page, sec, mod) => { await page.evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'start' }), sec); await page.waitForFunction((m) => document.querySelector(`[data-modulo="${m}"][data-montado]`), mod, { timeout: 8000 }); await page.waitForTimeout(150); };
const sinDesborde = (page) => page.evaluate(() => { const ww = document.documentElement.clientWidth; const anchos = [...document.querySelectorAll('main *, footer *, header *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > ww + 1 || r.left < -1) && !e.closest('svg, .menu-movil, .galeria__tira, .tabla-caja, .escena, [data-modulo="lugar"]') && getComputedStyle(e).position !== 'fixed' && !e.classList.contains('vh'); }).slice(0, 4).map((e) => e.tagName + '.' + e.className); return { sw: document.documentElement.scrollWidth, w: ww, anchos }; });
// la regla dura: ninguna foto se ve por encima de su tamaño real (px CSS ≤ px de la foto)
const fotosGrandes = (page) => page.evaluate(() => [...document.querySelectorAll('img')].filter((i) => /img\/fotos\//.test(i.currentSrc || i.src) && i.getBoundingClientRect().width > 0).map((i) => { const r = i.getBoundingClientRect(); const nat = +getComputedStyle(i).getPropertyValue('--nat').replace('px', '') || i.width; const natAlto = +getComputedStyle(i).getPropertyValue('--nat-alto').replace('px', '') || i.height; const cubre = getComputedStyle(i).objectFit === 'cover'; const escala = cubre ? Math.max(r.width / nat, r.height / natAlto) : r.width / nat; return { n: (i.currentSrc || i.src).split('/').pop(), w: Math.round(r.width), h: Math.round(r.height), nat, escala: +escala.toFixed(3) }; }).filter((x) => x.escala > 1.001));
const angPortada = (page, sel = '.portada .portilla') => page.evaluate((s) => getComputedStyle(document.querySelector(s)).transform, sel).then(angDe);

if (necesitaNav) {
  browser = await chromium.launch({ args: ['--disable-3d-apis', '--disable-webgl'] });
  try {

/* ================= 2. portada quieta (movimiento reducido): abierta, la casa a la vista ================= */
if (toca(2)) {
  console.log('\n2. Portada con movimiento reducido, a cuatro tamaños');
  for (const [ww, h] of [[1280, 800], [1440, 900], [390, 844], [360, 640]]) {
    const { ctx, page } = await nueva({ viewport: { width: ww, height: h }, movil: ww < 500, touch: ww < 500 });
    await ir(page, PAG);
    await page.waitForFunction(() => document.querySelector('[data-modulo="portada"][data-montado]'));
    const r = await page.evaluate(() => {
      const t = document.querySelector('.portada__tit').getBoundingClientRect();
      const sub = document.querySelector('.portada__sub').getBoundingClientRect();
      const cta = document.querySelector('.portada__acc .btn').getBoundingClientRect();
      const esc = document.querySelector('.portada .escena').getBoundingClientRect();
      const hueco = document.querySelector('.portada .hueco').getBoundingClientRect();
      const foto = document.querySelector('.portada .hueco__foto:not([hidden])');
      return { tit: [Math.round(t.top), Math.round(t.bottom), Math.round(t.right)], sub: Math.round(sub.bottom), cta: Math.round(cta.bottom), vh: innerHeight, vw: innerWidth, esc: [Math.round(esc.left), Math.round(esc.top), Math.round(esc.width), Math.round(esc.bottom)], hueco: [Math.round(hueco.width), Math.round(hueco.height)],
        boton: document.querySelector('#abrir-portiella').hidden, mov: document.documentElement.classList.contains('mov'), foto: foto && foto.complete && foto.naturalWidth > 0, letra: getComputedStyle(document.querySelector('.portada__tit')).fontFamily, lineas: Math.round(t.height / parseFloat(getComputedStyle(document.querySelector('.portada__tit')).lineHeight)) };
    });
    const ang = await angPortada(page);
    comprobar(Math.abs(ang - ABIERTA) < 1 && r.boton && !r.mov, `${ww}×${h}: con movimiento reducido, la portilla ABIERTA y quieta (${ang}°) y sin botón`, { ang, r });
    comprobar(r.cta <= r.vh && r.sub <= r.vh && r.tit[0] >= 64, `${ww}×${h}: el nombre, la frase y «Reservar» caben en la primera pantalla, debajo de la cabecera`, r);
    comprobar(r.esc[3] <= r.vh + 2 || ww < 500, `${ww}×${h}: la escena entera (postes, hueco y losa) cabe en la primera pantalla en el ordenador (${r.esc.join(',')})`, r);
    comprobar(r.foto && r.hueco[0] > 200, `${ww}×${h}: la foto de la casa se ve en el hueco (${r.hueco.join('×')})`, r);
    comprobar(/Sofia Sans Extra Condensed/.test(r.letra) && r.lineas <= 2, `${ww}×${h}: el nombre en Sofia Sans Extra Condensed, en dos líneas como mucho`, r);
    const gr = await fotosGrandes(page);
    comprobar(gr.length === 0, `${ww}×${h}: la foto de la portada no se ve por encima de su tamaño (cubre el hueco sin ampliarse)`, gr);
    const des = await sinDesborde(page);
    comprobar(des.sw <= des.w && des.anchos.length === 0, `${ww}×${h}: sin desborde horizontal`, des);
    comprobar(page.errores.length === 0, `${ww}×${h}: sin errores en la consola ni 404`, page.errores);
    await ctx.close();
  }
  // foto de invierno: ?fecha= en enero (contenido, también quieto)
  const { ctx, page } = await nueva();
  await ir(page, PAG + '&fecha=2027-01-15');
  await page.waitForFunction(() => document.querySelector('[data-modulo="portada"][data-montado]'));
  await page.waitForTimeout(300);
  const inv = await page.evaluate(() => { const fi = document.querySelector('.hueco__foto--invierno'); return { vis: !fi.hidden, src: (fi.currentSrc || fi.src).split('/').pop(), alt: fi.alt, frase: !document.querySelector('#escena-invierno').hidden && document.querySelector('#escena-invierno').textContent, verano: document.querySelector('.hueco__foto:not(.hueco__foto--invierno)').hidden }; });
  comprobar(inv.vis && /portada-invierno/.test(inv.src) && inv.verano && /Foto de invierno/.test(inv.frase) && inv.alt.length > 20, 'en invierno (?fecha=2027-01-15) detrás se ve la casa nevada, con la frase «Foto de invierno…» (sin fingir el tiempo de hoy)', inv);
  await page.goto(PAG + '&fecha=2027-06-15'); await page.waitForFunction(() => document.querySelector('[data-modulo="portada"][data-montado]'));
  comprobar(await page.evaluate(() => document.querySelector('.hueco__foto--invierno').hidden && document.querySelector('#escena-invierno').hidden), 'en junio, la foto de siempre y sin frase');
  await ctx.close();
}

/* ================= 3. la casa y los apartamentos ================= */
if (toca(3)) {
  console.log('\n3. La casa, el alzado, los tres apartamentos, la galería y el visor');
  const { ctx, page } = await nueva();
  await ir(page, PAG);
  const casa = await page.evaluate(() => { const i = document.querySelector('.casa__foto img'); const r = i.getBoundingClientRect(); return { src: i.currentSrc.split('/').pop(), w: Math.round(r.width), top: Math.round(r.top + scrollY), portada: Math.round(document.querySelector('.portada').getBoundingClientRect().bottom + scrollY) }; });
  comprobar(/casa-terraza-1600/.test(casa.src) && casa.w >= 700 && casa.w <= 1600 && casa.top - casa.portada < 140, `«La casa»: la foto grande y nítida justo después de la portada, a ${casa.w} px (su tamaño: 1600), con margen`, casa);
  const alz = await page.evaluate(() => [...document.querySelectorAll('.alz__piso')].map((a) => ({ href: a.getAttribute('href'), lab: a.getAttribute('aria-label') })));
  comprobar(alz.length === 3 && alz.map((a) => a.href).sort().join() === '#apto-cascayu,#apto-riestra,#apto-sucu' && alz.every((a) => /personas/.test(a.lab)), 'el alzado: tres plantas, cada una un enlace a su ficha, con nombre y personas', alz);
  await page.click('.alz__piso--riestra'); await page.waitForTimeout(900);
  comprobar(await page.evaluate(() => Math.abs(document.querySelector('#apto-riestra').getBoundingClientRect().top - 64) < 30), 'tocar la planta de arriba lleva a La Riestra');
  comprobar(await page.evaluate(() => document.querySelector('.alz__piso--riestra').getAttribute('aria-current') === 'location'), 'y el alzado marca la planta del apartamento que se ve (también con movimiento reducido)');
  const ap = await page.evaluate(() => [...document.querySelectorAll('.apto')].map((a) => ({ id: a.dataset.apto, forma: a.className.replace('apto apto--', ''), cifras: [...a.querySelectorAll('.apto__cifras dd')].map((dd) => dd.textContent).join('|'), est: [...a.querySelectorAll('.galeria__ir')].map((b) => b.textContent.trim()) })));
  comprobar(new Set(ap.map((a) => a.forma)).size === 3, `tres composiciones distintas (${ap.map((a) => a.forma).join(', ')}): nunca tres tarjetas iguales`, ap);
  comprobar(ap.find((a) => a.id === 'cascayu').cifras === '4|56|1|1|75 €' && ap.find((a) => a.id === 'sucu').cifras === '6|56|2|2|75 €' && ap.find((a) => a.id === 'riestra').cifras === '8|62|2|1|80 €', 'cifras grandes de su web: personas, m², dormitorios, baños y desde cuánto la noche', ap.map((a) => a.cifras));
  comprobar(ap.every((a) => a.est.length >= 4) && ap.find((a) => a.id === 'riestra').est.some((e) => /Altillo/.test(e)), 'galería por estancias en los tres (índice con su número de fotos; La Riestra con su altillo)', ap.map((a) => a.est.join('/')));
  const g = await page.evaluate(async () => { const a = document.querySelector('#apto-sucu'); a.scrollIntoView(); const bs = [...a.querySelectorAll('.galeria__ir')]; bs[bs.length - 1].click(); await new Promise((r) => setTimeout(r, 300)); return { marcado: a.querySelector('.galeria__ir[aria-current="true"]').dataset.ir, ultimo: bs[bs.length - 1].dataset.ir, sl: a.querySelector('.galeria__tira').scrollLeft }; });
  comprobar(g.marcado === g.ultimo && g.sl > 0, 'el índice de estancias lleva la tira a esa estancia y la marca', g);
  // [11] el visor abre por NOMBRE cada miniatura, y nunca amplía
  const botones = await page.evaluate(() => [...document.querySelectorAll('[data-visor]')].map((b, i) => ({ i, n: b.dataset.visor })));
  const malos = [], grandes = [];
  for (const b of botones) {
    await page.evaluate((i) => { const x = document.querySelectorAll('[data-visor]')[i]; x.scrollIntoView({ block: 'center' }); x.click(); }, b.i);
    await page.waitForFunction(() => document.querySelector('#visor').open);
    const v = await page.evaluate(() => { const i = document.querySelector('#visor-img'); return { n: i.dataset.nombre, w: Math.round(i.getBoundingClientRect().width), nat: parseFloat(i.style.getPropertyValue('--nat')) }; });
    if (v.n !== b.n) malos.push([b.n, v.n]);
    if (v.w > v.nat + 1) grandes.push([b.n, v.w, v.nat]);
    await page.keyboard.press('Escape');
  }
  comprobar(malos.length === 0 && botones.length >= 35, `[11] el visor abre por NOMBRE: cada una de las ${botones.length} fotos abre su misma foto`, malos.slice(0, 3));
  comprobar(grandes.length === 0, 'el visor enseña cada foto a su tamaño o menor, nunca ampliada', grandes.slice(0, 3));
  const gr = await fotosGrandes(page);
  comprobar(gr.length === 0, '1280×800: ninguna foto de la página se ve por encima de su tamaño real', gr.slice(0, 4));
  comprobar(page.errores.length === 0, 'sin errores en la consola', page.errores);
  await ctx.close();
  const m = await nueva({ viewport: { width: 390, height: 844 }, movil: true, touch: true });
  await ir(m.page, PAG);
  await m.page.evaluate(async () => { for (let y = 0; y < document.documentElement.scrollHeight; y += 700) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 30)); } });
  const grM = await fotosGrandes(m.page);
  comprobar(grM.length === 0, '390×844: ninguna foto se ve por encima de su tamaño real', grM.slice(0, 4));
  const alzM = await m.page.evaluate(() => { const s = document.querySelector('.alzado svg').getBoundingClientRect(); const n = [...document.querySelectorAll('.alz__nombre')].map((t) => t.getBoundingClientRect()); return { svg: [Math.round(s.left), Math.round(s.right)], dentro: n.every((r) => r.left >= s.left - 2 && r.right <= s.right + 2), letra: Math.round(n[0].height) }; });
  comprobar(alzM.dentro && alzM.letra >= 13, 'en el móvil, los nombres del alzado caben dentro del dibujo y se leen', alzM);
  const des = await sinDesborde(m.page);
  comprobar(des.sw <= des.w && des.anchos.length === 0, '390×844: sin desborde horizontal en toda la página', des);
  comprobar(m.page.errores.length === 0, 'sin errores en la consola en el móvil', m.page.errores);
  await m.ctx.close();
}

/* ================= 4. el mapa y las cookies ================= */
if (toca(4)) {
  console.log('\n4. Mapa y aviso de cookies');
  const { ctx, page } = await nueva({ cookies: true });
  await ir(page, PAG);
  const ck0 = await page.evaluate(() => ({ vis: getComputedStyle(document.querySelector('#cookies')).display, iframes: document.querySelectorAll('iframe').length }));
  comprobar(ck0.vis === 'flex' && ck0.iframes === 0, 'en la primera visita sale el aviso de cookies y no hay ningún iframe', ck0);
  await page.click('#ck-si');
  const ck1 = await page.evaluate((k) => ({ vis: getComputedStyle(document.querySelector('#cookies')).display, v: localStorage.getItem(k) }), LLAVE);
  comprobar(ck1.vis === 'none' && ck1.v === 'si', '[4] «Entendido» lo cierra de verdad (display en :not([hidden])) y guarda la marca', ck1);
  await page.reload(); await page.waitForFunction(() => window.Portiella && window.Portiella.web);
  comprobar(await page.evaluate(() => getComputedStyle(document.querySelector('#cookies')).display) === 'none', 'al recargar ya no sale');
  await page.click('#abrir-cookies');
  comprobar(await page.evaluate(() => getComputedStyle(document.querySelector('#cookies')).display) === 'flex', '«Preferencias de cookies» vuelve a enseñarlo');
  await page.click('#ck-no');
  await page.evaluate(() => document.querySelector('#mapa').scrollIntoView());
  await page.click('#mapa-btn');
  const mp = await page.evaluate(() => { const f = document.querySelector('#mapa iframe'); return f && f.src; });
  comprobar(/google\.com\/maps\?q=Apartamentos%20rurales%20La%20Portiella.*output=embed/.test(mp || ''), 'el mapa de Google (sin clave) solo existe tras pulsar «Ver el mapa»', mp);
  comprobar(page.errores.length === 0, 'sin errores en la consola', page.errores);
  await ctx.close();
}

/* ================= 5. el hueco del 3D ================= */
if (toca(5)) {
  console.log('\n5. El hueco del 3D (sin pintar WebGL)');
  const { ctx, page } = await nueva();
  await ir(page, PAG);
  await page.evaluate(() => { document.querySelector('#lugar').scrollIntoView(); scrollBy(0, 120); });
  await page.waitForTimeout(400);
  const l = await page.evaluate(() => { const m = document.querySelector('#lugar [data-modulo="lugar"]'); const r = m.getBoundingClientRect(); return { alto: Math.round(r.height), respaldo: !!m.querySelector('.lugar__respaldo svg'), canvas: m.querySelectorAll('canvas').length, fondo: getComputedStyle(document.querySelector('#lugar')).backgroundColor, texto: getComputedStyle(document.querySelector('#lugar .lugar__frase')).color, tono: document.querySelector('#cab').dataset.tono }; });
  comprobar(l.alto > 60 && l.respaldo && l.canvas === 0, '#lugar: el contenedor existe y se ve el respaldo de la Web (el perfil), sin pintar WebGL', l);
  comprobar(l.fondo === 'rgb(19, 26, 21)' && l.texto === 'rgb(236, 239, 233)' && l.tono === 'noche', '#lugar es oscura: fondo de monte y texto claro (variables redefinidas); la cabecera se pone de noche encima', l);
  comprobar(page.errores.length === 0, 'sin errores en la consola', page.errores);
  await ctx.close();
}

/* ================= 6. rutas desde la portiella ================= */
if (toca(6)) {
  console.log('\n6. Rutas desde la portiella');
  const { ctx, page } = await nueva();
  await ir(page, PAG);
  await montar(page, '#rutas', 'rutas');
  const est = () => page.evaluate(() => window.Portiella.web.instDe('rutas').estado());
  const e0 = await est();
  const nItems = RU.rutas.length + Object.values(RU.sitios).filter((s) => s.grupo !== 'llegar').length;
  comprobar(e0.visibles.length === nItems && !(await page.evaluate(() => !!document.querySelector('.rutas table'))), `con JS, la lista con las ${RU.rutas.length} rutas y los sitios (${nItems}) en vez de la tabla`, e0);
  const espera = {
    andando: RU.rutas.filter((r) => r.a_pie).map((r) => r.id),
    menos20: [...RU.rutas.filter((r) => r.coche && r.coche.minutos < 20 && r.id !== 'vientu' && !(r.id === 'branagallones' && LR)).map((r) => r.id), ...(LR ? (LR.tramos[0].minutosCoche < 20 ? ['branagallones'] : []) : []), ...Object.entries(RU.sitios).filter(([, s]) => s.grupo !== 'llegar' && s.coche.minutos < 20).map(([id]) => id)],
  };
  for (const f of ['andando', 'menos20']) {
    const e = await page.evaluate((x) => window.Portiella.web.instDe('rutas').filtro(x), f);
    comprobar([...e.visibles].sort().join() === [...espera[f]].sort().join(), `«${f === 'andando' ? 'Salgo andando' : 'Menos de 20 min en coche'}»: ${e.visibles.join(', ')}`, { ve: e.visibles, espera: espera[f] });
  }
  const media = await page.evaluate(() => window.Portiella.web.instDe('rutas').filtro('media'));
  const dia = await page.evaluate(() => window.Portiella.web.instDe('rutas').filtro('dia'));
  comprobar(media.visibles.length > 0 && dia.visibles.length > 0 && !media.visibles.some((x) => dia.visibles.includes(x)) && !media.visibles.concat(dia.visibles).some((x) => ['calzada', 'isornu', 'castaneru', 'taballon', 'vientu', 'vegabaxu'].includes(x)), `«Media jornada» (${media.visibles.length}) y «Día entero» (${dia.visibles.length}) no se pisan y no meten rutas sin longitud comprobada`, { media, dia });
  await page.evaluate(() => window.Portiella.web.instDe('rutas').filtro('todas'));
  // cada ruta: su ficha con lo que toca
  const malos = [];
  for (const r of RU.rutas) {
    await page.click(`.ruta-it[data-item="${r.id}"]`);
    const f = await page.evaluate(() => ({ t: document.querySelector('.rutas__ficha').textContent, href: document.querySelector('.rutas__ficha a').href, perfil: !!document.querySelector('.ficha__perfil svg'), sel: document.querySelector('.ruta-it[aria-selected="true"]').dataset.item }));
    const ok = f.sel === r.id && /google\.com\/maps\/dir\/\?api=1&origin=43\.21024\d*,-5\.3502\d*/.test(f.href) && (r.comprobada ? f.perfil && /km/.test(f.t) : !f.perfil && /por confirmar/.test(f.t));
    const tiempo = r.a_pie ? tiempoTxt(r.a_pie.minutos) : r.id === 'vientu' || (r.id === 'branagallones' && LR) ? tiempoTxt(LR ? LR.tramos[0].minutosCoche : r.coche.minutos) : tiempoTxt(r.coche.minutos);
    if (!ok || !f.t.includes(tiempo)) malos.push([r.id, f.t.slice(0, 90), f.href.slice(0, 80)]);
  }
  comprobar(malos.length === 0, 'cada ruta: su ficha con el tiempo desde la casa (OSRM), longitud, subida y perfil solo si están comprobados («por confirmar» si no) y Google Maps desde la casa', malos.slice(0, 3));
  // teclado: flechas en la lista
  await page.focus('.ruta-it[aria-selected="true"]');
  const antes = (await est()).sel;
  await page.keyboard.press('ArrowDown');
  const desp = await est();
  comprobar(desp.sel !== antes && await page.evaluate(() => document.activeElement.getAttribute('aria-selected') === 'true'), 'teclado: las flechas recorren la lista y eligen (el foco va con la elegida)');
  comprobar(page.errores.length === 0, 'sin errores en la consola', page.errores);
  await ctx.close();
}

/* ================= 7. reservar: el simulador ================= */
if (toca(7)) {
  console.log('\n7. Reservar: el simulador marcado, sus tarifas y su motor real');
  const { ctx, page } = await nueva({ viewport: { width: 1280, height: 800 } });
  await ir(page, PAG + '&fecha=2026-10-01');
  await page.evaluate(() => document.querySelector('#apto-riestra').scrollIntoView());
  await page.click('#apto-riestra [data-reservar]');
  await page.waitForFunction(() => document.querySelector('[data-modulo="reserva"][data-montado]'));
  await page.waitForTimeout(500);
  const inst = () => page.evaluate(() => window.Portiella.web.instDe('reserva').estado());
  const e0 = await inst();
  comprobar(e0.apto === 'riestra', '«Ver fechas» de una ficha abre el simulador con ESE apartamento elegido', e0);
  // un hueco libre de n noches en un mes (los ocupados son de ejemplo y fijos)
  const hueco = (oc, anio, mes, n, desde = 1) => { const dd = (k) => `${anio}-${String(mes).padStart(2, '0')}-${String(k).padStart(2, '0')}`; for (let k = desde; k <= 31 - n; k++) if ([...Array(n).keys()].every((j) => !oc.has(dd(k + j)))) return [dd(k), dd(k + n)]; return null; };
  // temporada baja: octubre, 3 noches, 4 personas en La Riestra = 3 × 90
  const [a1, b1] = hueco(new Set(e0.ocupados), 2026, 10, 3, 2);
  await page.evaluate(() => window.Portiella.web.instDe('reserva').personas(4));
  const r1 = await page.evaluate(([a, b]) => window.Portiella.web.instDe('reserva').elegir(a, b), [a1, b1]);
  const t1 = await page.evaluate(() => ({ total: document.querySelector('.resumen__total b').textContent, senal: document.querySelector('.resumen__senal b').textContent, real: document.querySelector('#sim-real').href, mail: document.querySelector('#sim-correo').href }));
  comprobar(r1.salida === b1 && t1.total === '270 €' && t1.senal === '81 €', `baja: 3 noches en La Riestra para 4 (90 € la noche, su web) = 270 € y señal del 30 % = 81 € (${a1} a ${b1})`, { r1, t1 });
  comprobar(t1.real === D.ebooking && /^mailto:info@laportiella\.com\?subject=/.test(t1.mail) && decodeURIComponent(t1.mail).includes('4 personas'), '«Reservar de verdad» abre su eBooking real; «Pedirlo por correo», un correo con fechas y personas', t1);
  // temporada alta: agosto de 2027, 8 personas, 5 noches = 5 × 120
  await page.evaluate(() => window.Portiella.web.instDe('reserva').personas(8));
  const [a2, b2] = hueco(new Set((await inst()).ocupados), 2027, 8, 5, 1) || [];
  const r2 = await page.evaluate(([a, b]) => window.Portiella.web.instDe('reserva').elegir(a, b), [a2, b2]);
  const t2 = await page.evaluate(() => document.querySelector('.resumen__total b').textContent);
  comprobar(r2.salida === b2 && r2.alta === 5 && t2 === '600 €', `alta (agosto): 5 noches para 8 a 120 € = 600 € (${a2} a ${b2})`, { r2, t2 });
  const [a3] = hueco(new Set((await inst()).ocupados), 2027, 8, 3, 1) || [];
  const corta = await page.evaluate(([a]) => { const d = new Date(a + 'T00:00:00Z'); const b = new Date(d.getTime() + 3 * 864e5).toISOString().slice(0, 10); window.Portiella.web.instDe('reserva').elegir(a, b); return document.querySelector('.sim__aviso').textContent; }, [a3]);
  comprobar(/temporada alta la estancia mínima es de 5 noches/.test(corta), 'en alta, 3 noches no valen: mínimo de 5 (su web)', corta);
  const alta = await page.evaluate(() => { const r = window.Portiella.web.instDe('reserva'); return ['2026-12-24', '2027-01-06', '2027-03-25', '2027-07-15', '2027-09-14', '2027-09-15', '2027-02-10', '2026-12-07'].map((k) => [k, r.alta(k)]); });
  comprobar(alta.map((x) => !!x[1]).join() === 'true,true,true,true,true,false,false,true', 'temporada alta: Navidad, Semana Santa de 2027 (25 de marzo, Jueves Santo), 15 jul a 14 sep (noches) y el puente de diciembre; febrero, baja', alta);
  const sup = await page.evaluate(() => document.querySelector('.resumen__supuestos').textContent);
  comprobar(/Navidad/.test(sup) && /Semana Santa/.test(sup) && /puentes/.test(sup) && /mínima de 2 noches en temporada baja/.test(sup), 'los supuestos (fechas de Navidad, Semana Santa y puentes; mínimo en baja) van marcados', sup);
  await page.click('.sim__apto input[value="cascayu"]', { force: true });
  await page.evaluate(() => window.Portiella.web.instDe('reserva').personas(4));
  comprobar(await page.evaluate(() => document.querySelector('[data-personas="1"]').disabled), 'en El Cascayu (4 personas como máximo) no se pueden pedir más de 4');
  const dis = await page.evaluate(() => { const o = document.querySelector('.dia.es-ocupado'); return o && o.getAttribute('aria-disabled'); });
  comprobar(dis === 'true', 'los días ocupados (de ejemplo) no se pueden elegir y lo dicen en su etiqueta');
  comprobar(page.errores.length === 0, 'sin errores en la consola', page.errores);
  await ctx.close();
}

/* ================= 8. móvil: menú, barra del navegador ================= */
if (toca(8)) {
  console.log('\n8. Móvil: menú y la barra del navegador [3] [10]');
  const { ctx, page } = await nueva({ viewport: { width: 390, height: 844 }, movil: true, touch: true });
  await ir(page, PAG);
  await page.evaluate(() => scrollTo(0, 1600)); await page.waitForTimeout(100);
  await page.click('#menu-btn');
  const m1 = await page.evaluate(() => ({ vis: getComputedStyle(document.querySelector('.menu-movil')).visibility, exp: document.querySelector('#menu-btn').getAttribute('aria-expanded'), h: Math.round(document.querySelector('.menu-movil').getBoundingClientRect().height) }));
  comprobar(m1.vis === 'visible' && m1.exp === 'true' && m1.h >= 800, '[3] el menú se abre a toda altura, con aria-expanded', m1);
  await page.click('#menu-btn');
  comprobar(await page.evaluate(() => document.querySelector('#menu-btn').getAttribute('aria-expanded')) === 'false', 'y el mismo botón lo cierra (queda por encima de la cortina del menú)');
  await page.click('#menu-btn'); await page.click('.menu-movil a[href="#rutas"]'); await page.waitForTimeout(500);
  comprobar(await page.evaluate(() => !document.body.classList.contains('menu') && Math.abs(document.querySelector('#rutas').getBoundingClientRect().top - 72) < 40), 'un enlace del menú lo cierra y lleva a su sección');
  await page.evaluate(() => { window.__res = 0; document.addEventListener('portiella:resize', () => window.__res++); });
  for (let i = 0; i < 6; i++) { await page.setViewportSize({ width: 390, height: i % 2 ? 844 : 788 }); await page.waitForTimeout(260); }
  comprobar(await page.evaluate(() => window.__res) === 0, '[10] la barra del navegador (cambia solo el alto) no rehace nada: 0 avisos de resize');
  await page.setViewportSize({ width: 844, height: 390 }); await page.waitForTimeout(400);
  comprobar(await page.evaluate(() => window.__res) > 0, 'girar el móvil sí avisa (resize de verdad)');
  comprobar(page.errores.length === 0, 'sin errores en la consola', page.errores);
  await ctx.close();
}

/* ================= 9. sin JS, legales y 404 ================= */
if (toca(9)) {
  console.log('\n9. Sin JS, legales y 404');
  const { ctx, page } = await nueva({ sinJs: true });
  await page.goto(PAG, { waitUntil: 'load' });
  const ang = await angPortada(page);
  const r = await page.evaluate(() => ({ boton: !!document.querySelector('#abrir-portiella[hidden]'), foto: document.querySelector('.portada .hueco__foto').complete, tabla: document.querySelectorAll('.rutas__tabla tbody tr').length, tarifas: document.querySelectorAll('.sim__respaldo tbody tr').length, pieAng: getComputedStyle(document.querySelector('.escena--pie .portilla')).transform, sombra: getComputedStyle(document.querySelector('.portada .sombra__abierta')).display }));
  comprobar(Math.abs(ang - ABIERTA) < 1 && r.boton && r.foto && r.sombra !== 'none', `sin JS: la portilla abierta (${ang}°) con su sombra de abierta, la casa a la vista y sin el botón (que no haría nada)`, { ang, r });
  comprobar(r.tabla === RU.rutas.length + Object.values(RU.sitios).filter((s) => s.grupo !== 'llegar').length && r.tarifas === 3, 'sin JS: las rutas son una tabla y reservar, la tabla de tarifas', r);
  comprobar(angDe(r.pieAng) === 0, 'sin JS: la portilla del pie, cerrada', r.pieAng);
  await ctx.close();
  const { ctx: c2, page: p2 } = await nueva();
  for (const f of ['aviso-legal', 'privacidad', 'cookies', 'accesibilidad', '404']) {
    await p2.goto(BASE + f + '.html', { waitUntil: 'load' });
    const t = await p2.evaluate(() => ({ h1: document.querySelector('h1').textContent, sw: document.documentElement.scrollWidth, w: innerWidth }));
    comprobar(t.h1.length > 4 && t.sw <= t.w, `${f}.html: carga, con su título («${t.h1}») y sin desborde`);
  }
  comprobar(/portiella-cookies/.test(leer('cookies.html')) && /portiella-cookies/.test(leer('privacidad.html')), 'cookies y privacidad dicen lo único que se guarda (portiella-cookies)');
  comprobar(p2.errores.length === 0, 'sin errores en las legales y el 404', p2.errores);
  await c2.close();
}

/* ================= 10. foco, mando de maqueta y densidades ================= */
if (toca(10)) {
  console.log('\n10. Foco del teclado y el mando de maqueta (dos densidades)');
  const { ctx, page } = await nueva();
  await ir(page, PAG);
  await page.keyboard.press('Tab'); await page.keyboard.press('Tab');
  const f = await page.evaluate(() => { const e = document.activeElement; const cs = getComputedStyle(e); return { el: e.className || e.tagName, outline: cs.outlineStyle, ancho: cs.outlineWidth, sombra: cs.boxShadow }; });
  comprobar(f.outline === 'solid' && parseFloat(f.ancho) >= 2 && /0px 11px 0px 0px/.test(f.sombra), 'el foco tiene la forma del motivo: un marco recto con un travesaño debajo, como la portilla', f);
  comprobar(await page.evaluate(() => getComputedStyle(document.querySelector('#mando')).display === 'none'), 'sin ?revision el mando no existe para el cliente');
  await ctx.close();
  const rev = await nueva({ cookies: true });
  await ir(rev.page, PAG + '&revision');
  comprobar(await rev.page.evaluate(() => document.querySelector('#mando').hidden), 'con ?revision, el mando se aparta mientras está el aviso de cookies');
  await rev.page.click('#ck-si');
  comprobar(await rev.page.evaluate(() => !document.querySelector('#mando').hidden && getComputedStyle(document.querySelector('#mando')).display === 'flex'), 'y aparece al cerrarlo');
  await montar(rev.page, '#rutas', 'rutas');
  const antes = await rev.page.evaluate(() => ({ mini: getComputedStyle(document.querySelector('.mini')).display }));
  await rev.page.click('#mando button[data-densidad="sobria"]'); await rev.page.waitForTimeout(400);
  await rev.page.waitForFunction(() => document.querySelector('[data-modulo="rutas"][data-montado]'));
  const so = await rev.page.evaluate(() => ({ cl: document.documentElement.classList.contains('densidad-sobria'), url: location.search, vistazo: document.querySelector('.vistazo').getBoundingClientRect().height, filas: document.querySelectorAll('.vistazo tbody tr').length, mini: getComputedStyle(document.querySelector('.mini')).display, min: getComputedStyle(document.querySelector('.ruta-it__min')).display, sw: document.documentElement.scrollWidth, w: innerWidth }));
  comprobar(antes.mini !== 'none' && so.cl && /densidad=sobria/.test(so.url) && so.mini === 'none' && so.min !== 'none' && so.vistazo > 150 && so.filas === 3 && so.sw <= so.w, 'Sobria: las portillas pequeñas de las rutas se cambian por los minutos en grande y AÑADE «Los tres, de un vistazo»', so);
  await rev.page.click('#mando button[data-densidad="portilla"]'); await rev.page.waitForTimeout(300);
  comprobar(await rev.page.evaluate(() => !document.documentElement.classList.contains('densidad-sobria') && getComputedStyle(document.querySelector('.vistazo')).display === 'none'), 'y se puede volver a «Portilla»');
  comprobar(rev.page.errores.length === 0, 'sin errores en la consola', rev.page.errores);
  await rev.ctx.close();
}

/* ================= 11. rendimiento: móvil de gama media ================= */
if (toca(11)) {
  console.log('\n11. Rendimiento (412×915, CPU ×4, 4G lenta, con movimiento)');
  const pf = await nueva({ viewport: { width: 412, height: 915 }, movil: true, touch: true, movimiento: true });
  const cdp = await pf.ctx.newCDPSession(pf.page);
  await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await pf.page.addInitScript(() => { window.__lcp = 0; window.__lt = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) { window.__lcp = e.startTime; window.__lcpEl = (e.element && (e.element.tagName + '.' + e.element.className)) || ''; } }).observe({ type: 'largest-contentful-paint', buffered: true }); new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt.push(Math.round(e.duration)); }).observe({ type: 'longtask', buffered: true }); });
  await pf.page.goto(PAG, { waitUntil: 'load' });
  await pf.page.waitForFunction(() => window.Portiella && window.Portiella.web);
  await pf.page.waitForTimeout(2000);
  const r = await pf.page.evaluate(() => ({ lcp: Math.round(window.__lcp), el: window.__lcpEl, lt: window.__lt, cls: +performance.getEntriesByType('layout-shift').reduce((s2, e) => s2 + (e.hadRecentInput ? 0 : e.value), 0).toFixed(3) }));
  comprobar(r.lcp > 0 && r.lcp < 2500 && r.cls < 0.1, `LCP ${(r.lcp / 1000).toFixed(2)} s en móvil estrangulado (${r.el}); tareas largas: ${r.lt.join(', ') || 'ninguna'} ms; CLS ${r.cls}`, r);
  // coste de la portilla por fotograma mientras gira con el scroll, con la CPU ×4
  const ms = await pf.page.evaluate(async () => { const t = []; for (let y = 0; y < 460; y += 20) { const a = performance.now(); scrollTo(0, y); await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res))); t.push(performance.now() - a); } t.sort((a, b) => a - b); return { mediana: +t[t.length >> 1].toFixed(1), p90: +t[Math.floor(t.length * 0.9)].toFixed(1) }; });
  nota(`la portilla girando con el scroll, CPU ×4: mediana ${ms.mediana} ms y p90 ${ms.p90} ms por paso (dos fotogramas)`);
  comprobar(pf.page.errores.length === 0, 'sin errores con la red y la CPU estranguladas', pf.page.errores);
  await pf.ctx.close();
}

/* ================= 12. con movimiento (una vez, al final): la portilla ================= */
if (toca(12)) {
  console.log('\n12. Con movimiento: la portilla al bajar, al empujarla (ratón, teclado y dedo), el pie y la recarga [12]');
  const { ctx: c, page } = await nueva({ movimiento: true });
  await ir(page, PAG + '&fecha=2027-06-15');
  await page.waitForFunction(() => document.querySelector('[data-modulo="portada"][data-montado]'));
  const est = () => page.evaluate(() => window.Portiella.web.instDe('portada').estado());
  const e0 = await est();
  const ang0 = await angPortada(page);
  comprobar(e0.ang === 0 && e0.tranca === 0 && ang0 === 0 && await page.evaluate(() => !document.querySelector('#abrir-portiella').hidden), 'con movimiento: cerrada desde el primer fotograma, con la tranca puesta, y el botón «Abrir la portiella»', { e0, ang0 });
  // al bajar se abre (la rueda, no scrollTo)
  for (let i = 0; i < 6; i++) { await page.mouse.wheel(0, 120); await page.waitForTimeout(60); }
  await page.waitForTimeout(900);
  const e1 = await est();
  comprobar(e1.ang > 40 && e1.tranca === 1, `al bajar, gira sobre su bisagra (${e1.ang}°) y antes se quita la tranca`, e1);
  // los palos se ven de canto: el canto de la izquierda de un palo tiene área en pantalla
  const canto = await page.evaluate(() => { const c = document.querySelector('.portada .palo:nth-child(5) .c-izq').getBoundingClientRect(); const fr = document.querySelector('.portada .palo:nth-child(5) .c-frente').getBoundingClientRect(); return { canto: Math.round(c.width), frente: Math.round(fr.width) }; });
  comprobar(canto.canto >= 3, `con la portilla girada, los palos se ven de canto (${canto.canto} px de canto, ${canto.frente} de cara)`, canto);
  const sombra = await page.evaluate(() => document.querySelector('.portada .sombra__viva path').getAttribute('d').length);
  comprobar(sombra > 200, 'la sombra en la losa se recalcula mientras gira');
  await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(1600);
  comprobar((await est()).ang < 1, 'al volver arriba, se cierra');
  await page.waitForTimeout(1400);
  comprobar((await est()).tranca === 0, 'y la tranca vuelve a su agujero');
  // empujarla con el ratón: a medias vuelve; pasada la mitad se queda abierta
  const caja = await page.evaluate(() => { const r = document.querySelector('.portada .hueco').getBoundingClientRect(); return { x: r.left + r.width * 0.3, y: r.top + r.height * 0.7, w: r.width }; });
  await page.mouse.move(caja.x, caja.y); await page.mouse.down();
  for (let i = 1; i <= 6; i++) { await page.mouse.move(caja.x + i * 14, caja.y, { steps: 2 }); await page.waitForTimeout(30); }
  const medio = await est();
  await page.waitForTimeout(250);
  await page.mouse.up(); await page.waitForTimeout(150);
  const tras = await est();
  await page.waitForTimeout(2600);
  const fin = await est();
  comprobar(medio.arrastre && medio.ang > 8 && tras.ang > 2 && fin.ang < 1, `empujada a medias (${medio.ang}°) y soltada, vuelve despacio (${tras.ang}° al soltar, ${fin.ang}° después)`, { medio, tras, fin });
  await page.waitForTimeout(1400);
  await page.mouse.move(caja.x, caja.y); await page.mouse.down();
  for (let i = 1; i <= 12; i++) { await page.mouse.move(caja.x + i * caja.w * 0.07, caja.y, { steps: 2 }); await page.waitForTimeout(20); }
  await page.mouse.up(); await page.waitForTimeout(1800);
  const ab = await est();
  comprobar(ab.manual === 104 && ab.ang > 95 && await page.evaluate(() => document.querySelector('#abrir-portiella').textContent.trim()) === 'Cerrar la portiella', `pasada la mitad, se queda abierta (${ab.ang}°) y el botón dice «Cerrar la portiella»`, ab);
  // teclado: el botón la cierra y la abre (Espacio e Intro)
  await page.focus('#abrir-portiella'); await page.keyboard.press('Space'); await page.waitForTimeout(2600);
  const k1 = await est();
  await page.keyboard.press('Enter'); await page.waitForTimeout(1600);
  const k2 = await est();
  comprobar(k1.ang < 1 && k2.ang > 95 && await page.evaluate(() => document.querySelector('#abrir-portiella').getAttribute('aria-expanded')) === 'true', `teclado: Espacio la cierra (${k1.ang}°), Intro la abre (${k2.ang}°)`, { k1, k2 });
  await page.keyboard.press('Enter'); await page.waitForTimeout(2600);
  // el pie: se cierra al llegar
  const alto = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < alto; y += 900) { await page.mouse.wheel(0, 900); await page.waitForTimeout(70); }
  await page.evaluate(() => document.querySelector('.escena--pie').scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(2600);
  const pie = await page.evaluate(() => { const i = window.Portiella.web.instDe('cierre'); return i && i.estado(); });
  comprobar(pie && pie.hecho && pie.cerrada, 'el pie: la misma portilla se cierra al llegar y se le pone la tranca (el objeto se completa)', pie);
  comprobar(await page.evaluate(() => document.querySelectorAll('[data-modulo][data-montado]').length >= 4), 'bajando con la rueda, los módulos se van montando al acercarse');
  comprobar(page.errores.length === 0, 'sin errores en la consola con movimiento', page.errores);
  await page.reload({ waitUntil: 'load' }); await page.waitForFunction(() => window.Portiella && window.Portiella.web); await page.waitForTimeout(300);
  comprobar(await page.evaluate(() => scrollY) === 0 && (await est()).ang === 0, '[12] recargar a media página entra arriba (scrollY 0) y con la portilla cerrada');
  await c.close();
  // dedo de verdad (CDP) en el móvil: arrastrar en horizontal la abre; en vertical, la página baja
  const mv = await nueva({ viewport: { width: 390, height: 844 }, movil: true, touch: true, movimiento: true });
  await ir(mv.page, PAG + '&fecha=2027-06-15');
  await mv.page.waitForFunction(() => document.querySelector('[data-modulo="portada"][data-montado]'));
  const cdp = await mv.ctx.newCDPSession(mv.page);
  const toque = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  const estM = () => mv.page.evaluate(() => window.Portiella.web.instDe('portada').estado());
  const h = await mv.page.evaluate(() => { const r = document.querySelector('.portada .hueco').getBoundingClientRect(); return { x: r.left + r.width * 0.25, y: r.top + r.height * 0.75, w: r.width, bottom: r.bottom, vh: innerHeight }; });
  comprobar(h.bottom < h.vh, `390×844: la portilla está en la primera pantalla (hueco hasta ${Math.round(h.bottom)} px)`, h);
  await toque('touchStart', h.x, h.y);
  for (let i = 1; i <= 10; i++) { await toque('touchMove', h.x + i * h.w * 0.08, h.y + 1); await mv.page.waitForTimeout(16); }
  const enDedo = await estM();
  await toque('touchEnd'); await mv.page.waitForTimeout(1800);
  const trasDedo = await estM();
  comprobar(enDedo.arrastre && enDedo.ang > 30 && trasDedo.ang > 95, `dedo: arrastrar en horizontal la empuja (${enDedo.ang}° bajo el dedo) y, pasada la mitad, se queda abierta (${trasDedo.ang}°)`, { enDedo, trasDedo });
  const y0 = await mv.page.evaluate(() => scrollY);
  await toque('touchStart', h.x, h.y);
  for (let i = 1; i <= 10; i++) { await toque('touchMove', h.x + 1, h.y - i * 28); await mv.page.waitForTimeout(16); }
  await toque('touchEnd'); await mv.page.waitForTimeout(700);
  const y1 = await mv.page.evaluate(() => scrollY);
  comprobar(y1 > y0 + 80, `y arrastrar en vertical sobre la portilla sigue bajando la página (${Math.round(y1 - y0)} px): touch-action pan-y`, [y0, y1]);
  const desM = await sinDesborde(mv.page);
  comprobar(desM.sw <= desM.w, 'con la portilla abierta (sale por la derecha), la página no se ensancha', desM);
  comprobar(mv.page.errores.length === 0, 'sin errores en la consola en el móvil con movimiento', mv.page.errores);
  await mv.ctx.close();
}

  } finally { await browser.close(); }
}
servidor.close();
const terceros = [...new Set(externas.map((u) => new URL(u).hostname))];
if (necesitaNav) comprobar(terceros.length === 0, 'la página no pide nada a terceros por su cuenta (letra, iconos y datos van con la web)', terceros);
console.log(`\n${nOk} bien, ${fallos.length} mal`);
if (fallos.length) { console.log('\nFALLAN:'); fallos.forEach((f) => console.log('  - ' + f)); }
process.exitCode = fallos.length ? 1 : 0;
