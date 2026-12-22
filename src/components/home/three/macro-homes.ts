import { Color, DoubleSide, Group, Mesh, MeshLambertMaterial, Vector3, type Object3D } from 'three';
import type { MacroKind } from '@/lib/macro-life';
import { blob, fan, hash, lathe, mix, place, Sculpt, tube, v3, worn } from './macro-shapes';
import { lumps, stoneAt } from './reef-stone';

/**
 * The homes of the reef's small life (macro-life.ts), built in code like the anemone: a rock, a sea fan, a burrow..., each in its
 * own frame (the bottom at y = 0, +z the way it faces, which MacroLife turns toward the camera or along the coast). They show in the
 * explorer at every zoom, as a hint of where to look; the creatures that live in them are models of their own (macro-bodies.ts).
 * Sizes are world units: a nudibranch is about .2 long. `stir` moves what sways in the water for time t (seconds).
 */
export type MacroPerch = { home: Group; stir?: (t: number) => void };

const color = (hex: string) => new Color(hex);
/** Every part is drawn from this: MacroLife gives each home its own underwater copy (prepareUnderwater). */
const SOURCE = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });
function mesh(sculpt: Sculpt, parent: Object3D) {
  const part = new Mesh(sculpt.geometry(), SOURCE);
  part.raycast = () => {};
  parent.add(part);
  return part;
}
const group = (parent?: Object3D, x = 0, y = 0, z = 0) => { const g = new Group(); g.position.set(x, y, z); parent?.add(g); return g; };
/** A face's own shade of a color: lighter or darker by up to `amount`, the same face always. */
const vary = (base: Color, at: Vector3, amount = .12, seed = 0) => {
  const n = hash(at.x * 211 + seed, at.y * 157 + at.z * 263) * 2 - 1;
  return base.clone().offsetHSL(0, 0, n * amount);
};

/** How high the flat tops of the rocks the slugs crawl over are (units). */
export const PERCH = { chromodoris: .1, pikachu: .085, 'wart-slug': .09 };

const SAND = color('#CDBB92'), RUBBLE = color('#D3C6A6');
/** A low rock of the reef's own worn stone, flat-topped at `top` above the bottom, sunk a little into the sand. */
function rock(sculpt: Sculpt, at: Vector3, axes: readonly [number, number, number], top: number, seed: number) {
  worn(sculpt, at, axes, { above: top - at.y, below: -.03 - at.y, shape: (x, y, z, paint) => stoneAt(x, y, z, seed, paint) });
}
/** An encrusting sponge: a soft lump, darker in its pores. */
function sponge(sculpt: Sculpt, at: Vector3, axes: readonly [number, number, number], base: Color, seed: number) {
  worn(sculpt, at, axes, { shape: (x, y, z, paint) => {
    const pores = lumps(x * 3.6 + seed, y * 3.6, z * 3.6), soft = Math.min(1, Math.max(0, (pores - .52) / .2));
    paint.copy(base).offsetHSL(0, 0, .07 * (y - .2)).multiplyScalar(1 - .4 * soft);
    return .9 + .3 * lumps(x * 1.6 + seed, y * 1.6, z * 1.6) - .12 * soft;
  } });
}
/** Broken branching coral lying half sunk in the sand: short pale fingers, crooked, thinner to one end, most with the stub of a branch. */
function rubble(sculpt: Sculpt, seed: number, count: number, near: number, far: number) {
  for (let i = 0; i < count; i++) {
    const a = (i + hash(seed, i) * .8) / count * Math.PI * 2, r = near + (far - near) * hash(seed, i + 9), yaw = hash(seed, i + 17) * Math.PI * 2;
    const length = .022 + .026 * hash(seed, i + 23) ** 2, thick = .0055 + .003 * hash(seed, i + 37), crook = (hash(seed, i + 43) - .5) * length * .7, base = mix(RUBBLE, SAND, hash(seed, i + 31) * .7);
    const finger = (t: number) => v3(crook * 4 * t * (1 - t), 0, (t - .5) * length), paint = (_u: number, _v: number, p: Vector3) => vary(base, p, .09);
    sculpt.at(place(Math.cos(a) * r, .002, Math.sin(a) * r, yaw), () => {
      tube(sculpt, finger, (t) => [thick * (1.1 - .45 * t), thick * (.95 - .4 * t)], { segments: 3, sides: 5, paint });
      if (hash(seed, i + 51) > .3) { const from = finger(.45), side = crook > 0 ? -1 : 1; tube(sculpt, (t) => v3(from.x + side * t * length * .34, .001, from.z + t * length * .3), (t) => [thick * (.8 - .35 * t), thick * (.7 - .3 * t)], { segments: 1, sides: 4, paint }); }
    });
  }
}

