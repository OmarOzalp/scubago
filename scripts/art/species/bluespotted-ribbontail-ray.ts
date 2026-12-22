/**
 * Bluespotted ribbontail ray (Taeniura lymma): a smooth oval of mustard yellow scattered with electric blue spots, large in the middle and small toward its edge; bright eyes standing high out of its back; a stout
 * tail with a blue stripe down each side, a fold of skin under its end, and a white tip. Traced from a photograph from above.
 */
import { hex, mix, smoothstep } from './kit';
import { any, lay, lumps, scattered, stroke } from './draw';
import { buildStingray, oval } from './stingray-kit';

const OCHRE = hex('#c18a22'), GOLD = hex('#dda433'), SHADE = hex('#93661f'), BLUE = hex('#1583f0'), RING = hex('#6a6fae');
const front = oval(0, .59, 2), back = oval(0, -.57, 2.2), stripe = any(stroke([[.03, -.39], [.034, -.47], [.026, -.57]], .0085));

export const buildBluespottedRibbontailRay = () => buildStingray({
  lead: front, trail: back, nose: .59, rear: -.57, high: .075,
  eye: { x: .082, z: .3, mound: .042, high: .04, radius: .021, iris: hex('#e8b33c'), rim: hex('#7c5a22') },
  top: (x, z) => {
    let c = mix(OCHRE, GOLD, smoothstep(-.4, .5, lumps(x * 6, z * 6, 2)));
    const rim = Math.min(front(x) - z, z - back(x), .5 - x);
    c = mix(c, GOLD, .7 * smoothstep(.08, .02, rim)); c = mix(c, SHADE, .3 * smoothstep(.07, 0, x) * smoothstep(.2, 0, z));
    // Bigger spots over the middle, small ones between and toward the edge.
    const inner = smoothstep(.06, .18, rim), a = scattered(x / .066, z / .066, 5, .8), b = scattered(x / .042, z / .042, 21, .85), mound = Math.hypot(x - .082, z - .288) < .05;
    const big = (.2 + .12 * a.own) * .066 * (.5 + .5 * inner) - a.near * .066, small = rim < .05 ? -1 : (.15 + .1 * b.own) * .042 - b.near * .042, spot = mound ? -1 : Math.max(big, a.near * .066 > .03 ? small : -1);
    c = lay(c, RING, spot + .0022, .0022, .45);
    return lay(lay(c, BLUE, spot, .0018), BLUE, stripe(x, z), .002, .8);
  },
  hole: hex('#241a10'), lip: hex('#a4732a'), belly: hex('#fbf8ef'), margin: hex('#d8b56a'), line: hex('#a08c66'), rim: .03,
  tail: {
    from: -.555, length: .8, radius: .037, taper: .95, flat: .62, paint: (t, under) => mix(lay(mix(OCHRE, SHADE, .3 * smoothstep(.2, .8, t)), BLUE, .12 - Math.abs(under - .3), .04), hex('#f4f2ea'), Math.max(smoothstep(.93, .97, t), .8 * smoothstep(.75, .95, under))),
    fold: { under: [[.52, 0], [.62, .026], [.8, .03], [.93, .016], [1, .002]], over: [[.6, 0], [.72, .008], [.92, .006], [1, .001]], paint: (t) => (t > .86 ? hex('#f4f2ea') : BLUE) }, spine: { at: .5, length: .07, color: hex('#e7dcc0') },
  },
  joints: [-.63, -.85, -1.09], pelvic: { at: -.5, out: .06, back: .115, breadth: .075, paint: hex('#c98f3a') },
});
