---
authority: descriptive
last-verified: 2026-12-06
---

# Graph model

Nodes and edges are plain Vue Flow objects. There is no separate domain model; the shape lives in `node.data` / `edge.data`.

## Invariants

- A node's accumulated alg is derived from its parent's accumulated alg + the incoming edge's raw alg via `combineAlgs` in [useAlg.ts](../src/composables/useAlg.ts). Every place that joins algs goes through it. It expands bracket notation to plain moves and simplifies with 3x3 rules (`R2 R` → `R'`, `R L R'` → `L`), so accumulated algs never contain brackets. Edge labels keep whatever the user typed.
- Editing an edge recomputes the target ([useEdgeManagement.ts](../src/composables/useEdgeManagement.ts)).
- Confluence edges (`type: 'confluence'`) never propagate and are not editable.
- After a node's alg changes, [useNodeConfluence.ts](../src/composables/useNodeConfluence.ts) `checkAndRepositionNode` compares it against every other node. Depending on [display settings](../src/stores/displaySettingsStore.ts) it repositions, adds a confluence edge, and/or deletes the duplicate node.
- Confluence metadata: the AUF variant found goes on `edge.data.aufVariant`, and the target node aggregates inbound hits in `data.confluenceInbound = { count, variants[] }` (drives the ∞ badge).
- State comparison is `isConfluent` in [useAlg.ts](../src/composables/useAlg.ts) (kpuzzle pattern equality, optionally across 16 U-adjustment sandwiches).

## Entry points

| Need | Where |
|---|---|
| Node ids, collapse/expand, reset | [useNodeManagement.ts](../src/composables/useNodeManagement.ts) |
| Drop an alg chip onto canvas | [useDragAndDrop.ts](../src/composables/useDragAndDrop.ts) |
| Alg transforms (mirror, invert, setup detection) | [useAlg.ts](../src/composables/useAlg.ts) |
| Save/load/import/export | [useGraphPersistence.ts](../src/composables/useGraphPersistence.ts) → [savedGraphsStore.ts](../src/stores/savedGraphsStore.ts) |
| Example graphs | [src/assets/graphs/](../src/assets/graphs/), loaded by `import.meta.glob` |
| Node / edge rendering | [TwistyNode.vue](../src/components/TwistyNode.vue), [SpecialEdge.vue](../src/components/SpecialEdge.vue), [ConfluenceEdge.vue](../src/components/ConfluenceEdge.vue) |

Saved graphs depend on `node.data` field names. Renaming a field breaks existing localStorage graphs and the example JSONs.
