# «Hasta Brañagallones» · de la casa a la vega por la carretera real y la pista. Salida: data/lugar-ruta.json
# (contrato del ENCARGO: { ruta: [[lon, lat, cota, km], …], hitos: [{ nombre, km, lat, lon, cota, tipo }] } y más).
#
#   casa      data/lugar-casa.json (lo escribe scripts/lugar-casa.py: Catastro «Bueres 60»)
#   carretera OSRM (perfil de coche, datos de OSM) de la casa a donde empieza la pista en Bezanes
#   pista     las vías highway=track de OpenStreetMap de Bezanes al Refugio de Brañagallones (Dijkstra sobre el
#             grafo de OSM: OSRM no la usa, porque es solo para vehículos autorizados: motor_vehicle=agricultural)
#   cotas     MDT05 del IGN suavizado ±25 m; en los túneles, recta entre las dos bocas
#   hitos     pueblos (nodos place de OSM a menos de 120 m), cruces (cambios de carretera de OSRM), ríos con nombre
#             que se cruzan, el comienzo de la pista, el Túnel del Crestón y la vega
#
# Uso: python -I -X utf8 scripts/lugar-ruta.py
import collections, heapq, json, math, runpy, time, pathlib, xml.etree.ElementTree as ET
import numpy as np

C = runpy.run_path(str(pathlib.Path(__file__).with_name('lugar-comun.py')))
CACHE, DATA, bajar, altura_geo, haversine = C['CACHE'], C['DATA'], C['bajar'], C['altura_geo'], C['haversine']
CASA = json.loads((DATA / 'lugar-casa.json').read_text(encoding='utf-8'))
CLAT, CLON = CASA['lat'], CASA['lon']
kx = 111320 * math.cos(math.radians(CLAT)); kz = 110950

# ------------------------------------------------------------------ OSM del corredor (API 0.6 /map, una petición)
osm = CACHE / 'osm-caja.osm'
bajar('https://api.openstreetmap.org/api/0.6/map?bbox=-5.380,43.080,-5.265,43.228', osm, minimo=100000)   # del camino con margen (< 50.000 nodos)
root = ET.parse(osm).getroot()
NOD = {n.get('id'): (float(n.get('lat')), float(n.get('lon'))) for n in root.iter('node')}
tags = lambda e: {t.get('k'): t.get('v') for t in e.findall('tag')}
dist = lambda a, b: math.hypot((a[1] - b[1]) * kx, (a[0] - b[0]) * kz)
VIAS = {}
G = collections.defaultdict(list)
for w in root.iter('way'):
    t = tags(w)
    if 'highway' not in t: continue
    nds = [nd.get('ref') for nd in w.findall('nd') if nd.get('ref') in NOD]
    VIAS[w.get('id')] = (t, nds)
    for a, b in zip(nds[:-1], nds[1:]):
        l = dist(NOD[a], NOD[b]); G[a].append((b, l, w.get('id'))); G[b].append((a, l, w.get('id')))

BEZANES = ('node/84581577', 43.1512730, -5.2907196)          # place=hamlet «Bezanes»
REFUGIO = None
VEGA = None
for w in root.iter('way'):
    if w.get('id') == '408746037':
        pts = [NOD[nd.get('ref')] for nd in w.findall('nd')][:-1]
        REFUGIO = ('way/408746037', sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts), tags(w).get('name'))
    if w.get('id') == '409548915':
        pts = [NOD[nd.get('ref')] for nd in w.findall('nd')][:-1]
        VEGA = ('way/409548915', sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts), tags(w).get('name'))
assert REFUGIO and REFUGIO[3] == 'Refugio de Brañagallones' and VEGA and VEGA[3] == 'La Vega Brañagallones', 'OSM ya no tiene el refugio o la vega'
print('refugio:', REFUGIO, '· vega:', VEGA)


def mas_cerca(p):
    return min(G, key=lambda n: dist(NOD[n], p))


def dijkstra(a, b, coste):
    d = {a: 0.0}; prev = {}; pq = [(0.0, a)]
    while pq:
        dd, u = heapq.heappop(pq)
        if u == b: break
        if dd > d[u]: continue
        for v, l, wid in G[u]:
            c = coste(VIAS[wid][0])
            if c is None: continue
            nd = dd + l * c
            if nd < d.get(v, 1e18): d[v] = nd; prev[v] = (u, wid); heapq.heappush(pq, (nd, v))
    camino = [b]; vias = []
    while camino[-1] != a:
        u, wid = prev[camino[-1]]; camino.append(u); vias.append(wid)
    return camino[::-1], vias[::-1]


