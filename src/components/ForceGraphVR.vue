<template>
  <div ref="containerRef" class="force-graph-vr-container">
    <div class="controls-panel">
      <button class="close-button" @click="goBack" title="Return to 2D Editor">
        ✕ Close XR View
      </button>
      <button v-if="arSupported" class="xr-button" :disabled="isLoading" @click="enterXR('immersive-ar')">
        Enter AR (passthrough)
      </button>
      <button v-if="vrSupported" class="xr-button" :disabled="isLoading" @click="enterXR('immersive-vr')">
        Enter VR
      </button>
      <label class="control-select" title="Edges from a node back to its parent, e.g. a confluence edge from a node that undoes its parent's alg">
        Backward edges
        <select v-model="displaySettings.backwardEdges">
          <option v-for="(text, mode) in BACKWARD_EDGE_LABELS" :key="mode" :value="mode">{{ text }}</option>
        </select>
      </label>
      <div class="hint-text">
        <template v-if="!arSupported && !vrSupported">
          This browser has no immersive WebXR support. Drag a cube to move it; drag elsewhere to orbit. Click a cube to highlight every path to it; click it again or click empty space to clear. Selecting a cube shows "▶ Play alg" under it, which plays its alg on it.
        </template>
        <template v-else>
          Point at a cube or an edge (or look straight at it) to see its alg. Pinch or trigger on a cube to drag it; anywhere else to grab, move and turn the whole graph. Poke a cube with your fingertip to highlight every path to it from Solved; poke it again to clear. A poked cube shows "▶ Play alg" under it: poke that to play its alg on the cube. Exiting AR/VR returns to the editor.
        </template>
      </div>
    </div>

    <div v-if="isLoading" class="loading-overlay">
      <div class="loading-message">
        <div class="spinner"></div>
        <p>Loading 3D puzzles...</p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