/** A low rock grown with an orange sponge. */
function chromodoris(): MacroPerch {
  const home = group(), perch = new Sculpt(), top = PERCH.chromodoris;
  rock(perch, v3(0, .03, 0), [.14, .085, .12], top, 3);
  const orange = color('#E3803A');
  sponge(perch, v3(.1, .02, .06), [.045, .055, .04], orange, 5);
  sponge(perch, v3(-.1, .01, -.05), [.035, .04, .035], orange, 6);
  mesh(perch, home);
  return { home };
}

/** A rock tufted with hydroids, which the Pikachu nudibranch's kind eat. */
function pikachu(): MacroPerch {
  const home = group(), perch = new Sculpt(), top = PERCH.pikachu;
  rock(perch, v3(0, .02, 0), [.12, .075, .1], top, 11);
  const stalk = color('#CDBE9A');
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2 + .4, r = .095 + .02 * hash(i, 4), h = .05 + .03 * hash(i, 7), x = Math.cos(a) * r, z = Math.sin(a) * r;
    tube(perch, (t) => v3(x + Math.sin(t * 3 + i) * .006, t * h, z), () => [.0025, .0025], { segments: 3, sides: 3, paint: stalk });
    for (let k = 1; k <= 3; k++) fan(perch, v3(x, h * k / 3.4, z), [v3(x + .012, h * k / 3.4 + .012, z), v3(x + .006, h * k / 3.4 + .016, z + .004)], stalk);
  }
  mesh(perch, home);
  return { home };
}

/** A rock crusted with a yellow sponge and a pink one. */
function wartSlug(): MacroPerch {
  const home = group(), perch = new Sculpt(), top = PERCH['wart-slug'], yellow = color('#D9B23C'), pink = color('#C77F94');
  rock(perch, v3(0, .025, 0), [.125, .08, .115], top, 17);
  for (const [x, z, r, shade] of [[.1, .05, .042, yellow], [.075, .085, .03, yellow], [-.1, .03, .036, pink], [-.05, -.095, .034, yellow]] as const) sponge(perch, v3(x, .016, z), [r, r * 1.05, r * .9], shade, Math.round(x * 100));
  mesh(perch, home);
  return { home };
}

/** A sandy patch scattered with coral rubble. */
function dancer(): MacroPerch {
  const home = group(), patch = new Sculpt();
  rubble(patch, 41, 12, .16, .27);
  mesh(patch, home);
  return { home };
}

/** How far back a sea fan leans (rad), so that seen from the camera above it is not edge-on. */
export const FAN_LEAN = -.85;
/** The slow sway of a sea fan, and of the seahorse on it: how far it leans (x) and tips (z), rad. */
export const fanSway = (t: number) => [.045 * Math.sin(t * .9) + .015 * Math.sin(t * 2.1), .025 * Math.sin(t * .7 + 1)] as const;

/** A sea fan: a lattice of dusky red branches dotted with paler polyps, swaying in the swell. */
function seahorse(lite: boolean): MacroPerch {
  const home = group(), sway = group(home), tilt = group(sway), fanSculpt = new Sculpt();
  tilt.rotation.x = FAN_LEAN;
  const branch = color('#A9443F'), tipColor = color('#C9665B'), polyp = color('#F0A79C');
  blob(fanSculpt, v3(0, .008, 0), [.03, .02, .025], { detail: 0, lumps: .2, seed: 2, paint: color('#7C5560') });
  const polyps: Vector3[] = [];
  const grow = (from: Vector3, angle: number, length: number, radius: number, depth: number, seed: number) => {
    const to = from.clone().add(v3(Math.sin(angle) * length, Math.cos(angle) * length, 0));
    tube(fanSculpt, (t) => from.clone().lerp(to, t), (t) => [radius * (1 - .3 * t), radius * (1 - .3 * t)], { segments: 1, sides: lite ? 3 : 4, up: v3(0, 0, 1), paint: mix(branch, tipColor, 1 - depth / 5) });
    for (let k = 1; k <= 2; k++) if (hash(seed, k) > .3) polyps.push(from.clone().lerp(to, k / 2.5).add(v3(0, 0, .004)));
    if (depth === 0) return;
    const spread = .32 + .2 * hash(seed, 3);
    grow(to, angle - spread, length * (.72 + .1 * hash(seed, 4)), radius * .78, depth - 1, seed * 2 + 1);
    grow(to, angle + spread, length * (.72 + .1 * hash(seed, 5)), radius * .78, depth - 1, seed * 2 + 2);
  };
  grow(v3(0, .01, 0), 0, .07, .0065, lite ? 4 : 5, 1);
  for (const p of polyps) blob(fanSculpt, p, [.0045, .0045, .0045], { detail: 0, paint: polyp });
  mesh(fanSculpt, tilt);
  return { home, stir: (t) => { const [x, z] = fanSway(t); sway.rotation.set(x, 0, z); } };
}

