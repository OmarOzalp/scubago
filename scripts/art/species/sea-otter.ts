/**
 * Sea otter (Enhydra lutris): a round, pale, thickly furred face with a broad, dark, diamond nose, small dark eyes, stiff whiskers and tiny ears set low; a
 * thick neck and a long body in dense, dark brown fur; small mitten forepaws tucked to the chest; great webbed hind feet like flippers, the outer toe the
 * longest; a short tail flattened from above. The pale head shades raggedly into the brown at the shoulders. Traced from photographs of three.
 */
import { SWIM_RIGS, type PinnipedRig } from '../../../src/lib/marine-rigs';
import { hex, mix, smoothstep, type RGB } from './kit';
import { area, lay, mottle, stroke } from './draw';
import { limb, mammalContext } from './mammal-kit';

const FUR = hex('#38261d'), WARM = hex('#5a3d2b'), DARK = hex('#211612'), PALE = hex('#d8c09a'), CREAM = hex('#efe2c6'), GRIZZLE = hex('#8d6f52'), NOSE = hex('#1a1413'), LINE = hex('#2b1b14'), PAW = hex('#2a201c'), WHISKER = hex('#f6efdc');

/** The nose and the mouth, as seen from ahead (out from the middle, up). */
const nose = area([[-.0005, .0245], [.0085, .0238], [.0158, .018], [.0166, .0098], [.0102, .0018], [.0036, -.0034], [-.0005, -.005], [-.007, .005]]);
const mouth = stroke([[0, -.004], [0, -.011], [.0045, -.0155], [.012, -.0165], [.0205, -.0135]], (t) => .0013 - .0004 * t);
const socket = area([[.038, .02], [.0465, .0265], [.057, .026], [.0615, .0205], [.056, .0145], [.0445, .0135]]);

