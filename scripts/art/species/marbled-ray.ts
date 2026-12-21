/**
 * Marbled ray (Taeniurops meyeni), the round ribbontail ray: a great, thick, nearly round disc of black and grey, marbled all over with fine pale flecks and blotches; a black tail no longer than the body with a deep black fold of skin
 * hanging under it to its tip. White beneath. Traced from a photograph from above.
 */
import { hex, mix, smoothstep } from './kit';
import { lay, lumps, mottle } from './draw';
import { buildStingray, oval } from './stingray-kit';

const BLACK = hex('#1b1f22'), SLATE = hex('#394148'), PALE = hex('#8d9896');
const front = oval(.02, .45, 2.4), back = oval(.02, -.48, 1.9);

export const buildMarbledRay = () => buildStingray({
  lead: front, trail: back, nose: .47, rear: -.46, high: .085,
  eye: { x: .088, z: .2, mound: .036, high: .024, radius: .0145, iris: hex('#8f8468'), rim: hex('#22262a') },
  top: (x, z) => {
    const rim = Math.min(front(x) - z, z - back(x), .5 - x), fine = mottle(x * 62, z * 62, 4, 2), broad = mottle(x * 7, z * 7, 12), inner = smoothstep(.02, .14, rim);
    let c = mix(BLACK, SLATE, smoothstep(-.5, .5, broad) * .9);
    c = lay(c, PALE, fine - .2 + .34 * broad - .3 * (1 - inner), .16, .85 * inner);
    return mix(c, BLACK, .5 * smoothstep(.3, .7, lumps(x * 16, z * 16, 7)));
  },
  hole: hex('#0a0b0c'), lip: hex('#23282b'), belly: hex('#f3f2ec'), margin: hex('#5c6468'), line: hex('#8b8b86'), rim: .06,
  tail: { from: -.44, length: .85, radius: .028, taper: .95, flat: .8, paint: (t) => mix(SLATE, hex('#101315'), smoothstep(0, .3, t)), fold: { under: [[.3, 0], [.4, .034], [.65, .036], [.88, .022], [1, .003]], paint: () => hex('#0d1012') }, spine: { at: .3, length: .08, color: hex('#c9c3b2') } },
  joints: [-.5, -.78, -1.06], pelvic: { at: -.4, out: .06, back: .1, breadth: .075, paint: hex('#2b3136') }, wing: [[0, .008], [.2, .018], [.38, .012], [.5, .001]],
});
