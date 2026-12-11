import type { Node, Edge } from '@vue-flow/core';
import { Quaternion, Vector3 } from 'three';
import { useAlgPresetsStore } from '../stores/algPresetsStore';

export interface ForceGraphNode {
  id: string;
  name: string;
  alg?: string;
  val?: number;
  collapsed?: boolean;
  // Seeded from a saved 3D layout (node.data.pos3d); the simulation starts from here.
  x?: number;
  y?: number;
  z?: number;
}

export interface ForceGraphLink {
  source: string;
  target: string;
  label?: string;
  color?: string;
  // A confluence edge (dashed in 2D): informational, not part of the alg tree.
  confluence?: boolean;
  // Points from a node back to its parent (markBackwardLinks).
  backward?: boolean;
}

export interface ForceGraphData {
  nodes: ForceGraphNode[];
  links: ForceGraphLink[];
}

/**
 * Converts Vue Flow graph data to vue-force-graph format
 */
export function convertToForceGraphData(
  nodes: Node[],
  edges: Edge[]
): ForceGraphData {
  const algPresetsStore = useAlgPresetsStore();

  // Helper function to get color for an algorithm
  const getColorForAlgorithm = (algorithm: string): string => {
    const preset = algPresetsStore.presets.find(p => p.algorithm === algorithm);
    return preset?.color || '#999999'; // Default gray if no match
  };

  // Convert nodes
  const forceNodes: ForceGraphNode[] = nodes.map((node) => {
    const isCollapsed = node.data?.collapsed || false;
    const pos3d = node.data?.pos3d;
    return {
      id: node.id,
      name: node.data?.alg || node.data?.label || node.id, // Use full algorithm path (alg) instead of just label
      alg: node.data?.alg || '',
      val: isCollapsed ? 3 : 10, // Smaller size for collapsed nodes
      collapsed: isCollapsed,
      ...(pos3d ? { x: pos3d.x, y: pos3d.y, z: pos3d.z } : {}),
    };
  });

  // Convert edges to links
  const forceLinks: ForceGraphLink[] = edges.map((edge) => {
    const algorithm = edge.data?.algorithm || '';
    return {
      source: edge.source,
      target: edge.target,
      label: String(algorithm),
      color: getColorForAlgorithm(String(algorithm)),
      ...(edge.type === 'confluence' ? { confluence: true } : {}),
    };
  });
  markBackwardLinks(forceLinks);

  return {
    nodes: forceNodes,
    links: forceLinks,
  };
}

/**
 * Reads the current layout positions off force-graph nodes, for saving. `turn` rotates
 * them about the origin first, so the saved layout faces the default view (looking down
 * -z, y up) the way it faced the user when saved. Loading recentres the graph, so only
 * the rotation matters.
 */
export function layoutPositions(
  nodes: Array<{ id: string; x?: number; y?: number; z?: number }>,
  turn?: Quaternion
): Map<string, { x: number; y: number; z: number }> {
  const positions = new Map<string, { x: number; y: number; z: number }>();
  const p = new Vector3();
  const round = (v: number) => Math.round(v * 100) / 100;
  for (const n of nodes) {
    if (n.x === undefined || n.y === undefined || n.z === undefined) continue;
    p.set(n.x, n.y, n.z);
    if (turn) p.applyQuaternion(turn);
    positions.set(n.id, { x: round(p.x), y: round(p.y), z: round(p.z) });
  }
  return positions;
}

/** A force-graph link end: an id before the layout starts, the node object after. */
export const endId = (end: any): string => (typeof end === 'object' ? end.id : end);

/**
 * Every node with a path to `id`, including `id`: a walk back along incoming links,
 * confluence links included. A link is on some such path exactly when its target is
 * in the set.
 */
export function ancestorsOf(id: string, links: Array<{ source: any; target: any }>): Set<string> {
  const incoming = new Map<string, string[]>();
  for (const l of links) {
    const t = endId(l.target);
    if (!incoming.has(t)) incoming.set(t, []);
    incoming.get(t)!.push(endId(l.source));
  }
  const seen = new Set([id]);
  const queue = [id];
  while (queue.length) {
    for (const s of incoming.get(queue.pop()!) ?? []) {
      if (!seen.has(s)) {
        seen.add(s);
        queue.push(s);
      }
    }
  }
  return seen;
}

/**
 * Marks links that point from a node back to its parent (the source of its incoming
 * tree link), e.g. a confluence edge from a node that undoes its parent's alg. Drawn
 * as-is it lies on top of the parent → child edge.
 */
export function markBackwardLinks(links: ForceGraphLink[]): void {
  const parentOf = new Map<string, string>();
  for (const l of links) if (!l.confluence) parentOf.set(endId(l.target), endId(l.source));
  for (const l of links) l.backward = parentOf.get(endId(l.source)) === endId(l.target) || undefined;
}