export function buildSeaOtter() {
  const otter = mammalContext({
    rig: SWIM_RIGS['sea-otter'] as PinnipedRig, nose: .45,
    back: [[0, .0047], [.0019, .0155], [.0065, .0232], [.0149, .0292], [.026, .0352], [.0391, .0425], [.0539, .0498], [.0707, .0562], [.0911, .0605], [.1135, .0626], [.1395, .0596], [.1674, .0536], [.2, .0503], [.2511, .0536], [.3255, .0592], [.4092, .063], [.4836, .0625], [.5487, .0564], [.6045, .0461], [.651, .0343], [.6929, .0254], [.744, .0193], [.8184, .0156], [.8835, .011], [.9207, .0059]],
    belly: [[0, .0047], [.0019, -.0088], [.0065, -.0186], [.0149, -.0268], [.0279, -.0335], [.0465, -.0398], [.0698, -.0439], [.0977, -.0491], [.1302, -.0522], [.1767, -.0509], [.2418, -.0545], [.3255, -.0585], [.4185, -.0612], [.4929, -.0588], [.558, -.0505], [.6138, -.0385], [.6603, -.0258], [.7068, -.0169], [.7812, -.0118], [.8649, -.004], [.9207, .0021]],
    thick: [[0, .001], [.0006, .0085], [.0019, .0179], [.0065, .0258], [.0149, .0328], [.0279, .0407], [.0446, .0501], [.0651, .0584], [.0884, .0641], [.1163, .0667], [.1442, .0637], [.1767, .0582], [.2232, .0578], [.3069, .063], [.3999, .0681], [.4836, .0672], [.5487, .0592], [.6045, .0475], [.651, .0371], [.6975, .031], [.7626, .0296], [.8277, .0268], [.8742, .0202], [.9068, .0108], [.9207, .0028]],
    waist: [[0, .5], [.08, .46], [.3, .5], [1, .5]], above: [[0, 2.1], [.15, 2.1], [.7, 2], [.8, 2.2], [1, 2.2]], below: [[0, 2.2], [.1, 2.15], [.7, 2], [.8, 2.2], [1, 2.2]],
    rings: 44, face: .02, texels: [480, 176],
    paint: (x, y, up, p) => {
      const out = Math.abs(p.x), round = Math.atan2(out, y), fur = mottle(x * 34, round * 26, 3, 2), clump = mottle(x * 15 + 2 * round, round * 9, 8, 2);
      let c: RGB = mix(FUR, WARM, .45 + .3 * clump - .25 * smoothstep(.4, .1, up));
      c = mix(c, DARK, .6 * smoothstep(.1, .8, fur) + .3 * smoothstep(.62, .75, x));
      // The pale head, grizzled where it runs out over the neck and the throat.
      const edge = .172 + .035 * smoothstep(.6, .1, up) + .035 * clump + .02 * fur;
      c = mix(c, mix(GRIZZLE, c, .25), smoothstep(edge + .05, edge - .02, x));
      let head = mix(PALE, GRIZZLE, .38 * smoothstep(.75, 1, up) * smoothstep(.03, .08, x) + .16 * (fur + .4));
      head = mix(head, CREAM, .85 * smoothstep(.05, .02, x) + .4 * smoothstep(.55, .3, up) * smoothstep(.13, .07, x));
      c = mix(c, head, smoothstep(edge - .015, edge - .075, x));
      c = lay(c, GRIZZLE, socket(x, y), .006, .7);
      if (x < .03) { c = lay(c, LINE, mouth(out, y), .0011, .95); c = lay(c, NOSE, x < .017 ? nose(out, y) : -1, .0016); c = lay(c, hex('#050404'), x < .02 ? .0032 - Math.hypot(out - .0062, (y - .0045) * 1.2) : -1, .001); }
      return c;
    },
  });
  otter.body();
  // Forepaws: short, round mittens, tucked back under the chest.
  const fore = otter.limbs({
    root: [.205, -.03], front: [[-.016, -.014], [-.012, .018], [-.008, .05], [-.004, .08], [.008, .103], [.022, .11]], trail: [[.038, -.014], [.04, .018], [.042, .047], [.046, .074], [.042, .098], [.022, .11]],
    droop: .34, sweep: .42, thickness: (v) => .03 * (1 - .4 * v), stations: 8, chordPoints: 6, skin: (body, v, left) => limb(body, v, left ? 'ForeL1' : 'ForeR1', left ? 'ForeL2' : 'ForeR2', .5),
    paint: (u, v) => mix(mix(WARM, PAW, smoothstep(.35, .75, v)), NOSE, .6 * smoothstep(.75, .9, v) * smoothstep(.2, .9, Math.cos(u * 2 * Math.PI * 4))),
  });
  const hind = otter.limbs({
    root: [.56, -.018], front: [[-.016, -.016], [-.021, .035], [-.032, .085], [-.045, .13], [-.05, .162], [-.042, .184], [-.027, .186], [-.012, .175], [-.004, .168]], trail: [[.018, -.016], [.018, .035], [.022, .08], [.029, .113], [.032, .134], [.028, .15], [.018, .158], [.006, .163], [-.004, .168]],
    droop: .16, sweep: 1.24, twist: .25, thickness: (v) => .024 * (1 - .75 * v), stations: 11, chordPoints: 7, skin: (body, v, left) => limb(body, v, left ? 'HindL' : 'HindR'),
    paint: (u, v) => mix(mix(FUR, WARM, .5 * (1 - v)), DARK, smoothstep(.25, .5, v) * (.25 + .7 * smoothstep(-.1, .9, Math.cos(u * 2 * Math.PI * 4)))),
  });
  otter.limbs({
    root: [.11, .018], front: [[-.006, -.004], [-.006, .007], [-.002, .015], [.004, .018]], trail: [[.012, -.004], [.013, .007], [.011, .014], [.004, .018]], droop: -.1, sweep: .75, twist: .5, thickness: .011, stations: 5, chordPoints: 5, sink: 0,
    skin: () => ({ Head: 1 }), paint: (_u, v, under) => mix(GRIZZLE, under ? DARK : FUR, .25 + .6 * v),
  });
  otter.eye({ at: [.0498, .0215], radius: .0066, rings: [[1, hex('#1d1310')], [.82, hex('#2f1d14')], [.6, hex('#050404')]] });
  // (fanned out to the sides: hanging, they run together into a tusk)
  otter.whiskers(Array.from({ length: 8 }, (_, i) => { const row = i % 2, k = Math.floor(i / 2); return { s: .01 + .007 * k, theta: 1.55 + .22 * row, to: [.95, .06 - .24 * row, .12 - .24 * k] as const, length: .03 + .002 * k, droop: .1 }; }), WHISKER, .0008);
  return otter.pinnipedBones({ arm: (side) => fore.lying(side, .016, 0), hand: (side) => fore.lying(side, .022, .042), hind: (side) => hind.lying(side, 0, .005), hindParent: 'RearBody' });
}
