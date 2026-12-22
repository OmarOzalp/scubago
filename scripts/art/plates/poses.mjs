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
  ...all(round, 'california-sea-lion harbor-seal sea-otter day-octopus giant-cuttlefish stonefish giant-frogfish flying-gurnard'),
  'marine-iguana': { view: 'side', rise: 48, turn: 12 },
  ...all({ view: 'side', rise: 34 }, 'great-hammerhead scalloped-hammerhead'),
};
