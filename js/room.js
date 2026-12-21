// The house, built at real-world scale: 1 scene unit = 1 metre. Floor is y = 0.
// Plan (x right, z toward the street):
//   living room   x -4..3,     z -0.5..5     (7 x 5.5 m)
//   hallway       x 1.6..2.8,  z 5..9.5      (1.2 x 4.5 m)
//   entry         x 1.0..3.4,  z 9.5..10.7   (2.4 x 1.2 m), front door at z 10.7
import * as THREE from 'three';

export const WALL_H = 2.7;
const T = 0.12; // wall thickness

const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...o });
const M = {
  plaster: mat('#ece6dc'),
  facade: mat('#ece7dd'),
  trim: mat('#f4f0e8', { roughness: 0.6 }),
  linen: mat('#cbbfa9'),
  linenDark: mat('#b6a88f'),
  walnut: mat('#5c3f2b', { roughness: 0.55 }),
  oak: mat('#a7814f', { roughness: 0.6 }),
  black: mat('#23221f', { roughness: 0.5, metalness: 0.3 }),
  brass: mat('#b08d4a', { roughness: 0.35, metalness: 0.8 }),
  stone: mat('#d9d4cb', { roughness: 0.9 }),
  soot: mat('#2b2724'),
  leaf: mat('#4f6b45'),
  terracotta: mat('#a8684a'),
  glass: new THREE.MeshBasicMaterial({ color: '#f2d9a8' }),
  shade: mat('#efe4cf', { emissive: '#ffcf8a', emissiveIntensity: 0.6 }),
  ground: mat('#d9d2c4'),
  path: mat('#bbb7b1'),
  art1: mat('#7a8f8a'), art2: mat('#c49a6c'), art3: mat('#5e6b7a'),
};

// box with its BOTTOM at y (easier to place furniture on the floor)
function box(parent, w, h, d, m, x, y, z, { shadow = true } = {}) {
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  b.position.set(x, y + h / 2, z);
  b.castShadow = shadow; b.receiveShadow = true;
  parent.add(b);
  return b;
}
const cyl = (parent, rt, rb, h, m, x, y, z, seg = 24) => {
  const c = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
  c.position.set(x, y + h / 2, z); c.castShadow = true; c.receiveShadow = true;
  parent.add(c); return c;
};
// wall from (x1,z1) to (x2,z2) along one axis
function wall(parent, x1, z1, x2, z2, h = WALL_H, y = 0, m = M.plaster) {
  const alongX = z1 === z2;
  const len = alongX ? Math.abs(x2 - x1) : Math.abs(z2 - z1);
  return box(parent, alongX ? len : T, h, alongX ? T : len, m, (x1 + x2) / 2, y, (z1 + z2) / 2);
}

