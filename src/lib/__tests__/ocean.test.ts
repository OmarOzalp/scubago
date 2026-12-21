import { expect, test } from '@jest/globals';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { hazeAt, OCEAN, seabedProfile, shelfStretch, waterAbsorption, waveOffset, waveSlope, waveSlopeTerms, waveTerms, type OceanConfig } from '../ocean';

const layers = Object.entries(OCEAN.waves);
const only = (name: string): OceanConfig => ({
  ...OCEAN,
  waves: Object.fromEntries(layers.map(([key, wave]) => [key, key === name ? wave : { ...wave, amplitude: 0 }])) as OceanConfig['waves'],
});

test('the waves stay calm around a steady mean level', () => {
  const crest = layers.reduce((sum, [, wave]) => sum + wave.amplitude, 0);
  expect(crest).toBeLessThan(.08);
  let sum = 0, samples = 0;
  for (let t = 0; t < 600; t += .5) {
    const { x, y, z } = waveOffset(1.3, -2.1, t);
    sum += y; samples++;
    expect(Math.abs(y)).toBeLessThanOrEqual(crest);
    // Crests only roll forward a little: no choppy, pinched water.
    expect(Math.hypot(x, z)).toBeLessThan(crest * .5);
  }
  expect(Math.abs(sum / samples)).toBeLessThan(.004);
});

test('each layer travels across the water at its own speed and heading', () => {
  for (const [name, wave] of layers) {
    const config = only(name);
    const angle = wave.direction * Math.PI / 180;
    for (const t of [3, 11.5, 40]) {
      const moved = waveOffset(.7 + Math.cos(angle) * wave.speed * t, -1.2 + Math.sin(angle) * wave.speed * t, t, config);
      expect(moved.y).toBeCloseTo(waveOffset(.7, -1.2, 0, config).y, 6);
    }
  }
});

test('layers cross at different angles and unrelated rhythms, so the surface never pulses as one', () => {
  const periods = layers.map(([, wave]) => wave.wavelength / wave.speed);
  for (let i = 0; i < layers.length; i++) {
    for (let j = i + 1; j < layers.length; j++) {
      const turn = Math.abs((((layers[i][1].direction - layers[j][1].direction) % 360) + 540) % 360 - 180);
      expect(turn).toBeGreaterThan(30);
      const ratio = Math.max(periods[i], periods[j]) / Math.min(periods[i], periods[j]);
      expect(Math.abs(ratio - Math.round(ratio))).toBeGreaterThan(.08);
    }
  }
  // The broad swell is the longest, tallest layer; smaller layers ride on it.
  expect(layers.every(([, wave]) => wave.wavelength <= OCEAN.waves.large.wavelength && wave.amplitude <= OCEAN.waves.large.amplitude)).toBe(true);
});

