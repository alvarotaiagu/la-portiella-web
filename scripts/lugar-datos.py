# «Hasta Brañagallones» · datos del 3D de La Portiella (Bueres, Caso). Sale de lugar-datos.py de Camín de Muniellos.
# Antes: python -I -X utf8 scripts/lugar-casa.py y scripts/lugar-ruta.py (data/lugar-casa.json y data/lugar-ruta.json).
# Salida: img/lugar/ (alturas en PNG y ortofotos en WebP) y data/lugar-escena.json (la escena).
#
# Coordenadas locales en metros desde el centro de la casa (data/lugar-casa.json): x al este, z al sur, y = altura
# del MDT sobre el nivel del mar, A ESCALA REAL (sin exagerar y sin corregir la curvatura: a 15 km son 18 m).
# Alturas en PNG RGB: (R*256 + G) / 10 − 100 = metros.
#
# Uso: python -I -X utf8 scripts/lugar-datos.py [imagen-de-comprobación.jpg]
import json, math, runpy, sys, time, pathlib, urllib.parse, xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

C = runpy.run_path(str(pathlib.Path(__file__).with_name('lugar-comun.py')))
R, CACHE, DATA, bajar, altura_geo = C['R'], C['CACHE'], C['DATA'], C['bajar'], C['altura_geo']
OUT = R / 'img' / 'lugar'; OUT.mkdir(parents=True, exist_ok=True)
RUTA_J = json.loads((DATA / 'lugar-ruta.json').read_text(encoding='utf-8'))
CASA_J = json.loads((DATA / 'lugar-casa.json').read_text(encoding='utf-8'))
CASA = (CASA_J['lat'], CASA_J['lon'])
KX = 111320 * math.cos(math.radians(CASA[0])); KZ = 110950
def loc(lat, lon): return ((np.asarray(lon) - CASA[1]) * KX, (CASA[0] - np.asarray(lat)) * KZ)
def geo(x, z): return (CASA[0] - np.asarray(z) / KZ, CASA[1] + np.asarray(x) / KX)

X0, X1, Z0, Z1 = -3500.0, 8500.0, -3500.0, 14500.0     # la caja de la escena: 12 × 18 km (de Bueres a Les Rapaines)
LEJOS = (-27500.0, 32500.0, -27500.0, 38500.0)          # el anillo lejano (MDT25 a 400 m): Tiatordos, Retriñón…
CERCA = 160.0                                           # caja de alturas finas de la casa: ±160 m a 2 m
VEGA_CERCA = 400.0                                      # la de la vega: ±400 m a 5 m
ORTO_CERCA = 300.0                                      # ortofotos de detalle: ±300 m
NBX, NBZ = 4, 6                                         # bloques de ortofoto: 3 × 3 km (6 × 6 teselas de malla de 500 m)


def alt_xz(x, z):
    x = np.asarray(x, np.float64); z = np.asarray(z, np.float64)
    la, lo = geo(x, z)
    return altura_geo(la, lo).reshape(x.shape)


def H(x, z): return float(alt_xz(np.array([x]), np.array([z]))[0])


def png_alturas(h, nombre, paso=0.5):
    h = np.round(h / paso) * paso
    v = np.clip(np.round((h + 100.0) * 10), 0, 65535).astype(np.uint16)
    rgb = np.stack([(v >> 8).astype(np.uint8), (v & 255).astype(np.uint8), np.zeros_like(v, np.uint8)], -1)
    Image.fromarray(rgb, 'RGB').save(OUT / nombre, optimize=True)


def rejilla(x0, x1, z0, z1, paso):
    xs = np.linspace(x0, x1, int(round((x1 - x0) / paso)) + 1); zs = np.linspace(z0, z1, int(round((z1 - z0) / paso)) + 1)
    return np.meshgrid(xs, zs)


# ------------------------------------------------------------------ el camino en metros locales
RUTA = np.array(RUTA_J['ruta'])                                # lon, lat, cota, km
rx, rz = loc(RUTA[:, 1], RUTA[:, 0]); rkm = RUTA[:, 3]
S_TOT = float(rkm[-1]); KM_PISTA = RUTA_J['tramos'][1]['desde']
DEST = loc(RUTA_J['destino']['lat'], RUTA_J['destino']['lon']); DEST = (float(DEST[0]), float(DEST[1]))
VEGA = loc(RUTA_J['destino']['vega']['lat'], RUTA_J['destino']['vega']['lon']); VEGA = (float(VEGA[0]), float(VEGA[1]))
print('final del camino en la escena:', [round(v) for v in DEST], '· vega', [round(v) for v in VEGA], '·', S_TOT, 'km (pista desde el', KM_PISTA, ')')

# ------------------------------------------------------------------ la casa: planta del Catastro y su marco
#   u a lo largo de la fachada de abajo (la de las tres plantas, que mira valle abajo), v ladera arriba.
la0, lo0 = C['PARTIDA']
bpc = [p for p in C['poligonos'](C['wfs_bu']('BU:BuildingPart', round(la0 - 0.0010, 5), round(lo0 - 0.0014, 5), round(la0 + 0.0010, 5), round(lo0 + 0.0014, 5), 'bp-casa.xml'))
       if p['id'].startswith(C['RC_CASA'])]
assert len(bpc) == 1
PLANTA = [tuple(float(t) for t in loc(la, lo)) for la, lo in bpc[0]['anillos'][0][:-1]]
rc = C['rect_orientado'](PLANTA)
sube = math.radians(CASA_J['ladera']['subeHacia'])
arriba = np.array([math.sin(sube), -math.cos(sube)])           # hacia dónde sube la ladera (x este, z sur)
mejor = None
for k in range(4):
    a = rc['ang'] + k * math.pi / 2
    v = np.array([-math.sin(a), math.cos(a)])
    if mejor is None or v @ arriba > mejor[1]: mejor = (a, float(v @ arriba))
