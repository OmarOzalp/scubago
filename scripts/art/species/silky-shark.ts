/**
 * Silky shark (Carcharhinus falciformis): the slim shark of the open sea. A long, narrow, pointed snout; a smooth, slender body; a small, low
 * first dorsal with a rounded tip, set well back behind the long, sickle-shaped pectorals; a tiny second dorsal and anal fin, each trailing a
 * long, thread-like free tip; a long upper tail lobe. Dark bronze above with a metallic sheen, white below, the edge between them low on
 * the cheek and soft on the flank.
 * The body is traced from a photograph of its side, the tail from another.
 */
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep } from './kit';
import { lay, mottle, stroke, traced } from './draw';
import { drawnShark, eyeRings, shade, slit } from './shark-kit';

const BACK = hex('#4f4842'), FLANK = hex('#7e756a'), BELLY = hex('#f6f2e8'), FIN = hex('#625a53'), WARM = hex('#9d9183'), DUSK = hex('#292420'), GOLD = hex('#d3c6ad');
const at = traced({ snout: [.155, .333], end: 1.155, level: [.65, .338] });

const dark = shade(
  at([.155, .342], [.19, .347], [.234, .351], [.3, .35], [.37, .35], [.43, .358], [.5, .372], [.6, .379], [.7, .372], [.8, .366], [.9, .378]),
  at([.155, .331], [.19, .333], [.234, .336], [.3, .333], [.37, .33], [.43, .328], [.5, .325], [.6, .33], [.7, .335], [.8, .342], [.9, .36]),
);
const sheen = stroke(at([.25, .342], [.34, .344], [.42, .344], [.52, .348], [.66, .352], [.8, .352]), (t) => .018 * Math.sin(Math.PI * t) - .01);

export function buildSilkyShark() {
  return drawnShark({
    rig: SWIM_RIGS['silky-shark'] as SharkRig, nose: .4,
    back: at([.155, .333], [.158, .33], [.167, .326], [.18, .3205], [.2, .3135], [.23, .304], [.26, .295], [.3, .284], [.35, .272], [.4, .2645], [.45, .26], [.5, .2575], [.54, .257], [.58, .262], [.62, .27], [.65, .279], [.7, .291], [.75, .305], [.8, .322], [.83, .334], [.86, .347], [.885, .355], [.92, .361]),
    belly: at([.155, .333], [.158, .3365], [.167, .341], [.18, .3465], [.2, .353], [.22, .358], [.2285, .3605], [.234, .3665], [.25, .376], [.27, .383], [.3, .391], [.33, .397], [.37, .401], [.42, .403], [.5, .404], [.6, .404], [.66, .403], [.7, .401], [.75, .398], [.8, .394], [.84, .39], [.86, .388], [.885, .387], [.92, .383]),
    thick: [[0, 0], [.004, .009], [.015, .019], [.04, .033], [.08, .047], [.13, .058], [.2, .067], [.28, .071], [.37, .069], [.47, .06], [.57, .044], [.65, .029], [.7, .019], [.735, .013], [.77, .009]],
    waist: [[0, .5], [.12, .42], [.35, .46], [.8, .5]], above: [[0, 2], [.8, 2]], below: [[0, 2.1], [.12, 2.5], [.4, 2.2], [.8, 2]],
    paint: (x, y, up) => {
      const bronze = mix(mix(FLANK, BACK, smoothstep(.4, .85, up)), BACK, .3 * mottle(x * 20, y * 40, 6));
      return lay(mix(BELLY, bronze, dark(x, y)), GOLD, sheen(x, y), .01, .5);
    },
    dorsal: { front: at([.515, .275], [.535, .254], [.55, .239], [.57, .215], [.585, .199], [.6, .189], [.613, .1855]), trail: at([.64, .29], [.653, .279], [.632, .267], [.621, .25], [.6215, .225], [.622, .202], [.619, .19], [.613, .1855]), thickness: .015 },
    dorsal2: { front: at([.78, .33], [.796, .316], [.807, .3095], [.815, .308]), trail: at([.815, .338], [.853, .3385], [.824, .3245], [.818, .315], [.815, .308]) },
    anal: { front: at([.78, .387], [.796, .402], [.808, .411], [.818, .4135]), trail: at([.815, .382], [.853, .3905], [.827, .398], [.82, .405], [.818, .4135]) },
    tail: {
      front: at([.966, .502], [.946, .495], [.924, .473], [.907, .447], [.894, .416], [.88, .372], [.894, .339], [.916, .307], [.955, .27], [1.008, .228], [1.056, .186], [1.078, .167], [1.122, .137], [1.155, .117]),
      trail: at([.966, .502], [.965, .484], [.961, .46], [.956, .434], [.953, .407], [.954, .394], [.968, .372], [.995, .337], [1.025, .285], [1.06, .232], [1.094, .19], [1.103, .184], [1.126, .157], [1.155, .117]),
    },
    pectoral: { root: at.one([.415, .387]), front: [[-.01, -.02], [.02, .035], [.06, .092], [.105, .142], [.15, .176], [.182, .19]], trail: [[.08, -.02], [.094, .01], [.086, .034], [.1, .082], [.138, .138], [.182, .19]], droop: .42, thickness: .014 },
    pelvic: { root: at.one([.67, .399]), front: [[0, -.012], [.026, .018], [.05, .032]], trail: [[.046, -.012], [.074, .001], [.057, .015], [.05, .032]], droop: .75 },
    fin: (part, u, v, _x, _y, under) => {
      if (part === 'tail') return lay(mix(FIN, WARM, .35 * smoothstep(.1, .5, u)), DUSK, Math.max(u - .95, .06 - v), .2, .6);
      if (part === 'pectoral' || part === 'pelvic') return under ? lay(mix(BELLY, WARM, .2), DUSK, v - .88, .1, .8) : lay(mix(FIN, WARM, .2 * u), DUSK, v - .95, .15, .6);
      return part === 'anal' ? mix(BELLY, FIN, .55) : lay(mix(FIN, WARM, .2 + .45 * u), DUSK, Math.max(v - 1, u - 1), .06, .5);
    },
    eye: { at: at.one([.234, .343]), radius: .0082, rings: eyeRings('#e2d8bf', '#b8a983', .62), pupil: slit(1.6), dome: .36 },
    gills: { lines: [at([.3725, .331], [.372, .349], [.3725, .366]), at([.3915, .329], [.3905, .348], [.391, .37]), at([.409, .329], [.4075, .349], [.405, .37]), at([.425, .332], [.421, .347], [.416, .365]), at([.4375, .336], [.431, .347], [.4235, .36])], width: .0015, color: hex('#5a4f43') },
    mouth: { line: at([.228, .3602], [.2425, .3625], [.258, .367], [.2745, .3705], [.288, .3755]), color: hex('#5d4f43') },
    nostrils: { lines: [at([.1945, .3465], [.2, .35])], width: .002, color: hex('#5a4d42') },
  });
}
