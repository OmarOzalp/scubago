/**
 * Oceanic manta ray (Mobula birostris): the largest ray in the sea, its wings longer and more sharply swept than the reef manta's. Two bright white patches on its shoulders with crisp edges, their front
 * edges straight and level with the mouth, so that the black between and ahead of them makes a T; black round the mouth and on the lobes; beneath, white with a
 * dark, smoky rim and its spots low on the belly. Traced from photographs from above.
 */
import { hex, mix, smoothstep } from './kit';
import { any, area, disc, lay, lumps } from './draw';
import { buildManta } from './manta-kit';

const WHITE = hex('#eef1f0'), GREY = hex('#69737a'), INK = hex('#15181b');
const shoulder = area([[.034, .134], [.09, .139], [.15, .128], [.205, .102], [.17, .092], [.14, .078], [.115, .05], [.1, .02], [.082, .04], [.064, .075], [.04, .1]], true);
const spots = any(disc(.026, -.095, .013), disc(.052, -.075, .009), disc(.008, -.12, .008), disc(.042, -.12, .01), disc(.075, -.1, .007));

export const buildOceanicManta = () => buildManta({
  lead: [[0, .198], [.055, .2], [.075, .204], [.09, .192], [.1, .168], [.112, .146], [.15, .124], [.21, .096], [.29, .056], [.38, .0], [.45, -.058], [.5, -.12]],
  trail: [[0, -.25], [.03, -.242], [.065, -.218], [.125, -.18], [.19, -.156], [.28, -.14], [.37, -.137], [.44, -.134], [.5, -.124]],
  back: hex('#14181b'), sheen: hex('#2b3238'), belly: hex('#f6f7f4'), margin: hex('#3f474d'), eye: hex('#1f1a18'), mouth: hex('#111417'),
  marks: (x, z, c) => {
    c = lay(c, WHITE, shoulder(x, z) + .004 * lumps(x * 60, z * 60, 4), .004, .96);
    return mix(c, GREY, .45 * smoothstep(.03, .0, Math.abs(z + .1 + .35 * (x - .16))) * smoothstep(.08, .14, x) * smoothstep(.34, .2, x));
  },
  under: (x, z, c) => {
    c = mix(c, hex('#4a5258'), .9 * smoothstep(.05, -.03, z + .13 - .06 * smoothstep(.1, .3, x) + .02 * lumps(x * 14, z * 14, 6)) * smoothstep(.07, .16, x));
    c = mix(c, INK, .85 * smoothstep(.155, .185, z) * smoothstep(.09, .03, x));
    return lay(c, INK, spots(x, z), .003);
  },
  lobe: { x: .085, long: .085, wide: .03, tip: hex('#1b2024') }, tail: .36,
});
