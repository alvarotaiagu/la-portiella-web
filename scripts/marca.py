# Favicons, logo, manifest e imagen og (1200×630).
#   python -I -X utf8 scripts/marca.py   → marca/*, manifest.json, img/og.jpg
# - El LOGO del cliente va TAL CUAL (encargo: no se redibuja; su chalé no es su casa): el de color para el favicon y el
#   blanco para el pie oscuro. Se reducen, nunca se amplían.
# - La imagen og: su foto de la casa (portiella-1, 1600 px: se recorta 1200×630 sin ampliar) con la portiella delante,
#   los palos de castaño dibujados con la misma receta que la portada, y el nombre en Sofia Sans Extra Condensed.
import json, math, random
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter

RAIZ = Path(__file__).resolve().parent.parent
O = RAIZ / 'ref/origen/web'
(RAIZ / 'marca').mkdir(exist_ok=True)
FONDO = '#ECEDE9'
MONTE = '#18201B'
ROJO = '#A9454B'

logo = Image.open(O / 'logo-casa-portiella.png').convert('RGBA')
blanco = Image.open(O / 'logo-casa-blanco-portiella.png').convert('RGBA')
bb = blanco.getbbox(); blanco = blanco.crop(bb)
bl = logo.getbbox(); logo = logo.crop(bl)
logo.save(RAIZ / 'marca/logo.png')
w = 240; blanco.resize((w, round(blanco.height * w / blanco.width)), Image.LANCZOS).save(RAIZ / 'marca/logo-blanco.png')
print('logo', logo.size, 'blanco →', w, round(blanco.height * w / blanco.width))
fav = Image.open(O / 'cropped-favicon-portiella.png').convert('RGBA')
for lado, f in [(32, 'favicon-32.png'), (180, 'apple-touch-icon.png'), (512, 'icono-512.png')]:
    im = Image.new('RGBA', (lado, lado), FONDO)
    r = fav.resize((lado, lado), Image.LANCZOS)
    im.alpha_composite(r)
    im.convert('RGB').save(RAIZ / 'marca' / f)
# favicon SVG: el suyo incrustado (64 px)
import base64, io
buf = io.BytesIO(); fav.resize((64, 64), Image.LANCZOS).save(buf, 'PNG')
(RAIZ / 'marca/favicon.svg').write_text('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="' + FONDO + '"/><image width="64" height="64" href="data:image/png;base64,' + base64.b64encode(buf.getvalue()).decode() + '"/></svg>\n', encoding='utf-8')
(RAIZ / 'manifest.json').write_text(json.dumps({
    'name': 'La Portiella · Apartamentos rurales en Bueres', 'short_name': 'La Portiella', 'lang': 'es', 'start_url': './',
    'display': 'browser', 'background_color': FONDO, 'theme_color': ROJO,
    'icons': [{'src': 'marca/icono-512.png', 'sizes': '512x512', 'type': 'image/png'}, {'src': 'marca/apple-touch-icon.png', 'sizes': '180x180', 'type': 'image/png'}]},
    ensure_ascii=False, indent=1), encoding='utf-8')

# ---- og: 1200 × 630, recorte de la foto a su tamaño
foto = Image.open(O / 'portiella-1.jpeg').convert('RGB')
og = foto.crop((300, 330, 1500, 960))
d = ImageDraw.Draw(og, 'RGBA')
# la portilla, con la receta de scripts/portilla.mjs: nueve tablas de castaño de anchos y alturas distintos, cabeza
# gastada, veta y nudos, dos travesaños con su canto, la riostra, los flejes y la tranca; a la izquierda, el poste de
# piedra seca. Escala: la portilla mide 1000 u = 620 px.
rnd = random.Random(11)
E = 0.62
X0, SUELO = 590, 630
ALTO = 640 * E
MADERA = [(126, 109, 92), (139, 122, 102), (115, 98, 82), (133, 115, 96)]
# poste de piedra seca
px0, px1 = X0 - 74, X0 - 4
y = 160
grises = [(142, 145, 139), (124, 127, 121), (162, 164, 157), (110, 113, 107), (148, 150, 142)]
d.rectangle([px0, 150, px1, SUELO], fill=(47, 49, 45))
while y < SUELO:
    hh = rnd.randint(22, 36); x = px0 - 2
    while x < px1:
        ww = rnd.randint(22, 34); j = lambda: rnd.uniform(-2, 2)
        d.polygon([(x + 2 + j(), y + 2 + j()), (min(x + ww, px1) - 2 + j(), y + 1 + j()), (min(x + ww, px1) - 1 + j(), y + hh - 2 + j()), (x + 1 + j(), y + hh - 1 + j())], fill=rnd.choice(grises))
        x += ww
    y += hh
