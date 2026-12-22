"""Maakt de app-icons van de web-app: het woordmerk op antraciet, met een zachte spotlight van boven.

Gebruik: python3 tools/app-icon.py  (heeft Pillow en numpy nodig)
Het woordmerk komt uit het icon van de native app (1024 px).
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / 'Jeffit/Assets.xcassets/AppIcon.appiconset/AppIcon.png'
N = 1024
BASE = 22.5  # antraciet buiten het licht
CREAM = np.array([235, 231, 224.0])

source = np.asarray(Image.open(SOURCE).convert('RGB')).astype(float)
paper = source[4, 4].mean()
word = np.clip((source.mean(2) - paper) / (CREAM.mean() - paper), 0, 1)

y, x = np.mgrid[0:N, 0:N] / N
x = x - 0.5


def smooth(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# Bundel: vanuit een punt boven het icon, met zachte randen.
angle = np.degrees(np.arctan2(np.abs(x), y + 0.32))
beam = (1 - smooth(19 - 14, 19 + 14, angle)) * np.exp(-y)

# Gloed: een lamp vlak voor een muur.
r = np.sqrt(x**2 + (y + 0.22) ** 2 + 0.36**2)
spread = np.degrees(np.arccos(np.clip((y + 0.22) / r, -1, 1)))
glow = (1 - smooth(47 - 15, 47 + 15, spread)) / r**3
glow = (glow / glow.max()) ** 0.8

light = (0.125 * beam + 0.099 * glow)[..., None]
shadow = Image.fromarray((np.roll(word, 26, 0) * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(20))
image = BASE * (1 - light) + CREAM * light
image *= 1 - 0.25 * np.asarray(shadow).astype(float)[..., None] / 255
image = image * (1 - word[..., None]) + CREAM * word[..., None]

rng = np.random.default_rng(7)
for size in (180, 192, 512):
    small = np.stack(
        [np.asarray(Image.fromarray(image[..., c].astype('float32')).resize((size, size), Image.LANCZOS)) for c in range(3)], -1
    )
    # Een vleugje ruis voorkomt zichtbare banden in het verloop.
    small += rng.uniform(-0.5, 0.5, (size, size, 1))
    Image.fromarray(np.clip(small, 0, 255).round().astype('uint8')).save(ROOT / f'web/icons/icon-{size}.png', optimize=True)
