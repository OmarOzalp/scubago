/**
 * Basking shark (Cetorhinus maximus): the second biggest fish, a slow plankton-strainer of cool seas. A pointed, fleshy cone of a snout, a small
 * eye just behind it, and under them the mouth it feeds with, gaping: a hoop wider than its head, white-lipped, pale inside with the dark bars of its
 * gills showing through. Five enormous gill slits all but meet round the neck, top and bottom. A big,
 * triangular first dorsal, a keeled tail stock, a crescent tail. Mottled grey-brown, paler along the back, broken up with ragged dark and
 * chalky patches; pale undersides to the fins.
 * Traced from a photograph of its side; the open mouth, and the tail, which the photograph leaves out, from others.
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep, TAU, type RGB } from './kit';
import { lay, lumps, mottle } from './draw';
import type { FishContext } from './fish';
import { patch } from './patch';
import { drawnShark, eyeRings, keels, levelled } from './shark-kit';

const BACK = hex('#6b6a67'), PALE = hex('#a09e99'), DARK = hex('#474746'), CHALK = hex('#c5c3bc'), GILL = hex('#252524'), LIP = hex('#efece4'), GUM = hex('#d9d3c8');
const at = levelled({
  snout: [-.018, .14], end: 1.3, centre: [[-.018, .14], [.025, .138], [.06, .16], [.1, .19], [.15, .212], [.2, .222], [.3, .23], [.4, .24], [.5, .257], [.6, .281], [.7, .303], [.8, .3265], [.9, .3455], [1, .3635], [1.06, .373]],
  along: [[0, 0], [.2, .225], [.334, .36], [.5, .53], [.68, .68], [.8, .8], [1, 1]],
});

/** Its mottling: `k` sets the scale, `pale` how much of it is chalky. */
const mottled = (base: RGB, a: number, b: number, k: number, pale: number, dark: number) => {
  const c = lay(base, DARK, mottle(a * k, b * k, 21, 4) - .3 + dark, .12, .5);
  return lay(c, CHALK, mottle(a * k * 1.3 + 40, b * k * 1.3, 33, 4) - .42 + pale, .1, .5);
};

/** The mouth: a hoop of jaw hung from under the snout, its cheeks running back to the neck, and its pale inside. */
function gape(fish: FishContext) {
  const [topS, topY] = at.one([.036, .166]), [lowS, lowY] = at.one([.066, .328]), neck = at.one([.158, .2])[0], wide = .086;
  const rim = (phi: number) => { const c = Math.cos(phi), k = (1 - c) / 2, s = topS + (lowS - topS) * k ** .85; return new Vector3(wide * Math.sign(Math.sin(phi)) * Math.abs(Math.sin(phi)) ** .82, topY + (lowY - topY) * k, fish.z(s)); };
  const wall = (inset: number) => (u: number, v: number) => {
    const phi = TAU * u, back = fish.surface(neck, phi, -.002 - inset), front = rim(phi), p = front.lerp(back, v);
    // (full at the cheeks, as a stretched bag is)
    const full = 1 + .1 * Math.sin(Math.PI * v) * (1 - Math.cos(phi)) / 2 - inset * 9; p.x *= full; p.y -= .008 * Math.sin(Math.PI * v) * (1 - Math.cos(phi)) / 2 - inset * 1.2;
    return p;
  };
  const skin = (p: Vector3) => fish.skin(Math.max(0, fish.sOf(p.z))), middle = (p: Vector3) => new Vector3(p.x, p.y - (topY + lowY) / 2, 0);
  patch(fish.mesh, { cols: 28, rows: 5, texels: [110, 46], at: wall(.006), skin, outward: (p) => middle(p).negate(), paint: (u, v) => {
    // Pale at the lips, darkening down the throat, barred by the arches of its gills.
    const bar = Math.abs(((v * 4.2 + .1 * Math.cos(TAU * u)) % 1) - .5);
    return mix(mix(LIP, GUM, smoothstep(.05, .4, v)), GILL, .72 * smoothstep(.3, .44, bar) * smoothstep(.12, .3, v) + .45 * smoothstep(.55, 1, v));
  } });
  patch(fish.mesh, { cols: 28, rows: 5, texels: [120, 60], at: wall(0), skin, outward: middle, paint: (u, v, p) => {
    const c = mottled(mix(BACK, PALE, .25 + .5 * smoothstep(.35, .5, Math.abs(u - .5) < .25 ? .5 : 0)), p.z, p.y * 1.4 + u, 27, .06, -.02);
    return lay(c, LIP, .045 - v, .03, .85);
  } });
  // The lips, a soft white cord round it.
  patch(fish.mesh, { cols: 28, rows: 5, texels: [60, 10], skin, outward: (p) => p.clone().sub(rim(Math.atan2(p.x, p.y - (topY + lowY) / 2))), at: (u, v) => {
    const phi = TAU * u, c = rim(phi), out = middle(c).normalize(), a = TAU * v; return c.addScaledVector(out, .0052 * Math.cos(a)).add(new Vector3(0, 0, .0052 * Math.sin(a)));
  }, paint: (u) => mix(LIP, PALE, .3 + .3 * lumps(u * 30, 1, 3)) });
}

