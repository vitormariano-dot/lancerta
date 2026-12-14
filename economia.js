/* Análise econômica: consórcio contemplado como crédito. CET = taxa interna de retorno (IRR) dos fluxos de caixa.
   Todas as taxas de mercado vêm de dados/credito.json (BCB). Premissas do modelo ficam visíveis na página. */
(function (g) {
  'use strict';
  const E = {};
  const aaDeAm = r => (Math.pow(1 + r, 12) - 1) * 100;

  // Menor taxa mensal >= -5% que zera o valor presente (varre e refina por bissecção). null se não houver.
  E.irr = function (F) {
    const npv = r => { let a = 0, d = 1; for (let t = 0; t < F.length; t++) { a += F[t] / d; d *= 1 + r; } return a; };
    let a = -0.05, va = npv(a);
    for (let r = -0.0495; r <= 0.2; r += 0.0005) {
      const v = npv(r);
      if (va !== 0 && (va < 0) !== (v < 0)) {
        let lo = a, hi = r, vlo = va;
        for (let k = 0; k < 50; k++) { const mid = (lo + hi) / 2, vm = npv(mid); if ((vm < 0) === (vlo < 0)) { lo = mid; vlo = vm; } else hi = mid; }
        return (lo + hi) / 2;
      }
      a = r; va = v;
    }
    return null;
  };

  /* p: {carta, prazo, adm, fr, m (mês da contemplação), lancePct, embPct (embutido usado, % da carta), corr (% a.a. de correção)}
     Premissas: parcela = carta × (1 + adm + fundo)/prazo, reajustada 1×/ano pelo índice; carta reajustada pelo mesmo índice;
     o crédito entra no mês m (carta corrigida − embutido); o lance abate as últimas parcelas; sem seguro, sem multa. */
  E.fluxo = function (p) {
    const n = p.prazo, m = Math.min(Math.max(1, Math.round(p.m)), n), c = 1 + (p.corr || 0) / 100;
    const P0 = p.carta * (1 + (p.adm + p.fr) / 100) / n, P = t => P0 * Math.pow(c, Math.floor((t - 1) / 12));
    const Cm = p.carta * Math.pow(c, Math.floor((m - 1) / 12));
    const L = Math.min(p.lancePct / 100 * Cm, Cm), emb = Math.min(p.embPct / 100 * Cm, L), bolso = L - emb;
    const F = [0]; for (let t = 1; t < m; t++) F.push(-P(t));
    let rest = []; for (let t = m + 1; t <= n; t++) rest.push(P(t));
    let ab = L; while (rest.length && ab > 0) { const u = rest[rest.length - 1]; if (u <= ab) { ab -= u; rest.pop(); } else { rest[rest.length - 1] = u - ab; ab = 0; } }
    F.push(Cm - emb - bolso - P(m)); rest.forEach(x => F.push(-x));
    const pagoAntes = F.slice(1, m).reduce((s, x) => s - x, 0);
    return { F, m, P0, Cm, L, emb, bolso, credito: Cm - emb, restantes: rest.length, totalRestante: rest.reduce((s, x) => s + x, 0), pagoAntes };
  };

  /* Dois CETs do crédito, ambos a partir da contemplação:
     - liquido: as parcelas pagas antes contam como dinheiro que você teria aplicado no CDI (líquido de IR); o crédito "novo" é a carta menos esse montante.
       É o mais honesto: contemplação tardia encarece o crédito (ou deixa de ser crédito, quando a aplicação já teria juntado a carta).
     - simples: ignora o que foi pago antes (mesmo cálculo da calculadora de lance ótimo); é o mais otimista. */
  E.cet = function (p, cdiAA) {
    const f = E.fluxo(p), i = (Math.pow(1 + (cdiAA == null ? 13.65 : cdiAA) / 100, 1 / 12) - 1) * 0.85;
    let S = 0; for (let t = 1; t < f.m; t++) S += -f.F[t] * Math.pow(1 + i, f.m - t);
    const sim = f.F.slice(f.m), liq = sim.slice(); liq[0] = sim[0] - S;
    const rs = E.irr(sim), rl = liq[0] > 0 ? E.irr(liq) : null;
    return Object.assign(f, { netoLiq: liq[0], aplicado: S, simplesAM: rs, simplesAA: rs == null ? null : aaDeAm(rs), liquidoAM: rl, liquidoAA: rl == null ? null : aaDeAm(rl) });
  };

  // Mês em que investir as mesmas parcelas no CDI líquido de IR já teria juntado a carta (sem lance). null se nunca.
  E.mesInvestir = function (p, cdiAA) {
    const n = p.prazo, c = 1 + (p.corr || 0) / 100, i = (Math.pow(1 + cdiAA / 100, 1 / 12) - 1) * 0.85;
    const P0 = p.carta * (1 + (p.adm + p.fr) / 100) / n; let fv = 0;
    for (let t = 1; t <= n; t++) { fv = fv * (1 + i) + P0 * Math.pow(c, Math.floor((t - 1) / 12)); if (fv >= p.carta * Math.pow(c, Math.floor((t - 1) / 12))) return t; }
    return null;
  };
  E.aaDeAm = aaDeAm;
  g.Eco = E;
  if (typeof module !== 'undefined') module.exports = E;
})(typeof window !== 'undefined' ? window : globalThis);

