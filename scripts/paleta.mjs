// Contraste de las parejas de color de css/base.css (y las fijas de css/estilos.css): WCAG 2 para el mínimo y APCA
// como segunda mirada (el rojo de la fachada como texto o fondo de botón se ajusta hasta su contraste).
// Receta de ../lagos-de-saliencia-web.   node scripts/paleta.mjs → sale con 1 si algo no llega
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const css = fs.readFileSync(path.join(RAIZ, 'css/base.css'), 'utf8');
function bloque(selector) {
  const i = css.indexOf(selector + ' {');
  if (i < 0) throw new Error('falta ' + selector);
  const v = {};
  for (const m of css.slice(css.indexOf('{', i) + 1, css.indexOf('\n}', i)).matchAll(/--([\w-]+):\s*(#[0-9A-Fa-f]{6})/g)) v[m[1]] = m[2];
  return v;
}
const canal = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const lum = (hex) => { const c = canal(hex).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
export const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
export function apca(texto, fondo) {
  const Y = (hex) => { const [r, g, b] = canal(hex).map((x) => x ** 2.4); let y = 0.2126729 * r + 0.7151522 * g + 0.072175 * b; return y < 0.022 ? y + (0.022 - y) ** 1.414 : y; };
  const t = Y(texto), f = Y(fondo);
  if (Math.abs(f - t) < 0.0005) return 0;
  const lc = f > t ? (f ** 0.56 - t ** 0.57) * 1.14 : (f ** 0.65 - t ** 0.62) * 1.14;
  return Math.abs(lc) < 0.1 ? 0 : (lc > 0 ? lc - 0.027 : lc + 0.027) * 100;
}
const R = bloque(':root'), N = { ...R, ...bloque('#lugar, .noche') };
const filas = [];
const par = (v, a, b, min, que, donde) => filas.push([donde, '--' + a, '--' + b, v[a], v[b], min, que]);
const fijo = (ca, cb, min, que) => filas.push(['fijo', ca, cb, ca, cb, min, que]);
for (const f of ['fondo', 'fondo-2', 'superficie']) {
  par(R, 'texto', f, 7, 'texto', 'piedra'); par(R, 'texto-suave', f, 4.5, 'texto secundario', 'piedra'); par(R, 'acento-texto', f, 4.5, 'enlaces y rojo como texto', 'piedra'); par(R, 'foco', f, 3, 'foco', 'piedra');
}
par(R, 'sobre-marca', 'marca', 4.5, 'botón «Reservar» (texto blanco sobre el rojo de la fachada)', 'piedra');
par(R, 'sobre-marca', 'marca-fuerte', 4.5, 'botón al pasar', 'piedra');
par(R, 'fondo', 'texto', 7, 'aviso de cookies, filtros pulsados', 'piedra');
par(R, 'marca', 'fondo', 3, 'el rojo como superficie (filetes, chimeneas, iconos) contra la piedra', 'piedra');
for (const f of ['fondo', 'fondo-2', 'superficie']) { par(N, 'texto', f, 7, 'texto', 'monte'); par(N, 'texto-suave', f, 4.5, 'secundario', 'monte'); par(N, 'acento-texto', f, 4.5, 'enlaces', 'monte'); par(N, 'foco', f, 3, 'foco', 'monte'); }
par(N, 'sobre-marca', 'marca', 4.5, 'botón «Reservar» del pie', 'monte');
fijo('#4A1F22', '#F3E3E3', 7, 'aviso «Demostración» y avisos legales');
fijo('#FBF9F5', R.madera, 4.5, '«Te lavan la ropa» sobre la madera');
fijo('#4A524C', '#C8CBC4', 4.5, 'día ocupado (rayado, el tono oscuro de la raya)');
fijo('#747A74', R.fondo, 3, 'día que ya pasó (desactivado; 3:1 como poco)');
fijo('#FFFFFF', R.marca, 4.5, 'día elegido en el calendario');
fijo(R.texto, '#EFD3D4', 7, 'días dentro de tu estancia');
fijo('#F0A1A4', R.texto, 4.5, 'enlace del aviso de cookies');
fijo('#ECEFE9', '#0E120F', 7, 'visor');
fijo('#B3BCB4', '#0E120F', 4.5, 'pie de foto del visor');
fijo(R.texto, '#D3D6CF', 7, 'botón del mapa');
let mal = 0;
for (const [donde, a, b, ca, cb, min, que] of filas) {
  if (!ca || !cb) { console.log(`  falta ${a} o ${b}`); mal++; continue; }
  const c = contraste(ca, cb), ok = c >= min; if (!ok) mal++;
  console.log(`  ${ok ? 'ok ' : 'MAL'} ${c.toFixed(2).padStart(6)} ≥ ${String(min).padEnd(3)} ${donde.padEnd(7)} ${a} sobre ${b}  (${que})  APCA Lc ${apca(ca, cb).toFixed(0)}`);
}
console.log(mal ? `\n${mal} parejas por debajo` : '\nTodas las parejas llegan a su mínimo');
process.exitCode = mal ? 1 : 0;
