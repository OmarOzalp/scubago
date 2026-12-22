import type { IslandShape } from '@/lib/island-outline';
import type { LandPalette } from './land-material';

/** What each island's ground is made of. */
export const LAND_PALETTES: Record<IslandShape, LandPalette> = {
  // White coral sand under a green hill, its old reef rock weathered grey.
  reef: { sand: '#FFF3D6', damp: '#DFC698', grass: ['#7BA63F', '#B4CC62'], soil: '#6B5636', rock: ['#A39C8B', '#6E6A60'] },
  // Golden summer grass over dark, cold-coast rock.
  kelp: { sand: '#C9B894', damp: '#8E8472', grass: ['#D2B650', '#8C9C45'], soil: '#7A6446', rock: ['#B0A48E', '#6E675C'] },
  // Black sand and basalt, the older flows greening over.
  volcanic: { sand: '#6E6772', damp: '#423D49', grass: ['#6B9640', '#A0B653'], soil: '#A24E32', rock: ['#8A7772', '#47393B'] },
  // Dark, rich mud and leaf litter, a little pale sand.
  mangrove: { sand: '#E2CE9E', damp: '#8E7A55', grass: ['#5F8F3C', '#8DB04C'], soil: '#4A3A26', rock: ['#8E8672', '#5A5547'] },
  // A bare white sand spit, thin grass along its back.
  wreck: { sand: '#FFF4DC', damp: '#E4CFA4', grass: ['#A9B65C', '#7F9E48'], soil: '#7A6844', rock: ['#B0A690', '#7D7566'] },
};
