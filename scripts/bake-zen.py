"""Bake Explorer and Zen audio. See docs/zen-mode.md for sources and licences."""
from hashlib import sha256
from pathlib import Path
from subprocess import check_output, run
import re
import sys
import tempfile

import numpy as np
from scipy.signal import butter, fftconvolve, resample_poly, sosfilt

RATE = 32000
JOIN = 4
OUT = Path(__file__).resolve().parents[1] / 'assets/audio'
COMMONS = 'https://upload.wikimedia.org/wikipedia/commons/'
NPS = 'https://www.nps.gov/nps-audiovideo/legacy/mp3/nri/avElement/nri-'
SOURCES = {
    'fjord.ogg': (COMMONS + 'f/f1/Oceanwavescrushing.ogg', '2a56648817264b6caa30426baa2245a03041b1febe9faa7b9235d7cc539aa9ca'),
    'rocks.ogg': (COMMONS + '8/8a/Water_on_Rocks.ogg', '19471caa785507e53cf3df0b80d6cdfecf0271edda09790d334c35d408b11677'),
    'ocean.mp3': (NPS + 'OceanOlympicNP.mp3', '372d12d439a03b5ca1e4eb87b0c7305e352f0a3492adecf99636cfc3813d92f4'),
    'humpback-whale.mp3': (NPS + 'HumpbackGLBA.mp3', 'c37f52a54583a8c7012cdc6f38059811524484b670070f8693cc72bc2b03670a'),
    'orca.mp3': (NPS + 'KillerWhaleGLBA.mp3', '7518c0f9cce7f05a20bf841074133e76f2b06eb71b30dbcb31e8db680a045152'),
}


def read(name, cache):
    url, checksum = SOURCES[name]
    path = cache / name
    if not path.exists():
        run(['curl', '-fsSL', '--retry', '2', url, '-o', path], check=True)
    if sha256(path.read_bytes()).hexdigest() != checksum:
        raise ValueError(f'Review changed source and rights before rebaking {name}')
    raw = check_output(['ffmpeg', '-v', 'error', '-i', path, '-ar', str(RATE), '-ac', '2', '-f', 'f32le', '-'])
    return np.frombuffer(raw, '<f4').reshape(-1, 2)


def unit(x):
    return x / np.std(x)


def filtered(x, lo, hi):
    return unit(sosfilt(butter(2, [lo, hi], fs=RATE, btype='bandpass', output='sos'), x, axis=0))


def surf(source, start, seconds, speed, lo, hi):
    # Stretch whole, continuous wave sets. Tame short splashes without levelling
    # the rise, break and long return of each wave.
    count = (seconds + JOIN) * RATE
    y = resample_poly(source[start * RATE:], 100, speed, axis=0)[:count]
    assert len(y) == count
    x = filtered(y, lo, hi)
    block = RATE // 20
    power = np.sqrt(np.mean(x.reshape(-1, block, 2) ** 2, axis=(1, 2)))
    trend = np.convolve(np.pad(power, 20, mode='edge'), np.hanning(41) / 20, 'valid')
    gain = np.maximum(.58, trend)**(-.34) * np.minimum(1, (trend + .06) / (power + .01))**.6
    x *= np.interp(np.arange(count) / block - .5, np.arange(len(gain)), gain)[:, None]
    return unit(5 * np.tanh(x / 5))


def breaker(x, water, time, speed, ceiling, amount):
    wave = filtered(resample_poly(water, 100, speed, axis=0), 74, ceiling)
    wave *= np.sin(np.linspace(0, np.pi, len(wave)))[:, None]**1.6
    i = round(time * RATE)
    x[i:i+len(wave)] += amount * wave


