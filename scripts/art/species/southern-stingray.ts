/**
 * Southern stingray (Hypanus americanus): the great diamond of the Caribbean's sand flats, straight-edged to a blunt point of a snout, with sharp outer corners. Brown grey, darker down its middle and at
 * its edges, finely sprinkled with pale; dark round the eyes and the holes behind them, a row of small thorns down its back; white beneath; a whip of a tail with a low fold of skin
 * under it and a spine near its root. Traced from a photograph from above.
 */
import { hex, mix, smoothstep } from './kit';
import { lay, lumps, mottle, scattered } from './draw';
import { buildStingray } from './stingray-kit';

const GREY = hex('#5b5a59'), BROWN = hex('#6b6052'), DARK = hex('#2f3034'), PALE = hex('#98907f');

export const buildSouthernStingray = () => buildStingray({
  lead: [[0, .427], [.015, .42], [.05, .398], [.16, .338], [.32, .225], [.435, .105], [.475, .05], [.495, .008], [.5, -.004]], trail: [[0, -.43], [.05, -.428], [.1, -.415], [.21, -.355], [.32, -.258], [.42, -.13], [.475, -.055], [.495, -.018], [.5, -.008]], nose: .427, rear: -.43, high: .062,
  eye: { x: .074, z: .162, mound: .034, high: .03, radius: .0145, iris: hex('#8c6a33'), rim: hex('#2f2820') },
  top: (x, z) => {
    let c = mix(GREY, BROWN, smoothstep(-.5, .4, mottle(x * 12, z * 5, 3)) * smoothstep(.45, .12, x));
    c = mix(c, DARK, .65 * smoothstep(.34, .5, x + .35 * Math.max(0, z - .1)) + .35 * smoothstep(.06, .01, x) * smoothstep(.15, 0, z));
    const { near, own } = scattered(x / .013, z / .013, 4);
    c = lay(c, PALE, (.16 + .1 * own - near) * .013, .002, .5 * smoothstep(.42, .2, x));
    c = mix(c, DARK, .7 * smoothstep(.065, .02, Math.hypot(x - .078, (z - .13) * .7)));
    c = lay(c, PALE, .0028 - Math.hypot(x, ((z / .02) - Math.round(z / .02)) * .02), .0015, z < .12 && z > -.4 ? .9 : 0);
    return mix(c, DARK, .2 * smoothstep(.1, .6, lumps(x * 22, z * 22, 9)));
  },
  hole: hex('#1c1a19'), lip: hex('#5b564e'), belly: hex('#f8f6ef'), margin: hex('#8d867a'), line: hex('#8b8375'),
  tail: { from: -.42, length: .85, radius: .019, taper: 1.15, flat: .75, paint: (t, under) => mix(mix(hex('#5e574c'), hex('#2a2725'), smoothstep(.1, .45, t)), hex('#c9c2b3'), .5 * smoothstep(.75, 1, under) * smoothstep(.3, .1, t)), fold: { under: [[.22, 0], [.3, .014], [.55, .012], [.75, .001]], paint: () => hex('#24211f') }, spine: { at: .2, length: .07, color: hex('#d8cfb8') } },
  joints: [-.46, -.72, -1.02], pelvic: { at: -.37, out: .055, back: .09, breadth: .06, paint: GREY },
});
