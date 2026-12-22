/**
 * Reef manta ray (Mobula alfredi): black above, white beneath, on wings three times as wide as its body is long. From above two pale, soft, hooked patches lie on its shoulders, fading backward,
 * and paler chevrons cross its wings; the lobes at its mouth are tipped white; beneath, dark spots between and behind the gills, its own as a
 * fingerprint is. Traced from a photograph from above.
 */
import { hex, mix, smoothstep } from './kit';
import { any, area, disc, lay, lumps, stroke } from './draw';
import { buildManta } from './manta-kit';

const PALE = hex('#c9d2d6'), GREY = hex('#5b666e'), INK = hex('#1d2226');
const hooks = area([[.108, .168], [.09, .158], [.05, .132], [.02, .112], [.014, .09], [.045, .084], [.085, .096], [.112, .13]]);
const chevron = stroke([[.03, -.12], [.075, -.07], [.13, -.025], [.2, .0], [.3, .008], [.4, -.012]], (t) => .016 * (1 - .5 * t)), spine = stroke([[.0, -.21], [.03, -.17], [.07, -.13]], .008);
const spots = any(disc(.018, -.02, .011), disc(.04, -.045, .008), disc(.008, -.06, .009), disc(.052, -.01, .007), disc(.03, -.08, .008), disc(.066, -.05, .006), disc(.02, .055, .006));

export const buildReefManta = () => buildManta({
  lead: [[0, .206], [.05, .208], [.068, .212], [.082, .2], [.094, .172], [.108, .142], [.14, .114], [.2, .08], [.28, .045], [.37, .006], [.44, -.03], [.5, -.075]],
  trail: [[0, -.232], [.03, -.224], [.0625, -.206], [.125, -.168], [.19, -.135], [.28, -.105], [.37, -.092], [.44, -.086], [.5, -.079]],
  back: hex('#1b2024'), sheen: hex('#333c43'), belly: hex('#f4f5f1'), margin: hex('#6d777d'), eye: hex('#2a2320'), mouth: hex('#22282c'),
  marks: (x, z, c) => {
    c = lay(c, PALE, hooks(x, z) + .008 * lumps(x * 40, z * 40, 4), .022, .95);
    c = lay(c, GREY, chevron(x, z), .016, .6);
    return lay(c, GREY, spine(x, z), .012, .6);
  },
  under: (x, z, c) => lay(mix(c, hex('#8c969b'), .7 * smoothstep(.02, .0, z + .11 - .25 * Math.max(0, x - .1)) * smoothstep(.1, .2, x)), INK, spots(x, z), .0025),
  lobe: { x: .078, long: .075, wide: .026, tip: hex('#e6eaea') }, tail: .4,
});
