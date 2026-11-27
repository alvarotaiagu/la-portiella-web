# Letra AUTOALOJADA: Sofia Sans (SIL Open Font License 1.1), de Lettersoup. Una sola superfamilia en toda la web:
#   - «Sofia Sans Extra Condensed», gruesa, en titulares y el nombre de la portada: alta y estrecha, como los palos de la
#     portiella puestos uno al lado del otro.
#   - «Sofia Sans», de anchura normal, en el texto; «Sofia Sans Condensed» en las cifras (tabulares).
# Baja de Google Fonts los woff2 latin (y latin-ext del texto) y escribe css/fuentes.css; baja también los TTF a
# ref/raw/fuentes/ (para la imagen og y para comprobar glifos).   python -I -X utf8 scripts/fuentes.py
import re, time, urllib.request
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
DEST = RAIZ / 'fuentes'; DEST.mkdir(exist_ok=True)
RAW = RAIZ / 'ref/raw/fuentes'; RAW.mkdir(parents=True, exist_ok=True)
UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36'
FAMILIAS = [
    ('Sofia Sans Extra Condensed', 'sofia-xc', 'ital,wght@0,500..900'),
    ('Sofia Sans Condensed', 'sofia-c', 'wght@400..800'),
    ('Sofia Sans', 'sofia', 'ital,wght@0,300..800;1,400..600'),
]
TTF = {
    'SofiaSansExtraCondensed.ttf': 'https://raw.githubusercontent.com/google/fonts/main/ofl/sofiasansextracondensed/SofiaSansExtraCondensed%5Bwght%5D.ttf',
    'SofiaSans.ttf': 'https://raw.githubusercontent.com/google/fonts/main/ofl/sofiasans/SofiaSans%5Bwght%5D.ttf',
}


def pedir(url):
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()


css = ['/* Letra autoalojada (scripts/fuentes.py). Sofia Sans, SIL Open Font License 1.1. */']
for fam, corto, ejes in FAMILIAS:
    hoja = pedir('https://fonts.googleapis.com/css2?family=' + fam.replace(' ', '+') + ':' + ejes + '&display=swap').decode('utf-8')
    for sub, bloque in re.findall(r'/\* ([a-z-]+) \*/\s*(@font-face \{.*?\})', hoja, re.S):
        if sub not in ('latin', 'latin-ext'):
            continue
        estilo = re.search(r'font-style: (\w+)', bloque).group(1)
        url = re.search(r'url\((https://[^)]+)\)', bloque).group(1)
        peso = re.search(r'font-weight: ([\d ]+)', bloque).group(1).strip()
        rango = re.search(r'unicode-range: ([^;]+);', bloque).group(1)
        f = f'{corto}-{sub}{"-it" if estilo == "italic" else ""}.woff2'
        if not (DEST / f).exists():
            (DEST / f).write_bytes(pedir(url)); time.sleep(0.4)
        css.append(f'@font-face {{ font-family: "{fam}"; font-style: {estilo}; font-weight: {peso}; font-display: swap; src: url(../fuentes/{f}) format("woff2"); unicode-range: {rango}; }}')
        print(fam, sub, estilo, f)
# letras de reserva con proporciones parecidas (menos salto al cargar)
css.append('@font-face { font-family: "Sofia reserva"; src: local("Arial"); size-adjust: 96%; ascent-override: 98%; descent-override: 24%; line-gap-override: 0%; }')
css.append('@font-face { font-family: "Sofia XC reserva"; src: local("Arial Narrow"), local("ArialNarrow"), local("Arial"); size-adjust: 78%; ascent-override: 118%; descent-override: 30%; line-gap-override: 0%; }')
(RAIZ / 'css/fuentes.css').write_text('\n'.join(css) + '\n', encoding='utf-8')
for f, url in TTF.items():
    if not (RAW / f).exists():
        try:
            (RAW / f).write_bytes(pedir(url))
        except Exception as e:
            print('sin TTF', f, e)

from fontTools.ttLib import TTFont
NECESARIOS = '€ñÑáéíóúüÁÉÍÓÚ¡¿«»º·’°'
for f in sorted(DEST.glob('*-latin*.woff2')):
    t = TTFont(f)
    cmap = t.getBestCmap()
    faltan = [c for c in NECESARIOS if ord(c) not in cmap]
    feats = sorted({fr.FeatureTag for fr in t['GSUB'].table.FeatureList.FeatureRecord}) if 'GSUB' in t else []
    print(' ', f.name, f.stat().st_size // 1024, 'KB', 'faltan: ' + ' '.join(faltan) if faltan else 'glifos bien', 'tnum' if 'tnum' in feats else 'SIN tnum')
print('→ css/fuentes.css, fuentes/*.woff2')
