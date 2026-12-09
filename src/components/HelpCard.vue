<template>
  <div class="help-card">
    <div class="help-header">
      <h4>How to use</h4>
      <button class="close-btn btn-neutral" @click="emit('close')" aria-label="Close help" title="Close help">✕</button>
    </div>

    <p>
      This tool allows you to visualize the algorithm state space of a 3x3x3 cube. Nodes display the state of a cube that is is solved by applying the specified algorithm. You can link nodes together to combine their algorithms and explore the resulting cube states.
    </p>

    <h5>Building a graph</h5>
    <ul>
      <li>Drag an algorithm's <strong>⠿</strong> handle onto the canvas to add a node.</li>
      <li>Connect a parent node's blue handle to the new node's red handle to prepend the parent nodes' moves to the new node.</li>
      <li>The red handle is incoming; blue handles are outgoing.</li>
      <li>Click a handle to make it the incoming handle.</li>
      <li>Use <strong>M</strong> to add the mirrored algorithm or <strong>i</strong> to add its inverse.</li>
      <li>You can also start with an example under Graph Management.</li>
    </ul>

    <h5>Confluence</h5>
    <ul>
      <li>Different algorithms can reach the same cube state. In Confluence Settings, choose whether to draw a dashed link to the matching node, move the nodes together, or remove the duplicate.</li>
      <li>AUF matching also treats states as the same when they differ only by U, U' or U2.</li>
    </ul>

    <h5>Tree Generator</h5>
    <ul>
      <li>Choose a root node and enter one algorithm per line for each level. Each node gets a child for every algorithm on the next level.</li>
      <li>End an algorithm with <code>;</code> to stop that branch.</li>
      <li>Use <code>U_branch</code> to add U, U' and U2 children.</li>
      <li>Commutators and conjugates, such as <code>[R, U]</code>, are supported.</li>
    </ul>

    <h5>3D, VR and AR</h5>
    <ul>
      <li><strong>Render in 3D</strong> opens the graph in a 3D layout in your browser.</li>
      <li><strong>Render in VR</strong> opens it in your headset browser. Choose passthrough AR or VR.</li>
      <li>In the headset, pinch or use the trigger on a cube to move it. Pinch elsewhere to move and turn the graph. Point at a cube or link to see its algorithm.</li>
    </ul>
  </div>
</template>

<script setup lang="ts">
const emit = defineEmits<{ close: [] }>();
</script>

<style scoped>
/*
 * Fill the menu's width without setting it: width 0 keeps the long text from
 * widening the shrink-to-fit panel, min-width 100% stretches the card to the panel.
 */
.help-card {
  width: 0;
  min-width: 100%;
  box-sizing: border-box;
  padding: var(--space-2) var(--space-3) var(--space-3);
  background: var(--color-bg-deep);
  border-radius: var(--radius);
  text-align: left;
  font-size: var(--text-md);
  line-height: 1.4;
}

.help-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.help-card h4 {
  margin: 0;
  font-size: var(--text-lg);
}

.help-card p {
  margin: var(--space-2) 0 0;
}

.help-card h5 {
  margin: var(--space-3) 0 var(--space-1);
  font-size: var(--text-md);
  color: var(--color-text-muted);
}

.help-card ul {
  margin: 0;
  padding-left: var(--space-4);
}

.help-card li + li {
  margin-top: var(--space-1);
}

.help-card code {
  background: var(--color-surface);
  padding: 0 var(--space-1);
  border-radius: var(--radius);
}

.close-btn {
  width: 32px;
  height: 32px;
  padding: 0;
}
</style>
