/**
 * Pygmy seahorse (Hippocampus bargibanti): a stub of a snout on a heavy, bowed head, a fat short trunk with no armour to be seen, and all over it the big round tubercles that
 * match the closed polyps of the one sea fan it lives on. White, veined finely with red; the tubercles red; the tail banded and wound round a branch.
 * Traced from photographs of its side, with a sprig of its fan.
 *
 * Model space: the branch it holds along z, the snout toward +z.
 */
import { Vector3 } from 'three';
import { hex, MeshBuilder, mix, smoothstep, type RGB, type Skin } from './kit';
import { lay, lumps, mottle } from './draw';
import { between, blunted, bone, down, knob, limb, through, tube, v3, type MacroDesign, type P3 } from './macro-kit';

const WHITE = hex('#f6f0f0'), BLUSH = hex('#eeb9b8'), VEIN = hex('#a8443f'), RED = hex('#dc2a30'), DEEP = hex('#9c1420'), INK = hex('#0c0708'), GOLD = hex('#f0d9a8');
const FAN = hex('#b8483f'), FAN_PALE = hex('#d9847a'), POLYP = hex('#e0443f');

/** A place read off the photograph (shares of its width, y down) on the model. */
const S = .86, at = (x: number, y: number, side = 0) => v3(side * S, (.62 - y) * S, (.5 - x) * S), p3 = (x: number, y: number, side = 0) => at(x, y, side).toArray() as unknown as P3;
/** Ribs from the snout over the bowed head and down to the hip: the back's edge, the belly's, half the width. */
const RIBS: readonly (readonly [readonly [number, number], readonly [number, number], number])[] = [
  [[.15, .322], [.2, .398], .046], [[.176, .3], [.228, .396], .05], [[.206, .285], [.262, .384], .046], [[.222, .222], [.3, .374], .072], [[.27, .17], [.345, .372], .094], [[.34, .125], [.39, .376], .104], [[.43, .105], [.455, .378], .108],
  [[.52, .125], [.51, .374], .097], [[.61, .172], [.522, .388], .087], [[.672, .25], [.506, .415], .086], [[.704, .34], [.488, .447], .093], [[.708, .43], [.462, .492], .108], [[.692, .515], [.42, .552], .128],
  [[.676, .59], [.384, .622], .144], [[.682, .65], [.37, .698], .148], [[.72, .71], [.4, .765], .134], [[.754, .775], [.466, .826], .11], [[.774, .84], [.54, .888], .086], [[.784, .9], [.612, .934], .064],
];
const pick = (get: (i: number) => number) => through(RIBS.map((_, i) => get(i)));
const bx = pick((i) => RIBS[i][0][0]), by = pick((i) => RIBS[i][0][1]), fx = pick((i) => RIBS[i][1][0]), fy = pick((i) => RIBS[i][1][1]), half = pick((i) => RIBS[i][2]);
const back = (t: number) => at(bx(t), by(t)), front = (t: number) => at(fx(t), fy(t));
const spine = (t: number) => back(t).add(front(t)).multiplyScalar(.5), upAt = (t: number) => back(t).sub(front(t)).normalize(), end = (t: number) => blunted(t, .014, .06);
const deep = (t: number) => back(t).distanceTo(front(t)) / 2 * Math.max(1e-7, end(t)), wide = (t: number) => half(t) * S * Math.max(1e-7, end(t));

/** Where on the skin a place of the side view lies, and which way is out there. */
function skinAt(x: number, y: number, side: number) {
  const p = at(x, y); let t = 0, best = Infinity;
  for (let i = 0; i <= 300; i++) { const d = p.distanceTo(spine(i / 300)) / Math.max(.02, deep(i / 300)); if (d < best) { best = d; t = i / 300; } }
  const up = upAt(t), c = spine(t), h = Math.max(-1, Math.min(1, p.clone().sub(c).dot(up) / deep(t))), s = Math.sqrt(1 - h * h) * side;
  return { t, p: c.addScaledVector(up, h * deep(t)).add(v3(s * wide(t), 0, 0)), out: up.multiplyScalar(h / deep(t)).add(v3(s / wide(t), 0, 0)).normalize() };
}

