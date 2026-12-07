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
      <div class="hint-text">
        <template v-if="!arSupported && !vrSupported">
          This browser has no immersive WebXR support. Drag to orbit the preview.
        </template>
        <template v-else>
          Point at a cube or an edge (or look straight at it) to see its alg. Exiting AR/VR returns to the editor.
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
import { ref, onMounted, onBeforeUnmount } from 'vue';
import { useRouter } from 'vue-router';
import {
  AmbientLight,
  BufferGeometry,
  CanvasTexture,
  Color,
  DirectionalLight,
  Group,
  Line,
  LineBasicMaterial,
  Matrix4,
  Object3D,
  PerspectiveCamera,
  Raycaster,
  Scene,
  Sprite,
  SpriteMaterial,
  Vector2,
  Vector3,
  WebGLRenderer,
  type Intersection,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import ThreeForceGraph from 'three-forcegraph';
import { useGraphDataStore } from '../stores/graphDataStore';
import { convertToForceGraphData } from '../utils/graphConverter';
import { preloadTwisty3DNodes, getTwisty3DNode, clearTwisty3DCache } from '../utils/twisty3DNodeFactory';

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

type XRMode = 'immersive-ar' | 'immersive-vr';

const router = useRouter();
const graphDataStore = useGraphDataStore();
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
let labelText = '';
let xrSession: XRSession | null = null;
const controllers: Group[] = [];
const raycaster = new Raycaster();
const pointer = new Vector2(2, 2); // off-screen until the mouse moves
let leaving = false;

const goBack = () => {
  if (leaving) return;
  leaving = true;
  router.push('/');
};

// Same as the 3D view: synchronous, from the preloaded cache.
// Collapsed nodes return null and render as default spheres.
const nodeThreeObject = (node: any) => {
  if (node.collapsed) return null;
  const cube = getTwisty3DNode(node.alg || '');
  cube?.scale.setScalar(CUBE_SCALE);
  return cube;
};

const nodeColor = (links: any[]) => (node: any) => {
  if (!node.collapsed) return undefined;
  const incoming = links.filter((l: any) => l.target === node.id || l.target?.id === node.id);
  if (incoming.length === 1) return incoming[0].color || 'rgba(255, 255, 255, 0.6)';
  return 'rgba(255, 255, 255, 0.6)';
};

// Centre the layout on the anchor and push the anchor out so the graph's near side is
// NEAR_GAP_M away. Runs while the layout settles, then once more when it stops.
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

// three-forcegraph tags each node/link object with __graphObjType and __data.
function graphTarget(hit: Intersection): { text: string } | null {
  let obj: any = hit.object;
  while (obj && !obj.__graphObjType) obj = obj.parent;
  if (!obj) return null;
  const data = obj.__data;
  if (obj.__graphObjType === 'node') return { text: data?.name || '(start)' };
  if (obj.__graphObjType === 'link') return data?.label ? { text: data.label } : null;
  return null;
}

function hoverFromRay(): boolean {
  if (!graph || !label) return false;
  const hits = raycaster.intersectObject(graph, true);
  for (const hit of hits) {
    const target = graphTarget(hit);
    if (!target) continue;
    setLabelText(target.text);
    label.position.copy(hit.point).add(new Vector3(0, LABEL_HEIGHT_M, 0));
    label.visible = true;
    return true;
  }
  return false;
}

const tempMatrix = new Matrix4();

function updateHover() {
  if (!renderer || !camera || !label) return;
  let found = false;
  if (renderer.xr.isPresenting) {
    // Controllers or hand target rays first.
    let anyPointer = false;
    for (const c of controllers) {
      if (!c.userData.pointer) continue;
      anyPointer = true;
      tempMatrix.identity().extractRotation(c.matrixWorld);
      raycaster.ray.origin.setFromMatrixPosition(c.matrixWorld);
      raycaster.ray.direction.set(0, 0, -1).applyMatrix4(tempMatrix);
      if (hoverFromRay()) {
        found = true;
        break;
      }
    }
    // No pointer (e.g. glasses without a controller): use gaze.
    if (!found && !anyPointer) {
      const xrCam = renderer.xr.getCamera();
      raycaster.ray.origin.setFromMatrixPosition(xrCam.matrixWorld);
      raycaster.ray.direction.set(0, 0, -1).transformDirection(xrCam.matrixWorld);
      found = hoverFromRay();
    }
  } else {
    raycaster.setFromCamera(pointer, camera);
    found = hoverFromRay();
  }
  if (!found) label.visible = false;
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
    });
    scene.add(controller);
    controllers.push(controller);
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

function onPointerMove(e: PointerEvent) {
  if (!renderer) return;
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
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
    .nodeThreeObject(nodeThreeObject)
    .nodeColor(nodeColor(data.links))
    .linkColor((link: any) => link.color || '#999999')
    .linkWidth(2)
    .linkDirectionalArrowLength(3.5)
    .linkDirectionalArrowRelPos(1)
    .onEngineStop(() => {
      if (settled) return;
      settled = true;
      const radius = placeGraph();
      console.info(`XR view: graph is ${((radius ?? 0) * 2).toFixed(2)} m across, cubes ${CUBE_EDGE_M * 1000} mm.`);
    });
  graph.scale.setScalar(GRAPH_SCALE);

  anchor = new Group();
  anchor.add(graph as Object3D);
  scene.add(anchor);

  label = makeLabel();
  scene.add(label);
  addControllers();

  // setAnimationLoop keeps running inside a WebXR session, where
  // window.requestAnimationFrame does not fire.
  renderer.setAnimationLoop(() => {
    graph.tickFrame();
    if (!settled) placeGraph();
    if (!renderer!.xr.isPresenting) controls?.update();
    updateHover();
    renderer!.render(scene!, camera!);
  });

  window.addEventListener('resize', onResize);
  renderer.domElement.addEventListener('pointermove', onPointerMove);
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
  } catch (error) {
    console.error('Error loading 3D puzzles:', error);
  }
  if (leaving || !containerRef.value) return;

  buildScene(containerRef.value);
  isLoading.value = false;
});

onBeforeUnmount(() => {
  leaving = true;
  window.removeEventListener('resize', onResize);
  renderer?.domElement.removeEventListener('pointermove', onPointerMove);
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
  controllers.length = 0;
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
