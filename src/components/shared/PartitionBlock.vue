<template>
  <div class="partition-block">
    <div 
      v-if="heading" 
      class="block-heading-wrapper" 
      :class="{ 'collapsible': collapsible }"
      @click="collapsible && toggle()"
    >
      <div class="block-heading">{{ heading }}</div>
      <span v-if="collapsible" class="chevron" :class="{ collapsed: !isExpanded }">▾</span>
    </div>
    <div v-if="!collapsible || isExpanded" class="block-content">
      <slot></slot>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';

const props = withDefaults(defineProps<{
  heading?: string;
  collapsible?: boolean;
  modelValue?: boolean;
}>(), {
  heading: '',
  collapsible: false,
  modelValue: true
});

const emit = defineEmits(['update:modelValue']);

const isExpanded = ref(props.modelValue);

watch(() => props.modelValue, (newVal) => {
  if (newVal !== undefined) {
    isExpanded.value = newVal;
  }
});

const toggle = () => {
  if (!props.collapsible) return;
  isExpanded.value = !isExpanded.value;
  emit('update:modelValue', isExpanded.value);
};
</script>

<style scoped>
/* A labeled group inside a submenu. Unshaded: the submenu headers already separate sections. */
.partition-block {
  padding: 0 var(--space-2);
  margin: var(--space-3) 0;
  text-align: left;
}

.block-heading-wrapper {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.block-heading-wrapper.collapsible {
  cursor: pointer;
  user-select: none;
}

.block-heading {
  font-size: var(--text-md);
  color: var(--color-text-muted);
  font-weight: 600;
}

.block-heading-wrapper + .block-content {
  margin-top: var(--space-2);
}

.block-content :deep(.setting-item) {
  margin: var(--space-2) 0;
  padding-left: 0;
}

.block-content :deep(.inline-setting) {
  gap: var(--space-2);
}
</style>
