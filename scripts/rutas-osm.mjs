// «Rutas desde la portiella»: el TRAZADO de cada ruta (OSM), dónde empieza y cuánto se tarda en coche desde la casa (OSRM).
//   node scripts/rutas-osm.mjs   → ref/raw/rutas-geo.json (lo lee scripts/rutas-perfil.py, que pone el perfil del MDT)
// - Las diez rutas de su web (ref/DATOS-PORTIELLA.md). Siete están en OpenStreetMap como relación de senderismo con su
//   código (buscadas con scripts/rutas-buscar.mjs, 2026-11-27); se fijan aquí por su id. Las otras tres (Calzada Romana
//   PR.AS-122, Collada de Isornu PR.AS-120 y Castañeru de Montes SL.AS-112) NO están en OSM: de esas solo se da el coche
//   hasta el pueblo donde empiezan, y longitud y desnivel quedan por confirmar.
// - La casa: data/lugar-casa.json (Lugar 3D, comprobada sobre el Catastro). Si no existe, el GPS de Turismo Asturias
//   (PROVISIONAL: cae a 1,4 km de la casa).
// - Los ways de cada relación se encadenan en orden (dándoles la vuelta si hace falta); el inicio es el extremo más cercano
//   al pueblo de salida que da su web.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { overpass, ruta, dormir, hav } from './distancias-util.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
let CASA = { lat: 43.2051085, lon: -5.3342423, fuente: 'GPS de Turismo Asturias (PROVISIONAL, sin comprobar)', provisional: true };
try {
  const L = JSON.parse(fs.readFileSync(path.join(RAIZ, 'data/lugar-casa.json'), 'utf8'));
  if (Number.isFinite(L.lat) && Number.isFinite(L.lon)) CASA = { lat: L.lat, lon: L.lon, cota: L.cota, fuente: 'data/lugar-casa.json (Lugar 3D: Catastro)' };
} catch (e) { /* aún no está */ }

// inicio: el pueblo de salida (OSM, place=*) que da su web
const RUTAS = [
  { id: 'branagallones', ref: 'PR.AS-66', nombre: 'Brañagallones', rel: 3037068, inicio: 'node/84581577', web_km: 20.4 },
  { id: 'calzada', ref: 'PR.AS-122', nombre: 'Calzada Romana', rel: null, inicio: 'node/84763126', web_km: 11 },
  { id: 'taballon', ref: 'PR.AS-60', nombre: "Cascada'l Taballón", rel: 5315981, inicio: 'node/84582113', web_km: 9 },
  { id: 'isornu', ref: 'PR.AS-120', nombre: 'Collada de Isornu', rel: null, inicio: 'node/2666394583', web_km: 15 },
  { id: 'vientu', ref: 'PR.AS-66.1', nombre: "Peña'l Vientu", rel: 6431031, inicio: 'node/2014218139', web_km: 13.2 },
  { id: 'arrudos', ref: 'PR.AS-61', nombre: 'Los Arrudos', rel: 6411157, inicio: 'node/2826110109', web_km: 22.9 },
  { id: 'alba', ref: 'PR.AS-62', nombre: 'Ruta del Alba', rel: 4729268, inicio: 'node/2666394583', web_km: 14 },
  { id: 'castaneru', ref: 'SL.AS-112', nombre: 'Castañeru de Montes', rel: null, inicio: 'node/84763126', web_km: 6.5 },
  { id: 'cuyargayos', ref: 'PR.AS-63', nombre: 'Cuyargayos', rel: 6431819, inicio: null, web_km: 13.9 },
  { id: 'vegabaxu', ref: 'PR.AS-65.1', nombre: 'Pendones-Vega Baxu', rel: 6431676, inicio: 'node/2125162274', web_km: 13 },
  // NO están en su web: son las dos rutas de OSM que pasan a menos de 1,5 km de la casa (consulta «cerca», abajo). Salen
  // andando desde la puerta: se mide a pie (OSRM a pie) hasta el punto del trazado más cercano a la casa.
  { id: 'canandi', ref: 'PR.AS-125', nombre: 'Ruta de Cañandi', rel: 6540070, puerta: true },
  { id: 'sellon', ref: 'GR-102', nombre: 'Camino Real del Sellón', rel: 19757808, puerta: true },
];
const r5 = (v) => Math.round(v * 1e5) / 1e5;