// Plain three.js + WebXR. A-Frame was dropped because it rejects objects made by a
// different three.js copy (`instanceof` check in setObject3D), and three-forcegraph
// and cubing.js both bring their own copies. three's renderer accepts them, as /3d shows.
import { ref, watch, onMounted, onBeforeUnmount } from 'vue';
import { useRouter } from 'vue-router';
import {
  AmbientLight,
  BufferGeometry,
  CanvasTexture,
  Color,
  DirectionalLight,
  Group,
  DoubleSide,
  Material,
  Line,
  LineBasicMaterial,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  Raycaster,
  Scene,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { XRHandSpace } from 'three';
import ThreeForceGraph from 'three-forcegraph';
import { useGraphDataStore } from '../stores/graphDataStore';
import { useDisplaySettingsStore } from '../stores/displaySettingsStore';
import { ancestorsOf, convertToForceGraphData, endId, layoutPositions } from '../utils/graphConverter';
import { applyLayoutForces, backwardLinkStyle, BACKWARD_EDGE_LABELS } from '../utils/forceLayout';
import {
  preloadTwisty3DNodes,
  getTwisty3DNode,
  clearTwisty3DCache,
  getPlaybackCube,
  hideTwisty3DHintFacelets,
  type PlaybackCube,
} from '../utils/twisty3DNodeFactory';
import { bakeCube, bakedCubeMaterial } from '../utils/bakeCube';

// Sizes in metres. 'local' reference space: origin at the head when the session starts, -Z forward.
// Cubes are life-size. A cubing.js 3x3 is 3 units across (unit cubies at -1, 0, 1), and the layout
// sizes it ×CUBE_SCALE, so one layout unit is CUBE_EDGE_M / (3 * CUBE_SCALE) metres. The graph is
// as big as the layout makes it, placed with its near side NEAR_GAP_M in front of the user.
const CUBE_EDGE_M = 0.055;
const CUBE_SCALE = 9;
const GRAPH_SCALE = CUBE_EDGE_M / (3 * CUBE_SCALE);
const NEAR_GAP_M = 0.5;
const GRAPH_HEIGHT_M = -0.15;
const LABEL_HEIGHT_M = 0.04;
const PREVIEW_BACKGROUND = new Color('#1a1a1a');

// Links and arrows, in layout units. three-forcegraph draws an arrow cone with radius
// length / 4, so an arrow must be longer than 4 × the line radius to show at all.
const LINK_WIDTH = 2;
const ARROW_LENGTH = 7; // cone radius 1.75 vs line radius 1
// Arrows stop at nodeRelSize * cbrt(val) from the node centre. For cubes, use a radius
// a little past the cube face (half-edge 1.5 * CUBE_SCALE) so arrowheads aren't buried.
const NODE_REL_SIZE = 4;
const CUBE_ARROW_RADIUS = 1.5 * CUBE_SCALE * 1.15;
const CUBE_VAL = (CUBE_ARROW_RADIUS / NODE_REL_SIZE) ** 3;
const SPHERE_COLOR = '#ffffff';

// In-world action buttons: reset cube orientation, save layout, exit. DOM buttons are hidden
// during an immersive session, so these are planes in the scene, picked by ray. They
// sit in a row below the line of sight between the user and the graph, tilted to face them.
const BUTTON_HEIGHT_M = 0.05;
const BUTTON_GAP_M = 0.015;
const BUTTON_BAR_POS = new Vector3(0, -0.4, -0.45);
const SAVE_LAYOUT_LABEL = '💾 Save layout';
const SAVE_LAYOUT_DONE = '✓ Layout saved';

// Alg playback: the play button plays the selected cube's alg once on it, case → solved,
// at cubing's default tempo, holds solved this long, then the cube goes back to its baked case.
const PLAY_HOLD_MS = 1500;
// How long to wait for the playback cube to show the case before swapping it in anyway.
const PLAY_READY_MAX_MS = 2000;
const PLAY_READY_POLL_MS = 30;
// A play button hangs under the selected cube, facing the user, while it is selected.
// Its centre is this far below the cube's, well clear of the cube's poke radius
// (~3.2 cm). It is a bar button scaled down. Poke it or select it by ray.
const PLAY_BUTTON_LABEL = '▶ Play alg';
const PLAY_BUTTON_SCALE = 0.6;
const PLAY_BUTTON_OFFSET_M = 0.08;
// A fingertip within this distance of the button's plane (and inside its outline) presses it.
const BUTTON_POKE_DEPTH_M = 0.015;

// Selecting a node (poke it with an index fingertip, or click it in the desktop preview)
// highlights every path into it from Solved, confluence edges included, and dims the rest.
const DIM_LINK_ALPHA = 0.15;
const DIM_NODE_OPACITY = 0.2;
// A poke counts within the node's radius, but never less than this, so small spheres
// are still easy to hit.
const MIN_POKE_RADIUS_M = 0.015;
// Closing the fingers for a pinch can push the index tip into a cube just before the
// pinch registers. A pinch on the same hand this soon after a poke undoes the poke.
const POKE_UNDO_MS = 400;
// Desktop preview: a press that moves less than this (px) is a click, not a drag.
const CLICK_SLOP_PX = 4;

// While dragging a node the simulation keeps running at this alpha, as in 3d-force-graph.
const DRAG_ALPHA_TARGET = 0.3;

type XRMode = 'immersive-ar' | 'immersive-vr';
type RaySource = Group | 'mouse';
interface Hit {
  type: 'node' | 'link';
  data: any;
  distance: number;
  point: Vector3;
}

const router = useRouter();
const graphDataStore = useGraphDataStore();
const displaySettings = useDisplaySettingsStore();
const containerRef = ref<HTMLElement | null>(null);
const isLoading = ref(true);
const arSupported = ref(false);
const vrSupported = ref(false);

let renderer: WebGLRenderer | null = null;
let scene: Scene | null = null;
let camera: PerspectiveCamera | null = null;
let controls: OrbitControls | null = null;
let graph: any = null;
let anchor: Group | null = null;
let settled = false;
let label: Sprite | null = null;
let buttonBar: Group | null = null;
const buttons: Mesh[] = [];
let labelText = '';
let xrSession: XRSession | null = null;
const controllers: Group[] = [];
const hands: XRHandSpace[] = [];
// Per hand: the node its index fingertip is inside, so a poke fires once on entry.
const pokedIds: (string | null)[] = [null, null];
// The last poke per hand, with the selection it replaced, so a following pinch can undo it.
const lastPokes: ({ at: number; previous: string | null } | null)[] = [null, null];
let selectedId: string | null = null;
let pointerDownAt: { x: number; y: number; nodeId: string | null } | null = null;
const dimMaterials = new Map<Material, Material>();
const bakedCubes = new Map<string, BufferGeometry>();
const raycaster = new Raycaster();
const pointer = new Vector2(2, 2); // off-screen until the mouse moves
let leaving = false;

// The cube playing its alg, if any: a live cubing.js object added under the node's
// baked mesh, whose own material is swapped for an invisible one meanwhile.
let playback: { mesh: Mesh; cube: PlaybackCube; startAt: number; lastTimestamp: number } | null = null;
let playToken = 0; // bumped to cancel a playback that is still loading
const hiddenMaterial = new MeshBasicMaterial({ visible: false });
// The play button and the node it plays (null hides it).
let playButton: Mesh | null = null;
let playButtonNode: any = null;
// Per hand: whether the index fingertip is inside the play button, so a press fires once.
const buttonPokes = [false, false];

// Interaction state. A select (trigger, pinch) on a node drags it; anywhere else it
// grabs the whole graph, which then follows the hand's movement and twist.
let pendingSelect: Group | null = null;
let drag: { source: RaySource; node: any; distance: number } | null = null;
let grab: {
  controller: Group;
  handPos: Vector3;
  handQuat: Quaternion;
  anchorPos: Vector3;
  anchorQuat: Quaternion;
} | null = null;

const goBack = () => {
  if (leaving) return;
  leaving = true;
  router.push('/');
};

// Collapsed nodes are spheres in the colour of their one incoming link, else white.
// three-forcegraph's own spheres are always transparent (0.75 opacity), which reads
// poorly over passthrough, so these are built here, opaque, like the links.
const sphereMaterials = new Map<string, MeshLambertMaterial>();
const sphereGeometries = new Map<number, SphereGeometry>();

function sphereFor(node: any, links: any[]): Mesh {
  const incoming = links.filter((l: any) => l.target === node.id || l.target?.id === node.id);
  const color = (incoming.length === 1 && incoming[0].color) || SPHERE_COLOR;
  let material = sphereMaterials.get(color);
  if (!material) {
    material = new MeshLambertMaterial({ color: new Color(color) });
    sphereMaterials.set(color, material);
  }
  const val = node.val || 1;
  let geometry = sphereGeometries.get(val);
  if (!geometry) {
    geometry = new SphereGeometry(Math.cbrt(val) * NODE_REL_SIZE, 16, 16);
    sphereGeometries.set(val, geometry);
  }
  return new Mesh(geometry, material);
}

// Merged cube geometry from the preloaded cache (one draw call per cube).
const nodeThreeObject = (links: any[]) => (node: any) => {
  if (node.collapsed) return sphereFor(node, links);
  const geometry = bakedCubes.get(node.alg || 'empty');
  if (!geometry) return sphereFor(node, links);
  const mesh = new Mesh(geometry, bakedCubeMaterial);
  mesh.scale.setScalar(CUBE_SCALE);
  mesh.userData.isCube = true;
  return mesh;
};

// Links from a node back to its parent: shown, arrowhead only, or hidden (set in the DOM
// panel before entering XR).
function applyBackwardStyle() {
  if (!graph) return;
  const { linkVisibility, linkThreeObject } = backwardLinkStyle(displaySettings.backwardEdges);
  graph.linkVisibility(linkVisibility).linkThreeObject(linkThreeObject);
}
watch(() => displaySettings.backwardEdges, applyBackwardStyle);

// --- Path highlight ---------------------------------------------------------------

function withAlpha(color: string, alpha: number): string {
  const hex = new Color(color).getHex();
  return `rgba(${(hex >> 16) & 255}, ${(hex >> 8) & 255}, ${hex & 255}, ${alpha})`;
}

// A see-through copy of a node material that doesn't write depth, so dimmed nodes
// don't hide what's behind them.
function dimmed(material: Material): Material {
  let dim = dimMaterials.get(material);
  if (!dim) {
    dim = material.clone();
    dim.transparent = true;
    dim.opacity = DIM_NODE_OPACITY;
    dim.depthWrite = false;
    dimMaterials.set(material, dim);
  }
  return dim;
}

// three-forcegraph shares link materials by colour string and its opacity settings are
// global, so links are dimmed through their colour: an rgba() string gets its own
// material, with the alpha multiplied in. Arrow opacity is 3 × the colour's alpha.
// Node objects are ours, so their materials are swapped directly.
function applyHighlight() {
  if (!graph) return;
  const { nodes, links } = graph.graphData();
  // A child → parent link doesn't count as a path into the parent.
  const lit = selectedId ? ancestorsOf(selectedId, links.filter((l: any) => !l.backward)) : null;
  const isLit = (l: any) => !lit || lit.has(endId(l.target));
  const base = (l: any) => l.color || '#999999';
  graph
    .linkColor((l: any) => (isLit(l) ? base(l) : withAlpha(base(l), DIM_LINK_ALPHA)))
    .linkDirectionalArrowColor((l: any) => (isLit(l) ? base(l) : withAlpha(base(l), DIM_LINK_ALPHA / 3)));
  for (const node of nodes) {
    const obj = node.__threeObj as Mesh | undefined;
    if (!obj?.isMesh) continue;
    obj.userData.baseMaterial ??= obj.material;
    const material = obj.userData.baseMaterial as Material;
    if (obj.userData.playing) obj.material = hiddenMaterial;
    else obj.material = !lit || lit.has(node.id) ? material : dimmed(material);
  }
}

// Selecting the selected node again clears the highlight. Selecting a cube shows its
// play button; any change stops playback.
function toggleSelect(id: string) {
  selectedId = selectedId === id ? null : id;
  applyHighlight();
  showPlayButton();
}

// Stops any playback and puts the play button under the selected cube, if it has an alg.
function showPlayButton() {
  endPlayback();
  const node = selectedId && graph?.graphData().nodes.find((n: any) => n.id === selectedId);
  if (node?.alg && node.__threeObj?.userData.isCube) playButtonNode = node;
}

// --- Alg playback -------------------------------------------------------------------

// A baked cube is one merged mesh and can't animate. Playing swaps in a live cubing.js
// cube under the node's mesh (same place, CUBE_SCALE and orientation) and hides the
// mesh's own geometry; updatePlayback drives it from the XR frame loop. Spheres and the
// start node (no alg) don't play.
async function playNode(node: any) {
  const mesh = node?.__threeObj as Mesh | undefined;
  if (!node?.alg || !mesh?.userData.isCube) return;
  stopPlayback();
  const token = ++playToken;
  const cube = await getPlaybackCube(node.alg);
  if (!cube) {
    console.warn('No cached player to play', node.alg);
    return;
  }
  if (token !== playToken || !graph) return;
  cube.reset();
  cube.object.position.set(0, 0, 0);
  cube.object.quaternion.identity();
  cube.object.scale.setScalar(1);
  await waitForCase(cube, bakedCubes.get(node.alg), () => token === playToken);
  if (token !== playToken || !graph) return;
  mesh.add(cube.object);
  mesh.userData.playing = true;
  mesh.material = hiddenMaterial;
  playback = { mesh, cube, startAt: performance.now(), lastTimestamp: 0 };
}

// The pieces reach a requested timestamp a timer tick or so after it is set (reset()
// after an earlier playback, for one). Wait until the live cube, baked the same way,
// matches the node's baked cube, so the swap doesn't flash a solved cube. Polls on
// setTimeout: requestAnimationFrame doesn't fire during an XR session.
async function waitForCase(cube: PlaybackCube, target: BufferGeometry | undefined, live: () => boolean) {
  const want = target?.attributes.position.array;
  const until = performance.now() + PLAY_READY_MAX_MS;
  while (want && live() && performance.now() < until) {
    const geometry = bakeCube(cube.object);
    const have = geometry?.attributes.position.array;
    geometry?.dispose();
    if (have && have.length === want.length && have.every((v, i) => Math.abs(v - want[i]) < 1e-4)) return;
    await new Promise((r) => setTimeout(r, PLAY_READY_POLL_MS));
  }
  if (want && live()) console.warn('Playback cube did not match the baked case; playing anyway.');
}

// Called every frame. Timestamps only move forward; the last one lands on the end.
function updatePlayback() {
  if (!playback) return;
  const { cube } = playback;
  const elapsed = performance.now() - playback.startAt;
  const timestamp = Math.min(elapsed, cube.duration);
  if (timestamp !== playback.lastTimestamp) {
    cube.setTimestamp(timestamp);
    playback.lastTimestamp = timestamp;
  }
  if (elapsed >= cube.duration + PLAY_HOLD_MS) stopPlayback();
}

// Ends the playback (or cancels one still loading).
function stopPlayback() {
  playToken++;
  if (!playback) return;
  const { mesh, cube } = playback;
  playback = null;
  mesh.remove(cube.object);
  mesh.userData.playing = false;
  cube.reset();
  applyHighlight();
}

// Stops playback and hides the play button: the selection changed.
function endPlayback() {
  stopPlayback();
  playButtonNode = null;
}

function playFromButton() {
  if (playButtonNode) playNode(playButtonNode);
}

const playButtonPos = new Vector3();
const viewerPos = new Vector3();

// Keeps the play button under its cube (which the layout, drags and grabs move),
// facing the viewer; hidden with no cube selected.
function updatePlayButton() {
  if (!playButton || !renderer || !camera) return;
  const obj = playButtonNode?.__threeObj as Object3D | undefined;
  playButton.visible = !!obj;
  if (!playButton.visible) return;
  obj!.getWorldPosition(playButtonPos);
  playButton.position.copy(playButtonPos).add(new Vector3(0, -PLAY_BUTTON_OFFSET_M, 0));
  (renderer.xr.isPresenting ? renderer.xr.getCamera() : camera).getWorldPosition(viewerPos);
  playButton.lookAt(viewerPos);
  playButton.updateMatrixWorld();
}

const tipLocal = new Vector3();

// Whether a fingertip is pressing the play button: inside its outline and within
// BUTTON_POKE_DEPTH_M of its plane.
function tipInPlayButton(tip: Vector3): boolean {
  if (!playButton?.visible) return false;
  playButton.worldToLocal(tipLocal.copy(tip));
  return (
    Math.abs(tipLocal.x) < playButton.userData.width / 2 &&
    Math.abs(tipLocal.y) < BUTTON_HEIGHT_M / 2 &&
    Math.abs(tipLocal.z) < BUTTON_POKE_DEPTH_M / PLAY_BUTTON_SCALE
  );
}

// --- Poke ---------------------------------------------------------------------------

const tipPos = new Vector3();
const nodePos = new Vector3();

function pokeRadius(node: any): number {
  const val = node.collapsed ? node.val || 1 : CUBE_VAL;
  return Math.max(NODE_REL_SIZE * Math.cbrt(val) * GRAPH_SCALE, MIN_POKE_RADIUS_M);
}

// The node an index fingertip is inside, if any (nearest centre wins).
function pokedNode(tip: Vector3): any | null {
  let best: any = null;
  let bestDist = Infinity;
  for (const node of graph.graphData().nodes) {
    const obj = node.__threeObj as Object3D | undefined;
    if (!obj) continue;
    obj.getWorldPosition(nodePos);
    const d = nodePos.distanceTo(tip);
    if (d < pokeRadius(node) && d < bestDist) {
      best = node;
      bestDist = d;
    }
  }
  return best;
}

// A fingertip entering a node selects it. Pinching hands are skipped: a pinch is a
// drag or grab, and the fingertip may pass through a cube on the way.
function updatePoke() {
  if (!graph || !renderer?.xr.isPresenting) return;
  hands.forEach((hand, i) => {
    if (hand.inputState.pinching) undoRecentPoke(i);
    const tip = hand.joints['index-finger-tip'];
    if (!tip?.visible || hand.inputState.pinching || drag || grab) {
      pokedIds[i] = null;
      buttonPokes[i] = false;
      return;
    }
    tip.getWorldPosition(tipPos);
    // The play button sits under the cube, so check it first; while the tip is in
    // it, it isn't poking a node.
    const inButton = tipInPlayButton(tipPos);
    if (inButton && !buttonPokes[i]) playFromButton();
    buttonPokes[i] = inButton;
    if (inButton) {
      pokedIds[i] = null;
      return;
    }
    const id = pokedNode(tipPos)?.id ?? null;
    if (id && id !== pokedIds[i]) {
      lastPokes[i] = { at: performance.now(), previous: selectedId };
      toggleSelect(id);
    }
    pokedIds[i] = id;
  });
}

// Called when hand i starts a pinch (three's pinch detection or the session's select).
function undoRecentPoke(i: number) {
  const poke = lastPokes[i];
  lastPokes[i] = null;
  if (!poke || performance.now() - poke.at > POKE_UNDO_MS) return;
  selectedId = poke.previous;
  applyHighlight();
  showPlayButton();

}

// Turning the graph turns its cubes with it. This sets each cube's world orientation
// back to what it was at load (identity), whatever the graph's current rotation.
const parentQuat = new Quaternion();
function resetCubeOrientation() {
  if (!graph) return;
  (graph as Object3D).updateMatrixWorld(true);
  (graph as Object3D).traverse((obj) => {
    if (!obj.userData.isCube || !obj.parent) return;
    obj.parent.getWorldQuaternion(parentQuat);
    obj.quaternion.copy(parentQuat.invert());
  });
}

// Save the current node positions onto the graph; the next 3D or XR load starts from them.
// Grabbing turns the anchor, not the node positions, so the anchor's rotation is applied
// to the saved positions: the layout comes back facing the user as it was when saved
// (placeGraph recentres it). The live graph is left as it is.
let layoutSavedTimer: ReturnType<typeof setTimeout> | null = null;
function saveLayout() {
  if (!graph || !anchor) return;
  graphDataStore.saveLayout(layoutPositions(graph.graphData().nodes, anchor.quaternion));
  const button = buttons.find((b) => b.userData.action === saveLayout);
  if (!button) return;
  drawButton(button, SAVE_LAYOUT_DONE);
  if (layoutSavedTimer) clearTimeout(layoutSavedTimer);
  layoutSavedTimer = setTimeout(() => drawButton(button, SAVE_LAYOUT_LABEL), 2000);
}

const BUTTON_FONT = '600 48px system-ui, sans-serif';
const BUTTON_PAD = 28;

// A plane with a canvas texture. Sized to the widest of `labels`, so drawButton can
// swap between them (e.g. for a confirmation) without resizing. A round button is a
// circle one button-height across.
interface ButtonStyle {
  round?: boolean;
  fill?: string;
}

function makeButton(labels: string[], action: () => void, style: ButtonStyle = {}): Mesh {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  ctx.font = BUTTON_FONT;
  const textWidth = Math.max(...labels.map((l) => ctx.measureText(l).width));
  canvas.height = 48 + BUTTON_PAD * 2;
  canvas.width = style.round ? canvas.height : Math.ceil(textWidth) + BUTTON_PAD * 2;
  const width = (BUTTON_HEIGHT_M * canvas.width) / canvas.height;
  const button = new Mesh(
    new PlaneGeometry(width, BUTTON_HEIGHT_M),
    new MeshBasicMaterial({ map: new CanvasTexture(canvas), transparent: true, side: DoubleSide, depthTest: false }),
  );
  button.renderOrder = 998;
  button.userData = { action, canvas, width, style };
  drawButton(button, labels[0]);
  return button;
}

function drawButton(button: Mesh, text: string) {
  const canvas = button.userData.canvas as HTMLCanvasElement;
  const style = button.userData.style as ButtonStyle;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = style.fill ?? 'rgba(30, 30, 30, 0.85)';
  ctx.beginPath();
  if (style.round) ctx.arc(canvas.width / 2, canvas.height / 2, canvas.height / 2, 0, Math.PI * 2);
  else ctx.roundRect(0, 0, canvas.width, canvas.height, 24);
  ctx.fill();
  ctx.font = BUTTON_FONT;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2);
  const map = (button.material as MeshBasicMaterial).map!;
  map.needsUpdate = true;
}

