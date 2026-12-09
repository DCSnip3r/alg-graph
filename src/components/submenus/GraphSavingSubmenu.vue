<template>
  <div class="submenu">
    <CollapsibleHeader title="Graph Management" v-model="isVisible" />
    <div v-if="isVisible" class="submenu-content submenu-body">
      <PartitionBlock heading="Examples">
        <ul v-if="exampleGraphs.length > 0" class="example-graph-list">
          <li v-for="eg in exampleGraphs" :key="eg.name">
            <button @click="handleLoadExampleGraph(eg.graph)" class="example-graph-chip-button" :title="`Load ${eg.name}`">
              {{ eg.name }}
            </button>
          </li>
        </ul>
        <p v-else class="empty">No example graphs found.</p>
      </PartitionBlock>

      <PartitionBlock heading="My Graphs">
        <div class="save-graph-controls">
          <input type="text" v-model="graphNameToSave" placeholder="Graph name" @keyup.enter="handleSaveGraph">
          <button @click="handleSaveGraph" class="save-graph-button" title="Save the current graph in this browser">Save</button>
          <input type="file" ref="fileInputRef" @change="handleFileUpload" accept=".json" style="display: none;">
          <button @click="triggerFileInput" class="upload-button btn-neutral" title="Load a graph from a .json file">Upload</button>
        </div>
        <div v-if="props.saveStatus && props.saveStatus.type === 'success'" class="save-feedback success">
          {{ props.saveStatus.message }}
        </div>

        <ul v-if="savedGraphsStore.savedGraphsManifest.length > 0" class="saved-graph-list">
          <li v-for="graph in savedGraphsStore.savedGraphsManifest" :key="graph.name" class="saved-graph-entry">
            <span class="saved-graph-name">
              {{ graph.name }}
              <span class="saved-graph-date">{{ new Date(graph.savedAt).toLocaleDateString() }}</span>
            </span>
            <div class="saved-graph-actions">
              <button @click="handleLoadGraph(graph.name)">Load</button>
              <button @click="handleDownloadGraph(graph.name)" class="btn-neutral" title="Download as .json">Download</button>
              <button @click="handleDeleteGraph(graph.name)" class="btn-danger-outline" :title="`Delete ${graph.name}`">Delete</button>
            </div>
          </li>
        </ul>
      </PartitionBlock>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import CollapsibleHeader from '../shared/CollapsibleHeader.vue';
import PartitionBlock from '../shared/PartitionBlock.vue';
import { useSavedGraphsStore } from '../../stores/savedGraphsStore';
import { useGraphManagement } from '../../composables/useGraphManagement';

const isVisible = ref(true);
const props = defineProps<{
  saveStatus: { message: string, type: 'success' | 'error' } | null;
}>();

const emit = defineEmits(['save-graph-request', 'load-graph-request', 'load-graph-from-file-request']);

const savedGraphsStore = useSavedGraphsStore();
const {
  graphNameToSave,
  fileInputRef,
  handleSaveGraph,
  handleLoadGraph,
  handleDownloadGraph,
  handleDeleteGraph,
  triggerFileInput,
  handleFileUpload,
  exampleGraphs,
  handleLoadExampleGraph // import from useGraphManagement
} = useGraphManagement(emit);
</script>

<style scoped>
.save-graph-controls {
  display: flex;
  gap: var(--space-2);
  align-items: center;
}

.save-graph-controls input[type="text"] {
  flex-grow: 1;
  min-width: 0;
  padding: var(--space-1) var(--space-2);
  height: 32px;
  box-sizing: border-box;
  background-color: var(--color-surface);
  color: var(--color-text);
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
}

.save-graph-button,
.upload-button {
  height: 32px;
  padding: 0 var(--space-3);
  font-size: var(--text-md);
}

.save-feedback {
  margin-top: var(--space-2);
  padding: var(--space-1);
  border-radius: var(--radius);
  font-size: var(--text-md);
  text-align: center;
}

.save-feedback.success {
  background-color: var(--color-success);
  color: var(--color-text-strong);
}

.saved-graph-list {
  margin: var(--space-2) 0 0;
  padding: 0;
  list-style: none;
}

.saved-graph-entry {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-1) 0;
  font-size: var(--text-md);
}

.saved-graph-date {
  margin-left: var(--space-1);
  font-size: var(--text-sm);
  color: var(--color-text-muted);
}

.saved-graph-actions {
  display: flex;
  gap: var(--space-1);
}

.saved-graph-actions button {
  padding: var(--space-1) var(--space-2);
  font-size: var(--text-sm);
}

.empty {
  margin: 0;
  font-size: var(--text-md);
  color: var(--color-text-muted);
}

/* Three equal columns of tall targets for XR hand pointers */
.example-graph-list {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: var(--space-2);
  list-style: none;
  padding: 0;
  margin: 0;
}

.example-graph-chip-button {
  width: 100%;
  min-height: 44px;
  padding: var(--space-1) var(--space-2);
  background: var(--color-chip-bg);
  color: var(--color-chip-text);
  border-radius: var(--radius-pill);
  font-size: var(--text-lg);
  font-weight: 500;
  line-height: 1.2;
}

.example-graph-chip-button:hover {
  background: var(--color-chip-bg-hover);
}
</style>
