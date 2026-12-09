<template>
  <div class="menu-overlay" :class="{ 'is-collapsed': !isVisible }">
    <div class="menu-header" @click="toggleVisibility">
      <span class="menu-title">Alg Graph</span>
      <div class="header-controls">
        <button
          class="help-btn btn-neutral"
          :class="{ active: showHelp }"
          @click.stop="toggleHelp"
          aria-label="How to use"
          title="How to use"
        >?</button>
        <span class="chevron" :class="{ collapsed: !isVisible }" :title="isVisible ? 'Collapse menu' : 'Expand menu'">▾</span>
      </div>
    </div>
    <div v-show="isVisible" class="menu-content-wrapper">
      <HelpCard v-if="showHelp" @close="showHelp = false" />
      <div class="quick-actions">
        <button class="action-btn btn-neutral" @click="emit('render-3d-request')" title="Open the 3D force graph viewer">
          🎨 Render in 3D
        </button>
        <button class="action-btn btn-neutral" @click="emit('render-vr-request')" title="Open the graph in WebXR (AR passthrough or VR) for a headset browser">
          🥽 Render in VR
        </button>
        <button class="action-btn btn-neutral" @click="emit('open-tree-generator')" title="Build many nodes at once from a list of algs">
          🌳 Tree Generator
        </button>
      </div>
      <AlgorithmsSubmenu />
      <GraphSavingSubmenu 
        :saveStatus="props.saveStatus" 
        @save-graph-request="emit('save-graph-request', $event)"
        @load-graph-request="emit('load-graph-request', $event)"
        @load-graph-from-file-request="emit('load-graph-from-file-request', $event)"
      />
      <DisplayAndLayoutSubmenu
        @auto-layout-request="emit('auto-layout-request')"
        @custom-layout-request="emit('custom-layout-request', $event)"
        @snap-to-grid-request="emit('snap-to-grid-request', $event)"
        @scale-graph-request="emit('scale-graph-request', $event)"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useCollapsible } from '../composables/useCollapsible';
import HelpCard from './HelpCard.vue';
import AlgorithmsSubmenu from './submenus/AlgorithmsSubmenu.vue';
import GraphSavingSubmenu from './submenus/GraphSavingSubmenu.vue';
import DisplayAndLayoutSubmenu from './submenus/DisplayAndLayoutSubmenu.vue';

const props = defineProps<{
  saveStatus: { message: string, type: 'success' | 'error' } | null;
}>();

const emit = defineEmits(['save-graph-request', 'load-graph-request', 'load-graph-from-file-request', 'auto-layout-request', 'custom-layout-request', 'snap-to-grid-request', 'scale-graph-request', 'render-3d-request', 'render-vr-request', 'open-tree-generator']);

const { isVisible, toggleVisibility } = useCollapsible(true);

const showHelp = ref(false);
// The ? opens the menu too, so help is never hidden behind a collapsed panel
function toggleHelp() {
  showHelp.value = !showHelp.value;
  if (showHelp.value && !isVisible.value) toggleVisibility();
}
</script>

<style scoped>
.menu-overlay {
  position: absolute;
  top: 10px;
  left: 10px;
  /* Scroll inside the panel instead of running off the bottom of the screen */
  max-height: calc(100vh - 20px);
  overflow-y: auto;
  box-sizing: border-box;
  background-color: var(--color-panel);
  border: 1px solid var(--color-border-subtle);
  padding: var(--space-2) var(--space-3) var(--space-3);
  z-index: 1000;
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  color: var(--color-text);
  border-radius: var(--radius);
  transition: padding 0.2s ease-in-out, background-color 0.2s ease-in-out, border-color 0.2s ease-in-out;
  min-width: fit-content;
}

.menu-overlay.is-collapsed {
  padding: 0;
  background-color: transparent;
  border-color: transparent;
  gap: 0;
  overflow: visible;
}

.menu-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-2);
  cursor: pointer;
  font-weight: bold;
  font-size: var(--text-lg);
  line-height: 1.2;
  user-select: none;
}

.header-controls {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.help-btn {
  width: 32px;
  height: 32px;
  padding: 0;
  border-radius: 50%;
  font-weight: bold;
  font-size: var(--text-md);
}

.help-btn.active {
  background-color: var(--color-primary);
  border-color: var(--color-primary);
  color: var(--color-text-strong);
}

.menu-content-wrapper {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

/* Primary actions, sized for touch and XR hand pointers */
.quick-actions {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: var(--space-2);
}

.action-btn {
  min-height: 48px;
  padding: var(--space-2) var(--space-3);
  font-size: var(--text-md);
  font-weight: 600;
  white-space: nowrap;
}
</style>
