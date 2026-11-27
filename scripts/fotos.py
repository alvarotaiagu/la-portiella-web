# Fotos de la casa → img/fotos/ en WebP y JPG a sus tamaños, NUNCA ampliadas (regla dura del encargo).
#   python -I -X utf8 scripts/fotos.py
# - Solo las suyas de ref/origen/web/ (las de Escapada, er-*, son copias pequeñas). Fuera: bueres.jpg, valle-caso.jpg,
#   branagallones-*, museos, P02_231_* y restos de otros clientes (DATOS).
# - OJO con los nombres: las El-Sucu-* son de La Riestra (DATOS, comprobado en su web). Se renombran al copiar.
# - Anchos: 800 y su ancho real (1600, 1440 o 1200). Ninguna se amplía.
# - Interiores (paredes de colores fuertes y luz mezclada): gradación suave y común para que parezcan de la misma casa:
#   un tercio del tinte de cada foto fuera (hacia el gris medio), extremos recortados al 0,4 % y gamma 0,94. Color, no
#   recorte ni fondo nuevo. Exteriores: solo los extremos.
# - Las que repiten la misma vista que otra (cascayu-7/8, El-Sucu-16/28, Portiella-3/8/13…) no se usan.
# - Revisadas una a una (hojas de contacto): ninguna cara de nadie.
import json
from pathlib import Path
from PIL import Image, ImageOps
import numpy as np

RAIZ = Path(__file__).resolve().parent.parent
O = RAIZ / 'ref/origen/web'
DEST = RAIZ / 'img/fotos'
DEST.mkdir(parents=True, exist_ok=True)
F = [
    # nombre, fichero, apartamento, estancia, alt
    ('portada', 'portiella-1.jpeg', 'casa', 'fuera', 'La casa de La Portiella con la luz de la tarde: tres plantas, la de abajo de piedra y las de arriba pintadas de rojo, con sus ventanas de madera y el tejado de teja, bajo el cielo azul'),
    ('portada-invierno', 'El-Sucu-3.jpeg', 'casa', 'fuera', 'La casa en invierno: el tejado, las chimeneas, la terraza de arriba y el monte, todo con nieve'),
    ('casa-terraza', 'Portiella-7.jpeg', 'casa', 'fuera', 'La casa por delante: la planta baja de piedra con su puerta y su ventana de madera, la fachada roja encima y la terraza con barandilla de palos, con el monte a la derecha'),
    ('casa-frente', 'cascayu-6.jpeg', 'casa', 'fuera', 'La fachada entera, de frente: zócalo y planta baja de piedra, dos plantas rojas con ventanas de madera y esquinas de sillar'),
    ('casa-monte', 'El-Sucu-21.jpeg', 'casa', 'fuera', 'La planta de arriba con su terraza y, detrás, el monte verde con la peña'),
    ('casa-vistas', 'Portiella-4.jpeg', 'casa', 'fuera', 'Lo que se ve desde la terraza: los tejados de Bueres, el valle y las montañas de Redes'),
    ('casa-losa', 'sucu-16.jpeg', 'casa', 'fuera', 'La terraza de losa de piedra de la planta baja, con la mesa de mosaico y la barandilla de madera'),
    # El Cascayu: Portiella-* y cascayu-* (pared morada, piedra vista, sofá azul, baño azul)
    ('cascayu-salon-1', 'cascayu-1.jpeg', 'cascayu', 'salon', 'Salón-cocina de El Cascayu: sofá azul, pared de piedra con la tele, vigas de madera y la cocina al fondo junto a la pared morada'),
    ('cascayu-salon-2', 'cascayu-2.jpeg', 'cascayu', 'salon', 'El salón de El Cascayu hacia la puerta, con la chimenea, el sofá y la ventana de madera'),
    ('cascayu-salon-3', 'cascayu-25.jpeg', 'cascayu', 'salon', 'La mesa de comer de El Cascayu junto al sofá, bajo las vigas'),
    ('cascayu-cocina-1', 'cascayu-9.jpeg', 'cascayu', 'cocina', 'La cocina de El Cascayu: encimera de granito, fregadero y la pared de piedra iluminada'),
    ('cascayu-cocina-2', 'cascayu-21.jpeg', 'cascayu', 'cocina', 'La cocina de El Cascayu a lo largo, con los muebles de madera'),
    ('cascayu-dormitorio-1', 'cascayu-13.jpeg', 'cascayu', 'dormitorio', 'El dormitorio de El Cascayu: dos camas con cojines rojos y cabecero de madera'),
    ('cascayu-dormitorio-2', 'cascayu-15.jpeg', 'cascayu', 'dormitorio', 'El dormitorio de El Cascayu con la ventana de madera y la butaca'),
    ('cascayu-bano', 'cascayu-11.jpeg', 'cascayu', 'bano', 'El baño de El Cascayu, de azulejo azul y blanco, con ducha'),
    ('cascayu-terraza', 'cascayu-17.jpeg', 'cascayu', 'terraza', 'La terraza de losa con mesa y sillas de hierro, el muro de piedra y el monte detrás'),
    # El Sucu: sucu-* (paredes amarillas y azules, sofá verde, estufa negra)
    ('sucu-salon-1', 'sucu-19.jpeg', 'sucu', 'salon', 'Salón de El Sucu: pared amarilla, sofá verde, la chimenea negra en la esquina y vigas de madera'),
    ('sucu-salon-2', 'sucu-20.jpeg', 'sucu', 'salon', 'El salón de El Sucu con las ventanas de madera y la mesa de comer'),
    ('sucu-salon-3', 'sucu-2.jpeg', 'sucu', 'salon', 'El salón de El Sucu desde la ventana, con la chimenea y la tele'),
    ('sucu-cocina-1', 'sucu-4.jpeg', 'sucu', 'cocina', 'La cocina de El Sucu, con pared naranja y barra de ladrillo, abierta al salón'),
    ('sucu-cocina-2', 'sucu-21.jpeg', 'sucu', 'cocina', 'La cocina de El Sucu a lo largo, hasta la puerta'),
    ('sucu-dormitorio-1', 'sucu-9.jpeg', 'sucu', 'dormitorio', 'Dormitorio de El Sucu de pared azul, con dos camas y la ventana de madera'),
    ('sucu-dormitorio-2', 'sucu-25.jpeg', 'sucu', 'dormitorio', 'El dormitorio azul de El Sucu con el armario de madera'),
    ('sucu-dormitorio-3', 'sucu-22.jpeg', 'sucu', 'dormitorio', 'Otro dormitorio de El Sucu, con colcha de retales y contraventanas de madera'),
    ('sucu-bano-1', 'sucu-11.jpeg', 'sucu', 'bano', 'Uno de los dos baños de El Sucu, con ducha y piedra vista'),
    ('sucu-bano-2', 'sucu-1.jpeg', 'sucu', 'bano', 'El otro baño de El Sucu, con pared amarilla y ducha'),
    # La Riestra: El-Sucu-* (altillo de madera, techo inclinado, paredes naranja, fucsia y verde, pilar de ladrillo)
    ('riestra-salon-1', 'El-Sucu-8.jpeg', 'riestra', 'salon', 'Salón-cocina de La Riestra bajo las vigas: paredes naranja y fucsia, sofá rojo y la cocina al fondo'),
    ('riestra-salon-2', 'El-Sucu-18.jpeg', 'riestra', 'salon', 'El salón de La Riestra con el pilar de ladrillo y la chimenea negra'),
    ('riestra-salon-3', 'El-Sucu-12.jpeg', 'riestra', 'salon', 'La Riestra: el salón, el pilar de ladrillo y la barra de la cocina'),
    ('riestra-altillo-1', 'El-Sucu-9.jpeg', 'riestra', 'altillo', 'El altillo de madera de La Riestra, con su barandilla, bajo el tejado'),
    ('riestra-altillo-2', 'El-Sucu-23.jpeg', 'riestra', 'altillo', 'El altillo de La Riestra visto desde abajo'),
    ('riestra-dormitorio-1', 'El-Sucu-14.jpeg', 'riestra', 'dormitorio', 'Dormitorio de La Riestra de pared verde, con cortinas fucsia y dos butacas'),
    ('riestra-dormitorio-2', 'El-Sucu-11.jpeg', 'riestra', 'dormitorio', 'Dormitorio de La Riestra de pared fucsia, con cama de matrimonio'),
    ('riestra-dormitorio-3', 'El-Sucu-20.jpeg', 'riestra', 'dormitorio', 'El dormitorio naranja de La Riestra, con dos apliques'),
    ('riestra-dormitorio-4', 'El-Sucu-25.jpeg', 'riestra', 'dormitorio', 'Dormitorio de La Riestra con pared de piedra y colcha de retales'),
    ('riestra-bano', 'El-Sucu-17.jpeg', 'riestra', 'bano', 'El baño de La Riestra, con ducha y azulejo rojo'),
    ('riestra-terraza-1', 'El-Sucu-30.jpeg', 'riestra', 'terraza', 'La terraza de arriba: mesa de mosaico, barandilla de hierro y el valle con las montañas'),
    ('riestra-terraza-2', 'El-Sucu-29.jpeg', 'riestra', 'terraza', 'La terraza de arriba junto a la fachada roja, mirando al valle'),
]
FUERA = {'fuera'}