ANG = (mejor[0] + math.pi) % (2 * math.pi) - math.pi
ca, sa = math.cos(ANG), math.sin(ANG)
def a_uv(x, z): return ((x - rc['cx']) * ca + (z - rc['cz']) * sa, -(x - rc['cx']) * sa + (z - rc['cz']) * ca)
def mundo(u, v): return (rc['cx'] + u * ca - v * sa, rc['cz'] + u * sa + v * ca)
UV = [a_uv(x, z) for x, z in PLANTA]
LARGO = max(u for u, v in UV) - min(u for u, v in UV); FONDO = max(v for u, v in UV) - min(v for u, v in UV)
# cotas: la calle de abajo (delante de la fachada) y la de arriba (detrás)
y_bajo = float(np.median([H(*mundo(u, -FONDO / 2 - d)) for u in np.linspace(-LARGO / 2, LARGO / 2, 5) for d in (1.5, 3.0, 4.5)]))
y_alto = float(np.median([H(*mundo(u, FONDO / 2 + d)) for u in np.linspace(-LARGO / 2, LARGO / 2, 5) for d in (5.0, 7.0, 9.0)]))
PISO = 2.85
Y0 = round(y_bajo, 2)                                          # suelo de la planta baja (El Cascayu), a pie de calle
Y_TERRAZA = round(Y0 + 0.15 + 2 * PISO, 2)                     # suelo de la planta de arriba (La Riestra) y su terraza
casa = {
    'x': round(rc['cx'], 2), 'z': round(rc['cz'], 2), 'ang': round(ANG, 4), 'largo': round(LARGO, 2), 'fondo': round(FONDO, 2),
    'rumboFachada': round((math.degrees(math.atan2(-arriba[0], arriba[1])) + 360) % 360, 1),
    'planta': [[round(u, 2), round(v, 2)] for u, v in UV],
    'sueloBajo': Y0, 'sueloAlto': round(y_alto, 2), 'terraza': Y_TERRAZA, 'piso': PISO,
    'cota': CASA_J['cota'], 'catastro': CASA_J['catastro'],
}
# rumbo de la fachada de abajo (−v), en grados desde el norte
fv = np.array([sa, -ca])                                       # −v en la escena (x este, z sur)
casa['rumboFachada'] = round((math.degrees(math.atan2(fv[0], -fv[1])) + 360) % 360, 1)
print(f"la casa: {LARGO:.1f} × {FONDO:.1f} m · la fachada de las tres plantas mira al {casa['rumboFachada']}° · calle de abajo {y_bajo:.1f} m · "
      f"calle de arriba {y_alto:.1f} m · planta alta y terraza a {Y_TERRAZA:.1f} m")


# El MDT05 es el suelo desnudo con los edificios quitados e interpolados: en una ladera del 34 % no hay sitio para
# la casa. En la caja de detalle (2 m) se hace lo que hicieron al construirla: una plataforma a pie de la calle de
# abajo delante de la fachada (7 m) y bajo la casa, y la terraza de arriba recortada a la cota de la planta alta.
# Es el único retoque del relieve (ver LUGAR.md).
def explana(Xg, Zg, h):
    u = (Xg - rc['cx']) * ca + (Zg - rc['cz']) * sa; v = -(Xg - rc['cx']) * sa + (Zg - rc['cz']) * ca
    hu = LARGO / 2 + 1.0
    def peso(u0, u1, v0, v1, borde):
        du = np.maximum(np.maximum(u0 - u, u - u1), 0); dv = np.maximum(np.maximum(v0 - v, v - v1), 0)
        w = np.clip(1 - np.hypot(du, dv) / borde, 0, 1); return w * w * (3 - 2 * w)
    w1 = peso(-hu, hu, -FONDO / 2 - 7.0, FONDO / 2 - 0.5, 4.0)           # la plataforma de abajo y el hueco de la casa
    h2 = h * (1 - w1) + Y0 * w1
    w2 = peso(-hu, hu, FONDO / 2 - 0.5, FONDO / 2 + 4.5, 3.0)           # la terraza de arriba: solo se rebaja
    h3 = np.where(h2 > Y_TERRAZA, h2 * (1 - w2) + Y_TERRAZA * w2, h2)
    print('  explanación de la casa: el relieve cambia como mucho', round(float(np.abs(h3 - h).max()), 1), 'm en', int((np.abs(h3 - h) > 0.05).sum()), 'celdas de 2 m')
    return h3


# ------------------------------------------------------------------ alturas
rasters = {}
def raster(nombre, x0, x1, z0, z1, paso, prec, archivo=None, suav=0, retoque=None):
    Xg, Zg = rejilla(x0, x1, z0, z1, paso)
    h = alt_xz(Xg, Zg)
    if retoque: h = retoque(Xg, Zg, h)
    if suav: h = ndimage.gaussian_filter(h, suav)
    assert not np.isnan(h).any(), 'huecos en el MDT de ' + nombre
    archivo = archivo or f'alturas-{nombre}.png'
    png_alturas(h, archivo, prec)
    rasters[nombre] = {'x0': x0, 'z0': z0, 'x1': x1, 'z1': z1, 'w': Xg.shape[1], 'h': Xg.shape[0], 'archivo': archivo}
    print('alturas', nombre, Xg.shape[1], 'x', Xg.shape[0], f'{h.min():.0f}-{h.max():.0f} m')
    return h


