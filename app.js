/* Lancerta — app demo. Todos os dados ficam no localStorage deste navegador. */
(function () {
  'use strict';
  const E = window.LancertaEngine;
  const KEY = 'lancerta.v1';
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const brl = v => isFinite(v) ? v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }) : '—';
  const pct = (v, d) => isFinite(v) ? v.toLocaleString('pt-BR', { minimumFractionDigits: d == null ? 2 : d, maximumFractionDigits: d == null ? 2 : d }) + '%' : '—';
  const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const uid = () => Math.random().toString(36).slice(2, 9);

  function exemplo() {
    return {
      id: 'exemplo', nome: 'Exemplo — Ana (fictícia)', exemplo: true,
      renda: 14000, despesas: 6500, outrasDividas: 1400, reserva: 60000, rendimentoAM: 0.85, decimo: 9000,
      indiceAA: 4.5, refId: 'cons_tot', alvo: 0.7, ajusteSazonal: 1.5,
      taxas: E.BCB_REF.map(t => Object.assign({}, t)),
      cotas: [
        { id: 'c1', nome: 'Imóvel · Grupo 1001 · cota 12', adm: 'Administradora A (exemplo)', tipo: 'imovel', carta: 300000, taxaAdm: 18, fundoReserva: 2, prazo: 200, pagas: 12, embutidoMax: 30, hist: { min: 22, media: 30, max: 41 }, sorteioPct: 0.5, destino: 'bem', carencia: 6 },
        { id: 'c2', nome: 'Auto · Grupo 2002 · cota 87', adm: 'Administradora B (exemplo)', tipo: 'auto', carta: 90000, taxaAdm: 14, fundoReserva: 1, prazo: 80, pagas: 8, embutidoMax: 25, hist: { min: 15, media: 24, max: 38 }, sorteioPct: 1.2, destino: 'bem', carencia: 6 },
        { id: 'c3', nome: 'Imóvel · Grupo 3003 · cota 140', adm: 'Administradora C (exemplo)', tipo: 'imovel', carta: 200000, taxaAdm: 22, fundoReserva: 3, prazo: 180, pagas: 5, embutidoMax: 30, hist: { min: 35, media: 45, max: 55 }, sorteioPct: 0.4, destino: 'caixa', carencia: 6 },
        { id: 'c4', nome: 'Serviços · Grupo 4004 · cota 9', adm: 'Administradora D (exemplo)', tipo: 'servico', carta: 30000, taxaAdm: 20, fundoReserva: 2, prazo: 40, pagas: 4, embutidoMax: 0, hist: { min: 20, media: 30, max: 45 }, sorteioPct: 2, destino: 'caixa', carencia: 6 },
        { id: 'c5', nome: 'Imóvel · Grupo 1105 · cota 21 (contemplada)', adm: 'Administradora A (exemplo)', tipo: 'imovel', carta: 180000, taxaAdm: 15, fundoReserva: 2, prazo: 180, pagas: 60, embutidoMax: 30, hist: { min: 20, media: 28, max: 40 }, sorteioPct: 0.5, destino: 'bem', carencia: 6, contemplada: true }
      ],
      plano: [{ id: 'pl1', cotaId: 'c2', mes: 1, embPct: 25, din: 4300, modo: 'parcela' }, { id: 'pl2', cotaId: 'c1', mes: 2, embPct: 30, din: 13800, modo: 'parcela' }]
    };
  }
  function vazio(nome) {
    const p = exemplo(); p.id = uid(); p.nome = nome || 'Meu perfil'; p.exemplo = false;
    Object.assign(p, { renda: 0, despesas: 0, outrasDividas: 0, reserva: 0, decimo: 0, cotas: [], plano: [] });
    return p;
  }
  function load() {
    try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.perfis && s.perfis[s.atual]) return s; } catch (e) { }
    const ex = exemplo(); return { perfis: { exemplo: ex }, atual: 'exemplo' };
  }
  let S = load();
  const P = () => S.perfis[S.atual];
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } }
  const refTaxa = p => (p.taxas.find(t => t.id === p.refId) || p.taxas[0]);
  const optsP = p => ({ indiceAA: p.indiceAA, ajustePP: ajusteAtual(p), alvo: p.alvo });
  function ajusteAtual(p) { const m = new Date().getMonth(); return (m === 10 || m === 11 || m === 0) ? (p.ajusteSazonal || 0) : 0; }

  // ---------- gráficos SVG ----------
  function lineChart(series, o) {
    o = o || {}; const W = 640, H = o.h || 220, L = 56, R = 12, T = 12, B = 28;
    const all = series.flatMap(s => s.pts.map(p => p[1])).filter(isFinite);
    let ymin = Math.min(0, ...all), ymax = Math.max(...all, 1); if (o.ymin != null) ymin = o.ymin; if (o.ymax != null) ymax = o.ymax;
    const xs = series[0].pts.map(p => p[0]), xmin = Math.min(...xs), xmax = Math.max(...xs);
    const X = x => L + (x - xmin) / ((xmax - xmin) || 1) * (W - L - R), Y = y => T + (1 - (y - ymin) / ((ymax - ymin) || 1)) * (H - T - B);
    let g = '';
    for (let i = 0; i <= 4; i++) { const v = ymin + (ymax - ymin) * i / 4; g += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="#22305a" stroke-dasharray="3 4"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end">${esc((o.yfmt || (x => x.toFixed(0)))(v))}</text>`; }
    if (ymin < 0 && ymax > 0) g += `<line x1="${L}" x2="${W - R}" y1="${Y(0)}" y2="${Y(0)}" stroke="#f87171" stroke-width="1.2"/>`;
    const step = Math.max(1, Math.ceil(xs.length / 8));
    xs.forEach((x, i) => { if (i % step === 0) g += `<text x="${X(x)}" y="${H - 8}" text-anchor="middle">${esc((o.xfmt || (v => v))(x))}</text>`; });
    series.forEach(s => {
      const d = s.pts.filter(p => isFinite(p[1])).map((p, i) => (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1)).join('');
      if (s.fill) g += `<path d="${d}L${X(xmax)},${Y(Math.max(ymin, 0))}L${X(xmin)},${Y(Math.max(ymin, 0))}Z" fill="${s.color}" opacity=".12"/>`;
      g += `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="2.4" stroke-linejoin="round" ${s.dash ? 'stroke-dasharray="6 5"' : ''}/>`;
    });
    (o.marks || []).forEach(m => g += `<circle cx="${X(m[0])}" cy="${Y(m[1])}" r="5" fill="${m[2] || '#fbbf24'}" stroke="#070b18" stroke-width="2"/>`);
    const leg = series.map(s => `<span class="chip" style="border-color:${s.color};color:${s.color}">${esc(s.name)}</span>`).join('');
    return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${esc(o.label || 'gráfico')}">${g}</svg><div>${leg}</div>`;
  }
  function cmpBars(items) {
    const mx = Math.max(...items.map(i => i.v).filter(isFinite), 1);
    return items.map(i => `<div class="cmp"><span class="n">${esc(i.n)}</span><div class="bar"><i style="width:${Math.max(1.5, Math.min(100, (Math.max(0, i.v) / mx) * 100))}%;background:${i.c}"></i></div><span class="v">${pct(i.v)}</span></div>`).join('');
  }

  // ---------- navegação ----------
  const TABS = [['inicio', '🏠', 'Início'], ['cotas', '📄', 'Cotas'], ['lance', '🎯', 'Lance'], ['bem', '⌂', 'Bem'], ['ranking', '🏆', 'Ranking'], ['fluxo', '📈', 'Fluxo'], ['dados', '⚙️', 'Dados']];
  let tab = (location.hash.match(/tab=(\w+)/) || [])[1] || 'inicio';
  let sel = { cota: null, emb: null, din: 0, modo: 'parcela', k: 3, vida: false, mes: 1 };
  function nav() {
    $('#tabs').innerHTML = TABS.map(t => `<button data-t="${t[0]}" class="${t[0] === tab ? 'on' : ''}">${t[1]} ${t[2]}</button>`).join('');
    $('#bnav').innerHTML = TABS.map(t => `<button data-t="${t[0]}" class="${t[0] === tab ? 'on' : ''}"><span>${t[1]}</span>${t[2]}</button>`).join('');
    document.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { tab = b.dataset.t; history.replaceState(null, '', '#tab=' + tab); render(); window.scrollTo(0, 0); });
    document.querySelectorAll('.pane').forEach(p => p.classList.toggle('on', p.id === 'p-' + tab));
    $('#perfilSel').innerHTML = Object.values(S.perfis).map(p => `<option value="${esc(p.id)}" ${p.id === S.atual ? 'selected' : ''}>${esc(p.nome)}</option>`).join('');
    $('#perfilSel').onchange = e => { S.atual = e.target.value; sel.cota = null; save(); render(); };
    $('#exBanner').style.display = P().exemplo ? '' : 'none';
  }

  // ---------- Início ----------
  function rInicio() {
    const p = P(), ref = refTaxa(p), rk = E.ranking(p.cotas, ref.taxa, optsP(p));
    const fl = E.fluxo(p, p.plano, 24), fl0 = E.fluxo(p, [], 24);
    const min = fl.reduce((a, b) => b.caixa < a.caixa ? b : a, fl[0] || { caixa: p.reserva, t: 0, mes: 0 });
    const parcelas = p.cotas.reduce((s, c) => s + E.posLance(c, 0, 0).p0, 0);
    const credito = p.cotas.reduce((s, c) => s + c.carta, 0);
    const best = rk[0];
    $('#p-inicio').innerHTML = `
      <div class="grid g4">
        <div class="card kpi"><span class="l">Crédito em cotas</span><span class="v">${brl(credito)}</span><span class="small">${p.cotas.length} cota(s)</span></div>
        <div class="card kpi"><span class="l">Parcelas / mês</span><span class="v">${brl(parcelas)}</span><span class="small">${p.renda ? pct(parcelas / p.renda * 100, 0) + ' da renda' : 'informe a renda'}</span></div>
        <div class="card kpi"><span class="l">Menor caixa (24m)</span><span class="v ${min.caixa < 0 ? 'bad' : 'good'}">${brl(min.caixa)}</span><span class="small">${fl.length ? MESES[min.mes] + ' · mês ' + min.t : ''} com o plano</span></div>
        <div class="card kpi"><span class="l">Referência</span><span class="v">${pct(ref.taxa)} a.m.</span><span class="small">${esc(ref.nome)}</span></div>
      </div>
      <div class="grid g2" style="margin-top:16px">
        <div class="card"><h3>Melhor cota para lance agora</h3>${best ? `
          <p style="margin:6px 0 10px"><b>${esc(best.cota.nome)}</b><br><span class="small">${esc(best.cota.adm)}</span></p>
          <div class="grid g3"><div class="kpi"><span class="l">Lance p/ ${pct(p.alvo * 100, 0)}</span><span class="v">${pct(best.lancePct, 1)}</span></div>
          <div class="kpi"><span class="l">Do bolso</span><span class="v">${brl(best.din)}</span></div>
          <div class="kpi"><span class="l">Custo</span><span class="v ${best.spread > 0 ? 'good' : 'bad'}">${pct(best.cet.nominal * 100)}</span></div></div>
          ${best.spread > 0 ? `<div class="verdict ok">✓ ${pct(best.spread)} a.m. mais barata que ${esc(ref.nome.toLowerCase())}.</div>` : `<div class="verdict no">✗ Nenhuma cota bate ${esc(ref.nome.toLowerCase())} hoje — prefira essa modalidade.</div>`}
          ${ajusteAtual(p) ? `<p class="small" style="margin-top:8px">⚠ Ajuste sazonal ativo (+${pct(ajusteAtual(p), 1)} p.p.): em nov–jan o 13º costuma elevar os lances vencedores.</p>` : ''}
          <p style="margin-top:12px"><button class="btn sm" data-go="lance" data-c="${esc(best.cota.id)}">Simular esta cota</button></p>` : '<p>Cadastre uma cota em <b>Cotas</b>.</p>'}
        </div>
        <div class="card"><h3>Caixa projetado</h3>
          ${fl.length ? lineChart([{ name: 'Com plano de lances', color: '#34d399', fill: true, pts: fl.map(r => [r.t, r.caixa]) }, { name: 'Sem lances', color: '#818cf8', dash: true, pts: fl0.map(r => [r.t, r.caixa]) }], { yfmt: v => (v / 1000).toFixed(0) + 'k', xfmt: t => MESES[(new Date().getMonth() + t) % 12], marks: [[min.t, min.caixa, '#fbbf24']], label: 'caixa projetado' }) : ''}
        </div>
      </div>`;
    document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { sel.cota = b.dataset.c; sel.emb = null; tab = b.dataset.go; render(); });
  }

  // ---------- Cotas ----------
  const CAMPOS = [['nome', 'Nome da cota', 'text'], ['adm', 'Administradora', 'text'], ['carta', 'Carta de crédito (R$)', 'number'], ['taxaAdm', 'Taxa de administração total (%)', 'number'], ['fundoReserva', 'Fundo de reserva (%)', 'number'], ['prazo', 'Prazo total (meses)', 'number'], ['pagas', 'Parcelas pagas', 'number'], ['embutidoMax', 'Lance embutido máximo (% da carta)', 'number'], ['h.min', 'Menor lance contemplado (%)', 'number'], ['h.media', 'Lance médio contemplado (%)', 'number'], ['h.max', 'Maior lance contemplado (%)', 'number'], ['sorteioPct', 'Chance de sorteio por assembleia (%)', 'number'], ['carencia', 'Meses até o crédito virar caixa', 'number']];
  function getF(c, k) { return k.startsWith('h.') ? c.hist[k.slice(2)] : c[k]; }
  function setF(c, k, v) { if (k.startsWith('h.')) c.hist[k.slice(2)] = v; else c[k] = v; }
  function rCotas() {
    const p = P();
    $('#p-cotas').innerHTML = `<div class="toolbar"><h2 style="margin:0">Cotas</h2><button class="btn sm" id="addCota">+ Nova cota</button></div>
      <p class="small">Plano Grátis: até 2 cotas. Na demo, todas as funções Pro estão liberadas.</p>
      <div class="grid g2">${p.cotas.map(c => {
        const s = E.posLance(c, 0, 0);
        return `<div class="card"><div class="toolbar"><div><b>${esc(c.nome)}</b> ${p.exemplo ? '<span class="tag-ex">EXEMPLO</span>' : ''}<br><span class="small">${esc(c.adm)} · ${c.tipo === 'imovel' ? 'Imóvel' : c.tipo === 'auto' ? 'Veículo' : 'Serviços'}${c.contemplada ? ' · contemplada' : ''}</span></div></div>
        <div class="grid g3" style="margin:12px 0"><div class="kpi"><span class="l">Carta</span><span class="v" style="font-size:19px">${brl(c.carta)}</span></div><div class="kpi"><span class="l">Parcela</span><span class="v" style="font-size:19px">${brl(s.p0)}</span></div><div class="kpi"><span class="l">Saldo</span><span class="v" style="font-size:19px">${brl(s.saldo)}</span></div></div>
        <span class="chip">Lances: ${pct(c.hist.min, 0)} · ${pct(c.hist.media, 0)} · ${pct(c.hist.max, 0)}</span><span class="chip">Embutido até ${pct(c.embutidoMax, 0)}</span><span class="chip">${c.pagas}/${c.prazo} pagas</span>
        <details style="margin-top:12px"><summary>Editar</summary>
          <label>Tipo</label><select data-c="${c.id}" data-k="tipo"><option value="imovel" ${c.tipo === 'imovel' ? 'selected' : ''}>Imóvel</option><option value="auto" ${c.tipo === 'auto' ? 'selected' : ''}>Veículo</option><option value="servico" ${c.tipo === 'servico' ? 'selected' : ''}>Serviços</option></select>
          <label>Uso do crédito</label><select data-c="${c.id}" data-k="destino"><option value="bem" ${c.destino === 'bem' ? 'selected' : ''}>Comprar o bem (não vira caixa)</option><option value="caixa" ${c.destino === 'caixa' ? 'selected' : ''}>Vira caixa (quitação/saque após carência)</option></select>
          <div class="row">${CAMPOS.map(f => `<div ${f[2] === 'text' ? 'style="grid-column:1/-1"' : ''}><label>${f[1]}</label><input type="${f[2]}" step="any" data-c="${c.id}" data-k="${f[0]}" value="${esc(getF(c, f[0]))}"></div>`).join('')}</div>
          <label><input type="checkbox" data-c="${c.id}" data-k="contemplada" ${c.contemplada ? 'checked' : ''} style="width:auto"> Já contemplada</label>
          <p><button class="btn ghost sm" data-del="${c.id}">Excluir cota</button></p>
        </details></div>`;
      }).join('') || '<div class="card"><p>Nenhuma cota ainda.</p></div>'}</div>`;
    $('#addCota').onclick = () => { p.cotas.push({ id: uid(), nome: 'Nova cota', adm: 'Administradora', tipo: 'imovel', carta: 100000, taxaAdm: 18, fundoReserva: 2, prazo: 180, pagas: 0, embutidoMax: 30, hist: { min: 20, media: 30, max: 40 }, sorteioPct: 0.5, destino: 'bem', carencia: 6 }); save(); render(); };
    document.querySelectorAll('#p-cotas [data-k]').forEach(i => i.onchange = () => {
      const c = p.cotas.find(x => x.id === i.dataset.c); const k = i.dataset.k;
      const v = i.type === 'checkbox' ? i.checked : i.type === 'number' ? parseFloat(i.value) || 0 : i.value; setF(c, k, v); save(); render();
    });
    document.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { if (confirm('Excluir esta cota?')) { p.cotas = p.cotas.filter(c => c.id !== b.dataset.del); p.plano = p.plano.filter(x => x.cotaId !== b.dataset.del); save(); render(); } });
  }

  // ---------- Simulador de lance ----------
  function rLance() {
    const p = P(); const cotas = p.cotas.filter(c => !c.contemplada);
    if (!cotas.length) { $('#p-lance').innerHTML = '<div class="card"><p>Cadastre uma cota não contemplada para simular.</p></div>'; return; }
    if (!cotas.find(c => c.id === sel.cota)) sel.cota = cotas[0].id;
    const c = cotas.find(x => x.id === sel.cota);
    if (sel.emb == null) sel.emb = c.embutidoMax;
    const aj = ajusteAtual(p), o = { indiceAA: p.indiceAA, modo: sel.modo, vida: sel.vida };
    const r = E.cetCota(c, sel.emb, sel.din, o);
    const pa = E.probAssembleia(c, r.lancePct, aj), pk = E.probEm(pa, sel.k);
    const ref = refTaxa(p);
    const itens = [{ n: 'Esta cota', v: r.nominal * 100, c: '#34d399' }].concat(p.taxas.map(t => ({ n: t.nome + ' (CET c/ IOF)', v: E.cetEmprestimo(t.taxa, Math.min(r.meses, 120)) * 100, c: t.taxa < r.nominal * 100 ? '#34d399' : (t.id === ref.id ? '#818cf8' : '#4b5a8a') })));
    const melhor = p.taxas.filter(t => E.cetEmprestimo(t.taxa, Math.min(r.meses, 120)) < r.nominal).sort((a, b) => a.taxa - b.taxa)[0];
    const curvaP = []; for (let x = 0; x <= Math.max(60, c.hist.max + 10); x += 1) curvaP.push([x, E.probAssembleia(c, x, aj) * 100]);
    const curvaC = []; for (let e = 0; e <= Math.max(c.embutidoMax, 0); e += 1) { const q = E.cetCota(c, e, sel.din, o); curvaC.push([e, q.nominal * 100]); }
    $('#p-lance').innerHTML = `<div class="grid g2">
      <div class="card"><h3>Simulador de lance</h3>
        <label>Cota</label><select id="lc">${cotas.map(x => `<option value="${x.id}" ${x.id === c.id ? 'selected' : ''}>${esc(x.nome)}</option>`).join('')}</select>
        <label>Lance embutido: <b>${pct(sel.emb, 0)}</b> da carta (${brl(r.emb)}) · máx. ${pct(c.embutidoMax, 0)}</label>
        <input type="range" id="le" min="0" max="${c.embutidoMax}" step="1" value="${sel.emb}" ${c.embutidoMax ? '' : 'disabled'}>
        <div class="row"><div><label>Lance em dinheiro (R$)</label><input type="number" id="ld" min="0" step="500" value="${sel.din}"></div>
        <div><label>Usar o lance para reduzir</label><select id="lm"><option value="parcela" ${sel.modo === 'parcela' ? 'selected' : ''}>Parcela</option><option value="prazo" ${sel.modo === 'prazo' ? 'selected' : ''}>Prazo</option></select></div></div>
        <div class="row"><div><label>Assembleias tentando</label><input type="number" id="lk" min="1" max="24" value="${sel.k}"></div>
        <div><label>Visão do custo</label><select id="lv"><option value="0" ${!sel.vida ? 'selected' : ''}>Daqui pra frente</option><option value="1" ${sel.vida ? 'selected' : ''}>Vida inteira da cota</option></select></div></div>
        <div class="grid g3" style="margin-top:16px">
          <div class="kpi"><span class="l">Lance total</span><span class="v">${pct(r.lancePct, 1)}</span><span class="small">${brl(r.lance)}</span></div>
          <div class="kpi"><span class="l">Chance/assembleia</span><span class="v ${pa >= .6 ? 'good' : pa >= .3 ? 'warn' : 'bad'}">${pct(pa * 100, 0)}</span><span class="small">${pct(pk * 100, 0)} em ${sel.k}</span></div>
          <div class="kpi"><span class="l">Você recebe</span><span class="v">${brl(r.cartaLiq)}</span><span class="small">paga ${brl(r.din)} agora</span></div>
          <div class="kpi"><span class="l">Nova parcela</span><span class="v">${brl(r.parcela)}</span><span class="small">${r.meses} meses</span></div>
          <div class="kpi"><span class="l">Custo real</span><span class="v">${pct(r.real * 100)}</span><span class="small">a.m. sem correção</span></div>
          <div class="kpi"><span class="l">Custo nominal</span><span class="v ${r.nominal * 100 < ref.taxa ? 'good' : 'bad'}">${pct(r.nominal * 100)}</span><span class="small">${pct(E.anual(r.nominal) * 100, 1)} a.a.</span></div>
        </div>
        ${aj ? `<p class="small">Ajuste sazonal de +${pct(aj, 1)} p.p. aplicado ao histórico (nov–jan, efeito 13º).</p>` : ''}
        ${melhor ? `<div class="verdict no">✗ Com esse lance a cota fica mais cara que <b>${esc(melhor.nome.toLowerCase())}</b> (${pct(melhor.taxa)} a.m.). Se precisa de dinheiro, prefira essa modalidade ou reduza o lance em dinheiro.</div>` : `<div class="verdict ok">✓ Mais barata que todas as modalidades de referência. ${pa < .3 ? 'Mas a chance é baixa: aumente o lance ou espere mais assembleias.' : ''}</div>`}
        <div class="row" style="margin-top:12px;align-items:end"><div><label>Ofertar em quantos meses?</label><input type="number" id="lpm" min="1" max="36" value="${sel.mes}"></div><button class="btn sm" id="addPlano">+ Adicionar ao plano</button></div>
      </div>
      <div class="grid">
        <div class="card"><h3>Custo da cota vs. empréstimos</h3><p class="small">CET mensal; empréstimos com IOF financiado em ${Math.min(r.meses, 120)} meses.</p>${cmpBars(itens)}</div>
        <div class="card"><h3>Chance por assembleia × lance (% da carta)</h3>${lineChart([{ name: 'Chance %', color: '#818cf8', fill: true, pts: curvaP }], { ymin: 0, ymax: 100, yfmt: v => v.toFixed(0) + '%', xfmt: x => x + '%', marks: [[Math.min(r.lancePct, curvaP[curvaP.length - 1][0]), pa * 100]], label: 'chance' })}</div>
        ${c.embutidoMax ? `<div class="card"><h3>Custo nominal × lance embutido</h3>${lineChart([{ name: 'Custo % a.m.', color: '#34d399', pts: curvaC }, { name: ref.nome, color: '#f87171', dash: true, pts: curvaC.map(q => [q[0], ref.taxa]) }], { ymin: 0, yfmt: v => v.toFixed(1) + '%', xfmt: x => x + '%', marks: [[sel.emb, r.nominal * 100]], label: 'custo' })}</div>` : ''}
      </div></div>`;
    $('#lc').onchange = e => { sel.cota = e.target.value; sel.emb = null; render(); };
    $('#le').oninput = e => { sel.emb = +e.target.value; render(); };
    $('#ld').onchange = e => { sel.din = Math.max(0, +e.target.value || 0); render(); };
    $('#lm').onchange = e => { sel.modo = e.target.value; render(); };
    $('#lk').onchange = e => { sel.k = Math.max(1, +e.target.value || 1); render(); };
    $('#lv').onchange = e => { sel.vida = e.target.value === '1'; render(); };
    $('#lpm').onchange = e => { sel.mes = Math.max(1, +e.target.value || 1); };
    $('#addPlano').onclick = () => { p.plano.push({ id: uid(), cotaId: c.id, mes: sel.mes, embPct: sel.emb, din: sel.din, modo: sel.modo }); save(); tab = 'fluxo'; render(); };
  }

  // ---------- Ranking ----------
  function rRanking() {
    const p = P(), ref = refTaxa(p), rk = E.ranking(p.cotas, ref.taxa, optsP(p));
    $('#p-ranking').innerHTML = `<div class="card"><div class="toolbar"><h3 style="margin:0">Ranking de cotas</h3><span class="small">Lance mínimo para a chance-alvo, embutido primeiro</span></div>
      <div class="row"><div><label>Chance-alvo por assembleia: <b>${pct(p.alvo * 100, 0)}</b></label><input type="range" id="ra" min="30" max="95" step="5" value="${p.alvo * 100}"></div>
      <div><label>Comparar com</label><select id="rr">${p.taxas.map(t => `<option value="${t.id}" ${t.id === p.refId ? 'selected' : ''}>${esc(t.nome)} · ${pct(t.taxa)}</option>`).join('')}</select></div></div>
      <div class="list" style="margin-top:10px">${rk.map((x, i) => `<div class="it"><div style="display:flex;gap:12px;align-items:center;min-width:0"><span class="rank-n">${i + 1}</span><div style="min-width:0"><b>${esc(x.cota.nome)}</b><br>
        <span class="small">Lance ${isFinite(x.lancePct) ? pct(x.lancePct, 1) : 'inviável'} · embutido ${pct(x.embPct, 0)} · do bolso ${brl(x.din)} · chance ${pct(x.prob * 100, 0)}</span></div></div>
        <div style="text-align:right;white-space:nowrap"><b class="${x.spread > 0 ? 'good' : 'bad'}">${pct(x.cet.nominal * 100)}</b><br><span class="small">${x.spread > 0 ? 'vale o lance' : 'prefira ' + esc(ref.nome.toLowerCase())}</span></div></div>`).join('') || '<p>Sem cotas abertas.</p>'}</div></div>
      <p class="small">Ordem: maior economia contra a referência; empate, menos dinheiro do bolso. Parcerias comerciais nunca alteram esta ordem.</p>`;
    $('#ra').onchange = e => { p.alvo = +e.target.value / 100; save(); render(); };
    $('#rr').onchange = e => { p.refId = e.target.value; save(); render(); };
  }

  // ---------- Fluxo ----------
  const PF = [['renda', 'Renda líquida mensal (R$)'], ['despesas', 'Custo de vida mensal (R$)'], ['outrasDividas', 'Outras dívidas por mês (R$)'], ['reserva', 'Reserva hoje (R$)'], ['rendimentoAM', 'Rendimento da reserva (% a.m.)'], ['decimo', '13º líquido em dezembro (R$)']];
  function rFluxo() {
    const p = P(), fl = E.fluxo(p, p.plano, 36), fl0 = E.fluxo(p, [], 36);
    const min = fl.reduce((a, b) => b.caixa < a.caixa ? b : a, fl[0]), min0 = fl0.reduce((a, b) => b.caixa < a.caixa ? b : a, fl0[0]);
    const nm = t => MESES[(new Date().getMonth() + t) % 12];
    $('#p-fluxo').innerHTML = `<div class="grid g2">
      <div class="card"><h3>Seu orçamento</h3><div class="row">${PF.map(f => `<div><label>${f[1]}</label><input type="number" step="any" data-pf="${f[0]}" value="${p[f[0]] || 0}"></div>`).join('')}</div></div>
      <div class="card"><h3>Plano de lances</h3><div class="list">${p.plano.map(x => { const c = p.cotas.find(q => q.id === x.cotaId); return c ? `<div class="it"><div><b>${esc(c.nome)}</b><br><span class="small">mês ${x.mes} (${nm(x.mes)}) · embutido ${pct(x.embPct, 0)} · dinheiro ${brl(x.din)}</span></div><button class="btn ghost sm" data-rm="${x.id}">Remover</button></div>` : ''; }).join('') || '<p class="small">Nenhum lance planejado. Use o Simulador para adicionar.</p>'}</div></div></div>
      <div class="card" style="margin-top:16px"><div class="toolbar"><h3 style="margin:0">Caixa em 36 meses</h3><span class="small">Menor saldo: <b class="${min.caixa < 0 ? 'bad' : 'good'}">${brl(min.caixa)}</b> com plano · ${brl(min0.caixa)} sem lances</span></div>
      ${lineChart([{ name: 'Com plano', color: '#34d399', fill: true, pts: fl.map(r => [r.t, r.caixa]) }, { name: 'Sem lances', color: '#818cf8', dash: true, pts: fl0.map(r => [r.t, r.caixa]) }], { h: 240, yfmt: v => (v / 1000).toFixed(0) + 'k', xfmt: nm, marks: [[min.t, min.caixa]], label: 'fluxo de caixa' })}
      <details><summary>Tabela mês a mês</summary><div class="tscroll" style="margin-top:10px"><table><thead><tr><th>Mês</th><th>Entradas</th><th>Saídas</th><th>Rend./juros</th><th>Caixa</th><th>Eventos</th></tr></thead><tbody>
      ${fl.map(r => `<tr><td>${r.t} · ${MESES[r.mes]}</td><td>${brl(r.ent)}</td><td>${brl(r.sai)}</td><td>${brl(r.rend)}</td><td class="${r.caixa < 0 ? 'bad' : ''}">${brl(r.caixa)}</td><td class="small">${esc(r.eventos.join(', '))}</td></tr>`).join('')}</tbody></table></div></details>
      <p class="small">Saldo negativo é tratado como cheque especial (8% a.m.). Crédito de cota com destino "caixa" entra após a carência informada.</p></div>`;
    document.querySelectorAll('[data-pf]').forEach(i => i.onchange = () => { p[i.dataset.pf] = parseFloat(i.value) || 0; save(); render(); });
    document.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { p.plano = p.plano.filter(x => x.id !== b.dataset.rm); save(); render(); });
  }

  // ---------- Dados / perfis ----------
  function rDados() {
    const p = P();
    $('#p-dados').innerHTML = `<div class="grid g2">
      <div class="card"><h3>Perfis neste navegador</h3><p class="small">Cada pessoa pode ter seu perfil. Nada sai deste aparelho.</p>
        <label>Nome do perfil atual</label><input id="pn" value="${esc(p.nome)}">
        <div class="cta"><button class="btn sm" id="pNovo">+ Novo perfil vazio</button><button class="btn ghost sm" id="pDup">Duplicar</button><button class="btn ghost sm" id="pDel">Excluir perfil</button><button class="btn ghost sm" id="pEx">Restaurar exemplo</button></div>
        <h3>Backup</h3><div class="cta"><button class="btn ghost sm" id="exp">Exportar perfil (.json)</button><label class="btn ghost sm" style="margin:0">Importar<input type="file" id="imp" accept="application/json" style="display:none"></label><button class="btn ghost sm" id="txt">Resumo p/ IA (.txt)</button></div></div>
      <div class="card"><h3>Taxas de referência (% a.m.)</h3><p class="small">Médias do Banco Central, pessoa física, set/2026. Troque pela oferta real do seu banco.</p>
        <div class="row">${p.taxas.map((t, i) => `<div><label>${esc(t.nome)}</label><input type="number" step="0.01" data-tx="${i}" value="${t.taxa}"></div>`).join('')}</div>
        <div class="row"><div><label>Correção das parcelas (IPCA/INCC % a.a.)</label><input type="number" step="0.1" id="idx" value="${p.indiceAA}"></div><div><label>Ajuste sazonal nov–jan (p.p.)</label><input type="number" step="0.5" id="saz" value="${p.ajusteSazonal}"></div></div>
        <p class="small">Fonte: <a href="https://www.bcb.gov.br/estatisticas/reporttxjuros/" target="_blank" rel="noopener">BCB — taxas de juros por modalidade</a>.</p></div></div>`;
    $('#pn').onchange = e => { p.nome = e.target.value || 'Perfil'; save(); render(); };
    $('#pNovo').onclick = () => { const n = vazio(prompt('Nome do perfil', 'Meu perfil') || 'Meu perfil'); S.perfis[n.id] = n; S.atual = n.id; save(); render(); };
    $('#pDup').onclick = () => { const n = JSON.parse(JSON.stringify(p)); n.id = uid(); n.nome = p.nome + ' (cópia)'; n.exemplo = false; S.perfis[n.id] = n; S.atual = n.id; save(); render(); };
    $('#pDel').onclick = () => { if (Object.keys(S.perfis).length < 2) return alert('Mantenha ao menos um perfil.'); if (confirm('Excluir o perfil "' + p.nome + '"?')) { delete S.perfis[p.id]; S.atual = Object.keys(S.perfis)[0]; save(); render(); } };
    $('#pEx').onclick = () => { S.perfis.exemplo = exemplo(); S.atual = 'exemplo'; save(); render(); };
    $('#exp').onclick = () => dl(p.nome.replace(/\W+/g, '_') + '.lancerta.json', JSON.stringify(p, null, 2), 'application/json');
    $('#txt').onclick = () => dl('resumo-lancerta.txt', resumo(p), 'text/plain');
    $('#imp').onchange = e => { const f = e.target.files[0]; if (!f) return; f.text().then(t => { try { const n = JSON.parse(t); if (!n.cotas) throw 0; n.id = uid(); n.exemplo = false; S.perfis[n.id] = n; S.atual = n.id; save(); render(); } catch (x) { alert('Arquivo inválido.'); } }); };
    document.querySelectorAll('[data-tx]').forEach(i => i.onchange = () => { p.taxas[+i.dataset.tx].taxa = parseFloat(i.value) || 0; save(); render(); });
    $('#idx').onchange = e => { p.indiceAA = parseFloat(e.target.value) || 0; save(); render(); };
    $('#saz').onchange = e => { p.ajusteSazonal = parseFloat(e.target.value) || 0; save(); render(); };
  }
  function dl(name, data, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
  function resumo(p) {
    const ref = refTaxa(p), rk = E.ranking(p.cotas, ref.taxa, optsP(p));
    return ['RESUMO LANCERTA — ' + p.nome + (p.exemplo ? ' (DADOS FICTÍCIOS)' : ''), 'Gerado em ' + new Date().toLocaleString('pt-BR'), '',
      'Renda ' + brl(p.renda) + ' · custo de vida ' + brl(p.despesas) + ' · reserva ' + brl(p.reserva), 'Referência: ' + ref.nome + ' ' + pct(ref.taxa) + ' a.m.', '', 'RANKING DE COTAS (chance-alvo ' + pct(p.alvo * 100, 0) + '):',
      ...rk.map((x, i) => `${i + 1}. ${x.cota.nome} — carta ${brl(x.cota.carta)}, lance ${pct(x.lancePct, 1)} (embutido ${pct(x.embPct, 0)}, dinheiro ${brl(x.din)}), custo ${pct(x.cet.nominal * 100)} a.m. → ${x.spread > 0 ? 'vale o lance' : 'prefira ' + ref.nome}`),
      '', 'Pergunta sugerida para a IA: "Com base nesses números, qual sequência de lances minimiza meu custo de crédito sem deixar o caixa negativo?"'].join('\n');
  }


  function rBem() {
    const p = P(), E = window.LancertaEngine;
    if (!p.cotas.length) { $('#p-bem').innerHTML = '<div class="card"><p>Cadastre uma cota em <b>Cotas</b> para simular a troca do bem de referência.</p></div>'; return; }
    if (!sel.cota || !p.cotas.find(c => c.id === sel.cota)) sel.cota = p.cotas[0].id;
    const c = p.cotas.find(x => x.id === sel.cota);
    const fat = E.bemFator(c), fr = E.bemFrac(c);
    if (sel.bemNovo == null) sel.bemNovo = c.carta;
    if (sel.bemMetodo == null) sel.bemMetodo = 'perc';
    if (sel.bemTravado == null) sel.bemTravado = !!c.contemplada;
    const C1 = Number(sel.bemNovo) || c.carta;
    const A = E.simBem(Object.assign({}, c, { contemplada: true }), C1, true, sel.bemMetodo);
    const B = E.simBem(Object.assign({}, c, { contemplada: c.contemplada }), C1, false, sel.bemMetodo);
    const sim = (c.contemplada && sel.bemTravado) ? A : B;
    const ref = refTaxa(p);
    const cetRef = E.cetEmprestimo(ref.taxa, Math.max(sim.r, 12));
    const cons = (p.taxas.find(t => t.id === 'cons_serv') || p.taxas.find(t => t.id === 'cons_tot') || ref);
    const pes = (p.taxas.find(t => t.id === 'pessoal') || ref);
    const imob = (p.taxas.find(t => t.id === 'imob') || ref);
    const cetCons = E.cetEmprestimo(cons.taxa, 96), cetPes = E.cetEmprestimo(pes.taxa, 24), cetImob = E.cetEmprestimo(imob.taxa, 240);
    function verd(s) {
      if (s.locked && s.dC > 1) return { k: 'no', t: 'Não faz sentido. A cota já contemplada tem o crédito travado na assembleia (Lei 11.795, art. 24). Aumentar o bem, se a administradora aceitar, só aumenta a parcela — a carta permanece ' + brl(s.carta) + '.' };
      if (s.locked && s.dC < -1) return { k: 'no', t: 'O crédito do contemplado em regra não cai com a troca do bem. Confirme com a administradora: o manual do BB veda troca em cota contemplada.' };
      if (s.dC > 1) {
        if (isFinite(s.cet) && s.cet < cetCons) return { k: 'ok', t: 'Faz sentido aumentar se você precisa da carta maior (por exemplo, para comprar ou abater um imóvel) e o caixa aguenta a parcela de ' + brl(s.p1) + ' (mais ' + brl(s.dParcela) + ' por mês). O CET de ' + pct(s.cet * 100) + ' a.m. fica abaixo do consignado de referência.' };
        return { k: 'no', t: 'A carta maior ajuda a cobrir um bem mais caro, mas o CET de ' + pct(s.cet * 100) + ' a.m. não é melhor que o consignado. Só aumente se for usar a carta no imóvel e o mês aguentar mais ' + brl(s.dParcela) + '.' };
      }
      if (s.dC < -1) return { k: 'ok', t: 'Reduzir o bem alivia a parcela em ' + brl(-s.dParcela) + ' por mês. Só vale se você não precisa da carta cheia. Se o novo bem for menor do que já foi pago, em geral não é possível ofertar lance.' };
      return { k: 'ok', t: 'O bem simulado é o atual: nada muda.' };
    }
    const vv = verd(sim), vA = verd(A), vB = verd(B);
    const pcts = [-0.3, -0.15, 0, 0.15, 0.3, 0.5, 1];
    const faixas = pcts.map(x => ({ x, C1: c.carta * (1 + x), s: E.simBem(c, c.carta * (1 + x), sel.bemTravado, sel.bemMetodo) }));
    const flPts0 = [], flPts1 = []; let a = 0, b = 0;
    for (let t = 1; t <= sim.r; t++) { a += sim.p0; b += sim.p1; flPts0.push([t, a]); flPts1.push([t, b]); }
    const card = (title, s, v) => `<div class="card"><h3>${title}</h3>
      <div class="grid g3" style="margin:10px 0">
        <div class="kpi"><span class="l">Nova carta</span><span class="v">${brl(s.carta)}</span><span class="small">${s.locked ? 'travada na contemplação' : (s.dC >= 0 ? '+' : '') + brl(s.dC)}</span></div>
        <div class="kpi"><span class="l">Novo saldo</span><span class="v">${brl(s.S1)}</span><span class="small">antes ${brl(s.S0)}</span></div>
        <div class="kpi"><span class="l">Nova parcela</span><span class="v ${s.dParcela > 0 ? 'bad' : 'good'}">${brl(s.p1)}</span><span class="small">${s.dParcela >= 0 ? '+' : ''}${brl(s.dParcela)} / mês</span></div>
      </div>
      <div class="kpi" style="margin-bottom:8px"><span class="l">CET-equivalente</span><span class="v ${isFinite(s.cet) && s.cet < cetCons ? 'good' : 'bad'}">${pct(s.cet * 100)} a.m.</span><span class="small">carta contra as ${s.r} parcelas restantes</span></div>
      <div class="verdict ${v.k}">${v.k === 'ok' ? '✓' : '✗'} ${esc(v.t)}</div></div>`;
    $('#p-bem').innerHTML = `
      <div class="toolbar"><h2 style="margin:0">Bem de referência</h2><span class="tag-ex">SIMULAÇÃO</span></div>
      <p class="small" style="margin:6px 0 14px">Troca do bem da cota: nova carta, novo saldo, nova parcela, CET e impacto no mês. A conta é uma hipótese documentada no final desta página — confirme o recálculo na administradora.</p>
      <div class="card">
        <div class="row3">
          <label>Cota<select id="bemCota">${p.cotas.map(x => `<option value="${esc(x.id)}" ${x.id === c.id ? 'selected' : ''}>${esc(x.nome)}</option>`).join('')}</select></label>
          <label>Novo bem (R$)<input id="bemNovo" type="number" min="0" step="1000" value="${C1}"></label>
          <label>Como recalcular o saldo<select id="bemMetodo">
            <option value="perc" ${sel.bemMetodo === 'perc' ? 'selected' : ''}>Pelo % ainda a pagar (padrão)</option>
            <option value="saldo" ${sel.bemMetodo === 'saldo' ? 'selected' : ''}>Somar a diferença ao saldo atual</option>
          </select></label>
        </div>
        <label class="small" style="display:flex;gap:8px;align-items:center;margin-top:10px"><input type="checkbox" id="bemTravado" ${sel.bemTravado ? 'checked' : ''}> Crédito travado na contemplação (Lei 11.795, art. 24)</label>
        <p class="small" style="margin:8px 0 0">Bem atual ${brl(c.carta)} · ${c.pagas || 0} pagas, ${fr.r} restantes de ${fr.n} · taxa adm ${pct(c.taxaAdm, 1)} + fundo ${pct(c.fundoReserva || 0, 1)} · fração a pagar ${pct(fr.f * 100, 1)}${c.contemplada ? ' · contemplada' : ''}${p.exemplo ? ' · dados de exemplo' : ''}</p>
      </div>
      ${c.contemplada ? `<div class="grid g2" style="margin-top:16px">${card('Se o crédito acompanhou o bem', B, vB)}${card('Se o crédito ficou travado na contemplação', A, vA)}</div>` : `<div style="margin-top:16px">${card('Resultado da troca', sim, vv)}</div>`}
      <div class="card" style="margin-top:16px"><h3>Impacto no fluxo (parcelas acumuladas)</h3>
        <p class="small">A parcela passa de ${brl(sim.p0)} para ${brl(sim.p1)} (${sim.dParcela >= 0 ? '+' : ''}${brl(sim.dParcela)}/mês) nos ${sim.r} meses restantes. Total ainda a pagar: ${brl(sim.pag)}.</p>
        ${lineChart([{ name: 'Parcela atual', color: '#818cf8', dash: true, pts: flPts0 }, { name: 'Parcela simulada', color: '#34d399', fill: true, pts: flPts1 }], { label: 'Parcelas acumuladas', yfmt: v => brl(v).replace('R$\xa0','R$ ') })}
      </div>
      <div class="card" style="margin-top:16px"><h3>CET contra as taxas do Banco Central</h3>
        ${cmpBars([
          { n: 'Esta simulação', v: isFinite(sim.cet) ? sim.cet * 100 : 0, c: '#34d399' },
          { n: cons.nome, v: cetCons * 100, c: '#38bdf8' },
          { n: pes.nome, v: cetPes * 100, c: '#fbbf24' },
          { n: imob.nome, v: cetImob * 100, c: '#818cf8' }
        ])}
      </div>
      <div class="card" style="margin-top:16px"><h3>Quando faz sentido aumentar — e quando não</h3>
        <div class="tscroll"><table><thead><tr><th>Variação</th><th>Novo bem</th><th>Carta</th><th>Parcela</th><th>Δ mês</th><th>CET a.m.</th><th>Veredito</th></tr></thead><tbody>
          ${faixas.map(x => { const v = verd(x.s); return `<tr><td>${x.x === 0 ? 'Atual' : ((x.x > 0 ? '+' : '') + pct(x.x * 100, 0))}</td><td>${brl(x.C1)}</td><td>${brl(x.s.carta)}</td><td>${brl(x.s.p1)}</td><td>${x.s.dParcela >= 0 ? '+' : ''}${brl(x.s.dParcela)}</td><td>${pct(x.s.cet * 100)}</td><td>${v.k === 'ok' ? 'Faz sentido' : 'Cuidado'}</td></tr>`; }).join('')}
        </tbody></table></div>
        <p class="small" style="margin-top:8px">Aumentar vale quando a carta maior é usada no bem e o CET do crédito extra fica abaixo do consignado, com caixa para a parcela nova. Não vale aumentar depois da contemplação se o crédito ficou travado. Reduzir alivia o mês, mas encolhe o crédito.</p>
      </div>
      <details class="card" style="margin-top:16px"><summary><b>Regra usada (norma e hipótese)</b></summary>
        <p class="small">A Lei 11.795/2008 não descreve a conta da troca voluntária. O art. 27, § 1º, expressa obrigações em percentual do bem referenciado. O art. 24 fixa o crédito do contemplado no valor do bem na assembleia de contemplação. A Resolução BCB 285/2023, art. 30 (redação da Resolução BCB 362/2023), regula a substituição do bem do grupo aprovada em assembleia extraordinária: para não contemplados, o saldo do fundo comum e demais obrigações (taxa de administração e fundo de reserva) é recalculado pelo percentual já amortizado; para contemplados, as prestações não mudam na hora. A Circular BCB 3.432/2009, art. 24, foi substituída por essa Resolução. Manuais de administradoras (ex.: BB Consórcios, item 5) costumam admitir troca só em cota não contemplada, no mesmo segmento e na faixa de crédito do grupo, com o consorciado em dia.</p>
        <p class="small"><b>Hipótese deste simulador</b> (não é a conta oficial da administradora): fator = 1 + taxa de administração + fundo de reserva; fração a pagar = restantes ÷ prazo; novo saldo (padrão) = bem novo × fator × fração a pagar; alternativa = saldo atual + (bem novo − bem atual) × fator × fração; nova parcela = novo saldo ÷ restantes. Confirme no contrato e no app.</p>
      </details>`;
    $('#bemCota').onchange = e => { sel.cota = e.target.value; sel.bemNovo = null; sel.bemTravado = null; render(); };
    $('#bemNovo').onchange = e => { sel.bemNovo = Number(e.target.value); render(); };
    $('#bemMetodo').onchange = e => { sel.bemMetodo = e.target.value; render(); };
    $('#bemTravado').onchange = e => { sel.bemTravado = e.target.checked; render(); };
  }

    function render() { nav(); ({ inicio: rInicio, cotas: rCotas, lance: rLance, bem: rBem, ranking: rRanking, fluxo: rFluxo, dados: rDados }[tab] || rInicio)(); }
  render();
})();