test('the waves’ slope worked out on the CPU for each animal is what the shader worked out at every vertex', () => {
  // The GLSL the animals no longer run per vertex (ocean-mesh.ts' oceanSlope, read at the animal's middle), in the GPU's 32-bit floats:
  //   s += a.xy * (a.w * a.z * cos(a.z * dot(a.xy, p) - b.x * uOceanTime + b.z));
  // (`f` rounds to the GPU's 32-bit floats; as the identity, the same formula in doubles)
  const shader = (x: number, z: number, time: number, f: (v: number) => number = Math.fround) => {
    let sx = 0, sz = 0;
    for (const w of waveTerms()) {
      const [dx, dz, k, amplitude, omega, phase] = [w.dx, w.dz, w.k, w.amplitude, w.omega, w.phase].map(f);
      const s = f(f(amplitude * k) * f(Math.cos(f(f(f(k * f(f(dx * f(x)) + f(dz * f(z)))) - f(omega * f(time))) + phase))));
      sx = f(sx + f(dx * s)); sz = f(sz + f(dz * s));
    }
    return { x: sx, y: sz };
  };
  const terms = waveSlopeTerms(), out = { x: 0, y: 0 };
  // (a fixed sequence of anchors over the explorer's whole ocean and times over a long session of the water clock)
  let seed = 7, worst = 0;
  const next = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 2000; i++) {
    const x = (next() - .5) * 60, z = (next() - .5) * 60, time = next() * 1800;
    const gpu = shader(x, z, time), cpu = waveSlope(terms, x, z, time, out);
    worst = Math.max(worst, Math.abs(cpu.x - gpu.x), Math.abs(cpu.y - gpu.y));
    // The same formula: exactly the same number, in doubles.
    const same = shader(x, z, time, (v) => v);
    expect(Math.abs(cpu.x - same.x) + Math.abs(cpu.y - same.y)).toBeLessThan(1e-15);
  }
  // Within the shader's own rounding (its phase, in 32-bit floats, loses digits as the clock runs; the CPU's does not).
  expect(worst).toBeLessThan(1e-5);
  // A slope, not a height: zero on a calm sea, and the derivative of the surface's height.
  const calm = waveSlopeTerms({ ...OCEAN, waves: Object.fromEntries(layers.map(([key, wave]) => [key, { ...wave, amplitude: 0 }])) as OceanConfig['waves'] });
  expect(waveSlope(calm, 1, 2, 3, out)).toEqual({ x: 0, y: 0 });
  const h = 1e-5, height = (x: number, z: number) => waveOffset(x, z, 12.5).y, at = waveSlope(terms, .8, -1.3, 12.5, { x: 0, y: 0 });
  expect(at.x).toBeCloseTo((height(.8 + h, -1.3) - height(.8 - h, -1.3)) / (2 * h), 6);
  expect(at.y).toBeCloseTo((height(.8, -1.3 + h) - height(.8, -1.3 - h)) / (2 * h), 6);
});

test('the seabed slopes from the beach to a shallow shelf, then deepens smoothly into open water', () => {
  let last = seabedProfile(-.5);
  let waterline = NaN;
  for (let d = -.49; d <= 6; d += .01) {
    const p = seabedProfile(d);
    expect(p.depth).toBeGreaterThanOrEqual(last.depth - 1e-9);
    expect(p.floor).toBeLessThanOrEqual(last.floor + 1e-9);
    expect(p.depth - last.depth).toBeLessThan(.03);
    expect(last.floor - p.floor).toBeLessThan(.03);
    if (Number.isNaN(waterline) && p.wet > 0) waterline = d;
    last = p;
  }
  expect(waterline).toBeGreaterThan(.05);
  expect(waterline).toBeLessThan(.25);
  expect(seabedProfile(.5).depth).toBeLessThan(.6);
  expect(seabedProfile(OCEAN.seabed.openDistance).depth).toBeCloseTo(OCEAN.seabed.openDepth);
});

test('the shelf widens and narrows around the coast within its tuned range', () => {
  let min = Infinity, max = -Infinity;
  for (let x = -6; x <= 6; x += .25) {
    for (let z = -6; z <= 6; z += .25) {
      const stretch = shelfStretch(x, z);
      min = Math.min(min, stretch); max = Math.max(max, stretch);
    }
  }
  expect(min).toBeGreaterThanOrEqual(1 - OCEAN.shelfVariation - 1e-9);
  expect(max).toBeLessThanOrEqual(1 + OCEAN.shelfVariation + 1e-9);
  expect(max - min).toBeGreaterThan(OCEAN.shelfVariation);
});

test('water shades from bright turquoise shallows to a richer, deeper blue-teal', () => {
  const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const luminance = (hex: string) => { const [r, g, b] = rgb(hex); return .2126 * r + .7152 * g + .0722 * b; };
  for (const palette of Object.values(OCEAN.palettes)) {
    expect(luminance(palette.shallow)).toBeGreaterThan(luminance(palette.mid));
    expect(luminance(palette.mid)).toBeGreaterThan(luminance(palette.deep));
    for (const color of [palette.shallow, palette.mid, palette.deep]) {
      const [r, g, b] = rgb(color);
      // Blue-green water, never gray or purple.
      expect(Math.min(g, b)).toBeGreaterThan(r + .15);
    }
  }
});

const lightness = (hex: string) => {
  const Y = [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; })
    .reduce((sum, c, k) => sum + c * [.2126, .7152, .0722][k], 0);
  return 116 * Math.cbrt(Y) - 16;
};

