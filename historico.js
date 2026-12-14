/* Séries históricas do BCB (dez/2021 a out/2026): dados/historico.json. Gráficos de tendência no Ranking e na Análise econômica. */
(function () {
  'use strict';
  const $ = s => document.querySelector(s), K = window.Charts;
  if (!$('#chHCotas') && !$('#chHContempl') && !$('#chHAdmSel')) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const f1 = v => v.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const mesLbl = m => { const n = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'][+m.slice(4) - 1]; return n + '/' + m.slice(2, 4); };
  const C = K.COL;

  // Série temporal: labels AAAAMM, series [{name,color,values,dash}], opt {fmt, min, tickEvery}
  function ts(el, labels, series, opt) {
    opt = opt || {};
    const narrow = (el.clientWidth || 640) < 520, W = narrow ? 380 : 680, H = narrow ? 300 : 320, L = narrow ? 46 : 54, R = 14, Tp = 14, B = 40;
    const all = series.flatMap(s => s.values.filter(v => v != null));
    let lo = opt.min != null ? opt.min : Math.min(...all), hi = Math.max(...all);
    const pad = (hi - lo) * 0.08 || 1; if (opt.min == null) lo = Math.max(0, lo - pad); hi += pad;
    const X = i => L + (W - L - R) * i / (labels.length - 1), Y = v => Tp + (H - Tp - B) * (1 - (v - lo) / (hi - lo));
    const fmt = opt.fmt || f1;
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(opt.title || 'série histórica')}">`;
    for (let k = 0; k <= 4; k++) { const v = lo + (hi - lo) * k / 4; s += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" class="grid"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end" class="t-ax">${fmt(v)}</text>`; }
    const passo = labels.length > 200 ? 5 : labels.length > 80 ? 2 : 1;
    labels.forEach((m, i) => { if ((m.slice(4) === '12' && (+m.slice(0, 4)) % passo === 0) || (i === 0 && passo === 1)) s += `<text x="${X(i)}" y="${H - B + 18}" text-anchor="middle" class="t-ax">${i === 0 ? mesLbl(m) : m.slice(0, 4)}</text>`; });
    s += `<text x="${X(labels.length - 1)}" y="${H - 4}" text-anchor="end" class="t-sub">até ${mesLbl(labels[labels.length - 1])}</text>`;
    (opt.marcos || []).forEach(mc => {
      const i = labels.indexOf(mc.mes); if (i < 0) return;
      s += `<line x1="${X(i)}" x2="${X(i)}" y1="${Tp}" y2="${H - B}" stroke="#ffc83d" stroke-dasharray="4 4" stroke-width="1.5"/>`;
      const anchor = X(i) > W - 120 ? 'end' : 'start';
      s += `<text x="${X(i) + (anchor === 'end' ? -4 : 4)}" y="${Tp + 11}" text-anchor="${anchor}" class="t-sub" style="font-size:11px;fill:#ffc83d">${esc(mc.rotulo)}</text>`;
    });
    series.forEach(se => {
      let d = '', pen = false, first = null, last = null;
      se.values.forEach((v, i) => { if (v == null) { if (!opt.connect) pen = false; return; } d += (pen ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1) + ' '; pen = true; if (first == null) first = i; last = i; });
      s += `<path d="${d}" fill="none" stroke="${se.color}" stroke-width="3" ${se.dash ? 'stroke-dasharray="7 5"' : ''} stroke-linejoin="round"><title>${esc(se.name)}</title></path>`;
      if (last != null) s += `<circle cx="${X(last)}" cy="${Y(se.values[last])}" r="4.5" fill="${se.color}"/><text x="${Math.min(X(last), W - R - 2)}" y="${Y(se.values[last]) - 8}" text-anchor="end" class="t-val" style="font-size:12px">${fmt(se.values[last])}</text>`;
      if (first != null && opt.startLabel !== false) s += `<circle cx="${X(first)}" cy="${Y(se.values[first])}" r="3.5" fill="${se.color}"/><text x="${X(first) + 4}" y="${Y(se.values[first]) - 8}" class="t-val" style="font-size:12px">${fmt(se.values[first])}</text>`;
    });
    el.innerHTML = s + '</svg>' + (series.length > 1 ? `<div class="lg">${series.map(x => `<span><i style="background:${x.color}"></i>${esc(x.name)}</span>`).join('')}</div>` : '');
  }
  K.ts = ts;
  // Trimestral -> alinhada aos meses (null nos meses sem dado), para usar a mesma escala
  const alinha = (meses, tri, vals) => meses.map(m => { const i = tri.indexOf(m); return i < 0 ? null : vals[i]; });

  fetch('/dados/historico.json').then(r => r.json()).then(H => {
    window.__HIST = H; draw(H); window.dispatchEvent(new Event('lancerta:historico'));
    window.addEventListener('lancerta:redraw', () => draw(H));
  }).catch(e => console.warn('historico', e));

  let LONGO = false;
  function draw(H) {
    if (LONGO && H.longo) return drawLongo(H);
    const M = H.meses, m = H.mercado, S1 = m.seg['1'], put = (id, fn) => { const el = $(id); if (el) fn(el); };
    put('#chHCotas', el => ts(el, M, [{ name: 'Todos os segmentos (milhões de cotas)', color: C.g, values: m.cotas_ativas.map(v => v && v / 1e6) }, { name: 'Imóveis (milhões)', color: C.v, values: S1.cotas_ativas.map(v => v && v / 1e6) }], { min: 0, fmt: v => f1(v) + ' mi', title: 'Cotas ativas ao longo do tempo' }));
    put('#chHLance', el => ts(el, M, [{ name: 'Mercado todo', color: C.g, values: alinha(M, H.lance.trimestres, H.lance.mercado) }, { name: 'Imóveis', color: C.v, values: alinha(M, H.lance.trimestres, H.lance.seg['1'] || []) }], { connect: true, fmt: v => f1(v) + '%', title: 'Participação do lance nas contemplações, 12 meses' }));
    put('#chHContempl', el => ts(el, M, [{ name: 'Mercado todo', color: C.g, values: m.contempl12 }, { name: 'Imóveis', color: C.v, values: S1.contempl12 }], { min: 0, fmt: v => f1(v) + '%', title: 'Velocidade de contemplação em 12 meses' }));
    put('#chHTaxa', el => ts(el, M, [{ name: 'Mercado todo', color: C.g, values: m.taxa_adm }, { name: 'Imóveis', color: C.v, values: S1.taxa_adm }], { fmt: v => f1(v) + '%', title: 'Taxa de administração média' }));
    put('#chHShare', el => {
      const pick = ['84911098', '48041735', '06043050', '52568821', '16551061'], col = [C.g, C.y, C.b, C.r, C.v];
      ts(el, M, pick.filter(c => H.adm[c]).map((c, i) => ({ name: H.adm[c].nome.replace(' (Porto Bank)', ''), color: col[i], values: H.adm[c].share })), { min: 0, fmt: v => f1(v) + '%', title: 'Participação de mercado por administradora' });
    });
    const sel = $('#hAdm'); if (sel) {
      if (!sel.options.length) sel.innerHTML = Object.entries(H.adm).map(([c, a]) => `<option value="${c}">${esc(a.nome)}</option>`).join('');
      const a = H.adm[sel.value || Object.keys(H.adm)[0]];
      put('#chHA1', el => ts(el, M, [{ name: 'Participação de mercado (%)', color: C.g, values: a.share }], { min: 0, fmt: v => f1(v) + '%' }));
      put('#chHA2', el => ts(el, M, [{ name: 'Taxa de administração média (%)', color: C.y, values: a.taxa_adm }, { name: 'Mercado', color: C.m, values: m.taxa_adm, dash: true }], { fmt: v => f1(v) + '%' }));
      put('#chHA3', el => ts(el, M, [{ name: 'Contemplação em 12 meses (%)', color: C.v, values: a.contempl12 }, { name: 'Mercado', color: C.m, values: m.contempl12, dash: true }], { min: 0, fmt: v => f1(v) + '%' }));
      put('#chHA4', el => { const lbl = a.rec_per.map(p => p.slice(0, 4) + (p.slice(4) === 'S1' ? '06' : '12')); ts(el, lbl, [{ name: 'Reclamações procedentes por milhão de clientes (semestral)', color: C.r, values: a.rec_idx }], { connect: true, min: 0, fmt: v => f1(v) }); });
      put('#hAdmNota', el => { const sh = a.share.filter(v => v != null); el.textContent = `${a.nome}: participação ${f1(sh[0])}% (dez/21) → ${f1(sh[sh.length - 1])}% (out/26); cotas ativas ${Math.round(a.cotas.find(v => v != null) / 1000).toLocaleString('pt-BR')} mil → ${Math.round(a.cotas[a.cotas.length - 1] / 1000).toLocaleString('pt-BR')} mil.`; });
    }
  }
  function drawLongo(H) {
    const L = H.longo, M = L.meses, put = (id, fn) => { const el = $(id); if (el) fn(el); }, mk = L.marcos;
    put('#chHCotas', el => ts(el, M, [{ name: 'Todos os segmentos (milhões de cotas)', color: C.g, values: L.cotas_ativas.map(v => v && v / 1e6) }, { name: 'Imóveis (milhões)', color: C.v, values: L.cotas_imoveis.map(v => v && v / 1e6) }], { min: 0, fmt: v => f1(v) + ' mi', marcos: mk, title: 'Cotas ativas desde 1997' }));
    put('#chHLance', el => ts(el, M, [{ name: 'Mercado todo (desde set/2008)', color: C.g, values: alinha(M, L.lance_tri, L.lance) }], { connect: true, fmt: v => f1(v) + '%', marcos: mk, title: 'Participação do lance nas contemplações, 12 meses' }));
    put('#chHContempl', el => ts(el, M, [{ name: 'Mercado todo', color: C.g, values: L.contempl12 }, { name: 'Imóveis', color: C.v, values: L.contempl12_imoveis }], { min: 0, fmt: v => f1(v) + '%', marcos: mk, title: 'Velocidade de contemplação em 12 meses desde 1997' }));
    put('#chHTaxa', el => ts(el, M, [{ name: 'Mercado todo', color: C.g, values: L.taxa_adm }], { fmt: v => f1(v) + '%', marcos: mk, title: 'Taxa de administração média desde 1997' }));
    put('#chHShare', el => ts(el, M, [{ name: 'Participação das 5 maiores (%)', color: C.g, values: L.top5 }, { name: 'Número de administradoras com cotas ativas', color: C.y, values: L.administradoras }], { min: 0, fmt: v => f1(v), marcos: mk, title: 'Concentração e número de administradoras' }));
    const nota = $('#longoNota'); if (nota) nota.hidden = false;
  }
  document.querySelectorAll('[data-periodo]').forEach(b => b.addEventListener('click', () => {
    LONGO = b.dataset.periodo === 'longo';
    document.querySelectorAll('[data-periodo]').forEach(x => x.classList.toggle('on', x === b));
    const nota = $('#longoNota'); if (nota) nota.hidden = !LONGO;
    if (window.__HIST) draw(window.__HIST);
  }));
  const sel = $('#hAdm'); if (sel) sel.addEventListener('change', () => window.__HIST && draw(window.__HIST));
})();