function woodTexture() {
  // one canvas = 2 x 2 m of oak planks (0.18 m wide, staggered joints)
  const c = document.createElement('canvas'); c.width = c.height = 1024;
  const g = c.getContext('2d');
  const px = 1024 / 2, plank = 0.18 * px;
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let row = 0; row * plank < 1024; row++) {
    let x = -rnd() * 1.2 * px;
    while (x < 1024) {
      const len = (0.9 + rnd() * 1.0) * px;
      const l = 58 + rnd() * 10;
      g.fillStyle = `hsl(32 ${30 + rnd() * 10}% ${l}%)`;
      g.fillRect(x, row * plank, len, plank);
      g.globalAlpha = 0.08;
      for (let i = 0; i < 9; i++) { g.fillStyle = rnd() > 0.5 ? '#000' : '#fff'; g.fillRect(x, row * plank + rnd() * plank, len, 1 + rnd() * 2); }
      g.globalAlpha = 1;
      g.fillStyle = 'rgba(60,40,20,.35)'; g.fillRect(x, row * plank, 2, plank);
      x += len;
    }
    g.fillStyle = 'rgba(60,40,20,.3)'; g.fillRect(0, row * plank, 1024, 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

function sofa(p, x, z) { // 2.2 x 0.9 x 0.85 m, faces -z
  const g = new THREE.Group(); g.position.set(x, 0, z); p.add(g);
  for (const lx of [-1.02, 1.02]) for (const lz of [-0.38, 0.38]) cyl(g, 0.025, 0.02, 0.1, M.walnut, lx, 0, lz, 8);
  box(g, 2.2, 0.32, 0.9, M.linenDark, 0, 0.1, 0);
  box(g, 2.2, 0.43, 0.22, M.linen, 0, 0.42, 0.34);       // back
  for (const ax of [-1.01, 1.01]) box(g, 0.18, 0.28, 0.9, M.linen, ax, 0.42, 0); // arms
  for (const cx of [-0.46, 0.46]) box(g, 0.9, 0.14, 0.66, M.linen, cx, 0.42, -0.1); // seat cushions
  g.userData = { name: 'sofa', w: 2.2, d: 0.9 };
  return g;
}
function armchair(p, x, z, yaw) { // 0.8 x 0.8 m
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = yaw; p.add(g);
  for (const lx of [-0.33, 0.33]) for (const lz of [-0.33, 0.33]) cyl(g, 0.02, 0.016, 0.12, M.walnut, lx, 0, lz, 8);
  box(g, 0.8, 0.3, 0.8, M.oak, 0, 0.12, 0);
  box(g, 0.66, 0.12, 0.6, M.linen, 0, 0.42, -0.06);
  box(g, 0.8, 0.42, 0.14, M.oak, 0, 0.42, 0.33);
  return g;
}
function floorLamp(p, x, z) {
  cyl(p, 0.14, 0.16, 0.03, M.black, x, 0, z);
  cyl(p, 0.012, 0.012, 1.45, M.brass, x, 0.03, z, 8);
  cyl(p, 0.17, 0.22, 0.28, M.shade, x, 1.42, z);
  const l = new THREE.PointLight('#ffcf8a', 1.6, 6, 1.6); l.position.set(x, 1.5, z); p.add(l);
}
function plant(p, x, z, s = 1) {
  cyl(p, 0.17 * s, 0.13 * s, 0.38 * s, M.terracotta, x, 0, z);
  for (let i = 0; i < 6; i++) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.2 * s, 12, 8), M.leaf);
    leaf.position.set(x + Math.sin(i * 2.1) * 0.13 * s, (0.6 + (i % 3) * 0.28) * s, z + Math.cos(i * 2.1) * 0.13 * s);
    leaf.scale.y = 1.4; leaf.castShadow = true; p.add(leaf);
  }
}
function art(p, w, h, m, x, y, z, rotY = 0) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rotY; p.add(g);
  box(g, w + 0.06, h + 0.06, 0.03, M.black, 0, -h / 2 - 0.03, 0, { shadow: false });
  box(g, w, h, 0.032, m, 0, -h / 2, 0.002, { shadow: false });
}