export function buildPygmySeahorse(): MacroDesign {
  const mesh = new MeshBuilder(), skin = (t: number): Skin => (t < .5 ? between('Head', 'Body', t, .32, .5) : between('Body', 'Root', t, .9, 1));
  /** White skin under a net of fine red lines that run along the animal. */
  const veined = (along: number, round: number, seed: number): RGB => {
    let c = mix(WHITE, BLUSH, .5 + .5 * mottle(along * 7, round * 7, seed));
    const line = Math.abs(Math.sin(round * 150 + 2.6 * lumps(along * 17, round * 24, seed)));
    c = lay(c, VEIN, .3 - line, .2, .72 * smoothstep(-.45, .3, lumps(along * 38, round * 46, seed + 3)));
    return c;
  };
  tube(mesh, {
    spine, wide, deep, up: upAt, sides: 14, mirrored: true, texels: [96, 300], skin: (t) => skin(t),
    rings: [0, .005, .018, .05, .09, .13, .17, .21, .26, .3, .36, .42, .47, .52, .58, .64, .7, .76, .82, .88, .93, .97, 1],
    paint: (t, a, p) => { const c = veined(t * 1.7, a * .55 * (.4 + 4 * half(t)), 2); return lay(mix(c, BLUSH, .35 * smoothstep(.7, 1, down(a))), INK, .006 - t, .004 * (1 + p.x * 0), .85); },
  });

  // The tail, banded, from the hip down and round the branch.
  const B = 1.09, hold = (turn: number, reach: number, along: number): P3 => { const a = turn * Math.PI * 2, c = at(along, B); return [c.x + Math.cos(a) * reach, c.y + Math.sin(a) * reach, c.z]; };
  limb(mesh, [p3(.68, .86), p3(.735, .935, .02), hold(.13, .088, .775), hold(-.04, .087, .80), hold(-.27, .084, .815), hold(-.5, .08, .80), hold(-.72, .078, .775), hold(-.95, .074, .75), hold(-1.15, .07, .725)],
    [.07, .058, .05, .046, .042, .037, .031, .025, .004], {
      smooth: 26, sides: 7, up: v3(0, .1, 1), skin: (t) => between('Body', 'Root', t, .05, .3), texels: [40, 200],
      paint: (t, a) => lay(veined(t * 1.2, a * .3, 9), RED, .55 - Math.abs(Math.sin(t * 24)), .12, .88 * smoothstep(.12, .24, t)),
    });

  // Its tubercles: those down each side, then those along the edges of the back and the belly.
  const wart = (x: number, y: number, r: number) => { const v = Math.abs(Math.sin(Math.atan2(y, x) * 4 + 3 * lumps(x * 3, y * 3, 5))); let c = mix(WHITE, RED, smoothstep(.98, .5, r)); c = mix(c, DEEP, .45 * smoothstep(.6, 1, v) * smoothstep(.1, .5, r)); return lay(c, WHITE, .16 - Math.hypot(x + .15, y - .3), .1, .35); };
  let cell: ReturnType<typeof knob> | undefined;
  const stud = (x: number, y: number, r: number, side: number) => {
    const { t, p, out } = skinAt(x, y, side);
    cell = knob(mesh, { center: p.addScaledVector(out, r * S * .02), out, radius: r * S * 1.12, height: 1.05, round: r > .03 ? 9 : 7, skin: skin(t), cell, texels: 36, paint: wart, full: .56 });
  };
  for (const side of [1, -1]) for (const [x, y, r] of [[.395, .205, .054], [.545, .31, .037], [.6, .19, .044], [.25, .232, .032], [.3, .347, .02], [.557, .425, .025], [.545, .488, .018], [.47, .538, .021], [.522, .56, .023], [.612, .535, .031],
    [.466, .63, .036], [.556, .648, .041], [.445, .716, .031], [.395, .664, .023], [.515, .795, .036], [.66, .74, .03], [.72, .9, .024], [.645, .9, .017]] as const) stud(x, y, r, side);
  for (const [x, y, r] of [[.4, .1, .052], [.322, .128, .028], [.222, .19, .034], [.575, .14, .034], [.712, .365, .046], [.7, .545, .041], [.748, .765, .045], [.44, .485, .025], [.4, .582, .03], [.366, .656, .03], [.38, .742, .034], [.18, .33, .024]] as const) stud(x, y, r, 0);

  // Its eyes: a black pupil in a pale ring of fine dark rays.
  let eyes: ReturnType<typeof knob> | undefined;
  for (const side of [1, -1]) {
    const { t, p, out } = skinAt(.262, .294, side);
    eyes = knob(mesh, { center: p.addScaledVector(out, -.004), out, radius: .035, height: .62, round: 10, skin: skin(t), cell: eyes, texels: 44, paint: (x, y, r) => {
      let c: RGB = mix(GOLD, WHITE, .5); c = lay(c, VEIN, Math.sin(Math.atan2(y, x) * 14) - .35, .3, .8 * smoothstep(.42, .6, r)); c = lay(c, INK, .4 - r, .05); return lay(c, [1, 1, 1], .13 - Math.hypot(x + .12, y - .16), .04);
    } });
  }

  // The little fan in the small of its back, clear between its rays.
  limb(mesh, [p3(.69, .455), p3(.735, .45), p3(.765, .462)], [.03, .036, .004], { sides: 4, flat: .08, up: v3(1, 0, 0), skin: () => ({ Body: 1 }), texels: [20, 20], paint: (_t, a) => [...mix(WHITE, BLUSH, .4), .35 + .4 * Math.abs(Math.sin(a * 50))] as unknown as RGB });

  // The sprig of its sea fan: the branch it holds, one behind its back, a stub ahead; closed polyps along them.
  const bark = (t: number, a: number): RGB => mix(mix(FAN, FAN_PALE, .5 + .5 * mottle(t * 14, a * 5, 6)), DEEP, .3 * smoothstep(.2, .8, lumps(t * 40, a * 9, 8)));
  const twig = (points: readonly P3[], radius: readonly number[], rings: number) => limb(mesh, [points[0], ...points, points[points.length - 1]], [.0005, ...radius, .0005], { smooth: rings + 1, sides: 7, up: v3(1, 0, 0), skin: () => ({ Root: 1 }), texels: [32, 110], paint: bark });
  twig([p3(-.06, 1.13), p3(.2, 1.085), p3(.5, 1.115), p3(.8, 1.09), p3(1.1, 1.0)], [.026, .046, .05, .05, .026], 9);
  twig([p3(.86, 1.08), p3(.9, .9, -.01), p3(.86, .7, -.02), p3(.905, .48, -.02), p3(.88, .3, -.01)], [.044, .04, .036, .032, .018], 8);
  twig([p3(.3, 1.1), p3(.315, .95, .01), p3(.305, .82, .01)], [.036, .032, .024], 4);
  twig([p3(.9, .6, -.02), p3(1.0, .5, -.03), p3(1.06, .43, -.02)], [.03, .026, .016], 4);
  let bud: ReturnType<typeof knob> | undefined;
  for (const [x, y, side, r, ox, oy, oz] of [[-.04, 1.1, 0, .03, .2, .8, .5], [.08, 1.075, .03, .032, .8, .7, 0], [.2, 1.045, -.02, .032, -.4, 1, 0], [.4, 1.075, .025, .034, .6, .8, 0], [.58, 1.08, .03, .036, .9, .6, 0], [.47, 1.13, .035, .03, 1, -.1, 0], [.12, 1.125, .035, .028, 1, -.3, 0], [.96, 1.03, .03, .033, .8, .7, 0], [1.09, .99, 0, .032, .2, .6, -.7],
    [.305, .822, .01, .045, 0, 1, .1], [.335, .9, .03, .03, .9, 0, -.4], [.285, .98, .02, .03, .7, 0, .7], [.88, .308, -.01, .04, 0, 1, 0], [.93, .42, 0, .032, .7, .1, -.7], [.875, .56, 0, .032, .7, 0, .7], [.86, .74, .01, .034, .9, 0, .4], [.925, .86, .01, .034, .8, 0, -.6], [.87, .97, .02, .032, .9, 0, .4], [1.05, .44, -.02, .036, 0, .8, -.5], [.98, .5, 0, .028, .7, .6, 0]] as const) {
    bud = knob(mesh, { center: at(x, y, side), out: new Vector3(ox, oy, oz), radius: r * S, height: 1.05, round: 6, full: .6, skin: { Root: 1 }, cell: bud, texels: 24, paint: (_x, _y, d) => mix(POLYP, FAN_PALE, .75 * smoothstep(.35, 0, d) + .5 * smoothstep(.8, 1, d)) });
  }
  return { mesh, bones: [bone('Root', null, 0, at(.8, B).y, at(.8, B).z), bone('Body', 'Root', 0, at(.7, .88).y, at(.7, .88).z), bone('Head', 'Body', 0, at(.59, .29).y, at(.59, .29).z)] };
}