// The buttons in a row, centred, on a bar below the line of sight and tilted to face
// the user's start position.
function makeButtonBar(): Group {
  buttons.push(
    makeButton(['⟲ Reset cube orientation'], resetCubeOrientation),
    makeButton([SAVE_LAYOUT_LABEL, SAVE_LAYOUT_DONE], saveLayout),
    // Ending the session routes back to the 2D editor (see enterXR).
    makeButton(['✕'], () => xrSession?.end().catch(() => {}), { round: true, fill: 'rgba(200, 35, 51, 0.9)' }),
  );
  const bar = new Group();
  const total = buttons.reduce((sum, b) => sum + b.userData.width, 0) + BUTTON_GAP_M * (buttons.length - 1);
  let x = -total / 2;
  for (const b of buttons) {
    b.position.x = x + b.userData.width / 2;
    x += b.userData.width + BUTTON_GAP_M;
    bar.add(b);
  }
  bar.position.copy(BUTTON_BAR_POS);
  bar.rotation.x = -Math.atan2(-BUTTON_BAR_POS.y, -BUTTON_BAR_POS.z);
  bar.visible = false; // shown only while presenting
  return bar;
}

// The button the current ray hits, if the bar is showing.
function hitButton(): Mesh | null {
  if (playButton?.visible && raycaster.intersectObject(playButton, false).length) return playButton;
  if (!buttonBar?.visible) return null;
  const hit = raycaster.intersectObjects(buttons, false)[0];
  return (hit?.object as Mesh) ?? null;
}

