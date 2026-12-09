import { defineStore } from 'pinia';
import { shallowRef } from 'vue';
import type { Node, Edge } from '@vue-flow/core';

export interface Pos3D {
  x: number;
  y: number;
  z: number;
}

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

  // Stores 3D layout positions on the nodes (data.pos3d). The 2D editor picks up this
  // snapshot on return, and its save/export keep node data, so the layout persists
  // with the graph. Nodes missing from `positions` keep what they had.
  function saveLayout(positions: Map<string, Pos3D>) {
    nodes.value = nodes.value.map((node) => {
      const pos = positions.get(node.id);
      return pos ? { ...node, data: { ...node.data, pos3d: pos } } : node;
    });
  }

  function clearGraphData() {
    nodes.value = [];
    edges.value = [];
  }

  return {
    nodes,
    edges,
    setGraphData,
    saveLayout,
    clearGraphData,
  };
});
