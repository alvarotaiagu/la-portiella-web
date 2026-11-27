# «Rutas desde la portiella»: el PERFIL de cada ruta sobre el MDT del IGN y data/rutas.json (lo que lee construir.mjs).
#   python -I -X utf8 scripts/rutas-perfil.py   (antes: node scripts/rutas-osm.mjs y node scripts/distancias-rutas.mjs)
# Fuentes: trazados de OpenStreetMap (ODbL, ref/raw/rutas-geo.json); cotas del MDT25 del IGN por WCS
# (servicios.idee.es/wcs-inspire/mdt), CC BY 4.0 «© Instituto Geográfico Nacional»; coche, OSRM.
# Receta de ../apartamentos-el-valledor-allande-web/scripts/perfiles.py. User-Agent genérico.
#
# CUÁNDO SE DA UNA LONGITUD (regla del encargo: «comprobados; si no, no se dan»): el trazado de OSM tiene que cuadrar con
# lo que dice su web, dentro de un 10 %: tal cual (ruta circular o de ida) o el doble (ida y vuelta por el mismo camino).
# Si no cuadra, o el trazado tiene saltos de más de 300 m, o la ruta no está en OSM: ni longitud, ni desnivel, ni perfil
# («por confirmar»). El desnivel es la subida acumulada del MDT25 sobre el trazado suavizado, redondeada a 10 m.
import json, math, time, urllib.request
from pathlib import Path
import numpy as np
import tifffile
from scipy import ndimage

RAIZ = Path(__file__).resolve().parent.parent
CACHE = RAIZ / 'ref/raw/relieve-cache'
CACHE.mkdir(parents=True, exist_ok=True)
UA = 'datos-mapa-script/1.0 (uso puntual)'
G = json.loads((RAIZ / 'ref/raw/rutas-geo.json').read_text(encoding='utf-8'))
S = json.loads((RAIZ / 'ref/raw/sitios.json').read_text(encoding='utf-8'))


def bajar(url, f):
    if f.exists() and f.stat().st_size > 1000:
        return
    for i in range(4):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': UA})
            with urllib.request.urlopen(req, timeout=240) as r:
                data = r.read()
            if len(data) > 1000:
                f.write_bytes(data); return
        except Exception as e:
            print('  reintento', i, e)
        time.sleep(4 * (i + 1))
    raise SystemExit('no baja ' + url)


def wcs(cov, Sx, N, O, E, nombre):
    url = ('https://servicios.idee.es/wcs-inspire/mdt?SERVICE=WCS&VERSION=2.0.1&REQUEST=GetCoverage'
           f'&COVERAGEID={cov}&FORMAT=image/tiff&SUBSET=Lat({Sx},{N})&SUBSET=Long({O},{E})')
    f = CACHE / nombre
    bajar(url, f)
    with tifffile.TiffFile(f) as t:
        a = t.pages[0].asarray().astype(np.float32)
        escala = t.pages[0].tags['ModelPixelScaleTag'].value
        tie = t.pages[0].tags['ModelTiepointTag'].value
    a[a < -1000] = np.nan
    return {'z': a, 'lon0': tie[3], 'lat0': tie[4], 'dlon': escala[0], 'dlat': escala[1]}


def cota(M, lat, lon):
    fy = (M['lat0'] - np.atleast_1d(lat)) / M['dlat'] - 0.5
    fx = (np.atleast_1d(lon) - M['lon0']) / M['dlon'] - 0.5
    return ndimage.map_coordinates(np.nan_to_num(M['z'], nan=0.0), [fy, fx], order=1, mode='nearest')


def hav(a, b):
    r = math.pi / 180
    dx = (b[0] - a[0]) * r * math.cos((a[1] + b[1]) / 2 * r); dy = (b[1] - a[1]) * r
    return 6371000 * math.hypot(dx, dy)


