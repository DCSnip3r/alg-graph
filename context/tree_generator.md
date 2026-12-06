---
authority: descriptive
last-verified: 2026-12-06
---

# Tree generator

Batch-builds children from a chosen root node. The user enters one text field per level; every surviving node at level N gets one child per entry at level N+1.

- UI and input parsing: [TreeGeneratorModal.vue](../src/components/TreeGeneratorModal.vue) (`parsedLevels`, `validateLevel`).
- Generation: [useTreeGenerator.ts](../src/composables/useTreeGenerator.ts) `generateTree`. Called from [AlgGraph.vue](../src/components/AlgGraph.vue), which injects the Vue Flow callbacks.
- Tests: [useTreeGenerator.spec.ts](../tests/composables/useTreeGenerator.spec.ts).

## Input syntax

- One alg per line in each level's textarea (`splitLevel`). Commas are left alone so cubing.js notation like `[R, U]` and `[F: [R, U]]` works. See [alg notation](alg_notation.md) for everything else that works.
- Trailing `;` marks an entry terminal (`parseAlgorithm`).
- `U_branch` (case-insensitive) expands to the U / U' / U2 cluster (`generateUBranchCluster`).
- Each remaining entry must parse as `new Alg(...)`.

Node labels show the expanded, simplified alg (see [graph model](graph_model.md)), so `[R, U]` appears as `R U R' U'` and cancels against neighboring moves.

## Behavior worth knowing

- Generation is sequential with fixed `delay()` sleeps so each node's confluence check settles before the next one. Nodes deleted as duplicates drop out of the next level.
- Child placement is by sibling count (`getDirectionForChild`: 1 → forward, 2 → up/down, 3 → up/forward/down, ...).
- Node labels show the full accumulated alg; the step alg is kept in `data.rawAlgorithm`.
