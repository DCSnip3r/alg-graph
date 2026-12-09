---
authority: prescriptive
---

# Alg Graph context tree

Vue 3 + Vite app for exploring 3x3 algorithms as a graph. Each node is a cube state reached from Solved, each edge appends an algorithm. Built on [cubing.js](https://js.cubing.net/cubing/) (alg parsing, `twisty-player`, kpuzzle state comparison) and [Vue Flow](https://vueflow.dev/) (2D canvas). Deployed to GitHub Pages from `main` ([deploy.yml](../.github/workflows/deploy.yml), base path `/alg-graph/`).

Run: `pnpm dev`, `pnpm test` (Vitest: composables, plus `ancestorsOf` in graphConverter). `node scripts/verify-alg.mjs` checks alg rewrites by cube state.

## Vocabulary

- **Raw alg**: the alg on an edge, appended when going parent → child.
- **Accumulated alg**: the node's full alg from Solved. Always parent's accumulated alg + raw alg, simplified with cancellation.
- **Confluence**: two accumulated algs that reach the same cube state. With "match if AUF" on, U-layer pre/post adjustments count as the same state.
- **Confluence edge**: dashed, informational edge to an existing confluent node. Never triggers recomputation.
- **Terminal alg**: a tree-generator entry ending in `;`. It gets no children in later levels.
- **U_branch**: tree-generator keyword that builds a U / U' / U2 cluster under each parent.

## Map

- [Graph model | nodes, edges, propagation, confluence](graph_model.md)
- [Alg notation | supported cubing.js syntax, simplification rules, planned shorthand discovery](alg_notation.md)
- [Tree generator | level-based batch node creation and its input syntax](tree_generator.md)
- [3D view | 2D → 3D/XR handoff, cube objects, XR route](view_3d.md)
- [UI and styling | menu structure, where styles live](ui_and_styling.md)
- [Handoffs | briefs for upcoming sessions](handoffs/): [alg shorthand discovery](handoffs/alg_shorthand_discovery.md), [VR route](handoffs/vr_route.md), [alg playback on a cube](handoffs/twisty_playback.md)
- [Open items | refactor candidates and known issues](../open_items.md)

The per-folder READMEs under [src/](../src/) were written by Copilot and are partly stale. Trust code over them.

## Code layout

- [src/components/](../src/components/): Vue SFCs. [AlgGraph.vue](../src/components/AlgGraph.vue) is the 2D orchestrator and wires composables to Vue Flow.
- [src/composables/](../src/composables/): domain logic, injected with Vue Flow callbacks (`addNodes`, `updateNodeData`, ...) by AlgGraph.
- [src/stores/](../src/stores/): Pinia. Display settings, alg presets, saved graphs (localStorage), and the 2D→3D handoff store.
- [src/router/index.ts](../src/router/index.ts): hash router. `/` is the 2D editor, `/3d` the force graph, `/vr` the same graph in WebXR (AR passthrough or VR).
