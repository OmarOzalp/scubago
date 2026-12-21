#!/usr/bin/env python3
"""Bakes the app's paper: the page and the lighter stock that cards, prints and plates are on, by day and by night. The phone's tiles
are in assets/images/paper (once and twice the size it is drawn at), the website's in public/paper.

Each tile is one flat colour (the theme's `background` or `backgroundElement`) with a real sheet's grain laid over it, so a flat
fill of that colour beside a tile (a stack header, a dialog) matches it. The average of a tile is the colour itself.

The grain is a scan of plain paper: "Paper 001" by ambientCG (https://ambientcg.com/view?id=Paper001), CC0. It is seamless, and kept
here in grey at the size it is used (scripts/art/paper-grain.png).

Run from the repository's root with Pillow installed:  python3 scripts/bake-paper.py
"""
import re
from pathlib import Path

from PIL import Image, ImageStat

ROOT = Path(__file__).resolve().parent.parent
GRAIN = Image.open(ROOT / 'scripts/art/paper-grain.png').convert('L')
OUT, WEB = ROOT / 'assets/images/paper', ROOT / 'public/paper'

# How far the grain moves a tile from its colour: levels of 255 per standard deviation of the scan.
STRENGTH = {'page-light': 3.4, 'stock-light': 2.4, 'page-dark': 2.2, 'stock-dark': 2.0}

source = (ROOT / 'src/constants/page-color.ts').read_text()
COLOURS = dict(re.findall(r"'?(page-light|stock-light|page-dark|stock-dark)'?: '(#[0-9A-Fa-f]{6})'", source))

stat = ImageStat.Stat(GRAIN)
mean, deviation = stat.mean[0], stat.stddev[0]
for folder in (OUT, WEB):
    folder.mkdir(parents=True, exist_ok=True)
for name, strength in STRENGTH.items():
    colour = COLOURS[name]
    channels = [int(colour[i:i + 2], 16) for i in (1, 3, 5)]
    # Every channel moves by the same share of itself, so the grain shades the colour rather than greying it.
    peak = max(channels)
    bands = [
        GRAIN.point([max(0, min(255, round(c + (v - mean) / deviation * strength * (c / peak)))) for v in range(256)])
        for c in channels
    ]
    tile = Image.merge('RGB', bands)
    tile.save(OUT / f'{name}@2x.jpg', quality=84, optimize=True, progressive=True)
    tile.save(WEB / f'{name}.jpg', quality=84, optimize=True, progressive=True)
    tile.resize((tile.width // 2, tile.height // 2), Image.Resampling.LANCZOS).save(OUT / f'{name}.jpg', quality=84, optimize=True)
    path = WEB / f'{name}.jpg'
    print(name, path.stat().st_size, 'bytes, averages', [round(m, 1) for m in ImageStat.Stat(Image.open(path)).mean], 'for', channels)