HV = raster('valle', X0, X1, Z0, Z1, 25.0, 0.5)
raster('valle50', X0, X1, Z0, Z1, 50.0, 0.5, suav=0.5)
raster('casa', -CERCA, CERCA, -CERCA, CERCA, 2.0, 0.1, retoque=explana)
raster('vega', VEGA[0] - VEGA_CERCA, VEGA[0] + VEGA_CERCA, VEGA[1] - VEGA_CERCA, VEGA[1] + VEGA_CERCA, 5.0, 0.1)
hl = raster('lejos', LEJOS[0], LEJOS[1], LEJOS[2], LEJOS[3], 400.0, 0.5, suav=0.6)
a = int(math.floor((X0 - LEJOS[0]) / 400)) + 1; b = int(math.ceil((X1 - LEJOS[0]) / 400)) - 1
c = int(math.floor((Z0 - LEJOS[2]) / 400)) + 1; d = int(math.ceil((Z1 - LEJOS[2]) / 400)) - 1
rasters['lejos']['hueco'] = [a, c, b, d]                # celdas tapadas por la caja de la escena (con una de solape)


# ------------------------------------------------------------------ ortofotos (WMTS del PNOA, teselas en caché)
def tesela(zoom, cc, rr):
    f = CACHE / f'wmts{zoom}' / f'{cc}-{rr}.jpg'
    if f.exists() and f.stat().st_size > 300:
        return f
    f.parent.mkdir(exist_ok=True)
    url = ('https://www.ign.es/wmts/pnoa-ma?layer=OI.OrthoimageCoverage&style=default&tilematrixset=GoogleMapsCompatible'
           f'&Service=WMTS&Request=GetTile&Version=1.0.0&Format=image/jpeg&TileMatrix={zoom}&TileCol={cc}&TileRow={rr}')
    bajar(url, f, minimo=300, espera=1)
    return f


def wmts_caja(x0, x1, z0, z1, zoom, W, Hh, nombre):
    f = CACHE / (nombre + '.png')
    if f.exists():
        return Image.open(f).convert('RGB')
    (N, O), (S, E) = geo(x0, z0), geo(x1, z1)
    n = 2 ** zoom
    tx = lambda lon: (np.asarray(lon, np.float64) + 180) / 360 * n
    ty = lambda lat: (1 - np.arcsinh(np.tan(np.radians(np.asarray(lat, np.float64)))) / np.pi) / 2 * n
    tx0, tx1, ty0, ty1 = float(tx(O)), float(tx(E)), float(ty(N)), float(ty(S))
    cols = range(int(tx0), int(tx1) + 1); filas = range(int(ty0), int(ty1) + 1)
    pares = [(cc, rr) for cc in cols for rr in filas]
    with ThreadPoolExecutor(4) as ex:
        list(ex.map(lambda p: tesela(zoom, *p), pares))
    lienzo = Image.new('RGB', (len(cols) * 256, len(filas) * 256))
    for i, cc in enumerate(cols):
        for j, rr in enumerate(filas):
            lienzo.paste(Image.open(tesela(zoom, cc, rr)).convert('RGB'), (i * 256, j * 256))
    A = np.asarray(lienzo, np.float32)
    # se sobremuestrea ×2 y se reduce con Lanczos (el WMTS viene en Mercator; la escena, en metros locales)
    W2, H2 = W * 2, Hh * 2
    lat = float(N) - (np.arange(H2) + 0.5) / H2 * (float(N) - float(S)); lon = float(O) + (np.arange(W2) + 0.5) / W2 * (float(E) - float(O))
    py = (ty(lat) - int(ty0)) * 256 - 0.5; px = (tx(lon) - int(tx0)) * 256 - 0.5
    PY, PX = np.meshgrid(py, px, indexing='ij')
    out = np.stack([ndimage.map_coordinates(A[..., k], [PY, PX], order=1, mode='nearest') for k in range(3)], -1)
    im = Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).resize((W, Hh), Image.LANCZOS)
    im.save(f); print('ortofoto', nombre, im.size, len(pares), 'teselas z' + str(zoom)); return im


def webp(im, nombre, q):
    im.save(OUT / nombre, quality=q, method=6)


orto = {}
# base: toda la caja a ~11,7 m/px (lo primero que se ve, y lo único fuera del corredor)
base = wmts_caja(X0, X1, Z0, Z1, 13, 1024, 1536, 'pnoa-base')
webp(base, 'orto-base.webp', 66)
orto['base'] = {'x0': X0, 'z0': Z0, 'x1': X1, 'z1': Z1, 'archivo': 'orto-base.webp'}
# bloques del corredor: los que quedan a menos de 1,3 km del camino, a ~2,9 m/px (y a ~5,9 en el móvil)
bw, bh = (X1 - X0) / NBX, (Z1 - Z0) / NBZ
dens = np.arange(0, S_TOT, 0.02); dx_ = np.interp(dens, rkm, rx); dz_ = np.interp(dens, rkm, rz)
bloques = []
for j in range(NBZ):
    for i in range(NBX):
        bx0, bz0 = X0 + i * bw, Z0 + j * bh
        dd = np.hypot(np.clip(dx_, bx0, bx0 + bw) - dx_, np.clip(dz_, bz0, bz0 + bh) - dz_)
        k = int(dd.argmin())
        bq = {'i': i, 'j': j, 'x0': round(bx0, 1), 'z0': round(bz0, 1), 'x1': round(bx0 + bw, 1), 'z1': round(bz0 + bh, 1), 'dist': round(float(dd[k])), 'km': round(float(dens[k]), 2)}
        if dd[k] < 1300:
            im = wmts_caja(bx0, bx0 + bw, bz0, bz0 + bh, 16, 1024, 1024, f'pnoa-b{i}{j}')
            webp(im, f'orto-b{i}{j}-1024.webp', 68); webp(im.resize((512, 512), Image.LANCZOS), f'orto-b{i}{j}-512.webp', 70)
            bq['archivos'] = {'alta': f'orto-b{i}{j}-1024.webp', 'baja': f'orto-b{i}{j}-512.webp'}
        bloques.append(bq)