// pueblos de salida
const ids = [...new Set(RUTAS.map((r) => r.inicio).filter(Boolean).map((s) => s.split('/')[1]))];
const P = await overpass(`[out:json][timeout:60];node(id:${ids.join(',')});out;`);
const pueblo = new Map(P.elements.map((e) => [`node/${e.id}`, { lat: e.lat, lon: e.lon, nombre: e.tags['name:es'] || e.tags.name }]));

// las relaciones con su geometría
const rels = RUTAS.filter((r) => r.rel).map((r) => r.rel);
const G = await overpass(`[out:json][timeout:180];relation(id:${rels.join(',')});out geom;`, { timeout: 200000 });
const porRel = new Map(G.elements.map((e) => [e.id, e]));

// cerca de la casa: ¿pasa alguna ruta de senderismo a menos de 1,5 km?
const C = await overpass(`[out:json][timeout:90];way(around:1500,${CASA.lat},${CASA.lon})->.w;rel(bw.w)["route"~"hiking|foot"];out tags;`);
const cerca = C.elements.map((e) => ({ id: e.id, ref: e.tags.ref, name: e.tags.name }));
console.log('rutas a menos de 1,5 km de la casa:', cerca);

function encadenar(rel) {
  const ws = rel.members.filter((m) => m.type === 'way' && m.geometry && !/^(stop|platform)/.test(m.role || '')).map((m) => m.geometry.map((p) => [p.lon, p.lat]));
  if (!ws.length) return { linea: [], saltos: [] };
  const d = (a, b) => hav({ lat: a[1], lon: a[0] }, { lat: b[1], lon: b[0] });
  let linea = ws[0].slice();
  if (ws[1]) { const s = ws[1]; const m0 = Math.min(d(linea[0], s[0]), d(linea[0], s[s.length - 1])), m1 = Math.min(d(linea[linea.length - 1], s[0]), d(linea[linea.length - 1], s[s.length - 1])); if (m0 < m1) linea.reverse(); }
  const saltos = [];
  for (const w of ws.slice(1)) {
    const fin = linea[linea.length - 1];
    const a = d(fin, w[0]), b = d(fin, w[w.length - 1]);
    const seg = a <= b ? w : w.slice().reverse();
    const gap = Math.min(a, b);
    if (gap > 30) saltos.push(Math.round(gap));
    linea = linea.concat(seg.slice(gap < 1 ? 1 : 0));
  }
  return { linea, saltos };
}
const largo = (l) => { let s = 0; for (let i = 1; i < l.length; i++) s += hav({ lat: l[i - 1][1], lon: l[i - 1][0] }, { lat: l[i][1], lon: l[i][0] }); return s; };