# la pista: del pueblo de Bezanes al refugio, por pistas (las sendas cuestan 4 veces más: se quiere la pista)
nb, nr = mas_cerca(BEZANES[1:]), mas_cerca(REFUGIO[1:3])
cam, vias = dijkstra(nb, nr, lambda t: 4.0 if t['highway'] in ('path', 'footway', 'steps', 'bridleway') else 1.0)
i0 = next(i for i, w in enumerate(vias) if VIAS[w][0]['highway'] == 'track')
P0 = cam[i0]                                                 # donde empieza la pista (fin del asfalto en Bezanes)
PISTA = cam[i0:]; VPISTA = vias[i0:]
assert all(VIAS[w][0]['highway'] == 'track' for w in VPISTA), 'la pista de OSM ya no es toda highway=track'
print(f'pista: empieza en node/{P0} ({NOD[P0][0]:.6f}, {NOD[P0][1]:.6f}), {len(PISTA)} nodos, vías', sorted(set(VPISTA)))

# ------------------------------------------------------------------ OSRM: la carretera de la casa al comienzo de la pista
url = (f'https://router.project-osrm.org/route/v1/driving/{CLON:.6f},{CLAT:.6f};{NOD[P0][1]:.7f},{NOD[P0][0]:.7f}'
       '?overview=full&geometries=geojson&steps=true&annotations=distance,duration')
osrm = json.loads(bajar(url, CACHE / 'osrm-casa-pista.json', minimo=500))
assert osrm['code'] == 'Ok'
rc_ = osrm['routes'][0]
print(f"OSRM: {rc_['distance'] / 1000:.3f} km · {rc_['duration'] / 60:.1f} min · enganche: casa a {osrm['waypoints'][0]['distance']:.0f} m de la vía, "
      f"pista a {osrm['waypoints'][1]['distance']:.0f} m")
GC = [(la, lo) for lo, la in rc_['geometry']['coordinates']]
GP = [NOD[n] for n in PISTA]
if dist(GC[-1], GP[0]) > 0.5: GC.append(GP[0])
G_ = np.array(GC + GP[1:])                                   # lat, lon
tramo = haversine(G_[:-1, 0], G_[:-1, 1], G_[1:, 0], G_[1:, 1])
KM = np.concatenate([[0], np.cumsum(tramo)]) / 1000
KM_PISTA = float(KM[len(GC) - 1])
KM_TOT = float(KM[-1])
# en qué km va cada vía de la pista (para el túnel)
via_en = [''] * len(G_)
for k, w in enumerate(VPISTA):
    via_en[len(GC) - 1 + k] = w
print(f'carretera {KM_PISTA:.3f} km (OSRM {rc_["distance"] / 1000:.3f}) · pista {KM_TOT - KM_PISTA:.3f} km · total {KM_TOT:.3f} km')

# ------------------------------------------------------------------ cotas (MDT05, suavizado; túneles en recta)
dens_km = np.arange(0, KM_TOT, 0.005)
dlat = np.interp(dens_km, KM, G_[:, 0]); dlon = np.interp(dens_km, KM, G_[:, 1])
dh = altura_geo(dlat, dlon)
tuneles = []
for k, w in enumerate(via_en):
    if w and VIAS[w][0].get('tunnel') == 'yes':
        a, b = KM[k], KM[k + 1]
        if tuneles and abs(tuneles[-1][2] - a) < 1e-6 and tuneles[-1][0] == w: tuneles[-1][2] = b
        else: tuneles.append([w, a, b])
for w, a, b in tuneles:
    m = (dens_km >= a - 0.03) & (dens_km <= b + 0.03)
    ia, ib = np.flatnonzero(m)[[0, -1]]
    dh[m] = np.interp(dens_km[m], [dens_km[ia], dens_km[ib]], [dh[ia], dh[ib]])
    print(f"túnel way/{w} «{VIAS[w][0].get('name', '')}»: km {a:.3f}–{b:.3f} ({(b - a) * 1000:.0f} m), cota {dh[ia]:.0f} → {dh[ib]:.0f} m (en recta)")
k_ = np.ones(11) / 11
dhs = np.convolve(np.pad(dh, 5, mode='edge'), k_, mode='valid')
cota_en = lambda km: np.interp(km, dens_km, dhs)


