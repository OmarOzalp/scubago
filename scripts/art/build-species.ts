/**
 * Build the species GLBs: original procedural geometry, vertex-painted
 * markings, a species-specific bone hierarchy and a baked `Swim` loop sampled
 * from the runtime rig in src/lib/marine-rigs.ts.
 *
 * Run: npm run build:species            (all species)
 *      npm run build:species -- --only=tiger-shark
 *
 * Relative imports on purpose: tsx doesn't get the app's `@/` alias here.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import type { SwimRigModel } from '../../src/lib/marine-rigs';
import { assemble, bakeSwim, exportGlb } from './species/export';
import type { MeshBuilder } from './species/kit';
import type { BoneSpec } from './species/export';
import { buildTigerShark } from './species/tiger-shark';
import { buildWhaleShark } from './species/whale-shark';
import { buildReefManta } from './species/reef-manta';
import { buildGreatWhiteShark } from './species/great-white-shark';
import { buildMolaMola } from './species/mola-mola';
import { buildGreenTurtle } from './species/green-turtle';
import { buildScallopedHammerhead } from './species/scalloped-hammerhead';
import { buildBottlenoseDolphin } from './species/bottlenose-dolphin';
import { buildDayOctopus } from './species/day-octopus';
import { buildGiantCuttlefish } from './species/giant-cuttlefish';
import { buildGiantMoray } from './species/giant-moray';
import { buildGreatBarracuda } from './species/great-barracuda';
import { buildSailfish } from './species/sailfish';
import { buildClownfish } from './species/clownfish';
import { buildSpottedEagleRay } from './species/spotted-eagle-ray';
import { buildCaliforniaSeaLion } from './species/california-sea-lion';
import { buildGoldenJellyfish } from './species/golden-jellyfish';
import { buildHumpbackWhale } from './species/humpback-whale';
import { buildSpermWhale } from './species/sperm-whale';
import { buildOceanicWhitetip } from './species/oceanic-whitetip';
import { buildLeatherbackTurtle } from './species/leatherback-turtle';
import { buildHawksbillTurtle } from './species/hawksbill-turtle';
import { buildLoggerheadTurtle } from './species/loggerhead-turtle';
import { buildOceanicManta } from './species/oceanic-manta';
import { buildHarborSeal } from './species/harbor-seal';
import { buildSeaOtter } from './species/sea-otter';
import { buildGaribaldi } from './species/garibaldi';
import { buildLeafySeadragon } from './species/leafy-seadragon';
import { buildOrca } from './species/orca';
import { buildMarineIguana } from './species/marine-iguana';
import { buildGalapagosShark } from './species/galapagos-shark';
import { buildThresherShark } from './species/thresher-shark';
import { buildGiantTrevally } from './species/giant-trevally';
import { buildKingAngelfish } from './species/king-angelfish';
import { buildDugong } from './species/dugong';
import { buildSawfish } from './species/sawfish';
import { buildLemonShark } from './species/lemon-shark';
import { buildSouthernStingray } from './species/southern-stingray';
import { buildTarpon } from './species/tarpon';
import { buildLionfish } from './species/lionfish';
import { buildGreyReefShark } from './species/grey-reef-shark';
import { buildBlacktipReefShark } from './species/blacktip-reef-shark';
import { buildWhitetipReefShark } from './species/whitetip-reef-shark';
import { buildSandTigerShark } from './species/sand-tiger-shark';
import { buildNapoleonWrasse } from './species/napoleon-wrasse';
import { buildBumpheadParrotfish } from './species/bumphead-parrotfish';
import { buildGoliathGrouper } from './species/goliath-grouper';
import { buildBullShark } from './species/bull-shark';
import { buildBullRay } from './species/bull-ray';
import { buildCownoseRay } from './species/cownose-ray';
import { buildNurseShark } from './species/nurse-shark';
import { buildZebraShark } from './species/zebra-shark';
import { buildTasselledWobbegong } from './species/tasselled-wobbegong';
import { buildBlueShark } from './species/blue-shark';
import { buildCommonMinkeWhale } from './species/common-minke-whale';
import { buildShortFinnedPilotWhale } from './species/short-finned-pilot-whale';
import { buildWestIndianManatee } from './species/west-indian-manatee';
import { buildCommonDolphin } from './species/common-dolphin';
import { buildBaskingShark } from './species/basking-shark';
import { buildSpinnerDolphin } from './species/spinner-dolphin';
import { buildGreatHammerhead } from './species/great-hammerhead';
import { buildShortfinMako } from './species/shortfin-mako';
import { buildSilvertipShark } from './species/silvertip-shark';
import { buildOliveRidleyTurtle } from './species/olive-ridley-turtle';
import { buildWeedySeadragon } from './species/weedy-seadragon';
import { buildGiantSeaBass } from './species/giant-sea-bass';
import { buildBatRay } from './species/bat-ray';
import { buildSilkyShark } from './species/silky-shark';
import { buildAngelshark } from './species/angelshark';
import { buildQueenAngelfish } from './species/queen-angelfish';
import { buildEmperorAngelfish } from './species/emperor-angelfish';
import { buildMoorishIdol } from './species/moorish-idol';
import { buildFrenchAngelfish } from './species/french-angelfish';
import { buildBlueTang } from './species/blue-tang';
import { buildBluespottedRibbontailRay } from './species/bluespotted-ribbontail-ray';
import { buildYellowBoxfish } from './species/yellow-boxfish';
import { buildClownTriggerfish } from './species/clown-triggerfish';
import { buildPorcupinefish } from './species/porcupinefish';
import { buildStoplightParrotfish } from './species/stoplight-parrotfish';
import { buildOrientalSweetlips } from './species/oriental-sweetlips';
import { buildStarPuffer } from './species/star-puffer';
import { buildQueenTriggerfish } from './species/queen-triggerfish';
import { buildMaskedButterflyfish } from './species/masked-butterflyfish';
import { buildSeaGoldie } from './species/sea-goldie';
import { buildYellowheadJawfish } from './species/yellowhead-jawfish';
import { buildStonefish } from './species/stonefish';
import { buildLeafScorpionfish } from './species/leaf-scorpionfish';
import { buildGiantFrogfish } from './species/giant-frogfish';
import { buildCrocodilefish } from './species/crocodilefish';
import { buildFlyingGurnard } from './species/flying-gurnard';
import { buildMunksDevilRay } from './species/munks-devil-ray';
import { buildMarbledRay } from './species/marbled-ray';
import { buildGiantGuitarfish } from './species/giant-guitarfish';
import { buildMarbledElectricRay } from './species/marbled-electric-ray';
import { buildMandarinfish } from './species/mandarinfish';
import { buildLingcod } from './species/lingcod';
import { buildPygmySweeper } from './species/pygmy-sweeper';
import { buildLongnoseHawkfish } from './species/longnose-hawkfish';
import { buildTrumpetfish } from './species/trumpetfish';
import { buildTitanTriggerfish } from './species/titan-triggerfish';
import { buildPicassoTriggerfish } from './species/picasso-triggerfish';
import { buildRaccoonButterflyfish } from './species/raccoon-butterflyfish';
import { buildBluestreakCleanerWrasse } from './species/bluestreak-cleaner-wrasse';
import { buildYellowfinTuna } from './species/yellowfin-tuna';
import { buildDogtoothTuna } from './species/dogtooth-tuna';
import { buildRibbonEel } from './species/ribbon-eel';
import { buildGardenEel } from './species/garden-eel';
import { buildCommonSeahorse } from './species/common-seahorse';
import { buildGiantPacificOctopus } from './species/giant-pacific-octopus';
import { buildBlueRingedOctopus } from './species/blue-ringed-octopus';
import { buildMimicOctopus } from './species/mimic-octopus';
import { buildCoconutOctopus } from './species/coconut-octopus';
import { buildBroadclubCuttlefish } from './species/broadclub-cuttlefish';
import { buildFlamboyantCuttlefish } from './species/flamboyant-cuttlefish';
import { buildBigfinReefSquid } from './species/bigfin-reef-squid';
import { buildBobtailSquid } from './species/bobtail-squid';
import { buildChamberedNautilus } from './species/chambered-nautilus';
import { buildEpauletteShark } from './species/epaulette-shark';
import { buildBrownbandedBambooShark } from './species/brownbanded-bamboo-shark';
import { buildBowmouthGuitarfish } from './species/bowmouth-guitarfish';
import { buildGiantGrouper } from './species/giant-grouper';
import { buildPotatoCod } from './species/potato-cod';
import { buildChevronBarracuda } from './species/chevron-barracuda';
import { buildCircularBatfish } from './species/circular-batfish';
import { buildGreenMoray } from './species/green-moray';
import { buildWolfEel } from './species/wolf-eel';
import { buildBandedSeaKrait } from './species/banded-sea-krait';

const OUT = resolve(dirname(process.argv[1]), '../../assets/models/marine') + '/';
const SKINS = resolve(dirname(process.argv[1]), '../../node_modules/.cache/marine-skins') + '/';

const SPECIES: Partial<Record<SwimRigModel, { build: () => { mesh: MeshBuilder; bones: BoneSpec[] }; scientificName: string; reference: string }>> = {
  'tiger-shark': { build: buildTigerShark, scientificName: 'Galeocerdo cuvier', reference: 'https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/tiger-shark/' },
  'whale-shark': { build: buildWhaleShark, scientificName: 'Rhincodon typus', reference: 'https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/whale-shark/' },
  'reef-manta': { build: buildReefManta, scientificName: 'Mobula alfredi', reference: 'https://www.mantatrust.org/mobula-alfredi' },
  'great-white-shark': { build: buildGreatWhiteShark, scientificName: 'Carcharodon carcharias', reference: 'https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/white-shark/' },
  'mola-mola': { build: buildMolaMola, scientificName: 'Mola mola', reference: 'https://www.fisheries.noaa.gov/species/ocean-sunfish' },
  'green-turtle': { build: buildGreenTurtle, scientificName: 'Chelonia mydas', reference: 'https://www.fisheries.noaa.gov/species/green-turtle' },
  'scalloped-hammerhead': { build: buildScallopedHammerhead, scientificName: 'Sphyrna lewini', reference: 'https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/sphyrna-lewini/' },
  'bottlenose-dolphin': { build: buildBottlenoseDolphin, scientificName: 'Tursiops truncatus', reference: 'https://www.fisheries.noaa.gov/species/common-bottlenose-dolphin' },
  'giant-cuttlefish': { build: buildGiantCuttlefish, scientificName: 'Sepia apama', reference: 'https://www.marinespecies.org/aphia.php?p=taxlist&tName=Sepia%20apama' },
  'giant-moray': { build: buildGiantMoray, scientificName: 'Gymnothorax javanicus', reference: 'https://www.marinespecies.org/aphia.php?p=taxlist&tName=Gymnothorax%20javanicus' },
  'great-barracuda': { build: buildGreatBarracuda, scientificName: 'Sphyraena barracuda', reference: 'https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/sphyraena-barracuda/' },
  sailfish: { build: buildSailfish, scientificName: 'Istiophorus platypterus', reference: 'https://www.fisheries.noaa.gov/species/atlantic-sailfish' },
  'spotted-eagle-ray': { build: buildSpottedEagleRay, scientificName: 'Aetobatus narinari', reference: 'https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/aetobatus-narinari/' },
  'california-sea-lion': { build: buildCaliforniaSeaLion, scientificName: 'Zalophus californianus', reference: 'https://www.fisheries.noaa.gov/species/california-sea-lion' },
  'golden-jellyfish': { build: buildGoldenJellyfish, scientificName: 'Mastigias papua', reference: 'https://www.marinespecies.org/aphia.php?p=taxdetails&id=135288' },
  clownfish: { build: buildClownfish, scientificName: 'Amphiprion ocellaris', reference: 'https://www.marinespecies.org/aphia.php?p=taxdetails&id=278398' },
  'day-octopus': { build: buildDayOctopus, scientificName: 'Octopus cyanea', reference: 'https://www.marinespecies.org/aphia.php?p=taxlist&tName=Octopus%20cyanea' },
  'giant-pacific-octopus': { build: buildGiantPacificOctopus, scientificName: 'Enteroctopus dofleini', reference: 'https://www.marinespecies.org/aphia.php?p=taxlist&tName=Enteroctopus%20dofleini' },
  'blue-ringed-octopus': { build: buildBlueRingedOctopus, scientificName: 'Hapalochlaena lunulata', reference: 'https://www.marinespecies.org/aphia.php?p=taxlist&tName=Hapalochlaena%20lunulata' },
  'mimic-octopus': { build: buildMimicOctopus, scientificName: 'Thaumoctopus mimicus', reference: 'https://www.marinespecies.org/aphia.php?p=taxlist&tName=Thaumoctopus%20mimicus' },
  'coconut-octopus': { build: buildCoconutOctopus, scientificName: 'Amphioctopus marginatus', reference: 'https://www.marinespecies.org/aphia.php?p=taxlist&tName=Amphioctopus%20marginatus' },
  'broadclub-cuttlefish': { build: buildBroadclubCuttlefish, scientificName: 'Sepia latimanus', reference: 'https://www.marinespecies.org/aphia.php?p=taxlist&tName=Sepia%20latimanus' },
  'flamboyant-cuttlefish': { build: buildFlamboyantCuttlefish, scientificName: 'Metasepia pfefferi', reference: 'https://www.marinespecies.org/aphia.php?p=taxlist&tName=Metasepia%20pfefferi' },
  'bigfin-reef-squid': { build: buildBigfinReefSquid, scientificName: 'Sepioteuthis lessoniana', reference: 'https://www.marinespecies.org/aphia.php?p=taxlist&tName=Sepioteuthis%20lessoniana' },
  'bobtail-squid': { build: buildBobtailSquid, scientificName: 'Euprymna berryi', reference: 'https://www.marinespecies.org/aphia.php?p=taxlist&tName=Euprymna%20berryi' },
  'chambered-nautilus': { build: buildChamberedNautilus, scientificName: 'Nautilus pompilius', reference: 'https://www.marinespecies.org/aphia.php?p=taxlist&tName=Nautilus%20pompilius' },
  'humpback-whale': { build: buildHumpbackWhale, scientificName: 'Megaptera novaeangliae', reference: 'https://www.fisheries.noaa.gov/species/humpback-whale' },
  'sperm-whale': { build: buildSpermWhale, scientificName: 'Physeter macrocephalus', reference: 'https://www.fisheries.noaa.gov/species/sperm-whale' },
  'oceanic-whitetip': { build: buildOceanicWhitetip, scientificName: 'Carcharhinus longimanus', reference: 'https://www.fisheries.noaa.gov/species/oceanic-whitetip-shark' },
  'leatherback-turtle': { build: buildLeatherbackTurtle, scientificName: 'Dermochelys coriacea', reference: 'https://www.fisheries.noaa.gov/species/leatherback-turtle' },
  'hawksbill-turtle': { build: buildHawksbillTurtle, scientificName: 'Eretmochelys imbricata', reference: 'https://www.fisheries.noaa.gov/species/hawksbill-turtle' },
  'loggerhead-turtle': { build: buildLoggerheadTurtle, scientificName: 'Caretta caretta', reference: 'https://www.fisheries.noaa.gov/species/loggerhead-turtle' },
  'oceanic-manta': { build: buildOceanicManta, scientificName: 'Mobula birostris', reference: 'https://www.fisheries.noaa.gov/species/giant-manta-ray' },
  'harbor-seal': { build: buildHarborSeal, scientificName: 'Phoca vitulina', reference: 'https://www.fisheries.noaa.gov/species/harbor-seal' },
  'sea-otter': { build: buildSeaOtter, scientificName: 'Enhydra lutris', reference: 'https://www.fisheries.noaa.gov/species/sea-otter' },
  garibaldi: { build: buildGaribaldi, scientificName: 'Hypsypops rubicundus', reference: 'https://www.marinespecies.org/aphia.php?p=taxdetails&id=280033' },
  'leafy-seadragon': { build: buildLeafySeadragon, scientificName: 'Phycodurus eques', reference: 'https://www.marinespecies.org/aphia.php?p=taxdetails&id=212287' },
  orca: { build: buildOrca, scientificName: 'Orcinus orca', reference: 'https://www.fisheries.noaa.gov/species/killer-whale' },
  'marine-iguana': { build: buildMarineIguana, scientificName: 'Amblyrhynchus cristatus', reference: 'https://www.galapagos.org/about_galapagos/about-galapagos/biodiversity/reptiles/' },
  'galapagos-shark': { build: buildGalapagosShark, scientificName: 'Carcharhinus galapagensis', reference: 'https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/carcharhinus-galapagensis/' },
  'thresher-shark': { build: buildThresherShark, scientificName: 'Alopias pelagicus', reference: 'https://www.iucnredlist.org/species/161597/68607857' },
  'giant-trevally': { build: buildGiantTrevally, scientificName: 'Caranx ignobilis', reference: 'https://www.fishbase.se/summary/Caranx-ignobilis.html' },
  'king-angelfish': { build: buildKingAngelfish, scientificName: 'Holacanthus passer', reference: 'https://www.fishbase.se/summary/Holacanthus-passer.html' },
  dugong: { build: buildDugong, scientificName: 'Dugong dugon', reference: 'https://www.iucnredlist.org/species/6909/160756767' },
  sawfish: { build: buildSawfish, scientificName: 'Pristis pristis', reference: 'https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/pristis-pristis/' },
  'lemon-shark': { build: buildLemonShark, scientificName: 'Negaprion brevirostris', reference: 'https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/negaprion-brevirostris/' },
  'southern-stingray': { build: buildSouthernStingray, scientificName: 'Hypanus americanus', reference: 'https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/hypanus-americanus/' },
  tarpon: { build: buildTarpon, scientificName: 'Megalops atlanticus', reference: 'https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/megalops-atlanticus/' },
  lionfish: { build: buildLionfish, scientificName: 'Pterois volitans', reference: 'https://www.fishbase.se/summary/Pterois-volitans.html' },
  'grey-reef-shark': { build: buildGreyReefShark, scientificName: 'Carcharhinus amblyrhynchos', reference: 'https://www.fishbase.se/summary/Carcharhinus-amblyrhynchos.html' },
  'blacktip-reef-shark': { build: buildBlacktipReefShark, scientificName: 'Carcharhinus melanopterus', reference: 'https://www.fishbase.se/summary/Carcharhinus-melanopterus.html' },
  'whitetip-reef-shark': { build: buildWhitetipReefShark, scientificName: 'Triaenodon obesus', reference: 'https://www.fishbase.se/summary/Triaenodon-obesus.html' },
  'sand-tiger-shark': { build: buildSandTigerShark, scientificName: 'Carcharias taurus', reference: 'https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/carcharias-taurus/' },
  'napoleon-wrasse': { build: buildNapoleonWrasse, scientificName: 'Cheilinus undulatus', reference: 'https://www.fishbase.se/summary/Cheilinus-undulatus.html' },
  'bumphead-parrotfish': { build: buildBumpheadParrotfish, scientificName: 'Bolbometopon muricatum', reference: 'https://www.fishbase.se/summary/Bolbometopon-muricatum.html' },
  'nurse-shark': { build: buildNurseShark, scientificName: 'Ginglymostoma cirratum', reference: 'https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/ginglymostoma-cirratum/' },
  'zebra-shark': { build: buildZebraShark, scientificName: 'Stegostoma tigrinum', reference: 'https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/stegostoma-tigrinum/' },
  'tasselled-wobbegong': { build: buildTasselledWobbegong, scientificName: 'Eucrossorhinus dasypogon', reference: 'https://www.fishbase.se/summary/Eucrossorhinus-dasypogon.html' },
  'blue-shark': { build: buildBlueShark, scientificName: "Prionace glauca", reference: "https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/prionace-glauca/" },
  'common-minke-whale': { build: buildCommonMinkeWhale, scientificName: "Balaenoptera acutorostrata", reference: "https://www.fisheries.noaa.gov/species/minke-whale" },
  'short-finned-pilot-whale': { build: buildShortFinnedPilotWhale, scientificName: "Globicephala macrorhynchus", reference: "https://www.fisheries.noaa.gov/species/short-finned-pilot-whale" },
  'west-indian-manatee': { build: buildWestIndianManatee, scientificName: "Trichechus manatus", reference: "https://www.fisheries.noaa.gov/species/west-indian-manatee" },
  'common-dolphin': { build: buildCommonDolphin, scientificName: "Delphinus delphis", reference: "https://www.fisheries.noaa.gov/species/short-beaked-common-dolphin" },
  'basking-shark': { build: buildBaskingShark, scientificName: "Cetorhinus maximus", reference: "https://www.fisheries.noaa.gov/species/basking-shark" },
  'spinner-dolphin': { build: buildSpinnerDolphin, scientificName: "Stenella longirostris", reference: "https://www.fisheries.noaa.gov/species/spinner-dolphin" },
  'great-hammerhead': { build: buildGreatHammerhead, scientificName: "Sphyrna mokarran", reference: "https://www.fisheries.noaa.gov/species/great-hammerhead-shark" },
  'shortfin-mako': { build: buildShortfinMako, scientificName: "Isurus oxyrinchus", reference: "https://www.fisheries.noaa.gov/species/shortfin-mako-shark" },
  'silvertip-shark': { build: buildSilvertipShark, scientificName: "Carcharhinus albimarginatus", reference: "https://www.fishbase.se/summary/Carcharhinus-albimarginatus.html" },
  'olive-ridley-turtle': { build: buildOliveRidleyTurtle, scientificName: "Lepidochelys olivacea", reference: "https://www.fisheries.noaa.gov/species/olive-ridley-turtle" },
  'weedy-seadragon': { build: buildWeedySeadragon, scientificName: "Phyllopteryx taeniolatus", reference: "https://australian.museum/learn/animals/fishes/weedy-seadragon-phyllopteryx-taeniolatus/" },
  'giant-sea-bass': { build: buildGiantSeaBass, scientificName: "Stereolepis gigas", reference: "https://www.fisheries.noaa.gov/species/giant-sea-bass" },
  'bat-ray': { build: buildBatRay, scientificName: "Myliobatis californica", reference: "https://www.fishbase.se/summary/Myliobatis-californica.html" },
  'silky-shark': { build: buildSilkyShark, scientificName: "Carcharhinus falciformis", reference: "https://www.fishbase.se/summary/Carcharhinus-falciformis.html" },
  'angelshark': { build: buildAngelshark, scientificName: "Squatina squatina", reference: "https://www.fishbase.se/summary/Squatina-squatina.html" },
  'queen-angelfish': { build: buildQueenAngelfish, scientificName: "Holacanthus ciliaris", reference: "https://www.fishbase.se/summary/Holacanthus-ciliaris.html" },
  'emperor-angelfish': { build: buildEmperorAngelfish, scientificName: "Pomacanthus imperator", reference: "https://www.fishbase.se/summary/Pomacanthus-imperator.html" },
  'moorish-idol': { build: buildMoorishIdol, scientificName: "Zanclus cornutus", reference: "https://www.fishbase.se/summary/Zanclus-cornutus.html" },
  'french-angelfish': { build: buildFrenchAngelfish, scientificName: "Pomacanthus paru", reference: "https://www.fishbase.se/summary/Pomacanthus-paru.html" },
  'blue-tang': { build: buildBlueTang, scientificName: "Paracanthurus hepatus", reference: "https://www.fishbase.se/summary/Paracanthurus-hepatus.html" },
  'bluespotted-ribbontail-ray': { build: buildBluespottedRibbontailRay, scientificName: "Taeniura lymma", reference: "https://www.fishbase.se/summary/Taeniura-lymma.html" },
  'yellow-boxfish': { build: buildYellowBoxfish, scientificName: "Ostracion cubicus", reference: "https://www.fishbase.se/summary/Ostracion-cubicus.html" },
  'clown-triggerfish': { build: buildClownTriggerfish, scientificName: "Balistoides conspicillum", reference: "https://www.fishbase.se/summary/Balistoides-conspicillum.html" },
  'porcupinefish': { build: buildPorcupinefish, scientificName: "Diodon hystrix", reference: "https://www.fishbase.se/summary/Diodon-hystrix.html" },
  'stoplight-parrotfish': { build: buildStoplightParrotfish, scientificName: "Sparisoma viride", reference: "https://www.fishbase.se/summary/Sparisoma-viride.html" },
  'oriental-sweetlips': { build: buildOrientalSweetlips, scientificName: "Plectorhinchus vittatus", reference: "https://www.fishbase.se/summary/Plectorhinchus-vittatus.html" },
  'star-puffer': { build: buildStarPuffer, scientificName: "Arothron stellatus", reference: "https://www.fishbase.se/summary/Arothron-stellatus.html" },
  'queen-triggerfish': { build: buildQueenTriggerfish, scientificName: "Balistes vetula", reference: "https://www.fishbase.se/summary/Balistes-vetula.html" },
  'masked-butterflyfish': { build: buildMaskedButterflyfish, scientificName: "Chaetodon semilarvatus", reference: "https://www.fishbase.se/summary/Chaetodon-semilarvatus.html" },
  'sea-goldie': { build: buildSeaGoldie, scientificName: "Pseudanthias squamipinnis", reference: "https://www.fishbase.se/summary/Pseudanthias-squamipinnis.html" },
  'bluestreak-cleaner-wrasse': { build: buildBluestreakCleanerWrasse, scientificName: "Labroides dimidiatus", reference: "https://www.fishbase.se/summary/Labroides-dimidiatus.html" },
  'raccoon-butterflyfish': { build: buildRaccoonButterflyfish, scientificName: "Chaetodon lunula", reference: "https://www.fishbase.se/summary/Chaetodon-lunula.html" },
  'picasso-triggerfish': { build: buildPicassoTriggerfish, scientificName: "Rhinecanthus aculeatus", reference: "https://www.fishbase.se/summary/Rhinecanthus-aculeatus.html" },
  'titan-triggerfish': { build: buildTitanTriggerfish, scientificName: "Balistoides viridescens", reference: "https://www.fishbase.se/summary/Balistoides-viridescens.html" },
  'trumpetfish': { build: buildTrumpetfish, scientificName: "Aulostomus chinensis", reference: "https://www.fishbase.se/summary/Aulostomus-chinensis.html" },
  'longnose-hawkfish': { build: buildLongnoseHawkfish, scientificName: "Oxycirrhites typus", reference: "https://www.fishbase.se/summary/Oxycirrhites-typus.html" },
  'pygmy-sweeper': { build: buildPygmySweeper, scientificName: "Parapriacanthus ransonneti", reference: "https://www.fishbase.se/summary/Parapriacanthus-ransonneti.html" },
  'stonefish': { build: buildStonefish, scientificName: "Synanceia verrucosa", reference: "https://www.fishbase.se/summary/Synanceia-verrucosa.html" },
  'leaf-scorpionfish': { build: buildLeafScorpionfish, scientificName: "Taenianotus triacanthus", reference: "https://www.fishbase.se/summary/Taenianotus-triacanthus.html" },
  'giant-frogfish': { build: buildGiantFrogfish, scientificName: "Antennarius commerson", reference: "https://www.fishbase.se/summary/Antennarius-commerson.html" },
  'crocodilefish': { build: buildCrocodilefish, scientificName: "Cymbacephalus beauforti", reference: "https://www.fishbase.se/summary/Cymbacephalus-beauforti.html" },
  'flying-gurnard': { build: buildFlyingGurnard, scientificName: "Dactyloptena orientalis", reference: "https://www.fishbase.se/summary/Dactyloptena-orientalis.html" },
  'munks-devil-ray': { build: buildMunksDevilRay, scientificName: "Mobula munkiana", reference: "https://www.fishbase.se/summary/Mobula-munkiana.html" },
  'marbled-ray': { build: buildMarbledRay, scientificName: "Taeniurops meyeni", reference: "https://www.fishbase.se/summary/Taeniurops-meyeni.html" },
  'giant-guitarfish': { build: buildGiantGuitarfish, scientificName: "Glaucostegus typus", reference: "https://www.fishbase.se/summary/Glaucostegus-typus.html" },
  'marbled-electric-ray': { build: buildMarbledElectricRay, scientificName: "Torpedo marmorata", reference: "https://www.fishbase.se/summary/Torpedo-marmorata.html" },
  'lingcod': { build: buildLingcod, scientificName: "Ophiodon elongatus", reference: "https://www.fishbase.se/summary/Ophiodon-elongatus.html" },
  'mandarinfish': { build: buildMandarinfish, scientificName: "Synchiropus splendidus", reference: "https://www.fishbase.se/summary/Synchiropus-splendidus.html" },
  'yellowhead-jawfish': { build: buildYellowheadJawfish, scientificName: "Opistognathus aurifrons", reference: "https://www.fishbase.se/summary/Opistognathus-aurifrons.html" },
  'yellowfin-tuna': { build: buildYellowfinTuna, scientificName: 'Thunnus albacares', reference: 'https://www.fisheries.noaa.gov/species/pacific-yellowfin-tuna' },
  'dogtooth-tuna': { build: buildDogtoothTuna, scientificName: 'Gymnosarda unicolor', reference: 'https://www.fishbase.se/summary/Gymnosarda-unicolor.html' },
  'ribbon-eel': { build: buildRibbonEel, scientificName: 'Rhinomuraena quaesita', reference: 'https://www.fishbase.se/summary/Rhinomuraena-quaesita.html' },
  'garden-eel': { build: buildGardenEel, scientificName: 'Heteroconger hassi', reference: 'https://www.fishbase.se/summary/Heteroconger-hassi.html' },
  'common-seahorse': { build: buildCommonSeahorse, scientificName: 'Hippocampus kuda', reference: 'https://www.fishbase.se/summary/Hippocampus-kuda.html' },
  'epaulette-shark': { build: buildEpauletteShark, scientificName: 'Hemiscyllium ocellatum', reference: 'https://www.fishbase.se/summary/Hemiscyllium-ocellatum.html' },
  'brownbanded-bamboo-shark': { build: buildBrownbandedBambooShark, scientificName: 'Chiloscyllium punctatum', reference: 'https://www.fishbase.se/summary/Chiloscyllium-punctatum.html' },
  'bowmouth-guitarfish': { build: buildBowmouthGuitarfish, scientificName: 'Rhina ancylostomus', reference: 'https://www.fishbase.se/summary/Rhina-ancylostomus.html' },
  'giant-grouper': { build: buildGiantGrouper, scientificName: 'Epinephelus lanceolatus', reference: 'https://www.fishbase.se/summary/Epinephelus-lanceolatus.html' },
  'potato-cod': { build: buildPotatoCod, scientificName: 'Epinephelus tukula', reference: 'https://www.fishbase.se/summary/Epinephelus-tukula.html' },
  'chevron-barracuda': { build: buildChevronBarracuda, scientificName: 'Sphyraena qenie', reference: 'https://www.fishbase.se/summary/Sphyraena-qenie.html' },
  'circular-batfish': { build: buildCircularBatfish, scientificName: 'Platax orbicularis', reference: 'https://www.fishbase.se/summary/Platax-orbicularis.html' },
  'green-moray': { build: buildGreenMoray, scientificName: 'Gymnothorax funebris', reference: 'https://www.fishbase.se/summary/Gymnothorax-funebris.html' },
  'wolf-eel': { build: buildWolfEel, scientificName: 'Anarrhichthys ocellatus', reference: 'https://www.fishbase.se/summary/Anarrhichthys-ocellatus.html' },
  'banded-sea-krait': { build: buildBandedSeaKrait, scientificName: 'Laticauda colubrina', reference: 'https://reptile-database.reptarium.cz/species?genus=Laticauda&species=colubrina' },
  'goliath-grouper': { build: buildGoliathGrouper, scientificName: 'Epinephelus itajara', reference: 'https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/epinephelus-itajara/' },
  'bull-shark': { build: buildBullShark, scientificName: 'Carcharhinus leucas', reference: 'https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/carcharhinus-leucas/' },
  'bull-ray': { build: buildBullRay, scientificName: 'Aetomylaeus bovinus', reference: 'https://www.fishbase.se/summary/Aetomylaeus-bovinus.html' },
  'cownose-ray': { build: buildCownoseRay, scientificName: 'Rhinoptera bonasus', reference: 'https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/rhinoptera-bonasus/' },
};

async function main() {
  const only = process.argv.find((arg) => arg.startsWith('--only='))?.slice(7).split(',');
  const manifestPath = `${OUT}species-manifest.json`;
  const made: Record<string, unknown> = {};
  for (const [model, species] of Object.entries(SPECIES) as [SwimRigModel, NonNullable<typeof SPECIES[SwimRigModel]>][]) {
    if (only && !only.includes(model)) continue;
    const { mesh, bones } = species.build();
    // Its skin's picture, kept beside until slim-marine.mjs puts it into the model.
    const { info, bytes: skin } = mesh.finish().sheet.finish();
    mkdirSync(SKINS, { recursive: true });
    writeFileSync(`${SKINS}${model}.json`, JSON.stringify(info));
    writeFileSync(`${SKINS}${model}.skin`, skin);
    const { group, bones: rigBones } = assemble(model, mesh, bones);
    const clip = bakeSwim(model, rigBones);
    const glb = await exportGlb(group, clip);
    writeFileSync(`${OUT}${model}.glb`, Buffer.from(glb));
    const size = group.children.find((child) => child.type === 'SkinnedMesh');
    console.log(`${model}: ${mesh.vertexCount} vertices, ${mesh.triangleCount} triangles, ${rigBones.size} bones, ${glb.byteLength} bytes, skin ${info.width}x${info.height} ${skin.length} bytes, ${clip.duration.toFixed(2)}s loop${size ? '' : ' (no skinned mesh!)'}`);
    made[model] = {
      status: 'stylized-draft', version: 2, bytes: glb.byteLength, triangles: mesh.triangleCount,
      source: 'Original procedural geometry and rig', bones: [...rigBones.keys()].length,
      clip: 'Swim', loopSeconds: Number(clip.duration.toFixed(3)), scientificName: species.scientificName, reference: species.reference,
      humanReview: 'pending', material: 'painted skin (src/lib/marine-skin.ts)', generator: 'scripts/art/build-species.ts',
      animation: 'procedural at runtime (src/lib/marine-rigs.ts); Swim clip is the same rig baked at cruising effort',
    };
  }
  // (read again only now, so that builds of other species running at the same time keep their entries)
  writeFileSync(manifestPath, `${JSON.stringify({ ...JSON.parse(readFileSync(manifestPath, 'utf8')), ...made }, null, 2)}\n`);
}

main().catch((error) => { console.error(error); process.exit(1); });