def distant(x, recording, at, gain):
    voice = filtered(recording, 115, 2200)
    voice *= np.sin(np.linspace(0, np.pi, len(voice)))[:, None]**1.6
    # A diffuse tail keeps the call in the distance. No synthesized animal sounds.
    rng = np.random.default_rng(at)
    t = np.arange(RATE * 4) / RATE
    for ch in (0, 1):
        impulse = rng.normal(size=len(t)) * np.exp(-1.4*t) * np.minimum(1, t*28)
        tail = fftconvolve(voice[:, ch], impulse)
        tail *= np.linalg.norm(voice[:, ch]) / np.linalg.norm(tail)
        tail[:len(voice)] += .72 * voice[:, ch]
        i = at * RATE
        x[i:i+len(tail), ch] += gain * tail


def export(name, x, target=-20):
    # Wrap the last four seconds into the first four at equal power.
    n = JOIN * RATE
    phase = np.linspace(0, np.pi / 2, n)[:, None]
    x[:n] = x[:n] * np.sin(phase) + x[-n:] * np.cos(phase)
    x = x[:-n]
    edge = np.sin(np.linspace(0, np.pi/2, RATE//100))[:, None]**2
    x[:len(edge)] *= edge
    x[-len(edge):] *= edge[::-1]
    raw = x.astype('<f4').tobytes()
    cmd = ['ffmpeg', '-nostats', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '2', '-i', '-']
    result = run(cmd + ['-af', 'ebur128=peak=true', '-f', 'null', '-'], input=raw, capture_output=True, check=True)
    report = result.stderr.decode().split('Summary:')[-1]
    loudness = float(re.search(r'I:\s+([-0-9.]+)', report)[1])
    peak = float(re.search(r'Peak:\s+([-0-9.]+)', report)[1])
    gain = min(target - loudness, -3 - peak)
    run(cmd + ['-v', 'error', '-af', f'volume={gain}dB', '-b:a', '80k', OUT / f'{name}.mp3'], input=raw, check=True)
    print(name, len(x) // RATE, 'seconds', round(loudness + gain, 1), 'LUFS', flush=True)


def bake(cache):
    fjord, rocks = read('fjord.ogg', cache), read('rocks.ogg', cache)
    foam, whale, orca = [read(name + '.mp3', cache) for name in ('ocean', 'humpback-whale', 'orca')]

    reef = surf(fjord, 6, 83, 84, 96, 4600) + .52 * surf(rocks, 8, 83, 82, 80, 640)
    for event in [(2, 80, 4400, 1.05), (18, 94, 3800, .78), (42, 76, 4100, .97), (66, 87, 3500, .89)]:
        breaker(reef, foam, *event)
    export('island', reef)
    kelp = surf(rocks, 35, 89, 71, 74, 710) + .62 * surf(fjord, 12, 89, 64, 89, 1550)
    distant(kelp, whale, 11, .95)
    export('kelp', kelp)
    lava = surf(fjord, 24, 97, 60, 62, 1880) + .70 * surf(rocks, 22, 97, 73, 55, 375)
    for event in [(1, 52, 1500, 1.62), (24, 63, 1300, 1.23), (51, 58, 1660, 1.52), (78, 56, 1400, 1.39)]:
        breaker(lava, foam, *event)
    export('volcanic', lava)
    export('mangrove', surf(rocks, 6, 101, 85, 140, 1550) + .32 * surf(fjord, 26, 101, 69, 132, 850), -22)
    export('wreck', surf(fjord, 17, 107, 46, 62, 385) + .58 * surf(rocks, 49, 107, 57, 74, 650), -22)

    # Zen's second layer has a different period from each island.
    deep = surf(rocks, 7, 157, 55, 70, 430) + .44 * surf(fjord, 9, 157, 46, 95, 610)
    distant(deep, whale, 53, 1.48)
    distant(deep, orca, 126, .83)
    export('zen-deep', deep, -22)
    export('zen-shore', surf(fjord, 11, 127, 51, 70, 1100) + .56 * surf(rocks, 14, 127, 61, 60, 410), -21)


if __name__ == '__main__':
    with tempfile.TemporaryDirectory() as tmp:
        bake(Path(sys.argv[1]) if len(sys.argv) > 1 else Path(tmp))
