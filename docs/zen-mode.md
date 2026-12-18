# Zen Mode

In Explorer, choose an island and open **Ocean settings → Start Zen Mode**. The button names the island and indicates that sound will start. Zen Mode keeps the screen awake while playing. Tap the water to bring back the controls, then pause, mute or exit. Exiting restores the regular Explorer sound setting.

The camera stays near the chosen island. When two compatible swimmers naturally come close, they can swim alongside one another or separate in depth as they pass. The camera eases toward them, lingers for a few seconds and drifts back. Meetings depend on which residents are swimming. Reduce Motion and the existing ocean animation preference still apply.

## Underwater pursuits

Explorer and Zen Mode share the same hunts. Zen gently follows the action on
the chosen island. In regular Explorer the camera stays under your control.

- At the Kelp Forest, great whites and orcas can rush a nearby harbor seal or
  California sea lion. The two swimmers separate in depth as the prey escapes.
- At the Coral Reef, dolphins sweep in from one side of the baitfish and
  sailfish charge directly at them. The shoal splits and gathers again.
  A blue marlin can also visit from deeper water when there is room to pass.
  It is scenery and never adds a sighting to the dive log.

Pursuits depend on the swimmers present and the space between them. Only one
pursuit runs per island at a time. No resident is lost. Tapping a participant
gives its individual encounter priority.

## Sound credits

All five island mixes use [Oceanwavescrushing by Luftrum](https://commons.wikimedia.org/wiki/File:Oceanwavescrushing.ogg) and [Water on Rocks by Dsw4](https://commons.wikimedia.org/wiki/File:Water_on_Rocks.ogg), both licensed under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). ScubaGo uses excerpts, changes playback speed, filters short splashes, layers the recordings and crossfades the loop boundaries.

The [U.S. National Park Service Sound Gallery](https://www.nps.gov/subjects/sound/gallery.htm) makes these recordings available in the public domain. All three recordings are credited to NPS in the source listings.

| Recording | Location |
| --- | --- |
| [Ocean](https://www.nps.gov/subjects/sound/sounds-ocean.htm) | Olympic National Park, Washington |
| [Humpback whale](https://www.nps.gov/subjects/sound/sounds-humpback-whale.htm) | Glacier Bay National Park and Preserve, Alaska |
| [Killer whales](https://www.nps.gov/subjects/sound/sounds-orca.htm) | Glacier Bay National Park and Preserve, Alaska |

Explorer plays the chosen island's stereo recording. Zen adds a 127-second swell at the reef and mangroves or a 157-second deep layer with a distant humpback and orca elsewhere. The different lengths vary the combined texture. Wildlife calls play independently of on-screen encounters. All audio ships with the app for offline playback.

| Island | Length | Sound |
| --- | --- | --- |
| Coral Reef | 83 s | Bright foam and waves receding over stones |
| Kelp Forest | 89 s | Low rolling water with a distant humpback |
| Volcanic Pinnacle | 97 s | Heavy breakers and a long return |
| Mangroves | 101 s | Sheltered water with less treble |
| Shipwreck | 107 s | Slow, muffled swells |

## Rebuilding the tracks

Run `python3 scripts/bake-zen.py` from the repository root with NumPy, SciPy, curl and FFmpeg installed. The script downloads the originals into a temporary directory and checks their SHA-256 hashes before writing the seven MP3s in `assets/audio`. To reuse the downloads, pass an existing cache directory as the first argument. The original `node scripts/bake-ambience.mjs` command also runs this script.

## Device checks

Test with sound on and the phone unplugged. Leave Zen running through both loop boundaries, then lock the phone and switch apps. Verify the ocean and sound pause together and return in place. Repeat while muted and while manually paused. Check that exiting releases the screen wake lock, restores gestures and leaves only the regular Explorer audio if it was enabled.
