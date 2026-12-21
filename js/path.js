// Camera journey. Each stop is a camera position + a point it looks at, both in metres.
// Scroll progress 0..1 moves along smooth curves through every stop in order.
import * as THREE from 'three';

export const STOPS = [
  { id: 'street', pos: [1.0, 1.6, 17.8], look: [1.0, 1.55, 10.7], zone: null },
  { id: 'entry',  pos: [2.3, 1.75, 10.62], look: [2.05, 0.0, 9.2], zone: 'entry' },
  { id: 'hall',   pos: [2.2, 1.62, 9.85], look: [2.2, 0.15, 6.2], zone: 'hall' },
  { id: 'room',   pos: [2.35, 1.72, 4.7], look: [-0.9, 0.55, 1.9], zone: null },
  { id: 'living', pos: [2.25, 2.6, 4.45], look: [-0.35, 0.0, 2.05], zone: 'living' },
  { id: 'hearth', pos: [0.85, 1.45, 2.15], look: [-0.2, 0.05, 0.3], zone: 'hearth' },
  { id: 'nook',   pos: [-0.9, 2.4, 4.6], look: [-3.3, 0.0, 2.0], zone: 'nook' },
  { id: 'plan',   pos: [-0.5, 16.5, 5.3], look: [-0.5, 0.0, 5.0], zone: null },
];

const v = (a) => new THREE.Vector3(...a);
const posCurve = new THREE.CatmullRomCurve3(STOPS.map((s) => v(s.pos)), false, 'centripetal');
const lookCurve = new THREE.CatmullRomCurve3(STOPS.map((s) => v(s.look)), false, 'centripetal');

// hold the camera still around each stop so text and cards can be read, then glide
function eased(p) {
  const n = STOPS.length - 1;
  const x = p * n, i = Math.min(Math.floor(x), n - 1), f = x - i;
  const hold = 0.14; // fraction of each segment spent parked at a stop (split both ends)
  const g = f < hold ? 0 : f > 1 - hold ? 1 : (f - hold) / (1 - 2 * hold);
  const s = g * g * g * (g * (g * 6 - 15) + 10); // smootherstep: no jolt at start or end
  return (i + s) / n;
}

export function cameraAt(p, camera) {
  const t = eased(Math.min(1, Math.max(0, p)));
  camera.position.copy(posCurve.getPoint(t));
  camera.lookAt(lookCurve.getPoint(t));
  return t;
}

export const stopIndex = (p) => Math.round(Math.min(1, Math.max(0, p)) * (STOPS.length - 1));
