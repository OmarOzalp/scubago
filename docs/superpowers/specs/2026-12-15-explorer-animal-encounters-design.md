# Animal encounters in Explorer

15 December 2026 · Proposed design for review

## What the diver should see

ScubaGo should be calm enough to leave open for an hour. Tapping a great white should be worth looking up for. The whole shark stays visible with water around it as it dips, accelerates, clears the surface, lands and glides away. The camera settles on the stretch of water where that happens. The diver can take back control at any time.

The owner chose B, natural encounters with variety. Prioritise each species' signature on the first tap, let it swim into position, then vary subsequent encounters. Widen the view, keep the movement distinct and preserve quiet stretches between events. The timings, crop, variants and test targets below are proposals.

## Approaches

- **A. Guarantee a signature on every eligible tap.** Predictable, but repetition would make an animal feel rehearsed. A guarantee would also require waiting indefinitely in some shallow or crowded places.
- **B. Prioritise the signature, then vary the response.** Chosen. Give the animal a short time to position itself. When the main move cannot fit, finish with a smaller behaviour characteristic of that species. The trade-off is that a breach remains possible rather than certain.

## Why the current experience falls short

Explorer sizes a followed swimmer to 45% of the whole screen width. That can fill most of the usable height on a wide display. A tap tests one instant against the rules for a spontaneous move. A failed attempt often produces a turn.

In a diagnostic simulation of 100 isolated first taps per species, the great white began zero breaches and the humpback began two. For the shark, 30 attempts conflicted with dives. In the other 70, all 980 candidate headings failed the clearance check during the initial dip. For the whale, the breath check alone rejected 48 attempts. Frequency alone cannot fix this.

The other baseline counts for signature starts were 10 orca breaches, 14 reef manta loops, 17 oceanic manta loops and 48–52 porpoising passes depending on dolphin species. These are single-swimmer simulations, including for dolphins. They measure what a tap started, not how many moves finished.

## The first five

| Animal | First choice | Later variations and compact response |
| --- | --- | --- |
| Great white | Dip, drive upward, breach and roll into the landing | A shorter rise with the dorsal fin cutting the surface, then a deep glide. In shallows, a strong tail sweep and a low accelerating pass. |
| Humpback | Slow rise to a twisting breach with a broad splash | Tail or flipper slap. In tight water, arch the back and exhale at the surface. |
| Orca | Quick sideways breach | Spyhop. In tight water, a rolling surface pass with a blow. |
| Reef and oceanic mantas | Unfurl the lobes into a feeding loop | Leap where clear, or bank with a pronounced wing sweep and the lobes open. |
| Bottlenose, spinner and common dolphins | A short sequence of staggered leaps | A single low arc, or a coordinated rise and dive where a leap cannot fit. |

Each compact response must read at normal speed with the card hidden. A plain reversal or a label by itself fails this test. Other species keep today's responses in this pass.

Keep the existing group selection. A tap on any pod member follows the leader. Include the other dolphins in the shot where possible. The lead dolphin must complete its arc and recovery, and only companions with a clear path join in. A lone dolphin can perform the same arc.

## One encounter

1. A direct tap or Follow on a visible swimmer starts following immediately. Give an eligible animal a visible cue within half a second, such as gathering its tail or lifting its head. Keep the camera easing while the animal prepares. Home links, call-ins and passive watching never request a display.
2. Allow up to four seconds of active simulation time to find and steer toward clear water. Begin sooner when possible. The existing run-up counts as the start of the move. At expiry, choose a compact response that fits. A swimmer already leaping, entering, leaving or committed to a dive can finish it without taking a new request.
3. For a great white, first test the original run-up. In shallower water, shape the dip to available depth while matching the current vertical speed and the launch velocity. Test the same curve that will play. For whales and orcas, allow an intentional breath in a clear surface interval. Prevent a second scheduled breath or blow on top of it. Keep the physical checks for bottom, coastline, other animals, full landing and recovery, including the last check before takeoff.
4. Keep one pending request for the selected animal only. A new selection, manual camera control, closing the card, leaving Explorer, backgrounding, disabling motion or losing the animal cancels preparation. A committed move finishes naturally. Repeated taps cannot restart it. No delayed display after resuming. Keep the existing eight-second minimum per animal, timed from the response, and allow only one special move per island at once. Keep the 30-second gap for spontaneous events. User taps may start a move during that gap once the previous move has ended.
5. Remember successful displays by species for this Explorer visit. A compact fallback leaves the signature first in line for the next eligible tap. After a successful signature, prefer another fitting behaviour before repeating it. Count a breach only once it leaves the water. Keep the sighting on the card during preparation. Show a brief, accurate label when the behaviour actually starts, then restore the sighting.

If the last check fails during a run-up, blend that motion into the compact response as the animal levels out. If even the short path is blocked, use a gesture on the current path within the existing body clearance, such as a strong tail beat or a fold of the manta's lobes. No extra wait, snap to a new position or false breach label. A cancelled request leaves no extra gesture queued.

## Framing and atmosphere

Use the visible area between the top controls and the measured animal card, accounting for safe areas, rotation and zoom buttons. For swimmers, aim for a body length of 28% of usable width capped at 55% of available height for ordinary following. For a large move start at 22% of width capped at 40% of height. For example, on a 390-point-wide phone with sufficient height, a great white would span about 109 points during follow and 86 during a breach, down from 176 today. Treat those as starting points, subject to camera limits. Keep fixed reef close-ups and manual zoom available.

Frame the projected body, launch, apex and landing together with space for spray. Reduce the forward lead when necessary. Ease out once during preparation, hold a steady view through the splash, then ease back over about two seconds. Avoid following each vertical bob. If the route cannot be framed, choose a smaller move. On very short screens, compact the card before obscuring the animal. Keep its close and navigation actions accessible.

Leave spontaneous behaviour, ocean audio and the ambient camera unchanged. No new sounds, camera shake, automatic tours or prompts. Preserve pause, Reduce Motion and the existing foreground rules. Zen Mode, an audio redesign and expansion to other species are separate decisions.

## How to judge it

- Replay the diagnostic for each species using level 4, one swimmer, its actual island, Explorer frame and 30 steps per second. For trial j from 0 through 99 use lane j mod 8, seed (j + 0.5) / 100 and tap at 1 + (17j mod 60) seconds. Report all 100 outcomes per species, including busy animals and aborted moves. Track completed moves separately from starts.
- In deliberately clear, deep, idle fixtures, aim for at least 80 completed signatures per 100 first taps per species. For the actual island replay above, propose a minimum of 50 completed signatures per 100 total first taps for each species, including busy trials in the denominator. Also replay with the demo population, keeping the target on show, and aim for at least one in three across the same 100 trials per species. If a habitat misses its target, investigate and report the limiting constraint before expanding the rollout. Never weaken clearance to hit a number.
- Check that an eligible tap in tight water yields a recognisable response within four seconds and repeated taps vary. Test interrupted approaches, lane reuse, multiple animals, pause, reduced motion and backgrounding. Verify the passive simulation stays unchanged without taps.
- Check phone portrait and landscape, tablet and wide web with the card visible. Follow the projected nose, tail, wing tips and breach apex through the whole encounter. Review recordings with labels hidden for readability. Check both graphics modes and compare frame times with the current scene on a phone.

## Implementation boundaries

Use the existing simulation clock, movement and splash systems, pose board and follow spring. Keep preparation work limited to the selected animal and use bounded checks at simulation intervals. The builder can choose the curve, steering samples, easing and exact animation amplitudes. No new engine, network service, persistent user data or per-frame React state is needed.
