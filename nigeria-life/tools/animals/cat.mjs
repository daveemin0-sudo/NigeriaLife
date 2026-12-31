// The cat's movements, worked out here: the model comes with joints but no recorded movement. A cat's walk is
// left hind, left fore, right hind, right fore, a quarter turn apart, three feet down most of the time.
import * as THREE from 'three';
const V = (a) => new THREE.Vector3(...a);
const TAU = Math.PI * 2;
export const CAT_STRIDE = 0.34;

export function catPoser(anchors) {
  const { hips, chest, neck, head, ears, eyes, jaw, tail, tailLength, legs } = anchors;
  const mid = [(hips[0] * 0.62 + chest[0] * 0.38), -0.004, 0], fore = [(hips[0] * 0.25 + chest[0] * 0.75), -0.004, 0];
  const N = anchors.skin;

  const turn = (p, x, y, z) => new THREE.Matrix4().makeTranslation(...p).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(x, y, z, 'YZX'))).multiply(new THREE.Matrix4().makeTranslation(-p[0], -p[1], -p[2]));
  /**
   * s: lift (hips up or down), pitch (whole body, nose up), roll, bend [mid, fore] (nose-up at each), sway (sideways),
   * neck, head [pitch, yaw, roll], ears, tail (i) => [up, side], feet (i) => { x, y, z, hock, paw } or null to fold
   */
  return (s) => {
    const D = Array.from({ length: N }, () => new THREE.Matrix4());
    const root = new THREE.Matrix4().makeTranslation(s.at?.[0] ?? 0, s.lift ?? 0, 0).multiply(turn(hips, s.roll ?? 0, 0, s.pitch ?? 0));
    D[0] = root;
    D[1] = D[0].clone().multiply(turn(mid, 0, s.sway ?? 0, s.bend?.[0] ?? 0));
    D[2] = D[1].clone().multiply(turn(fore, 0, s.sway ?? 0, s.bend?.[1] ?? 0));
    D[3] = D[2].clone().multiply(turn(neck, 0, (s.head?.[1] ?? 0) * 0.45, s.neck ?? 0));
    D[4] = D[3].clone().multiply(turn(head, s.head?.[2] ?? 0, (s.head?.[1] ?? 0) * 0.55, s.head?.[0] ?? 0));
    for (let i = 0; i < 2; i++) { D[5 + i] = D[4].clone().multiply(turn(ears[i], 0, (s.ears ?? 0) * (i ? 1 : -1), 0)); D[7 + i] = D[4].clone(); }
    D[9] = D[4].clone().multiply(turn(jaw, 0, 0, s.jaw ?? 0));
    let last = D[0];
    for (let i = 0; i < 8; i++) {
      const p = [tail[0] - (tailLength / 8) * i, tail[1], 0];
      const [up, side] = s.tail?.(i) ?? [0, 0];
      last = last.clone().multiply(turn(p, 0, side, -up));
      D[10 + i] = last;
    }
    for (let i = 0; i < 4; i++) {
      const body = i < 2 ? D[2] : D[0];
      const [a, b, c, d] = legs[i].map(V);
      const at = a.clone().applyMatrix4(body);
      const foot = s.feet(i, at);
      // The last bone at the angle asked for; the two above it reach for its top end
      const goal = V([foot.x, foot.y, foot.z ?? d.z]);
      const shank = c.clone().sub(d).applyAxisAngle(new THREE.Vector3(0, 0, 1), foot.hock ?? 0);
      const wrist = goal.clone().add(shank);
      const l1 = Math.hypot(b.x - a.x, b.y - a.y), l2 = Math.hypot(c.x - b.x, c.y - b.y);
      const dx = wrist.x - at.x, dy = wrist.y - at.y;
      const r = Math.min(Math.hypot(dx, dy), (l1 + l2) * 0.998);
      const to = Math.atan2(dy, dx);
      const inner = Math.acos(THREE.MathUtils.clamp((l1 * l1 + r * r - l2 * l2) / (2 * l1 * r), -1, 1));
      // Elbows point back, knees forward
      const up = to + (i < 2 ? -inner : inner);
      const elbow = new THREE.Vector3(at.x + Math.cos(up) * l1, at.y + Math.sin(up) * l1, 0);
      const reach = new THREE.Vector3(at.x + Math.cos(to) * r, at.y + Math.sin(to) * r, 0);
      const splay = (k) => THREE.MathUtils.lerp(at.z, goal.z, k);
      const bone = (p, q, x, y, z, angle) => new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationZ(angle - Math.atan2(q.y - p.y, q.x - p.x))).multiply(new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z));
      const j = 18 + i * 4;
      D[j] = bone(a, b, at.x, at.y, at.z, up);
      D[j + 1] = bone(b, c, elbow.x, elbow.y, splay(0.45), Math.atan2(reach.y - elbow.y, reach.x - elbow.x));
      const meta = Math.atan2(-shank.y, -shank.x);
      D[j + 2] = bone(c, d, reach.x, reach.y, splay(0.85), meta);
      const paw = new THREE.Vector3(reach.x - shank.x, reach.y - shank.y, 0);
      D[j + 3] = bone(d, d.clone().add(new THREE.Vector3(1, 0, 0)), paw.x, paw.y, splay(1), foot.paw ?? 0);
      // The skin over the shoulder goes half with the leg
      const blend = 34 + i;
      const p0 = new THREE.Vector3(), q0 = new THREE.Quaternion(), s0 = new THREE.Vector3(), q1 = new THREE.Quaternion();
      body.decompose(p0, q0, s0);
      D[j].decompose(new THREE.Vector3(), q1, s0);
      q0.slerp(q1, 0.5);
      D[blend] = new THREE.Matrix4().compose(at, q0, new THREE.Vector3(1, 1, 1)).multiply(new THREE.Matrix4().makeTranslation(-a.x, -a.y, -a.z));
    }
    return D;
  };

}