export function buildRoom(scene) {
  const house = new THREE.Group(); scene.add(house);

  // ground outside + path to the door
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), M.ground);
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.002; ground.receiveShadow = true; house.add(ground);
  box(house, 1.4, 0.004, 4, M.path, 2.2, 0, 12.9, { shadow: false });

  // floor: one oak plane under every room
  const wood = woodTexture();
  const fw = 7.4, fd = 11.2;
  wood.repeat.set(fw / 2, fd / 2);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(fw, fd), new THREE.MeshStandardMaterial({ map: wood, roughness: 0.55 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(-0.3, 0.001, 5.1); floor.receiveShadow = true; house.add(floor);

  // living room walls
  wall(house, -4, -0.5, 3, -0.5);
  wall(house, -4, -0.5, -4, 5);
  wall(house, 3, -0.5, 3, 5);
  wall(house, -4, 5, 1.6, 5);
  // hallway
  wall(house, 1.6, 5, 1.6, 9.5);
  wall(house, 2.8, 5, 2.8, 9.5);
  wall(house, 2.8, 5, 3, 5);
  // entry
  wall(house, 1.0, 9.5, 1.6, 9.5); wall(house, 2.8, 9.5, 3.4, 9.5);
  wall(house, 1.0, 9.5, 1.0, 10.7); wall(house, 3.4, 9.5, 3.4, 10.7);
  // street facade with a 0.9 x 2.03 m door opening (x 1.75..2.65)
  const fz = 10.76;
  box(house, 5.75, 3.1, 0.2, M.facade, -1.125, 0, fz);
  box(house, 1.75, 3.1, 0.2, M.facade, 3.525, 0, fz);
  box(house, 0.9, 1.07, 0.2, M.facade, 2.2, 2.03, fz);
  box(house, 8.9, 0.12, 0.6, M.black, -0.4, 3.1, fz + 0.2);           // slim black roof line
  box(house, 1.3, 0.12, 0.5, M.stone, 2.2, 0, fz + 0.35);             // step
  const porch = new THREE.PointLight('#ffd79a', 2.2, 5, 1.5); porch.position.set(2.2, 2.5, fz + 0.6); house.add(porch);
  // windows on the facade (glowing)
  for (const wx of [-2.6, -0.2]) {
    box(house, 1.4, 1.5, 0.04, M.glass, wx, 0.9, fz + 0.11, { shadow: false });
    // black steel frame with one mullion
    for (const [w, h, x, y] of [[1.48, 0.04, 0, 0.86], [1.48, 0.04, 0, 2.4], [0.04, 1.58, -0.72, 0.86], [0.04, 1.58, 0.72, 0.86], [0.03, 1.5, 0, 0.9]])
      box(house, w, h, 0.06, M.black, wx + x, y, fz + 0.12, { shadow: false });
  }
  // door surround
  for (const [w, h, x, y] of [[0.05, 2.08, 1.725, 0], [0.05, 2.08, 2.675, 0], [1.0, 0.05, 2.2, 2.03]])
    box(house, w, h, 0.08, M.black, x, y, fz + 0.12, { shadow: false });

  // front door, hinged at x 1.75, swings inward
  const door = new THREE.Group(); door.position.set(1.75, 0, fz); house.add(door);
  box(door, 0.9, 2.0, 0.05, M.walnut, 0.45, 0.02, -0.03);
  cyl(door, 0.025, 0.025, 0.02, M.brass, 0.8, 1.0, 0.04, 12).rotation.x = Math.PI / 2;

  // ceiling (hidden when the camera rises above it)
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(fw, fd), M.trim);
  ceiling.rotation.x = Math.PI / 2; ceiling.position.set(-0.3, WALL_H, 5.1); house.add(ceiling);

  // skirting boards would go here in production; kept simple

  // ---- living room furniture (real sizes) ----
  const theSofa = sofa(house, 0, 3.65);
  // coffee table 1.2 x 0.6 x 0.45
  box(house, 1.2, 0.04, 0.6, M.walnut, 0, 0.41, 2.15);
  for (const lx of [-0.55, 0.55]) for (const lz of [-0.25, 0.25]) box(house, 0.04, 0.41, 0.04, M.walnut, lx, 0, 2.15 + lz);
  box(house, 0.3, 0.06, 0.22, M.art2, -0.25, 0.45, 2.1); // books
  armchair(house, -1.35, 1.35, Math.PI / 2 + 0.35);
  armchair(house, 1.35, 1.35, -Math.PI / 2 - 0.35);

  // fireplace on the back wall, 1.5 x 1.1 m
  box(house, 1.5, 1.1, 0.32, M.stone, 0, 0, -0.28);
  box(house, 0.8, 0.62, 0.05, M.soot, 0, 0.16, -0.1, { shadow: false });
  box(house, 1.7, 0.06, 0.4, M.stone, 0, 1.1, -0.26);
  art(house, 0.9, 0.7, M.art1, 0, 2.15, -0.43);
  const fire = new THREE.PointLight('#ff9a4a', 1.2, 3, 2); fire.position.set(0, 0.4, 0.1); house.add(fire);

  // windows on the back wall (light source)
  for (const wx of [-2.0, 2.0]) {
    box(house, 1.0, 1.5, 0.02, M.glass, wx, 0.85, -0.43, { shadow: false });
    box(house, 1.1, 0.05, 0.14, M.trim, wx, 0.8, -0.4);
  }

  // sideboard on the right wall, 1.8 x 0.45 x 0.75
  box(house, 0.45, 0.65, 1.8, M.walnut, 2.7, 0.1, 2.6);
  for (const lz of [-0.82, 0.82]) box(house, 0.4, 0.1, 0.04, M.black, 2.7, 0, 2.6 + lz);
  cyl(house, 0.08, 0.11, 0.3, M.terracotta, 2.7, 0.75, 2.1);
  art(house, 1.2, 0.8, M.art3, 2.93, 2.1, 2.6, -Math.PI / 2);
  plant(house, 2.55, 4.5, 1.1);

  // reading nook: shelf on back wall, lounge chair, lamp
  box(house, 1.4, 2.0, 0.35, M.oak, -3.2, 0, -0.27);
  for (let i = 1; i < 5; i++) box(house, 1.34, 0.025, 0.3, M.walnut, -3.2, i * 0.4, -0.26, { shadow: false });
  armchair(house, -3.05, 3.55, Math.PI);
  floorLamp(house, -3.65, 4.3);
  plant(house, -3.6, 0.5, 0.9);
  art(house, 0.6, 0.8, M.art2, -3.93, 1.9, 2.4, Math.PI / 2);

  // hallway + entry details
  art(house, 0.5, 0.65, M.art1, 1.67, 1.8, 6.6, Math.PI / 2);
  art(house, 0.5, 0.65, M.art3, 1.67, 1.8, 7.8, Math.PI / 2);
  box(house, 0.35, 0.45, 0.9, M.oak, 3.17, 0, 10.0); // entry bench along the right wall
  for (let i = 0; i < 3; i++) cyl(house, 0.015, 0.015, 0.08, M.brass, 3.32, 1.7, 9.75 + i * 0.25, 8).rotation.z = Math.PI / 2;
  const hallLight = new THREE.PointLight('#ffe2b0', 1.4, 6, 1.5); hallLight.position.set(2.2, 2.5, 7.3); house.add(hallLight);
  const entryLight = new THREE.PointLight('#ffe2b0', 1.0, 4, 1.5); entryLight.position.set(2.2, 2.5, 10.1); house.add(entryLight);

  return { house, door, ceiling, sofa: theSofa };
}

// Where rugs can go. center = rug centre on the floor; lengthAxis = which floor axis the
// rug's long side runs along; maxW/maxL = the largest rug that physically fits there.
export const ZONES = {
  entry:  { label: 'Entry',          center: [2.2, 9.95], lengthAxis: 'x', maxW: 0.85, maxL: 1.7, default: 'romilly-2-x-5' },
  hall:   { label: 'Hallway',        center: [2.2, 7.25],  lengthAxis: 'z', maxW: 1.1,  maxL: 4.4,  default: 'cadence-3-x-10' },
  living: { label: 'Living room',    center: [0, 2.3],     lengthAxis: 'x', maxW: 2.95, maxL: 4.2,  default: 'olympia-8-x-11' },
  hearth: { label: 'By the fire',    center: [0, 0.4],     lengthAxis: 'x', maxW: 0.6,  maxL: 1.6,  default: 'maude-2-x-3' },
  nook:   { label: 'Reading nook',   center: [-3.05, 2.4], lengthAxis: 'z', maxW: 1.6,  maxL: 3.6,  default: 'pryor-5-x-8' },
};