test('the island’s sea is a jewel: luminous aqua shallows over a deep sapphire the animals stand out on', () => {
  const { shallow, mid, deep } = OCEAN.palettes.island;
  expect(lightness(deep)).toBeLessThan(42);
  expect(lightness(shallow)).toBeGreaterThan(75);
  expect(lightness(shallow) - lightness(mid)).toBeGreaterThan(12);
  expect(lightness(mid) - lightness(deep)).toBeGreaterThan(12);
  // Each island's water its own: the volcano's cobalt bluer than the reef's sapphire, the kelp's deep darker than its shallows' green.
  const blue = (hex: string) => parseInt(hex.slice(5, 7), 16) - parseInt(hex.slice(3, 5), 16);
  expect(blue(OCEAN.palettes.volcanic.deep)).toBeGreaterThan(blue(deep) + 20);
  expect(lightness(OCEAN.palettes.kelp.deep)).toBeLessThan(lightness(OCEAN.palettes.kelp.mid) - 8);
});

/** A colour's CIELAB lightness, chroma and hue (degrees). */
const lch = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; });
  const f = (t: number) => (t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const x = f((.4124 * r + .3576 * g + .1805 * b) / .95047), y = f(.2126 * r + .7152 * g + .0722 * b), z = f((.0193 * r + .1192 * g + .9505 * b) / 1.08883);
  const a = 500 * (x - y), bb = 200 * (y - z);
  return { l: 116 * y - 16, c: Math.hypot(a, bb), h: (Math.atan2(bb, a) * 180 / Math.PI + 360) % 360 };
};

test('the four outer habitats have distinct water at swimming depth and sunlit shallows', () => {
  const { kelp, volcanic, mangrove, wreck } = OCEAN.palettes;
  for (const p of [kelp, volcanic, mangrove, wreck]) {
    expect(lightness(p.shallow) - lightness(p.mid)).toBeGreaterThan(12);
    expect(lightness(p.mid) - lightness(p.deep)).toBeGreaterThan(12);
    expect(lightness(p.shallow) - lightness(p.deep)).toBeGreaterThan(36);
  }
  // Cold emerald, warm lagoon, clear blue and cobalt, in order of hue.
  const hues = [mangrove, kelp, wreck, volcanic].map((p) => lch(p.mid).h);
  for (let i = 1; i < hues.length; i++) expect(hues[i] - hues[i - 1]).toBeGreaterThan(10);
  expect(lightness(mangrove.mid) - lightness(kelp.mid)).toBeGreaterThan(12);
});

