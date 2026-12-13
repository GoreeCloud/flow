import { readFileSync, statSync } from 'node:fs';
import { simulate } from '../../orchestration/simulator.mjs';
function readJson(path) {
  const stat = statSync(path);
  if (!stat.isFile() || stat.size > 65536) throw new Error('input must be a regular file of at most 64 KiB');
  const bytes = readFileSync(path);
  if (bytes.length > 65536) throw new Error('input limit');
  return JSON.parse(bytes.toString('utf8'));
}
try {
  if (process.argv.length !== 4) throw new Error('usage: node apps/cli/simulate.mjs WORKFLOW.json EVENT.json');
  console.log(JSON.stringify(simulate(readJson(process.argv[2]),readJson(process.argv[3])),null,2));
} catch {
  console.error('Simulation rejected: invalid input or unsupported workflow.');
  process.exitCode = 1;
}
