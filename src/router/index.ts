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
  {
    path: '/vr',
    name: 'ForceGraphVR',
    // Lazy for the same reason; A-Frame loads only when this route opens.
    component: () => import('../components/ForceGraphVR.vue'),
  },
];

const router = createRouter({
  history: createWebHashHistory(),
  routes,
});

export default router;
