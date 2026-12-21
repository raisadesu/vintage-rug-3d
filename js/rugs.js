// Rugs are thin boxes sized EXACTLY from the listing's "Dimensions:" line (converted to metres),
// textured with the shop's own flat photo. Nothing is scaled for looks: same metre scale as the room.
import * as THREE from 'three';
import { ZONES } from './room.js';

const PILE = 0.012; // 12 mm low pile
const loader = new THREE.TextureLoader();
const texCache = new Map();

export function fits(rug, zone) {
  return rug.width.m <= zone.maxW && rug.length.m <= zone.maxL;
}

function texture(path) {
  if (!texCache.has(path)) {
    const t = loader.load(path);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    texCache.set(path, t);
  }
  return texCache.get(path);
}

// rug geometry: width along local x, length along local z, so the portrait photo maps
// with its long side down the rug's length
function makeRugMesh(rug) {
  const w = rug.width.m, l = rug.length.m;
  const top = new THREE.MeshStandardMaterial({ map: texture(rug.texture), roughness: 0.95 });
  const side = new THREE.MeshStandardMaterial({ color: '#cdbfa6', roughness: 1 });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, PILE, l), [side, side, top, side, side, side]);
  mesh.position.y = PILE / 2 + 0.002;
  mesh.receiveShadow = true;
  return mesh;
}

const fmtM = (m) => `${m.toFixed(2)} m`;

// dimension lines just outside two edges, with end ticks; labels are HTML (see ui.js)
function makeDims(rug) {
  const w = rug.width.m, l = rug.length.m, off = 0.14, y = 0.02, tick = 0.07;
  const pts = [];
  const seg = (a, b) => pts.push(new THREE.Vector3(...a), new THREE.Vector3(...b));
  // width line along x, in front of the rug (+z side)
  seg([-w / 2, y, l / 2 + off], [w / 2, y, l / 2 + off]);
  seg([-w / 2, y, l / 2 + off - tick], [-w / 2, y, l / 2 + off + tick]);
  seg([w / 2, y, l / 2 + off - tick], [w / 2, y, l / 2 + off + tick]);
  // length line along z, right of the rug (+x side)
  seg([w / 2 + off, y, -l / 2], [w / 2 + off, y, l / 2]);
  seg([w / 2 + off - tick, y, -l / 2], [w / 2 + off + tick, y, -l / 2]);
  seg([w / 2 + off - tick, y, l / 2], [w / 2 + off + tick, y, l / 2]);
  const lines = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts),
    new THREE.LineBasicMaterial({ color: '#000000', depthTest: false, transparent: true }));
  lines.renderOrder = 10;
  const anchors = {
    width: new THREE.Vector3(0, y, l / 2 + off + 0.12),
    length: new THREE.Vector3(w / 2 + off + 0.12, y, 0),
  };
  return { lines, anchors, text: { width: `${rug.width.ft}'${rug.width.in}" · ${fmtM(rug.width.m)}`, length: `${rug.length.ft}'${rug.length.in}" · ${fmtM(rug.length.m)}` } };
}

export class RugSet {
  constructor(scene, catalogue) {
    this.scene = scene;
    this.catalogue = catalogue;
    this.byHandle = new Map(catalogue.map((r) => [r.handle, r]));
    this.placed = {}; // zoneId -> { rug, group, dims, anchor }
    this.showDims = false;
  }

  place(zoneId, handle) {
    const zone = ZONES[zoneId];
    const rug = this.byHandle.get(handle);
    if (!rug) throw new Error(`unknown rug ${handle}`);
    if (!fits(rug, zone)) throw new Error(`${rug.name} (${rug.sizeLabel}) does not fit ${zone.label}`);
    const old = this.placed[zoneId];
    if (old) this.scene.remove(old.group);

    const group = new THREE.Group();
    group.position.set(zone.center[0], 0, zone.center[1]);
    if (zone.lengthAxis === 'x') group.rotation.y = Math.PI / 2;
    const mesh = makeRugMesh(rug);
    group.add(mesh);
    const dims = makeDims(rug);
    dims.lines.visible = this.showDims;
    group.add(dims.lines);
    this.scene.add(group);
    group.updateMatrixWorld(true);
    this.placed[zoneId] = { zoneId, rug, group, mesh, dims, anchor: new THREE.Vector3(zone.center[0], 0.05, zone.center[1]) };
    return this.placed[zoneId];
  }

  setDims(on) {
    this.showDims = on;
    for (const p of Object.values(this.placed)) p.dims.lines.visible = on;
  }

  // rugs that fit a zone, in stock, smallest to largest
  options(zoneId) {
    const zone = ZONES[zoneId];
    return this.catalogue.filter((r) => r.available && fits(r, zone)).sort((a, b) => a.width.m * a.length.m - b.width.m * b.length.m);
  }
}
