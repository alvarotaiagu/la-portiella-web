// La portiella: la geometría de la portilla de castaño y sus dibujos en SVG (vector, generados aquí, siempre iguales).
// La usan construir.mjs (el HTML de la portada, el pie y el 404) y, como JSON en la página, js/portada.js (la sombra y
// la luz de cada cara mientras gira).
//
// Unidades: la portilla mide 1000 de ancho (el hueco entre los dos postes) y 640 de alto hasta el suelo. Los postes,
// 110 de ancho cada uno: la escena entera mide 1220 (= 100cqw en el CSS). La bisagra está en el poste de la DERECHA
// (u = 1110 en la escena) y la portilla se abre HACIA QUIEN MIRA (rotateY positivo): al abrirse, sus palos se ven de
// canto y se salen por la derecha.
//
// La luz: sol alto por la izquierda y un poco por detrás (contraluz suave), así que la sombra cae a la derecha y hacia
// quien mira, sobre la losa del suelo.

export const G = { ancho: 1000, alto: 640, poste: 110, escena: 1220, grosor: 26, abierta: 104 };
export const LUZ = (() => { const v = [-0.45, 1, -0.32]; const n = Math.hypot(...v); return v.map((x) => x / n); })();
// sombra: por cada unidad de altura, cuánto se corre en el suelo (u a la derecha, v hacia quien mira)
export const SOMBRA = { u: 0.45, v: 0.32 };

