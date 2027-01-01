import * as THREE from 'three';

/**
 * Many standing things in one draw, each in as much shape as its distance calls for: whole from a few steps off,
 * plainer across the road, and a mere outline beyond. Cars in a car park, lockup shops down a market lane.
 */

/** A shape from the whole of it down to its plainest, and how many metres off each but the last is given up */
export interface Shapes { levels: readonly THREE.BufferGeometry[]; until: readonly number[] }
/** (`tint` colours the whole of it, over its own paint) */
export interface Standing { shape: Shapes; m: THREE.Matrix4; tint?: THREE.Color }

/** So that a thing at the line between two shapes does not flicker: it goes back to the better one a little nearer */
const SLACK = 5;

export function nearFar(things: readonly Standing[], material: THREE.Material): THREE.BatchedMesh {
  const shapes = [...new Set(things.map((t) => t.shape))];
  const corners = shapes.reduce((n, s) => n + s.levels.reduce((k, g) => k + g.getAttribute('position').count, 0), 0);
  const mesh = new THREE.BatchedMesh(things.length, corners, 0, material);
  mesh.sortObjects = false;
  const ids = new Map(shapes.map((s) => [s, s.levels.map((g) => mesh.addGeometry(g))]));
  const stand = things.map(({ shape, m, tint }) => {
    const levels = ids.get(shape)!;
    const id = mesh.addInstance(levels[levels.length - 1]);
    mesh.setMatrixAt(id, m);
    if (tint) mesh.setColorAt(id, tint);
    return { id, levels, until: shape.until, at: new THREE.Vector3().setFromMatrixPosition(m), now: levels.length - 1 };
  });
  mesh.computeBoundingSphere();
  const from = new THREE.Vector3(Infinity, 0, 0);
  const eye = new THREE.Vector3();
  const cull = mesh.onBeforeRender;
  mesh.onBeforeRender = (renderer, scene, camera, geometry, mat, group) => {
    mesh.worldToLocal(eye.setFromMatrixPosition(camera.matrixWorld));
    if (from.x === Infinity || eye.distanceToSquared(from) > 9) {
      from.copy(eye);
      for (const t of stand) {
        const away = t.at.distanceTo(eye);
        let level = 0;
        while (level < t.until.length && away > t.until[level] + (t.now <= level ? SLACK : 0)) level++;
        if (level === t.now) continue;
        t.now = level;
        mesh.setGeometryIdAt(t.id, t.levels[level]);
      }
    }
    cull.call(mesh, renderer, scene, camera, geometry, mat, group);
  };
  return mesh;
}
