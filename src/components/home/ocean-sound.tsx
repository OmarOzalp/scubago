import { useEffect, useRef } from 'react';
import type { AudioPlayer, AudioSource } from 'expo-audio';
import type { Habitat } from '@/lib/home';

const tracks = {
  island: require('@/assets/audio/island.mp3'), kelp: require('@/assets/audio/kelp.mp3'),
  mangrove: require('@/assets/audio/mangrove.mp3'), volcanic: require('@/assets/audio/volcanic.mp3'),
  wreck: require('@/assets/audio/wreck.mp3'),
};
const passage = require('@/assets/audio/zen-deep.mp3');
const swell = require('@/assets/audio/zen-shore.mp3');

// A pause holds the current position. Only changing the source or leaving the
// scene releases a player, so the first wave doesn't repeat on every resume.
function Loop({ source, volume, playing }: { source: AudioSource; volume: number; playing: boolean }) {
  const current = useRef<AudioPlayer | null>(null);
  useEffect(() => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- load the native module only after opt-in
    const { createAudioPlayer } = require('expo-audio') as typeof import('expo-audio');
    const player = createAudioPlayer(source);
    player.loop = true;
    current.current = player;
    return () => { player.remove(); current.current = null; };
  }, [source]);
  useEffect(() => {
    const player = current.current;
    if (!player) return;
    player.volume = volume;
    if (playing) player.play();
    else player.pause();
  }, [playing, source, volume]);
  return null;
}

export default function OceanSound({ habitat, zen = false, playing = true }: {
  habitat: Habitat; zen?: boolean; playing?: boolean;
}) {
  const track = habitat === 'lagoon' || habitat === 'cove' ? tracks.island : tracks[habitat];
  const offshore = habitat === 'kelp' || habitat === 'wreck' || habitat === 'volcanic';
  return <>
    <Loop source={track} playing={playing} volume={.38} />
    {zen && <Loop source={offshore ? passage : swell} playing={playing}
      volume={habitat === 'mangrove' ? .105 : habitat === 'volcanic' ? .15 : .21} />}
  </>;
}
