#!/usr/bin/env python3
"""Genera el icono, la pantalla de arranque y las imágenes de Play Store desde un solo dibujo.

Uso: python3 tools/brand.py   (necesita Pillow; el gráfico de la tienda usa la fuente
Fredoka de node_modules, así que antes hay que ejecutar npm install).
"""
import pathlib

from PIL import Image, ImageDraw, ImageFont

ROOT = pathlib.Path(__file__).resolve().parent.parent
FONTS = ROOT / 'node_modules/@expo-google-fonts/fredoka'

VIOLET, LIME, PINK, WHITE, LAVENDER = '#5B3FD6', '#D4F56A', '#FF8FA3', '#FFFFFF', '#F1EEFD'
# La Z de monedas en una caja de 100x100: (x, y, ancho, es la moneda rosada). Alto 14, radio 7.
COINS = [(12, 9, 76, False), (50, 26, 35, False), (32.5, 43, 35, True), (15, 60, 35, False), (12, 77, 76, False)]
SS = 4  # se dibuja cuatro veces más grande y se reduce, para que los bordes queden suaves


def mark(draw, cx, cy, scale, color, accent):
    for x, y, width, pink in COINS:
        left, top = cx + (x - 50) * scale, cy + (y - 50) * scale
        draw.rounded_rectangle([left, top, left + width * scale, top + 14 * scale],
                               radius=7 * scale, fill=accent if pink else color)


def square(path, size, scale, color=LIME, accent=PINK, background=None, mode='RGBA'):
    """`scale` son píxeles por unidad del dibujo en un lienzo de 1024."""
    big = size * SS
    image = Image.new('RGBA', (big, big), background or (0, 0, 0, 0))
    mark(ImageDraw.Draw(image), big / 2, big / 2, scale * big / 1024, color, accent)
    image.resize((size, size), Image.LANCZOS).convert(mode).save(ROOT / path, optimize=True)


def feature_graphic(path):
    # La carpeta interna del paquete cambia entre versiones: se busca por nombre.
    bold = next(FONTS.rglob('Fredoka_600SemiBold.ttf'), None)
    medium = next(FONTS.rglob('Fredoka_500Medium.ttf'), None)
    if not bold or not medium:
        print(f'Sin la fuente Fredoka: no se genera {path}')
        return
    width, height = 1024 * SS, 500 * SS
    image = Image.new('RGB', (width, height), VIOLET)
    draw = ImageDraw.Draw(image)
    name_font = ImageFont.truetype(str(bold), 156 * SS)
    tag_font = ImageFont.truetype(str(medium), 46 * SS)
    name, tag = 'zentavo', 'Tus centavos, en calma'
    name_box = draw.textbbox((0, 0), name, font=name_font, anchor='ls')
    tag_box = draw.textbbox((0, 0), tag, font=tag_font, anchor='ls')
    scale, gap = 2.3 * SS, 48 * SS
    mark_width = 76 * scale
    text_width = max(name_box[2], tag_box[2])
    left = (width - mark_width - gap - text_width) / 2
    mark(draw, left + mark_width / 2, height / 2, scale, LIME, PINK)
    text_left = left + mark_width + gap
    draw.text((text_left, 280 * SS), name, font=name_font, fill=WHITE, anchor='ls')
    draw.text((text_left + 4 * SS, 356 * SS), tag, font=tag_font, fill=LAVENDER, anchor='ls')
    image.resize((1024, 500), Image.LANCZOS).save(ROOT / path, optimize=True)


def svg(path):
    rects = ''.join(
        f'  <rect x="{x}" y="{y}" width="{width}" height="14" rx="7" fill="{PINK if pink else LIME}"/>\n'
        for x, y, width, pink in COINS)
    (ROOT / path).write_text('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">\n'
                             f'  <rect width="100" height="100" fill="{VIOLET}"/>\n{rects}</svg>\n')


for folder in ('assets', 'store'):
    (ROOT / folder).mkdir(exist_ok=True)
svg('assets/logo.svg')
square('assets/icon.png', 1024, 6.6, background=VIOLET, mode='RGB')
# Android recorta el icono adaptable: el dibujo queda dentro del círculo seguro (66 de 108).
square('assets/adaptive-foreground.png', 1024, 5.4)
square('assets/adaptive-monochrome.png', 1024, 5.4, color=WHITE, accent=WHITE)
square('assets/splash-icon.png', 1024, 6.0)
square('assets/notification-icon.png', 96, 11.2, color=WHITE, accent=WHITE)
square('store/icono-512.png', 512, 6.6, background=VIOLET)
feature_graphic('store/grafico-1024x500.png')
