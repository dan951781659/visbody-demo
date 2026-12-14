/* Visbody 三维视图（App 内嵌网页模块）
 * 手机端由 webview_flutter 加载（file://），Web 端由 iframe 加载。宿主只发「要显示什么」，几何计算都在这里做。
 *
 * 宿主 → 视图：window.vbViewer.apply(cmd)，或 postMessage({ vbViewer: cmd })
 *   { mode: 'body', dark, layer: 'skin'|'fat'|'muscle'|'bone'|'health'|'motion', thermal, cop, autoRotate,
 *     focus: { posture?, girth?, rings?: [{k, tone}], shoulderRom?, view?, zoom?: {y, dist} },
 *     tags: [{ id, label, value, delta?, tone: 'good'|'warn'|'base'|'hot', side?: 'l'|'r',
 *              p?: [x,y,z], n?: [dx,dz], girth?: 'waist', dir?: [dx,dz] }],
 *     thermalSpots: true  // 热成像：在固定部位标读数 }
 *   { mode: 'motion', dark, motion: 'squat'|'press'|'kick'|'sway'|'heat', hi: { groups?, side?, hold?, heat? } }
 * 视图 → 宿主：{ type: 'ready' } / { type: 'bars', bars: [[group, 0..1], ...] }（动作模式下肌群发力，10 Hz）
 * 数据：body.data.js（伏羲分层人体，量化）、motion.data.js（蒙皮肌肉人 + 192 块肌肉逐帧发力），用 script 加载以便 file:// 可用。
 */