/* ===== Interface da página "Análise econômica" ===== */
(function () {
  'use strict';
  if (typeof document === 'undefined') return;
  const $ = s => document.querySelector(s);
  if (!$('#ecoRes')) return;
  const f1 = v => v.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const f2 = v => v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const brl = v => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const num = id => { const v = parseFloat(String($(id).value).replace(',', '.')); return isNaN(v) ? 0 : v; };
  const E = window.Eco;
  let T, K, M = {}, ref = {};
  const cet = q => E.cet(q, ref.cdi);

  const getJ = u => fetch(u).then(r => r.json());
  Promise.all([getJ('/dados/taxas.json'), getJ('/dados/credito.json'), getJ('/dados/pesquisa.json').catch(() => null)]).then(([t, k]) => { T = t; K = k; k.modalidades.forEach(m => M[m.id] = m); iniciar(); })
    .catch(e => { $('#ecoRes').innerHTML = '<p class="note">Não foi possível carregar os dados das taxas agora. Recarregue a página.</p>'; console.warn(e); });

  let tdeb; const deb = () => { clearTimeout(tdeb); tdeb = setTimeout(calcular, 120); };
  function iniciar() {
    ref = {
      lo: Math.min(M.cons_inss.min_aa, M.cons_pub.min_aa), hi: Math.max(M.cons_inss.mediana_aa, M.cons_pub.mediana_aa),
      priv: M.cons_priv.mediana_aa, ipca: K.indices.ipca12.valor, incc: K.indices.incc12.valor, cdi: K.indices.cdi.valor
    };
    document.querySelectorAll('[data-eco]').forEach(el => {
      const k = el.dataset.eco;
      el.textContent = ({ lo: f1(ref.lo) + '%', hi: f1(ref.hi) + '%', priv: f1(ref.priv) + '%', ipca: f2(ref.ipca) + '%', incc: f2(ref.incc) + '%', periodo: M.cons_inss.periodo, cdi: f2(ref.cdi) + '%' })[k] || el.textContent;
    });
    tabelaBCB();
    aplicarTipo(false);
    new URLSearchParams(location.hash.slice(1)).forEach((v, k) => { const id = ({ carta: 'eCarta', prazo: 'ePrazo', adm: 'eAdm', mes: 'eMes', lance: 'eLance', orig: 'eOrig', emb: 'eEmbMax', corr: 'eCorr', fr: 'eFr' })[k]; if (id && /^[\w.,-]{1,12}$/.test(v)) $('#' + id).value = v; });
    ['#eCarta', '#ePrazo', '#eAdm', '#eFr', '#eMes', '#eLance', '#eEmbMax', '#eCorr', '#eOrig'].forEach(id => $(id).addEventListener('input', deb));
    $('#eTipo').addEventListener('change', () => aplicarTipo(true));
    document.querySelectorAll('[data-corr]').forEach(b => b.addEventListener('click', () => { $('#eCorr').value = ({ ipca: ref.ipca, incc: ref.incc, zero: 0 })[b.dataset.corr]; calcular(); }));
    window.addEventListener('resize', () => { clearTimeout(iniciar.t); iniciar.t = setTimeout(calcular, 150); });
    calcular();
  }

  function aplicarTipo(recalc) {
    const s = T.extras.consorcio.segmentos[$('#eTipo').value];
    $('#eCarta').value = s.cartaMedia; $('#ePrazo').value = s.prazo; $('#eAdm').value = s.taxaAdm;
    $('#eMes').value = Math.min(12, s.prazo); $('#eCorr').value = $('#eTipo').value === 'imovel' ? ref.incc : ref.ipca;
    $('#eEmbMax').value = 30;
    if (recalc) calcular();
  }

  function entrada() {
    const prazo = Math.max(2, Math.round(num('#ePrazo'))), carta = Math.max(1000, num('#eCarta'));
    const orig = $('#eOrig').value, lance = Math.max(0, Math.min(90, num('#eLance'))), embMax = Math.max(0, Math.min(60, num('#eEmbMax')));
    const emb = orig === 'nenhum' || orig === 'bolso' ? 0 : Math.min(lance, embMax);
    return { carta, prazo, adm: Math.max(0, num('#eAdm')), fr: Math.max(0, num('#eFr')), m: Math.min(prazo, Math.max(1, Math.round(num('#eMes')))), lancePct: orig === 'nenhum' ? 0 : orig === 'emb' ? Math.min(lance, embMax) : lance, embPct: orig === 'emb' ? Math.min(lance, embMax) : emb, corr: num('#eCorr'), orig };
  }
  const veredito = aa => aa == null ? null : aa < ref.lo ? ['bom', 'abaixo do melhor consignado de servidor/INSS'] : aa <= ref.hi ? ['bom', 'dentro da faixa do consignado de servidor/INSS (do melhor banco à mediana)'] : aa <= ref.priv ? ['med', 'acima do consignado de servidor/INSS e abaixo do consignado privado'] : ['ruim', 'acima do consignado privado'];

  function calcular() {
    const p = entrada(), r = cet(p), mi = E.mesInvestir(p, ref.cdi), v = veredito(r.liquidoAA);
    const pct = x => x == null ? '—' : f1(x) + '% a.a.';
    let h = '';
    if (r.liquidoAA != null) {
      h += `<div class="big ${v[0]}">${f1(r.liquidoAA)}% <small>ao ano (CET do crédito)</small></div><p class="csub">≈ ${f2(r.liquidoAM * 100)}% ao mês · ${v[1]}.</p>`;
    } else if (r.restantes === 0) {
      h += `<div class="big med">lance quita tudo</div><p class="csub">Com esse lance, nenhuma parcela fica para depois: você paga o lance e recebe a carta. Compare o valor em reais (abaixo) com o que o banco cobraria.</p>`;
    } else if (r.netoLiq <= 0) {
      h += `<div class="big ruim">não é crédito</div><p class="csub">Contemplado no mês ${p.m} de ${p.prazo}, o dinheiro que chega (já descontado o lance) é menor que o que as parcelas aplicadas no CDI teriam juntado. Aqui o consórcio não é crédito barato: é uma poupança com taxa. Compare com investir.</p>`;
    } else {
      h += `<div class="big med">sem taxa calculável</div><p class="csub">Neste cenário os fluxos não permitem calcular uma taxa. Ajuste o mês ou o lance.</p>`;
    }
    h += `<div class="line"><span class="lbl">CET sem contar o que pagou antes (otimista)</span><span class="val">${r.simplesAA == null ? '—' : f1(r.simplesAA) + '% a.a.'}</span></div>`;
    h += `<div class="line"><span class="lbl">Carta corrigida no mês ${p.m}</span><span class="val">${brl(r.Cm)}</span></div>`;
    h += `<div class="line"><span class="lbl">Dinheiro que chega à sua mão</span><span class="val">${brl(r.credito - r.bolso)}</span></div>`;
    if (r.L > 0) h += `<div class="line"><span class="lbl">Lance: ${brl(r.L)} (embutido ${brl(r.emb)} + bolso ${brl(r.bolso)})</span><span class="val">${f1(p.lancePct)}% da carta</span></div>`;
    h += `<div class="line"><span class="lbl">Já pago antes da contemplação</span><span class="val">${brl(r.pagoAntes)}</span></div>`;
    h += `<div class="line"><span class="lbl">Ainda a pagar depois</span><span class="val">${brl(r.totalRestante)} em ${r.restantes} parcelas</span></div>`;
    h += `<div class="line"><span class="lbl">Referência do consignado (servidor/INSS)</span><span class="val">${f1(ref.lo)}% a ${f1(ref.hi)}% a.a.</span></div>`;
    if (mi) h += `<p class="note">Custo de espera: investindo as mesmas parcelas no CDI (líquido de IR), você teria juntado a carta no mês <b>${mi}</b>${mi <= p.m ? ` — antes do mês ${p.m} em que você supôs ser contemplado. Nesse caso, investir teria sido melhor que esperar.` : `. Contemplações depois disso perdem para investir.`}</p>`;
    $('#ecoRes').innerHTML = h;
    barras(p, r); curva(p); cenarios(p); sensib(p); perde(p, r);
  }

  function barras(p, r) {
    const it = []; const C = window.Charts.COL;
    if (r.liquidoAA != null) it.push({ name: 'Consórcio (seu cenário)', value: r.liquidoAA, color: C.g, sub: 'mês ' + p.m + (p.lancePct ? ' · lance ' + f1(p.lancePct) + '%' : ' · sem lance') });
    [['cons_inss', C.b, 'Consignado INSS'], ['cons_pub', C.b, 'Consignado servidor'], ['cons_priv', C.y, 'Consignado privado'], ['veiculos', C.v, 'Veículo (CDC)'], ['sfh', C.v, 'Imobiliário SFH'], ['sfi', C.v, 'Imobiliário SFI'], ['pessoal', C.r, 'Crédito pessoal'], ['cheque', C.r, 'Cheque especial']].forEach(([id, col, nome]) => {
      const m = M[id]; it.push({ name: nome, value: m.mediana_aa, color: col, sub: 'melhor banco ' + f1(m.min_aa) + '%' });
    });
    window.Charts.hbars($('#chEcoBar'), it, { fmt: v => f1(v) + '%', title: 'CET do consórcio comparado às taxas médias do mercado, em % ao ano', labelW: 170 });
  }

  function curva(p) {
    const el = $('#chEcoCurva'), nMax = Math.min(p.prazo - 1, 120), narrow = (el.clientWidth || 640) < 520, W = narrow ? 380 : 680, H = narrow ? 380 : 360, L = 40, R = 12, Tp = 16, B = 46, YMIN = 0;
    const pts1 = [], pts2 = [];
    for (let m = 1; m <= nMax; m++) { const r = cet(Object.assign({}, p, { m })); pts1.push([m, r.liquidoAA]); pts2.push([m, r.simplesAA]); }
    const val = a => a.filter(x => x[1] != null).map(x => x[1]);
    const vmax = Math.max(ref.priv + 5, ...val(pts1), ...val(pts2).filter(x => x < 200)), top = Math.ceil(Math.min(vmax, 70) / 10) * 10;
    const X = m => L + (W - L - R) * (m - 1) / Math.max(1, nMax - 1), Y = v => Tp + (H - Tp - B) * (1 - (Math.max(YMIN, Math.min(top, v)) - YMIN) / (top - YMIN));
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="CET do consórcio por mês de contemplação, com a faixa do consignado">`;
    for (let v = YMIN; v <= top; v += 10) s += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" class="grid"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end" class="t-ax">${v}%</text>`;
    const stp = nMax > 80 ? (narrow ? 40 : 24) : 12; for (let m = 0; m <= nMax; m += stp) s += `<text x="${X(Math.max(1, m))}" y="${H - B + 20}" text-anchor="middle" class="t-ax">${m}</text>`;
    s += `<text x="${(L + W - R) / 2}" y="${H - 6}" text-anchor="middle" class="t-ax">mês em que você é contemplado</text>`;
    s += `<rect x="${L}" y="${Y(ref.hi)}" width="${W - L - R}" height="${Y(ref.lo) - Y(ref.hi)}" fill="#4fb3ff" fill-opacity=".18"><title>Consignado servidor/INSS: ${f1(ref.lo)}% a ${f1(ref.hi)}% a.a.</title></rect>`;
    s += `<text x="${L + 8}" y="${Y(ref.hi) - 5}" class="t-sub">faixa do consignado servidor/INSS (${f1(ref.lo)}% a ${f1(ref.hi)}%)</text>`;
    s += `<line x1="${L}" x2="${W - R}" y1="${Y(ref.priv)}" y2="${Y(ref.priv)}" stroke="#ffc83d" stroke-dasharray="4 4"/><text x="${W - R - 4}" y="${Y(ref.priv) - 5}" text-anchor="end" class="t-sub">consignado privado (mediana ${f1(ref.priv)}%)</text>`;
    const mi = E.mesInvestir(p, ref.cdi);
    if (mi && mi <= nMax) s += `<rect x="${X(mi)}" y="${Tp}" width="${W - R - X(mi)}" height="${H - B - Tp}" fill="#ff6b6b" fill-opacity=".10"/><text x="${X(mi) + 6}" y="${Tp + 14}" class="t-sub">a partir daqui, investir as parcelas já teria juntado a carta</text>`;
    const path = (a, col, dash) => { let d = '', pen = false; a.forEach(([m, v]) => { if (v == null || v < YMIN) { pen = false; return; } d += (pen ? 'L' : 'M') + X(m).toFixed(1) + ' ' + Y(v).toFixed(1) + ' '; pen = true; }); return `<path d="${d}" fill="none" stroke="${col}" stroke-width="3" ${dash ? 'stroke-dasharray="7 5"' : ''}/>`; };
    s += path(pts1, '#22e39b') + path(pts2, '#8b7bff', true);
    const cur = pts1[Math.min(p.m, nMax) - 1]; if (cur && cur[1] != null) s += `<circle cx="${X(cur[0])}" cy="${Y(cur[1])}" r="5.5" fill="#22e39b" stroke="#06101c" stroke-width="2"/>`;
    el.innerHTML = s + '</svg>' + `<div class="lg"><span><i style="background:#22e39b"></i>CET do crédito (conta o custo de oportunidade)</span><span><i style="background:#8b7bff"></i>CET sem contar o que pagou antes (otimista)</span><span><i style="background:#4fb3ff"></i>Faixa do consignado</span></div>`;
  }

  function cell(p, m, orig) {
    const q = Object.assign({}, p, { m });
    const lance = p.lancePct || 30, embMax = Math.max(0, num('#eEmbMax'));
    if (orig === 'nenhum') { q.lancePct = 0; q.embPct = 0; } else if (orig === 'emb') { q.lancePct = Math.min(lance, embMax); q.embPct = q.lancePct; } else { q.lancePct = lance; q.embPct = 0; }
    const r = cet(q), v = r.liquidoAA != null ? veredito(r.liquidoAA) : null;
    const sub = `<br><small>carta líquida ${brl(r.credito)}${r.bolso > 0 ? ' · caixa ' + brl(r.bolso) : ''}</small>`;
    return v ? `<td class="c-${v[0]}">${f1(r.liquidoAA)}%${sub}</td>` : `<td class="c-na" title="${r.restantes === 0 ? 'O lance quita as parcelas restantes' : 'Investir as parcelas já teria juntado a carta: não é crédito'}">${r.restantes === 0 ? 'lance quita tudo' : r.netoLiq <= 0 ? 'não é crédito' : 'sem taxa'}${sub}</td>`;
  }
  function cenarios(p) {
    const ms = [['Cedo', Math.min(12, p.prazo)], ['No meio', Math.round(p.prazo / 3)], ['Tarde', Math.round(p.prazo * 2 / 3)]];
    const lance = p.lancePct || 30;
    let h = `<thead><tr><th>Quando é contemplado</th><th>Sem lance (sorteio)</th><th>Só embutido (${f1(Math.min(lance, num('#eEmbMax')))}%)</th><th>Dinheiro do bolso (${f1(lance)}%)</th></tr></thead><tbody>`;
    ms.forEach(([nome, m]) => h += `<tr><th>${nome} · mês ${m}</th>${cell(p, m, 'nenhum')}${cell(p, m, 'emb')}${cell(p, m, 'bolso')}</tr>`);
    $('#ecoCen').innerHTML = h + '</tbody>';
  }
  function sensib(p) {
    const casos = [['Sem correção', 0], ['IPCA 12m', ref.ipca], ['INCC 12m', ref.incc], ['INCC + 5 pontos', ref.incc + 5], ['INCC + 10 pontos', ref.incc + 10]];
    let h = '<thead><tr><th>Correção anual das parcelas e da carta</th><th>CET do crédito (a.a.)</th><th>Leitura</th></tr></thead><tbody>';
    casos.forEach(([n, c]) => { const r = cet(Object.assign({}, p, { corr: c })), v = r.liquidoAA != null ? veredito(r.liquidoAA) : null;
      h += `<tr><th>${n} (${f1(c)}%)</th>${v ? `<td class="c-${v[0]}">${f1(r.liquidoAA)}%</td><td>${v[1]}</td>` : '<td class="c-na">—</td><td>aqui não é crédito: investir já teria juntado a carta</td>'}</tr>`; });
    $('#ecoSens').innerHTML = h + '</tbody>';
  }

  function perde(p, r) {
    const out = []; const alvo = ref.hi;
    // maior mês em que o CET do contrato ainda fica na faixa do consignado servidor/INSS (até a mediana)
    let mMax = 0; for (let m = 1; m < p.prazo; m++) { const c = cet(Object.assign({}, p, { m })).liquidoAA; if (c != null && c <= alvo) mMax = m; else if (mMax && (c == null || c > alvo)) break; }
    out.push(mMax ? `Com os números acima, o consórcio só fica dentro da faixa do consignado de servidor/INSS (até ${f1(alvo)}% a.a.) se você for contemplado até o <b>mês ${mMax}</b>. Depois disso o custo de esperar sobe e passa a pesar mais que o crédito.` : `Com os números acima, o consórcio não fica dentro da faixa do consignado de servidor/INSS (até ${f1(alvo)}% a.a.) em nenhum mês de contemplação.`);
    // taxa de administração máxima, no mês escolhido
    const ok = a => { const c = cet(Object.assign({}, p, { adm: a })).liquidoAA; return c != null && c <= alvo; };
    if (ok(0)) { let lo = 0, hi = 60; if (ok(hi)) lo = hi; else for (let k = 0; k < 30; k++) { const mid = (lo + hi) / 2; if (ok(mid)) lo = mid; else hi = mid; } out.push(`No mês ${p.m}, ${lo >= 60 ? 'a taxa de administração não é o fator que decide: mesmo com 60% o CET continua dentro dessa faixa' : 'a taxa de administração pode ir até cerca de <b>' + f1(lo) + '%</b> (hoje: ' + f1(p.adm) + '%) para o CET continuar dentro dessa faixa'}.`); }
    else out.push(`No mês ${p.m} o CET fica acima da faixa do consignado de servidor/INSS mesmo com taxa de administração zero. Nesse cenário a correção anual e o lance pesam mais que a taxa.`);
    $('#ecoPerde').innerHTML = out.map(x => '<li>' + x + '</li>').join('');
  }

  function tabelaBCB() {
    let h = '<thead><tr><th>Modalidade</th><th>Mínimo<br><small>melhor banco</small></th><th>Mediana</th><th>Máximo</th><th>Média do mercado (SGS)</th><th>Instituições</th></tr></thead><tbody>';
    K.modalidades.forEach(m => h += `<tr><th>${esc(m.rotulo)}${m.obs ? '<br><small>' + esc(m.obs) + '</small>' : ''}<br><small>dados: ${esc(m.periodo)}</small></th><td>${f1(m.min_aa)}%<br><small>${esc(m.melhor)}</small></td><td>${f1(m.mediana_aa)}%</td><td>${f1(m.max_aa)}%</td><td>${f1(m.media_mercado_aa)}%<br><small>${esc(m.media_mercado_data)}</small></td><td>${m.instituicoes}</td></tr>`);
    $('#ecoBCB').innerHTML = h + '</tbody>';
  }
})();
