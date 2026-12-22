/**
 * How each species' plate is posed (plate-view.ts, `Pose`). Most are seen from a little above their side, as fish are drawn; rays, turtles and the flat
 * sharks from above, head to the left; the mantas, wider than they are long, head up; whales and seals turned a little, so their flukes and flippers show.
 */
const over = { view: 'over' }, crown = { view: 'crown' }, turned = { view: 'side', rise: 20, turn: 16 }, round = { view: 'side', rise: 30, turn: 24 };
const all = (pose, names) => Object.fromEntries(names.split(' ').map((n) => [n, pose]));
export const POSES = {
  ...all(over, 'green-turtle hawksbill-turtle loggerhead-turtle leatherback-turtle olive-ridley-turtle angelshark tasselled-wobbegong sawfish giant-guitarfish bluespotted-ribbontail-ray marbled-ray southern-stingray marbled-electric-ray bull-ray bat-ray cownose-ray spotted-eagle-ray crocodilefish'),
  ...all(crown, 'manta reef-manta oceanic-manta munks-devil-ray'),
  ...all(turned, 'orca humpback-whale sperm-whale common-minke-whale bottlenose-dolphin common-dolphin spinner-dolphin short-finned-pilot-whale dugong west-indian-manatee whale-shark basking-shark'),
  ...all(round, 'california-sea-lion harbor-seal sea-otter day-octopus giant-cuttlefish giant-pacific-octopus blue-ringed-octopus mimic-octopus coconut-octopus broadclub-cuttlefish flamboyant-cuttlefish bobtail-squid stonefish giant-frogfish flying-gurnard'),
  'marine-iguana': { view: 'side', rise: 48, turn: 12 },
  // The long thin ones in the middle of a stroke, seen from high enough to show it: laid out straight, an eel or a snake is a stick.
  ...all({ view: 'side', rise: 40, wave: [30, .4, .95] }, 'giant-moray green-moray wolf-eel'),
  'ribbon-eel': { view: 'side', rise: 46, wave: [40, .4, 1.15] },
  'banded-sea-krait': { view: 'side', rise: 58, wave: [44, .5, 1.1] },
  ...all({ view: 'side', rise: 34 }, 'bowmouth-guitarfish great-hammerhead scalloped-hammerhead'),
  'bigfin-reef-squid': { view: 'side', rise: 42, turn: 20 },
  // The reef's small creatures (assets/models/macro): the slugs seen partly from above, where their markings are.
  ...all({ view: 'side', rise: 38, turn: 20 }, 'anna-chromodoris varicose-wart-slug spanish-dancer'),
  ...all({ view: 'side', rise: 34, turn: 42 }, 'banded-coral-shrimp caribbean-spiny-lobster'),
  'christmas-tree-worm': { view: 'side', rise: 24, turn: 78 },
  'giant-clam': { view: 'side', rise: 38, turn: 14 },
  'hairy-squat-lobster': { view: 'side', rise: 26, turn: 58 },
  ...all({ view: 'side', rise: 18, turn: 30 }, 'pikachu-nudibranch harlequin-shrimp peacock-mantis-shrimp'),
};
