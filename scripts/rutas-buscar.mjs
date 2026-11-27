// Busca en OSM las rutas de senderismo del concejo de Caso y alrededores (solo para fijar sus ids):
//   node scripts/rutas-buscar.mjs → ref/raw/rutas-osm.json
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { overpass } from './distancias-util.mjs';
const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const q = `[out:json][timeout:120];
(relation["route"~"hiking|foot"](42.98,-5.60,43.32,-5.10););
out tags center;`;
const J = await overpass(q);
const filas = J.elements.map((e) => ({ id: e.id, ref: e.tags.ref, name: e.tags.name, distance: e.tags.distance, network: e.tags.network, osmc: e.tags['osmc:symbol'], from: e.tags.from, to: e.tags.to, lat: e.center && e.center.lat, lon: e.center && e.center.lon }));
filas.sort((a, b) => String(a.ref).localeCompare(String(b.ref)));
for (const f of filas) console.log(String(f.id).padEnd(10), String(f.ref).padEnd(14), String(f.name).slice(0, 60).padEnd(60), f.distance || '', f.from || '', f.to || '');
fs.writeFileSync(path.join(RAIZ, 'ref/raw/rutas-osm.json'), JSON.stringify(filas, null, 1));