/** A black-and-yellow feather star perched on a rock, its ten arms raised and curving out. */
function pipefish(lite: boolean): MacroPerch {
  const home = group(), perch = new Sculpt();
  rock(perch, v3(0, .015, 0), [.1, .065, .09], .07, 21);
  blob(perch, v3(0, .075, 0), [.018, .014, .018], { detail: 0, paint: color('#2B2420') });
  mesh(perch, home);
  // The feather star's arms: ten ribbons, raised and curving out, feathery in black and yellow.
  const arms = group(home, 0, .078, 0), armSculpt = new Sculpt(), black = color('#1B1816'), gold = color('#E7C03C');
  const count = lite ? 8 : 10;
  for (let i = 0; i < count; i++) {
    const a = i / count * Math.PI * 2 + .2, ux = Math.cos(a), uz = Math.sin(a), side = v3(-uz, 0, ux);
    const point = (t: number) => v3(ux * (.02 + .1 * t), .07 * Math.sin(t * 2.2) - .02 * t, uz * (.02 + .1 * t));
    const steps = lite ? 5 : 8;
    for (let j = 0; j < steps; j++) {
      const p = point(j / steps), q = point((j + 1) / steps), w = .012 * (1 - j / steps * .6);
      armSculpt.quad(p.clone().addScaledVector(side, -w), q.clone().addScaledVector(side, -w * .8), q.clone().addScaledVector(side, w * .8), p.clone().addScaledVector(side, w), j % 2 ? gold : black);
    }
  }
  mesh(armSculpt, arms);
  return { home, stir: (t) => { arms.rotation.y = .05 * Math.sin(t * .5); arms.scale.y = 1 + .05 * Math.sin(t * 1.1); } };
}

/** A bright blue starfish (Linckia), the harlequin shrimp's meal. */
function harlequin(lite: boolean): MacroPerch {
  const home = group(), star = new Sculpt(), blue = color('#2D59CF');
  blob(star, v3(0, .012, 0), [.03, .012, .03], { detail: 1, paint: (_u, _v, p) => vary(blue, p, .05) });
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2 + .3 + .12 * hash(i, 1), ux = Math.cos(a), uz = Math.sin(a), bend = .3 * (hash(i, 2) - .5);
    tube(star, (t) => v3(ux * t * .17 - uz * bend * t * t * .1, .012 - .004 * t, uz * t * .17 + ux * bend * t * t * .1), (t) => { const r = .013 * (1 - .35 * t) * (t > .92 ? Math.sqrt((1 - t) / .08) : 1); return [Math.max(.002, r), Math.max(.002, r * .85)]; },
      { segments: lite ? 4 : 6, sides: lite ? 5 : 6, paint: (_u, _v, p) => vary(blue, p, .06, i) });
  }
  mesh(star, home);
  return { home };
}

/** A burrow in the sand, ringed with rubble. */
function mantis(lite: boolean): MacroPerch {
  const home = group(), burrow = new Sculpt();
  lathe(burrow, [[.045, -.01], [.06, .006], [.085, .012], [.12, 0]], { sides: lite ? 10 : 14, paint: (_u, _v, p) => vary(SAND, p, .05) });
  fan(burrow, v3(0, .004, 0), Array.from({ length: 13 }, (_, i) => { const a = i / 12 * Math.PI * 2; return v3(Math.cos(a) * .046, .002, Math.sin(a) * .046); }), color('#231F19'));
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * Math.PI * 2 + hash(i, 3), r = .075 + .02 * hash(i, 5);
    blob(burrow, v3(Math.cos(a) * r, .01, Math.sin(a) * r), [.014 + .01 * hash(i, 6), .011, .013], { detail: 0, lumps: .2, seed: i, paint: (_u, _v, p) => vary(color('#A89E8C'), p, .1) });
  }
  mesh(burrow, home);
  return { home };
}

