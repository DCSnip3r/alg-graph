import { defineStore } from 'pinia';
import { shallowRef } from 'vue';
import type { Node, Edge } from '@vue-flow/core';

export const useGraphDataStore = defineStore('graphData', () => {
  // A snapshot handed between views, only ever replaced whole. shallowRef keeps the plain
  // Node[] / Edge[] types: a deep ref's unwrapped Vue Flow types are too deep for vue-tsc
  // (TS2589 in AlgGraph's setNodes call) and deep reactivity is not needed here.
  const nodes = shallowRef<Node[]>([]);
  const edges = shallowRef<Edge[]>([]);

  function setGraphData(newNodes: Node[], newEdges: Edge[]) {
    nodes.value = newNodes;
    edges.value = newEdges;
  }

  function clearGraphData() {
    nodes.value = [];
    edges.value = [];
  }

  return {
    nodes,
    edges,
    setGraphData,
    clearGraphData,
  };
});
