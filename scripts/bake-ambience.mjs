// Keep the original audio rebuild command working for both Explorer and Zen Mode.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

execFileSync('python3', [fileURLToPath(new URL('./bake-zen.py', import.meta.url)), ...process.argv.slice(2)], {
  stdio: 'inherit',
});