print('bloques con ortofoto propia:', sum(1 for bq in bloques if 'archivos' in bq), 'de', len(bloques))
orto['bloques'] = bloques
# lejos: el anillo (~94 m/px), graduado al color de la base y algo desaturado (bruma)
lej = wmts_caja(LEJOS[0], LEJOS[1], LEJOS[2], LEJOS[3], 10, 640, 704, 'pnoa-lejos')
la_ = np.asarray(lej, np.float32); ba_ = np.asarray(base, np.float32)
la_ = (la_ - la_.reshape(-1, 3).mean(0)) / (la_.reshape(-1, 3).std(0) + 1e-3) * ba_.reshape(-1, 3).std(0) + ba_.reshape(-1, 3).mean(0)
g_ = la_.mean(-1, keepdims=True); la_ = g_ + (la_ - g_) * 0.8
webp(Image.fromarray(np.clip(la_, 0, 255).astype(np.uint8)), 'orto-lejos.webp', 66)
orto['lejos'] = {'x0': LEJOS[0], 'z0': LEJOS[2], 'x1': LEJOS[1], 'z1': LEJOS[3], 'archivo': 'orto-lejos.webp'}
# detalle: la casa (z19, ~0,29 m/px) y la vega (z18, ~0,59 m/px)
orto_casa = wmts_caja(-ORTO_CERCA, ORTO_CERCA, -ORTO_CERCA, ORTO_CERCA, 19, 2048, 2048, 'pnoa-casa-z19')
orto_vega = wmts_caja(VEGA[0] - ORTO_CERCA, VEGA[0] + ORTO_CERCA, VEGA[1] - ORTO_CERCA, VEGA[1] + ORTO_CERCA, 18, 1024, 1024, 'pnoa-vega-z18')
webp(orto_vega, 'orto-vega-1024.webp', 72); webp(orto_vega.resize((512, 512), Image.LANCZOS), 'orto-vega-512.webp', 74)
orto['vega'] = {'x0': VEGA[0] - ORTO_CERCA, 'z0': VEGA[1] - ORTO_CERCA, 'x1': VEGA[0] + ORTO_CERCA, 'z1': VEGA[1] + ORTO_CERCA,
                'archivos': {'alta': 'orto-vega-1024.webp', 'baja': 'orto-vega-512.webp'}}


# ------------------------------------------------------------------ Catastro: Bueres (los vecinos de la casa)
(S_, O_), (N_, E_) = geo(-330, 330), geo(330, -330)
bp = C['poligonos'](C['wfs_bu']('BU:BuildingPart', float(S_), float(O_), float(N_), float(E_), 'bp-pueblo.xml'))
print('Catastro: partes de edificio alrededor de la casa:', len(bp))
oc = np.asarray(orto_casa, np.float32); CW = orto_casa.width
def a_px(x, z): return ((np.asarray(x) + ORTO_CERCA) / (2 * ORTO_CERCA) * CW, (np.asarray(z) + ORTO_CERCA) / (2 * ORTO_CERCA) * CW)

mascara = Image.new('L', (CW, CW), 0); dm = ImageDraw.Draw(mascara)
edificios = []
for bq in bp:
    if not bq['anillos']: continue
    pts = [tuple(float(t) for t in loc(la, lo)) for la, lo in bq['anillos'][0]]
    if pts[0] == pts[-1]: pts = pts[:-1]
    es_casa = bq['id'].startswith(C['RC_CASA'])
    cx, cz = np.mean(pts, 0)
    if abs(cx) > 300 or abs(cz) > 300: continue
    for dz in (0.0, -0.8, -1.6):                   # para borrar el tejado de la foto (el edificio va en 3D)
        dm.polygon([tuple(map(float, a_px(x, z + dz))) for x, z in pts], fill=255)
    if es_casa or C['area'](pts) < 6: continue
    mk = Image.new('L', (CW, CW), 0)
    ImageDraw.Draw(mk).polygon([tuple(map(float, a_px(x, z - 0.8))) for x, z in pts], fill=255)
    mkA = ndimage.binary_erosion(np.asarray(mk) > 0, iterations=4)
    col = np.median(oc[mkA], 0) if mkA.sum() > 30 else np.array([120, 92, 80], np.float32)
    suelo = alt_xz(np.array([p[0] for p in pts]), np.array([p[1] for p in pts]))
    edificios.append({'id': bq['id'], 'pisos': bq['pisos'] or 1, 'anillo': [[round(x, 2), round(z, 2)] for x, z in pts], 'rect': {k: float(v) for k, v in C['rect_orientado'](pts).items()},
                      'suelo': round(float(suelo.min()), 2), 'sueloMax': round(float(suelo.max()), 2),
                      'tejado': '#%02x%02x%02x' % tuple(int(v) for v in np.clip(col, 0, 255)), 'area': round(C['area'](pts), 1)})
print('edificios de Bueres en 3D:', len(edificios))
# los vecinos pegados a la casa (se dibujan igual; se dejan apuntados para la comprobación)
pegados = [e['id'] for e in edificios if min(math.hypot(x - px, z - pz) for x, z in e['anillo'] for px, pz in PLANTA) < 1.5]
print('  pegados a la casa:', pegados)