// The play button: a bar button, scaled down, kept out of the bar. Placed and
// shown each frame by updatePlayButton.
function makePlayButton(): Mesh {
  const button = makeButton([PLAY_BUTTON_LABEL], playFromButton);
  button.scale.setScalar(PLAY_BUTTON_SCALE);
  button.visible = false;
  return button;
}

// cubing.js applies an alg (and the x2 setup) to the puzzle pieces when its hidden
// player renders, not when the object is created; baking too early captures a solved,
// unrotated cube. So bake, let the players render, and bake again until the result
// stops changing.
const nextFrame = () => new Promise((r) => requestAnimationFrame(r));

function bakeOnce(keys: string[], algs: string[]): number {
  let checksum = 0;
  keys.forEach((key, i) => {
    const src = getTwisty3DNode(algs[i]);
    if (!src) return;
    const scale = src.scale.x;
    src.scale.setScalar(1);
    const geometry = bakeCube(src);
    src.scale.setScalar(scale);
    if (!geometry) return;
    bakedCubes.get(key)?.dispose();
    bakedCubes.set(key, geometry);
    const p = geometry.attributes.position.array;
    for (let j = 0; j < p.length; j += 7) checksum += p[j] * ((j % 13) + 1);
  });
  return checksum;
}

async function bakeAllCubes(nodeAlgs: string[]) {
  const algs = [...new Set(nodeAlgs)];
  const keys = algs.map((alg) => alg || 'empty');
  let previous = NaN;
  for (let attempt = 0; attempt < 20; attempt++) {
    await nextFrame();
    await nextFrame();
    const checksum = bakeOnce(keys, algs);
    if (Math.abs(checksum - previous) < 1e-3) break;
    previous = checksum;
  }
  // The hidden TwistyPlayers stay alive for alg playback: a player made during an XR
  // session never builds its 3D scene (see getPlaybackCube). They are freed on unmount.
  // Their hint stickers go, to match the baked cubes.
  hideTwisty3DHintFacelets();
}

