/**
 * Basking shark (Cetorhinus maximus): the second biggest fish, a slow plankton-strainer of cool seas. A pointed, fleshy cone of a snout, a small
 * eye just behind it, and under them the mouth it feeds with, gaping: the whole head an open tube as deep as its neck, dark inside, a thin white lip
 * round the edge. Five enormous gill slits all but meet round the neck, top and bottom. A big,
 * triangular first dorsal, a keeled tail stock, a crescent tail. Mottled grey-brown, paler along the back, broken up with ragged dark and
 * chalky patches; pale undersides to the fins.
 * Traced from a photograph of its side; the open mouth, and the tail, which the photograph leaves out, from others.
 */
import { Vector3 } from 'three';
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { curve, hex, mix, smoothstep, TAU, type RGB } from './kit';
import { lay, lumps, mottle } from './draw';
import type { FishContext } from './fish';
import { patch } from './patch';
import { drawnShark, eyeRings, keels, levelled } from './shark-kit';

const BACK = hex('#6b6a67'), PALE = hex('#a09e99'), DARK = hex('#474746'), CHALK = hex('#c5c3bc'), GILL = hex('#252524'), LIP = hex('#efece4'), GUM = hex('#8f877c'), THROAT = hex('#2b2826'), ARCH = hex('#a79c8e');
const at = levelled({
  snout: [-.018, .14], end: 1.3, centre: [[-.018, .212], [.06, .214], [.12, .218], [.2, .224], [.3, .23], [.4, .24], [.5, .257], [.6, .281], [.7, .303], [.8, .3265], [.9, .3455], [1, .3635], [1.06, .373]],
  along: [[0, 0], [.2, .225], [.334, .36], [.5, .53], [.68, .68], [.8, .8], [1, 1]],
});

/** Its mottling: `k` sets the scale, `pale` how much of it is chalky. */
const mottled = (base: RGB, a: number, b: number, k: number, pale: number, dark: number) => {
  const c = lay(base, DARK, mottle(a * k, b * k, 21, 4) - .3 + dark, .12, .5);
  return lay(c, CHALK, mottle(a * k * 1.3 + 40, b * k * 1.3, 33, 4) - .42 + pale, .1, .5);
};

/**
 * Its skin: a pale band along the top of the back, broken along its lower edge by dark blotches; below it the dark flank, scattered with chalky patches,
 * lighter again under the belly.
 */
const backLine = curve(at([-.018, .14], [.12, .132], [.2, .1415], [.3, .147], [.42, .152], [.53, .179], [.62, .206], [.74, .246], [.86, .288], [1, .33])), bellyLine = curve(at([-.018, .29], [.2, .3085], [.36, .319], [.54, .3505], [.7, .377], [.88, .391], [1.05, .397]));
function hide(x: number, y: number, p: Vector3): RGB {
  const low = bellyLine(x), up = (y - low) / Math.max(.02, backLine(x) - low), round = Math.atan2(Math.abs(p.x), y - (backLine(x) + low) / 2) * .08;
  let c = mix(BACK, DARK, .55 + .35 * lumps(x * 12, y * 14, 2));
  const edge = up + .1 * lumps(x * 26, y * 30, 5);
  c = mix(c, PALE, .62 * smoothstep(.74, .84, edge)); c = mix(c, PALE, .45 * smoothstep(.2, .06, up));
  c = lay(c, DARK, mottle(x * 46, round * 46, 9, 4) - .06 - 5 * Math.abs(up - .84), .1, .85);
  c = lay(c, CHALK, mottle(x * 34 + 40, round * 34, 33, 4) - .3 - .5 * smoothstep(.72, .85, up), .07, .6);
  return c;
}

/** The edge of the open mouth in the side view, from under the nose (0) round to the lower lip (1): back a little, down, and forward again to the lip. */
const jawX = curve([[0, .014], [.18, .031], [.4, .046], [.62, .05], [.82, .044], [1, .032]]), jawY = curve([[0, .163], [.18, .183], [.5, .226], [.82, .272], [1, .29]]);

/**
 * The mouth: the head is a tube as deep as the neck, open in front. Its cheeks and throat run straight on from the neck to the edge of the jaw; inside it
 * is dark, barred by the pale arches of the gills; a thin white lip goes round the edge.
 */