# la ortofoto de la casa sin tejados (relleno por convolución normalizada)
m = ndimage.binary_dilation(np.asarray(mascara) > 0, iterations=4)
a_ = oc.copy(); peso = (~m).astype(np.float32)
for sigma in (4, 8, 16, 32):
    num = np.stack([ndimage.gaussian_filter(a_[..., k] * peso, sigma) for k in range(3)], -1)
    den = ndimage.gaussian_filter(peso, sigma)[..., None]
    hueco = m & (den[..., 0] > 0.15)
    a_[hueco] = (num / np.maximum(den, 1e-4))[hueco]; peso = np.maximum(peso, hueco.astype(np.float32)); m = m & ~hueco
orto_c2 = Image.fromarray(np.clip(a_, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.4))
webp(orto_c2, 'orto-casa-2048.webp', 72); webp(orto_c2.resize((1024, 1024), Image.LANCZOS), 'orto-casa-1024.webp', 74)
orto['casa'] = {'x0': -ORTO_CERCA, 'z0': -ORTO_CERCA, 'x1': ORTO_CERCA, 'z1': ORTO_CERCA, 'archivos': {'alta': 'orto-casa-2048.webp', 'baja': 'orto-casa-1024.webp'}}

# la vega: el Refugio de Brañagallones (planta de OpenStreetMap; el Catastro no lo tiene como urbano)
root = ET.parse(CACHE / 'osm-caja.osm').getroot()
NOD = {n.get('id'): (float(n.get('lat')), float(n.get('lon'))) for n in root.iter('node')}
refugio = []
for w in root.iter('way'):
    t = {q.get('k'): q.get('v') for q in w.findall('tag')}
    if 'building' not in t: continue
    pts = [tuple(float(v) for v in loc(*NOD[nd.get('ref')])) for nd in w.findall('nd') if nd.get('ref') in NOD][:-1]
    if len(pts) < 3: continue
    cx, cz = np.mean(pts, 0)
    if math.hypot(cx - VEGA[0], cz - VEGA[1]) > 350: continue
    suelo = alt_xz(np.array([p[0] for p in pts]), np.array([p[1] for p in pts]))
    refugio.append({'id': 'way/' + w.get('id'), 'nombre': t.get('name', ''), 'anillo': [[round(x, 2), round(z, 2)] for x, z in pts], 'rect': {k: float(v) for k, v in C['rect_orientado'](pts).items()},
                    'suelo': round(float(suelo.min()), 2), 'sueloMax': round(float(suelo.max()), 2), 'pisos': 2 if 'Refugio' in t.get('name', '') else 1})
print('edificios de la vega (OSM):', [(e['id'], e['nombre'], round(e['rect']['lu'], 1), round(e['rect']['lv'], 1)) for e in refugio])


# ------------------------------------------------------------------ cumbres con nombre (OpenStreetMap, natural=peak)
Q = '[out:json][timeout:50];(node["natural"~"^(peak|saddle)$"]["name"](42.95,-5.55,43.33,-5.10););out;'
ovf = CACHE / 'ov-cumbres.json'
if not ovf.exists():
    for srv in ('overpass-api.de', 'overpass.kumi.systems', 'overpass.private.coffee'):
        try:
            bajar(f'https://{srv}/api/interpreter?data=' + urllib.parse.quote(Q), ovf, intentos=2, minimo=5000); break
        except SystemExit:
            continue
cum = []
for e in json.loads(ovf.read_text(encoding='utf-8'))['elements']:
    t = e['tags']
    if t.get('natural') != 'peak': continue
    try: ele = float(t.get('ele', '').replace(',', '.'))
    except ValueError: continue
    x, z = (float(v) for v in loc(e['lat'], e['lon']))
    if not (LEJOS[0] < x < LEJOS[1] and LEJOS[2] < z < LEJOS[3]): continue
    dentro = X0 < x < X1 and Z0 < z < Z1
    lejos_ = math.hypot(x, z) / 1000
    if ele < (1150 if dentro else 1850) or (not dentro and lejos_ > 22): continue
    cum.append({'nombre': t['name'], 'ele': round(ele), 'x': round(x, 1), 'z': round(z, 1), 'osm': 'node/' + str(e['id']), 'cerca': dentro})
cum.sort(key=lambda c_: -c_['ele'])
# las de Redes (dentro de la escena): separadas al menos 0,8 km, hasta 16; las lejanas (el anillo): separadas 4 km, hasta 6,
# siempre con Tiatordos y el Retriñón, que nombra su web. Los rótulos se ocultan solos si el relieve los tapa.
cumbres = []
nombra = ('Pico Tiatordos', 'Pico el Retriñón')
for c_ in sorted(cum, key=lambda c_: (c_['nombre'] not in nombra, -c_['ele'])):
    grupo = [o for o in cumbres if o['cerca'] == c_['cerca']]
    if len(grupo) >= (16 if c_['cerca'] else 6): continue
    if all(math.hypot(c_['x'] - o['x'], c_['z'] - o['z']) > (800 if c_['cerca'] else 4000) for o in grupo):
        c_['y'] = round(H(c_['x'], c_['z']) if c_['cerca'] else float(ndimage.map_coordinates(hl, [[(c_['z'] - LEJOS[2]) / 400], [(c_['x'] - LEJOS[0]) / 400]], order=1)[0]), 1)
        cumbres.append(c_)
cumbres.sort(key=lambda c_: (not c_['cerca'], -c_['ele']))
print('cumbres rotuladas (OSM):', ', '.join(f"{c_['nombre']} {c_['ele']} (MDT {c_['y']:.0f})" for c_ in cumbres))