def dp(P, eps):
    keep = np.zeros(len(P), bool); keep[0] = keep[-1] = True; pila = [(0, len(P) - 1)]
    while pila:
        a, b = pila.pop()
        if b <= a + 1: continue
        ab = P[b] - P[a]; L = np.hypot(*ab)
        d = np.abs(ab[0] * (P[a + 1:b, 1] - P[a, 1]) - ab[1] * (P[a + 1:b, 0] - P[a, 0])) / L if L > 0 else np.hypot(*(P[a + 1:b] - P[a]).T)
        i = int(d.argmax())
        if d[i] > eps:
            keep[a + 1 + i] = True; pila += [(a, a + 1 + i), (a + 1 + i, b)]
    return keep


XY = np.stack([(G_[:, 1] - CLON) * kx, (CLAT - G_[:, 0]) * kz], 1)
eps = 1.5
while True:
    keep = dp(XY, eps)
    keep[len(GC) - 1] = True                                   # el comienzo de la pista, siempre
    if keep.sum() <= 800: break
    eps += 0.25
kms = [float(KM[i]) for i in np.flatnonzero(keep)]
todos = [kms[0]]
for k0, k1 in zip(kms[:-1], kms[1:]):
    n = int(math.ceil((k1 - k0) / 0.1))
    todos += [k0 + (k1 - k0) * (i + 1) / n for i in range(n)]
lon_en = lambda km: float(np.interp(km, KM, G_[:, 1])); lat_en = lambda km: float(np.interp(km, KM, G_[:, 0]))
RUTA = [[round(lon_en(k), 6), round(lat_en(k), 6), round(float(cota_en(k)), 1), round(k, 3)] for k in todos]
suma = sum(float(haversine(a_[1], a_[0], b_[1], b_[0])) for a_, b_ in zip(RUTA[:-1], RUTA[1:])) / 1000
print(f'ruta adelgazada: {len(RUTA)} puntos (Douglas-Peucker {eps} m) · su suma {suma:.3f} km')
assert 300 <= len(RUTA) <= 900


def proyecta(lat, lon, km_min=0.0, km_max=1e9):
    x, z = (lon - CLON) * kx, (CLAT - lat) * kz
    a, b = XY[:-1], XY[1:]; ab = b - a
    t = np.clip(((x - a[:, 0]) * ab[:, 0] + (z - a[:, 1]) * ab[:, 1]) / np.maximum((ab ** 2).sum(1), 1e-9), 0, 1)
    d = np.hypot(a[:, 0] + ab[:, 0] * t - x, a[:, 1] + ab[:, 1] * t - z)
    d[(KM[:-1] < km_min) | (KM[:-1] > km_max)] = 1e9
    i = int(d.argmin())
    return float(d[i]), float(KM[i] + (KM[i + 1] - KM[i]) * t[i])


def hito(nombre, km, tipo, **mas):
    return dict(nombre=nombre, km=round(km, 2), lat=round(lat_en(km), 6), lon=round(lon_en(km), 6), cota=round(float(cota_en(km))), tipo=tipo, **mas)


hitos = []
# --- pueblos: nodos place (hamlet/village/town) a menos de 120 m del camino
for n in root.iter('node'):
    t = tags(n)
    if t.get('place') not in ('hamlet', 'village', 'town') or 'name' not in t: continue
    d, km = proyecta(float(n.get('lat')), float(n.get('lon')))
    if d <= 120 and 0.3 < km < KM_TOT - 0.3:
        hitos.append(hito(t.get('name:es') or t['name'], km, 'pueblo', osm='node/' + n.get('id'), nombreOsm=t['name'], aMetros=round(d)))
# --- cruces: donde OSRM cambia de carretera con referencia
acc = 0.0; ref_ant = None
for s in rc_['legs'][0]['steps']:
    ref = s.get('ref')
    if ref and ref != ref_ant and acc > 50:
        hitos.append(hito('Cruce con la ' + ref.split(';')[0], acc / 1000 * (KM_PISTA / (rc_['distance'] / 1000)), 'cruce', ref=ref, via=s.get('name') or ''))
    if ref: ref_ant = ref
    acc += s['distance']
# --- ríos con nombre que el camino cruza
def corta(p, p2, q, q2):
    r = p2 - p; s = q2 - q; den = r[0] * s[1] - r[1] * s[0]
    if abs(den) < 1e-12: return None
    t = ((q[0] - p[0]) * s[1] - (q[1] - p[1]) * s[0]) / den; u = ((q[0] - p[0]) * r[1] - (q[1] - p[1]) * r[0]) / den
    return t if 0 <= t <= 1 and 0 <= u <= 1 else None


