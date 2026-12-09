---
authority: descriptive
last-verified: 2026-12-08
---

# 3D view

"Render in 3D" copies the 2D graph into [graphDataStore.ts](../src/stores/graphDataStore.ts) and routes to `/3d` ([AlgGraph.vue](../src/components/AlgGraph.vue) → [ForceGraph3D.vue](../src/components/ForceGraph3D.vue)). The route is lazy-loaded, so the 3D/VR libraries (~3 MB) load only when it opens. Keep them out of anything the 2D editor imports. The store is not persisted, so a refresh on `/3d` shows an empty graph.

## Pieces

- [graphConverter.ts](../src/utils/graphConverter.ts): Vue Flow nodes/edges → `{ nodes, links }` for the force graph.
- [twisty3DNodeFactory.ts](../src/utils/twisty3DNodeFactory.ts): makes one hidden `TwistyPlayer` per alg, pulls its three.js object via `experimentalCurrentThreeJSPuzzleObject()`, and caches it. `nodeThreeObject` must be synchronous, so everything is preloaded before the graph mounts.
- [ForceGraph3D.vue](../src/components/ForceGraph3D.vue): renders `VueForceGraph3D`, billboards every cube toward the camera each frame, Shift+drag applies a shared extra rotation (stored in display settings). Links, arrows and collapsed-node spheres are drawn at opacity 1 (three-forcegraph defaults to 0.2 for links and 0.75 for nodes). Arrows are 7 long, so their cone radius (a quarter of the length, 1.75) is wider than the line radius of 1, as in `/vr`.
- **Saved layout.** "Save layout" (a DOM button in `/3d`, in-world in `/vr`) writes each node's layout position to `node.data.pos3d` on the handoff store's nodes (`saveLayout`). The 2D editor takes that snapshot back on return, and its save/export keep node data, so the layout persists once the graph is saved in 2D. [graphConverter.ts](../src/utils/graphConverter.ts) seeds `x/y/z` from `pos3d`, so the simulation starts from the saved shape and relaxes from there; nothing is pinned. Nodes with no saved position (added later) get d3's default placement. Both views build their graph data once, so saving doesn't rebuild or reheat the graph. Positions are in layout units, which `/3d` and `/vr` share.

## XR route (`/vr`)

"Render in VR" does the same handoff and routes to `/vr` ([ForceGraphVR.vue](../src/components/ForceGraphVR.vue)): plain three.js 0.181 with WebXR, using [three-forcegraph](https://github.com/vasturiano/three-forcegraph) for the layout. Built from the [VR route handoff](handoffs/vr_route.md). Not yet tested on a headset.

- **Why not A-Frame.** The first version used `VueForceGraphVR` (3d-force-graph-vr, A-Frame 1.7). A-Frame renders with its own three.js fork (`super-three` 0.173) and `Entity.setObject3D` checks `instanceof THREE.Object3D` against it. Under pnpm, `three-forcegraph` resolves to three 0.181, so the whole graph object was rejected and nothing rendered. three's own renderer only checks flags like `isMesh`, which is why mixed copies work in `/3d` and here (cubing.js uses three 0.170; the app uses 0.181).
- **Modes.** The page shows "Enter AR (passthrough)" and "Enter VR" only when `navigator.xr.isSessionSupported` reports them. AR sets `scene.background = null` on an `alpha: true` renderer, so the room shows through. No WebXR: an orbit-controls preview from the user's starting head position. The session `end` event routes back to `/`.
- **Scale.** Cubes are life-size: 55 mm. A cubing.js 3x3 is 3 units across, the layout scales it ×`CUBE_SCALE`, and the graph scale follows from those two. The graph is as big as the layout makes it (Double Sune ≈ 1.3 m) and is placed in the `local` reference space with its near side 0.5 m in front of the starting head position. Raise `CUBE_SCALE` to shorten links relative to cubes.
- **Cubes are baked.** A cubing.js cube is ~134 meshes with 13 materials, which made ~11k draw calls for Double Sune and visible judder on the Aura. [bakeCube.ts](../src/utils/bakeCube.ts) merges each one into a single vertex-coloured mesh (hint stickers dropped, core opaque black), so the frame is ~290 draw calls; the hidden TwistyPlayers are then freed. cubing.js only moves pieces into the alg's state (and applies the `x2` setup) when its player renders, so `bakeAllCubes` re-bakes each frame pair until the geometry stops changing. Baking right after preload gives solved, unrotated cubes.
- **Links.** Opacity 1 (three-forcegraph defaults to 0.2). Its arrow cone radius is a quarter of the arrow length, so the arrow is 7 units long against a line radius of 1. Cube nodes get a `nodeVal` that puts arrowheads just outside the cube face.
- **Labels.** Hovering a cube or edge shows a canvas sprite with the alg (node name or edge algorithm). In XR the ray comes from controller or hand target rays (`tracked-pointer`, `transient-pointer`, `screen`); with no pointer connected it uses gaze from the headset. On desktop it follows the mouse.
- **Manipulation.** Select (trigger or pinch) on a cube drags it: the node is pinned to the ray at its grab distance with the simulation at alpha target 0.3, then released, as in 3d-force-graph. Select anywhere else grabs the graph: it moves with the hand and turns about its centre with the hand's twist. Selects are handled on the next frame, since transient pointers have no pose before the pinch. Desktop preview: mouse-drag a cube; drag elsewhere orbits.
- **Collapsed nodes** are opaque spheres built in `nodeThreeObject` (colour of the one incoming link, else white). three-forcegraph's own spheres are always transparent, which read poorly over passthrough.
- **In-world buttons.** While presenting, a row of plane buttons sits below and in front of the start position, tilted toward the user (`makeButtonBar`). DOM buttons don't show in an immersive session, so they are in-scene and picked by ray before the graph. Each button's `userData.action` runs on select. This row is the start of a fuller AR action panel.
  - **Reset cube orientation** sets every cube's world rotation back to identity (its load orientation), undoing the turn the graph grab gave them.
  - **Save layout** saves node positions (see Saved layout above) and shows "✓ Layout saved" for 2 s.
  - **✕** (round, red, at the right end) ends the XR session, which routes back to the 2D editor.
- Cubes are not billboarded; they stay fixed in space. Everything per-frame runs in `renderer.setAnimationLoop`, because `window.requestAnimationFrame` does not fire during a WebXR session. In dev builds `window.__xrView` exposes `{ graph, renderer, camera }` for headless checks.