export function buildBaskingShark() {
  return drawnShark({
    rig: SWIM_RIGS['basking-shark'] as SharkRig, nose: .4, rings: 40, texels: [512, 168],
    back: at([-.018, .14], [-.0165, .1335], [-.01, .128], [.005, .1215], [.025, .1165], [.045, .115], [.06, .1165], [.08, .1205], [.12, .13], [.16, .137], [.2, .142], [.25, .145], [.3, .147], [.36, .1485], [.42, .152], [.47, .163], [.53, .179], [.59, .197], [.62, .206], [.68, .2255], [.74, .246], [.8, .268], [.86, .288], [.9, .3], [.95, .315], [1, .33], [1.05, .3475]),
    belly: at([-.018, .14], [-.0165, .1455], [-.01, .1505], [.005, .157], [.025, .163], [.045, .17], [.06, .177], [.08, .189], [.1, .209], [.12, .242], [.14, .282], [.16, .3], [.2, .3065], [.25, .307], [.3, .3095], [.36, .319], [.42, .33], [.48, .34], [.54, .3505], [.6, .362], [.65, .37], [.7, .377], [.76, .3835], [.82, .387], [.88, .391], [.94, .395], [1, .3975], [1.05, .397]),
    thick: [[0, 0], [.004, .01], [.015, .018], [.035, .026], [.06, .036], [.1, .053], [.15, .074], [.22, .087], [.31, .086], [.41, .077], [.51, .062], [.61, .045], [.69, .031], [.75, .022], [.8, .016], [.85, .012]],
    waist: [[0, .5], [.06, .45], [.3, .5], [.85, .5]], above: [[0, 2], [.85, 2]], below: [[0, 2], [.12, 2.2], [.85, 2]],
    paint: (x, y, up) => {
      const flank = smoothstep(.12, .3, x), base = mix(mix(DARK, BACK, smoothstep(.1, .55, up + .12 * lumps(x * 12, y * 14, 2))), PALE, smoothstep(.55, .85, up + .15 * lumps(x * 16, y * 26, 5)) * .8);
      const c = mottled(base, x * 1.2, y * 1.6, 27, .05 * flank + .12 * (1 - smoothstep(0, .25, up)) * (1 - flank), .1 * flank * smoothstep(.5, .8, up) - .1 * (1 - flank));
      // (the roof of its mouth, behind the snout)
      const roof = smoothstep(.2, .1, up) * smoothstep(.02, .035, x) * smoothstep(.135, .118, x);
      return mix(lay(c, mix(PALE, DARK, .35), .045 - x, .02, .6), mix(GUM, GILL, .35 + .3 * smoothstep(.05, .11, x)), roof);
    },
    dorsal: { front: at([.4, .175], [.43, .1435], [.455, .118], [.48, .094], [.505, .072], [.527, .056], [.546, .0485], [.558, .048]), trail: at([.6, .22], [.626, .2085], [.609, .19], [.604, .16], [.602, .125], [.596, .09], [.5875, .066], [.576, .052], [.558, .048]), thickness: .024 },
    dorsal2: { front: at([.88, .315], [.905, .292], [.93, .2825], [.953, .28], [.97, .281]), trail: at([.985, .342], [1, .329], [.986, .315], [.983, .3], [.982, .288], [.97, .281]) },
    anal: { front: at([.88, .385], [.9, .405], [.92, .419], [.94, .4225]), trail: at([.955, .388], [.975, .3975], [.96, .409], [.953, .4175], [.94, .4225]) },
    tail: {
      front: [[.945, -.14], [.915, -.125], [.88, -.096], [.848, -.06], [.822, -.03], [.795, .002], [.812, .03], [.842, .062], [.88, .098], [.922, .132], [.96, .156], [.983, .165], [1, .167]],
      trail: [[.945, -.14], [.944, -.115], [.929, -.084], [.915, -.055], [.905, -.03], [.902, -.006], [.907, .018], [.921, .05], [.94, .082], [.959, .11], [.973, .132], [.986, .147], [1, .167]],
      thickness: .022,
    },
    pectoral: { root: at.one([.252, .285]), front: [[-.012, -.022], [.012, .045], [.036, .092], [.064, .132], [.088, .154], [.1, .158]], trail: [[.09, -.022], [.106, .01], [.103, .05], [.11, .1], [.112, .138], [.1, .158]], droop: .56, thickness: .019 },
    pelvic: { root: at.one([.655, .362]), front: [[0, -.012], [.026, .028], [.062, .066]], trail: [[.07, -.012], [.1, .002], [.084, .026], [.078, .052], [.062, .066]], droop: .85 },
    fin: (part, u, v, x, y, under) => {
      const a = part === 'tail' ? x : u * .1, b = part === 'tail' ? y : v * .15 + (part === 'dorsal2' ? 3 : 0);
      if (under) return mottled(mix(PALE, CHALK, .6), a, b, 26, .1, -.12);
      return mottled(mix(BACK, part === 'pectoral' || part === 'pelvic' ? PALE : DARK, .45), a, b, 26, part === 'pectoral' || part === 'pelvic' ? .14 : -.1, 0);
    },
    eye: { at: at.one([.051, .1535]), radius: .0078, rings: eyeRings('#5f5a51', '#1a1816', .8), dome: .4 },
    gills: {
      lines: [
        at([.178, .1435], [.155, .162], [.142, .19], [.137, .22], [.139, .255], [.148, .285]), at([.204, .1475], [.183, .165], [.171, .192], [.168, .222], [.169, .256], [.175, .29]), at([.226, .153], [.208, .17], [.198, .196], [.195, .224], [.196, .257], [.2, .291]),
        at([.244, .16], [.229, .176], [.22, .2], [.218, .227], [.218, .258], [.221, .289]), at([.26, .169], [.247, .184], [.24, .207], [.238, .231], [.238, .258], [.24, .282]),
      ],
      width: .0036, color: GILL,
    },
    nostrils: { lines: [at([.012, .148], [.0185, .155])], width: .003, color: GILL },
    extra: (fish) => {
      gape(fish);
      keels(fish, { at: at.one([1, .3635]), long: .13, out: .016, color: DARK });
    },
  });
}