nombre_rel = {}
for rl in root.iter('relation'):
    t = tags(rl)
    if t.get('type') == 'waterway' and 'name' in t:
        for mb in rl.findall('member'):
            if mb.get('type') == 'way': nombre_rel[mb.get('ref')] = t['name']
cruces_rio = {}
for w in root.iter('way'):
    t = tags(w)
    if 'name' not in t and w.get('id') in nombre_rel: t['name'] = nombre_rel[w.get('id')]
    if t.get('waterway') not in ('river', 'stream') or 'name' not in t: continue
    pts = [NOD[nd.get('ref')] for nd in w.findall('nd') if nd.get('ref') in NOD]
    Wp = np.array([((lo - CLON) * kx, (CLAT - la) * kz) for la, lo in pts])
    if len(Wp) < 2: continue
    cerca = np.flatnonzero((XY[:, 0] > Wp[:, 0].min() - 50) & (XY[:, 0] < Wp[:, 0].max() + 50) & (XY[:, 1] > Wp[:, 1].min() - 50) & (XY[:, 1] < Wp[:, 1].max() + 50))
    for i in cerca:
        if i >= len(XY) - 1: continue
        for j in range(len(Wp) - 1):
            tt = corta(XY[i], XY[i + 1], Wp[j], Wp[j + 1])
            if tt is not None:
                cruces_rio.setdefault(t['name'], []).append((float(KM[i] + (KM[i + 1] - KM[i]) * tt), 'way/' + w.get('id'), t.get('name:es'), t['waterway']))
for nombre, lista in cruces_rio.items():
    lista.sort(); ultimo = -9
    for km, wid, es, tipo in lista:
        if km - ultimo > 0.6 and tipo == 'river':
            hitos.append(hito(es or nombre, km, 'rio', osm=wid, nombreOsm=nombre))
        ultimo = km
print('ríos cruzados (todos, con arroyos):', {k: [round(v[0], 2) for v in l] for k, l in cruces_rio.items()})
# --- el comienzo de la pista y el túnel
hitos.append(hito('Bezanes: empieza la pista', KM_PISTA, 'pista', osm='node/' + P0, detalle='Pista de tierra a Brañagallones: solo a pie, en bici o en vehículos autorizados'))
for w, a, b in tuneles:
    hitos.append(hito(VIAS[w][0].get('name', 'Túnel'), (a + b) / 2, 'tunel', osm='way/' + w))
hitos.sort(key=lambda h: h['km'])
# un cruce o un río a menos de 300 m de un pueblo no es otro mojón: va en el «detalle» del pueblo
pueblos = [h for h in hitos if h['tipo'] == 'pueblo']
fuera = []
for h in hitos:
    if h['tipo'] not in ('cruce', 'rio') or not pueblos: continue
    p = min(pueblos, key=lambda q: abs(q['km'] - h['km']))
    if abs(p['km'] - h['km']) < 0.3:
        if h['tipo'] == 'cruce':
            p['ref'] = h['ref']; p['detalle'] = (p.get('detalle', '') + ' · ' if p.get('detalle') else '') + 'Se toma la ' + h['ref'].split(';')[0]
        else:
            p['detalle'] = (p.get('detalle', '') + ' · ' if p.get('detalle') else '') + 'Se cruza el ' + h['nombre'][0].lower() + h['nombre'][1:]
            p['rio'] = h['nombre']; p['rioOsm'] = h['osm']
        fuera.append(h)
    elif h['tipo'] == 'cruce' and h.get('via'):
        h['detalle'] = h['via']
hitos = [h for h in hitos if h not in fuera]
# Bezanes: el pueblo y el comienzo de la pista son el mismo mojón si están a menos de 400 m
bz = [h for h in hitos if h['tipo'] == 'pueblo' and h['nombreOsm'] == 'Bezanes']
pz = [h for h in hitos if h['tipo'] == 'pista'][0]
if bz and abs(bz[0]['km'] - pz['km']) < 0.4:
    hitos.remove(bz[0]); pz['nombre'] = 'Bezanes'; pz['nombreOsm'] = 'Bezanes'; pz['osmPueblo'] = bz[0]['osm']
    pz['detalle'] = 'Se acaba el asfalto: empieza la pista de Brañagallones (solo a pie, en bici o en vehículos autorizados)'
