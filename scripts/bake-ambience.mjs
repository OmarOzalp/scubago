/** Original mono shoreline loops. Run with node scripts/bake-ambience.mjs and ffmpeg. */
import { execFileSync } from 'node:child_process';

const rate = 24000, length = 24, tau = Math.PI * 2;
for (const [index, habitat] of ['island', 'kelp', 'volcanic', 'mangrove', 'wreck'].entries()) {
  let seed = 203 + index;
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const pcm = new Float32Array(rate * length);
  const lowpass = (hz) => {
    const a = 1 - Math.exp(-tau * hz / rate);
    let y = 0;
    return (x) => y += (x - y) * a;
  };
  const air = lowpass(4500), wash = lowpass(950), swell = lowpass(180), sub = lowpass(52);
  // Overlapping waves wash in quickly and trail away slowly. A different break on each coast.
  const [breaks, bass, spray] = [[5, .54, .11], [4, 1.1, .07], [6, 1.55, .14], [7, .35, .045], [5, .75, .08]][index];
  for (let i = 0; i < pcm.length; i++) {
    const t = i / pcm.length, white = 2 * rand() - 1;
    const phase = tau * t * breaks + .65 * Math.sin(tau * t * 2);
    const tide = .5 + .5 * Math.sin(phase);
    const foam = (.5 + .5 * Math.sin(phase - .82)) ** 2 * (.8 + .2 * Math.sin(tau * t * 19));
    const wind = .5 + .4 * Math.sin(tau * t * 3);
    pcm[i] = (sub(white) * bass + swell(white) * .39) * (.43 + tide) +
      wash(white) * (.06 + .26 * tide) + air(white) * spray * (.22 + foam + .14 * wind);
  }
  const call = (start, duration, freq, sweep, vibrato, amount) => {
    for (let i = 0; i < duration * rate; i++) {
      const t = i / rate, u = t / duration;
      const phase = tau * (freq * t + sweep * u * t / 2) + vibrato * Math.sin(32 * t);
      pcm[Math.round(start * rate) + i] += amount * Math.sin(Math.PI * u) ** 2 * (Math.sin(phase) + .22 * Math.sin(2 * phase));
    }
  };
  // Air escaping the wreck and reef, distant birds in the mangroves, the creak of a timber.
  if (index === 0 || index === 4) for (let i = 0; i < 34; i++)
    call(1 + 6 * (i % 4) + rand() * 1.4, .038 + .05 * rand(), 340 + rand() * 670, 420, 0, .026);
  if (index === 3) for (const t of [2, 9.3, 18]) {
    call(t, .24, 1820, 800, 2, .023);
    call(t + .33, .28, 2260, -650, 3, .018);
  }
  if (index === 4) for (const t of [4, 15.4]) call(t, .84, 144, 36, 1.2, .042);
  for (let i = 0; i < pcm.length; i++) pcm[i] *= Math.min(1, i / 800, (pcm.length - 1 - i) / 800);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(rate), '-ac', '1', '-i', '-', '-b:a', '40k', 'assets/audio/' + habitat + '.mp3'], { input: pcm });
}
