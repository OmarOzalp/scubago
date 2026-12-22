/**
 * Great hammerhead (Sphyrna mokarran): the biggest of the hammerheads. A wide, thin hammer whose front edge runs all but straight across, with one
 * notch at its middle, its ends cut off square round the eyes; and an enormous first dorsal, tall, narrow and swept back like a sickle. A
 * second dorsal and an anal fin larger than other hammerheads', deeply notched; sickle pelvics; a long upper tail lobe. Bronze to grey-brown
 * above, pale below, the smaller fins tipped with black.
 * Traced from a photograph of its side, the hammer from others seen from above.
 */
import { SWIM_RIGS, type SharkRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep } from './kit';
import { lay, mottle } from './draw';
import { drawnShark, hammer, levelled, shade } from './shark-kit';

const BACK = hex('#726c62'), FLANK = hex('#999286'), BELLY = hex('#f2ede1'), FIN = hex('#797368'), DUSK = hex('#23201d');
const at = levelled({ snout: [.075, .25], end: .93, centre: [[.075, .25], [.14, .247], [.2, .2445], [.3, .2485], [.4, .2575], [.5, .2665], [.6, .2765], [.7, .283], [.76, .2885], [.81, .291]] });

const dark = shade(
  at([.075, .254], [.14, .264], [.2, .273], [.26, .292], [.35, .315], [.5, .325], [.6, .312], [.7, .303], [.8, .303]),
  at([.075, .245], [.14, .252], [.2, .254], [.26, .264], [.35, .286], [.5, .3], [.6, .289], [.7, .286], [.8, .292]),
);

export function buildGreatHammerhead() {
  return drawnShark({
    rig: SWIM_RIGS['great-hammerhead'] as SharkRig, nose: .43,
    back: at([.075, .25], [.078, .246], [.1, .238], [.12, .232], [.14, .226], [.17, .2165], [.2, .208], [.24, .1985], [.28, .191], [.32, .1865], [.36, .1875], [.4, .193], [.45, .2005], [.5, .208], [.55, .2165], [.6, .2255], [.64, .2325], [.68, .2425], [.71, .252], [.74, .262], [.76, .267], [.79, .275]),
    belly: at([.075, .25], [.078, .254], [.1, .261], [.12, .2655], [.14, .2695], [.17, .2765], [.2, .284], [.24, .2955], [.28, .305], [.32, .313], [.36, .3185], [.4, .3225], [.45, .3265], [.5, .328], [.55, .3265], [.6, .3235], [.64, .3215], [.68, .3165], [.71, .313], [.74, .3115], [.76, .311], [.79, .309]),
    thick: [[0, 0], [.01, .02], [.04, .031], [.09, .039], [.14, .049], [.2, .062], [.28, .072], [.36, .073], [.46, .064], [.56, .048], [.65, .031], [.72, .02], [.78, .013], [.84, .009]],
    waist: [[0, .5], [.12, .45], [.35, .47], [.84, .5]], above: [[0, 2], [.8, 2]], below: [[0, 2.2], [.12, 2.4], [.4, 2.2], [.84, 2]],
    paint: (x, y, up) => mix(BELLY, mix(mix(FLANK, BACK, smoothstep(.45, .92, up)), BACK, .35 * mottle(x * 22, y * 36, 16)), dark(x, y)),
    dorsal: { front: at([.305, .21], [.335, .1795], [.355, .152], [.375, .1235], [.4, .0915], [.42, .0705], [.44, .0545], [.4555, .0475]), trail: at([.43, .215], [.45, .2045], [.434, .1865], [.4275, .165], [.429, .14], [.435, .112], [.444, .0865], [.455, .0635], [.4595, .0515], [.4555, .0475]), thickness: .021 },
    dorsal2: { front: at([.625, .243], [.65, .2285], [.67, .2165], [.685, .209], [.698, .2065]), trail: at([.695, .265], [.713, .2545], [.691, .24], [.687, .23], [.6915, .2185], [.6985, .21], [.698, .2065]) },
    anal: { front: at([.61, .316], [.63, .335], [.645, .3465], [.658, .3515], [.669, .3495]), trail: at([.68, .308], [.698, .3165], [.668, .327], [.6595, .336], [.6635, .345], [.669, .3495]) },
    tail: {
      front: at([.797, .395], [.783, .3855], [.77, .364], [.759, .341], [.7475, .315], [.752, .269], [.775, .2565], [.805, .2395], [.835, .2215], [.865, .1995], [.89, .1805], [.907, .1655], [.918, .152], [.93, .1435]),
      trail: at([.797, .395], [.798, .376], [.7945, .352], [.793, .332], [.7965, .3165], [.806, .303], [.825, .2855], [.848, .263], [.8705, .238], [.8925, .2115], [.907, .192], [.9215, .1775], [.926, .1585], [.93, .1435]),
      thickness: .017,
    },
    pectoral: { root: at.one([.262, .293]), front: [[-.012, -.022], [.015, .035], [.042, .077], [.073, .113], [.102, .137], [.122, .146]], trail: [[.086, -.022], [.1, .006], [.084, .028], [.088, .07], [.104, .114], [.122, .146]], droop: .45 },
    pelvic: { root: at.one([.49, .322]), front: [[0, -.012], [.028, .024], [.058, .052], [.074, .06]], trail: [[.062, -.012], [.094, .002], [.07, .02], [.067, .043], [.074, .06]], droop: .8 },
    fin: (part, u, v, _x, _y, under) => {
      if (part === 'pectoral') return under ? lay(BELLY, DUSK, v - .9 + .1 * u, .07, .8) : lay(mix(FIN, FLANK, .3 * u), DUSK, v - .97, .08, .6);
      if (part === 'tail') return lay(mix(FIN, FLANK, .15 + .55 * smoothstep(.1, .7, u)), DUSK, Math.max(.05 - v, u - .98), .08, .5);
      if (part === 'dorsal') return lay(mix(FIN, FLANK, .2 + .4 * u), DUSK, Math.max(v - .99, u - .97), .06, .5);
      return lay(mix(part === 'anal' ? BELLY : FIN, FLANK, .4), DUSK, v + .25 * u - .82, .12, .9);
    },
    gills: { lines: [at([.226, .259], [.2255, .275], [.2275, .288]), at([.238, .258], [.237, .275], [.238, .291]), at([.249, .258], [.248, .276], [.248, .293]), at([.26, .26], [.258, .277], [.257, .295]), at([.2695, .264], [.267, .279], [.2645, .293])], width: .0018, color: hex('#544a3c') },
    mouth: { line: at([.13, .267], [.139, .2635], [.15, .264], [.158, .267]), width: .0026, color: hex('#4d3f35') },
    extra: (fish) => hammer(fish, {
      front: [[0, .009], [.006, .006], [.016, .001], [.046, 0], [.085, .002], [.116, .006], [.131, .0095], [.137, .016]],
      rear: [[0, .1], [.018, .092], [.03, .078], [.049, .066], [.085, .062], [.116, .062], [.131, .059], [.137, .048]],
      thickness: .03, y: -.004, droop: .01, eye: { radius: .0082, rim: hex('#c9bfa8'), iris: hex('#1a1714') },
      paint: (u, out, under) => (under ? mix(BELLY, FLANK, .12 * out) : mix(lay(BACK, BELLY, .045 - u, .02, .4), FLANK, .35 * out + .2 * smoothstep(.6, 1, u))),
    }),
  });
}