function gape(fish: FishContext) {
  const neck = at.one([.162, .2])[0], wide = .084, count = 28;
  const rim = (phi: number) => {
    const k = (1 - Math.cos(phi)) / 2, [s, y] = at.one([jawX(k), jawY(k)]), out = Math.sign(Math.sin(phi)) * Math.abs(Math.sin(phi)) ** .78;
    return new Vector3(wide * out * (.42 + .58 * smoothstep(0, .42, k)), y, fish.z(s));
  };
  const wall = (inset: number) => (u: number, v: number) => {
    const phi = TAU * u, front = rim(phi), back = fish.surface(neck, phi, -.0015 - inset), low = (1 - Math.cos(phi)) / 2, on = Math.sin(v * Math.PI / 2);
    // (it widens at once behind the lip and comes in to the neck along the body: one smooth skin; the throat bags a little)
    const p = new Vector3(front.x + (back.x - front.x) * on, front.y + (back.y - front.y) * on, front.z + (back.z - front.z) * v), full = Math.sin(Math.PI * v);
    p.x *= 1 + (.05 * full * low) - inset * 9; p.y -= .007 * full * low - inset * low;
    return p;
  };
  const skin = (p: Vector3) => fish.skin(Math.max(0, fish.sOf(p.z))), heart = at.one([.05, .226])[1], from = (p: Vector3) => new Vector3(p.x, p.y - heart, 0);
  patch(fish.mesh, { cols: count, rows: 6, texels: [110, 50], at: wall(.005), skin, outward: (p) => from(p).negate(), paint: (u, v) => {
    const bar = Math.abs(((v * 5.5 + .12 * Math.cos(TAU * u)) % 1) - .5);
    return mix(mix(GUM, THROAT, smoothstep(.0, .22, v)), ARCH, .75 * smoothstep(.12, .03, bar) * smoothstep(.18, .3, v) * smoothstep(1, .75, v));
  } });
  patch(fish.mesh, { cols: count, rows: 6, texels: [150, 70], at: wall(0), skin, outward: from, paint: (_u, _v, p) => hide(fish.sOf(p.z), p.y, p) });
  patch(fish.mesh, { cols: count, rows: 5, texels: [60, 8], skin, outward: (p) => p.clone().sub(rim(Math.atan2(p.x, p.y - heart))), at: (u, v) => {
    const phi = TAU * u, c = rim(phi), out = from(c).normalize(), a = TAU * v, r = .0026 + .0012 * (1 - Math.cos(phi)) / 2; return c.addScaledVector(out, r * Math.cos(a)).add(new Vector3(0, 0, r * Math.sin(a)));
  }, paint: (u) => mix(mix(BACK, LIP, smoothstep(.3, .8, (1 - Math.cos(TAU * u)) / 2)), PALE, .3 * lumps(u * 30, 1, 3)) });
}

export function buildBaskingShark() {
  return drawnShark({
    rig: SWIM_RIGS['basking-shark'] as SharkRig, nose: .4, rings: 40, texels: [512, 168],
    back: at([-.018, .146], [-.0168, .1385], [-.012, .1325], [-.003, .1292], [.01, .1298], [.026, .1322], [.045, .1322], [.08, .131], [.12, .1318], [.16, .1365], [.2, .1415], [.25, .145], [.3, .147], [.36, .1485], [.42, .152], [.47, .163], [.53, .179], [.59, .197], [.62, .206], [.68, .2255], [.74, .246], [.8, .268], [.86, .288], [.9, .3], [.95, .315], [1, .33], [1.05, .3475]),
    belly: at([-.018, .146], [-.0168, .1515], [-.012, .1565], [-.003, .1605], [.01, .1635], [.03, .1675], [.05, .172], [.07, .179], [.09, .193], [.11, .217], [.13, .25], [.15, .285], [.17, .303], [.2, .3085], [.25, .309], [.3, .3095], [.36, .319], [.42, .33], [.48, .34], [.54, .3505], [.6, .362], [.65, .37], [.7, .377], [.76, .3835], [.82, .387], [.88, .391], [.94, .395], [1, .3975], [1.05, .397]),
    thick: [[0, 0], [.004, .012], [.012, .0195], [.03, .0265], [.055, .038], [.09, .054], [.13, .072], [.17, .083], [.22, .088], [.31, .086], [.41, .077], [.51, .062], [.61, .045], [.69, .031], [.75, .022], [.8, .016], [.85, .012]],
    waist: [[0, .5], [.06, .45], [.3, .5], [.85, .5]], above: [[0, 2], [.85, 2]], below: [[0, 2], [.12, 2.2], [.85, 2]],
    paint: (x, y, up, p) => {
      // (the roof of its mouth, behind the nose)
      const roof = smoothstep(.24, .12, up) * smoothstep(.026, .036, x) * smoothstep(.15, .13, x);
      return mix(hide(x, y, p), mix(GUM, THROAT, smoothstep(.03, .07, x)), roof);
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
        at([.186, .1405], [.163, .153], [.148, .177], [.141, .21], [.142, .25], [.15, .288]), at([.21, .144], [.187, .157], [.173, .18], [.168, .212], [.169, .252], [.176, .294]), at([.231, .149], [.21, .162], [.197, .185], [.192, .216], [.193, .254], [.199, .295]),
        at([.249, .156], [.231, .169], [.219, .191], [.215, .219], [.215, .255], [.22, .292]), at([.264, .165], [.249, .177], [.24, .199], [.236, .225], [.236, .256], [.24, .286]),
      ],
      width: .0042, color: GILL,
    },
    nostrils: { lines: [at([.012, .148], [.0185, .155])], width: .003, color: GILL },
    extra: (fish) => {
      gape(fish);
      keels(fish, { at: at.one([1, .3635]), long: .13, out: .016, color: DARK });
    },
  });
}
