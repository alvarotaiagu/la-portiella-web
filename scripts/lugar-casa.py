# «¿Dónde está la casa?» · fija La Portiella con el Catastro y la ortofoto PNOA, y escribe data/lugar-casa.json
# (contrato del ENCARGO: { lat, lon, cota, fuente, catastro, nota }; lo usa Web como origen de OSRM).
#
#   1. Catastro, callejero: «LG BUERES 60» (la dirección de Turismo Asturias) y «LG BUERES 11» (la de Escapada).
#   2. Catastro, coordenadas: el centro de cada parcela y las parcelas bajo los dos GPS que circulan.
#   3. Catastro INSPIRE (wfsBU): la planta del edificio de Bueres 60 → su centro (el punto de la casa).
#   4. MDT05 del IGN: la cota del centro y la del terreno alrededor (de qué lado sube la ladera).
#   5. OpenStreetMap: las calles que pasan junto a la casa (la de arriba y la de abajo) y el nodo de Bueres.
#   6. Ortofoto PNOA (WMTS, z19 ≈ 0,22 m/px): una lámina con la planta del Catastro encima, para mirarla
#      (ref/raw/lugar-casa-orto.png; no viaja a la web).
#
# Uso: python -I -X utf8 scripts/lugar-casa.py
import json, math, re, runpy, time, pathlib, xml.etree.ElementTree as ET
import numpy as np
from PIL import Image, ImageDraw

C = runpy.run_path(str(pathlib.Path(__file__).with_name('lugar-comun.py')))
R, CACHE, DATA, bajar, altura_geo, haversine = C['R'], C['CACHE'], C['DATA'], C['bajar'], C['altura_geo'], C['haversine']
RC = C['RC_CASA']
GPS_TA = (43.2051085, -5.3342423)        # Turismo Asturias («Bueres, 60»)
GPS_ER = (43.20918, -5.35034)            # Escapada Rural («Bueres 11»)
OVC = 'https://ovc.catastro.meh.es/ovcservweb/OVCSWLocalizacionRC/'


def txt(xml, etiqueta):
    return re.findall(rf'<{etiqueta}>([^<]*)</{etiqueta}>', xml)


# ------------------------------------------------------------------ 1. las dos direcciones en el callejero
direcciones = {}
for n in (60, 11):
    x = bajar(OVC + f'OVCCallejero.asmx/Consulta_DNPLOC?Provincia=ASTURIAS&Municipio=CASO&Sigla=LG&Calle=BUERES&Numero={n}'
              '&Bloque=&Escalera=&Planta=&Puerta=', CACHE / f'dnploc-{n}.xml', minimo=300).decode('utf-8')
    rc = txt(x, 'pc1')[0] + txt(x, 'pc2')[0]
    direcciones[n] = dict(rc=rc, uso=txt(x, 'luso')[0], m2=int(txt(x, 'sfc')[0]), anio=int(txt(x, 'ant')[0]))
    print(f'Bueres {n}: {rc} · {direcciones[n]["uso"]} · {direcciones[n]["m2"]} m² · {direcciones[n]["anio"]}')
assert direcciones[60]['rc'] == RC and direcciones[60]['anio'] == 2007, 'Bueres 60 ya no es el edificio de 2007'

x = bajar(OVC + f'OVCCallejero.asmx/Consulta_DNPRC?Provincia=&Municipio=&RC={RC}', CACHE / 'dnprc-60.xml', minimo=300).decode('utf-8')
plantas = list(zip(txt(x, 'pt')[1:], txt(x, 'stl'), txt(x, 'lcd')))
print('  plantas del Catastro:', plantas)

centros = {}
for n, d in direcciones.items():
    x = bajar(OVC + f'OVCCoordenadas.asmx/Consulta_CPMRC?Provincia=&Municipio=&SRS=EPSG:4326&RC={d["rc"]}', CACHE / f'cpmrc-{n}.xml', minimo=300).decode('utf-8')
    centros[n] = (float(txt(x, 'ycen')[0]), float(txt(x, 'xcen')[0]))

# ------------------------------------------------------------------ 2. ¿qué hay bajo los dos GPS?
bajo_gps = {}
for nombre, (la, lo) in (('turismo', GPS_TA), ('escapada', GPS_ER)):
    x = bajar(OVC + f'OVCCoordenadas.asmx/Consulta_RCCOOR_Distancia?SRS=EPSG:4326&Coordenada_X={lo}&Coordenada_Y={la}',
              CACHE / f'rccoor-{nombre}.xml', minimo=200).decode('utf-8')
    bajo_gps[nombre] = txt(x, 'ldt')[0]
    print(f'GPS de {nombre}: cae en «{bajo_gps[nombre]}»')

