/* 汇报 HTML PPT · 图表（无依赖，输出内联 SVG；必须在 deck.js 之前加载）
   用法：
     <div class="chart" data-chart="bar" style="height:480px">
       <script type="application/json">{ "x": ["Q1","Q2","Q3","Q4"], "series": [{ "name": "营收", "data": [12, 15, 19, 26] }], "focus": "Q4", "unit": "万" }</script>
     </div>
   类型：bar（柱，可分组 / 堆叠）· hbar（横向排名条）· line（折线，可面积）· donut（环）· waterfall（瀑布）· scatter（散点 / 气泡）
   设计约定：一张图只讲一件事。focus 指定的那一项用主色，其余退成灰蓝；数值直接标在图上，不用图例找颜色。
   完整参数见 references/charts.md。 */
(() => {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const PAL = ['var(--c1)', 'var(--c2)', 'var(--c3)', 'var(--c4)', 'var(--c5)'];
  const MUTE = 'var(--c-mute)', KEY = 'var(--brand)';
  const el = (tag, attrs = {}, text) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) if (attrs[k] !== undefined && attrs[k] !== null) e.setAttribute(k, attrs[k]);
    if (text !== undefined) e.textContent = text;
    return e;
  };
  const fmtN = (v, o) => {
    if (v === null || v === undefined || isNaN(v)) return '';
    const d = o.decimals !== undefined ? o.decimals : (Math.abs(v) < 10 && v % 1 !== 0 ? 1 : 0);
    const s = Number(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
    return (o.prefix || '') + s + (o.unit || '');
  };
  const nice = (min, max, n = 4) => {
    if (min === max) { max = min + 1; }
    const raw = (max - min) / n, mag = Math.pow(10, Math.floor(Math.log10(raw))), r = raw / mag;
    const stepv = (r <= 1 ? 1 : r <= 2 ? 2 : r <= 2.5 ? 2.5 : r <= 5 ? 5 : 10) * mag;
    const lo = Math.floor(min / stepv) * stepv, hi = Math.ceil(max / stepv) * stepv;
    const ticks = []; for (let v = lo; v <= hi + stepv * 1e-6; v += stepv) ticks.push(+v.toFixed(10));
    return { lo, hi, ticks };
  };
  const isFocus = (o, label, i) => o.focus === undefined ? null : [].concat(o.focus).some((f) => f === label || f === i);

  function frame(host, o, pad) {
    const w = host.clientWidth || 800, h = host.clientHeight || 450;
    const svg = el('svg', { viewBox: `0 0 ${w} ${h}`, role: 'img', 'aria-label': o.title || host.dataset.chart + ' chart' });
    const p = Object.assign({ l: 76, r: 28, t: 40, b: 52 }, pad, o.pad || {});
    return { svg, w, h, p, iw: w - p.l - p.r, ih: h - p.t - p.b };
  }
  function yAxis(f, o, lo, hi, ticks) {
    const y = (v) => f.p.t + f.ih - ((v - lo) / (hi - lo)) * f.ih;
    ticks.forEach((t) => {
      f.svg.appendChild(el('line', { class: t === 0 || t === lo ? 'ax-line' : 'grid-line', x1: f.p.l, x2: f.w - f.p.r, y1: y(t), y2: y(t) }));
      f.svg.appendChild(el('text', { x: f.p.l - 14, y: y(t) + 7, 'text-anchor': 'end' }, fmtN(t, { decimals: o.axisDecimals, prefix: o.prefix })));
    });
    if (o.yLabel) f.svg.appendChild(el('text', { x: f.p.l - 14, y: f.p.t - 18, 'text-anchor': 'end' }, o.yLabel));
    return y;
  }
  /* 标注：{ "at": "Q3" | 序号, "text": "…" }，在该位置上方画一条虚线并写一句话 */
  function annotate(f, o, xOf, yTop) {
    (o.notes || []).forEach((n) => {
      const i = typeof n.at === 'number' ? n.at : (o.x || []).indexOf(n.at); if (i < 0) return;
      const x = xOf(i), y = yTop(i);
      f.svg.appendChild(el('line', { class: 'note-line', x1: x, x2: x, y1: f.p.t - 6, y2: y - 34 }));
      f.svg.appendChild(el('text', { class: 'note', x: x + (n.side === 'left' ? -10 : 10), y: f.p.t + 8, 'text-anchor': n.side === 'left' ? 'end' : 'start' }, n.text));
    });
  }

  const R = {};
  R.bar = (host, o) => {
    const f = frame(host, o), S = o.series, n = o.x.length, stacked = !!o.stack;
    const tot = o.x.map((_, i) => S.reduce((a, s) => a + (s.data[i] || 0), 0));
    const all = stacked ? tot : S.flatMap((s) => s.data);
    const { lo, hi, ticks } = nice(Math.min(0, ...all), o.max !== undefined ? o.max : Math.max(...all) * 1.08);
    const y = yAxis(f, o, lo, hi, ticks);
    const band = f.iw / n, gw = band * (o.barWidth || 0.62), bw = stacked ? gw : gw / S.length;
    const xc = (i) => f.p.l + band * i + band / 2;
    o.x.forEach((lab, i) => {
      const fc = isFocus(o, lab, i); let accv = 0;
      S.forEach((s, j) => {
        const v = s.data[i]; if (v === null || v === undefined) return;
        const x0 = xc(i) - gw / 2 + (stacked ? 0 : bw * j);
        const y0 = stacked ? y(accv + v) : y(Math.max(0, v)), hgt = Math.abs(y(v) - y(0));
        const color = s.color || (S.length === 1 ? (fc === false ? MUTE : KEY) : (fc === false ? MUTE : PAL[j % PAL.length]));
        const op = S.length > 1 && fc === false ? 0.55 + 0.15 * j : (S.length > 1 && fc === null ? 1 : 1);
        f.svg.appendChild(el('rect', { x: x0 + (stacked ? 0 : 2), y: y0, width: bw - (stacked ? 0 : 4), height: Math.max(0, hgt - (stacked ? 2 : 0)), rx: stacked ? 3 : 7, style: `fill:${color}`, opacity: op }));
        if (!stacked && o.labels !== false) f.svg.appendChild(el('text', { class: 'val' + (fc ? ' key' : ''), x: x0 + bw / 2, y: y0 - 10, 'text-anchor': 'middle', style: S.length > 1 ? 'font-size:20px' : '' }, fmtN(v, S.length > 1 ? Object.assign({}, o, { unit: '' }) : o)));
        accv += v;
      });
      if (stacked && o.labels !== false) f.svg.appendChild(el('text', { class: 'val' + (fc ? ' key' : ''), x: xc(i), y: y(tot[i]) - 10, 'text-anchor': 'middle' }, fmtN(tot[i], o)));
      f.svg.appendChild(el('text', { class: 'lbl' + (fc ? ' key' : ''), x: xc(i), y: f.h - f.p.b + 34, 'text-anchor': 'middle' }, lab));
    });
    if (S.length > 1) legend(f, S.map((s, j) => ({ name: s.name, color: s.color || PAL[j % PAL.length] })));
    annotate(f, o, xc, (i) => y(stacked ? tot[i] : Math.max(...S.map((s) => s.data[i] || 0))));
    return f.svg;
  };
  function legend(f, items) {
    let x = f.p.l;
    items.forEach((it) => {
      f.svg.appendChild(el('rect', { x, y: 2, width: 22, height: 14, rx: 4, style: `fill:${it.color}` }));
      const t = el('text', { x: x + 30, y: 16 }, it.name); f.svg.appendChild(t);
      x += 30 + (it.name.length * 21) + 28;
    });
  }
  R.hbar = (host, o) => {
    const rows = o.x.map((lab, i) => ({ lab, v: o.series[0].data[i], i }));
    if (o.sort !== false) rows.sort((a, b) => b.v - a.v);
    const labW = o.labelWidth || Math.min(360, Math.max(...rows.map((r) => r.lab.length)) * 23 + 20);
    const f = frame(host, o, { l: labW, r: 130, t: 8, b: 8 });
    const max = o.max || Math.max(...rows.map((r) => r.v)), band = f.ih / rows.length, bh = Math.min(46, band * 0.66);
    rows.forEach((r, k) => {
      const fc = isFocus(o, r.lab, r.i), cy = f.p.t + band * k + band / 2, wv = Math.max(4, (r.v / max) * f.iw);
      f.svg.appendChild(el('text', { class: 'lbl' + (fc ? ' key' : ''), x: f.p.l - 16, y: cy + 7, 'text-anchor': 'end' }, r.lab));
      f.svg.appendChild(el('rect', { x: f.p.l, y: cy - bh / 2, width: f.iw, height: bh, rx: 8, style: 'fill:var(--line-2)' }));
      f.svg.appendChild(el('rect', { x: f.p.l, y: cy - bh / 2, width: wv, height: bh, rx: 8, style: `fill:${fc === false ? MUTE : KEY}` }));
      f.svg.appendChild(el('text', { class: 'val' + (fc ? ' key' : ''), x: f.p.l + f.iw + 14, y: cy + 8 }, fmtN(r.v, o)));
    });
    return f.svg;
  };
  R.line = (host, o) => {
    const S = o.series, n = o.x.length;
    const maxName = Math.max(...S.map((s) => (s.name || '').length));
    const f = frame(host, o, { r: S.length > 1 || o.endLabel ? Math.min(260, maxName * 22 + 110) : 70 });
    const all = S.flatMap((s) => s.data.filter((v) => v !== null && v !== undefined));
    const base = o.zero === false ? Math.min(...all) : Math.min(0, ...all);
    const { lo, hi, ticks } = nice(o.min !== undefined ? o.min : base, o.max !== undefined ? o.max : Math.max(...all) * 1.05);
    const y = yAxis(f, o, lo, hi, ticks);
    const xc = (i) => f.p.l + (n === 1 ? f.iw / 2 : (f.iw * i) / (n - 1));
    const every = Math.ceil(n / (o.maxTicks || 12));
    o.x.forEach((lab, i) => { if (i % every === 0 || i === n - 1) f.svg.appendChild(el('text', { class: 'lbl', x: xc(i), y: f.h - f.p.b + 34, 'text-anchor': i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle' }, lab)); });
    const order = S.map((s, j) => ({ s, j, fc: isFocus(o, s.name, j) })).sort((a, b) => (a.fc ? 1 : 0) - (b.fc ? 1 : 0));
    const ends = [];
    order.forEach(({ s, j, fc }) => {
      const color = s.color || (fc === false ? MUTE : (o.focus !== undefined ? KEY : PAL[j % PAL.length]));
      const pts = s.data.map((v, i) => (v === null || v === undefined ? null : [xc(i), y(v)])).filter(Boolean);
      const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
      if (o.area && (fc !== false)) f.svg.appendChild(el('path', { d: d + ` L${pts[pts.length - 1][0]} ${y(lo)} L${pts[0][0]} ${y(lo)} Z`, style: `fill:${color}`, opacity: 0.1 }));
      f.svg.appendChild(el('path', { d, fill: 'none', style: `stroke:${color}`, 'stroke-width': fc === false ? 3 : 5, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', 'stroke-dasharray': s.dash ? '10 8' : null }));
      if (fc !== false && (o.dots !== false) && n <= 16) pts.forEach((p) => f.svg.appendChild(el('circle', { cx: p[0], cy: p[1], r: 6, style: `fill:var(--card);stroke:${color}`, 'stroke-width': 3.5 })));
      const last = pts[pts.length - 1], lv = s.data.filter((v) => v !== null && v !== undefined).pop();
      f.svg.appendChild(el('circle', { cx: last[0], cy: last[1], r: 8, style: `fill:${color}` }));
      ends.push({ y: last[1], x: last[0], color, text: (S.length > 1 ? s.name + ' ' : '') + fmtN(lv, o), key: fc !== false });
      if (o.pointLabels && fc !== false) s.data.forEach((v, i) => { if (v !== null && i < n - 1) f.svg.appendChild(el('text', { class: 'val', x: xc(i), y: y(v) - 16, 'text-anchor': 'middle', style: 'font-size:20px' }, fmtN(v, o))); });
    });
    ends.sort((a, b) => a.y - b.y);
    for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 28) ends[i].y = ends[i - 1].y + 28;     // 末端标签防重叠
    ends.forEach((e) => f.svg.appendChild(el('text', { class: 'ser', x: e.x + 16, y: e.y + 8, style: `fill:${e.key ? e.color : 'var(--ink-3)'}` }, e.text)));
    annotate(f, o, xc, (i) => Math.min(...S.map((s) => (s.data[i] === null || s.data[i] === undefined ? 1e9 : y(s.data[i])))) + 34);
    return f.svg;
  };
  R.donut = (host, o) => {
    const f = frame(host, o, { l: 0, r: 0, t: 0, b: 0 });
    const data = o.x.map((lab, i) => ({ lab, v: o.series[0].data[i], i })), total = data.reduce((a, d) => a + d.v, 0);
    const r = Math.min(f.h / 2 - 6, f.w * 0.26), cx = r + 8, cy = f.h / 2, sw = r * 0.3, rr = r - sw / 2, C = 2 * Math.PI * rr;
    let acc = 0;
    data.forEach((d, k) => {
      const fc = isFocus(o, d.lab, d.i), frac = d.v / total;
      const color = fc === true ? KEY : fc === false ? `color-mix(in srgb, var(--c-mute) ${100 - k * 14}%, white)` : PAL[k % PAL.length];
      d.color = color; d.fc = fc;
      f.svg.appendChild(el('circle', { cx, cy, r: rr, fill: 'none', style: `stroke:${color}`, 'stroke-width': sw, 'stroke-dasharray': `${Math.max(0, frac * C - 3)} ${C}`, 'stroke-dashoffset': -acc * C, transform: `rotate(-90 ${cx} ${cy})` }));
      acc += frac;
    });
    const center = o.center !== undefined ? o.center : fmtN(total, o);
    f.svg.appendChild(el('text', { class: 'ctr', x: cx, y: cy + (o.centerSub ? 8 : 22), 'text-anchor': 'middle', style: `font-size:${Math.min(64, r * 0.36)}px` }, center));
    if (o.centerSub) f.svg.appendChild(el('text', { class: 'ctr-sub', x: cx, y: cy + 44, 'text-anchor': 'middle' }, o.centerSub));
    const lx = cx + r + 56, rowH = Math.min(62, (f.h - 20) / data.length), ly0 = cy - (rowH * data.length) / 2 + rowH / 2;
    data.forEach((d, k) => {
      const yy = ly0 + rowH * k;
      f.svg.appendChild(el('rect', { x: lx, y: yy - 11, width: 22, height: 22, rx: 6, style: `fill:${d.color}` }));
      f.svg.appendChild(el('text', { class: 'lbl' + (d.fc ? ' key' : ''), x: lx + 36, y: yy + 8, style: 'font-size:23px' }, d.lab));
      f.svg.appendChild(el('text', { class: 'val' + (d.fc ? ' key' : ''), x: f.w - 4, y: yy + 9, 'text-anchor': 'end' }, o.percent === false ? fmtN(d.v, o) : (d.v / total * 100).toFixed(d.v / total < 0.1 ? 1 : 0) + '%'));
    });
    return f.svg;
  };
  /* 瀑布：x 的第一项是起点、最后一项是终点（都写绝对值），中间是增减量 */
  R.waterfall = (host, o) => {
    const f = frame(host, o), vals = o.series[0].data, n = vals.length;
    const st = []; let run = 0;
    vals.forEach((v, i) => {
      if (i === 0) { st.push([0, v, 'total']); run = v; }
      else if (i === n - 1 && o.end !== 'delta') { st.push([0, v, 'total']); }
      else { st.push([run, run + v, v >= 0 ? 'up' : 'down']); run += v; }
    });
    const all = st.flatMap((s) => [s[0], s[1]]);
    const { lo, hi, ticks } = nice(o.min !== undefined ? o.min : Math.min(0, ...all), Math.max(...all) * 1.08);
    const y = yAxis(f, o, lo, hi, ticks), band = f.iw / n, bw = band * 0.6, xc = (i) => f.p.l + band * i + band / 2;
    st.forEach((s, i) => {
      const top = y(Math.max(s[0], s[1])), hgt = Math.max(3, Math.abs(y(s[0]) - y(s[1])));
      const color = s[2] === 'total' ? 'var(--ink)' : s[2] === 'up' ? (o.upColor || 'var(--ok)') : (o.downColor || 'var(--bad)');
      f.svg.appendChild(el('rect', { x: xc(i) - bw / 2, y: top, width: bw, height: hgt, rx: 6, style: `fill:${color}` }));
      if (i < n - 1) { const yy = y(s[2] === 'total' ? s[1] : s[1]); f.svg.appendChild(el('line', { class: 'ax-line', x1: xc(i) + bw / 2, x2: xc(i + 1) - bw / 2, y1: yy, y2: yy, 'stroke-dasharray': '5 5' })); }
      const txt = s[2] === 'total' ? fmtN(s[1], o) : (vals[i] > 0 ? '+' : '') + fmtN(vals[i], o);
      f.svg.appendChild(el('text', { class: 'val', x: xc(i), y: top - 10, 'text-anchor': 'middle', style: s[2] === 'total' ? '' : `fill:${color}` }, txt));
      f.svg.appendChild(el('text', { class: 'lbl' + (s[2] === 'total' ? ' key' : ''), x: xc(i), y: f.h - f.p.b + 34, 'text-anchor': 'middle' }, o.x[i]));
    });
    return f.svg;
  };
  /* 散点 / 气泡："points": [{ "x": 1, "y": 2, "r": 可选, "label": "可选", "key": true }] */
  R.scatter = (host, o) => {
    const f = frame(host, o, { b: 70 }), P = o.points;
    const xs = nice(o.xMin !== undefined ? o.xMin : Math.min(...P.map((p) => p.x)), o.xMax !== undefined ? o.xMax : Math.max(...P.map((p) => p.x)));
    const ys = nice(o.min !== undefined ? o.min : Math.min(...P.map((p) => p.y)), o.max !== undefined ? o.max : Math.max(...P.map((p) => p.y)));
    const y = yAxis(f, o, ys.lo, ys.hi, ys.ticks), x = (v) => f.p.l + ((v - xs.lo) / (xs.hi - xs.lo)) * f.iw;
    xs.ticks.forEach((t) => f.svg.appendChild(el('text', { class: 'lbl', x: x(t), y: f.h - f.p.b + 32, 'text-anchor': 'middle' }, fmtN(t, {}))));
    if (o.xLabel) f.svg.appendChild(el('text', { x: f.w - f.p.r, y: f.h - 6, 'text-anchor': 'end' }, o.xLabel));
    const rmax = Math.max(...P.map((p) => p.r || 0));
    P.forEach((p) => {
      const r = p.r ? 10 + 34 * Math.sqrt(p.r / rmax) : 10;
      f.svg.appendChild(el('circle', { cx: x(p.x), cy: y(p.y), r, style: `fill:${p.key ? KEY : MUTE}`, opacity: p.key ? 0.9 : 0.6 }));
      if (p.label) f.svg.appendChild(el('text', { class: 'lbl' + (p.key ? ' key' : ''), x: x(p.x) + r + 8, y: y(p.y) + 7 }, p.label));
    });
    return f.svg;
  };

  function render(host) {
    const src = host.querySelector('script[type="application/json"]');
    let o; try { o = JSON.parse(src ? src.textContent : host.dataset.opts || '{}'); } catch (e) { host.innerHTML = `<div class="ph"><span class="tag">图表数据解析失败</span><p>${String(e.message)}</p></div>`; return; }
    const fn = R[host.dataset.chart]; if (!fn) return;
    if (o.series) o.series.forEach((s) => { if (!Array.isArray(s.data)) s.data = []; });
    host.querySelectorAll('svg').forEach((s) => s.remove());
    try { host.appendChild(fn(host, o)); } catch (e) { host.insertAdjacentHTML('beforeend', `<div class="ph"><span class="tag">图表渲染失败</span><p>${String(e.message)}</p></div>`); }
  }
  const renderAll = (root = document) => root.querySelectorAll('.chart[data-chart]').forEach(render);
  renderAll();
  window.__charts = { render, renderAll };
})();
