import * as THREE from 'three';

// ToonBuilder bakes the garden and mountain into static world-space, front-
// sided batches. Nearby primitives tend to be consecutive within each batch.
// Index those runs without splitting draw calls or changing triangle order.
export function createGroundPicker(meshes: THREE.Mesh[]) {
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const hit = new THREE.Vector3();
  const batches = meshes.map(({ geometry }) => {
    const positions = geometry.getAttribute('position');
    const indices = geometry.index;
    const count = indices?.count ?? positions.count;
    const read = (i: number, target: THREE.Vector3) =>
      target.fromBufferAttribute(positions, indices ? indices.getX(i) : i);
    const blocks = [];
    const bounds = new THREE.Box3();
    const stride = 128 * 3;
    for (let start = 0; start < count; start += stride) {
      const end = Math.min(start + stride, count);
      const box = new THREE.Box3();
      for (let i = start; i < end; i++) box.expandByPoint(read(i, a));
      blocks.push({ start, end, box });
      bounds.union(box);
    }
    // Reuse the scan for conservative frustum culling on the first render.
    geometry.boundingSphere ??= bounds.getBoundingSphere(new THREE.Sphere());
    return { bounds, blocks, read };
  });

  return (ray: THREE.Ray) => {
    let nearest = Infinity;
    let point: THREE.Vector3 | undefined;
    for (const { bounds, blocks, read } of batches) {
      if (!ray.intersectsBox(bounds)) continue;
      for (const { start, end, box } of blocks) {
        if (!ray.intersectsBox(box)) continue;
        for (let i = start; i < end; i += 3) {
          read(i, a);
          read(i + 1, b);
          read(i + 2, c);
          if (!ray.intersectTriangle(a, b, c, true, hit)) continue;
          const distance = hit.distanceToSquared(ray.origin);
          if (distance < nearest) {
            nearest = distance;
            point = hit.clone();
          }
        }
      }
    }
    return point;
  };
}