/** Each movement as poses: name, seconds, frames, and the body at each moment (t from 0 to 1) */
export function catMoves(anchors) {
  const { legs } = anchors;
  const down = (i) => legs[i][3][1];
  const L = CAT_STRIDE, DUTY = 0.62;
  const smooth = (t) => t * t * (3 - 2 * t);
  const PHASE = [0.75, 0.25, 0.5, 0]; // right fore, left fore, right hind, left hind
  return {
    walk: { frames: 16, seconds: 0.55, at: (t) => ({
      lift: -0.017 + 0.003 * Math.cos(t * TAU * 2), sway: 0.05 * Math.sin(t * TAU), roll: 0.02 * Math.sin(t * TAU),
      bend: [0.012 * Math.sin(t * TAU * 2), 0], neck: 0.05, head: [-0.05 + 0.02 * Math.sin(t * TAU * 2), 0, 0],
      tail: (k) => [k < 3 ? 0.24 : -0.12 + k * 0.03, 0.05 * Math.sin(t * TAU - k * 0.5)],
      feet: (i) => {
        const u = (t + PHASE[i]) % 1, rest = legs[i][3], home = rest[0] + (i < 2 ? -0.012 : 0.03);
        const half = (L * DUTY) / 2;
        if (u < DUTY) { const k = u / DUTY; return { x: home + half - k * half * 2, y: down(i), hock: i < 2 ? -0.25 * smooth(Math.max(0, k - 0.6) / 0.4) : -0.35 * smooth(Math.max(0, k - 0.55) / 0.45), paw: -0.55 * smooth(Math.max(0, k - 0.8) / 0.2), z: rest[2] * 0.75 }; }
        const k = (u - DUTY) / (1 - DUTY), arc = Math.sin(Math.PI * k);
        return { x: home - half + smooth(k) * half * 2, y: down(i) + 0.034 * arc, hock: (i < 2 ? -0.25 : -0.35) * (1 - k) - (i < 2 ? 0.75 : 0.35) * arc, paw: -0.55 * (1 - k) - 0.7 * arc, z: rest[2] * 0.75 };
      },
    }) },
    idle: { frames: 12, seconds: 4.2, at: (t) => ({
      lift: -0.008 + 0.0012 * Math.sin(t * TAU * 2), neck: 0.1, head: [0, 0.38 * Math.sin(t * TAU), 0.03 * Math.sin(t * TAU)], ears: 0.12 * Math.sin(t * TAU * 2),
      tail: (k) => [k < 3 ? 0.18 : -0.02 * k, 0.16 * Math.sin(t * TAU - k * 0.6)],
      feet: (i) => ({ x: legs[i][3][0] + (i === 0 ? 0.015 : i === 3 ? -0.02 : 0), y: down(i), z: legs[i][3][2] * 0.85 }),
    }) },
    sit: { frames: 12, seconds: 5, at: (t) => ({
      lift: -0.118 + 0.001 * Math.sin(t * TAU * 2), at: [0.045, 0], pitch: 0.78, bend: [0.1, -0.12], neck: -0.12, head: [-0.5, 0.45 * Math.sin(t * TAU), 0.05 * Math.sin(t * TAU)], ears: 0.14 * Math.sin(t * TAU * 2),
      tail: (k) => [k === 0 ? -0.95 : k < 3 ? 0.12 : 0, 0.32 + 0.03 * Math.sin(t * TAU - k)],
      feet: (i) => (i < 2 ? { x: legs[i][3][0] - 0.05, y: down(i), z: legs[i][3][2] * 0.6 } : { x: legs[i][3][0] + 0.095, y: down(i), hock: -0.95, z: legs[i][3][2] * 1.25 }),
    }) },
    // Held upright against someone's chest: front paws on their shoulder, hind legs tucked over the arm
    held: { frames: 12, seconds: 4.6, at: (t) => ({
      lift: 0, bend: [0.16, 0.1], neck: -0.35, head: [-0.55, 0.5 * Math.sin(t * TAU), 0.06 * Math.sin(t * TAU)], ears: 0.1 * Math.sin(t * TAU * 2),
      tail: (k) => [k < 2 ? -0.32 : 0.08, 0.08 * Math.sin(t * TAU - k * 0.5)],
      feet: (i) => (i < 2 ? { x: 0.17, y: -0.115, hock: 0.35, paw: 0.2, z: legs[i][3][2] * 0.9 } : { x: -0.045, y: -0.145, hock: -0.5, paw: 0.1, z: legs[i][3][2] * 1.1 }),
    }) },
  };
}
