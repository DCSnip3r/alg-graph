---
authority: prescriptive
---

# Handoff: alg playback on a cube

**Status (2026-12-09):** built with timestamp-driven playback. Trigger, as the user chose after the first try: poking a cube plays it, and a "▶ Play again" button appears under the cube for a few seconds. The fallback, if play-on-poke is a bad idea, is to play only from that button. The first try made a player on demand, which never loads during XR; it now plays the player kept from preload. What was learned is in [view_3d.md](../view_3d.md) under "Alg playback". Still to do: try it on the headset, settle the trigger, and decide on `/3d` playback.

## Goal

In the XR view (`/vr`), the user picks a cube and watches its alg play out on that cube in place, then the cube goes back to its static state. `/3d` playback would be nice too, and is easier (see below).

Read [3D view](../view_3d.md) first, especially "Cubes are baked", "Path highlight" and "In-world buttons".

## Decisions so far

- **Hands only.** No controller support (decided by the user).
- **Trigger: not settled.** Pinch is taken (drag a cube / grab the graph). Poke already selects a node (path highlight; the selected id is `selectedId` in [ForceGraphVR.vue](../../src/components/ForceGraphVR.vue)). The user isn't sure which touch control will be useful or easy. Their idea: a small pokeable control panel that appears when a node is selected, e.g. next to the cube, with "▶ Play". The fallback is a "▶ Play alg" button in the existing in-world panel (`makeButtonBar`), acting on the selected node. Build the simplest working trigger first, so the user can try it on the headset and choose.
- **Play once, then reset** (decided by the user). Play the alg once at the player's default tempo (`tempoScale` 1), hold the solved state for a brief delay (about 1–2 s), then swap the baked cube back. No loop, no step-through, no speed control.
- **Direction: case → solved** (decided by the user). Setup stays anchored at `end`, so the cube starts as the shown case and the alg as written plays it to solved (`x2`). Playback runs from timestamp 0 to the end.
- **Swap, don't animate the baked cube.** Each XR cube is one merged, vertex-coloured mesh ([bakeCube.ts](../../src/utils/bakeCube.ts)) and can't animate. During playback, hide the node's baked mesh and show a live cubing.js puzzle object in its place, then swap back.

## What is known

- **Where cubes come from.** [twisty3DNodeFactory.ts](../../src/utils/twisty3DNodeFactory.ts) makes one hidden `TwistyPlayer` per alg (in a 50 px, opacity 0.01 container: the player must be in the viewport to render) and takes its three.js object from `experimentalCurrentThreeJSPuzzleObject()`. The cache is keyed by alg, not node. `/vr` bakes every cube and then calls `clearTwisty3DCache()`, so no players exist during the session; playback must create one on demand.
- **Player settings.** The factory uses `experimentalSetupAlg: 'x2'` and `experimentalSetupAnchor: 'end'`, the same as the 2D [Twisty.vue](../../src/components/Twisty.vue). Playback must use the same settings so the live cube matches the baked one at the start and the end.
- **Scale and placement.** In `/vr` a cube is the baked mesh at `CUBE_SCALE` inside the node object (`node.__threeObj`), which three-forcegraph positions. The baked geometry is built from the puzzle object at scale 1. A live object added at the same place with `scale = CUBE_SCALE` should line up. Check that its orientation matches too (the reset-orientation button changes the node object's rotation, not the mesh's).
- **The main risk: animation timing in XR.** cubing.js advances its animation from its own scheduler, which uses `window.requestAnimationFrame` (`requestAnimFrame` in cubing's `chunk-ZANKU5L6.js`, v0.53.15). `window.requestAnimationFrame` does not fire during an immersive WebXR session; that's why `/vr` does everything in `renderer.setAnimationLoop`. So `player.play()` will likely not move during XR.
  - Probable fix: don't call `play()`. Each XR frame, set `player.timestamp = elapsed ms` yourself, and pass a callback to `experimentalCurrentThreeJSPuzzleObject(cb)` (it is told when the puzzle needs a re-render). Check whether the pieces update without cubing's scheduler running. Test this first, before building the UI.
  - Other fallbacks if that fails: drive cubing's model state directly, or compute per-move piece rotations ourselves from the kpuzzle.
- **Baking precedent.** cubing.js only moves pieces into the alg's state when its player renders, so `bakeAllCubes` in [ForceGraphVR.vue](../../src/components/ForceGraphVR.vue) waits frames and re-bakes until the geometry stops changing. Expect the same lag when creating a player on demand: wait until the object reflects the start state before swapping it in.
- **`/3d` is easier.** Its cubes already are live cubing.js puzzle objects (not baked), and `requestAnimationFrame` runs on desktop. The catch: the cache shares one object per alg, so animating it affects every node with the same alg, and the cubes are billboarded each frame in `applyRotationToCubes`.

## Open questions for the user

- What the touch control should be (see Trigger above). Try it on the headset before polishing.

## Bootstrapping links

- cubing.js twisty docs: <https://js.cubing.net/cubing/twisty/>
- `TwistyPlayer` types (v0.53.15): [TwizzleLink.d-Bxv5QZmG.d.ts](../../node_modules/.pnpm/cubing@0.53.15/node_modules/cubing/dist/lib/cubing/TwizzleLink.d-Bxv5QZmG.d.ts). `class TwistyPlayer` (~line 1137): `experimentalCurrentThreeJSPuzzleObject`, `jumpToStart`, `jumpToEnd`, `togglePlay`, `play`, `set timestamp` (`TimestampRequest` ~line 269), `tempoScale`. The hashed file name changes with the cubing version; search for `puzzleRenderScheduledCallback`.
- cubing's scheduler: `node_modules/.pnpm/cubing@0.53.15/node_modules/cubing/dist/lib/cubing/chunks/chunk-ZANKU5L6.js`, `requestAnimFrame` (~line 292).
- WebXR in three.js: `renderer.xr.getHand(i)` (joints, `inputState.pinching`) in `node_modules/@types/three/src/renderers/webxr/WebXRController.d.ts`.
- XR view entry points in [ForceGraphVR.vue](../../src/components/ForceGraphVR.vue): `makeButtonBar` (add the button), `toggleSelect` / `applyHighlight` (selection), `nodeThreeObject` (node object shape), the `setAnimationLoop` callback in `buildScene` (per-frame hook).

## Done when

On the headset, poking a cube and pressing "▶ Play alg" plays its alg on that cube in place, and the cube returns to its baked state afterwards. Update [view_3d.md](../view_3d.md) with what was learned about driving cubing.js from the XR loop.