# ------------------------------------------------------------------ 3. la planta del edificio (INSPIRE)
la0, lo0 = centros[60]
xml = C['wfs_bu']('BU:BuildingPart', round(la0 - 0.0010, 5), round(lo0 - 0.0014, 5), round(la0 + 0.0010, 5), round(lo0 + 0.0014, 5), 'bp-casa.xml')
todas = C['poligonos'](xml)
partes = [p for p in todas if p['id'].startswith(RC)]
assert len(partes) == 1 and partes[0]['pisos'] == 3, 'la casa ya no es una sola parte de tres plantas'
anillo = partes[0]['anillos'][0][:-1]
kx = 111320 * math.cos(math.radians(la0)); kz = 110950
# en metros locales: con grados en bruto el centroide pierde precisión (salía 3,6 m al sur)
cxm, czm, a = C['centroide']([((lo - lo0) * kx, (la0 - la) * kz) for la, lo in anillo])
CASA = (la0 - czm / kz, lo0 + cxm / kx)
P = [((lo - CASA[1]) * kx, (CASA[0] - la) * kz) for la, lo in anillo]       # x al este, z al sur
lados = [(math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]),
          (math.degrees(math.atan2(P[i][0] - P[i - 1][0], -(P[i][1] - P[i - 1][1]))) % 360)) for i in range(len(P))]
area = C['area'](P)
print(f'casa (centro de la planta): {CASA[0]:.6f}, {CASA[1]:.6f} · planta {area:.1f} m² · lados',
      ', '.join(f'{l:.1f} m a {r:.0f}°' for l, r in lados))

# ------------------------------------------------------------------ 4. cota y ladera (MDT05)
h_casa = float(altura_geo([CASA[0]], [CASA[1]])[0])
ang = np.radians(np.arange(0, 360, 45))
anillo_h = altura_geo(CASA[0] - 20 * np.cos(ang) / kz, CASA[1] + 20 * np.sin(ang) / kx)
rumbos = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO']
gx = (altura_geo([CASA[0]], [CASA[1] + 15 / kx])[0] - altura_geo([CASA[0]], [CASA[1] - 15 / kx])[0]) / 30
gn = (altura_geo([CASA[0] + 15 / kz], [CASA[1]])[0] - altura_geo([CASA[0] - 15 / kz], [CASA[1]])[0]) / 30
sube = (math.degrees(math.atan2(gx, gn)) % 360)
pend = math.hypot(gx, gn)
print(f'cota MDT05 {h_casa:.1f} m · a 20 m: ' + ', '.join(f'{r} {h:.1f}' for r, h in zip(rumbos, anillo_h)) +
      f' · la ladera sube hacia el {sube:.0f}° con un {pend * 100:.0f} %')

# ------------------------------------------------------------------ 5. calles de OSM junto a la casa
osm = CACHE / 'osm-casa.osm'
bajar(f'https://api.openstreetmap.org/api/0.6/map?bbox={CASA[1] - 0.0025:.5f},{CASA[0] - 0.0018:.5f},{CASA[1] + 0.0025:.5f},{CASA[0] + 0.0018:.5f}', osm, minimo=1000)
root = ET.parse(osm).getroot()
NOD = {n.get('id'): (float(n.get('lat')), float(n.get('lon'))) for n in root.iter('node')}
tags = lambda e: {t.get('k'): t.get('v') for t in e.findall('tag')}
calles = []
for w in root.iter('way'):
    t = tags(w)
    if 'highway' not in t: continue
    pts = [NOD[nd.get('ref')] for nd in w.findall('nd') if nd.get('ref') in NOD]
    if len(pts) < 2: continue
    Q = np.array([((lo - CASA[1]) * kx, (CASA[0] - la) * kz) for la, lo in pts])
    a_, b_ = Q[:-1], Q[1:]; ab = b_ - a_
    tt = np.clip(((-a_[:, 0]) * ab[:, 0] + (-a_[:, 1]) * ab[:, 1]) / np.maximum((ab ** 2).sum(1), 1e-9), 0, 1)
    px, pz = a_[:, 0] + ab[:, 0] * tt, a_[:, 1] + ab[:, 1] * tt
    d = np.hypot(px, pz); i = int(d.argmin())
    if d[i] > 45: continue
    lat_p, lon_p = CASA[0] - pz[i] / kz, CASA[1] + px[i] / kx
    hp = float(altura_geo([lat_p], [lon_p])[0])
    calles.append(dict(osm='way/' + w.get('id'), highway=t['highway'], nombre=t.get('name', ''), ref=t.get('ref', ''),
                       superficie=t.get('surface', ''), aMetros=round(float(d[i]), 1), cota=round(hp, 1),
                       rumbo=round(math.degrees(math.atan2(px[i], -pz[i])) % 360)))
calles.sort(key=lambda c: c['aMetros'])
for c in calles:
    print(f"  calle {c['osm']} {c['highway']} «{c['nombre']}» {c['ref']} · a {c['aMetros']} m al {c['rumbo']}° · cota {c['cota']} m ({c['cota'] - h_casa:+.1f})")