(() => {
  const THREE = window.THREE;
  const stage = document.getElementById('stage'), tagLayer = document.getElementById('tags'), loading = document.getElementById('loading');
  const post = (msg) => {
    const s = JSON.stringify(msg);
    if (window.VbBridge && window.VbBridge.postMessage) window.VbBridge.postMessage(s);
    else if (window.parent && window.parent !== window) window.parent.postMessage({ vbViewerOut: msg }, '*');
  };
  const loadScript = (src) => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

  /* ================= 伏羲分层人体 ================= */
  let geoCache = null;
  function geos() {
    if (geoCache) return geoCache;
    const meta = window.BODY_META, buf = b64(window.BODY_B64).buffer;
    const [mn, mx] = meta.bbox, out = {};
    for (const k of Object.keys(meta.layers)) {
      const L = meta.layers[k];
      const q = new Int16Array(buf, L.pos[0], L.pos[1]);
      const f = new Float32Array(q.length);
      for (let i = 0; i < q.length; i++) { const a = i % 3; f[i] = mn[a] + ((q[i] + 32767) / 65534) * (mx[a] - mn[a]); }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(f, 3));
      g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, L.idx[0], L.idx[1]), 1));
      g.computeVertexNormals();
      out[k] = g;
    }
    return (geoCache = out);
  }
  // 在 y 高度切外形网格，按 x 范围筛出一圈，按角度排序成环
  function ring(g, y, xr) {
    const p = g.attributes.position.array, ix = g.index.array, pts = [];
    for (let t = 0; t < ix.length; t += 3) {
      const v = [ix[t], ix[t + 1], ix[t + 2]].map((i) => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]]);
      for (let e = 0; e < 3; e++) {
        const a = v[e], b = v[(e + 1) % 3];
        if ((a[1] - y) * (b[1] - y) < 0) {
          const s = (y - a[1]) / (b[1] - a[1]), x = a[0] + (b[0] - a[0]) * s, z = a[2] + (b[2] - a[2]) * s;
          if (x >= xr[0] && x <= xr[1]) pts.push([x, z]);
        }
      }
    }
    if (pts.length < 6) return null;
    const cx = pts.reduce((s, q) => s + q[0], 0) / pts.length, cz = pts.reduce((s, q) => s + q[1], 0) / pts.length;
    pts.sort((u, w) => Math.atan2(u[1] - cz, u[0] - cx) - Math.atan2(w[1] - cz, w[0] - cx));
    return { pts, cx, cz };
  }
  function section(g, y, xr) {
    const r = ring(g, y, xr); if (!r) return null;
    let zmax = -9, zmin = 9, xmax = -9, xmin = 9;
    r.pts.forEach(([x, z]) => { zmax = Math.max(zmax, z); zmin = Math.min(zmin, z); xmax = Math.max(xmax, x); xmin = Math.min(xmin, x); });
    return { cx: r.cx, cz: r.cz, zmax, zmin, xmax, xmin };
  }
  // 围度：高度（m）和 x 范围（和 App 里的 14 项围度一一对应）
  const GIRTHS = {
    neck: { y: 1.43, xr: [-0.07, 0.07] }, chest: { y: 1.24, xr: [-0.142, 0.142] }, ua: { y: 1.12, xr: [-0.15, 0.15] },
    waist: { y: 1.03, xr: [-0.15, 0.15] }, la: { y: 0.95, xr: [-0.17, 0.17] }, hip: { y: 0.86, xr: [-0.19, 0.19] },
    larm: { y: 1.22, xr: [0.155, 0.3] }, rarm: { y: 1.22, xr: [-0.3, -0.155] }, lthigh: { y: 0.70, xr: [0.005, 0.2] },
    rthigh: { y: 0.70, xr: [-0.2, -0.005] }, lthm: { y: 0.55, xr: [0.01, 0.2] }, rthm: { y: 0.55, xr: [-0.2, -0.01] },
    lcalf: { y: 0.36, xr: [0.01, 0.2] }, rcalf: { y: 0.36, xr: [-0.2, -0.01] },
  };
  function ringAnchor(k, dir) {
    const gd = GIRTHS[k]; if (!gd) return null;
    const r = ring(geos().skin, gd.y, gd.xr); if (!r) return null;
    let best = null, bv = -9;
    r.pts.forEach(([x, z]) => { const v = (x - r.cx) * dir[0] + (z - r.cz) * dir[1]; if (v > bv) { bv = v; best = [x, gd.y, z]; } });
    return best;
  }

  /* ---------- 热成像（示意）：按人体部位的典型皮温给顶点上色，不做明暗 ---------- */
  const SEG = {
    torso: [[0, 0.84, 0.03], [0, 1.37, 0.0]], neck: [[0, 1.37, 0.0], [0, 1.45, 0.02]], head: [[0, 1.45, 0.03], [0, 1.58, 0.02]],
    armL: [[0.17, 1.35, 0.0], [0.2, 1.08, 0.03], [0.2, 0.86, 0.065], [0.18, 0.66, 0.09]],
    legL: [[0.09, 0.86, 0.03], [0.088, 0.47, 0.02], [0.095, 0.09, -0.02], [0.11, 0.02, 0.15]],
  };
  const RAD = { torso: 0.15, neck: 0.06, head: 0.09, armL: 0.045, legL: 0.07 };
  function nearOnPoly(p, poly) {
    let best = [9, 0], acc = 0; const lens = []; let tot = 0;
    for (let i = 0; i < poly.length - 1; i++) { const l = Math.hypot(...[0, 1, 2].map((a) => poly[i + 1][a] - poly[i][a])); lens.push(l); tot += l; }
    for (let i = 0; i < poly.length - 1; i++) {
      const a = poly[i], b = poly[i + 1], ab = [0, 1, 2].map((k) => b[k] - a[k]), ap = [0, 1, 2].map((k) => p[k] - a[k]);
      const t = Math.max(0, Math.min(1, (ab[0] * ap[0] + ab[1] * ap[1] + ab[2] * ap[2]) / (lens[i] * lens[i])));
      const d = Math.hypot(...[0, 1, 2].map((k) => a[k] + ab[k] * t - p[k]));
      if (d < best[0]) best = [d, (acc + t * lens[i]) / tot];
      acc += lens[i];
    }
    return best;
  }
  const lerp = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));
  const bump = (v, c, w) => Math.exp(-((v - c) * (v - c)) / (2 * w * w));
  function skinTemp(x, y, z, nx, ny, nz) {
    const ax = Math.abs(x), side = Math.sign(x) || 1, p = [ax, y, z];
    const cand = Object.keys(SEG).map((k) => { const [d, t] = nearOnPoly(p, SEG[k]); return [k, d - RAD[k], t]; }).sort((a, b) => a[1] - b[1]);
    const [reg, , t] = cand[0];
    const front = nz > 0.35, back = nz < -0.35, medial = nx * side < -0.35;
    let T;
    if (reg === 'head') {
      T = 34.6;
      if (y > 1.6 || (back && y > 1.47)) T = 30.6;
      else if (front && y > 1.535) T = 35.3;
      else if (ax > 0.062) T = 32.0;
      else if (front && ax < 0.016 && y > 1.47 && y < 1.505) T = 31.6;
      else if (front && ax > 0.034 && y < 1.51) T = 33.5;
      T += front ? 0.9 * bump(y, 1.522, 0.008) * bump(ax, 0.02, 0.008) : 0;
    } else if (reg === 'neck') {
      T = front ? 34.9 : 34.1;
    } else if (reg === 'torso') {
      if (back) {
        T = y > 1.12 ? 34.0 : y > 0.94 ? 33.1 : 31.7;
        T += 0.45 * bump(ax, 0, 0.022) * (y > 0.94 ? 1 : 0);
      } else {
        T = y > 1.2 ? 34.2 : y > 1.1 ? 33.7 : y > 1.0 ? 33.6 : y > 0.9 ? 32.6 : 33.6;
        if (front) T += 0.35 * bump(ax, 0, 0.025) * (y > 1.1 ? 1 : 0);
        if (front && y < 0.9) T += 0.8 * bump(ax, 0.06, 0.03);
        if (ax > 0.12 && y < 1.12 && y > 0.86) T -= 0.9;
      }
      if (ax > 0.13 && y > 1.2 && y < 1.33) T = 35.2;
    } else if (reg === 'armL') {
      T = t < 0.12 ? 33.4 : t < 0.36 ? lerp(33.0, 32.2, (t - 0.12) / 0.24) : t < 0.46 ? 31.5 : t < 0.68 ? lerp(32.1, 31.5, (t - 0.46) / 0.22) : lerp(31.0, 29.2, (t - 0.68) / 0.32);
      if (medial && t < 0.68) T += 0.8;
      if (back && t > 0.36 && t < 0.48) T -= 0.5;
    } else {
      T = t < 0.12 ? 32.6 : t < 0.4 ? lerp(31.9, 31.3, (t - 0.12) / 0.28) : t < 0.55 ? (front ? 29.2 : 32.5) : t < 0.86 ? lerp(front ? 31.2 : 31.8, 30.6, (t - 0.53) / 0.33) : lerp(29.6, 26.8, (t - 0.86) / 0.14);
      if (medial && t < 0.4) T += lerp(1.6, 0.4, t / 0.4);
      if (!medial && !front && !back && t < 0.42) T -= 0.3;
    }
    return T;
  }
  const TH = { lo: 26, hi: 36 };
  const IRON = [[0, [0.05, 0.03, 0.18]], [0.18, [0.24, 0.05, 0.52]], [0.38, [0.62, 0.07, 0.56]], [0.58, [0.9, 0.25, 0.22]], [0.76, [0.99, 0.55, 0.06]], [0.9, [1, 0.82, 0.25]], [1, [1, 0.97, 0.78]]];
  function iron(t) {
    t = Math.max(0, Math.min(1, t)); let j = 0; while (j < IRON.length - 2 && t > IRON[j + 1][0]) j++;
    const [ta, a] = IRON[j], [tb, b] = IRON[j + 1], s = (t - ta) / (tb - ta);
    return [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * s);
  }
  const TH_SPOTS = [
    { t: '额头', q: [0.02, 1.555, 0.1], side: 'r' }, { t: '颈前', q: [0.0, 1.41, 0.07], side: 'l' }, { t: '胸骨', q: [0.0, 1.22, 0.14], side: 'r' },
    { t: '下腹', q: [0.05, 0.95, 0.13], side: 'l' }, { t: '手背', q: [0.2, 0.74, 0.12], side: 'r' }, { t: '膝盖', q: [-0.09, 0.47, 0.085], side: 'l' },
    { t: '足背', q: [0.11, 0.05, 0.1], side: 'r' },
  ];
  let thermalCache = null;
  function thermal() {
    if (thermalCache) return thermalCache;
    const g = geos().skin.clone(), p = g.attributes.position.array, n = g.attributes.normal.array, N = p.length / 3;
    let T = new Float32Array(N);
    for (let i = 0; i < N; i++) T[i] = skinTemp(p[i * 3], p[i * 3 + 1], p[i * 3 + 2], n[i * 3], n[i * 3 + 1], n[i * 3 + 2]) + 0.12 * Math.sin(p[i * 3] * 61 + p[i * 3 + 1] * 37) * Math.cos(p[i * 3 + 2] * 53);
    for (let i = 0; i < N; i++) { const x = p[i * 3], y = p[i * 3 + 1]; if (x > 0.12) T[i] += 0.3 * bump(y, 1.33, 0.05) * bump(x, 0.19, 0.05); } // 示例：左肩比右肩高 0.3 °C
    const ix = g.index.array, nb = Array.from({ length: N }, () => new Set());
    for (let k = 0; k < ix.length; k += 3) for (let e = 0; e < 3; e++) { nb[ix[k + e]].add(ix[k + (e + 1) % 3]); nb[ix[k + e]].add(ix[k + (e + 2) % 3]); }
    const nbs = nb.map((s) => [...s]);
    for (let it = 0; it < 5; it++) { const o = new Float32Array(N); for (let i = 0; i < N; i++) { let s = T[i] * 3, c = 3; for (const j of nbs[i]) { s += T[j]; c++; } o[i] = s / c; } T = o; }
    const c = new Float32Array(N * 3), col = new THREE.Color();
    for (let i = 0; i < N; i++) { const [r, gg, b] = iron((T[i] - TH.lo) / (TH.hi - TH.lo)); col.setRGB(r, gg, b, THREE.SRGBColorSpace); c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b; }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    const at = (q) => { let bi = 0, bd = 9; for (let i = 0; i < N; i++) { const d = (p[i * 3] - q[0]) ** 2 + (p[i * 3 + 1] - q[1]) ** 2 + (p[i * 3 + 2] - q[2]) ** 2; if (d < bd) { bd = d; bi = i; } } return { T: T[bi], p: [p[bi * 3], p[bi * 3 + 1], p[bi * 3 + 2]], n: [n[bi * 3], n[bi * 3 + 2]] }; };
    return (thermalCache = { geo: g, at });
  }

  /* ---------- 标注：跟着模型走，背对镜头淡出，靠边时翻到另一侧 ---------- */
  let tagEls = [], tagData = [];
  function renderTags(list, dark) {
    tagLayer.innerHTML = ''; tagEls = []; tagData = list;
    const C = { warn: dark ? '#FF8A24' : '#B45309', good: dark ? '#35E89D' : '#047857', base: dark ? '#4C9BFF' : '#0066E7', hot: '#FFFFFF' };
    const ink = dark ? '#EEF2FF' : '#141E3D', mute = dark ? '#A3AFD3' : '#56627A';
    list.forEach((t) => {
      const c = C[t.tone] || C.base, r = t.side !== 'l', hot = t.tone === 'hot';
      const e = document.createElement('div'); e.className = 'tag';
      e.innerHTML = `<div class="dot"></div><div class="ln"></div><div class="lb"><span class="k"></span><span class="v"></span>${t.delta ? '<span class="d"></span>' : ''}</div>`;
      const [dot, ln, lb] = e.children;
      dot.style.background = c; dot.style.boxShadow = `0 0 0 2px ${hot ? 'rgba(0,0,0,0.5)' : dark ? '#0C1430' : '#fff'}`;
      ln.style.background = c; ln.style[r ? 'left' : 'right'] = '3px';
      lb.style[r ? 'left' : 'right'] = '15px'; lb.style.textAlign = r ? 'left' : 'right';
      Object.assign(lb.style, hot ? { background: '#1A2036', color: '#fff' } : { background: dark ? 'rgba(12,20,48,0.78)' : 'rgba(255,255,255,0.88)', boxShadow: dark ? 'none' : '0 1px 6px rgba(20,30,61,0.12)' });
      lb.querySelector('.k').textContent = t.label + ' '; lb.querySelector('.k').style.color = hot ? 'rgba(255,255,255,0.8)' : mute;
      lb.querySelector('.v').textContent = t.value || ''; lb.querySelector('.v').style.color = hot ? '#fff' : ink;
      if (t.delta) { const d = lb.querySelector('.d'); d.textContent = t.delta; d.style.color = c; }
      e.dataset.side = r ? 'r' : 'l';
      tagLayer.appendChild(e); tagEls.push(e);
    });
  }
  function resolveTags(list) {
    return (list || []).map((t) => {
      if (t.p) return t;
      if (t.girth) { const p = ringAnchor(t.girth, t.dir || [1, 0]); return p ? { ...t, p, n: t.dir || [1, 0] } : null; }
      return null;
    }).filter(Boolean);
  }

  /* ================= 场景 ================= */
  let scene, cam, ctl, renderer, raf, W, H, body, marks, mats, loop, api = {};
  function teardown() {
    cancelAnimationFrame(raf);
    if (ctl) ctl.dispose();
    if (renderer) { renderer.dispose(); renderer.forceContextLoss && renderer.forceContextLoss(); }
    stage.innerHTML = ''; tagLayer.innerHTML = ''; tagEls = []; tagData = []; api = {};
  }
  function baseScene(dark, fov, target, camPos, lim) {
    W = stage.clientWidth || window.innerWidth; H = stage.clientHeight || window.innerHeight;
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); renderer.setSize(W, H);
    stage.appendChild(renderer.domElement);
    scene = new THREE.Scene();
    cam = new THREE.PerspectiveCamera(fov, W / H, 0.1, 20);
    ctl = new window.OrbitControls(cam, renderer.domElement);
    ctl.target.set(...target); ctl.enablePan = false; ctl.minDistance = lim[0]; ctl.maxDistance = lim[1];
    ctl.minPolarAngle = Math.PI * lim[2]; ctl.maxPolarAngle = Math.PI * lim[3];
    ctl.enableDamping = true; ctl.dampingFactor = 0.08; ctl.rotateSpeed = 0.7;
    cam.position.set(...camPos); ctl.update();
    const C = dark ? 0x4c9bff : 0x0066e7;
    const rg = new THREE.RingGeometry(0.42, 0.425, 96); rg.rotateX(-Math.PI / 2);
    scene.add(new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: C, transparent: true, opacity: 0.45 })));
    return C;
  }

  function initBody(cmd) {
    const dark = !!cmd.dark, G = geos();
    const C = baseScene(dark, 28, [0, 0.83, 0.02], [0, 0.95, 3.9], [1.6, 5.2, 0.32, 0.62]);
    scene.add(new THREE.HemisphereLight(0xffffff, dark ? 0x1a2550 : 0xdfe6f2, 1.1));
    const key = new THREE.DirectionalLight(0xffffff, 1.4); key.position.set(1.5, 2.4, 2.5); scene.add(key);
    const rim = new THREE.DirectionalLight(dark ? 0x6fa8ff : 0xbcd4ff, 0.9); rim.position.set(-2, 1.6, -2.5); scene.add(rim);
    for (let i = 0; i < 72; i++) { const a = (i / 72) * Math.PI * 2, l = i % 6 ? 0.02 : 0.045; const tg = new THREE.PlaneGeometry(0.004, l); tg.rotateX(-Math.PI / 2); const m = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ color: C, transparent: true, opacity: 0.35 })); m.position.set(Math.sin(a) * (0.45 + l / 2), 0, Math.cos(a) * (0.45 + l / 2)); m.rotation.y = a; scene.add(m); }
    mats = {
      skinSolid: new THREE.MeshStandardMaterial({ color: dark ? 0xd9dfec : 0xe4e7ee, roughness: 0.62, metalness: 0.02 }),
      skinGhost: new THREE.MeshStandardMaterial({ color: dark ? 0x8fb8ff : 0xa9c6f5, roughness: 0.4, transparent: true, opacity: 0.16, depthWrite: false }),
      fatShell: new THREE.MeshStandardMaterial({ color: 0xf5b83d, roughness: 0.5, transparent: true, opacity: 0.34, depthWrite: false, emissive: 0x3a2400 }),
      envelope: new THREE.MeshStandardMaterial({ color: dark ? 0xb9c3d8 : 0xc5ccd9, roughness: 0.6 }),
      muscles: new THREE.MeshStandardMaterial({ color: 0xc46f68, roughness: 0.55 }),
      bones: new THREE.MeshStandardMaterial({ color: 0xf1ead8, roughness: 0.5 }),
      thermal: new THREE.MeshBasicMaterial({ vertexColors: true }),
    };
    body = new THREE.Group(); scene.add(body);
    marks = new THREE.Group(); scene.add(marks);
    const add = (g, m, o = 0) => { const me = new THREE.Mesh(g, m); me.renderOrder = o; body.add(me); };
    const setLayer = (L, th) => {
      body.clear();
      if (L === 'skin' || L === 'motion' || L === 'balance') add(G.skin, mats.skinSolid);
      if (L === 'fat') { add(G.envelope, mats.envelope); add(G.skin, mats.fatShell, 2); }
      if (L === 'muscle') { add(G.muscles, mats.muscles); add(G.skin, mats.skinGhost, 2); }
      if (L === 'bone') { add(G.bones, mats.bones); add(G.skin, mats.skinGhost, 2); }
      if (L === 'health') add(th ? thermal().geo : G.skin, th ? mats.thermal : mats.skinSolid);
    };
    const WARN = dark ? 0xff8a24 : 0xb45309, GOOD = dark ? 0x35e89d : 0x059669, TONE = { good: GOOD, warn: WARN, base: C };
    const line = (pts, color, op = 1) => { const g = new THREE.BufferGeometry().setFromPoints(pts.map((q) => new THREE.Vector3(...q))); const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color, transparent: true, opacity: op, depthTest: false })); l.renderOrder = 10; marks.add(l); };
    const dot = (q, color, r = 0.012) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), new THREE.MeshBasicMaterial({ color, depthTest: false })); m.position.set(...q); m.renderOrder = 11; marks.add(m); };
    const tube = (pts, color, r = 0.004, op = 0.95) => { const curve = new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q)), true); const m = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(24, pts.length), r, 6, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, depthTest: false })); m.renderOrder = 10; marks.add(m); };
    const ringPts = (k) => { const gd = GIRTHS[k], r = gd && ring(G.skin, gd.y, gd.xr); return r && r.pts.map(([x, z]) => [x, gd.y, z]); };
    const s = (y, xr = [-0.16, 0.16]) => section(G.skin, y, xr);
    const setFocus = (F, copOn) => {
      marks.clear();
      if (copOn) {
        const pts = []; let x = 0, z = 0; for (let i = 0; i < 160; i++) { x += (Math.sin(i * 0.37) + Math.sin(i * 1.3)) * 0.004 - x * 0.06 - 0.0007; z += (Math.cos(i * 0.29) + Math.sin(i * 0.9)) * 0.004 - z * 0.06 + 0.0004; pts.push([x, 0.004, z]); }
        line(pts, C, 0.9);
        const e = []; for (let i = 0; i <= 64; i++) { const a = (i / 64) * Math.PI * 2; e.push([-0.012 + Math.cos(a) * 0.05, 0.004, 0.006 + Math.sin(a) * 0.036]); } line(e, WARN, 0.9);
      }
      if (!F) return;
      if (F.rings) {
        const on = Object.fromEntries(F.rings.map((r) => [r.k, r.tone]));
        Object.keys(GIRTHS).forEach((k) => { const pts = ringPts(k); if (!pts) return; if (on[k]) tube(pts, TONE[on[k]] || C, F.girth === k ? 0.0065 : 0.0042); else line(pts.filter((_, i) => i % 2 === 0).concat([pts[0]]), C, 0.16); });
        if (!F.girth) return;
      }
      if (F.girth) {
        if (F.girth === 'all') { Object.keys(GIRTHS).forEach((k) => { const pts = ringPts(k); if (pts) tube(pts.filter((_, i) => i % 2 === 0), C, 0.0022); }); return; }
        const pts = ringPts(F.girth);
        if (pts && !F.rings) { tube(pts, C, 0.006); Object.keys(GIRTHS).filter((k) => k !== F.girth).forEach((k) => { const q = ringPts(k); if (q) line(q.filter((_, i) => i % 2 === 0).concat([q[0]]), C, 0.22); }); }
        return;
      }
      const P = F.posture;
      if (P === 'head') { const head = s(1.52, [-0.09, 0.09]), sh = s(1.36, [-0.1, 0.1]); if (head && sh) { const ear = [0.085, 1.52, head.cz + 0.015], acr = [0.085, 1.36, sh.cz - 0.01]; dot(ear, WARN); dot(acr, C); line([[0.085, 1.30, acr[2]], [0.085, 1.62, acr[2]]], C, 0.8); line([acr, ear], WARN); } }
      if (P === 'shoulder') { const L = s(1.36, [0.1, 0.25]), R = s(1.36, [-0.25, -0.1]); if (L && R) { const a = [L.xmax - 0.01, 1.368, 0.14], b = [R.xmin + 0.01, 1.36, 0.14]; dot(a, WARN); dot(b, C); line([a, b], WARN); line([[-0.26, 1.36, 0.14], [0.26, 1.36, 0.14]], C, 0.5); } }
      if (P === 'pelvis') { const h = s(0.92), ank = [0.12, 0.07, 0.02]; if (h) { const pv = [0.12, 0.92, h.cz + 0.03]; line([ank, [0.12, 1.42, 0.02]], C, 0.8); dot(ank, C); dot(pv, WARN); line([[0.12, 0.92, 0.02], pv], WARN); } }
      if (P === 'tilt') { const h = s(1.52, [-0.09, 0.09]); if (h) { const top = [0.022, 1.61, h.cz], base = [0, 1.42, h.cz]; dot(top, WARN); dot(base, C); line([base, top], WARN); line([[0, 1.38, h.cz], [0, 1.66, h.cz]], C, 0.7); } }
      if (P === 'lround' || P === 'rround') { const sx = P === 'lround' ? 1 : -1, sh = s(1.34, sx > 0 ? [0.12, 0.24] : [-0.24, -0.12]); if (sh) { const a = [0.2 * sx, 1.34, sh.zmax - 0.01]; dot(a, WARN); line([[0.2 * sx, 1.2, sh.cz - 0.04], [0.2 * sx, 1.5, sh.cz - 0.04]], C, 0.7); line([[0.2 * sx, 1.34, sh.cz - 0.04], a], WARN); } }
      if (P === 'kneeL' || P === 'kneeR') { const x = P === 'kneeL' ? 0.095 : -0.095, hip = [x, 0.86, 0.035], knee = [x, 0.47, 0.0], ank = [x, 0.08, 0.025]; dot(hip, C); dot(knee, WARN); dot(ank, C); line([hip, knee, ank], WARN); line([hip, ank], C, 0.6); }
      if (P === 'leg') { [0.09, -0.09].forEach((x) => { const hip = [x, 0.86, 0.06], knee = [x * 0.92, 0.47, 0.07], ank = [x * 0.75, 0.08, 0.04]; dot(hip, C); dot(knee, WARN); dot(ank, C); line([hip, knee, ank], WARN); line([hip, ank], C, 0.5); }); }
      if (P === 'spine') { const pts = []; for (let y = 0.98; y <= 1.46; y += 0.02) pts.push([Math.sin((y - 0.98) * 9) * 0.008, y, -0.06 - Math.sin((y - 0.98) * 6) * 0.02]); line(pts, WARN); pts.forEach((q, i) => i % 3 === 0 && dot(q, WARN, 0.007)); }
      if (F.shoulderRom) { const c0 = [0.19, 1.36, 0.02]; const arc = (deg, col) => { const a = []; for (let d = 0; d <= deg; d += 4) { const r = (d * Math.PI) / 180; a.push([c0[0] + Math.sin(r) * 0.32, c0[1] - Math.cos(r) * 0.32, c0[2]]); } line(a, col, 0.9); dot(a[a.length - 1], col); }; arc(165, C); arc(138, WARN); }
    };
    let anim = null, auto = false, dragging = false;
    const turnTo = (deg, zoom) => {
      const r0 = cam.position.clone().sub(ctl.target);
      const from = Math.atan2(r0.x, r0.z), to = (deg * Math.PI) / 180; let d = to - from; d = Math.atan2(Math.sin(d), Math.cos(d));
      const tFrom = ctl.target.clone(), tTo = new THREE.Vector3(0, zoom ? zoom.y : 0.83, 0.02);
      const L0 = Math.hypot(r0.x, r0.z), L1 = zoom ? zoom.dist : 3.9, h0 = r0.y, t0 = performance.now(); auto = false;
      anim = (now) => { const k = Math.min(1, (now - t0) / 750), e = 1 - Math.pow(1 - k, 3), a = from + d * e, L = L0 + (L1 - L0) * e;
        ctl.target.lerpVectors(tFrom, tTo, e); cam.position.set(ctl.target.x + Math.sin(a) * L, ctl.target.y + h0 * (1 - e) + 0.08 * e, ctl.target.z + Math.cos(a) * L); cam.lookAt(ctl.target); if (k >= 1) anim = null; };
    };
    renderer.domElement.addEventListener('pointerdown', () => { dragging = true; auto = false; anim = null; });
    window.addEventListener('pointerup', () => { dragging = false; });
    const v = new THREE.Vector3();
    const placeTags = () => {
      const cx = cam.position.x - ctl.target.x, cz = cam.position.z - ctl.target.z, cl = Math.hypot(cx, cz) || 1;
      for (let i = 0; i < tagData.length; i++) {
        const e = tagEls[i], t = tagData[i]; if (!e) continue;
        v.set(t.p[0], t.p[1], t.p[2]).project(cam);
        const x = (v.x * 0.5 + 0.5) * W, y = (-v.y * 0.5 + 0.5) * H;
        const facing = t.n ? (t.n[0] * cx + t.n[1] * cz) / cl : 1;
        e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
        const ln = e.children[1], lb = e.children[2], lw = lb.offsetWidth + 18, pref = t.side || 'r', edge = y < 150 ? 52 : 0;
        const side = pref === 'r' && x + lw > W - edge ? 'l' : pref === 'l' && x - lw < 6 ? 'r' : pref;
        if (e.dataset.side !== side) { e.dataset.side = side; const r = side === 'r'; ln.style.left = r ? '3px' : ''; ln.style.right = r ? '' : '3px'; lb.style.left = r ? '15px' : ''; lb.style.right = r ? '' : '15px'; lb.style.textAlign = r ? 'left' : 'right'; }
        e.style.opacity = facing < -0.4 || v.z > 1 ? '0' : facing < -0.1 ? '0.45' : '1';
      }
    };
    let last = performance.now();
    loop = (now) => {
      const dt = (now - last) / 1000; last = now;
      if (anim) anim(now);
      else if (auto && !dragging) { const r = cam.position.clone().sub(ctl.target); const a = Math.atan2(r.x, r.z) + dt * 0.45; const L = Math.hypot(r.x, r.z); cam.position.x = ctl.target.x + Math.sin(a) * L; cam.position.z = ctl.target.z + Math.cos(a) * L; }
      ctl.update(); renderer.render(scene, cam); placeTags(); raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    let lastFocus = null;
    api = {
      kind: 'body', dark,
      update(c) {
        setLayer(c.layer || 'skin', !!c.thermal);
        setFocus(c.focus || null, !!c.cop);
        let tags = resolveTags(c.tags);
        if (c.thermalSpots) tags = tags.concat(TH_SPOTS.map((sp) => { const r = thermal().at(sp.q); return { id: 'th' + sp.t, p: r.p, n: r.n, side: sp.side, label: sp.t, value: r.T.toFixed(1) + '°', tone: 'hot' }; }));
        renderTags(tags, dark);
        const fk = JSON.stringify(c.focus || null);
        if (fk !== lastFocus) { lastFocus = fk; if (c.focus && c.focus.view != null) turnTo(c.focus.view, c.focus.zoom); else turnTo(0); }
        auto = c.autoRotate !== false && !c.focus && !(c.tags && c.tags.length);
      },
    };
  }

  /* ================= 伏羲肌肉人（动作 / 平衡 / 训练热力） ================= */
  const SKIN_VERT = `
    #include <common>
    #include <skinning_pars_vertex>
    varying vec3 vN; varying vec3 vW;
    #ifdef MO_ACT
    attribute float _mid;
    uniform highp sampler2D uAct;
    uniform vec4 uRow; uniform float uHi[192]; uniform float uHeatOn;
    varying float vAct; varying float vHi;
    #endif
    void main() {
      #include <beginnormal_vertex>
      #include <skinbase_vertex>
      #include <skinnormal_vertex>
      #include <begin_vertex>
      #include <skinning_vertex>
      #ifdef MO_ACT
      int m = int(_mid + 0.5);
      vAct = mix(texelFetch(uAct, ivec2(m, int(uRow.x)), 0).r, texelFetch(uAct, ivec2(m, int(uRow.y)), 0).r, uRow.z);
      vHi = uHi[m];
      if (uHeatOn > 0.5) { vAct = uHi[m]; vHi = 0.0; }
      transformed += normalize(objectNormal) * (0.002 * vAct + 0.0012 * (0.35 + 0.65 * fract(_mid * 0.6180339)));
      #endif
      vec4 w = modelMatrix * vec4(transformed, 1.0);
      vW = w.xyz; vN = normalize(mat3(modelMatrix) * objectNormal);
      gl_Position = projectionMatrix * viewMatrix * w;
    }`;
  const LIGHT = `
    float moLight(vec3 n, float wrap) {
      vec3 k = normalize(vec3(0.45, 0.75, 0.6)), f = normalize(vec3(-0.6, 0.3, 0.5));
      return 0.16 * (0.5 + 0.5 * n.y) + 0.36 * max((dot(n, k) + wrap) / (1.0 + wrap), 0.0) + 0.08 * max(dot(n, f), 0.0);
    }`;
  let motionGlb = null, actTex = null;
  async function motionAssets() {
    if (!window.MOTION_ACT) await loadScript('motion.data.js');
    if (!motionGlb) motionGlb = new Response(new Blob([b64(window.MOTION_GLB_GZ_B64)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    if (!actTex) {
      const M = window.MOTION_ACT;
      actTex = new THREE.DataTexture(b64(window.MOTION_ACT_B64), M.M, M.rows, THREE.RedFormat, THREE.UnsignedByteType);
      actTex.minFilter = actTex.magFilter = THREE.NearestFilter; actTex.unpackAlignment = 1; actTex.generateMipmaps = false; actTex.needsUpdate = true;
    }
    return motionGlb;
  }
  function motionMats(dark) {
    const lin = (h) => new THREE.Color(h);
    const ghost = new THREE.ShaderMaterial({
      vertexShader: SKIN_VERT,
      fragmentShader: `uniform vec3 uFace; uniform vec3 uRim; uniform float uFaceA; uniform float uEdgeA; varying vec3 vN; varying vec3 vW;
        void main(){ vec3 n = normalize(vN); vec3 v = normalize(cameraPosition - vW); float fr = pow(1.0 - clamp(abs(dot(n, v)), 0.0, 1.0), 2.6);
          gl_FragColor = vec4(mix(uFace, uRim, fr), mix(uFaceA, uEdgeA, fr));
          #include <colorspace_fragment>
        }`,
      uniforms: { uFace: { value: lin(dark ? '#9FB6E0' : '#FFFFFF') }, uRim: { value: lin(dark ? '#7FA6F0' : '#93A6C0') }, uFaceA: { value: dark ? 0.03 : 0.04 }, uEdgeA: { value: dark ? 0.38 : 0.32 } },
      transparent: true, depthWrite: false, toneMapped: false,
    });
    const bone = new THREE.ShaderMaterial({
      vertexShader: SKIN_VERT,
      fragmentShader: `${LIGHT} uniform vec3 uBone; varying vec3 vN; varying vec3 vW;
        void main(){ vec3 n = normalize(vN); vec3 v = normalize(cameraPosition - vW); float sd = dot(n, v); if (sd < 0.0) n = -n; float ndv = clamp(abs(sd), 0.0, 1.0);
          vec3 c = uBone * (0.5 + moLight(n, 0.45)); c *= mix(vec3(1.0), vec3(0.93, 0.89, 0.83), 0.9 * pow(1.0 - ndv, 2.4));
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
      uniforms: { uBone: { value: lin('#F1EBDF') } }, transparent: true, depthWrite: true, toneMapped: false,
    });
    const muscle = new THREE.ShaderMaterial({
      defines: { MO_ACT: '' },
      vertexShader: SKIN_VERT,
      fragmentShader: `${LIGHT}
        uniform vec3 uRest; uniform vec3 uRose; uniform vec3 uRed; uniform vec3 uHiC; uniform float uTime;
        varying vec3 vN; varying vec3 vW; varying float vAct; varying float vHi;
        void main(){ vec3 n = normalize(vN); vec3 v = normalize(cameraPosition - vW); float sd = dot(n, v); if (sd < 0.0) n = -n; float ndv = clamp(abs(sd), 0.0, 1.0);
          float a = smoothstep(0.04, 0.85, vAct);
          vec3 alb = a < 0.5 ? mix(uRest, uRose, a * 2.0) : mix(uRose, uRed, a * 2.0 - 1.0);
          float pulse = 0.72 + 0.28 * sin(uTime * 3.2);
          alb = mix(alb, uHiC, vHi * (0.78 + 0.22 * pulse));
          vec3 c = alb * (0.42 + moLight(n, 0.35) * 1.15);
          c *= mix(1.0, 0.72, pow(1.0 - ndv, 1.8));
          c += uRed * a * 0.12 * (0.3 + 0.7 * pow(1.0 - ndv, 1.5)) * (1.0 - vHi);
          c += uHiC * vHi * (0.18 + 0.3 * pulse) * pow(1.0 - ndv, 1.2);
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
      uniforms: { uAct: { value: actTex }, uRow: { value: new THREE.Vector4() }, uHi: { value: new Array(192).fill(0) }, uHeatOn: { value: 0 }, uTime: { value: 0 },
        uRest: { value: lin('#EEE3D8') }, uRose: { value: lin('#EE8F95') }, uRed: { value: lin('#E5332A') }, uHiC: { value: lin('#FFA319') } },
      transparent: true, depthWrite: true, toneMapped: false,
    });
    return { ghost, bone, muscle };
  }
  async function initMotion(cmd, token) {
    const buf = await motionAssets();
    const gltf = await new Promise((res, rej) => new window.GLTFLoader().parse(buf.slice(0), '', res, rej));
    if (token !== initToken) return;
    const dark = !!cmd.dark;
    const yaw0 = -0.5, dist = 4.1;
    const C = baseScene(dark, 26, [0, 0.86, 0], [Math.sin(yaw0) * dist, 1.05, Math.cos(yaw0) * dist], [2.2, 5.5, 0.3, 0.6]);
    const WARN = dark ? 0xff8a24 : 0xb45309;
    const cop = new THREE.Group(); scene.add(cop);
    { const pts = []; let x = 0, z = 0; for (let i = 0; i < 180; i++) { x += (Math.sin(i * 0.37) + Math.sin(i * 1.3)) * 0.004 - x * 0.06 + 0.0009; z += (Math.cos(i * 0.29) + Math.sin(i * 0.9)) * 0.004 - z * 0.06 + 0.0006; pts.push(new THREE.Vector3(x, 0.004, z)); }
      cop.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: C, transparent: true, opacity: 0.85 })));
      const e = []; for (let i = 0; i <= 64; i++) { const a = (i / 64) * Math.PI * 2; e.push(new THREE.Vector3(0.014 + Math.cos(a) * 0.055, 0.004, 0.01 + Math.sin(a) * 0.04)); }
      cop.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(e), new THREE.LineBasicMaterial({ color: WARN }))); }
    const root = gltf.scene; scene.add(root);
    const skin = root.getObjectByName('skin'), mus = root.getObjectByName('muscle'), bone = root.getObjectByName('bone');
    for (const m of [mus, bone]) if (m.skeleton !== skin.skeleton) m.bind(skin.skeleton, skin.bindMatrix);
    [skin, mus, bone].forEach((m) => { m.geometry.computeVertexNormals(); m.frustumCulled = false; });
    const mm = motionMats(dark);
    skin.material = mm.ghost; skin.renderOrder = 3; bone.material = mm.bone; bone.renderOrder = 1; mus.material = mm.muscle; mus.renderOrder = 2;
    const mid = mus.geometry.attributes._mid, pos = mus.geometry.attributes.position, sx = new Float32Array(192), sn = new Float32Array(192);
    for (let i = 0; i < mid.count; i++) { const m = Math.round(mid.getX(i)); sx[m] += pos.getX(i); sn[m]++; }
    const sideOf = (m) => (sn[m] ? sx[m] / sn[m] : 0);
    const M = window.MOTION_ACT;
    const setHi = (h) => {
      const u = mm.muscle.uniforms.uHi.value;
      mm.muscle.uniforms.uHeatOn.value = h && h.heat ? 1 : 0;
      if (h && h.heat) { for (let m = 0; m < 192; m++) u[m] = h.heat[M.groups[m]] || 0; return; }
      for (let m = 0; m < 192; m++) u[m] = h && h.groups && h.groups.includes(M.groups[m]) && (!h.side || (h.side === 'L' ? sideOf(m) > 0.03 : sideOf(m) < -0.03)) ? 1 : 0;
    };
    const peak = (k, g) => { const arr = M.clips[k] && M.clips[k].bars[g]; if (!arr) return 0.5; let bi = 0; arr.forEach((v, i) => { if (v > arr[bi]) bi = i; }); return bi / (arr.length - 1); };
    let holdT = null;
    const mixer = new THREE.AnimationMixer(root), actions = {};
    for (const k of ['squat', 'press', 'kick']) { const clip = THREE.AnimationClip.findByName(gltf.animations, k); if (clip) { const a = mixer.clipAction(clip); a.play(); a.setEffectiveWeight(0); actions[k] = { a, dur: clip.duration }; } }
    let cur = null, t = 0;
    const goal = { y: 0.86, d: 4.1 };
    const setMode = (md, h) => {
      cur = md; t = 0; setHi(h); holdT = h && h.hold ? peak(md, 'shoulders') : md === 'heat' ? 0.002 : null;
      Object.assign(goal, md === 'press' ? { y: 1.04, d: 5.1 } : md === 'sway' || md === 'heat' ? { y: 0.84, d: 3.8 } : { y: 0.84, d: 4.0 });
      Object.entries(actions).forEach(([k, o]) => o.a.setEffectiveWeight(k === (md === 'sway' || md === 'heat' ? 'squat' : md) ? 1 : 0));
      cop.visible = md === 'sway';
    };
    let last = performance.now(), yawT = 0, dragging = false, touched = false, barT = 0;
    renderer.domElement.addEventListener('pointerdown', () => { dragging = true; touched = true; });
    window.addEventListener('pointerup', () => { dragging = false; });
    const row = mm.muscle.uniforms.uRow.value;
    loop = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const clipK = cur === 'sway' || cur === 'heat' ? 'squat' : cur, o = actions[clipK], c = M.clips[clipK];
      if (o) {
        if (cur === 'sway') { o.a.time = 0.02; root.rotation.set(Math.sin(now / 900) * 0.012, 0, Math.sin(now / 1300 + 1) * 0.014); }
        else if (holdT != null) { t = holdT * o.dur; o.a.time = t; root.rotation.set(0, 0, 0); }
        else { t = (t + dt) % o.dur; o.a.time = t; root.rotation.set(0, 0, 0); }
        mixer.update(0);
        const f = ((cur === 'sway' ? 0.02 : t) / o.dur) * (c.frames - 1), i = Math.min(c.frames - 2, Math.floor(f));
        row.set(c.row0 + i, c.row0 + i + 1, f - i, 0);
        barT += dt;
        if (barT > 0.1 && cur !== 'heat') { barT = 0; post({ type: 'bars', bars: Object.entries(c.bars).map(([g, arr]) => [g, cur === 'sway' ? arr[0] / 255 : (arr[i] + (arr[i + 1] - arr[i]) * (f - i)) / 255]) }); }
      }
      mm.muscle.uniforms.uTime.value = now / 1000;
      { const k = Math.min(1, dt * 3); ctl.target.y += (goal.y - ctl.target.y) * k; if (!touched) { const r = cam.position.clone().sub(ctl.target), L = Math.hypot(r.x, r.z), L2 = L + (goal.d - L) * k; cam.position.x = ctl.target.x + (r.x / L) * L2; cam.position.z = ctl.target.z + (r.z / L) * L2; cam.position.y = ctl.target.y + 0.2; } }
      if (!dragging) { yawT += dt; const r = cam.position.clone().sub(ctl.target), L = Math.hypot(r.x, r.z), a = cur === 'heat' ? yaw0 + yawT * 0.5 : yaw0 + Math.sin(yawT * 0.35) * 0.32; if (!touched) { cam.position.x = ctl.target.x + Math.sin(a) * L; cam.position.z = ctl.target.z + Math.cos(a) * L; } }
      ctl.update(); renderer.render(scene, cam); raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    api = { kind: 'motion', dark, update(c2) { setMode(c2.motion || 'squat', c2.hi || null); } };
  }

  /* ================= 对外接口 ================= */
  let initToken = 0, pending = null;
  async function apply(cmd) {
    if (typeof cmd === 'string') cmd = JSON.parse(cmd);
    const kind = cmd.mode === 'motion' ? 'motion' : 'body';
    if (api.kind !== kind || api.dark !== !!cmd.dark) {
      const token = ++initToken; teardown(); loading.style.display = 'grid';
      try { if (kind === 'body') initBody(cmd); else await initMotion(cmd, token); } catch (e) { loading.textContent = '三维载入失败'; console.error(e); return; }
      if (token !== initToken) return;
      loading.style.display = 'none';
    }
    api.update && api.update(cmd);
  }
  window.vbViewer = { apply: (c) => { pending = c; return apply(c); } };
  window.addEventListener('message', (e) => { if (e.data && e.data.vbViewer) window.vbViewer.apply(e.data.vbViewer); });
  window.addEventListener('resize', () => { if (pending) { api = {}; window.vbViewer.apply(pending); } });
  // 默认：链接里带 ?demo=1 时直接显示外形层（调试用）
  if (/demo=1/.test(location.search)) window.vbViewer.apply({ mode: 'body', layer: 'skin' });
  post({ type: 'ready' });
})();