// Centre the layout on the anchor and push the anchor out so the graph's near side is
// NEAR_GAP_M away. Runs while the layout first settles, then once more when it stops.
function placeGraph() {
  if (!graph || !anchor) return;
  const nodes = graph.graphData().nodes as Array<{ x?: number; y?: number; z?: number }>;
  if (!nodes.length) return;
  const min = new Vector3(Infinity, Infinity, Infinity);
  const max = new Vector3(-Infinity, -Infinity, -Infinity);
  for (const n of nodes) {
    const p = new Vector3(n.x ?? 0, n.y ?? 0, n.z ?? 0);
    min.min(p);
    max.max(p);
  }
  const center = min.clone().add(max).multiplyScalar(0.5);
  const radius = (max.clone().sub(min).length() / 2) * GRAPH_SCALE;
  graph.position.copy(center).multiplyScalar(-GRAPH_SCALE);
  anchor.position.set(0, GRAPH_HEIGHT_M, -(radius + NEAR_GAP_M));
  if (controls && !renderer?.xr.isPresenting) controls.target.copy(anchor.position);
  return radius;
}

function makeLabel(): Sprite {
  const sprite = new Sprite(new SpriteMaterial({ depthTest: false, transparent: true }));
  sprite.renderOrder = 999;
  sprite.visible = false;
  return sprite;
}

