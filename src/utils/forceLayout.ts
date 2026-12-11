import { Group } from 'three';
import type { BackwardEdgeMode } from '../stores/displaySettingsStore';

// Layout forces shared by /3d and /vr, which share layout units (saved layouts move
// between them). d3's defaults (link distance 30, charge -30, no collision) left cubes
// almost touching: a /vr cube is 27 units across, a /3d cube 15. A leaf has one link
// and little charge, so nothing kept other nodes off it.

// Rest length of a link, centre to centre. Graph size grows roughly with this.
export const LINK_DISTANCE = 50;
// Many-body repulsion between all nodes (negative repels).
export const CHARGE_STRENGTH = -60;
// Nodes closer than this, centre to centre, are pushed apart (a /vr cube's diagonal is ~47).
export const MIN_SEPARATION = 45;
// Fraction of an overlap the collide force corrects per tick (d3's forceCollide default is 1).
const COLLIDE_STRENGTH = 0.7;

interface SimNode {
  x?: number;
  y?: number;
  z?: number;
  vx?: number;
  vy?: number;
  vz?: number;
}

// A 3D collide force. d3-force-3d has forceCollide, but it's only a transitive
// dependency; the graphs are small, so all-pairs is fine.
function collideForce(radius: number, strength = COLLIDE_STRENGTH) {
  let nodes: SimNode[] = [];
  const force = () => {
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i];
      for (let j = i + 1; j < nodes.length; j++) {
        const b = nodes[j];
        let dx = (b.x ?? 0) + (b.vx ?? 0) - (a.x ?? 0) - (a.vx ?? 0);
        let dy = (b.y ?? 0) + (b.vy ?? 0) - (a.y ?? 0) - (a.vy ?? 0);
        let dz = (b.z ?? 0) + (b.vz ?? 0) - (a.z ?? 0) - (a.vz ?? 0);
        let d2 = dx * dx + dy * dy + dz * dz;
        if (d2 >= radius * radius) continue;
        if (d2 === 0) {
          // Coincident: split along a small random direction.
          dx = Math.random() - 0.5;
          dy = Math.random() - 0.5;
          dz = Math.random() - 0.5;
          d2 = dx * dx + dy * dy + dz * dz;
        }
        const d = Math.sqrt(d2);
        const push = (((radius - d) / d) * strength) / 2;
        dx *= push;
        dy *= push;
        dz *= push;
        a.vx = (a.vx ?? 0) - dx;
        a.vy = (a.vy ?? 0) - dy;
        a.vz = (a.vz ?? 0) - dz;
        b.vx = (b.vx ?? 0) + dx;
        b.vy = (b.vy ?? 0) + dy;
        b.vz = (b.vz ?? 0) + dz;
      }
    }
  };
  force.initialize = (n: SimNode[]) => {
    nodes = n;
  };
  return force;
}

// Applies the forces to a three-forcegraph / 3d-force-graph instance.
export function applyLayoutForces(graph: any) {
  graph.d3Force('link')?.distance(LINK_DISTANCE);
  graph.d3Force('charge')?.strength(CHARGE_STRENGTH);
  graph.d3Force('collide', collideForce(MIN_SEPARATION));
}

// --- Backward links ----------------------------------------------------------------
// Links marked `backward` (child → parent, see markBackwardLinks) lie on top of the edge they
// reverse. 'hide' drops them, line and arrowhead. 'arrow' keeps the arrowhead (drawn
// separately by three-forcegraph) and replaces the line with an empty Group: nothing is
// drawn and nothing can be picked, so hovering the tree edge underneath still finds it.
// They still pull in the layout either way.

export const BACKWARD_EDGE_LABELS: Record<BackwardEdgeMode, string> = {
  show: 'Show',
  arrow: 'Arrowhead only',
  hide: 'Hide',
};

export function backwardLinkStyle(mode: BackwardEdgeMode) {
  return {
    linkVisibility: (link: any) => mode !== 'hide' || !link.backward,
    // A falsy result keeps three-forcegraph's own line.
    linkThreeObject: (link: any) => (mode === 'arrow' && link.backward ? new Group() : undefined),
  };
}
