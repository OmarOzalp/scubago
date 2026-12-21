/**
 * Day octopus (Octopus cyanea): a small, raised head with its eyes on top of it like turrets, a small horn over each, and a big soft mantle hanging
 * behind; under the head a broad skirt of web runs down into eight thick arms, webbed for almost half their length, that taper and curl at
 * the tips. Dark maroon brown, netted with darker veins over cream patches; a row of white spots along each edge of every arm;
 * pale beneath, with two rows of suckers. Shaped and coloured from photographs of it crawling over the reef.
 * The head is rigid with `Root`, the mantle has its own bone (it breathes, settles and squeezes), and each arm four segments.
 *
 * Model space: forward (the way it walks) is +Z; the arms span about one unit, the mantle trails behind (it jets mantle-first, toward -Z).
 */
import { Vector3 } from 'three';
import { OCTOPUS_ARMS, octopusArmBone, OCTOPUS_SEGMENTS } from '../../../src/lib/marine-rigs';
import { blendSkins, chainSkin, clamp, curve, hex, MeshBuilder, mix, path, smoothstep, TAU, type RGB, type Skin } from './kit';
import { lay, mottle, scattered } from './draw';
import { domeEye, patch } from './patch';
import type { BoneSpec } from './export';
import type { Cell } from './sheet';

const MAROON = hex('#7c3529'), DARK = hex('#4c1f1b'), VEIN = hex('#38130f'), CREAM = hex('#ecd0ae'), RUST = hex('#a04c36'), DOT = hex('#f3dcc4');
const BELOW = hex('#e9c9b6'), SUCKER = hex('#fff3e4'), EDGE = hex('#a9543c'), IRIS = hex('#d9a24a'), LID = hex('#efe0c4'), PUPIL = hex('#0b0807');

/** The crown, where the arms meet under the head (Root sits here), and where the mantle joins the head (the Mantle bone). */
const CROWN = new Vector3(0, .026, .036), NECK = new Vector3(0, .102, -.02);
/** Arm segment joints, as lengths along the arm from the crown's axis; the arm's end. */
const JOINTS = [.045, .16, .27, .38], END = .5;

/** The skin seen flat, at x and y in units: maroon, netted with dark veins, cream patches `pale` of the way over it, a few white points. */
function hide(x: number, y: number, seed: number, pale: number): RGB {
  const big = mottle(x * 17, y * 17, seed), fine = mottle(x * 60, y * 60, seed + 3, 2);
  let c = mix(MAROON, DARK, .8 * smoothstep(-.1, .45, big));
  c = mix(c, RUST, .75 * smoothstep(.1, .45, mottle(x * 26, y * 26, seed + 11)));
  c = mix(c, CREAM, pale * smoothstep(.12, .4, mottle(x * 22 + 5, y * 22, seed + 21) + .35 * fine));
  const { near, next, own } = scattered(x / .017 + .4 * fine, y / .017, seed + 31, .9);
  c = mix(c, VEIN, .62 * smoothstep(.17, .03, next - near));
  return lay(c, DOT, (own > .8 ? .13 : 0) - near, .1, .85);
}

/** How high the skirt stands at a length along the arms: down from the neck like a tent, then along the ground. */
const tent = curve([[0, .112], [.02, .102], [.04, .078], [.065, .054], [.1, .034], [.15, .021], [.22, .013], [.32, .008], [.44, .008], [.5, .012]]);
/** Half an arm's width along it. */
const armWidth = curve([[0, .03], [.045, .043], [.1, .048], [.17, .047], [.25, .04], [.33, .029], [.41, .017], [.47, .008], [.5, .002]]);
/** How each arm lies: the way its tip curls (radians) and a lazier bend before it. */
const LIES: Record<string, readonly [number, number]> = { L1: [1.9, -.25], R1: [1.2, -.3], L2: [-2.6, .35], R2: [2.7, -.3], L3: [2.2, -.4], R3: [-1.7, .45], L4: [-1.8, .4], R4: [2.1, -.2] };

