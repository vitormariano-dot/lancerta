/* Gráficos em SVG puro (sem biblioteca). Todos os números vêm de dados/graficos.json (pesquisa com dados do BCB) ou do simulador. */
(function (g) {
  'use strict';
  const brl = v => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
  const mil = v => Math.abs(v) >= 1e6 ? 'R$ ' + (v / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mi' : Math.abs(v) >= 1000 ? 'R$ ' + (v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 0 }) + ' mil' : brl(v);
  const pc = (v, d) => v.toLocaleString('pt-BR', { minimumFractionDigits: d || 0, maximumFractionDigits: d == null ? 0 : d }) + '%';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const COL = { g: '#22e39b', r: '#ff6b6b', y: '#ffc83d', v: '#8b7bff', b: '#4fb3ff', m: '#9aa6cc' };
  const nice = max => { const p = Math.pow(10, Math.floor(Math.log10(max))); const f = max / p; const s = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10; return s * p; };
  const legend = items => `<div class="lg">${items.map(i => `<span><i style="background:${i.color}"></i>${esc(i.name)}</span>`).join('')}</div>`;

  // Barras horizontais: items [{name, value, color, sub}]
  function hbars(el, items, opt) {
    opt = opt || {};
    const fmt = opt.fmt || brl, narrow = (el.clientWidth || 640) < 520;
    const W = narrow ? 380 : 640, rh = narrow ? 60 : 46, H = items.length * rh + 6;
    const mx = Math.max(...items.map(i => i.value)) || 1;
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(opt.title || 'gráfico de barras')}">`;
    items.forEach((it, k) => {
      const y = 4 + k * rh;
      if (narrow) {
        const w = Math.max(3, (W - 118) * it.value / mx);
        s += `<text x="0" y="${y + 15}" class="t-lbl">${esc(it.name)}</text>${it.sub ? `<text x="${W}" y="${y + 15}" text-anchor="end" class="t-sub">${esc(it.sub)}</text>` : ''}`;
        s += `<rect x="0" y="${y + 24}" width="${w.toFixed(1)}" height="24" rx="7" fill="${it.color}"><title>${esc(it.name)}: ${fmt(it.value)}</title></rect>`;
        s += `<text x="${(w + 8).toFixed(1)}" y="${y + 42}" class="t-val">${fmt(it.value)}</text>`;
      } else {
        const L = opt.labelW || 210, R = 110, w = Math.max(2, (W - L - R) * it.value / mx);
        s += `<text x="0" y="${y + 17}" class="t-lbl">${esc(it.name)}</text>${it.sub ? `<text x="0" y="${y + 33}" class="t-sub">${esc(it.sub)}</text>` : ''}`;
        s += `<rect x="${L}" y="${y + 6}" width="${w.toFixed(1)}" height="26" rx="7" fill="${it.color}"><title>${esc(it.name)}: ${fmt(it.value)}</title></rect>`;
        s += `<text x="${(L + w + 8).toFixed(1)}" y="${y + 25}" class="t-val">${fmt(it.value)}</text>`;
      }
    });
    el.innerHTML = s + '</svg>';
  }

  // Linhas: series [{name, color, values:[cum por mês], dash}], x em meses
  function lines(el, series, opt) {
    opt = opt || {};
    const W = 680, H = 360, L = 78, Rr = 16, Tp = 14, B = 44;
    const nMax = Math.max(...series.map(s => s.values.length));
    const vMax = nice(Math.max(...series.map(s => Math.max(...s.values))));
    const X = m => L + (W - L - Rr) * m / nMax, Y = v => Tp + (H - Tp - B) * (1 - v / vMax);
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(opt.title || 'gráfico de linhas')}">`;
    for (let k = 0; k <= 4; k++) { const v = vMax * k / 4, y = Y(v); s += `<line x1="${L}" x2="${W - Rr}" y1="${y}" y2="${y}" class="grid"/><text x="${L - 8}" y="${y + 4}" text-anchor="end" class="t-ax">${mil(v)}</text>`; }
    const step = nMax > 120 ? 24 : nMax > 60 ? 12 : 12;
    for (let m = 0; m <= nMax; m += step) s += `<text x="${X(m)}" y="${H - B + 20}" text-anchor="middle" class="t-ax">${m}</text>`;
    s += `<text x="${(L + W - Rr) / 2}" y="${H - 6}" text-anchor="middle" class="t-ax">meses</text>`;
    if (opt.ref) { const y = Y(opt.ref.value); s += `<line x1="${L}" x2="${W - Rr}" y1="${y}" y2="${y}" stroke="${COL.m}" stroke-dasharray="3 4"/><text x="${L + 8}" y="${y - 7}" text-anchor="start" class="t-sub">${esc(opt.ref.label)}</text>`; }
    series.forEach(se => {
      const pts = [[X(0), Y(0)]].concat(se.values.map((v, k) => [X(k + 1), Y(v)]));
      s += `<polyline fill="none" stroke="${se.color}" stroke-width="3" ${se.dash ? 'stroke-dasharray="7 5"' : ''} points="${pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ')}"/>`;
      const last = pts[pts.length - 1];
      s += `<circle cx="${last[0]}" cy="${last[1]}" r="4.5" fill="${se.color}"/>`;
    });
    el.innerHTML = s + '</svg>' + legend(series);
  }

  // Parcelas ao longo do tempo
  function parcelas(el, series, opt) {
    const W = 680, H = 320, L = 78, Rr = 16, Tp = 14, B = 44;
    const nMax = Math.max(...series.map(s => s.values.length));
    const vMax = nice(Math.max(...series.map(s => Math.max(...s.values))));
    const X = m => L + (W - L - Rr) * (m - 1) / Math.max(1, nMax - 1), Y = v => Tp + (H - Tp - B) * (1 - v / vMax);
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc((opt && opt.title) || 'parcelas')}">`;
    for (let k = 0; k <= 4; k++) { const v = vMax * k / 4, y = Y(v); s += `<line x1="${L}" x2="${W - Rr}" y1="${y}" y2="${y}" class="grid"/><text x="${L - 8}" y="${y + 4}" text-anchor="end" class="t-ax">${brl(v)}</text>`; }
    const step = nMax > 120 ? 24 : 12;
    for (let m = 0; m <= nMax; m += step) s += `<text x="${X(Math.max(1, m))}" y="${H - B + 20}" text-anchor="middle" class="t-ax">${m}</text>`;
    s += `<text x="${(L + W - Rr) / 2}" y="${H - 6}" text-anchor="middle" class="t-ax">meses</text>`;
    series.forEach(se => { s += `<polyline fill="none" stroke="${se.color}" stroke-width="3" ${se.dash ? 'stroke-dasharray="7 5"' : ''} points="${se.values.map((v, k) => X(k + 1).toFixed(1) + ',' + Y(v).toFixed(1)).join(' ')}"/>`; });
    el.innerHTML = s + '</svg>' + legend(series);
  }

  // Barras empilhadas 100%: rows [{name, a, b}] a = lance, b = sorteio
  function stacked(el, rows, opt) {
    const W = 640, L = 190, R = 20, rh = 44, H = rows.length * rh + 8;
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="contemplações por lance e por sorteio">`;
    rows.forEach((r, k) => {
      const y = 6 + k * rh, w = W - L - R, wa = w * r.pct / 100;
      s += `<text x="0" y="${y + 26}" class="t-lbl">${esc(r.name)}</text>`;
      s += `<rect x="${L}" y="${y + 6}" width="${wa.toFixed(1)}" height="28" rx="6" fill="${COL.g}"><title>${esc(r.name)}: ${pc(r.pct, 1)} por lance</title></rect>`;
      s += `<rect x="${(L + wa).toFixed(1)}" y="${y + 6}" width="${(w - wa).toFixed(1)}" height="28" rx="6" fill="${COL.v}"><title>${esc(r.name)}: ${pc(100 - r.pct, 1)} por sorteio</title></rect>`;
      if (wa > 60) s += `<text x="${L + 10}" y="${y + 25}" class="t-in">${pc(r.pct, 1)}</text>`;
      if (w - wa > 48) s += `<text x="${L + w - 8}" y="${y + 25}" text-anchor="end" class="t-in">${pc(100 - r.pct, 1)}</text>`;
    });
    el.innerHTML = s + '</svg>' + legend([{ name: 'Por lance', color: COL.g }, { name: 'Por sorteio', color: COL.v }]);
  }

  g.Charts = { hbars, lines, parcelas, stacked, COL, brl, mil, pc };
})(window);

/* Dispersão (bolhas): pts [{x, y, r, label, color}] */
(function (g) {
  'use strict';
  const K = g.Charts, esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const fmt = (v, d) => v.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
  K.scatter = function (el, pts, opt) {
    opt = opt || {};
    const narrow = (el.clientWidth || 640) < 520, W = narrow ? 380 : 700, H = narrow ? 380 : 420, L = 52, R = 16, T = 14, B = 52;
    if (!pts.length) { el.innerHTML = '<p class="csub">Sem dados para este segmento.</p>'; return; }
    const pad = (a, b) => { const d = (b - a) || 1; return [a - d * 0.1, b + d * 0.12]; };
    const [x0, x1] = pad(Math.min(...pts.map(p => p.x)), Math.max(...pts.map(p => p.x)));
    const [y0r, y1] = pad(Math.min(...pts.map(p => p.y)), Math.max(...pts.map(p => p.y))), y0 = Math.max(0, y0r);
    const X = v => L + (W - L - R) * (v - x0) / (x1 - x0), Y = v => T + (H - T - B) * (1 - (v - y0) / (y1 - y0));
    const rmax = Math.max(...pts.map(p => p.r)), rad = p => (narrow ? 5 : 6) + (narrow ? 11 : 16) * Math.sqrt(p.r / rmax);
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(opt.title || 'dispersão')}">`;
    for (let k = 0; k <= 4; k++) {
      const vx = x0 + (x1 - x0) * k / 4, vy = y0 + (y1 - y0) * k / 4;
      s += `<line x1="${L}" x2="${W - R}" y1="${Y(vy)}" y2="${Y(vy)}" class="grid"/><text x="${L - 6}" y="${Y(vy) + 4}" text-anchor="end" class="t-ax">${fmt(vy, 1)}%</text>`;
      s += `<text x="${X(vx)}" y="${H - B + 18}" text-anchor="middle" class="t-ax">${fmt(vx, 0)}%</text>`;
    }
    s += `<text x="${(L + W - R) / 2}" y="${H - 6}" text-anchor="middle" class="t-ax">${esc(opt.xlabel || '')}</text>`;
    s += `<text transform="rotate(-90 12 ${(T + H - B) / 2})" x="12" y="${(T + H - B) / 2}" text-anchor="middle" class="t-ax">${esc(opt.ylabel || '')}</text>`;
    // rótulos: evita sobreposição simples empurrando para cima
    const placed = [];
    pts.slice().sort((a, b) => b.r - a.r).forEach(p => {
      const cx = X(p.x), cy = Y(p.y), r = rad(p);
      s += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}" fill="${p.color}" fill-opacity=".72" stroke="${p.color}" stroke-width="1.5"><title>${esc(p.tip || p.label)}</title></circle>`;
      let ly = cy - r - 4, lx = cx; const w = p.label.length * 6.2;
      for (let t = 0; t < 8 && placed.some(q => Math.abs(q.x - lx) < (q.w + w) / 2 + 2 && Math.abs(q.y - ly) < 13); t++) ly -= 13;
      placed.push({ x: lx, y: ly, w });
      s += `<text x="${cx.toFixed(1)}" y="${Math.max(10, ly).toFixed(1)}" text-anchor="middle" class="t-pt">${esc(p.label)}</text>`;
    });
    el.innerHTML = s + '</svg>' + (opt.legend ? `<div class="lg">${opt.legend.map(i => `<span><i style="background:${i.color}"></i>${esc(i.name)}</span>`).join('')}</div>` : '');
  };
})(window);
