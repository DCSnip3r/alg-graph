// Checks candidate rewrites of a 3x3 alg against the original by cube state.
//
//   node scripts/verify-alg.mjs "<original>" "<candidate>" ["<candidate>" ...] [--auf]
//
// --auf also accepts candidates that match after a U-layer adjustment
// before and/or after (same rule as the app's "match if AUF" setting).
// "written" counts move tokens as typed; "expanded" counts moves after
// flattening brackets and simplifying with 3x3 rules (same as combineAlgs).

import { Alg } from 'cubing/alg';
import { cube3x3x3 } from 'cubing/puzzles';

const args = process.argv.slice(2);
const allowAUF = args.includes('--auf');
const [original, ...candidates] = args.filter(a => a !== '--auf');

if (!original || candidates.length === 0) {
  console.error('usage: node scripts/verify-alg.mjs "<original>" "<candidate>" [...] [--auf]');
  process.exit(2);
}

const SIMPLIFY = { cancel: true, puzzleSpecificSimplifyOptions: cube3x3x3.puzzleSpecificSimplifyOptions };
const flatten = alg => new Alg(Array.from(new Alg(alg).experimentalLeafMoves(), m => m.toString()).join(' '));
const expanded = alg => flatten(alg).experimentalSimplify(SIMPLIFY);
const countMoves = alg => Array.from(alg.experimentalLeafMoves()).length;
const writtenMoves = str => (str.replace(/\/\/.*$/, '').match(/\d*[A-Za-z]+\d*'?/g) ?? []).length;

const kpuzzle = await cube3x3x3.kpuzzle();
const stateOf = alg => kpuzzle.defaultPattern().applyAlg(alg);
const target = stateOf(original);
const aufs = allowAUF ? ['', 'U', 'U2', "U'"] : [''];

function match(candidate) {
  for (const pre of aufs) {
    for (const post of aufs) {
      if (stateOf(`${pre} (${candidate}) ${post}`).isIdentical(target)) {
        return pre || post ? `match with AUF: ${pre || '-'} ALG ${post || '-'}` : 'match';
      }
    }
  }
  return 'NO MATCH';
}

const orig = expanded(original);
console.log(`original  ${original}`);
console.log(`          expanded ${countMoves(orig)}: ${orig}\n`);

let failed = 0;
for (const candidate of candidates) {
  let result;
  try {
    new Alg(candidate);
    result = match(candidate);
  } catch (e) {
    result = `PARSE ERROR: ${e.message}`;
  }
  if (result === 'NO MATCH' || result.startsWith('PARSE')) failed++;
  const exp = result.startsWith('PARSE') ? null : expanded(candidate);
  console.log(`${result.padEnd(32)} written ${String(writtenMoves(candidate)).padStart(2)}  ${candidate}`);
  if (exp) console.log(`${''.padEnd(32)} expanded ${countMoves(exp)}: ${exp}`);
}

process.exit(failed ? 1 : 0);
