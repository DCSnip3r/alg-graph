import { createRouter, createWebHashHistory } from 'vue-router';
import AlgGraph from '../components/AlgGraph.vue';

const routes = [
  {
    path: '/',
    name: 'AlgGraph',
    component: AlgGraph,
  },
  {
    path: '/3d',
    name: 'ForceGraph3D',
    // Lazy so the 3D/VR libraries stay out of the 2D editor's initial load.
    component: () => import('../components/ForceGraph3D.vue'),
  },
];

const router = createRouter({
  history: createWebHashHistory(),
  routes,
});

export default router;
