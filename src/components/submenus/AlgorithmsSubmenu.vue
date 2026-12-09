<template>
  <div class="submenu">
    <CollapsibleHeader title="Algorithms" v-model="isVisible" />
    <div v-if="isVisible" class="submenu-content">
      <PartitionBlock heading="User-Defined Algorithms" :collapsible="true">
        <h5>Drag a row's ⠿ handle onto the canvas to add a node</h5>
        <div
          v-for="(algEntry) in algStore.presets"
          :key="algEntry.id"
          class="algorithm-entry"
        >
          <div
            class="drag-handle"
            draggable="true"
            @dragstart="onHandleDragStart($event, algEntry)"
            title="Drag onto the canvas to add a node"
            aria-label="Drag handle"
          >
            ⠿
          </div>
          <button
            class="mirror-btn"
            @click="onMirrorAlg(algEntry)"
            title="Mirror this algorithm"
          >
            M
          </button>
          <button
            class="invert-btn"
            @click="onInvertAlg(algEntry)"
            title="Invert this algorithm"
          >
            i
          </button>
          <input type="text" v-model="algEntry.algorithm" placeholder="Algorithm (e.g., R U R' U')">
          <input type="text" v-model="algEntry.name" placeholder="Shorthand Name (e.g., Sune)">
          <input type="color" v-model="algEntry.color" title="Algorithm Color">
          <button
            class="delete-btn"
            @click="algStore.deletePreset(algEntry.id)"
            :title="`Delete ${algEntry.name || 'this algorithm'}`"
            aria-label="Delete this algorithm"
          >
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6" />
            </svg>
          </button>
        </div>
        <button @click="algStore.addPreset()">+ Add Algorithm</button>
      </PartitionBlock>

      <PartitionBlock heading="Confluence Settings" :collapsible="true" v-model="confluenceVisible">
          <div class="setting-item inline-setting">
            <label for="create-confluence-edges">
              <input
                id="create-confluence-edges"
                type="checkbox"
                v-model="displaySettingsStore.createConfluenceEdges"
              />
              Create confluence edges
            </label>
          </div>
          <div class="setting-item inline-setting">
            <label for="match-if-auf">
              <input
                id="match-if-auf"
                type="checkbox"
                v-model="displaySettingsStore.matchIfAUF"
              />
              Allow AUF confluence (U/U'/U2)
            </label>
          </div>
          <div class="setting-item inline-setting">
            <label for="reposition-on-confluence">
              <input
                id="reposition-on-confluence"
                type="checkbox"
                v-model="displaySettingsStore.repositionOnConfluence"
              />
              Auto-reposition node on confluent algorithm
            </label>
          </div>
          <div class="setting-item inline-setting">
            <label for="delete-duplicate-on-confluence">
              <input
                id="delete-duplicate-on-confluence"
                type="checkbox"
                v-model="displaySettingsStore.deleteDuplicateOnConfluence"
              />
              Delete duplicate node on confluence
            </label>
          </div>
        </PartitionBlock>

    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import CollapsibleHeader from '../shared/CollapsibleHeader.vue';
import PartitionBlock from '../shared/PartitionBlock.vue';
import { useAlgPresetsStore } from '../../stores/algPresetsStore';
import { useDisplaySettingsStore } from '../../stores/displaySettingsStore';
import { useDragAndDrop } from '../../composables/useDragAndDrop';
import { useAlg } from '../../composables/useAlg';
import { useColorUtils } from '../../composables/useColorUtils';
const { mirrorColor, invertColor } = useColorUtils();

const isVisible = ref(true);
const confluenceVisible = ref(false);
const algStore = useAlgPresetsStore();
const displaySettingsStore = useDisplaySettingsStore();
const { onDragStart } = useDragAndDrop();
const { mirrorAlg, invertAlg } = useAlg();

// Drag starts only from the handle, but the whole row is shown as the drag image.
function onHandleDragStart(event: DragEvent, algEntry: { algorithm: string, name: string, color: string }) {
  onDragStart(event, algEntry);
  const row = (event.currentTarget as HTMLElement).parentElement;
  if (row && event.dataTransfer) {
    event.dataTransfer.setDragImage(row, 20, row.offsetHeight / 2);
  }
}

const defaultSwapPair: [string, string] = ["F", "B"];

function onMirrorAlg(algEntry: { algorithm: string, name: string, color: string }) {
  const mirroredAlg = mirrorAlg(algEntry.algorithm, defaultSwapPair);
  algStore.addPreset({
    algorithm: mirroredAlg.toString(),
    name: `Mirror ${algEntry.name}`,
    color: mirrorColor(algEntry.color)
  });
}

function onInvertAlg(algEntry: { algorithm: string, name: string, color: string }) {
  // Use Alg's invert method directly
  const invertedAlg = invertAlg(algEntry.algorithm)

  algStore.addPreset({
    algorithm: invertedAlg.toString(),
    name: `Inverse ${algEntry.name}`,
    color: invertColor(algEntry.color)
  });
}
</script>

<style scoped>
.algorithm-entry {
  display: flex;
  gap: 5px;
  align-items: center;
  padding: 5px;
  border: 1px dashed transparent;
}

/* Grip to pinch (XR) or grab (desktop) when dragging an alg onto the canvas */
.drag-handle {
  flex-shrink: 0;
  width: 32px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1.4rem;
  line-height: 1;
  color: var(--color-text-muted);
  background: transparent;
  border: 1px solid transparent;
  border-radius: var(--radius);
  cursor: grab;
  user-select: none;
  touch-action: none;
  transition: background-color 0.2s, border-color 0.2s;
}

/* Clear at rest, solid gray block on hover */
.drag-handle:hover {
  background: var(--color-surface);
  border-color: var(--color-border);
}

.drag-handle:active {
  cursor: grabbing;
}

/* At the far end of the row, away from the drag handle. Outlined until hovered so it reads as destructive without shouting. */
.delete-btn {
  flex-shrink: 0;
  width: 32px;
  height: 32px;
  margin-left: 6px;
  padding: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1rem;
  line-height: 1;
  cursor: pointer;
  color: var(--color-danger);
  background: transparent;
  border: 1px solid var(--color-danger);
  border-radius: var(--radius);
  transition: background-color 0.2s, color 0.2s;
}
.delete-btn:hover {
  background: var(--color-danger);
  color: var(--color-text-strong);
}

.mirror-btn,
.invert-btn {
  border: none;
  border-radius: 50%;
  width: 28px;
  height: 28px;
  flex-shrink: 0;
  padding: 0;
  font-weight: bold;
  font-size: 0.85rem;
  cursor: pointer;
  color: var(--color-text-strong);
  display: flex;
  align-items: center;
  justify-content: center;
  transition: filter 0.2s;
  background: var(--color-bg-deep);
}
.mirror-btn:hover,
.invert-btn:hover {
  filter: brightness(1.2);
}

.algorithm-entry:hover {
  border-color: var(--color-border);
}

.algorithm-entry input[type="text"] {
  flex-grow: 1;
  padding: 5px;
  background-color: var(--color-surface);
  color: var(--color-text);
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
}

.algorithm-entry input[type="text"]::placeholder {
  color: var(--color-text-muted);
}

.algorithm-entry input[type="color"] {
  padding: 0;
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  width: 30px;
  height: 30px;
  cursor: pointer;
  background-color: var(--color-surface);
}

.setting-item {
  margin: 8px 0;
  text-align: left;
}

.inline-setting {
  display: flex;
  align-items: center;
  gap: 8px;
}

.inline-setting label {
  margin: 0;
  white-space: nowrap;
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
}
</style>