d.polygon([(px0 - 6, 162), (px0 - 2, 146), (px1 + 4, 142), (px1 + 8, 160)], fill=(185, 187, 179))
anchos = [66, 60, 72, 58, 68, 63, 70, 61, 66]
libre = (1000 - 28 - sum(anchos)) / 8
x = 14
for k, w in enumerate(anchos):
    arriba = 34 + rnd.random() * 30
    xa, xb = X0 + x * E, X0 + (x + w) * E
    ya, yb = SUELO - ALTO + arriba * E, SUELO - 28 * E
    base = MADERA[k % 4]
    forma = k % 3
    cab = [(xa, ya + 9), ((xa + xb) / 2, ya), (xb, ya + 8)] if forma == 0 else [(xa, ya + 2), (xb, ya + 10)] if forma == 1 else [(xa, ya + 6), ((xa + xb) / 2, ya - 2), (xb, ya + 6)]
    d.polygon(cab + [(xb, yb), (xa, yb)], fill=base + (255,))
    for g in range(6):
        gx = xa + 3 + g * (xb - xa - 6) / 5
        pts = [(gx + rnd.uniform(-1.5, 1.5), yy) for yy in range(int(yb), int(ya + 12), -40)]
        d.line(pts, fill=(78, 64, 52, 110), width=1)
    d.line([(xa, ya + 8), (xa, yb)], fill=(60, 48, 38, 140), width=2)
    d.line([(xb - 1, ya + 8), (xb - 1, yb)], fill=(50, 40, 32, 160), width=2)
    if rnd.random() < 0.7:
        cx, cy = rnd.uniform(xa + 8, xb - 8), rnd.uniform(ya + 60, yb - 60)
        d.ellipse([cx - 3, cy - 6, cx + 3, cy + 6], fill=(62, 51, 41, 200))
    d.rectangle([xa, yb - 40, xb, yb], fill=(59, 58, 42, 70))
    x += w + libre
for ty in (132, 452):
    y0, y1 = SUELO - ALTO + ty * E, SUELO - ALTO + (ty + 50) * E
    d.rectangle([X0, y0, 1200, y1], fill=(122, 105, 87, 255))
    d.line([(X0, y0 + 1), (1200, y0 + 1)], fill=(168, 151, 127, 200), width=2)
    d.rectangle([X0, y1 - 3, 1200, y1], fill=(46, 38, 31, 220))
    d.rectangle([1200 - 210, y0 + 6, 1200, y1 - 6], fill=(43, 40, 37, 255))
    for cx in (1200 - 190, 1200 - 120, 1200 - 50):
        d.ellipse([cx - 4, (y0 + y1) / 2 - 4, cx + 4, (y0 + y1) / 2 + 4], fill=(31, 28, 25, 255))
# riostra
a0 = (X0 + 958 * E, SUELO - ALTO + 452 * E); a1 = (X0 + 52 * E, SUELO - ALTO + 182 * E)
ang = math.atan2(a1[1] - a0[1], a1[0] - a0[0]); nx, ny = -math.sin(ang) * 14, math.cos(ang) * 14
d.polygon([(a0[0] - nx, a0[1] - ny), (a1[0] - nx, a1[1] - ny), (a1[0] + nx, a1[1] + ny), (a0[0] + nx, a0[1] + ny)], fill=(118, 101, 79, 255))
d.line([(a0[0] + nx, a0[1] + ny), (a1[0] + nx, a1[1] + ny)], fill=(46, 38, 31, 220), width=3)
# tranca
ty0, ty1 = SUELO - ALTO + 296 * E, SUELO - ALTO + 330 * E
d.rectangle([X0 - 14, ty0, X0 + 166 * E, ty1], fill=(111, 93, 73, 255))
d.rectangle([X0 + 60, ty0 - 6, X0 + 72, ty1 + 6], outline=(43, 40, 37, 255), width=3)
# velo para el texto
velo = Image.new('L', (1200, 630), 0)
dv = ImageDraw.Draw(velo)
for i in range(620):
    dv.line([(i, 0), (i, 630)], fill=int(205 * (1 - i / 620) ** 1.4))
negro = Image.new('RGB', (1200, 630), (20, 26, 22))
og = Image.composite(negro, og, velo)
d = ImageDraw.Draw(og)
xc = ImageFont.truetype(str(RAIZ / 'ref/raw/fuentes/SofiaSansExtraCondensed.ttf'), 168)
try:
    xc.set_variation_by_axes([820])
except Exception as e:
    print('sin ejes', e)
tx = ImageFont.truetype(str(RAIZ / 'ref/raw/fuentes/SofiaSans.ttf'), 34)
try:
    tx.set_variation_by_axes([520])
except Exception:
    pass
d.text((64, 150), 'La', font=xc, fill='#FFFFFF')
d.text((64, 290), 'Portiella', font=xc, fill='#FFFFFF')
d.text((68, 500), 'Apartamentos rurales en Bueres', font=tx, fill='#FFFFFF')
d.text((68, 546), 'Parque Natural de Redes, Asturias', font=tx, fill='#E6E8E3')
og.save(RAIZ / 'img/og.jpg', quality=86, optimize=True)
print('→ marca/, manifest.json, img/og.jpg')