print('MDT25 (Caso y Sobrescobio)…')
M = wcs('Elevacion4258_25', 43.06, 43.34, -5.52, -5.18, 'mdt25-caso.tif')
print('  ', M['z'].shape)
casa = G['casa']
N = 72
rutas = []
for r in G['rutas']:
    o = {k: r[k] for k in ('id', 'ref', 'nombre', 'web_km') if k in r}
    o['puerta'] = bool(r.get('puerta'))
    o['osm'] = r.get('osm')
    o['pueblo'] = r.get('pueblo')
    o['coche'] = r.get('coche')
    o['salida'] = r.get('salida')
    o['a_pie'] = r.get('a_pie')
    o['cerca'] = r.get('cerca')
    o['comprobada'] = False
    o['motivo'] = None
    l = r.get('linea')
    if not l:
        o['motivo'] = 'no está en OpenStreetMap'
    else:
        acum = [0.0]
        for a, b in zip(l, l[1:]):
            acum.append(acum[-1] + hav(a, b))
        L = acum[-1]
        saltos = [s for s in r.get('saltos_m', []) if s > 300]
        web = r.get('web_km')
        km = L / 1000
        modo = None
        if saltos:
            o['motivo'] = f'el trazado de OSM tiene saltos ({", ".join(str(s) for s in saltos)} m)'
        elif web is None:
            modo = 'circular' if r.get('circular') else 'trazado'
        elif abs(km - web) / web <= 0.10:
            modo = 'circular' if r.get('circular') else 'ida'
        elif abs(2 * km - web) / web <= 0.10 and not r.get('circular'):
            modo = 'idavuelta'
        else:
            o['motivo'] = f'OSM da {km:.1f} km y su web {web} km: no cuadran'
        d = np.linspace(0, L, max(N, int(L / 25)))
        lo = np.interp(d, acum, [p[0] for p in l]); la = np.interp(d, acum, [p[1] for p in l])
        z = cota(M, la, lo)
        z = ndimage.uniform_filter1d(z, 9, mode='nearest')
        sube = float(np.clip(np.diff(z), 0, None).sum()); baja = float(np.clip(-np.diff(z), 0, None).sum())
        zn = np.interp(np.linspace(0, L, N), d, z)
        info = {'km': round(km, 2), 'sube': int(round(sube / 10) * 10), 'baja': int(round(baja / 10) * 10), 'max': int(round(float(z.max()))), 'min': int(round(float(z.min()))),
                'inicio': int(round(float(z[0]))), 'fin': int(round(float(z[-1]))), 'm': [int(round(float(v))) for v in zn]}
        if modo:
            o['comprobada'] = True
            o['modo'] = modo
            o['perfil'] = info
        else:
            o['sin_comprobar'] = {'km_osm': round(km, 2)}
    rutas.append(o)
    p = o.get('perfil')
    print(o['id'].ljust(14), o['ref'].ljust(11), ('OK ' + o['modo']).ljust(14) if o['comprobada'] else 'NO'.ljust(14),
          f"{p['km']:6.2f} km  sube {p['sube']:5d}  {p['min']}-{p['max']} m" if p else (o['motivo'] or ''),
          '| coche', f"{o['coche']['minutos']} min" if o.get('coche') else '-', '| a pie', f"{o['a_pie']['km']} km {o['a_pie']['minutos']} min" if o.get('a_pie') else '')

casa_cota = int(round(float(cota(M, casa['lat'], casa['lon'])[0])))
salida = {'fecha': G['fecha'], 'casa': {**casa, 'cota_mdt25': casa_cota},
          'fuentes': 'Trazados: © colaboradores de OpenStreetMap (ODbL). Cotas: MDT25 © Instituto Geográfico Nacional (CC BY 4.0). Coche y a pie: OSRM.',
          'rutas': rutas, 'sitios': S['sitios']}
(RAIZ / 'data/rutas.json').write_text(json.dumps(salida, ensure_ascii=False, indent=1), encoding='utf-8')
print('cota de la casa (MDT25):', casa_cota, '→ data/rutas.json')
