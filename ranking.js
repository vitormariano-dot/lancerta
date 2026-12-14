/* Ranking das administradoras: tabela ordenável, filtro "Qual combina com você" (regras abertas) e gráfico. Dados: /dados/ranking.json */
(function () {
  'use strict';
  const $ = s => document.querySelector(s), K = window.Charts;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const n0 = v => v == null ? '—' : v.toLocaleString('pt-BR', { maximumFractionDigits: 0 });
  const n1 = v => v == null ? '—' : v.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const n2 = v => v == null ? '—' : v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const SEG = [['imovel', '🏠 Imóvel'], ['auto', '🚗 Carro'], ['moto', '🏍️ Moto'], ['pesados', '🚚 Pesados']];
  const SEGN = { imovel: 'imóveis', auto: 'carros', moto: 'motos', pesados: 'pesados' };
  const TIPOCOR = { Banco: '#4fb3ff', Cooperativa: '#22e39b', Independente: '#ffc83d', Montadora: '#ff6b6b', Seguradora: '#8b7bff' };
  let HIST = null;
  const spark = a => { const h = HIST && HIST.adm[a.cnpj_raiz]; if (!h) return '—'; const v = h.share, ok = v.filter(x => x != null); if (ok.length < 2) return '—'; const mx = Math.max(...ok), mn = Math.min(...ok), W = 96, Hh = 28, X = i => 2 + (W - 4) * i / (v.length - 1), Y = x => 2 + (Hh - 4) * (1 - (x - mn) / ((mx - mn) || 1)); let d = ''; v.forEach((x, i) => { if (x != null) d += (d ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(x).toFixed(1) + ' '; }); const dl = ok[ok.length - 1] - ok[0]; return `<svg class="spk" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="participação de mercado, dez/2021 a out/2026"><path d="${d}" fill="none" stroke="${dl >= 0 ? '#22e39b' : '#ff6b6b'}" stroke-width="2"/></svg><br><span class="mut">${n1(ok[0])}% → ${n1(ok[ok.length - 1])}%</span>`; };
  const MIN_COTAS = 20000;   // abaixo disso a administradora é pequena demais no segmento para entrar no filtro

  const tag = t => t ? `<span class="tag ${t}">${t}</span>` : '';
  const sit = s => ({ confirmado: 'sim', indicado: 'indicado', sem_fonte: 'sem fonte', nao_se_aplica: 'n/a' }[s]);

  Promise.all([fetch('/dados/ranking.json').then(r => r.json()), fetch('/dados/historico.json').then(r => r.json()).catch(() => null)]).then(([D, HI]) => {
    const A = D.admins; HIST = HI;
    tabela(A); filtro(A); grafico(A);
  }).catch(e => { console.warn('ranking', e); const t = $('#rkRes'); if (t) t.textContent = 'Não foi possível carregar os dados agora.'; });

  // ---------- tabela ordenável ----------
  const COLS = [
    { k: 'nome', t: 'Administradora', v: a => a.curto, txt: true, f: a => `<b>${esc(a.curto)}</b><br><span class="mut">${esc(a.tipo)}</span>` },
    { k: 'share', t: 'Part. %', v: a => a.share, f: a => `${n2(a.share)}<br><span class="mut">${n0(a.cotas)} cotas</span>` },
    { k: 'cresc', t: 'Cresc. 12m', v: a => a.cresc, f: a => (a.cresc > 0 ? '+' : '') + n1(a.cresc) + '%' },
    { k: 'txi', t: 'Adm. imóvel %', v: a => a.tx.imovel, f: a => n2(a.tx.imovel) },
    { k: 'txa', t: 'Adm. auto %', v: a => a.tx.auto, f: a => n2(a.tx.auto) },
    { k: 'emb', t: 'Embutido máx.', v: a => a.lance.emb30 ? 30 : null, txt: false, f: a => `${esc(a.lance.emb)}<br>${tag(a.lance.tag)}`, title: a => a.lance.fonte },
    { k: 'fix', t: 'Lance fixo', v: a => a.lance.fixo_ok ? 1 : (a.lance.fixo_ok == null ? null : 0), f: a => `${esc(a.lance.fixo)}<br>${tag(a.lance.tag)}`, title: a => a.lance.fonte },
    { k: 'fgts', t: 'FGTS', v: a => ({ confirmado: 2, indicado: 1, sem_fonte: 0, nao_se_aplica: null }[a.fgts.status]), f: a => `${esc(sit(a.fgts.status))}<br>${tag(a.fgts.tag)}`, title: a => a.fgts.fonte },
    { k: 'rec', t: 'Reclam. BCB 1º sem/26', v: a => a.reclam.bcb_1s26, asc: true, f: a => a.reclam.bcb_1s26 == null ? 'sem índice' : n2(a.reclam.bcb_1s26) },
    { k: 'ci', t: 'Contempl./mês imóvel %', v: a => a.contempl.imovel, f: a => n2(a.contempl.imovel) },
    { k: 'ca', t: 'Contempl./mês auto %', v: a => a.contempl.auto, f: a => n2(a.contempl.auto) },
    { k: 'hist', t: 'Participação dez/21 → out/26', v: a => { const h = HIST && HIST.adm[a.cnpj_raiz]; if (!h) return null; const ok = h.share.filter(x => x != null); return ok.length > 1 ? ok[ok.length - 1] - ok[0] : null; }, f: spark },
    { k: 'atr', t: 'Cotas em atraso %', v: a => a.atraso, asc: true, f: a => n1(a.atraso) }
  ];
  function tabela(A) {
    let ord = { k: 'share', dir: -1 };
    const th = $('#rkTab thead'), tb = $('#rkTab tbody');
    const head = () => th.innerHTML = '<tr>' + COLS.map(c => `<th data-k="${c.k}" tabindex="0" role="button" aria-sort="${ord.k === c.k ? (ord.dir > 0 ? 'ascending' : 'descending') : 'none'}">${c.t}${ord.k === c.k ? (ord.dir > 0 ? ' ▲' : ' ▼') : ''}</th>`).join('') + '</tr>';
    const body = () => {
      const c = COLS.find(x => x.k === ord.k);
      const L = A.slice().sort((a, b) => { const x = c.v(a), y = c.v(b); if (x == null && y == null) return 0; if (x == null) return 1; if (y == null) return -1; return c.txt ? ord.dir * String(x).localeCompare(String(y), 'pt-BR') : ord.dir * (x - y); });
      tb.innerHTML = L.map(a => '<tr>' + COLS.map(c => `<td${c.title ? ` title="${esc(c.title(a))}"` : ''}>${c.f(a)}</td>`).join('') + '</tr>').join('');
    };
    const sort = k => { const c = COLS.find(x => x.k === k); ord = ord.k === k ? { k, dir: -ord.dir } : { k, dir: c.txt || c.asc ? 1 : -1 }; head(); body(); };
    th.addEventListener('click', e => { const h = e.target.closest('th'); if (h) sort(h.dataset.k); });
    th.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { const h = e.target.closest('th'); if (h) { e.preventDefault(); sort(h.dataset.k); } } });
    head(); body();
  }

  // ---------- gráfico ----------
  function grafico(A) {
    if (!K || !$('#rkChart')) return;
    const bt = $('#rkSeg2'); let seg = 'imovel';
    const draw = () => {
      [...bt.children].forEach(b => b.classList.toggle('on', b.dataset.s === seg));
      const pts = A.filter(a => a.tx[seg] != null && a.contempl[seg] != null && (a.cotas_seg[seg] || 0) >= MIN_COTAS).map(a => ({
        x: a.tx[seg], y: a.contempl[seg], r: a.cotas_seg[seg], label: a.curto, color: TIPOCOR[a.tipo] || '#9aa6cc',
        tip: `${a.curto}: taxa adm. ${n2(a.tx[seg])}%, contemplação ${n2(a.contempl[seg])}% ao mês, ${n0(a.cotas_seg[seg])} cotas em ${SEGN[seg]}` }));
      K.scatter($('#rkChart'), pts, { xlabel: `Taxa de administração em ${SEGN[seg]} (% da carta, plano inteiro)`, ylabel: 'Contemplação por mês (%)', title: 'custo x velocidade',
        legend: Object.entries(TIPOCOR).map(([name, color]) => ({ name, color })) });
    };
    bt.innerHTML = SEG.map(([k, n]) => `<button type="button" data-s="${k}">${n}</button>`).join('');
    bt.addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (b) { seg = b.dataset.s; draw(); } });
    window.addEventListener('lancerta:redraw', draw); draw();
  }

  // ---------- "Qual combina com você": pontuação por regras abertas ----------
  const PESOS = { custo: [0.55, 0.20, 0.25], velocidade: [0.20, 0.55, 0.25], equilibrio: [0.35, 0.35, 0.30] };   // [custo, velocidade, reclamações]
  function filtro(A) {
    const st = { seg: 'imovel' };
    const sb = $('#rkSeg'); sb.innerHTML = SEG.map(([k, n]) => `<button type="button" data-s="${k}">${n}</button>`).join('');
    sb.addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (b) { st.seg = b.dataset.s; run(); } });
    ['#rkCaixa', '#rkPrio', '#rkFgts', '#rkCoop'].forEach(id => $(id).addEventListener('input', run));
    function norm(v, lo, hi, asc) { if (hi === lo) return 50; const x = (v - lo) / (hi - lo); return 100 * (asc ? 1 - x : x); }
    function run() {
      [...sb.children].forEach(b => b.classList.toggle('on', b.dataset.s === st.seg));
      const seg = st.seg, caixa = $('#rkCaixa').value, prio = $('#rkPrio').value, fgts = $('#rkFgts').checked && seg === 'imovel', coop = $('#rkCoop').checked;
      const w = PESOS[prio];
      let el = A.filter(a => a.tx[seg] != null && a.contempl[seg] != null && (a.cotas_seg[seg] || 0) >= MIN_COTAS);
      const fora = [];
      if (!coop) { el.filter(a => a.coop).forEach(a => fora.push(a.curto)); el = el.filter(a => !a.coop); }
      if (!el.length) { $('#rkRes').innerHTML = '<p>Nenhuma administradora atende a esses critérios nos dados atuais.</p>'; return; }
      const mm = f => { const v = el.map(f).filter(x => x != null); return [Math.min(...v), Math.max(...v)]; };
      const [tl, th] = mm(a => a.tx[seg]), [vl, vh] = mm(a => a.contempl[seg]), [rl, rh] = mm(a => a.reclam.bcb_1s26);
      const L = el.map(a => {
        const sc = norm(a.tx[seg], tl, th, true), sv = norm(a.contempl[seg], vl, vh, false), sr = a.reclam.bcb_1s26 == null ? 50 : norm(a.reclam.bcb_1s26, rl, rh, true);
        let base = w[0] * sc + w[1] * sv + w[2] * sr, bon = [], pen = [];
        const lc = a.lance;
        if (caixa === 'baixo') { if (lc.fixo_ok) { base += 8; bon.push('+8 lance fixo'); } if (lc.emb30) { base += 4; bon.push('+4 embutido até 30%'); } }
        else if (caixa === 'medio') { if (lc.emb30) { base += 4; bon.push('+4 embutido até 30%'); } }
        else if (lc.livre) { base += 6; bon.push('+6 lance livre'); }
        if (fgts) { if (a.fgts.status === 'confirmado') { base += 8; bon.push('+8 FGTS confirmado'); } else if (a.fgts.status === 'indicado') { base += 4; bon.push('+4 FGTS indicado'); } }
        if (a.atraso != null && a.atraso >= 14) { base -= 5; pen.push('−5 muitas cotas em atraso'); }
        return { a, sc, sv, sr, total: base, bon, pen };
      }).sort((x, y) => y.total - x.total);
      const posTx = a => 1 + el.filter(b => b.tx[seg] < a.tx[seg]).length, posV = a => 1 + el.filter(b => b.contempl[seg] > a.contempl[seg]).length;
      const card = (r, i) => { const a = r.a, lc = a.lance;
        const why = [
          `<li><b>Custo:</b> taxa de administração de ${n2(a.tx[seg])}% em ${SEGN[seg]} — ${posTx(a)}º menor entre as ${el.length} comparadas.</li>`,
          `<li><b>Velocidade:</b> ${n2(a.contempl[seg])}% das cotas contempladas por mês — ${posV(a)}º maior entre as ${el.length}.</li>`,
          `<li><b>Reclamações:</b> ${a.reclam.bcb_1s26 == null ? 'sem índice do Banco Central no 1º semestre/2026' : 'índice ' + n2(a.reclam.bcb_1s26) + ' por milhão de consorciados (BCB, 1º sem/26; menor é melhor)'}.</li>`,
          `<li><b>Lance:</b> livre ${lc.livre ? 'sim' : 'não encontrado'} · fixo ${esc(lc.fixo)} · embutido ${esc(lc.emb)} ${tag(lc.tag)}</li>`,
          seg === 'imovel' ? `<li><b>FGTS:</b> ${sit(a.fgts.status)} ${tag(a.fgts.tag)}</li>` : '',
          a.atraso >= 14 ? `<li class="aviso"><b>Atenção:</b> ${n1(a.atraso)}% das cotas em atraso.</li>` : '',
          a.coop ? '<li class="aviso"><b>Atenção:</b> em geral exige ser cooperado.</li>' : '',
          (a.cresc != null && a.cresc > 30) ? `<li class="aviso"><b>Atenção:</b> cresceu ${n1(a.cresc)}% em 12 meses: muitas cotas novas tendem a contemplar mais devagar.</li>` : ''].join('');
        return `<div class="card rkc"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><h3>${i + 1}º ${esc(a.curto)}</h3><span class="pill g">${Math.round(r.total)} pontos</span></div>
          <p class="csub">${esc(a.tipo)} · ${n2(a.share)}% das cotas do país</p><ul class="ck rkw">${why}</ul>
          <p class="csub">Pontos: custo ${Math.round(r.sc)} · velocidade ${Math.round(r.sv)} · reclamações ${Math.round(r.sr)}${r.bon.length ? ' · ' + r.bon.join(', ') : ''}${r.pen.length ? ' · ' + r.pen.join(', ') : ''}</p></div>`; };
      $('#rkRes').innerHTML = `<h3>Sua lista curta para ${SEGN[seg]}</h3><div class="grid g3">${L.slice(0, 3).map(card).join('')}</div>
        ${fora.length ? `<p class="note">Sicoob e Sicredi aparecem de fora porque em geral exigem ser cooperado. Marque a opção acima se for o seu caso.</p>` : ''}
        <details style="margin-top:12px"><summary>Como esta lista é calculada (regras abertas)</summary>
          <p>Consideramos as administradoras com pelo menos ${n0(MIN_COTAS)} cotas em ${SEGN[seg]} e dados completos no Banco Central. Cada uma recebe 0 a 100 em três quesitos, comparada às demais da lista: <b>custo</b> (menor taxa de administração do segmento), <b>velocidade</b> (maior fração de cotas contempladas por mês) e <b>reclamações</b> (menor índice do Banco Central; sem índice = 50). Os pesos dependem da sua prioridade: ${[['custo', 'menor custo'], ['equilibrio', 'equilíbrio'], ['velocidade', 'velocidade']].map(([k, n]) => `${n}: ${PESOS[k].map(x => Math.round(x * 100) + '%').join('/')}`).join('; ')} (custo/velocidade/reclamações).</p>
          <p>Depois somamos bônus: <b>pouco dinheiro</b> → +8 se há lance fixo e +4 se o embutido chega a 30%; <b>médio</b> → +4 pelo embutido de até 30%; <b>bastante</b> → +6 se há lance livre. Com <b>FGTS</b> em imóvel: +8 se confirmado em fonte oficial, +4 se indicado por imprensa ou corretora. Subtraímos 5 pontos de quem tem 14% ou mais das cotas em atraso. Mostramos avisos, sem alterar pontos, para cooperativas e para quem cresceu mais de 30% em 12 meses. Só entram bônus de regras que a pesquisa encontrou em alguma fonte.</p>
          <p>É uma ferramenta de comparação, não uma recomendação: as regras valem grupo a grupo e a contemplação não é garantida.</p></details>
        <details style="margin-top:8px"><summary>Ver a pontuação de todas (${L.length})</summary><div class="tw"><table><thead><tr><th>#</th><th>Administradora</th><th>Pontos</th><th>Custo</th><th>Velocidade</th><th>Reclam.</th></tr></thead><tbody>${L.map((r, i) => `<tr><td>${i + 1}</td><td>${esc(r.a.curto)}</td><td><b>${Math.round(r.total)}</b></td><td>${Math.round(r.sc)}</td><td>${Math.round(r.sv)}</td><td>${Math.round(r.sr)}</td></tr>`).join('')}</tbody></table></div></details>`;
    }
    run();
  }
})();
