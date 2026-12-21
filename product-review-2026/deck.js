/* 汇报 HTML PPT · 引擎（无依赖，双击 index.html 即可离线运行）
   1920×1080 等比画布 · 分步显示 · 键盘/点击/触屏翻页 · 总览 · 备注 · 计时与节奏 ·
   演讲者视图（双窗口同步）· 深链 · 进度条 · 附录直达 · 打印成 PDF。
   配置写在 index.html 的 window.DECK 里，本文件一般不需要改。 */
(() => {
  'use strict';
  const W = 1920, H = 1080;
  const Q = new URLSearchParams(location.search);
  const PRESENTER = Q.has('presenter');
  const SHOWALL = Q.has('all');            // ?all=1  所有分步一次显示（截图 / 检查用）
  const CLEAN = Q.has('clean');            // ?clean=1 隐藏【待填】高亮（正式演出前最后一道）
  const ID = Math.random().toString(36).slice(2);
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const safe = (f, d) => { try { return f(); } catch (e) { return d; } };

  /* ---------- 配置 ---------- */
  const CFG = Object.assign({
    key: 'deck',                 // 存储键前缀：同一台电脑上不同的 deck 用不同的 key，计时和同步才不串
    logo: 'assets/logo.svg',     // 顶栏 logo；设为 '' 则不显示
    logoAlt: 'logo',
    appendix: 'X',               // 附录章节的代号：不计入页数和计时，页码显示为 A1、A2…
    pageNo: false,               // 顶栏右侧显示页码
    evidenceBadges: false,       // 顶栏显示 data-ev 的证据徽标
    chapters: {},                // { 代号: { n: '01 章节名', c: '#颜色', plain: 不显示 k/kn } }
    evidence: { '实测': 'm', '推算': 'c', '判断': 'j' },   // data-ev 的取值 → 徽标样式
    totalMin: 0,                 // 总时长（分钟）；0 = 取各页 data-min 之和
  }, window.DECK || {});
  const CH = CFG.chapters;
  const chOf = (k) => CH[k] || { n: '', c: 'var(--brand)', plain: true };
  const K = (s) => CFG.key + '.' + s;

  /* ---------- 骨架：只写 <main class="deck"> 也能跑 ---------- */
  let deckEl = $('.deck');
  if (!deckEl) return;
  if (!$('.viewport')) {
    const vp = document.createElement('div'); vp.className = 'viewport';
    const stg = document.createElement('div'); stg.className = 'stage';
    deckEl.parentNode.insertBefore(vp, deckEl); vp.appendChild(stg); stg.appendChild(deckEl);
  }
  const ensure = (cls, html) => { if (!$('.' + cls.split(' ')[0])) document.body.insertAdjacentHTML('beforeend', `<div class="${cls}">${html || ''}</div>`); };
  ensure('progress', '<i></i>');
  ensure('hud'); ensure('notesbar'); ensure('black');
  ensure('ov', '<h2>总览<span>方向键选择 · 回车跳转 · Esc 关闭</span></h2><div class="ov-grid"></div>');
  ensure('help', `<div class="help-card"><h2>快捷键</h2>
    <div class="help-row"><span><kbd>→</kbd><kbd>空格</kbd><kbd>点击</kbd></span><span>下一步 / 下一页</span></div>
    <div class="help-row"><span><kbd>←</kbd><kbd>点击左缘</kbd></span><span>上一步 / 上一页</span></div>
    <div class="help-row"><span><kbd>数字</kbd><kbd>回车</kbd></span><span>跳到第 N 页</span></div>
    <div class="help-row"><span><kbd>O</kbd></span><span>总览（缩略图）</span></div>
    <div class="help-row"><span><kbd>A</kbd></span><span>跳到附录首页</span></div>
    <div class="help-row"><span><kbd>P</kbd></span><span>打开演讲者视图（备注 · 下一页 · 计时），两个窗口自动同步</span></div>
    <div class="help-row"><span><kbd>N</kbd></span><span>在本窗口底部显示备注 / 逐字稿</span></div>
    <div class="help-row"><span><kbd>T</kbd><kbd>R</kbd></span><span>显示计时与节奏 / 计时归零</span></div>
    <div class="help-row"><span><kbd>F</kbd><kbd>B</kbd></span><span>全屏 / 黑屏</span></div>
    <div class="help-row"><span><kbd>C</kbd></span><span>隐藏【待填】高亮</span></div>
    <div class="help-row"><span><kbd>Ctrl</kbd><kbd>P</kbd></span><span>打印成 PDF（每页一张，分步全部展开）</span></div>
    <div class="help-row"><span><kbd>?</kbd></span><span>本帮助</span></div></div>`);

  /* ---------- 页面登记 ---------- */
  const slides = $$('.deck > .slide');
  const isAppx = (s) => s.dataset.ch === CFG.appendix;
  const info = [];
  let mainN = 0, appN = 0;
  slides.forEach((s) => { if (!isAppx(s)) mainN++; });
  slides.forEach((s, i) => {
    const appx = isAppx(s);
    const label = appx ? 'A' + (++appN) : String(i + 1);
    const same = slides.filter((x) => x.dataset.ch === s.dataset.ch && !x.classList.contains('sec'));
    info.push({
      el: s, i, label, appx, ch: s.dataset.ch, title: s.dataset.title || '',
      min: parseFloat(s.dataset.min || '0'), k: same.indexOf(s) + 1, kn: same.length,
      steps: Math.max(0, ...$$('.st, [data-at]', s).map((e) => e.dataset.at ? Math.max(...e.dataset.at.split(',').map(Number)) : (+e.dataset.s || 0))),
    });
  });
  // 计划用时：每页开始时应已过去多少分钟（仅主线）
  let acc = 0;
  info.forEach((p) => { p.planStart = acc; if (!p.appx) acc += p.min; });
  const PLAN_TOTAL = acc;
  const TOTAL_MIN = CFG.totalMin || Math.round(PLAN_TOTAL);

  /* ---------- 背景 / 顶栏注入 ---------- */
  slides.forEach((s, i) => {
    const p = info[i], c = chOf(p.ch);
    s.id = 's' + p.label;
    s.style.setProperty('--c', c.c);
    if (s.classList.contains('cover') || s.classList.contains('end') || s.classList.contains('bare')) return;
    const chipTxt = p.appx ? '附录 ' + p.label : (c.plain || p.kn < 2 || p.k < 1 ? c.n : `${c.n} · ${p.k}/${p.kn}`);
    const evs = (s.dataset.ev || '').split(/[,，]/).map((x) => x.trim()).filter(Boolean)
      .map((x) => `<span class="ev ev-${CFG.evidence[x] || 'm'}"><i></i>${x}</span>`).join('');
    s.insertAdjacentHTML('afterbegin',
      `<div class="slide-bg"><i class="bg-glow"></i><i class="bg-dots"></i></div>` +
      `<div class="chrome">${CFG.logo ? `<img class="logo" src="${CFG.logo}" alt="${CFG.logoAlt}">` : ''}` +
      (chipTxt ? `<span class="chip">${chipTxt}</span>` : '') + (evs && CFG.evidenceBadges ? `<span class="evs">${evs}</span>` : '') +
      (CFG.pageNo ? `<span class="pg">${p.appx ? p.label : p.label + ' / ' + mainN}</span>` : '') + `</div>`);
  });
  if (CLEAN) document.body.classList.add('clean');
  if (SHOWALL) deckEl.classList.add('all');

  /* ---------- 状态 ---------- */
  let cur = 0, step = 0, t0 = null;
  const keyOf = (i) => info[i].label;
  /* 分步：.st[data-s] 逐组出现；[data-at] 当前站 .cur / 已过 .past；
     [data-kf] 关键帧（镜头、光圈、移动的圆点）：取 s<=n 的最后一帧，把其中的 CSS 变量写到元素上。
     克隆（总览、演讲者视图）也走这里，所以状态与主画面一致。 */
  const applySteps = (el, n) => {
    el.dataset.step = n;
    $$('.st', el).forEach((e) => e.classList.toggle('on', (+e.dataset.s || 0) <= n));
    $$('[data-at]', el).forEach((e) => {
      const at = e.dataset.at.split(',').map(Number);
      e.classList.toggle('cur', at.includes(n));
      e.classList.toggle('past', Math.max(...at) < n);
    });
    $$('[data-kf]', el).forEach((e) => {
      const kf = e._kf || (e._kf = safe(() => JSON.parse(e.dataset.kf), []));
      let f = null; kf.forEach((k) => { if (k[0] <= n) f = k[1]; });
      if (f) Object.entries(f).forEach(([k, v]) => e.style.setProperty(k, v));
    });
  };
  const fmt = (sec) => { sec = Math.max(0, Math.round(sec)); return String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0'); };

  function indexFromHash() {
    const h = decodeURIComponent(location.hash.replace('#', '')).toUpperCase();
    const j = info.findIndex((p) => p.label.toUpperCase() === h);
    return j >= 0 ? j : 0;
  }

  function go(i, st = 0, o = {}) {
    i = Math.max(0, Math.min(slides.length - 1, i));
    const P = info[i];
    st = st === 'end' ? P.steps : Math.max(0, Math.min(P.steps, st));
    if (i !== cur || !slides[cur].classList.contains('active')) {
      slides.forEach((s, j) => {
        s.classList.toggle('active', j === i);
        s.classList.toggle('before', j < i);
      });
    }
    cur = i; step = SHOWALL ? P.steps : st;
    applySteps(P.el, step);
    if (!o.noHash) safe(() => history.replaceState(null, '', '#' + P.label));
    renderUI();
    if (!o.silent) {
      if (t0 === null && cur > 0 && !PRESENTER) startTimer();      // 计时在首次离开封面时开始
      emit({ t: 'state', i: cur, s: step, t0 });
    }
  }
  const next = () => { const P = info[cur]; if (step < P.steps) go(cur, step + 1); else if (cur < slides.length - 1) { if (t0 === null) startTimer(); go(cur + 1, 0); } };
  const prev = () => { if (step > 0) go(cur, step - 1); else if (cur > 0) go(cur - 1, 'end'); };

  /* ---------- 缩放 ---------- */
  const stage = $('.stage');
  function layout() {
    const k = Math.min(innerWidth / W, innerHeight / H);
    stage.style.transform = `translate(-50%,-50%) scale(${k})`;
    fitPresenter();
  }
  addEventListener('resize', layout);

  /* ---------- 进度 / HUD ---------- */
  const progress = $('.progress i');
  const hud = $('.hud');
  const notesBar = $('.notesbar');
  function renderUI() {
    const P = info[cur];
    if (progress) progress.style.width = (P.appx ? 100 : ((cur + (P.steps ? step / (P.steps + 1) : 0)) / Math.max(1, mainN - 1)) * 100) + '%';
    if (notesBar && notesBar.classList.contains('on')) fillNotes(notesBar);
    if (PRESENTER) renderPresenter();
    tick();
  }
  function notesHTML(i) {
    const n = $('.notes', info[i].el);
    return n ? n.innerHTML : '';
  }
  function fillNotes(box) { box.innerHTML = notesHTML(cur) || '<p style="opacity:.6">（本页无备注）</p>'; }

  /* ---------- 计时 ---------- */
  function startTimer() { t0 = Date.now(); safe(() => localStorage.setItem(K('t0'), String(t0))); }
  function resetTimer() { t0 = null; safe(() => localStorage.removeItem(K('t0'))); emit({ t: 'state', i: cur, s: step, t0: null }); tick(); }
  function paceInfo() {
    if (t0 === null) return null;
    const el = (Date.now() - t0) / 1000, plan = info[cur].planStart * 60;
    return { el, delta: el - plan };
  }
  function paceText(d) {
    if (Math.abs(d) < 20) return ['准点', ''];
    return d > 0 ? ['慢了 ' + fmt(d), 'late'] : ['快了 ' + fmt(-d), 'early'];
  }
  function tick() {
    const pi = paceInfo();
    if (hud && hud.classList.contains('on')) {
      hud.innerHTML = pi
        ? `<span>${fmt(pi.el)} / ${TOTAL_MIN}:00</span><span class="${paceText(pi.delta)[1]}">${paceText(pi.delta)[0]}</span><span>本页计划 ${info[cur].min} 分</span>`
        : `<span>计时未开始（翻过封面自动开始）</span>`;
    }
    if (PRESENTER && $('#clock')) {
      $('#clock').textContent = pi ? fmt(pi.el) : '00:00';
      const pe = $('#pace');
      const [txt, cls] = pi ? paceText(pi.delta) : ['未开始', ''];
      pe.textContent = txt; pe.className = 'pace ' + cls;
      $('#planat').textContent = `计划 ${fmt(info[cur].planStart * 60)} 进入本页`;
    }
  }
  setInterval(tick, 500);

  /* ---------- 同步（演讲者窗口 ⇄ 观众窗口）---------- */
  const bc = safe(() => new BroadcastChannel(K('sync')), null);
  function emit(m) {
    m.from = ID;
    safe(() => bc && bc.postMessage(m));
    safe(() => localStorage.setItem(K('sync'), JSON.stringify({ ...m, r: Math.random() })));
  }
  function recv(m) {
    if (!m || m.from === ID) return;
    if (m.t === 'state') { if (m.t0 !== undefined) t0 = m.t0; go(m.i, m.s, { silent: true }); }
    else if (m.t === 'hello') emit({ t: 'state', i: cur, s: step, t0 });
  }
  if (bc) bc.onmessage = (e) => recv(e.data);
  addEventListener('storage', (e) => { if (e.key === K('sync') && e.newValue) recv(safe(() => JSON.parse(e.newValue))); });

  /* ---------- 总览 ---------- */
  const ov = $('.ov'); let ovSel = 0, ovBuilt = false;
  const cloneSlide = (p, n, where) => {
    const c = p.el.cloneNode(true); c.classList.add('active'); c.classList.remove('before'); c.removeAttribute('id');
    applySteps(c, n);
    if (window.__deckClone) safe(() => window.__deckClone(c, where));
    return c;
  };
  function buildOverview() {
    if (ovBuilt) return; ovBuilt = true;
    const grid = $('.ov-grid');
    info.forEach((p) => {
      const card = document.createElement('div');
      card.className = 'ov-card'; card.style.setProperty('--c', chOf(p.ch).c); card.dataset.i = p.i;
      card.innerHTML = `<div class="ov-thumb"><div class="tk"></div></div><div class="ov-cap"><b>${p.label}　${p.title}</b><span>${p.appx || !p.min ? '' : p.min + ' 分'}</span></div>`;
      $('.tk', card).appendChild(cloneSlide(p, p.steps, 'ov'));
      card.addEventListener('click', () => { toggleOverview(false); go(p.i, 0); });
      grid.appendChild(card);
    });
    scaleThumbs();
  }
  function scaleThumbs() { $$('.ov-thumb').forEach((t) => { const k = t.clientWidth / W; $('.tk', t).style.transform = `scale(${k})`; }); }
  function selOv(i) { ovSel = Math.max(0, Math.min(slides.length - 1, i)); $$('.ov-card').forEach((c, j) => c.classList.toggle('sel', j === ovSel)); const c = $$('.ov-card')[ovSel]; c && c.scrollIntoView({ block: 'nearest' }); }
  function toggleOverview(on) {
    on = on === undefined ? !ov.classList.contains('on') : on;
    if (on) { buildOverview(); ov.classList.add('on'); scaleThumbs(); selOv(cur); } else ov.classList.remove('on');
  }
  addEventListener('resize', () => ovBuilt && scaleThumbs());

  /* ---------- 演讲者视图 ---------- */
  let pCur, pNext;
  function buildPresenter() {
    document.body.classList.add('presenter');
    const root = document.createElement('div'); root.className = 'pres';
    root.innerHTML = `
      <div class="pcol">
        <div class="pbox" id="pcur"><div class="pst"></div></div>
        <div class="pnotes" id="pnotes"></div>
      </div>
      <div class="pcol">
        <div class="ptimer"><span id="clock">00:00</span><span class="of">/ ${TOTAL_MIN}:00</span><span class="pace" id="pace"></span><span class="of" id="planat"></span></div>
        <div class="pbox nxt" id="pnext"><div class="pst"></div></div>
        <div class="pmeta"><span id="pwhere"></span><span id="pstep"></span></div>
        <div class="pchaps" id="pchaps"></div>
        <div class="pbtns"><button data-a="prev">← 上一步</button><button data-a="next">下一步 →</button><button data-a="a-">备注 A−</button><button data-a="a+">备注 A+</button><button data-a="reset">计时归零</button><button data-a="ov">总览</button></div>
      </div>`;
    document.body.appendChild(root);
    pCur = $('#pcur .pst'); pNext = $('#pnext .pst');
    $('.pbtns').addEventListener('click', (e) => {
      const a = e.target.dataset.a; if (!a) return;
      if (a === 'prev') prev(); else if (a === 'next') next(); else if (a === 'reset') resetTimer(); else if (a === 'ov') toggleOverview();
      else { const cs = getComputedStyle(root).getPropertyValue('--nf'); const v = parseInt(cs) || 26; root.style.setProperty('--nf', (a === 'a+' ? v + 2 : v - 2) + 'px'); }
    });
    // 章节计划
    const chapters = [];
    info.filter((p) => !p.appx).forEach((p) => { let c = chapters[chapters.length - 1]; if (!c || c.ch !== p.ch) { c = { ch: p.ch, min: 0, from: p.i, to: p.i }; chapters.push(c); } c.min += p.min; c.to = p.i; });
    $('#pchaps').innerHTML = chapters.map((c) => `<div class="pchap" style="--c:${chOf(c.ch).c}" data-from="${c.from}" data-to="${c.to}"><i></i><span>${chOf(c.ch).n || '—'}</span><span>${Math.round(c.min * 10) / 10} 分</span></div>`).join('');
  }
  function mount(box, i, stepN) {
    box.innerHTML = '';
    if (i < 0 || i >= slides.length) return;
    box.appendChild(cloneSlide(info[i], stepN, 'pres'));
  }
  function fitPresenter() {
    if (!PRESENTER || !pCur) return;
    [pCur, pNext].forEach((b) => { const k = b.parentElement.clientWidth / W; b.style.transform = `scale(${k})`; });
  }
  function renderPresenter() {
    const P = info[cur];
    mount(pCur, cur, step);
    // 下一页：本页还有分步则显示"下一步后的本页"，否则显示下一页
    if (step < P.steps) mount(pNext, cur, step + 1); else mount(pNext, cur + 1, 0);
    fitPresenter();
    $('#pnotes').innerHTML = notesHTML(cur) || '<p class="none">（本页无备注）</p>';
    $('#pnotes').scrollTop = 0;
    $('#pwhere').innerHTML = `<b>${P.label}${P.appx ? '' : ' / ' + mainN}</b>　${P.title}`;
    $('#pstep').textContent = P.steps ? `步骤 ${step} / ${P.steps}` : '';
    $$('.pchap').forEach((c) => { const f = +c.dataset.from, t = +c.dataset.to; c.classList.toggle('cur', cur >= f && cur <= t); c.classList.toggle('done', cur > t); });
  }
  function openPresenter() {
    const base = location.href.split('#')[0].split('?')[0];
    window.open(base + '?presenter=1#' + keyOf(cur), CFG.key + '-presenter', 'width=1500,height=900');
  }

  /* ---------- 输入 ---------- */
  let digits = '', digitsT = 0;
  const help = $('.help'), black = $('.black');
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target.closest && e.target.closest('input, textarea, select, [contenteditable]')) return;
    const k = e.key;
    if (ov.classList.contains('on')) {
      if (k === 'Escape' || k.toLowerCase() === 'o') return toggleOverview(false);
      if (k === 'ArrowRight') return selOv(ovSel + 1); if (k === 'ArrowLeft') return selOv(ovSel - 1);
      if (k === 'ArrowDown') return selOv(ovSel + 4); if (k === 'ArrowUp') return selOv(ovSel - 4);
      if (k === 'Enter') { toggleOverview(false); return go(ovSel, 0); }
      return;
    }
    if (help.classList.contains('on')) { if (k === 'Escape' || k === '?' || k === 'Enter') help.classList.remove('on'); return; }
    if (/^\d$/.test(k)) { digits += k; clearTimeout(digitsT); digitsT = setTimeout(() => (digits = ''), 1800); return; }
    if (k === 'Enter' && digits) { const n = Math.max(1, Math.min(mainN, +digits)); digits = ''; return go(n - 1, 0); }
    switch (k) {
      case 'ArrowRight': case 'ArrowDown': case 'PageDown': case ' ': case 'Enter': e.preventDefault(); next(); break;
      case 'ArrowLeft': case 'ArrowUp': case 'PageUp': case 'Backspace': e.preventDefault(); prev(); break;
      case 'Home': go(0, 0); break;
      case 'End': go(mainN - 1, 0); break;
      case 'o': case 'O': toggleOverview(true); break;
      case 'n': case 'N': if (!PRESENTER) { notesBar.classList.toggle('on'); fillNotes(notesBar); } break;
      case 't': case 'T': if (!PRESENTER) { hud.classList.toggle('on'); tick(); } break;
      case 'r': case 'R': resetTimer(); break;
      case 'p': case 'P': if (!PRESENTER) openPresenter(); break;
      case 'f': case 'F': safe(() => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()); break;
      case 'b': case 'B': black.classList.toggle('on'); break;
      case 'c': case 'C': document.body.classList.toggle('clean'); break;
      case 'a': case 'A': if (mainN < slides.length) go(mainN, 0); break;      // 跳到附录首页
      case '?': case '/': help.classList.add('on'); break;
      case 'Escape': black.classList.remove('on'); notesBar.classList.remove('on'); break;
    }
  });

  // 点击：左 12% 回退，其余前进（交互元素除外）；触屏左右滑
  const OPER = 'a, button, input, select, textarea, video, .ov, .help, .notesbar, .no-nav';
  deckEl.addEventListener('click', (e) => {
    if (PRESENTER || e.target.closest(OPER)) return;
    const r = stage.getBoundingClientRect();
    (e.clientX - r.left) / r.width < 0.12 ? prev() : next();
  });
  let tx = null;
  addEventListener('touchstart', (e) => { tx = e.touches[0].clientX; }, { passive: true });
  addEventListener('touchend', (e) => {
    if (tx === null || PRESENTER) return; const dx = e.changedTouches[0].clientX - tx; tx = null;
    if (Math.abs(dx) > 60) dx < 0 ? next() : prev();
  }, { passive: true });
  // 鼠标静止 2.5 秒隐藏光标
  let idle; addEventListener('mousemove', () => { document.body.classList.remove('nocursor'); clearTimeout(idle); idle = setTimeout(() => !PRESENTER && document.body.classList.add('nocursor'), 2500); });
  addEventListener('hashchange', () => { const i = indexFromHash(); if (i !== cur) go(i, 0, { silent: true, noHash: true }); });
  help.addEventListener('click', (e) => { if (e.target === e.currentTarget) e.currentTarget.classList.remove('on'); });

  /* ---------- 启动 ---------- */
  t0 = safe(() => +localStorage.getItem(K('t0')) || null, null);
  if (t0 && Date.now() - t0 > 3 * 3600 * 1000) t0 = null;           // 隔夜遗留的计时作废
  if (PRESENTER) buildPresenter();
  layout();
  go(indexFromHash(), +(Q.get('s') || 0), { silent: true, noHash: true });
  if (PRESENTER) emit({ t: 'hello' });
  if (PRESENTER) document.title = '演讲者视图 · ' + document.title;
  window.__deck = { go, next, prev, info, PLAN_TOTAL, TOTAL_MIN, mainN, config: CFG };
})();
