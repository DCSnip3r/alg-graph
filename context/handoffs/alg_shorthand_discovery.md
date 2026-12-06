---
authority: prescriptive
---

# Handoff: alg shorthand discovery

## Goal

Rewrite plain-move 3x3 algs in cubing.js bracket notation (commutators, conjugates, repeats) so their structure shows, then compare across algs to find patterns that recur. The user supplies the algs. The output is a set of verified rewrites and observations, written up for the user. App code changes are out of scope unless the user asks.

Read [alg notation](../alg_notation.md) first for the syntax that works and how the app simplifies algs.

## Verifying

Every rewrite must be checked before it is reported:

```
node scripts/verify-alg.mjs "<original>" "<candidate>" ["<candidate>" ...]
```

[verify-alg.mjs](../../scripts/verify-alg.mjs) compares cube states. It prints `match`, `NO MATCH` or `PARSE ERROR` per candidate, plus the written move count and the expanded, simplified form. Many candidates can go in one call. A decomposition must be an exact match, so don't pass `--auf`.

Don't reason about cube state mentally. A rewrite is only correct if the script says so.

## Approach

The main technique is inserting moves that cancel. Add `U U'` (or split `U2` into `U U`) somewhere in the alg, then look for commutators and conjugates in the longer sequence. The inserted moves cancel when the parts are written back to back. Example, Sune:

```
R U R' U R U2 R'
R U R' (U' U2) R U2 R'      the middle U rewritten as U' U2
[R, U] [U2, R]              = R U R' U'  U2 R U2 R'
```

`[R, U]` ends in `U'` and `[U2, R]` starts with `U2`; they combine back to the original `U`. Verified: 4 written moves for a 7-move alg.

Other things to try:

1. Literal shapes already in the move string: `X ... X'` wrappers (conjugates), `A B A' B'` (commutators), repeated blocks.
2. Inverses and mirrors. `invertAlg` and `mirrorAlg` in [useAlg.ts](../../src/composables/useAlg.ts) define what the app means by those.
3. Known published decompositions (sexy move, sledgehammer), verified like anything else.
4. After a few algs, compare: which setups, inner commutators, or repeated blocks show up in more than one?

## Report

Per alg: verified rewrites with their written move count and one line each on the structure it shows. Shorter is generally better, but there's no hard rule; a longer form that shows clearer structure is worth including. Near-misses (off by one move) are worth listing, labelled as near-misses. End with the cross-alg patterns.