pueblo = None
for n in root.iter('node'):
    t = tags(n)
    if t.get('place') and t.get('name') == 'Bueres':
        pueblo = dict(osm='node/' + n.get('id'), lat=float(n.get('lat')), lon=float(n.get('lon')))
print('nodo de Bueres en OSM:', pueblo)

# ------------------------------------------------------------------ 6. lámina de la ortofoto (para mirarla)
z = 19


def tes(lat, lon):
    n = 2 ** z
    return (lon + 180) / 360 * n, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n


xt, yt = tes(*CASA); x0, y0 = int(xt) - 1, int(yt) - 1
im = Image.new('RGB', (256 * 3, 256 * 3))
for i in range(3):
    for j in range(3):
        url = ('https://www.ign.es/wmts/pnoa-ma?service=WMTS&request=GetTile&version=1.0.0&layer=OI.OrthoimageCoverage&style=default'
               f'&format=image/jpeg&tilematrixset=GoogleMapsCompatible&tilematrix={z}&tilerow={y0 + j}&tilecol={x0 + i}')
        bajar(url, CACHE / f'pnoa-z{z}-{x0 + i}-{y0 + j}.jpg', minimo=1500)
        im.paste(Image.open(CACHE / f'pnoa-z{z}-{x0 + i}-{y0 + j}.jpg'), (256 * i, 256 * j))
px_ = lambda la, lo: ((tes(la, lo)[0] - x0) * 256, (tes(la, lo)[1] - y0) * 256)
d = ImageDraw.Draw(im)
for p in todas:
    d.line([px_(la, lo) for la, lo in p['anillos'][0]], fill=(255, 230, 0) if p in partes else (0, 220, 255), width=1)
a_, b_ = px_(*CASA); d.ellipse([a_ - 3, b_ - 3, a_ + 3, b_ + 3], outline=(255, 0, 200), width=2)
cx_, cy_ = px_(*CASA)
im.crop((int(cx_) - 180, int(cy_) - 180, int(cx_) + 180, int(cy_) + 180)).resize((720, 720), Image.LANCZOS).save(R / 'ref' / 'raw' / 'lugar-casa-orto.png')
print('lámina: ref/raw/lugar-casa-orto.png (amarillo: la casa; azul: los vecinos del Catastro)')

# ------------------------------------------------------------------ salida
d_ta = float(haversine(GPS_TA[0], GPS_TA[1], *CASA)); d_er = float(haversine(GPS_ER[0], GPS_ER[1], *CASA))
d_11 = float(haversine(centros[11][0], centros[11][1], *CASA))
print(f'distancias: al GPS de Turismo Asturias {d_ta:.0f} m · al de Escapada {d_er:.0f} m · a la parcela de Bueres 11 {d_11:.0f} m')
arriba = [c for c in calles if c['cota'] - h_casa > 2]; abajo = [c for c in calles if c['cota'] - h_casa < -2]
salida = {
    'lat': round(CASA[0], 6), 'lon': round(CASA[1], 6), 'cota': round(h_casa),
    'fuente': 'Catastro (callejero «LG BUERES 60» y planta INSPIRE del edificio; centro de la planta) · cota del MDT05 del IGN (CC BY 4.0) · '
              'comprobado sobre la ortofoto PNOA',
    'catastro': RC,
    'nota': (f'«Bueres 60» en el Catastro es un edificio de Ocio y Hostelería de 2007 con tres plantas de 65 m² ({direcciones[60]["m2"]} m²): '
             'la casa (inaugurada en junio de 2007, tres apartamentos, uno por planta). En la ortofoto, tejado a cuatro aguas de teja oscura '
             'pegado por el sur a la casa vecina, como en sus fotos. '
             f'El GPS de Turismo Asturias ({GPS_TA[0]}, {GPS_TA[1]}) cae a ' + f'{d_ta / 1000:.1f}'.replace('.', ',') + f' km, al sureste, en monte («{bajo_gps["turismo"].strip()}»): mal. '
             f'El de Escapada ({GPS_ER[0]}, {GPS_ER[1]}) cae en el pueblo, a {d_er:.0f} m. '
             f'«Bueres 11» (la dirección de Escapada) es otro edificio, residencial de {direcciones[11]["anio"]}, a {d_11:.0f} m.'),
    'direccion': 'Bueres 60, Caso (Asturias)',
    'planta': {'m2': round(area, 1), 'pisos': 3, 'anio': 2007},
    'ladera': {'subeHacia': round(sube), 'pendiente': round(pend, 2)},
    'calles': {'arriba': [c['osm'] for c in arriba], 'abajo': [c['osm'] for c in abajo]},
    'gpsDescartados': {'turismoAsturias': [GPS_TA[0], GPS_TA[1], round(d_ta)], 'escapada': [GPS_ER[0], GPS_ER[1], round(d_er)]},
    'fecha': time.strftime('%Y-%m-%d'),
}
(DATA / 'lugar-casa.json').write_text(json.dumps(salida, ensure_ascii=False, indent=1), encoding='utf-8')
print('escrito data/lugar-casa.json')