function setLabelText(text: string) {
  if (!label || text === labelText) return;
  labelText = text;
  const material = label.material as SpriteMaterial;
  material.map?.dispose();
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  const font = '600 48px system-ui, sans-serif';
  ctx.font = font;
  const pad = 24;
  canvas.width = Math.ceil(ctx.measureText(text).width) + pad * 2;
  canvas.height = 48 + pad * 2;
  ctx.font = font;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
  ctx.beginPath();
  ctx.roundRect(0, 0, canvas.width, canvas.height, 20);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, pad, canvas.height / 2);
  material.map = new CanvasTexture(canvas);
  material.needsUpdate = true;
  label.scale.set((LABEL_HEIGHT_M * canvas.width) / canvas.height, LABEL_HEIGHT_M, 1);
}

function showLabel(text: string, at: Vector3) {
  if (!label) return;
  setLabelText(text);
  label.position.copy(at).add(new Vector3(0, LABEL_HEIGHT_M, 0));
  label.visible = true;
}

function labelFor(hit: Hit): string | null {
  if (hit.type === 'node') return hit.data?.name || '(start)';
  return hit.data?.label || null;
}

const tempMatrix = new Matrix4();

/** Points the shared raycaster along a controller's target ray or the mouse. */
function aimRay(source: RaySource) {
  if (source === 'mouse') {
    if (camera) raycaster.setFromCamera(pointer, camera);
    return;
  }
  tempMatrix.identity().extractRotation(source.matrixWorld);
  raycaster.ray.origin.setFromMatrixPosition(source.matrixWorld);
  raycaster.ray.direction.set(0, 0, -1).applyMatrix4(tempMatrix);
}

function aimGaze() {
  if (!renderer) return;
  const xrCam = renderer.xr.getCamera();
  raycaster.ray.origin.setFromMatrixPosition(xrCam.matrixWorld);
  raycaster.ray.direction.set(0, 0, -1).transformDirection(xrCam.matrixWorld);
}

// three-forcegraph tags each node/link object with __graphObjType and __data.
function pick(): Hit | null {
  if (!graph) return null;
  for (const hit of raycaster.intersectObject(graph, true)) {
    let obj: any = hit.object;
    while (obj && !obj.__graphObjType) obj = obj.parent;
    if (!obj || (obj.__graphObjType !== 'node' && obj.__graphObjType !== 'link')) continue;
    return { type: obj.__graphObjType, data: obj.__data, distance: hit.distance, point: hit.point.clone() };
  }
  return null;
}

function startDrag(source: RaySource, hit: Hit) {
  const node = hit.data;
  drag = { source, node, distance: hit.distance };
  node.fx = node.x;
  node.fy = node.y;
  node.fz = node.z;
  graph.d3AlphaTarget(DRAG_ALPHA_TARGET);
  graph.resetCountdown();
  if (controls) controls.enabled = false;
}

function endDrag() {
  if (!drag) return;
  const { node } = drag;
  node.fx = undefined;
  node.fy = undefined;
  node.fz = undefined;
  graph.d3AlphaTarget(0);
  drag = null;
  if (controls) controls.enabled = true;
}

function updateDrag() {
  if (!drag || !graph) return;
  aimRay(drag.source);
  const world = raycaster.ray.at(drag.distance, new Vector3());
  const local = graph.worldToLocal(world.clone());
  drag.node.fx = local.x;
  drag.node.fy = local.y;
  drag.node.fz = local.z;
  graph.resetCountdown();
  showLabel(drag.node.name || '(start)', world);
}

function startGrab(controller: Group) {
  if (!anchor) return;
  controller.updateMatrixWorld();
  grab = {
    controller,
    handPos: new Vector3().setFromMatrixPosition(controller.matrixWorld),
    handQuat: controller.getWorldQuaternion(new Quaternion()),
    anchorPos: anchor.position.clone(),
    anchorQuat: anchor.quaternion.clone(),
  };
}

// The graph turns about its own centre by the hand's change in orientation and
// moves with the hand's change in position.
function updateGrab() {
  if (!grab || !anchor) return;
  const { controller } = grab;
  const pos = new Vector3().setFromMatrixPosition(controller.matrixWorld);
  const quat = controller.getWorldQuaternion(new Quaternion());
  const delta = quat.multiply(grab.handQuat.clone().invert());
  anchor.quaternion.copy(delta).multiply(grab.anchorQuat);
  anchor.position.copy(grab.anchorPos).add(pos.sub(grab.handPos));
}

function onSelectStart(controller: Group) {
  const i = controllers.indexOf(controller);
  if (i >= 0) undoRecentPoke(i);
  // Handled next frame, when the controller's pose is current (transient pointers
  // only get a pose once the pinch starts).
  if (!drag && !grab) pendingSelect = controller;
}

function onSelectEnd(controller: Group) {
  if (pendingSelect === controller) pendingSelect = null;
  if (drag?.source === controller) endDrag();
  if (grab?.controller === controller) grab = null;
}

function handlePendingSelect() {
  const controller = pendingSelect;
  if (!controller) return;
  pendingSelect = null;
  aimRay(controller);
  const button = hitButton();
  if (button) {
    button.userData.action();
    return;
  }
  const hit = pick();
  if (hit?.type === 'node') startDrag(controller, hit);
  else startGrab(controller);
}

