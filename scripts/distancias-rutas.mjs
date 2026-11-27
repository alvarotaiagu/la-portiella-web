// Los SITIOS de visita y «Cómo llegar»: kilómetros y minutos REALES por carretera desde la casa. Nada a ojo.
//   node scripts/distancias-rutas.mjs   → ref/raw/sitios.json (lo junta scripts/rutas-perfil.py en data/rutas.json)
// - En coche: OSRM (router.project-osrm.org, perfil coche), User-Agent genérico. Datos © colaboradores de OpenStreetMap.
// - Los sitios se buscaron en OSM por nombre (2026-11-27) y se fijan aquí por su id; el script vuelve a pedir sus
//   coordenadas y su nombre a Overpass (con espejos). Son los que nombra su web (DATOS): museos cercanos y lejanos.
// - El Museo de la Madreña: su web lo pone en Pendones; en OSM hay «Museo de La Madreña» en Pendones (el que se usa) y
//   «Museo de la Madera y de la Madreña» cerca de Campo de Caso (a PENDIENTES: cuál es).
// - La casa: data/lugar-casa.json (Lugar 3D, comprobada sobre el Catastro) si ya existe; si no, el GPS de Turismo
//   Asturias, PROVISIONAL (cae a 1,4 km).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { overpass, ruta, dormir, hav } from './distancias-util.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
let CASA = { lat: 43.2051085, lon: -5.3342423, fuente: 'GPS de Turismo Asturias (PROVISIONAL, sin comprobar)', provisional: true };
try {
  const L = JSON.parse(fs.readFileSync(path.join(RAIZ, 'data/lugar-casa.json'), 'utf8'));
  if (Number.isFinite(L.lat) && Number.isFinite(L.lon)) CASA = { lat: L.lat, lon: L.lon, fuente: 'data/lugar-casa.json (Lugar 3D: Catastro)' };
} catch (e) { /* aún no está */ }

// grupo: visita (cerca, para una mañana o una tarde), lejos (para un día), llegar (solo «Cómo llegar»)
const SITIOS = [
  { id: 'centro', nombre: 'Centro de Interpretación del Parque Natural de Redes', tipo: 'Información del parque, en Campo de Caso', grupo: 'visita', osm: 'way/715094089' },
  { id: 'madrena', nombre: 'Museo de la Madreña', tipo: 'Museo, en Pendones', grupo: 'visita', osm: 'way/377976201' },
  { id: 'mumi', nombre: 'MUMI, Museo de la Minería', tipo: 'Museo, en El Entrego', grupo: 'visita', osm: 'way/204100668' },
  { id: 'samuno', nombre: 'Ecomuseo Minero Valle de Samuño', tipo: 'Tren minero y pozo, en Langreo', grupo: 'visita', osm: 'way/275333541' },
  { id: 'siderurgia', nombre: 'Museo de la Siderurgia (MUSI)', tipo: 'Museo, en La Felguera', grupo: 'visita', osm: 'way/255096447' },
  { id: 'oviedo', nombre: 'Oviedo', tipo: 'Ciudad', grupo: 'lejos', osm: 'node/493395619' },
  { id: 'gijon', nombre: 'Gijón', tipo: 'Ciudad y playa', grupo: 'lejos', osm: 'node/529391484' },
  { id: 'aviles', nombre: 'Avilés', tipo: 'Ciudad', grupo: 'lejos', osm: 'node/26517895' },
  { id: 'aeropuerto', nombre: 'Aeropuerto de Asturias', tipo: 'Aeropuerto', grupo: 'lejos', osm: 'way/35951935' },
  { id: 'covadonga', nombre: 'Covadonga', tipo: 'La basílica y la Santa Cueva', grupo: 'lejos', osm: 'way/94842350' },
  { id: 'ribadesella', nombre: 'Ribadesella', tipo: 'Villa y playa', grupo: 'lejos', osm: 'node/29847633' },
  { id: 'llanes', nombre: 'Llanes', tipo: 'Villa y playa', grupo: 'lejos', osm: 'node/30157832' },
  { id: 'laviana', nombre: 'Pola de Laviana', tipo: 'Por la AS-17', grupo: 'llegar', osm: 'node/31514811' },
  { id: 'infiesto', nombre: 'Infiesto', tipo: 'Por la AS-254', grupo: 'llegar', buscar: 'node["name"~"Infiest"]["place"](43.30,-5.42,43.40,-5.30);' },
  { id: 'riano', nombre: 'Riaño', tipo: 'Por el puerto de Tarna', grupo: 'llegar', osm: 'node/36699010' },
  { id: 'leon', nombre: 'León', tipo: 'Por Boñar y Tarna', grupo: 'llegar', osm: 'node/31432063' },
];