test('the reef’s crest is one warm family of rock and coral, not a rainbow', () => {
  const { rock, ochre, rose, sage } = OCEAN.reefCrest.coral;
  const all = [...rock, ochre, rose, sage].map(lch);
  // It is cheap: the seabed's shader (oceanCoral, read from its source, as three.js is kept out of Jest) reads the ground's little tile at
  // most three times a crest pixel for it, and mixes in each colour once.
  const source = readFileSync(join(process.cwd(), 'src/components/home/three/ocean-mesh.ts'), 'utf8');
  const coral = /\nvec3 oceanCoral\(vec2 p\) \{[\s\S]*?\n\}/.exec(source)?.[0] ?? '';
  expect(coral).not.toBe('');
  expect(coral.match(/texture2D\(uOceanGround/g)?.length).toBeLessThanOrEqual(3);
  expect(coral).not.toContain('oceanNoise(');
  for (const name of ['rock[0]', 'rock[1]', 'ochre', 'rose', 'sage']) expect(coral.split(`OCEAN.reefCrest.coral.${name}`).length - 1).toBe(1);
  for (const { c, h } of all) {
    // Warm: from coral rose round through ochre to sage and olive, never violet, blue or a cool green.
    expect(h).toBeGreaterThan(25);
    expect(h).toBeLessThan(125);
    // Muted: no candy colours (the old rose was 39, the lime 61, the violet 50).
    expect(c).toBeLessThan(46);
  }
  // Reef rock is two tones, a sand-brown and a darker umber, both quieter than the patches of colour on them.
  const [sand, umber] = rock.map(lch);
  expect(umber.l).toBeLessThan(sand.l - 10);
  for (const patch of [ochre, rose].map(lch)) expect(patch.c).toBeGreaterThan(Math.max(sand.c, umber.c));
  // A soft coral rose, the reddest of them, and an ochre: the crest keeps a little colour, it does not go grey.
  expect(lch(rose).h).toBe(Math.min(...all.map((color) => color.h)));
  expect(lch(ochre).c).toBeGreaterThan(35);
  // The sage is the one cooler note, and a muted one.
  expect(lch(sage).h).toBe(Math.max(...all.map((color) => color.h)));
  expect(lch(sage).c).toBeLessThan(30);
});

test('the shallows are seen through the water’s own hue: what it lets through least fades first, nothing goes negative or infinite', () => {
  for (const palette of Object.values(OCEAN.palettes)) {
    const absorb = waterAbsorption(palette);
    for (const a of absorb) { expect(Number.isFinite(a)).toBe(true); expect(a).toBeGreaterThanOrEqual(0); }
    // The water's brightest colour passes freely; blue-green water takes red first.
    expect(Math.min(...absorb)).toBe(0);
    expect(absorb[0]).toBe(Math.max(...absorb));
  }
  // Pale sand under the Coral Reef's lagoon (about .44 deep) comes out a saturated aqua: red mostly gone, green and blue mostly through.
  const [r, g, b] = waterAbsorption(OCEAN.palettes.island).map((a) => Math.exp(-.44 * a));
  expect(r).toBeLessThan(.3);
  expect(g).toBeGreaterThan(.95);
  expect(b).toBeGreaterThan(.85);
});

test('the haze is short and soft: none in the middle of the view, easing in, all of it at the very edge, and little of it on an animal', () => {
  const { start, end } = OCEAN.edgeFade;
  // At most 15% of the card at the top and at the bottom.
  expect((end - start) / 2).toBeLessThanOrEqual(.15 + 1e-9);
  expect(hazeAt(start)).toBe(0);
  expect(hazeAt(0)).toBe(0);
  expect(hazeAt(end)).toBe(1);
  // Two stops: a quarter halfway, all of it at the edge; rising all the way, with no step and no line where it begins.
  expect(hazeAt((start + end) / 2)).toBeCloseTo(.25, 6);
  let last = 0;
  for (let y = start; y <= end; y += .001) {
    const h = hazeAt(y);
    expect(h).toBeGreaterThanOrEqual(last);
    expect(h - last).toBeLessThan(.01);
    last = h;
  }
  // (where it begins it rises slowly: a hundredth of the way in, a thousandth of the haze)
  expect(hazeAt(start + .01)).toBeLessThan(.002);
  // An animal near the haze (|viewHeight| .74) takes at most 5% of it.
  expect(hazeAt(.74) * OCEAN.underwater.hazeShare).toBeLessThanOrEqual(.05);
  // The animals take part of it and are unveiled by part of the surface's veil, never all (they stay in the water).
  expect(OCEAN.underwater.hazeShare).toBeLessThan(1);
  expect(OCEAN.underwater.unveil).toBeGreaterThan(.4);
  expect(OCEAN.underwater.unveil).toBeLessThan(.8);
});

test('the deep water the animals swim over calms; the shallows keep their sparkle', () => {
  const { amount, from, to } = OCEAN.deepCalm;
  expect(amount).toBeGreaterThan(0);
  expect(amount).toBeLessThan(1);
  // Calm only past the drop-off: the lagoon and the shelf (under 1.1 deep) keep every facet and glint.
  expect(from).toBeGreaterThan(OCEAN.shoreDepthRange.mid);
  expect(to).toBeLessThanOrEqual(OCEAN.seabed.openDepth);
});

test('animals near the surface stay clear while deep divers take on the water color', () => {
  const { clearDepth, visibility, tintStrength } = OCEAN.underwater;
  const tint = (depth: number) => tintStrength * (1 - Math.exp(-Math.max(0, depth - clearDepth) / visibility));
  // Swimmers cruise with their backs about .76 below the surface and dive about 1.65 deeper.
  expect(tint(.76)).toBeLessThan(.15);
  expect(tint(.76 + 1.65)).toBeGreaterThan(.3);
});