function updateHover() {
  if (!renderer || !camera || !label) return;
  if (drag) return; // updateDrag shows the dragged node's label
  let hit: Hit | null = null;
  if (renderer.xr.isPresenting) {
    // Controllers or hand target rays first.
    let anyPointer = false;
    for (const c of controllers) {
      if (!c.userData.pointer) continue;
      anyPointer = true;
      aimRay(c);
      hit = pick();
      if (hit && labelFor(hit)) break;
    }
    // No pointer (e.g. glasses without a controller): use gaze.
    if (!hit && !anyPointer) {
      aimGaze();
      hit = pick();
    }
  } else {
    aimRay('mouse');
    hit = pick();
  }
  const text = hit && labelFor(hit);
  if (hit && text) showLabel(text, hit.point);
  else label.visible = false;
}

function addControllers() {
  if (!renderer || !scene) return;
  const rayGeometry = new BufferGeometry().setFromPoints([new Vector3(0, 0, 0), new Vector3(0, 0, -1)]);
  for (let i = 0; i < 2; i++) {
    const controller = renderer.xr.getController(i);
    const ray = new Line(rayGeometry, new LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 }));
    ray.scale.z = 2;
    ray.visible = false;
    controller.add(ray);
    controller.addEventListener('connected', (e: any) => {
      const mode = e.data?.targetRayMode;
      controller.userData.pointer = mode === 'tracked-pointer' || mode === 'screen' || mode === 'transient-pointer';
      ray.visible = mode === 'tracked-pointer';
    });
    controller.addEventListener('disconnected', () => {
      controller.userData.pointer = false;
      ray.visible = false;
      onSelectEnd(controller);
    });
    controller.addEventListener('selectstart', () => onSelectStart(controller));
    controller.addEventListener('selectend', () => onSelectEnd(controller));
    scene.add(controller);
    controllers.push(controller);
    // Hand joints (for poke). three fills them in when hand tracking is on.
    const hand = renderer.xr.getHand(i);
    scene.add(hand);
    hands.push(hand);
  }
}

async function enterXR(mode: XRMode) {
  if (!renderer || !scene || !navigator.xr || xrSession) return;
  try {
    const session = await navigator.xr.requestSession(mode, { optionalFeatures: ['hand-tracking'] });
    xrSession = session;
    // Passthrough needs a transparent background; VR gets the dark one.
    scene.background = mode === 'immersive-ar' ? null : PREVIEW_BACKGROUND;
    renderer.xr.setReferenceSpaceType('local');
    await renderer.xr.setSession(session);
    session.addEventListener('end', () => {
      xrSession = null;
      goBack();
    });
  } catch (error) {
    console.error(`Could not start ${mode}:`, error);
    xrSession = null;
    if (scene) scene.background = PREVIEW_BACKGROUND;
  }
}

async function checkXRSupport() {
  if (!navigator.xr) return;
  try {
    arSupported.value = await navigator.xr.isSessionSupported('immersive-ar');
  } catch { /* unsupported */ }
  try {
    vrSupported.value = await navigator.xr.isSessionSupported('immersive-vr');
  } catch { /* unsupported */ }
}

function onResize() {
  if (!renderer || !camera || !containerRef.value) return;
  const { clientWidth: w, clientHeight: h } = containerRef.value;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
}

function setPointer(e: PointerEvent) {
  if (!renderer) return;
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
}

// Desktop preview: drag a node with the mouse; anywhere else orbits.
// Capture phase, so a node drag can disable OrbitControls before it starts.
function onPointerDown(e: PointerEvent) {
  if (renderer?.xr.isPresenting || e.button !== 0) return;
  setPointer(e);
  aimRay('mouse');
  const button = hitButton();
  if (button) {
    pointerDownAt = null;
    button.userData.action();
    e.stopPropagation();
    return;
  }
  const hit = pick();
  pointerDownAt = { x: e.clientX, y: e.clientY, nodeId: hit?.type === 'node' ? hit.data.id : null };
  if (hit?.type === 'node') {
    startDrag('mouse', hit);
    e.stopPropagation();
  }
}

// A click (press and release without moving) on a node selects it; on empty space it
// clears the selection.
function onPointerUp(e: PointerEvent) {
  if (drag?.source === 'mouse') endDrag();
  const down = pointerDownAt;
  pointerDownAt = null;
  if (!down || renderer?.xr.isPresenting) return;
  if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > CLICK_SLOP_PX) return;
  if (down.nodeId) toggleSelect(down.nodeId);
  else if (selectedId) {
    selectedId = null;
    applyHighlight();
    endPlayback();
  }
}

