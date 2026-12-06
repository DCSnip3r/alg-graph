---
authority: prescriptive
---

# Handoff: VR route

## Goal

View a graph in VR on the user's XREAL Aura through its browser. Same flow as the existing 3D view: build or load a graph in the 2D editor, click a button, and the graph opens in an immersive view.

Read [3D view](../view_3d.md) first. The VR view reuses its data handoff and cube objects.

## Decisions

- New lazy-loaded `/vr` route next to `/3d` in [router/index.ts](../../src/router/index.ts). Leave the `/3d` view as it is.
- Use `VueForceGraphVR` from the installed `vue-force-graph` (wraps 3d-force-graph-vr / A-Frame) before considering other XR libraries.
- The graph arrives through [graphDataStore.ts](../../src/stores/graphDataStore.ts), same as `/3d`. Both the 2D editor and the VR view run in the headset's browser. Graph persistence across devices or reloads is out of scope.
- Test with the bundled example graphs.
- Testing happens on the live GitHub Pages site, which deploys on every push to `main`. Work on a branch, and ask the user before merging to `main`.

## Where to hook in

- Button: next to "Render in 3D" in [DisplayAndLayoutSubmenu.vue](../../src/components/submenus/DisplayAndLayoutSubmenu.vue). Its event goes up through [MenuOverlay.vue](../../src/components/MenuOverlay.vue) to `handleRender3D` in [AlgGraph.vue](../../src/components/AlgGraph.vue), which fills the store and routes. Mirror that for VR.
- Data: `convertToForceGraphData` in [graphConverter.ts](../../src/utils/graphConverter.ts).
- Cubes: `preloadTwisty3DNodes` / `getTwisty3DNode` in [twisty3DNodeFactory.ts](../../src/utils/twisty3DNodeFactory.ts). [ForceGraph3D.vue](../../src/components/ForceGraph3D.vue) shows the preload-then-render order.
- Use styles from the theme variables in [style.css](../../src/style.css).

## Risks, in the order to test them

1. **Two copies of three.js.** A-Frame 1.7.1 bundles its own fork (`super-three` 0.173.5). The app and cubing.js use three 0.181. The cube objects come from the 0.181 copy and would be added to an A-Frame scene built on the other copy. They may fail to render or throw. Wire up the route and button first, then the user opens an example graph to see whether cubes render. If they don't, options include building plain three meshes in A-Frame's copy from the cube state, or rendering cubes to textures.
2. **Hidden players own the cubes.** Each cube object belongs to an offscreen `TwistyPlayer`. Moving the object into the VR scene may break the player or the object.
3. **Desktop-only behavior.** The 3D view turns every cube toward the camera each frame and supports Shift+drag rotation. In VR the headset controls the camera. Decide what, if anything, carries over.
4. **Bundle size.** The VR libraries are large. Keep them behind the lazy route so the 2D editor doesn't load them.

## Done when

On the Aura, an example graph opens from the 2D editor into an immersive view with cube nodes and labeled edges, and leaving VR returns to the editor. Update [view_3d.md](../view_3d.md) (or split out a VR node) with what was learned.
