---
authority: descriptive
last-verified: 2026-12-06
---

# Alg notation

All alg parsing is [cubing.js](https://js.cubing.net/cubing/alg/). The app adds no syntax except the tree generator's `;` and `U_branch` ([tree generator](tree_generator.md)). Edge labels keep what the user typed. Node labels are expanded to plain moves and simplified by `combineAlgs` in [useAlg.ts](../src/composables/useAlg.ts).

## Verified forms

Each row was run through `combineAlgs` and its cube state checked against the original.

| Notation | Example | Node label |
|---|---|---|
| Repeat a group | `(R U)3` | `R U R U R U` |
| Invert a group | `(R U R' U')'` | `U R U' R'` |
| Repeat + invert | `(R U)2'` | `U' R' U' R'` |
| Commutator | `[R, U]` | `R U R' U'` |
| Repeated commutator | `[R, U]3` | expanded ×3 |
| Conjugate | `[R: U]` | `R U R'` |
| Nested | `[F: [R, U]]` | `F R U R' U' F'` |
| Slices | `M2 U M U2 M' U M2` | unchanged (`E`, `S` also work) |
| Wide | `r U R' U'`, `Rw` | `Rw` → `r` |
| Numbered inner slice | `2R U 2R'` | `M' U M` |
| Rotations | `x R2 D2`, `y U y'` | `y U y'` → `U` |
| Comment | `R U R' // sexy` | comment dropped |

## Simplification rules

`combineAlgs` uses cubing.js's 3x3 simplify options: turns wrap mod 4 (`R2 R` → `R'`, `U2 U2` → empty), and moves cancel through the opposite face (`R L R'` → `L`).

## Catches

- In the tree generator, `;` must be the last character on the line. `R U R'; // note` is not terminal; write `R U R' // note;`.
- Expanding to plain moves loses the structure. A node label never shows that it came from `[R, U]`.

## Shorthand discovery (planned)

Goal: take a plain-move alg and find a compact bracket form that exposes its structure, to spot patterns across algs. Session brief: [handoff](handoffs/alg_shorthand_discovery.md). Rewrites are checked with [verify-alg.mjs](../scripts/verify-alg.mjs).

Existing pieces to build on, all in [useAlg.ts](../src/composables/useAlg.ts):
- `detectSetupMoves`: finds `X ... X'` wrapping, i.e. the setup half of a conjugate `[X: ...]`.
- `invertAlg`, `mirrorAlg`: inverse and mirror variants for matching algs that are related by symmetry.
- `isConfluent`: checks that a proposed rewrite reaches the same cube state (with optional AUF), which can validate any shorthand.