export function buildDayOctopus() {
  const mesh = new MeshBuilder(), up = new Vector3(0, 1, 0);
  const bones: BoneSpec[] = [{ name: 'Root', parent: null, position: CROWN.clone() }, { name: 'Mantle', parent: 'Root', position: NECK.clone() }];

  // --- The arms ---
  const arms = OCTOPUS_ARMS.map(({ name, angle }) => {
    const [curl, bend] = LIES[name], points: Vector3[] = [new Vector3(0, 0, CROWN.z)], ways: number[] = [], STEPS = 100;
    for (let i = 0; i < STEPS; i++) {
      const t = i / STEPS, way = angle + bend * Math.sin(Math.PI * clamp((t - .12) / .7)) + curl * Math.max(0, (t - .5) / .5) ** 1.5;
      ways.push(way);
      points.push(points[i].clone().add(new Vector3(Math.sin(way), 0, Math.cos(way)).multiplyScalar(END / STEPS)));
    }
    ways.push(ways[STEPS - 1]);
    const middle = (d: number) => { const f = clamp(d / END) * STEPS, i = Math.min(STEPS - 1, Math.floor(f)); return points[i].clone().lerp(points[i + 1], f - i).setY(tent(d)); };
    const way = (d: number) => ways[Math.min(STEPS, Math.round(clamp(d / END) * STEPS))];
    const names = Array.from({ length: OCTOPUS_SEGMENTS }, (_, s) => octopusArmBone(name, s + 1));
    names.forEach((bone, s) => bones.push({ name: bone, parent: s ? names[s - 1] : 'Root', position: middle(JOINTS[s]).setY(Math.min(.03, tent(JOINTS[s]))) }));
    const skin = (d: number): Skin => blendSkins({ Root: 1 }, chainSkin(d, JOINTS, names, END), smoothstep(.05, .1, d));
    return { angle, middle, way, skin };
  });
  let cell: Cell | undefined;
  for (const { middle, way, skin } of arms) {
    const FROM = .03, along = (v: number) => FROM + (END - FROM) * v;
    // Round it from the middle of its underside: flat beneath, domed above.
    cell = patch(mesh, {
      cols: 8, rows: 18, mirrored: true, texels: cell ?? [44, 250], spread: (v) => v * (1.15 - .15 * v),
      at: (u, v) => {
        const d = along(v), a = TAU * u - Math.PI / 2, w = armWidth(d), h = way(d), c = middle(d);
        return c.add(new Vector3(Math.cos(h), 0, -Math.sin(h)).multiplyScalar(Math.cos(a) * w)).setY(tent(d) + (Math.sin(a) > 0 ? .72 : .16) * w * Math.sin(a));
      },
      paint: (u, v) => {
        // (q: 0 the middle of its underside, .5 its edge, 1 the top)
        const q = u * 2, d = along(v), w = armWidth(d), over = smoothstep(.4, .5, q), pitch = Math.max(.0045, w * .42);
        let c = hide(d + .3, (q - 1) * w * 1.6, 5, .5 * (1 - smoothstep(.05, .32, d)));
        c = mix(c, DARK, .5 * smoothstep(.2, .45, d));
        c = mix(c, EDGE, .75 * smoothstep(.66, .52, q));
        // The white spots along each edge.
        const beat = ((d % pitch) / pitch - .5) * pitch, size = Math.min(.0033, w * .13);
        c = lay(c, DOT, smoothstep(.05, .09, d) * size - Math.hypot(beat, (q - .66) * w * 1.7), .0012);
        // Beneath: pale, a row of suckers down each side.
        const cup = Math.hypot(beat, (q - .24) * w * 1.7);
        let below = lay(BELOW, SUCKER, w * .17 - cup, .0015);
        below = lay(below, RUST, w * .06 - cup, .0015, .7);
        return mix(below, c, over);
      },
      skin: (_p, _u, v) => skin(along(v)), outward: (p) => p.clone().setY(p.y > .012 ? 1 : -1).setX(0).setZ(0),
    });
  }

  // --- The web between each two arms: from the neck's tent down and out, its edge drawn back in a bow between them ---
  const order = [...arms].sort((a, b) => a.angle - b.angle);
  let web: Cell | undefined;
  order.forEach((a, i) => {
    const b = order[(i + 1) % order.length], span = ((b.angle - a.angle) % TAU + TAU) % TAU;
    const reach = (t: number) => .33 - (.085 + .05 * clamp(span - .6)) * Math.sin(Math.PI * t) ** .7, out = (t: number, v: number) => .012 + (reach(t) - .012) * v;
    web = patch(mesh, {
      cols: 6, rows: 7, texels: web ?? [110, 120],
      at: (t, v) => { const d = out(t, v), p = a.middle(d).lerp(b.middle(d), t); return p.setY(tent(d) + .012 * Math.min(1, d / .05) * (1 - .55 * Math.sin(Math.PI * t))); },
      paint: (t, v) => {
        const d = out(t, v), c = hide((t - .5) * (.03 + d * .8), d + .7, 9, .5 * (1 - smoothstep(.05, .3, d)));
        // Thin enough at its edge for the light to come through.
        return mix(mix(c, RUST, .45 * smoothstep(.55, 1, v)), CREAM, .5 * smoothstep(.93, 1, v));
      },
      skin: (_p, t, v) => blendSkins(a.skin(out(t, v)), b.skin(out(t, v)), t), outward: () => up,
    });
  });

  // --- Head and mantle: up out of the skirt through the small head, over the neck, back into the hanging sac ---
  const spine = path([[0, .05, .036], [0, .092, .034], [0, .124, .02], [0, .133, -.02], [0, .128, -.07], [0, .118, -.13], [0, .104, -.19], [0, .092, -.235]]);
  const wide = curve([[0, .05], [.1, .042], [.24, .04], [.32, .037], [.4, .042], [.55, .072], [.7, .087], [.83, .078], [.93, .05], [.98, .025], [1, .002]]);
  const tall = curve([[0, .05], [.1, .042], [.24, .036], [.32, .031], [.4, .036], [.55, .06], [.7, .074], [.83, .068], [.93, .044], [.98, .022], [1, .002]]);
  patch(mesh, {
    cols: 20, rows: 22, mirrored: true, texels: [150, 200],
    at: (u, v) => {
      const c = spine(v), ahead = spine(Math.min(1, v + .01)).sub(spine(Math.max(0, v - .01))).normalize(), side = new Vector3(1, 0, 0), top = new Vector3().crossVectors(ahead, side).normalize();
      if (top.y + top.z * .3 < 0) top.negate();
      const a = TAU * u - Math.PI;
      return c.addScaledVector(side, Math.sin(a) * wide(v)).addScaledVector(top, Math.cos(a) * tall(v));
    },
    paint: (u, v) => { const round = (.5 - u) * 2; const c = hide(v * .42, round * .24, 3, .5 + .4 * smoothstep(.45, .7, v)); return mix(c, BELOW, .6 * smoothstep(.62, .95, round) * smoothstep(.35, .5, v)); },
    skin: (_p, _u, v) => blendSkins({ Root: 1 }, { Mantle: 1 }, smoothstep(.34, .5, v)), outward: (p) => p.clone().sub(new Vector3(0, .1, p.z)),
  });

  // --- The eyes, on turrets at the top of the head, a horn over each ---
  let eye: Cell | undefined, bump: Cell | undefined;
  for (const side of [1, -1]) {
    const c = new Vector3(side * .03, .143, .026), out = new Vector3(side * .86, .42, .3).normalize();
    const weights = { Root: 1 };
    bump = patch(mesh, {
      cols: 12, rows: 6, mirrored: true, texels: bump ?? [40, 40],
      at: (u, v) => { const phi = Math.PI * (.02 + .78 * v), a = TAU * u; return c.clone().add(new Vector3(Math.sin(phi) * Math.sin(a) * .0225, Math.cos(phi) * .026, Math.sin(phi) * Math.cos(a) * .0245)); },
      paint: (u, v) => mix(hide(u * .15, v * .06, 13, .4), DARK, .35 * smoothstep(.5, .1, v)), skin: () => weights, outward: (p) => p.clone().sub(c),
    });
    // Gold, in a cream lid, the pupil a dark bar lying level.
    eye = domeEye(mesh, {
      center: c.clone().addScaledVector(out, .0165), out, radius: .0145, height: .55, skin: weights, cell: eye, texels: 44,
      paint: (x, y, r) => {
        let color = lay(DARK, LID, .97 - r, .05);
        color = lay(color, mix(IRIS, RUST, smoothstep(.2, .7, r)), .76 - r, .06);
        color = lay(color, PUPIL, .2 - Math.max(Math.abs(y + .02) , Math.abs(x) - .42), .06);
        return lay(color, [1, 1, 1], .13 - Math.hypot(x - .28, y - .4), .05);
      },
    });
    mesh.begin();
    const base = c.clone().add(new Vector3(0, .02, -.004)), tip = mesh.vertex(base.clone().add(new Vector3(side * .007, .024, -.003)), CREAM, weights);
    const ring = Array.from({ length: 6 }, (_, k) => mesh.vertex(base.clone().add(new Vector3(Math.cos(TAU * k / 6) * .0075, 0, Math.sin(TAU * k / 6) * .0075)), MAROON, weights));
    ring.forEach((id, k) => mesh.tri(tip, id, ring[(k + 1) % 6]));
    mesh.end({ closed: false, outward: (i) => mesh.point(i).sub(base) });
  }
  return { mesh, bones };
}