# la casa y el destino
h_casa = CASA['cota']
hitos.insert(0, dict(nombre='La Portiella', km=0, lat=CLAT, lon=CLON, cota=h_casa, tipo='casa', lugar='Bueres', osm='node/2826071407', catastro=CASA['catastro']))
h_vega = float(altura_geo([VEGA[1]], [VEGA[2]])[0]); h_ref = float(altura_geo([REFUGIO[1]], [REFUGIO[2]])[0])
hitos.append(dict(nombre='Vega de Brañagallones', km=round(KM_TOT, 2), lat=round(lat_en(KM_TOT), 6), lon=round(lon_en(KM_TOT), 6), cota=round(float(cota_en(KM_TOT))), tipo='destino',
                  detalle='La vega y el refugio, en el corazón del Parque Natural de Redes', osm=VEGA[0], nombreOsm=VEGA[3], refugio=REFUGIO[0],
                  vega={'lat': round(VEGA[1], 6), 'lon': round(VEGA[2], 6), 'cota': round(h_vega)}))

ruta = {
    'casa': {'lat': CLAT, 'lon': CLON, 'cota': h_casa, 'catastro': CASA['catastro'], 'lugar': 'Bueres'},
    'destino': {'nombre': 'Vega de Brañagallones', 'detalle': 'Vega y refugio de Brañagallones (Parque Natural de Redes)', 'lat': round(lat_en(KM_TOT), 6), 'lon': round(lon_en(KM_TOT), 6),
                'cota': round(float(cota_en(KM_TOT))), 'vega': {'lat': round(VEGA[1], 6), 'lon': round(VEGA[2], 6), 'cota': round(h_vega)}, 'refugio': {'lat': round(REFUGIO[1], 6), 'lon': round(REFUGIO[2], 6), 'cota': round(h_ref)}},
    'kmTotal': round(KM_TOT, 1),
    'tramos': [{'nombre': 'carretera', 'desde': 0, 'hasta': round(KM_PISTA, 3), 'minutosCoche': int(round(rc_['duration'] / 60)), 'refs': sorted(set(s.get('ref', '').split(';')[0] for s in rc_['legs'][0]['steps'] if s.get('ref')))},
               {'nombre': 'pista', 'desde': round(KM_PISTA, 3), 'hasta': round(KM_TOT, 3), 'acceso': 'OSM: motor_vehicle=agricultural (vehículos autorizados); a pie y en bici, sí'}],
    'ruta': RUTA,
    'hitos': hitos,
    'cotaMin': round(float(dhs.min())), 'cotaMax': round(float(dhs.max())),
    'subida': round(float(np.clip(np.diff(dhs[::10]), 0, None).sum())), 'bajada': round(float(-np.clip(np.diff(dhs[::10]), None, 0).sum())),
    'fuente': {
        'carretera': 'OSRM (router.project-osrm.org, perfil de coche) sobre OpenStreetMap', 'metrosOsrm': round(rc_['distance'], 1), 'segundosOsrm': round(rc_['duration'], 1),
        'pista': 'vías highway=track de OpenStreetMap (' + ', '.join('way/' + w for w in dict.fromkeys(VPISTA)) + ')',
        'cotas': 'MDT05 del IGN (CC BY 4.0), suavizado ±25 m a lo largo del camino; en el túnel, recta entre las bocas',
        'nombres': '© colaboradores de OpenStreetMap (ODbL)', 'casa': 'data/lugar-casa.json (Catastro)',
        'script': 'scripts/lugar-ruta.py', 'fecha': time.strftime('%Y-%m-%d'),
    },
}
(DATA / 'lugar-ruta.json').write_text(json.dumps(ruta, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
print('escrito data/lugar-ruta.json', (DATA / 'lugar-ruta.json').stat().st_size // 1024, 'KB ·', len(RUTA), 'puntos ·', len(hitos), 'hitos')
print(f"cotas: casa {h_casa} · vega {h_vega:.0f} (centro del prado) · refugio {h_ref:.0f} · final de la pista {cota_en(KM_TOT):.0f} · mín {dhs.min():.0f} · máx {dhs.max():.0f} · "
      f"subida {ruta['subida']} m · bajada {ruta['bajada']} m")
for h in hitos:
    print(f"  km {h['km']:5.2f} · {h['cota']:4d} m · {h['tipo']:7s} · {h['nombre']}" + (f"  [OSM: {h['nombreOsm']}]" if h.get('nombreOsm') and h['nombreOsm'] != h['nombre'] else '') +
          (f"  (a {h['aMetros']} m)" if 'aMetros' in h else '') + (f"  — {h['detalle']}" if h.get('detalle') else ''))