const salida = { fecha: new Date().toISOString().slice(0, 10), casa: CASA, cerca, fuente: 'Trazados: © colaboradores de OpenStreetMap (ODbL). Coche: OSRM (router.project-osrm.org).', rutas: [] };
for (const r of RUTAS) {
  const o = { ...r };
  const rel = r.rel && porRel.get(r.rel);
  if (rel) {
    const { linea, saltos } = encadenar(rel);
    o.osm = `relation/${r.rel}`; o.osm_ref = rel.tags.ref; o.osm_nombre = rel.tags.name; o.osm_distance = rel.tags.distance || null; o.osm_roundtrip = rel.tags.roundtrip || null;
    o.osm_from = rel.tags.from || null; o.osm_to = rel.tags.to || null; o.osm_ways = rel.members.filter((m) => m.type === 'way').length;
    let l = linea;
    const pu = r.inicio && pueblo.get(r.inicio);
    if (pu) { const a = hav(pu, { lat: l[0][1], lon: l[0][0] }), b = hav(pu, { lat: l[l.length - 1][1], lon: l[l.length - 1][0] }); if (b < a) l = l.slice().reverse(); o.inicio_a_pueblo_m = Math.round(Math.min(a, b)); }
    o.saltos_m = saltos;
    o.km_osm = +(largo(l) / 1000).toFixed(2);
    o.circular = hav({ lat: l[0][1], lon: l[0][0] }, { lat: l[l.length - 1][1], lon: l[l.length - 1][0] }) < 300;
    o.linea = l.map(([lo, la]) => [r5(lo), r5(la)]);
    o.salida = { lat: r5(l[0][1]), lon: r5(l[0][0]) };
    o.fin = { lat: r5(l[l.length - 1][1]), lon: r5(l[l.length - 1][0]) };
    if (r.puerta) {
      // el punto del trazado más cercano a la casa, y a pie hasta él
      let mejor = null;
      l.forEach(([lo, la], i) => { const dd = hav(CASA, { lat: la, lon: lo }); if (!mejor || dd < mejor.d) mejor = { d: dd, i, lat: la, lon: lo }; });
      o.cerca = { lat: r5(mejor.lat), lon: r5(mejor.lon), recta_m: Math.round(mejor.d), km_en_trazado: +(largo(l.slice(0, mejor.i + 1)) / 1000).toFixed(2) };
      try {
        const j = await ruta(CASA, mejor, 'pie');
        o.a_pie = { km: +(j.routes[0].distance / 1000).toFixed(2), minutos: Math.max(1, Math.round(j.routes[0].duration / 60)), snap_destino_m: Math.round(j.waypoints[1].distance) };
      } catch (e) { o.a_pie_error = e.message; }
      await dormir(1200);
      o.salida = null;
    }
  } else if (r.inicio) {
    const pu = pueblo.get(r.inicio);
    o.salida = { lat: r5(pu.lat), lon: r5(pu.lon), soloPueblo: true };
  }
  if (r.inicio && pueblo.get(r.inicio)) o.pueblo = pueblo.get(r.inicio).nombre;
  if (o.salida) {
    try {
      const j = await ruta(CASA, o.salida, 'coche');
      const ro = j.routes[0];
      o.coche = { km: +(ro.distance / 1000).toFixed(2), minutos: Math.max(1, Math.round(ro.duration / 60)), snap_destino_m: Math.round(j.waypoints[1].distance), snap_origen_m: Math.round(j.waypoints[0].distance) };
      o.recta_km = +(hav(CASA, o.salida) / 1000).toFixed(2);
    } catch (e) { o.error = e.message; }
    await dormir(1200);
  }
  salida.rutas.push(o);
  console.log(r.id.padEnd(14), r.ref.padEnd(11), (o.osm_nombre || '-').slice(0, 34).padEnd(34), 'osm', o.km_osm ?? '-', 'km', o.circular ? 'circular' : '', 'web', r.web_km, '| dist', o.osm_distance || '-', '| from', o.osm_from || '-', 'to', o.osm_to || '-', '| ini-pueblo', o.inicio_a_pueblo_m ?? '-', 'm | saltos', (o.saltos_m || []).join(','), '| ini', o.salida ? `${o.salida.lat},${o.salida.lon}` : '-', 'fin', o.fin ? `${o.fin.lat},${o.fin.lon}` : '-', '| coche', o.coche ? `${o.coche.km} km ${o.coche.minutos} min snap ${o.coche.snap_destino_m}` : o.error, r.puerta ? JSON.stringify({ cerca: o.cerca, a_pie: o.a_pie }) : '');
}
fs.writeFileSync(path.join(RAIZ, 'ref/raw/rutas-geo.json'), JSON.stringify(salida));
console.log('→ ref/raw/rutas-geo.json · casa:', CASA.fuente);