# ------------------------------------------------------------------ el camino y los hitos en la escena
PASO = 12.0                                         # un punto cada 12 m (para la cinta sobre el relieve)
sk = np.arange(0, S_TOT * 1000 + PASO, PASO) / 1000; sk[-1] = S_TOT
if KM_PISTA not in sk: sk = np.sort(np.append(sk, KM_PISTA))
cx_ = np.interp(sk, rkm, rx); cz_ = np.interp(sk, rkm, rz)
cinta = [[round(float(x), 1), round(float(z), 1), round(float(k), 3)] for x, z, k in zip(cx_, cz_, sk)]
hitos = []
for h in RUTA_J['hitos']:
    x, z = loc(h['lat'], h['lon'])
    hitos.append({'nombre': h['nombre'], 'km': h['km'], 'tipo': h['tipo'], 'cota': h['cota'], 'x': round(float(x), 1), 'z': round(float(z), 1),
                  'y': round(H(float(x), float(z)), 1), 'detalle': h.get('detalle', '')})


# ------------------------------------------------------------------ el vuelo de la cámara
# p 0 → P_SALE: la casa de cerca.  P_SALE → P_LLEGA: sigue el camino (km 0 → final).  P_LLEGA → 1: la vega.
P_SALE, P_LLEGA = 0.13, 0.92
ds = 10.0
s = np.arange(-3000, S_TOT * 1000 + 3000 + ds, ds)
sx = np.interp(s, rkm * 1000, rx); sz = np.interp(s, rkm * 1000, rz)
def rumbo_medio(a, b): v = np.array([np.interp(b, rkm * 1000, rx) - np.interp(a, rkm * 1000, rx), np.interp(b, rkm * 1000, rz) - np.interp(a, rkm * 1000, rz)]); return v / np.hypot(*v)
d_ini = rumbo_medio(0, 1500); d_fin = rumbo_medio(S_TOT * 1000 - 900, S_TOT * 1000)
antes = s < 0; desp = s > S_TOT * 1000
sx[antes] = rx[0] + d_ini[0] * s[antes]; sz[antes] = rz[0] + d_ini[1] * s[antes]
sx[desp] = rx[-1] + d_fin[0] * (s[desp] - S_TOT * 1000); sz[desp] = rz[-1] + d_fin[1] * (s[desp] - S_TOT * 1000)
gs = lambda v, sig: ndimage.gaussian_filter1d(v, sig / ds, mode='nearest')
ax_, az_ = gs(sx, 400), gs(sz, 400)                 # el camino suavizado (las revueltas no marean a la cámara)
i_de = lambda mm: np.clip(((mm - s[0]) / ds).astype(int), 0, len(s) - 1)
ii = np.arange(len(s))
dxv = ax_[np.clip(ii + 90, 0, len(s) - 1)] - ax_[np.clip(ii - 30, 0, len(s) - 1)]; dzv = az_[np.clip(ii + 90, 0, len(s) - 1)] - az_[np.clip(ii - 30, 0, len(s) - 1)]
nn = np.hypot(dxv, dzv); dxv /= nn; dzv /= nn
ATRAS, ALTO = 520.0, 250.0
camx = gs(ax_ - ATRAS * dxv, 300); camz = gs(az_ - ATRAS * dzv, 300)
mirx = ax_[np.clip(ii + 45, 0, len(s) - 1)]; mirz = az_[np.clip(ii + 45, 0, len(s) - 1)]
miry = alt_xz(mirx, mirz)
suelo_ruta = alt_xz(sx, sz)
tope = np.full(len(s), -1e9)
for ddx, ddz in [(0, 0)] + [(250 * math.cos(t), 250 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 8, endpoint=False)] + [(120 * math.cos(t), 120 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 6, endpoint=False)]:
    tope = np.maximum(tope, alt_xz(camx + ddx, camz + ddz))
camy = np.maximum(gs(suelo_ruta, 300) + ALTO, tope + 110)
# la marca del punto actual tiene que verse: si el relieve tapa la línea cámara → camino, la cámara sube
for vuelta in range(16):
    malo = np.zeros(len(s), bool)
    for t in np.linspace(0.08, 0.95, 24):
        lx = camx + (sx - camx) * t; lz = camz + (sz - camz) * t; ly = camy + (suelo_ruta + 4 - camy) * t
        malo |= alt_xz(lx, lz) > ly - 6
    if not malo.any(): break
    camy = camy + 25 * ndimage.maximum_filter1d(malo.astype(float), 41)
print('  vuelo: puntos con el camino tapado tras subir la cámara:', int(malo.sum()), '(vueltas:', vuelta + 1, ')')
camy = gs(ndimage.maximum_filter1d(camy, 41), 300)


def P(u, v, alto): x, z = mundo(u, v); return [round(x, 1), round(Y0 + alto, 1), round(z, 1)]


# la casa: empieza abajo, en la calle de delante de la fachada (como su foto «portiella-1»: desde abajo, la casa
# subiendo), se retira ladera abajo y sube hasta ver Bueres en su ladera y el valle del Nalón
claves = [
    (0.000, P(-4.5, -FONDO / 2 - 15.5, 1.7), P(0.4, 0, 5.6), 0.0),
    (0.040, P(-14, -FONDO / 2 - 30, 7.0), P(0.6, 0, 5.0), 0.0),
    (0.075, P(-36, -FONDO / 2 - 78, 32), P(0, 6, 3.0), 0.0),
    (0.105, P(-60, -FONDO / 2 - 200, 115), P(10, 40, 0), 0.0),
]
k0 = int(i_de(np.array([0.0]))[0]); k1 = int(i_de(np.array([S_TOT * 1000]))[0])
ks = list(range(k0, k1, 25)) + [k1]                 # una clave cada 250 m de camino
for k in ks:
    f = (s[k] / 1000) / S_TOT
    claves.append((round(P_SALE + (P_LLEGA - P_SALE) * f, 5), [round(float(camx[k]), 1), round(float(camy[k]), 1), round(float(camz[k]), 1)],
                   [round(float(mirx[k]), 1), round(float(miry[k]) + 20, 1), round(float(mirz[k]), 1)], round(float(s[k] / 1000), 3)))