def gradar(im, interior):
    a = np.asarray(im).astype(np.float32) / 255.0
    if interior:
        medias = a.reshape(-1, 3).mean(0)
        gris = medias.mean()
        gan = 1 + 0.33 * (gris / np.maximum(medias, 1e-3) - 1)
        a = np.clip(a * gan, 0, 1)
    lo, hi = np.percentile(a, 0.4), np.percentile(a, 99.6)
    a = np.clip((a - lo) / max(hi - lo, 1e-3), 0, 1)
    if interior:
        a = a ** 0.94
    return Image.fromarray((a * 255 + 0.5).astype(np.uint8))


salida = []
for nombre, fichero, apto, estancia, alt in F:
    im = gradar(ImageOps.exif_transpose(Image.open(O / fichero)).convert('RGB'), estancia not in FUERA)
    w, h = im.size
    anchos = [w] if w <= 820 else [800, w]
    for a in anchos:
        r = im if a == w else im.resize((a, round(h * a / w)), Image.LANCZOS)
        base = DEST / f'{nombre}-{a}'
        r.save(base.with_suffix('.jpg'), quality=82, optimize=True, progressive=True)
        # la de la portada es la imagen más grande de la primera pantalla (LCP): un punto menos de calidad
        r.save(base.with_suffix('.webp'), quality=70 if nombre.startswith('portada') else 80, method=6)
    salida.append({'nombre': nombre, 'origen': fichero, 'apto': apto, 'estancia': estancia, 'alt': alt, 'ancho': w, 'alto': h, 'anchos': anchos})
    print(nombre.ljust(24), fichero.ljust(18), w, h, anchos)
(DEST / 'fotos.json').write_text(json.dumps(salida, ensure_ascii=False, indent=1), encoding='utf-8')
print('→ img/fotos/ (%d fotos), img/fotos/fotos.json' % len(salida))
