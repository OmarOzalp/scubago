#!/usr/bin/env python3
"""Bakes the app's paper: the page and the lighter stock that cards, prints and plates are on, by day and by night. The phone's tiles
are in assets/images/paper (once and twice the size it is drawn at), the website's in public/paper.

Each tile is one flat colour (the theme's `background` or `backgroundElement`) with a real sheet's grain laid over it, so a flat
fill of that colour beside a tile (a stack header, a dialog) matches it. The average of a tile is the colour itself.

The grain comes from a scan of plain paper: "Paper 001" by ambientCG (https://ambientcg.com/view?id=Paper001), CC0, kept here in grey
(scripts/art/paper-grain.png). Laid edge to edge, the scan itself showed: a patch of coarser flecks down one side came round again
every tile, as a line of specks up a wide page. So the tile isn't the scan but a sheet with the same grain: the scan's own spectrum with
its phases drawn afresh (random-phase noise), which has no patch to recognise and no seam.

Run from the repository's root with Pillow and NumPy installed:  python3 scripts/bake-paper.py
"""
import re
from pathlib import Path

import numpy as np
from PIL import Image, ImageStat

ROOT = Path(__file__).resolve().parent.parent
SCAN = np.asarray(Image.open(ROOT / 'scripts/art/paper-grain.png').convert('L'), dtype=float)
# The even part of the scan, left of its coarse patch.
EVEN = 440
OUT, WEB = ROOT / 'assets/images/paper', ROOT / 'public/paper'

# How far the grain moves a tile from its colour: levels of 255 per standard deviation of the scan.
STRENGTH = {'page-light': 3.4, 'stock-light': 2.4, 'page-dark': 2.2, 'stock-dark': 2.0}

source = (ROOT / 'src/constants/page-color.ts').read_text()
COLOURS = dict(re.findall(r"'?(page-light|stock-light|page-dark|stock-dark)'?: '(#[0-9A-Fa-f]{6})'", source))


def fresh_sheet(scan: np.ndarray, even: int, seed: int = 7) -> np.ndarray:
    """A sheet the size of the scan with the grain of its even part, seamless, averaging 0 with a deviation of 1."""
    height, width = scan.shape
    part = scan[:, :even] - scan[:, :even].mean()
    # Faded at its edges, so the cut itself adds nothing to the spectrum.
    part = part * np.outer(np.hanning(height), np.hanning(even))
    strength = np.abs(np.fft.fft2(part, s=(height, width)))
    # Nothing broader than a few centimetres of page: a slow change of tone would show as a pattern of tiles.
    fy, fx = np.meshgrid(np.fft.fftfreq(height), np.fft.fftfreq(width), indexing='ij')
    strength *= 1 - np.exp(-((np.hypot(fx, fy) / 0.02) ** 2))
    noise = np.fft.fft2(np.random.default_rng(seed).standard_normal((height, width)))
    sheet = np.real(np.fft.ifft2(strength * noise / np.maximum(np.abs(noise), 1e-9)))
    return (sheet - sheet.mean()) / sheet.std()


GRAIN = fresh_sheet(SCAN, EVEN)
for folder in (OUT, WEB):
    folder.mkdir(parents=True, exist_ok=True)
for name, strength in STRENGTH.items():
    colour = COLOURS[name]
    channels = [int(colour[i:i + 2], 16) for i in (1, 3, 5)]
    # Every channel moves by the same share of itself, so the grain shades the colour rather than greying it.
    peak = max(channels)
    bands = [np.clip(np.round(c + GRAIN * strength * (c / peak)), 0, 255).astype(np.uint8) for c in channels]
    tile = Image.fromarray(np.stack(bands, axis=-1), 'RGB')
    tile.save(OUT / f'{name}@2x.jpg', quality=84, optimize=True, progressive=True)
    tile.save(WEB / f'{name}.jpg', quality=84, optimize=True, progressive=True)
    tile.resize((tile.width // 2, tile.height // 2), Image.Resampling.LANCZOS).save(OUT / f'{name}.jpg', quality=84, optimize=True)
    path = WEB / f'{name}.jpg'
    print(name, path.stat().st_size, 'bytes, averages', [round(m, 1) for m in ImageStat.Stat(Image.open(path)).mean], 'for', channels)
