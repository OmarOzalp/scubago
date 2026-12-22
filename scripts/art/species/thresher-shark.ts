/**
 * Pelagic thresher (Alopias pelagicus): half of it is tail. The upper lobe, as long as all the rest, sweeps up from the tail stock and back in the
 * curve of a scythe blade; the lower is a short hook. A small, short-snouted head with an enormous round eye and a tiny mouth; a stout, smooth
 * body, an upright dorsal at its middle, and very long, straight pectorals with blunt ends. Metallic blue-grey above, silver down the
 * flanks, white below.
 * Traced from a photograph of its side, the tail drawn out to its true length.
 */
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { curve, hex, mix, smoothstep } from './kit';
import { lay, mottle, stroke, traced } from './draw';
import { drawnShark, eyeRings, shade } from './shark-kit';

const BACK = hex('#3d4a63'), FLANK = hex('#7c8798'), SILVER = hex('#c9cfd3'), BELLY = hex('#f6f6f2'), FIN = hex('#38435a'), DUSK = hex('#1b2130');
const at = traced({ snout: [.067, .284], end: 1.14, level: [.4, .28] });

const dark = shade(
  at([.067, .291], [.1, .299], [.14, .306], [.2, .312], [.25, .314], [.3, .315], [.4, .315], [.5, .312], [.65, .308]),
  at([.067, .28], [.1, .282], [.14, .279], [.2, .276], [.25, .278], [.3, .289], [.4, .29], [.5, .288], [.65, .292]),
);
const sheen = stroke(at([.15, .262], [.25, .26], [.35, .266], [.47, .272], [.6, .286]), (t) => .02 * Math.sin(Math.PI * t) - .009);

// The scythe: its middle line, turning from steep to flat as it goes back, and how wide the blade is along it.
const [rootX, rootY] = at.one([.665, .283]), blade: { x: number; y: number; dx: number; dy: number }[] = [];
const slope = curve([[0, 38], [.12, 45], [.35, 38], [.7, 25], [1, 13]]), wide = curve([[0, .046], [.14, .037], [.35, .026], [.65, .0165], [.85, .0105], [.93, .009], [1, 0]]);
for (let i = 0, x = rootX, y = rootY; i <= 60; i++) { const a = slope(i / 60) * Math.PI / 180, step = .545 / 60; blade.push({ x, y, dx: Math.cos(a), dy: Math.sin(a) }); x += step * Math.cos(a); y += step * Math.sin(a); }
const stretch = (1 - rootX) / (blade[60].x - rootX), rungs = [5, 12, 20, 28, 36, 44, 51, 56, 60];
const edge = (side: 1 | -1) => rungs.map((i) => { const { x, y, dx, dy } = blade[i], w = side * wide(i / 60); return [rootX + (x - rootX) * stretch - dy * w, y + dx * w] as [number, number]; });

export function buildThresherShark() {
  return drawnShark({
    rig: SWIM_RIGS['thresher-shark'] as SharkRig, nose: .38,
    back: at([.067, .284], [.0695, .28], [.08, .273], [.1, .2595], [.12, .248], [.15, .237], [.19, .229], [.23, .2255], [.28, .224], [.33, .2215], [.36, .221], [.4, .2255], [.435, .231], [.48, .239], [.53, .25], [.58, .26], [.62, .268], [.65, .274]),
    belly: at([.067, .284], [.0695, .288], [.08, .295], [.095, .302], [.108, .3055], [.114, .3115], [.13, .322], [.16, .333], [.2, .3375], [.25, .338], [.3, .3355], [.35, .333], [.4, .33], [.46, .327], [.52, .323], [.58, .32], [.61, .318], [.65, .314]),
    thick: [[0, 0], [.004, .009], [.015, .02], [.035, .033], [.06, .043], [.1, .052], [.15, .057], [.21, .058], [.28, .053], [.36, .042], [.43, .029], [.49, .018], [.53, .012], [.56, .008]],
    waist: [[0, .5], [.08, .45], [.2, .48], [.56, .5]], above: [[0, 2], [.56, 2]], below: [[0, 2.1], [.08, 2.3], [.3, 2.1], [.56, 2]],
    paint: (x, y, up) => lay(mix(BELLY, mix(mix(FLANK, BACK, smoothstep(.4, .85, up)), BACK, .3 * mottle(x * 22, y * 50, 3)), dark(x, y)), SILVER, sheen(x, y), .009, .55),
    dorsal: { front: at([.345, .245], [.363, .218], [.374, .197], [.387, .175], [.399, .16], [.4105, .1535]), trail: at([.425, .245], [.4385, .2315], [.4245, .222], [.4195, .205], [.4215, .18], [.42, .162], [.4165, .155], [.4105, .1535]), thickness: .015 },
    dorsal2: { front: at([.56, .264], [.569, .2565], [.577, .254]), trail: at([.58, .268], [.592, .2635], [.5795, .259], [.577, .254]) },
    anal: { front: at([.575, .314], [.587, .3225], [.596, .326]), trail: at([.6, .312], [.613, .319], [.6, .3215], [.596, .326]) },
    tail: {
      front: [...at([.671, .372], [.655, .356], [.644, .337], [.634, .316], [.636, .285], [.645, .2655]), ...edge(1)],
      trail: [...at([.671, .372], [.677, .352], [.679, .335], [.688, .32], [.702, .306], [.717, .29]), ...edge(-1)],
      thickness: .02, stations: 34, upperPivot: .06, lowerPivot: .03,
    },
    pectoral: { root: at.one([.252, .313]), front: [[-.01, -.02], [.016, .045], [.048, .105], [.083, .157], [.116, .194], [.138, .207]], trail: [[.07, -.02], [.084, .01], [.079, .036], [.094, .092], [.12, .15], [.142, .188], [.138, .207]], droop: .42, thickness: .014 },
    pelvic: { root: at.one([.488, .315]), front: [[0, -.012], [.026, .02], [.046, .042]], trail: [[.042, -.012], [.062, .002], [.05, .018], [.046, .042]], droop: .7 },
    fin: (part, u, v, _x, _y, under) => {
      if (part === 'tail') return lay(mix(FIN, FLANK, .35 * smoothstep(.05, .35, u) * (1 - smoothstep(.55, .9, u))), mix(FLANK, SILVER, .5), u - .95, .04, .6);
      if (part === 'pelvic' || part === 'pectoral') return under ? lay(mix(BELLY, FLANK, .3), DUSK, Math.max(v - .9, u - .95), .15, .55) : lay(mix(FIN, FLANK, .3 * u), DUSK, v - .95, .2, .5);
      return lay(mix(FIN, FLANK, .3 * u), DUSK, v - .9, .3, .5);
    },
    eye: { at: at.one([.1205, .2905]), radius: .0142, rings: eyeRings('#e4ddc6', '#1a1a20', .8), dome: .4 },
    gills: { lines: [at([.206, .288], [.2075, .3], [.21, .312]), at([.2205, .288], [.2225, .303], [.226, .318]), at([.236, .287], [.2375, .304], [.2415, .322]), at([.25, .285], [.252, .303], [.257, .322])], width: .0018, color: hex('#465064') },
    mouth: { line: at([.107, .3055], [.114, .3045], [.124, .306], [.135, .311]), width: .0032, color: hex('#3a3239') },
    nostrils: { lines: [at([.09, .2945], [.0945, .2985])], width: .002, color: hex('#465064') },
  });
}
