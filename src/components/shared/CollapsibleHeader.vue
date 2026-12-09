<template>
  <div class="collapsible-header" :class="{ open: modelValue }" @click="toggle">
    <h4>{{ title }}</h4>
    <span class="chevron" :class="{ collapsed: !modelValue }">▾</span>
  </div>
</template>

<script setup lang="ts">
const props = defineProps<{
  title: string;
  modelValue: boolean;
}>();

const emit = defineEmits(['update:modelValue']);

const toggle = () => {
  emit('update:modelValue', !props.modelValue);
};
</script>

<style scoped>
/* Section band: marks where each submenu starts */
.collapsible-header {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-2) var(--space-3);
  background: var(--color-bg-deep);
  border-radius: var(--radius);
  cursor: pointer;
  user-select: none;
}

/* Square the corner the content's left line runs down from */
.collapsible-header.open {
  border-bottom-left-radius: 0;
}

.collapsible-header h4 {
  margin: 0;
  font-size: var(--text-lg);
  font-weight: bold;
  line-height: 1.2;
}
</style>
