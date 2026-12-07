<template>
  <div ref="containerRef" class="force-graph-vr-container">
    <div class="controls-panel">
      <button class="close-button" @click="goBack" title="Return to 2D Editor">
        ✕ Close VR View
      </button>
      <div class="hint-text">
        Press the VR button (bottom right) to enter VR. Point at an edge or cube to see its alg. Exiting VR returns to the editor.
      </div>
    </div>

    <div v-if="isLoading" class="loading-overlay">
      <div class="loading-message">
        <div class="spinner"></div>
        <p>Loading 3D puzzles...</p>
      </div>
    </div>

    <VueForceGraphVR
      v-else
      :graph-data="graphData"
      :node-label="(node: any) => node.name"
      :node-three-object="nodeThreeObject"
      :node-color="nodeColor"
      :link-label="(link: any) => link.label || ''"
      :link-color="(link: any) => link.color || '#999999'"
      :link-width="2"
      :link-directional-arrow-length="3.5"
      :link-directional-arrow-rel-pos="1"
      :background-color="'#1a1a1a'"
      :show-nav-info="false"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, nextTick, onMounted, onBeforeUnmount } from 'vue';
import { useRouter } from 'vue-router';
import { useGraphDataStore } from '../stores/graphDataStore';
import { convertToForceGraphData } from '../utils/graphConverter';
import { preloadTwisty3DNodes, getTwisty3DNode, clearTwisty3DCache } from '../utils/twisty3DNodeFactory';
// Importing this also loads A-Frame (via 3d-force-graph-vr).
// Cubes keep the factory's orientation: they stay fixed relative to the space,
// not turned toward the headset. The 3D view's billboarding and Shift+drag
// rotation are desktop workarounds and have no place here.
import { VueForceGraphVR } from 'vue-force-graph';

const router = useRouter();
const graphDataStore = useGraphDataStore();
const containerRef = ref<HTMLElement | null>(null);
const isLoading = ref(true);
let sceneEl: HTMLElement | null = null;

const graphData = computed(() =>
  convertToForceGraphData(graphDataStore.nodes, graphDataStore.edges)
);

const goBack = () => {
  router.push('/');
};

// Same as the 3D view: synchronous, from the preloaded cache.
// Collapsed nodes return null and render as default spheres.
const nodeThreeObject = (node: any) => {
  if (node.collapsed) return null;
  return getTwisty3DNode(node.alg || '');
};

const nodeColor = (node: any) => {
  if (node.collapsed) {
    const incomingLinks = graphData.value.links.filter(
      (link: any) => link.target === node.id || link.target.id === node.id
    );
    if (incomingLinks.length === 1) {
      return incomingLinks[0].color || 'rgba(255, 255, 255, 0.6)';
    }
    return 'rgba(255, 255, 255, 0.6)';
  }
  return undefined;
};

onMounted(async () => {
  if (graphDataStore.nodes.length === 0 && graphDataStore.edges.length === 0) {
    router.push('/');
    return;
  }

  const nodeAlgs = graphDataStore.nodes.map((node) => node.data?.alg || '');
  try {
    await preloadTwisty3DNodes(nodeAlgs);
  } catch (error) {
    console.error('Error loading 3D puzzles:', error);
  }

  isLoading.value = false;
  await nextTick();

  sceneEl = containerRef.value?.querySelector('a-scene') ?? null;
  if (sceneEl) {
    sceneEl.addEventListener('exit-vr', goBack);
  } else {
    console.warn('VR view: a-scene not found; exiting VR will not return to the editor.');
  }
});

onBeforeUnmount(() => {
  sceneEl?.removeEventListener('exit-vr', goBack);
  sceneEl = null;
  clearTwisty3DCache();
});
</script>

<style scoped>
.force-graph-vr-container {
  position: relative;
  width: 100vw;
  height: 100vh;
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

.close-button {
  background-color: var(--color-bg-deep);
  color: var(--color-text-strong);
  border: none;
  padding: 10px 20px;
  font-size: 16px;
  font-weight: bold;
  border-radius: var(--radius);
  cursor: pointer;
  opacity: 0.7;
  white-space: nowrap;
  transition: background-color 0.2s ease, opacity 0.2s ease;
}

.close-button:hover {
  background-color: var(--color-danger-hover);
  opacity: 1;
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
