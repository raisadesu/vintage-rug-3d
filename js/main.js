import * as THREE from 'three';
import { buildRoom, ZONES, WALL_H } from './room.js';
import { RugSet } from './rugs.js';
import { STOPS, cameraAt, stopIndex } from './path.js';

{
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (n) => '$' + Number(n).toLocaleString('en-US');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const BEIGE = '#f6f3ec';

  // ---------- renderer / scene ----------
  const canvas = $('#c');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BEIGE);
  scene.fog = new THREE.Fog(BEIGE, 20, 46);
  const camera = new THREE.PerspectiveCamera(55, 1, 0.05, 80);

  scene.add(new THREE.HemisphereLight('#fff6e8', '#8a7a64', 1.15));
  const sun = new THREE.DirectionalLight('#ffeacc', 2.0);
  sun.position.set(-3, 9, -6); sun.target.position.set(0, 0, 3);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 9, bottom: -9, near: 1, far: 30 });
  sun.shadow.bias = -0.0005; sun.shadow.radius = 4;
  scene.add(sun, sun.target);

  const room = buildRoom(scene);
  const grid = new THREE.GridHelper(16, 16, '#000000', '#82807b'); // 1 m squares
  grid.position.set(-0.5, 0.004, 5); grid.material.transparent = true; grid.material.opacity = 0.35; grid.visible = false;
  scene.add(grid);

  // ---------- data ----------
  const data = await (await fetch('data/products.json')).json();
  const rugs = new RugSet(scene, data.rugs);
  for (const [id, z] of Object.entries(ZONES)) rugs.place(id, z.default);

  // ---------- the sheet (left column) ----------
  const sections = [...document.querySelectorAll('#story .stop')];
  const copy = $('#copy'), product = $('#product'), nav = $('#stops');
  let shownStop = -1, shownZone = undefined;

  nav.innerHTML = sections.map((s, i) => `<button type="button" data-i="${i}">${esc(s.dataset.name)}</button>`).join('');
  nav.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const y = marks[+b.dataset.i];
    lenis ? lenis.scrollTo(y, { duration: 1.6 }) : scrollTo(0, y);
  });

  function planHTML() {
    const rows = Object.entries(rugs.placed).map(([id, p]) =>
      `<li><span class="where">${esc(ZONES[id].label)}</span><span class="n">${esc(p.rug.name)}</span><span class="s">${esc(p.rug.sizeLabel)} · ${esc(p.rug.sizeLabelCm)}</span><span class="p">${esc(money(p.rug.priceUSD))}</span></li>`).join('');
    return { rows, total: money(Object.values(rugs.placed).reduce((s, p) => s + p.rug.priceUSD, 0)) };
  }
  function fillCopy(i) {
    copy.innerHTML = sections[i].querySelector('.panel').innerHTML;
    const list = copy.querySelector('.planlist');
    if (list) { const p = planHTML(); list.innerHTML = p.rows; copy.querySelector('.plantotal').textContent = p.total; }
    nav.querySelectorAll('button').forEach((b, k) => b.setAttribute('aria-current', k === i));
  }
  function productHTML(zoneId) {
    const p = rugs.placed[zoneId], r = p.rug;
    const opts = rugs.options(zoneId);
    return `
      <p class="name">${esc(r.name)}</p>
      <p class="origin">${esc(r.origin || '')}</p>
      <dl>
        <div><dt>Size</dt><dd>${esc(r.sizeLabel)}</dd></div>
        <div><dt>Metric</dt><dd>${esc(r.sizeLabelCm)}</dd></div>
        <div class="pile"><dt>Pile</dt><dd>${esc([r.pile, r.material].filter(Boolean).join(', '))}</dd></div>
        <div><dt>Price</dt><dd>${esc(money(r.priceUSD))}</dd></div>
      </dl>
      <p class="note">Listed as ${esc(r.title.match(/\(.*\)/)?.[0] || r.title)}, shown at its exact measured size.</p>
      <a class="btn solid" href="${esc(r.url)}" target="_blank" rel="noopener">View this rug</a>
      <label class="lbl" for="swap">Try another rug here · ${opts.length} fit</label>
      <select id="swap">${opts.map((o) => `<option value="${esc(o.handle)}"${o.handle === r.handle ? ' selected' : ''}>${esc(o.name)}, ${esc(o.sizeLabel)}, ${esc(money(o.priceUSD))}</option>`).join('')}</select>`;
  }
  function fillProduct(zoneId) {
    product.innerHTML = zoneId ? productHTML(zoneId) : '';
    product.querySelector('#swap')?.addEventListener('change', (e) => {
      rugs.place(zoneId, e.target.value);
      fillProduct(zoneId);
      buildLabels();
    });
  }
  // cross-fade the sheet when the stop changes
  let fadeTimer;
  function showStop(i, zoneId) {
    if (i === shownStop && zoneId === shownZone) return;
    const first = shownStop < 0;
    shownStop = i; shownZone = zoneId;
    clearTimeout(fadeTimer);
    if (first || reduce) { fillCopy(i); fillProduct(zoneId); return; }
    copy.classList.add('out'); product.classList.add('out');
    fadeTimer = setTimeout(() => {
      fillCopy(shownStop); fillProduct(shownZone);
      copy.classList.remove('out'); product.classList.remove('out');
    }, 280);
  }

  // dimension labels (HTML, projected from 3D every frame)
  const labels = $('#labels');
  let labelEls = [];
  function buildLabels() {
    labels.innerHTML = '';
    labelEls = [];
    for (const p of Object.values(rugs.placed)) for (const k of ['width', 'length']) {
      const el = document.createElement('span');
      el.textContent = p.dims.text[k];
      labels.appendChild(el);
      labelEls.push({ el, p, k });
    }
  }

  // ---------- scroll ----------
  // Camera stop i is reached when spacer section i is centred in the window.
  let progress = 0, marks = [];
  function measure() {
    const story = $('#story');
    const max = story.offsetTop + story.offsetHeight - innerHeight;
    marks = sections.map((s) => Math.min(max, Math.max(0, s.offsetTop + s.offsetHeight / 2 - innerHeight / 2)));
    marks[0] = 0; marks[marks.length - 1] = max;
  }
  function scrollToProgress(y) {
    if (!marks.length) measure();
    const n = marks.length - 1;
    if (y <= marks[0]) return 0;
    for (let i = 0; i < n; i++) if (y <= marks[i + 1]) return (i + (y - marks[i]) / Math.max(1, marks[i + 1] - marks[i])) / n;
    return 1;
  }
  const lenis = reduce ? null : new window.Lenis({
    lerp: 0.065,              // lower = longer, silkier glide on wheel and trackpad
    wheelMultiplier: 0.9,
    smoothWheel: true,
    syncTouch: true,          // same smoothing on phones and tablets
    syncTouchLerp: 0.07,
    touchInertiaExponent: 1.6,
    touchMultiplier: 1.1,
  });
  gsap.registerPlugin(ScrollTrigger);
  if (lenis) {
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }
  ScrollTrigger.create({ trigger: '#story', start: 'top top', end: 'bottom bottom', onUpdate: () => { progress = scrollToProgress(scrollY); } });

  let dimsWanted = false;
  const dimsBtn = $('#dims');
  dimsBtn.addEventListener('click', () => { dimsWanted = !dimsWanted; dimsBtn.setAttribute('aria-pressed', dimsWanted); });

  // ---------- frame loop ----------
  let rect = canvas.getBoundingClientRect();
  const tmp = new THREE.Vector3();
  function project(v) {
    tmp.copy(v).project(camera);
    return { x: rect.left + (tmp.x * 0.5 + 0.5) * rect.width, y: rect.top + (-tmp.y * 0.5 + 0.5) * rect.height, behind: tmp.z > 1 };
  }
  function resize() {
    rect = canvas.getBoundingClientRect();
    renderer.setSize(rect.width, rect.height, false);
    camera.aspect = rect.width / rect.height;
    camera.fov = camera.aspect < 1 ? 68 : 55; // keep the plan view fitting on tall screens
    camera.updateProjectionMatrix();
    measure();
    progress = scrollToProgress(scrollY);
  }
  addEventListener('resize', resize); resize();

  let shown = 0, last = performance.now();
  function frame() {
    const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now;
    // critically damped follow: about 0.35 s to settle, frame-rate independent
    shown = reduce ? progress : shown + (progress - shown) * (1 - Math.exp(-dt * 7));
    if (Math.abs(progress - shown) < 1e-5) shown = progress;
    const t = cameraAt(shown, camera);
    const idx = stopIndex(shown);
    const stop = STOPS[idx];

    const doorOpen = Math.min(1, Math.max(0, (t * (STOPS.length - 1)) / 0.6));
    room.door.rotation.y = -doorOpen * Math.PI * 0.55;
    room.ceiling.visible = camera.position.y < WALL_H - 0.1;

    const showDims = dimsWanted || stop.id === 'plan';
    if (rugs.showDims !== showDims) rugs.setDims(showDims);
    grid.visible = showDims;

    showStop(idx, stop.zone);

    for (const { el, p, k } of labelEls) {
      const world = p.group.localToWorld(p.dims.anchors[k].clone());
      const s = project(world);
      const inView = s.x > rect.left && s.x < rect.right && s.y > rect.top && s.y < rect.bottom;
      const show = showDims && !s.behind && inView && camera.position.distanceTo(world) < 20;
      el.style.opacity = show ? 1 : 0;
      if (show) el.style.transform = `translate(${s.x}px, ${s.y}px) translate(-50%, -50%)`;
    }
    renderer.render(scene, camera);
  }

  buildLabels();
  renderer.setAnimationLoop(frame);

  // ---------- scale check (console, also used by the automated test) ----------
  // 1) every rug mesh is exactly the listed size in metres
  // 2) in the plan view, each rug's on-screen size divided by an on-screen 1 m equals its size in metres
  window.__camera = camera; // for automated smoothness checks
  window.__scaleReport = () => {
    const out = [];
    const saved = progress;
    cameraAt(1, camera); camera.updateMatrixWorld();
    for (const [id, p] of Object.entries(rugs.placed)) {
      const box = new THREE.Box3().setFromObject(p.mesh);
      const size = box.getSize(new THREE.Vector3());
      const along = ZONES[id].lengthAxis;
      const meshW = along === 'x' ? size.z : size.x, meshL = along === 'x' ? size.x : size.z;
      const c = box.getCenter(new THREE.Vector3()); c.y = box.max.y;
      const ex = (v) => project(v).x;
      const rugPx = ex(new THREE.Vector3(box.max.x, c.y, c.z)) - ex(new THREE.Vector3(box.min.x, c.y, c.z));
      const meterPx = ex(new THREE.Vector3(c.x + 0.5, c.y, c.z)) - ex(new THREE.Vector3(c.x - 0.5, c.y, c.z));
      const listedX = along === 'x' ? p.rug.length.m : p.rug.width.m;
      out.push({
        zone: id, rug: p.rug.name, listed: p.rug.sizeLabel,
        listedW_m: p.rug.width.m, meshW_m: +meshW.toFixed(4), listedL_m: p.rug.length.m, meshL_m: +meshL.toFixed(4),
        screenMetres: +(rugPx / meterPx).toFixed(3), expectedMetres: listedX,
        ok: Math.abs(meshW - p.rug.width.m) < 0.001 && Math.abs(meshL - p.rug.length.m) < 0.001 && Math.abs(rugPx / meterPx - listedX) / listedX < 0.01,
      });
    }
    progress = saved;
    return out;
  };
}
