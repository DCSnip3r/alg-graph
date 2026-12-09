<template>
  <div class="submenu">
    <CollapsibleHeader title="Display and Layout" v-model="isVisible" />

    <div v-if="isVisible" class="submenu-layout submenu-body">
      <!-- Display Toggles -->
      <PartitionBlock heading="Node & Label Style">
        <div class="setting-item">
          <div class="inline-setting">
            <label for="twisty-node-size">Twisty Node Size: {{ displaySettingsStore.twistyNodeSize }}px</label>
            <input
              id="twisty-node-size"
              type="range"
              min="100"
              max="450"
              step="10"
              v-model.number="displaySettingsStore.twistyNodeSize"
            />
          </div>
        </div>
        <div class="setting-item inline-setting">
          <label for="colorized-edge-labels">
            <input 
              id="colorized-edge-labels"
              type="checkbox" 
              v-model="displaySettingsStore.showColorizedEdgeLabels" 
            />
            Show colorized edge labels
          </label>
        </div>
        <div class="setting-item inline-setting">
          <label for="visualization-mode">Visualization Mode:</label>
          <select id="visualization-mode" v-model="displaySettingsStore.twistyVisualizationMode">
            <option value="3D">3D</option>
            <option value="experimental-2D-LL">Experimental 2D LL</option>
          </select>
        </div>
      </PartitionBlock>

      <PartitionBlock heading="Layout Adjustments" :collapsible="true">
        <!-- Label column on the left, controls on the right. Explanations are tooltips on the labels. -->
        <div class="layout-grid">
          <span class="row-label" title="Multiply all node coordinates around the origin to tighten or expand spacing">Scale spacing</span>
          <div class="row">
            <button @click="scaleDown" class="scale-button btn-neutral" aria-label="Scale graph down" title="Scale 90%">-</button>
            <span class="scale-display" title="Current cumulative scale">{{ currentScale.toFixed(2) }}x</span>
            <button @click="scaleUp" class="scale-button btn-neutral" aria-label="Scale graph up" title="Scale 110%">+</button>
          </div>

          <span class="row-label" title="Align every node to the nearest multiple of the grid size">Snap to grid</span>
          <div class="row">
            <label class="input-with-unit" title="Grid size (pixels)">
              <input id="grid-size-input" type="number" v-model.number="gridSize" min="5" step="5" class="mini-input" aria-label="Grid size in pixels" @input="onGridSizeInput" />
              <span class="unit">px</span>
            </label>
            <button @click="emit('snap-to-grid-request', gridSize)" class="snap-button btn-neutral" aria-label="Snap all nodes to grid" title="Snap nodes">Snap</button>
          </div>

          <span class="row-label" title="Reposition nodes into hierarchical layers">Auto arrange</span>
          <div class="row">
            <select v-model="direction" class="mini-select" aria-label="Layout direction" title="Direction">
              <option value="TB">Top↓</option>
              <option value="BT">Bottom↑</option>
              <option value="LR">Left→</option>
              <option value="RL">Right←</option>
            </select>
            <select v-model="ranker" class="mini-select" aria-label="Ranker" title="Ranker">
              <option value="tight-tree">Tight</option>
              <option value="network-simplex">Simplex</option>
              <option value="longest-path">Longest</option>
            </select>
            <select v-model="align" class="mini-select" aria-label="Align" title="Align">
              <option :value="undefined">Align Auto</option>
              <option value="UL">UL</option>
              <option value="UR">UR</option>
              <option value="DL">DL</option>
              <option value="DR">DR</option>
            </select>
          </div>

          <span></span>
          <div class="row">
            <label class="input-with-unit" title="Node separation (pixels)">
              <input type="number" v-model.number="nodeSep" min="10" step="10" class="mini-input" aria-label="Node separation" />
              <span class="unit">node px</span>
            </label>
            <label class="input-with-unit" title="Rank separation (pixels)">
              <input type="number" v-model.number="rankSep" min="20" step="20" class="mini-input" aria-label="Rank separation" />
              <span class="unit">rank px</span>
            </label>
            <button @click="applyCustomLayout" class="apply-button mini" aria-label="Apply hierarchical layout" title="Apply layout">Apply</button>
          </div>

          <span></span>
          <p class="warn">Overwrites your manual layout. Save first.</p>
        </div>
      </PartitionBlock>

 
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import CollapsibleHeader from '../shared/CollapsibleHeader.vue';
import PartitionBlock from '../shared/PartitionBlock.vue';
import { useDisplaySettingsStore } from '../../stores/displaySettingsStore';

const emit = defineEmits(['custom-layout-request', 'snap-to-grid-request', 'scale-graph-request']);

const isVisible = ref(false);
// Layout controls state
const direction = ref<'TB' | 'BT' | 'LR' | 'RL'>('TB');
const ranker = ref<'tight-tree' | 'network-simplex' | 'longest-path'>('tight-tree');
const nodeSep = ref(80);
const rankSep = ref(160);
const align = ref<'UL' | 'UR' | 'DL' | 'DR' | undefined>(undefined);

// Display settings store
const displaySettingsStore = useDisplaySettingsStore();

// New: gridSize syncs with twisty node size until user overrides
const gridSize = ref(displaySettingsStore.twistyNodeSize);
const userModifiedGridSize = ref(false);
watch(() => displaySettingsStore.twistyNodeSize, (v) => { if (!userModifiedGridSize.value) gridSize.value = v; });
function onGridSizeInput() { userModifiedGridSize.value = true; }

// Graph scaling state
const currentScale = ref(1);
function scaleGraph(factor: number) {
  currentScale.value = +(currentScale.value * factor).toFixed(3);
  emit('scale-graph-request', { factor });
}
function scaleDown() { scaleGraph(0.9); }
function scaleUp() { scaleGraph(1.1); }

function applyCustomLayout() {
  emit('custom-layout-request', { direction: direction.value, ranker: ranker.value, nodeSep: nodeSep.value, rankSep: rankSep.value, align: align.value });
}
</script>

<style scoped>
.submenu-layout { display:flex; flex-direction:column; }
.layout-grid { display:grid; grid-template-columns:max-content 1fr; align-items:center; gap:var(--space-2) var(--space-3); text-align:left; }
.row { display:flex; align-items:center; gap:var(--space-2); flex-wrap:wrap; }
.row-label { font-size:var(--text-md); cursor:help; }
.warn { margin:0; font-size:var(--text-sm); color:var(--color-warning); }
.mini-input, .mini-select { font-size:var(--text-sm); padding:2px var(--space-2); height:32px; box-sizing:border-box; }
.snap-button, .apply-button.mini { height:32px; padding:0 var(--space-3); font-size:var(--text-sm); }
.scale-button { width:32px; height:32px; padding:0; font-size:var(--text-lg); line-height:1; display:flex; align-items:center; justify-content:center; }
.scale-display { font-size:var(--text-sm); min-width:40px; text-align:center; background:var(--color-surface); padding:2px var(--space-1); border-radius:var(--radius); }
.input-with-unit { display:inline-flex; align-items:center; gap:2px; background:var(--color-surface); padding:0 var(--space-1); border-radius:var(--radius); }
.input-with-unit .mini-input { border:none; background:transparent; width:56px; }
.input-with-unit .unit { font-size:var(--text-xs); color:var(--color-text-muted); }

.setting-item {
  margin: var(--space-2) 0;
  text-align: left;
}

.inline-setting {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.inline-setting label {
  margin: 0;
  white-space: nowrap;
  display: flex;
  align-items: center;
  gap: var(--space-2);
  cursor: pointer;
}
</style>
