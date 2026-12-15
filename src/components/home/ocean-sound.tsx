import { useEffect } from 'react';
import type { Habitat } from '@/lib/home';

// Only one player is mounted, and only while the diver has opted in and Explorer is visible.
const tracks = {
  island: require('@/assets/audio/island.mp3'), kelp: require('@/assets/audio/kelp.mp3'),
  mangrove: require('@/assets/audio/mangrove.mp3'), volcanic: require('@/assets/audio/volcanic.mp3'),
  wreck: require('@/assets/audio/wreck.mp3'),
};

export default function OceanSound({ habitat }: { habitat: Habitat }) {
  const track = habitat === 'lagoon' || habitat === 'cove' ? tracks.island : tracks[habitat];
  useEffect(() => {
    // Keep the native module out of startup and start playback during the user's tap on web.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { createAudioPlayer } = require('expo-audio') as typeof import('expo-audio');
    const player = createAudioPlayer(track);
    player.loop = true;
    player.volume = .38;
    player.play();
    return () => player.remove();
  }, [track]);
  return null;
}