# la vega: baja sobre ella desde el norte y se queda mirando al suroeste (rumbo 205°): la vega y el refugio delante y,
# detrás, las cumbres más altas de Redes (Peña el Viento y Les Rapaines a la derecha, Las Planas a la izquierda).
# La pista llega a la vega con rumbo 160°: el giro es suave.
RUMBO_FINAL = 205.0
dv_ = np.array([math.sin(math.radians(RUMBO_FINAL)), -math.cos(math.radians(RUMBO_FINAL))])
e1 = (VEGA[0] - dv_[0] * 900, VEGA[1] - dv_[1] * 900); e2 = (VEGA[0] - dv_[0] * 500, VEGA[1] - dv_[1] * 500)
mira_f = (VEGA[0] + dv_[0] * 1200, VEGA[1] + dv_[1] * 1200)
claves.append((0.965, [round(e1[0], 1), round(H(*e1) + 170, 1), round(e1[1], 1)], [round(VEGA[0], 1), round(H(*VEGA) + 20, 1), round(VEGA[1], 1)], S_TOT))
# la mira, a la altura que deja la vega 12° por debajo del centro del encuadre (y las cumbres arriba)
y2 = H(*e2) + 70; a_vega = math.atan2(H(*VEGA) + 3 - y2, 500.0); y_mira = y2 + 1700 * math.tan(a_vega + math.radians(12))
claves.append((1.0, [round(e2[0], 1), round(y2, 1), round(e2[1], 1)], [round(mira_f[0], 1), round(y_mira, 1), round(mira_f[1], 1)], S_TOT))
# la cuarta clave de la casa, entre la tercera y la primera del camino (la cámara se retira sin dar la vuelta de golpe)
k3, kc = claves[2], claves[4]
claves[3] = (0.105, [round(k3[1][i] * 0.45 + kc[1][i] * 0.55, 1) for i in range(3)], P(4, 10, 2.0), 0.0)
vuelo = [{'p': c_[0], 'pos': c_[1], 'mira': c_[2], 'km': c_[3]} for c_ in claves]


def monotona(ps, vs):
    k = len(ps); dd = [(vs[i + 1] - vs[i]) / (ps[i + 1] - ps[i]) for i in range(k - 1)]; mm = [0.0] * k
    for i in range(1, k - 1):
        if dd[i - 1] * dd[i] <= 0: continue
        h0, h1 = ps[i] - ps[i - 1], ps[i + 1] - ps[i]
        mm[i] = 3 * (h0 + h1) / ((2 * h1 + h0) / dd[i - 1] + (h1 + 2 * h0) / dd[i])
    ps = np.array(ps); vs = np.array(vs); mm = np.array(mm)
    def f(p):
        j = np.clip(np.searchsorted(ps, p, side='right') - 1, 0, k - 2)
        h = ps[j + 1] - ps[j]; t = np.clip((p - ps[j]) / h, 0, 1)
        return (2 * t**3 - 3 * t**2 + 1) * vs[j] + (t**3 - 2 * t**2 + t) * h * mm[j] + (-2 * t**3 + 3 * t**2) * vs[j + 1] + (t**3 - t**2) * h * mm[j + 1]
    return f


def holgura(vu, n=6000):
    ps = [v['p'] for v in vu]
    fx_, fy_, fz_ = (monotona(ps, [v['pos'][i] for v in vu]) for i in range(3))
    Pp = np.linspace(0, 1, n)
    xs_, zs_ = fx_(Pp), fz_(Pp)
    # junto a la casa manda el relieve fino (la explanación): el de 25 m no ve la calle de abajo
    hh = alt_xz(xs_, zs_)
    cerca_ = (np.abs(xs_) < CERCA - 10) & (np.abs(zs_) < CERCA - 10)
    if cerca_.any():
        hc = ndimage.map_coordinates(HC, [(zs_[cerca_] + CERCA) / 2.0, (xs_[cerca_] + CERCA) / 2.0], order=1)
        hh[cerca_] = hc
    return fy_(Pp) - hh, Pp


HC = None
Xg_, Zg_ = rejilla(-CERCA, CERCA, -CERCA, CERCA, 2.0); HC = explana(Xg_, Zg_, alt_xz(Xg_, Zg_))
minimo = lambda Pp: np.where(Pp < 0.05, 1.2, np.where(Pp < 0.11, 10.0, np.where(Pp > 0.985, 40.0, np.where(Pp > 0.95, 60.0, 70.0))))
for vuelta in range(40):
    hol, Pp = holgura(vuelo)
    falta = hol - minimo(Pp)
    if falta.min() >= 0: break
    k = int(falta.argmin()); j = min(range(len(vuelo)), key=lambda i: abs(vuelo[i]['p'] - Pp[k]))
    vuelo[j]['pos'][1] = round(vuelo[j]['pos'][1] + max(5.0 if Pp[k] < 0.05 else 15.0, -float(falta[k]) + 3), 1)