function buildScene(container: HTMLElement) {
  renderer = new WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.xr.enabled = true;
  container.appendChild(renderer.domElement);

  scene = new Scene();
  scene.background = PREVIEW_BACKGROUND;
  scene.add(new AmbientLight(0xffffff, 1.2));
  const sun = new DirectionalLight(0xffffff, 1.5);
  sun.position.set(1, 2, 1);
  scene.add(sun);

  camera = new PerspectiveCamera(60, container.clientWidth / container.clientHeight, 0.01, 100);
  controls = new OrbitControls(camera, renderer.domElement);

  const data = convertToForceGraphData(graphDataStore.nodes, graphDataStore.edges);
  graph = new (ThreeForceGraph as any)()
    .graphData(data)
    .nodeRelSize(NODE_REL_SIZE)
    .nodeVal((node: any) => (node.collapsed ? node.val : CUBE_VAL))
    .nodeThreeObject(nodeThreeObject(data.links))
    .linkColor((link: any) => link.color || '#999999')
    .linkOpacity(1)
    .linkWidth(LINK_WIDTH)
    .linkDirectionalArrowLength(ARROW_LENGTH)
    .linkDirectionalArrowRelPos(1)
    .onEngineStop(() => {
      if (settled) return;
      settled = true;
      const radius = placeGraph();
      console.info(`XR view: graph is ${((radius ?? 0) * 2).toFixed(2)} m across, cubes ${CUBE_EDGE_M * 1000} mm.`);
    });
  applyLayoutForces(graph);
  applyBackwardStyle();
  graph.scale.setScalar(GRAPH_SCALE);

  anchor = new Group();
  anchor.add(graph as Object3D);
  scene.add(anchor);

  label = makeLabel();
  scene.add(label);
  buttonBar = makeButtonBar();
  scene.add(buttonBar);
  playButton = makePlayButton();
  scene.add(playButton);
  addControllers();

  // setAnimationLoop keeps running inside a WebXR session, where
  // window.requestAnimationFrame does not fire.
  renderer.setAnimationLoop(() => {
    handlePendingSelect();
    updateDrag();
    updateGrab();
    updatePlayButton();
    updatePoke();
    updatePlayback();
    graph.tickFrame();
    if (!settled) placeGraph();
    if (!renderer!.xr.isPresenting) controls?.update();
    if (buttonBar) buttonBar.visible = renderer!.xr.isPresenting;
    updateHover();
    renderer!.render(scene!, camera!);
  });

  if (import.meta.env.DEV) (window as any).__xrView = { graph, renderer, camera };

  window.addEventListener('resize', onResize);
  renderer.domElement.addEventListener('pointermove', setPointer);
  renderer.domElement.addEventListener('pointerdown', onPointerDown, { capture: true });
  window.addEventListener('pointerup', onPointerUp);
}

onMounted(async () => {
  if (graphDataStore.nodes.length === 0 && graphDataStore.edges.length === 0) {
    router.push('/');
    return;
  }
  checkXRSupport();

  const nodeAlgs = graphDataStore.nodes.map((node) => node.data?.alg || '');
  try {
    await preloadTwisty3DNodes(nodeAlgs);
    await bakeAllCubes(nodeAlgs);
  } catch (error) {
    console.error('Error loading 3D puzzles:', error);
  }
  if (leaving || !containerRef.value) return;

  buildScene(containerRef.value);
  isLoading.value = false;
});

onBeforeUnmount(() => {
  leaving = true;
  stopPlayback();
  window.removeEventListener('resize', onResize);
  window.removeEventListener('pointerup', onPointerUp);
  renderer?.domElement.removeEventListener('pointermove', setPointer);
  renderer?.domElement.removeEventListener('pointerdown', onPointerDown, { capture: true });
  renderer?.setAnimationLoop(null);
  xrSession?.end().catch(() => {});
  controls?.dispose();
  renderer?.dispose();
  renderer?.domElement.remove();
  renderer = null;
  scene = null;
  graph = null;
  anchor = null;
  label = null;
  if (layoutSavedTimer) clearTimeout(layoutSavedTimer);
  for (const b of playButton ? [...buttons, playButton] : buttons) {
    const material = b.material as MeshBasicMaterial;
    material.map?.dispose();
    material.dispose();
    b.geometry.dispose();
  }
  buttons.length = 0;
  buttonBar = null;
  playButton = null;
  playButtonNode = null;
  buttonPokes.fill(false);
  sphereMaterials.forEach((m) => m.dispose());
  sphereMaterials.clear();
  sphereGeometries.forEach((g) => g.dispose());
  sphereGeometries.clear();
  drag = null;
  grab = null;
  controllers.length = 0;
  hands.length = 0;
  pokedIds.fill(null);
  lastPokes.fill(null);
  selectedId = null;
  dimMaterials.forEach((m) => m.dispose());
  dimMaterials.clear();
  bakedCubes.forEach((g) => g.dispose());
  bakedCubes.clear();
  clearTwisty3DCache();
});
</script>

<style scoped>
.force-graph-vr-container {
  position: relative;
  width: 100vw;
  height: 100vh;
  overflow: hidden;
  background-color: var(--color-bg-deep);
}

.controls-panel {
  position: absolute;
  top: 20px;
  right: 20px;
  z-index: 1000;
  display: flex;
  flex-direction: column;
  gap: 10px;
  align-items: flex-end;
  max-width: 320px;
}

.close-button,
.xr-button {
  border: none;
  padding: 10px 20px;
  font-size: 16px;
  font-weight: bold;
  border-radius: var(--radius);
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 0.2s ease, opacity 0.2s ease;
}

.close-button {
  background-color: var(--color-bg-deep);
  color: var(--color-text-strong);
  opacity: 0.7;
}

.close-button:hover {
  background-color: var(--color-danger-hover);
  opacity: 1;
}

.xr-button {
  background-color: var(--color-primary);
  color: var(--color-text-strong);
}

.xr-button:disabled {
  opacity: 0.5;
  cursor: default;
}

.control-select {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--color-text-strong);
  font-size: 14px;
  background-color: rgba(0, 0, 0, 0.5);
  padding: 6px 10px;
  border-radius: var(--radius);
}

.control-select select {
  background-color: var(--color-bg-deep);
  color: var(--color-text-strong);
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: var(--radius);
  padding: 2px 4px;
}

.hint-text {
  color: var(--color-text-muted);
  font-size: 14px;
  background-color: rgba(0, 0, 0, 0.5);
  padding: 8px 12px;
  border-radius: var(--radius);
  text-align: right;
}

.loading-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: var(--color-bg-deep);
  z-index: 999;
}

.loading-message {
  text-align: center;
  color: var(--color-text);
}

.loading-message p {
  margin-top: 20px;
  font-size: 18px;
  font-weight: 500;
}

.spinner {
  width: 50px;
  height: 50px;
  margin: 0 auto;
  border: 4px solid rgba(255, 255, 255, 0.1);
  border-top-color: var(--color-primary);
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}
</style>
