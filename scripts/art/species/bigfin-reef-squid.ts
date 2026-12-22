/**
 * Bigfin reef squid (Sepioteuthis lessoniana): a glassy, pointed bullet of a squid with one clear fin running all the way round it, narrow over the head,
 * widest two thirds of the way back and rounded behind, so that from above it is a long oval with a body down its middle. The back is wine red, freckled all
 * over with pale blue-white and crossed by two or three broad darker bands, fading to milky, see-through pink beneath; big silver eyes in a sea-blue ring; the
 * short arms held together in a drooping cone. Shaped and coloured from photographs of schools over the reef.
 */
import { Vector3 } from 'three';
import { curve, hex, MeshBuilder, mix, smoothstep, type RGB, type RGBA } from './kit';
import { lay, lumps, mottle, scattered } from './draw';
import { cuttleBones, drawBigEyes, drawCuttleArms, drawFins, drawTube, type CuttleArm } from './cuttle-kit';

const WINE = hex('#8f2f47'), DEEP = hex('#531a30'), ROSE = hex('#d98f96'), MILK = hex('#f3dfe0'), GLASS = hex('#e6e9f4'), DOT = hex('#e9f4ff'), GOLD = hex('#c98a3f');
const SILVER = hex('#eaf1f2'), BLUE = hex('#5fb3cf'), NAVY = hex('#1d4a63'), TEAL = hex('#7fd3cf'), FIN = hex('#e9dcea'), RIM = hex('#b98aa6');

/** The skin at `x` round from the middle of its back and `z` along it (units); `back` 1 on its back to 0 low on its side. */
function hide(x: number, z: number, back: number): RGB {
  const band = smoothstep(.1, .75, Math.sin(z * 25 + 1.1 + .5 * lumps(x * 14, z * 14, 4)));
  let c = mix(MILK, mix(ROSE, WINE, .72 * smoothstep(.25, .9, back)), smoothstep(0, .5, back));
  c = mix(c, DEEP, .8 * band * smoothstep(.2, .75, back + .22 * mottle(x * 20, z * 20, 5)));
  c = mix(c, GOLD, .35 * smoothstep(.1, .5, mottle(x * 18, z * 18, 9)) * smoothstep(.1, .5, back) * smoothstep(1, .5, back));
  // Freckles: pale ones on the dark back, fine wine-red ones on the pale side.
  const pale = scattered(x / .0098, z / .0098, 11, .95), red = scattered(x / .01, z / .01, 12, .9);
  c = lay(c, DOT, .06 + .2 * pale.own * pale.own - pale.near, .1, .95 * smoothstep(.3, .6, back));
  return lay(c, WINE, .1 + .12 * red.own - red.near, .09, .75 * smoothstep(.45, .2, back) * smoothstep(.02, .15, back));
}

