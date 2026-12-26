// Stops the number of hard-coded colours from growing (project rule: use the
// theme tokens in files you touch). No mass restyle: the baseline is what each
// app has today.
//   node scripts/hex-colours.mjs          fail if any app has more than its baseline
//   node scripts/hex-colours.mjs --write  record the current counts (lower them as you clean up)
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const baselineFile = new URL('hex-colours.baseline.json', import.meta.url);
const root = new URL('..', import.meta.url).pathname;
const colour = /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![0-9a-zA-Z_-])/g;
// Where colours are meant to be written down, and files that are not app UI.
const skip = /(^|\/)(theme|__tests__|tests?)\/|\.(test|selfcheck)\.|[Tt]okens?\.[jt]s$|tailwind\.config\./;

export function countColours(source) {
  return source.match(colour)?.length ?? 0;
}

export function overBaseline(counts, baseline) {
  return Object.entries(counts).filter(([app, n]) => n > (baseline[app] ?? 0))
    .map(([app, n]) => `${app}: ${n} hard-coded colours, limit ${baseline[app] ?? 0}. Use the theme tokens for the new ones.`);
}

function count() {
  const files = execFileSync('git', ['ls-files', '-z', '--', 'apps/*.ts', 'apps/*.tsx', 'apps/*.js', 'apps/*.jsx', 'apps/*.css'], { cwd: root, encoding: 'utf8' })
    .split('\0').filter((file) => file && !skip.test(file));
  const counts = {};
  for (const file of files) {
    const app = file.split('/')[1];
    counts[app] = (counts[app] ?? 0) + countColours(readFileSync(root + file, 'utf8'));
  }
  return counts;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const counts = count();
  if (process.argv.includes('--write')) {
    writeFileSync(baselineFile, `${JSON.stringify(counts, null, 2)}\n`);
    console.log(counts);
  } else {
    const problems = overBaseline(counts, JSON.parse(readFileSync(baselineFile, 'utf8')));
    if (problems.length) { console.error(problems.join('\n')); process.exitCode = 1; }
    else console.log('No new hard-coded colours.');
  }
}