function azar(semilla) { let s = semilla >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

// ---------- los palos: tablas de castaño rajadas, de anchos y alturas distintos, con la cabeza gastada
export function palos() {
  const r = azar(11);
  const lista = [];
  const anchos = [66, 60, 72, 58, 68, 63, 70, 61, 66];
  const huecos = anchos.length - 1;
  const total = anchos.reduce((a, b) => a + b, 0);
  const libre = 1000 - 28 - total; // márgenes de 14 a cada lado
  let x = 14;
  anchos.forEach((w, i) => {
    const arriba = 34 + Math.round(r() * 30);
    const forma = ['pico', 'sesgo', 'roma', 'sesgo2'][Math.floor(r() * 4)];
    lista.push({ i, x, w, arriba, abajo: 612, forma, tono: Math.round(r() * 100) / 100, semilla: 100 + i * 17 });
    x += w + libre / huecos + (i % 2 ? -3 : 3) * (i < huecos ? 1 : 0);
  });
  // que el último acabe justo en el margen
  const ult = lista[lista.length - 1]; ult.x = 1000 - 14 - ult.w;
  return lista;
}
export const TRAVESANOS = [{ y: 132, h: 50 }, { y: 452, h: 50 }];
export const RIOSTRA = { x1: 958, y1: 452, x2: 52, y2: 182, w: 46 };
export const TRANCA = { y: 296, h: 34, x: -64, w: 230 };

// ---------- texturas
const VETA = ['#4F4235', '#5A4B3D', '#463A2F'];
const MADERA = ['#7E6D5C', '#8B7A66', '#736252', '#857360'];
function tonoMadera(t) { return MADERA[Math.floor(t * MADERA.length) % MADERA.length]; }

// silueta de la cabeza del palo (en coordenadas locales: 0..w, 0..alto del palo)
function cabeza(forma, w) {
  if (forma === 'pico') return `M0 14 L${w * 0.5} 0 L${w} 12`;
  if (forma === 'sesgo') return `M0 4 L${w} 16`;
  if (forma === 'sesgo2') return `M0 18 Q${w * 0.6} 2 ${w} 6`;
  return `M0 10 Q${w * 0.5} -4 ${w} 10`;
}

// la cara de delante de un palo: base con su degradado, la veta (líneas que ondulan), un nudo o dos, la humedad del pie
// y el canto más oscuro. viewBox en unidades reales (w × alto del palo).
export function svgPalo(p, cara = 'frente') {
  const r = azar(p.semilla + (cara === 'detras' ? 7 : 0));
  const w = p.w, h = p.abajo - p.arriba;
  const id = `pl${p.i}${cara[0]}`;
  const base = tonoMadera(p.tono + (cara === 'detras' ? 0.3 : 0));
  const top = cabeza(p.forma, w);
  const contorno = `${top} L${w} ${h} L0 ${h} Z`;
  let vetas = '';
  const n = 5 + Math.floor(r() * 3);
  for (let k = 0; k < n; k++) {
    let x = 5 + (k + 0.5) * (w - 10) / n + (r() - 0.5) * 4;
    let d = `M${x.toFixed(1)} ${h}`;
    for (let y = h; y > 8; y -= 120) { x += (r() - 0.5) * 4; d += ` Q${(x + (r() - 0.5) * 6).toFixed(0)} ${(y - 60).toFixed(0)} ${x.toFixed(1)} ${Math.max(6, y - 120).toFixed(0)}`; }
    vetas += `<path d="${d}" stroke="${VETA[k % 3]}" stroke-width="${(0.8 + r() * 1.3).toFixed(1)}" opacity="${(0.35 + r() * 0.35).toFixed(2)}" fill="none"/>`;
  }
  let nudos = '';
  const nn = r() < 0.6 ? 1 : 2;
  for (let k = 0; k < nn; k++) {
    const cx = 12 + r() * (w - 24), cy = 80 + r() * (h - 180), rx = 3 + r() * 4, ry = rx * (1.6 + r());
    nudos += `<ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(0)}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" fill="#3E3329" opacity=".75"/><ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(0)}" rx="${(rx * 1.9).toFixed(1)}" ry="${(ry * 1.7).toFixed(1)}" fill="none" stroke="#4A3D31" stroke-width="1" opacity=".5"/>`;
  }
  // grietas en la cabeza (la madera vieja se abre por arriba)
  const grieta = `<path d="M${(w * (0.3 + r() * 0.4)).toFixed(1)} 10 l${((r() - 0.5) * 4).toFixed(1)} ${(30 + r() * 50).toFixed(0)}" stroke="#2F271F" stroke-width="1.6" opacity=".7"/>`;
  return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true" focusable="false"><defs><linearGradient id="${id}g" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".22"/><stop offset=".18" stop-color="#fff" stop-opacity=".06"/><stop offset=".7" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".26"/></linearGradient><linearGradient id="${id}p" x1="0" y1="0" x2="0" y2="1"><stop offset=".72" stop-color="#3B3A2A" stop-opacity="0"/><stop offset="1" stop-color="#3B3A2A" stop-opacity=".55"/></linearGradient><clipPath id="${id}c"><path d="${contorno}"/></clipPath></defs><g clip-path="url(#${id}c)"><rect width="${w}" height="${h}" fill="${base}"/>${vetas}${nudos}${grieta}<rect width="${w}" height="${h}" fill="url(#${id}g)"/><rect width="${w}" height="${h}" fill="url(#${id}p)"/></g><path d="${top}" fill="none" stroke="#3A3027" stroke-width="1.4" opacity=".6"/></svg>`;
}
// el canto de un palo (la madera vista de lado: más oscura, veta apretada)
export function svgCanto(p) {
  const r = azar(p.semilla + 3);
  const h = p.abajo - p.arriba;
  let v = '';
  for (let k = 0; k < 3; k++) { const x = 5 + k * 8 + (r() - 0.5) * 2; v += `<path d="M${x.toFixed(1)} ${h} L${(x + (r() - 0.5) * 3).toFixed(1)} 12" stroke="#3F342A" stroke-width="1" opacity=".5"/>`; }
  return `<svg viewBox="0 0 ${G.grosor} ${h}" preserveAspectRatio="none" aria-hidden="true" focusable="false"><rect width="${G.grosor}" height="${h}" fill="#5E4F41"/>${v}<rect y="${h * 0.75}" width="${G.grosor}" height="${h * 0.25}" fill="#33301F" opacity=".35"/></svg>`;
}
// una tabla horizontal (travesaño o tranca): veta a lo largo, cantos oscuros
export function svgTabla(w, h, semilla, tono = '#7A6957') {
  const r = azar(semilla);
  let v = '';
  for (let k = 0; k < 4; k++) { const y = 6 + k * (h - 12) / 3 + (r() - 0.5) * 3; let d = `M0 ${y.toFixed(1)}`; for (let x = 0; x < w; x += 120) d += ` Q${(x + 60).toFixed(0)} ${(y + (r() - 0.5) * 4).toFixed(1)} ${(x + 120).toFixed(0)} ${(y + (r() - 0.5) * 2).toFixed(1)}`; v += `<path d="${d}" stroke="#4E4134" stroke-width="${(0.8 + r()).toFixed(1)}" opacity=".45" fill="none"/>`; }
  return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true" focusable="false"><rect width="${w}" height="${h}" fill="${tono}"/>${v}<rect width="${w}" height="3" fill="#A8977F" opacity=".5"/><rect y="${h - 4}" width="${w}" height="4" fill="#2E261F" opacity=".55"/></svg>`;
}
// el fleje de hierro de una bisagra, con sus clavos y algo de óxido
export function svgFleje(w, h) {
  const clavos = [0.12, 0.38, 0.64].map((f) => `<circle cx="${(w * f).toFixed(0)}" cy="${h / 2}" r="${h * 0.22}" fill="#1F1C19"/><circle cx="${(w * f - 1).toFixed(0)}" cy="${h / 2 - 1}" r="${h * 0.09}" fill="#6B625A"/>`).join('');
  return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d="M0 ${h * 0.2} L${w - h} ${h * 0.08} Q${w} ${h * 0.05} ${w} ${h * 0.5} Q${w} ${h * 0.95} ${w - h} ${h * 0.92} L0 ${h * 0.8} Q-${h * 0.4} ${h / 2} 0 ${h * 0.2}Z" fill="#2B2825"/><path d="M${w * 0.2} ${h * 0.3} h${w * 0.15}" stroke="#7A4A2A" stroke-width="2" opacity=".55"/><path d="M${w * 0.55} ${h * 0.7} h${w * 0.12}" stroke="#7A4A2A" stroke-width="2" opacity=".45"/>${clavos}</svg>`;
}

// ---------- el poste de piedra seca (piedras irregulares sin argamasa, en hiladas, con una losa de remate)
export function svgPoste(lado, alto, semilla) {
  const r = azar(semilla);
  const w = G.poste;
  const grises = ['#8E918B', '#7C7F79', '#A2A49D', '#6E716B', '#94968E', '#858880'];
  let piedras = '';
  let y = 40;
  while (y < alto) {
    const hh = 34 + r() * 30;
    let x = -6 + r() * 10;
    while (x < w) {
      const ww = 34 + r() * 46;
      const j = () => (r() - 0.5) * 5;
      const x2 = Math.min(x + ww, w + 8), y2 = Math.min(y + hh, alto);
      piedras += `<path d="M${(x + 2 + j()).toFixed(1)} ${(y + 2 + j()).toFixed(1)} L${(x2 - 2 + j()).toFixed(1)} ${(y + 1 + j()).toFixed(1)} L${(x2 - 1 + j()).toFixed(1)} ${(y2 - 2 + j()).toFixed(1)} L${(x + 1 + j()).toFixed(1)} ${(y2 - 1 + j()).toFixed(1)}Z" fill="${grises[Math.floor(r() * grises.length)]}"/>`;
      if (r() < 0.35) piedras += `<path d="M${(x + 6).toFixed(1)} ${(y + 5).toFixed(1)} l${(ww * 0.4).toFixed(1)} -1" stroke="#C9CAC3" stroke-width="2" opacity=".35"/>`;
      if (r() < 0.18) piedras += `<ellipse cx="${(x + ww * 0.5).toFixed(1)}" cy="${(y + hh * 0.8).toFixed(1)}" rx="${(ww * 0.25).toFixed(1)}" ry="4" fill="#5E6B3F" opacity=".45"/>`;
      x += ww;
    }
    y += hh;
  }
  // la cara de dentro del hueco, en sombra (se ve por la perspectiva)
  const dentro = lado === 'izq' ? `<rect x="${w - 10}" y="40" width="10" height="${alto - 40}" fill="#000" opacity=".28"/>` : `<rect x="0" y="40" width="10" height="${alto - 40}" fill="#000" opacity=".22"/>`;
  const losa = `<path d="M-6 44 L-2 24 L${w * 0.4} 18 L${w + 4} 22 L${w + 8} 42 Z" fill="#6E716B"/><path d="M-2 24 L${w * 0.4} 18 L${w + 4} 22 L${w + 2} 26 L-1 28Z" fill="#B9BBB3"/>`;
  return `<svg viewBox="0 0 ${w} ${alto}" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false"><rect y="40" width="${w}" height="${alto - 40}" fill="#2F312D"/>${piedras}${dentro}${losa}</svg>`;
}

// ---------- la losa del suelo, vista en perspectiva (juntas que se van hacia el punto de fuga)
export function svgSuelo(semilla, pref = '') {
  const r = azar(semilla);
  const W = G.escena, H = 200;
  let juntas = '';
  for (let k = -4; k <= 16; k++) {
    const xf = k * 90 + (r() - 0.5) * 30;
    const xn = 610 + (xf - 610) * 2.6;
    juntas += `<path d="M${xf.toFixed(0)} 0 L${xn.toFixed(0)} ${H}" stroke="#7F827B" stroke-width="1.4" opacity=".55"/>`;
  }
  let y = 18;
  let paso = 22;
  while (y < H) { juntas += `<path d="M0 ${y.toFixed(0)} H${W}" stroke="#878A83" stroke-width="1.2" opacity=".45"/>`; paso *= 1.45; y += paso; }
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true" focusable="false"><defs><linearGradient id="${pref}suelo-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9C9F98"/><stop offset="1" stop-color="#B7B9B2"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#${pref}suelo-g)"/>${juntas}<rect width="${W}" height="6" fill="#4A4D47" opacity=".35"/></svg>`;
}

// ---------- la sombra en el suelo para un ángulo (grados). Coordenadas del plano del suelo: u a lo ancho de la escena,
// v hacia quien mira (0 = la línea de la portilla). Una sola <path> (unión de los palos y las tablas): no se oscurece
// donde se pisan.
export function sombra(ang, lista = palos()) {
  const t = (ang * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t);
  const bis = G.poste + G.ancho;
  const P = (x, alt) => { const d = G.ancho - x; return [bis - d * c + alt * SOMBRA.u, d * s + alt * SOMBRA.v]; };
  const quad = (x1, x2, a0, a1) => { const q = [P(x1, a0), P(x2, a0), P(x2, a1), P(x1, a1)]; return 'M' + q.map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L') + 'Z'; };
  const alt = (y) => G.alto - y;
  let d = '';
  for (const p of lista) d += quad(p.x, p.x + p.w, alt(p.abajo), alt(p.arriba + 10));
  for (const tr of TRAVESANOS) d += quad(0, G.ancho, alt(tr.y + tr.h), alt(tr.y));
  return d;
}
// luz de cada cara para un ángulo: 0 = a plena luz, más = más oscura (opacidad de la capa negra)
export function luces(ang) {
  const t = (ang * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t);
  const n = { frente: [s, 0, c], detras: [-s, 0, -c], izq: [-c, 0, s], der: [c, 0, -s] };
  const o = {};
  for (const [k, v] of Object.entries(n)) {
    const dot = Math.max(0, v[0] * LUZ[0] + v[1] * LUZ[1] + v[2] * LUZ[2]);
    o[k] = +(Math.min(0.62, Math.max(0, 1 - (0.7 + 0.42 * dot)))).toFixed(3);
  }
  o.izq = Math.min(0.62, o.izq + 0.08); o.der = Math.min(0.62, o.der + 0.12);
  return o;
}

// ---------- el sprite: cada dibujo una sola vez (<symbol>), y las caras y las escenas lo usan con <use>
const sim = (id, svg) => svg.replace(/^<svg ([^>]*?)aria-hidden="true" focusable="false">/, (m, at) => `<symbol id="${id}" ${at.trim()}>`).replace(/<\/svg>$/, '</symbol>');
export function sprite(lista = palos()) {
  let s = '';
  for (const p of lista) s += sim(`pt-palo-${p.i}`, svgPalo(p, 'frente'));
  s += sim('pt-canto', svgCanto(lista[0]));
  TRAVESANOS.forEach((t, i) => { s += sim(`pt-tabla-${i}`, svgTabla(1000, t.h, 40 + i)); });
  s += sim('pt-riostra', svgTabla(Math.round(Math.hypot(RIOSTRA.x1 - RIOSTRA.x2, RIOSTRA.y1 - RIOSTRA.y2)), RIOSTRA.w, 61, '#76654F'));
  s += sim('pt-tranca', svgTabla(TRANCA.w, TRANCA.h, 77, '#6F5D49'));
  s += sim('pt-fleje', svgFleje(330, 26));
  s += sim('pt-poste-izq', svgPoste('izq', 1400, 21));
  s += sim('pt-poste-der', svgPoste('der', 1400, 34));
  s += sim('pt-suelo', svgSuelo(5));
  return `<svg class="sprite" width="0" height="0" aria-hidden="true" focusable="false" style="position:absolute">${s}</svg>`;
}
export const usar = (id) => `<svg aria-hidden="true" focusable="false"><use href="#${id}" width="100%" height="100%"/></svg>`;