export function buildBigfinReefSquid() {
  const mesh = new MeshBuilder(), FRONT = .1;
  const bones = cuttleBones({ root: new Vector3(0, 0, -.1), mantle: new Vector3(0, 0, -.12), head: new Vector3(0, 0, FRONT) });

  // --- The mantle: a bullet, its front edge a little point over the head ---
  const wide = curve([[-.5, .001], [-.485, .012], [-.45, .029], [-.38, .052], [-.27, .076], [-.14, .09], [0, .093], [.08, .088], [.14, .08]]);
  const over = (z: number) => wide(z) * .92, under = (z: number) => wide(z) * .98;
  drawTube(mesh, {
    front: (a) => .092 + .034 * Math.max(0, Math.cos(a)) ** 5, end: -.5, wide, over, under, square: .95, crowd: 1, tuck: .1, skin: () => ({ Mantle: 1 }), cols: 20, rows: 20, texels: [150, 300],
    paint: ({ a, z, v }) => {
      const x = a * .085, back = smoothstep(1.75, .75, a);
      let c = hide(x, z, back);
      // Glassy beneath, a sheen of blue-green along its side.
      c = mix(c, GLASS, .75 * smoothstep(1.5, 2.3, a));
      c = mix(c, TEAL, .3 * smoothstep(.35, .05, Math.abs(a - 1.62)) * smoothstep(-.1, .5, lumps(z * 26, a * 3, 15)));
      return [...mix(c, DOT, .5 * smoothstep(.018, .006, v)), .96 - .2 * smoothstep(1, 1.7, a)] as RGBA;
    },
  });

  // --- The head, hardly narrower, and the great eyes on its sides ---
  drawTube(mesh, {
    front: () => .272, end: .06, wide: curve([[.06, .066], [.1, .072], [.15, .071], [.2, .056], [.24, .037], [.262, .018], [.272, .001]]), over: curve([[.06, .06], [.1, .062], [.15, .059], [.2, .044], [.24, .027], [.262, .013], [.272, .001]]), under: curve([[.06, .06], [.1, .066], [.15, .066], [.2, .05], [.24, .032], [.262, .015], [.272, .001]]),
    y: curve([[.06, 0], [.19, -.002], [.24, -.007], [.272, -.012]]), skin: () => ({ Head: 1 }), crowd: 1, tuck: 0, square: 1, cols: 16, rows: 9, texels: [100, 90],
    paint: ({ a, z }) => mix(hide(a * .07 + .4, z, smoothstep(1.9, .8, a)), GLASS, .6 * smoothstep(1.8, 2.5, a)),
  });
  drawBigEyes(mesh, {
    at: new Vector3(.052, -.002, .15), out: new Vector3(1, .12, .2), radius: .0335, height: .42, proud: .0275, pupil: 'round', size: .46, texels: 64,
    lid: { size: [.032, .04, .044], texels: [36, 30], paint: (u, v) => mix(mix(ROSE, WINE, .5 + .5 * Math.cos(u * Math.PI * 2)), TEAL, .5 * smoothstep(.6, .2, v)) },
    paint: (x, y, r) => {
      let c = lay(DEEP, BLUE, .98 - r, .04);
      c = lay(c, SILVER, Math.min(.92 - r, .5 - Math.hypot(x + .1, y + .55)), .16, .8);
      c = lay(c, NAVY, .7 - r, .07);
      return lay(c, TEAL, Math.min(.66 - r, Math.hypot(x - .05, y - .1) - .54), .06, .9);
    },
  });

  // --- The arms: held together in a cone, drooping, their tips a little apart ---
  const taper = (w: number) => curve([[0, w * .7], [.22, w], [.55, w * .72], [.82, w * .36], [1, .002]]);
  const arm = (group: 'U' | 'D', roll: number, w: number, line: CuttleArm['line'], seed: number): CuttleArm => ({
    group, roll, width: taper(w), flat: .72, line, texels: [32, 120], cols: 6, rows: 10,
    paint: ({ a, v }) => {
      let c = hide(a * .02 + seed, v * .3, smoothstep(2, .9, a));
      c = mix(c, GOLD, .4 * smoothstep(.3, .9, v) * smoothstep(1.8, .8, a));
      // (the lower ones come out of the head as pale as its cheeks)
      if (group === 'D') c = mix(c, MILK, .8 * smoothstep(.36, .16, v));
      return mix(c, MILK, .8 * smoothstep(1.7, 2.1, a));
    },
  });
  drawCuttleArms(mesh, bones, [
    arm('U', .3, .0165, [[.01, .012, .18], [.017, .017, .29], [.015, 0, .37], [.01, -.026, .43], [.006, -.05, .47]], 1),
    arm('U', .95, .019, [[.022, .003, .18], [.034, .001, .29], [.03, -.019, .38], [.022, -.05, .445], [.02, -.08, .478]], 2),
    arm('D', 1.6, .0225, [[.022, -.014, .18], [.037, -.024, .29], [.032, -.045, .385], [.022, -.076, .46], [.017, -.104, .5]], 3),
    arm('D', 2.4, .019, [[.011, -.022, .18], [.018, -.042, .285], [.017, -.066, .37], [.014, -.098, .43], [.01, -.128, .455]], 4),
  ], { U: [[.02, .01, .225], [.02, -.012, .37]], D: [[.024, -.022, .22], [.024, -.056, .37]] });

  // --- The fin: one clear oval all round it ---
  const breadth = (t: number) => .006 + .135 * smoothstep(-.08, .62, t) ** 1.15 * (1 - .6 * smoothstep(.66, 1, t));
  drawFins(mesh, bones, {
    from: .085, to: -.488, at: [.05, -.04, -.13, -.21, -.29, -.37, -.45], root: (z) => ({ x: Math.max(.002, wide(z) * .97 - .004), y: .02 * smoothstep(-.5, -.3, z) }), breadth, square: .8, close: .72, crowd: 1.25, cols: 32, rows: 5, texels: [260, 60],
    rise: (t, v) => (.02 * Math.sin(t * 17 + .6) + .006 * Math.sin(t * 33)) * v ** 1.5 * smoothstep(0, .2, t) + .01 * v,
    paint: ({ t, v }) => {
      const { near, own } = scattered(t * 52, v * 11, 21, .9);
      let c = mix(FIN, ROSE, .35 * smoothstep(.45, 0, v));
      c = lay(c, WINE, .12 + .12 * own - near, .1, .7 * smoothstep(1.05, .2, v));
      c = lay(c, RIM, v - .955, .02);
      return [...c, .5 + .4 * smoothstep(.3, 0, v) + .3 * smoothstep(.93, .98, v) + .22 * smoothstep(.2, .08, near)] as RGBA;
    },
  });
  return { mesh, bones };
}
