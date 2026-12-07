import {
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Color,
  Matrix4,
  MeshBasicMaterial,
  type Object3D,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** One material for every baked cube: sticker colours live in the vertex colours. */
export const bakedCubeMaterial = new MeshBasicMaterial({ vertexColors: true });

/**
 * Merges a cubing.js puzzle object (about 134 meshes, 13 materials) into one
 * vertex-coloured geometry, so a cube costs one draw call instead of ~134.
 *
 * The result is a snapshot of the pieces as they are now. cubing.js only moves the
 * pieces into the alg's state (setup included) when its player renders, so let the
 * players render before baking; see bakeAllCubes in ForceGraphVR.vue.
 * Hint stickers (transparent, back-side) are dropped and the translucent core
 * becomes opaque black. Geometry is copied into this app's three.js, since
 * cubing.js brings its own copy.
 */
export function bakeCube(src: Object3D): BufferGeometry | null {
  src.updateMatrixWorld(true);
  const toSrc = new Matrix4().copy(src.matrixWorld as any).invert();
  const parts: BufferGeometry[] = [];

  src.traverse((obj: any) => {
    if (!obj.isMesh || !obj.geometry?.attributes?.position) return;
    for (let p = obj; p && p !== src; p = p.parent) if (!p.visible) return;

    const materials: any[] = Array.isArray(obj.material) ? obj.material : [obj.material];
    const isHint = (m: any) => !m || (m.transparent && m.side === BackSide);
    if (materials.every(isHint)) return;

    const source = obj.geometry;
    const pos = source.attributes.position;
    let geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(Float32Array.from(pos.array as ArrayLike<number>), pos.itemSize));
    if (source.index) geo.setIndex(Array.from(source.index.array as ArrayLike<number>));
    for (const g of source.groups ?? []) geo.addGroup(g.start, g.count, g.materialIndex);
    if (geo.index) geo = geo.toNonIndexed();
    geo.applyMatrix4(new Matrix4().multiplyMatrices(toSrc, obj.matrixWorld));

    const count = geo.attributes.position.count;
    const colors = new Float32Array(count * 3);
    const keep = new Uint8Array(count);
    const ranges = geo.groups.length && Array.isArray(obj.material)
      ? geo.groups.map((g) => ({ start: g.start, end: Math.min(g.start + g.count, count), m: materials[g.materialIndex ?? 0] }))
      : [{ start: 0, end: count, m: materials[0] }];
    const c = new Color();
    for (const { start, end, m } of ranges) {
      if (isHint(m)) continue;
      c.setRGB(m.color?.r ?? 0, m.color?.g ?? 0, m.color?.b ?? 0);
      for (let i = start; i < end; i++) {
        colors[i * 3] = c.r;
        colors[i * 3 + 1] = c.g;
        colors[i * 3 + 2] = c.b;
        keep[i] = 1;
      }
    }

    // Drop vertices that belonged to hint-sticker groups (whole triangles, since non-indexed).
    const positions = geo.attributes.position.array as Float32Array;
    const outPos: number[] = [];
    const outCol: number[] = [];
    for (let i = 0; i < count; i++) {
      if (!keep[i]) continue;
      outPos.push(positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]);
      outCol.push(colors[i * 3], colors[i * 3 + 1], colors[i * 3 + 2]);
    }
    if (!outPos.length) return;
    const part = new BufferGeometry();
    part.setAttribute('position', new BufferAttribute(new Float32Array(outPos), 3));
    part.setAttribute('color', new BufferAttribute(new Float32Array(outCol), 3));
    parts.push(part);
  });

  if (!parts.length) return null;
  const merged = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  merged?.computeBoundingSphere();
  return merged;
}