const ids = { node: new Set(), way: new Set(), relation: new Set() };
for (const s of SITIOS) if (s.osm) { const [t, i] = s.osm.split('/'); ids[t].add(i); }
const q = '[out:json][timeout:90];(' + Object.entries(ids).filter(([, v]) => v.size).map(([t, v]) => `${t}(id:${[...v].join(',')});`).join('') + SITIOS.filter((s) => s.buscar).map((s) => s.buscar).join('') + ');out center tags;';
const J = await overpass(q);
const porId = new Map(J.elements.map((e) => [`${e.type}/${e.id}`, e]));
for (const s of SITIOS.filter((x) => x.buscar)) { const e = J.elements.find((x) => x.tags && /Infiest/.test(x.tags.name || '')); if (e) { s.osm = `${e.type}/${e.id}`; } }
const punto = (e) => (Number.isFinite(e.lat) ? { lat: e.lat, lon: e.lon } : { lat: e.center.lat, lon: e.center.lon });
const nombreOsm = (e) => e.tags && (e.tags['name:es'] || e.tags.name);
const r5 = (v) => Math.round(v * 1e5) / 1e5;

function resumen(j) {
  const r = j.routes[0];
  const carreteras = [];
  for (const leg of r.legs) for (const s of leg.steps) { const ref = (s.ref || '').split(';')[0].trim(); if (ref && s.distance > 400 && !carreteras.includes(ref)) carreteras.push(ref); }
  return { km: +(r.distance / 1000).toFixed(2), minutos: Math.max(1, Math.round(r.duration / 60)), carreteras, snap_origen_m: Math.round(j.waypoints[0].distance), snap_destino_m: Math.round(j.waypoints[1].distance) };
}

const salida = {
  fuente: 'OSRM (router.project-osrm.org, coche) sobre © colaboradores de OpenStreetMap (ODbL)',
  fecha: new Date().toISOString().slice(0, 10),
  nota: 'Tiempos de OSRM sin tráfico ni paradas: orientativos. snap_*_m = distancia del punto pedido a la carretera donde empieza o acaba la ruta.',
  casa: CASA,
  sitios: {},
};
for (const s of SITIOS) {
  const d = { nombre: s.nombre, tipo: s.tipo, grupo: s.grupo };
  try {
    const e = porId.get(s.osm) || (s.buscar && J.elements.find((x) => `${x.type}/${x.id}` === s.osm));
    if (!e) throw new Error('no está en OSM: ' + (s.osm || s.id));
    const pt = punto(e);
    Object.assign(d, { osm: s.osm, osm_nombre: nombreOsm(e), lat: r5(pt.lat), lon: r5(pt.lon) });
    d.recta_km = +(hav(CASA, d) / 1000).toFixed(2);
    d.coche = resumen(await ruta(CASA, pt, 'coche'));
    await dormir(1200);
  } catch (er) { d.error = er.message; }
  salida.sitios[s.id] = d;
  console.log(s.id.padEnd(12), (d.osm_nombre || '').slice(0, 40).padEnd(40), '| coche', d.coche ? `${d.coche.km} km ${d.coche.minutos} min ${d.coche.carreteras.join('>')} (snap ${d.coche.snap_origen_m}/${d.coche.snap_destino_m} m)` : '-', d.error || '');
}
fs.writeFileSync(path.join(RAIZ, 'ref/raw/sitios.json'), JSON.stringify(salida, null, 1));
console.log('→ ref/raw/sitios.json · casa:', CASA.fuente);