hol, Pp = holgura(vuelo)
print(f'vuelo: {len(vuelo)} claves · holgura mínima sobre el relieve: {hol[Pp < 0.05].min():.1f} m (casa) · {hol[(Pp >= 0.11) & (Pp <= 0.95)].min():.0f} m (camino) · {hol[Pp > 0.95].min():.0f} m (vega)')
print('  altura de la cámara sobre el camino, cada 2 km:', [round(float(camy[int(i_de(np.array([mm * 1000.0]))[0])] - suelo_ruta[int(i_de(np.array([mm * 1000.0]))[0])])) for mm in range(0, 25, 2)])

# en el último plano, la vega y el refugio tienen que caer dentro del encuadre
c_ = np.array(vuelo[-1]['pos']); t_ = np.array(vuelo[-1]['mira'])
def ang_h(v): return math.degrees(math.atan2(v[0], -v[2]))
def ang_v(v): return math.degrees(math.atan2(v[1], math.hypot(v[0], v[2])))
for nombre, (qx, qz) in (('la vega', VEGA), ('el refugio', DEST)):
    q_ = np.array([qx, H(qx, qz) + 3, qz])
    dh_, dv2 = ang_h(q_ - c_) - ang_h(t_ - c_), ang_v(q_ - c_) - ang_v(t_ - c_)
    print(f'  plano final: {nombre} a {np.linalg.norm(q_ - c_):.0f} m, {dh_:+.1f}° en horizontal y {dv2:+.1f}° en vertical respecto al centro')
    assert abs(dh_) < 18 and abs(dv2) < 16, nombre + ' se sale del último plano'


def dentro_pol(x, z, an):
    c2 = False
    for i in range(len(an)):
        (x1, z1), (x2, z2) = an[i], an[i - 1]
        if (z1 > z) != (z2 > z) and x < (x2 - x1) * (z - z1) / (z2 - z1) + x1: c2 = not c2
    return c2


for v in vuelo[:3]:
    assert not any(dentro_pol(v['pos'][0], v['pos'][2], e['anillo']) for e in edificios), 'la cámara cae dentro de un edificio'
    print('  clave p =', v['p'], '· cámara a', round(v['pos'][1] - float(ndimage.map_coordinates(HC, [[(v['pos'][2] + CERCA) / 2], [(v['pos'][0] + CERCA) / 2]], order=1)[0]), 1),
          'm del suelo ·', round(min(math.hypot(v['pos'][0] - x, v['pos'][2] - z) for e in edificios for x, z in e['anillo']), 1), 'm del edificio vecino más cercano')

escena = {
    'caja': {'x0': X0, 'z0': Z0, 'x1': X1, 'z1': Z1}, 'kx': round(KX, 2), 'kz': KZ, 'lat': CASA[0], 'lon': CASA[1],
    'casa': casa, 'destino': {'x': round(DEST[0], 1), 'z': round(DEST[1], 1), 'y': round(H(*DEST), 1), 'cota': RUTA_J['destino']['cota']},
    'vega': {'x': round(VEGA[0], 1), 'z': round(VEGA[1], 1), 'y': round(H(*VEGA), 1)},
    'kmTotal': RUTA_J['kmTotal'], 'kmFinal': S_TOT, 'kmPista': KM_PISTA, 'minutosCoche': RUTA_J['tramos'][0]['minutosCoche'],
    'rasters': rasters, 'orto': orto, 'edificios': edificios, 'refugio': refugio, 'cumbres': cumbres,
    'cinta': cinta, 'hitos': hitos, 'vuelo': vuelo, 'tramos': {'sale': P_SALE, 'llega': P_LLEGA},
    'fuente': 'scripts/lugar-datos.py (agente Lugar 3D)', 'fecha': time.strftime('%Y-%m-%d'),
}
(DATA / 'lugar-escena.json').write_text(json.dumps(escena, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
print('escrito data/lugar-escena.json', (DATA / 'lugar-escena.json').stat().st_size // 1024, 'KB')
tot = sum(f.stat().st_size for f in OUT.iterdir())
print('img/lugar/:', len(list(OUT.iterdir())), 'ficheros ·', tot // 1024, 'KB')

# imagen de comprobación (no va a la web): la ortofoto de la casa con su planta, los vecinos y las primeras cámaras
if len(sys.argv) > 1:
    L = 45.0; k0_ = int((ORTO_CERCA - L) / (2 * ORTO_CERCA) * CW); k1_ = CW - k0_
    im = orto_casa.crop((k0_, k0_, k1_, k1_)).resize((1100, 1100), Image.LANCZOS); dr = ImageDraw.Draw(im)
    px = lambda x, z: ((x + L) / (2 * L) * 1100, (z + L) / (2 * L) * 1100)
    dr.line([px(*mundo(u, v)) for u, v in UV + UV[:1]], fill=(255, 220, 0), width=3)
    fa = [px(*mundo(u, -FONDO / 2)) for u in (-LARGO / 2, LARGO / 2)]; dr.line(fa, fill=(255, 0, 0), width=5)          # la fachada de abajo
    te = [px(*mundo(u, v)) for u, v in ((-LARGO / 2, FONDO / 2), (LARGO / 2, FONDO / 2), (LARGO / 2, FONDO / 2 + 4.5), (-LARGO / 2, FONDO / 2 + 4.5), (-LARGO / 2, FONDO / 2))]
    dr.line(te, fill=(255, 0, 255), width=2)
    for e in edificios: dr.line([px(x, z) for x, z in e['anillo'] + e['anillo'][:1]], fill=(0, 220, 255), width=1)
    for v in vuelo[:3]: x, y = px(v['pos'][0], v['pos'][2]); dr.ellipse((x - 6, y - 6, x + 6, y + 6), outline=(255, 255, 255), width=2)
    im.save(sys.argv[1], quality=90); print('comprobación en', sys.argv[1])
