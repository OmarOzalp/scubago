import type { MarineModel } from './swimming';

/**
 * How colourful each species model's back is: the saturation (0 grey to 1 pure colour) of the mean sRGB vertex colour of the faces
 * turned up toward the camera (normal y over .6), from its GLB in assets/models/marine. Measured once (docs/island-cast.md says how)
 * and checked in, since nothing here reads a GLB. The family models (shark, manta, reef-fish) carry no vertex colours: none is vivid.
 * Measured again whenever a model's art changes.
 */
export const BACK_SATURATION: Readonly<Partial<Record<MarineModel, number>>> = {
  'humpback-whale': .01, 'sperm-whale': .01, 'spotted-eagle-ray': .01, 'leatherback-turtle': .02, 'oceanic-manta': .02,
  'marine-iguana': .04, 'whale-shark': .04, 'bull-shark': .05, 'harbor-seal': .07, 'oceanic-whitetip': .07, 'reef-manta': .07,
  'giant-trevally': .09, 'tiger-shark': .09, 'king-angelfish': .10, 'scalloped-hammerhead': .12, 'grey-reef-shark': .13,
  'bumphead-parrotfish': .14, 'great-white-shark': .14, 'mola-mola': .14, 'whitetip-reef-shark': .14, dugong: .15, orca: .15,
  'galapagos-shark': .16, 'great-barracuda': .16, batfish: .17, 'bottlenose-dolphin': .18, tarpon: .18, 'bull-ray': .19,
  'sea-otter': .19, sawfish: .21, lionfish: .22, 'napoleon-wrasse': .22, 'blacktip-reef-shark': .23, 'goliath-grouper': .26,
  'nurse-shark': .27, 'southern-stingray': .28, 'giant-moray': .32, 'sand-tiger-shark': .352, 'tasselled-wobbegong': .361,
  sailfish: .384, 'giant-cuttlefish': .392, 'green-turtle': .418, 'zebra-shark': .448, 'cownose-ray': .463,
  'california-sea-lion': .465, 'lemon-shark': .486, 'day-octopus': .496, 'leafy-seadragon': .557, 'loggerhead-turtle': .566,
  clownfish: .570, 'thresher-shark': .571, 'hawksbill-turtle': .603, 'golden-jellyfish': .813, garibaldi: .885,
};

/** A back more saturated than this pops out of the blue-green water: the warm, orange, gold and blue animals. */
export const VIVID_SATURATION = .35;

/** Whether a model's back is vivid (BACK_SATURATION over VIVID_SATURATION): the casting director favours these (swimming.ts). */
export function isVivid(model: MarineModel) {
  return (BACK_SATURATION[model] ?? 0) > VIVID_SATURATION;
}