/** A rock ledge, dark under its front. */
function lobster(): MacroPerch {
  const home = group(), ledge = new Sculpt();
  rock(ledge, v3(0, .04, -.14), [.22, .1, .13], .12, 31);
  rock(ledge, v3(.2, .02, -.06), [.08, .05, .07], .06, 33);
  rock(ledge, v3(-.19, .015, -.04), [.07, .045, .06], .05, 34);
  // The shadow of the crevice under its front.
  fan(ledge, v3(0, .003, -.04), Array.from({ length: 9 }, (_, i) => { const a = i / 8 * Math.PI; return v3(Math.cos(a) * .14, .003, -.04 + Math.sin(a) * .06); }), color('#2E3029'));
  mesh(ledge, home);
  return { home };
}

/** Two rocks leaning together over a dark crack, a red sponge at their foot. */
function coralShrimp(): MacroPerch {
  const home = group(), crack = new Sculpt(), red = color('#A8433A');
  rock(crack, v3(-.09, .03, -.07), [.1, .1, .09], .11, 45);
  rock(crack, v3(.1, .025, -.075), [.085, .085, .085], .09, 46);
  fan(crack, v3(0, .004, -.05), Array.from({ length: 9 }, (_, i) => { const a = i / 8 * Math.PI; return v3(Math.cos(a) * .09, .004, -.05 + Math.sin(a) * .055); }), color('#26231F'));
  for (const [x, z, r] of [[-.155, .02, .032], [-.125, .045, .024], [.165, 0, .028]] as const) sponge(crack, v3(x, .012, z), [r, r * 1.1, r], red, Math.round(x * 100));
  mesh(crack, home);
  return { home };
}

/** A barrel sponge, ribbed from lip to foot, a dark hollow in its middle: the hairy squat lobster lives in its folds. */
function squatLobster(lite: boolean): MacroPerch {
  const home = group(), barrel = new Sculpt(), clay = color('#A9644E'), pale = color('#C98C70'), ribs = lite ? 9 : 12, sides = ribs * 2;
  const profile = [[.052, -.01], [.078, .03], [.09, .075], [.088, .118], [.074, .148], [.05, .14], [.032, .08]] as const;
  const at = (j: number, k: number) => { const a = k / sides * Math.PI * 2, [r, y] = profile[j], rib = 1 + (k % 2 ? .09 : -.05) * (j < 5 ? 1 : .4); return v3(Math.cos(a) * r * rib, y, Math.sin(a) * r * rib); };
  for (let j = 0; j < profile.length - 1; j++) for (let k = 0; k < sides; k++) { const a = at(j, k), b = at(j + 1, k), c = at(j + 1, k + 1), d = at(j, k + 1), shade = j > 4 ? color('#4A2A22') : vary(k % 2 ? clay : pale, a, .06, 3); barrel.quad(a, b, c, d, shade); }
  fan(barrel, v3(0, .08, 0), Array.from({ length: sides + 1 }, (_, k) => at(6, k)), color('#2A1814'));
  rubble(barrel, 63, 8, .1, .14);
  mesh(barrel, home);
  return { home };
}

/** A rounded coral head; the worms' own piece of brain coral caps it once they come into view. */
function treeWorms(): MacroPerch {
  const home = group(), coral = new Sculpt(), tan = color('#B8A26E');
  blob(coral, v3(0, .03, 0), [.165, .1, .155], { detail: 1, lumps: .05, seed: 51, below: -.06, paint: (_u, _v, p) => vary(tan, p, .1, 2) });
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2 + .5;
    worn(coral, v3(Math.cos(a) * .155, .01, Math.sin(a) * .145), [.05, .04, .05], { detail: 1, shape: (x, y, z, paint) => stoneAt(x, y, z, 60 + i, paint) });
  }
  mesh(coral, home);
  return { home };
}

/** A bed of coral rubble. */
function clam(): MacroPerch {
  const home = group(), patch = new Sculpt();
  rubble(patch, 71, 13, .19, .29);
  for (let i = 0; i < 3; i++) blob(patch, v3(Math.cos(i * 2.1) * .24, .008, Math.sin(i * 2.1) * .22), [.025, .015, .02], { detail: 0, lumps: .2, seed: i, paint: (_u, _v, p) => vary(color('#A89E8C'), p, .1) });
  mesh(patch, home);
  return { home };
}

const BUILDERS: Record<MacroKind, (lite: boolean) => MacroPerch> = {
  chromodoris, pikachu, dancer, seahorse, pipefish, harlequin, mantis, lobster, 'tree-worms': treeWorms, clam, 'wart-slug': wartSlug, 'coral-shrimp': coralShrimp, 'squat-lobster': squatLobster,
};
/** A creature's home, new each time (each is drawn once). */
export const buildHome = (kind: MacroKind, lite = false) => BUILDERS[kind](lite);
