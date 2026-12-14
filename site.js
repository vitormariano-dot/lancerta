(function () {
  'use strict';
  const C = window.Core, $ = s => document.querySelector(s), $$ = s => Array.from(document.querySelectorAll(s));
  const brl = v => isFinite(v) ? v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }) : '—';
  const pc = (v, d) => isFinite(v) ? v.toLocaleString('pt-BR', { minimumFractionDigits: d == null ? 0 : d, maximumFractionDigits: d == null ? 0 : d }) + '%' : '—';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const ym = s => { const [y, m] = s.split('-'); return MES[+m - 1] + '/' + y; };

  // ---------- navegação (cada aba é uma página; links reais, com troca instantânea quando o painel já está na página) ----------
  const ROUTES = window.ROUTES || {};
  const hashAlvo = location.hash.slice(1);
  if (hashAlvo && ROUTES[hashAlvo] && !document.getElementById(hashAlvo)) location.replace(ROUTES[hashAlvo]);   // links antigos (#simulador etc.)
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-go]'); if (!a) return;
    if (document.getElementById(a.dataset.go) && document.getElementById(a.dataset.go).classList.contains('pane')) { e.preventDefault(); window.scrollTo(0, 0); }
  });
  const abAtiva = $('#tabs a.on'); if (abAtiva && abAtiva.scrollIntoView) abAtiva.scrollIntoView({ block: 'nearest', inline: 'center' });

  const getJ = u => fetch(u).then(r => r.json());
  const QUER = (document.body.dataset.load || '').split(/\s+/).filter(Boolean);
  Promise.all([getJ('/dados/taxas.json'), getJ('/dados/pesquisa.json'),
    QUER.includes('adm') ? getJ('/dados/administradoras.json') : null, QUER.includes('graficos') ? getJ('/dados/graficos.json').catch(() => null) : null])
    .then(([T, P, A, G]) => { init(T, P, G); if (A) admLista(A); }).catch(e => console.warn('dados', e));

  function init(T, P, G) {
    const S = T.series, X = T.extras.consorcio, casos = C.casos(T), I = P.imovel, Ca = P.carro, M = P.mercado;
    const econIm = I.fin_total - I.cons_total, econCa = Ca.fin_total - Ca.cons_total;
    const txt = t => t.replace(/(\d+)\.(\d+)%/g, '$1,$2%').replace(/ \(.*\)/, '');
    const K = {
      claim_im: pc(I.claim), claim_ca: pc(Ca.claim), cotas: (M.cotas_ativas / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 2 }), nadm: String(M.administradoras),
      inad: pc(X.inadimplencia, 2), im_valor: brl(I.valor), im_prazo: String(I.prazo), im_fin: brl(I.fin_total), im_fin_taxa: txt(I.fin_taxa), im_vezes: (I.fin_total / I.valor).toLocaleString('pt-BR', { maximumFractionDigits: 1 }),
      im_cons: brl(I.cons_total), im_adm: txt(I.cons_taxa.split('+')[0].replace('adm ', '')).trim(), im_econ_rs: brl(econIm), im_econ: pc(I.econ_nominal, 1), im_real: pc(I.econ_real),
      ca_valor: brl(Ca.valor), ca_cons: brl(Ca.cons_total), ca_fin: brl(Ca.fin_total), ca_econ: pc(Ca.econ_nominal, 1), ca_real: pc(Ca.econ_real),
      pct_lance: pc(M.pct_contemplacoes_lance), exclusao: pc(M.exclusao_pct, 1), tx_min: pc(M.tx_imoveis_min.tx, 1) + ' — ' + M.tx_imoveis_min.adm, tx_max: pc(M.tx_imoveis_max.tx, 1) + ' — ' + M.tx_imoveis_max.adm,
      tx_dif: 'R$ ' + Math.round((M.tx_imoveis_max.tx - M.tx_imoveis_min.tx) / 100 * I.valor / 1000) + ' mil',
      ipca: pc(S.ipca12.valor, 2), cdi: pc(S.cdi.valor, 2), atualizado: new Date(T.atualizado + 'T12:00').toLocaleDateString('pt-BR'),
      pct_plano: pc(399 / econIm * 100, 1), pct_plano_auto: pc(399 / econCa * 100, 1),
      adm_tab: Object.values(X.segmentos).map(s => s.nome + ' ' + pc(s.taxaAdm, 2)).join(' · ')
    };
    $$('[data-k]').forEach(el => { if (K[el.dataset.k] != null) el.textContent = K[el.dataset.k]; });
    comparar(T, casos); tabela(T); simulador(T); lance(); lanceOtimo(); if (G) { graficos(G); window.addEventListener('lancerta:redraw', () => { graficos(G); window.dispatchEvent(new Event('lancerta:redraw2')); }); }
  }
  function admLista(A) {
    if (!$('#admTab')) return;
    const norm = x => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const draw = q => {
      const n = norm(q || ''), L = A.lista.filter(a => !n || norm(a.n).includes(n) || a.c.includes(n.replace(/\D/g, '') || '@'));
      $('#admTab').innerHTML = L.map(a => `<tr><td>${esc(a.n)}</td><td>${esc(a.c)}</td><td>${esc(a.uf)}</td><td>${a.cotas.toLocaleString('pt-BR')}</td><td>${a.tx != null ? pc(a.tx, 2) : '—'}</td><td>${a.s ? `<a href="https://${esc(a.s.replace(/^https?:\/\//, ''))}" target="_blank" rel="noopener nofollow">${esc(a.s)}</a>` : '—'}</td></tr>`).join('') || '<tr><td colspan="6"><b class="red">Não encontrada na lista do Banco Central.</b> Se ela diz que é administradora de consórcio, não feche negócio.</td></tr>';
    };
    $('#admBusca').addEventListener('input', e => draw(e.target.value)); draw('');
  }

  // ---------- comparações ----------
  function comparar(T, casos) {
    if (!$('#cmpOut')) return;
    const K = window.Charts;
    const linhas = c => [{ nome: 'Consórcio', nota: `taxa adm. ${pc(c.taxaAdm, 2)} + 2% fundo, ${c.prazo} meses`, total: c.cons.total, parcela: c.cons.parcela, cons: true }]
      .concat(c.alts.map(a => ({ nome: a.nome, nota: a.nota, total: a.r.total, parcela: a.r.parcela, econ: a.econ })))
      .concat([{ nome: 'Juntar investindo no CDI', nota: `mesma parcela do consórcio, ${c.inv.meses} meses até juntar`, total: c.inv.total, parcela: c.inv.parcela, inv: true }]);
    const cor = r => r.cons ? 'var(--g)' : r.inv ? 'var(--v)' : 'var(--r)';
    $('#cmpOut').innerHTML = casos.map(c => {
      const rows = linhas(c), mx = Math.max(...rows.map(r => r.total));
      return `<div class="card cmp-card"><div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;align-items:center"><h3>${esc(c.nome)}: ${brl(c.valor)}</h3><span class="pill y">carta média no Brasil</span></div>
      <div class="linha cons" style="margin-top:10px"><div style="flex:1"><b class="grn">Consórcio</b><br><span style="color:var(--mut);font-size:12.5px">${esc(rows[0].nota)}</span><div class="meter"><i style="width:${(rows[0].total / mx * 100).toFixed(1)}%;background:var(--g)"></i></div></div><div style="text-align:right"><b>${brl(rows[0].total)}</b><br><span style="color:var(--mut);font-size:12.5px">${brl(rows[0].parcela)}/mês</span></div></div>
      ${rows.slice(1).map(r => `<div class="linha"><div style="flex:1"><b>${esc(r.nome)}</b><br><span style="color:var(--mut);font-size:12.5px">${esc(r.nota)}</span><div class="meter"><i style="width:${(r.total / mx * 100).toFixed(1)}%;background:${cor(r)}"></i></div></div>
        <div style="text-align:right"><b>${brl(r.total)}</b><br>${r.inv ? `<span class="pill r">${pc((r.total / c.cons.total - 1) * 100)} mais caro que investir</span>` : (r.econ > 0 ? `<span class="pill g">consórcio ${pc(r.econ * 100)} mais barato</span>` : `<span class="pill r">consórcio ${pc(-r.econ * 100)} mais caro</span>`)}</div></div>`).join('')}
      <p class="note">Investir sai mais barato porque o seu dinheiro rende juros a seu favor — mas você só compra depois de ${c.inv.meses} meses (~${(c.inv.meses / 12).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} anos). No consórcio você pode ser contemplado já no primeiro mês, por sorteio ou lance.</p></div>`;
    }).join('');
    if ($('#cmpSeg') && K) {
      const draw = i => {
        $$('#cmpSeg button').forEach((b, k) => b.classList.toggle('on', k === i));
        const c = casos[i];
        K.hbars($('#cmpChart'), linhas(c).map(r => ({ name: r.nome, sub: r.nota, value: r.total, color: r.cons ? K.COL.g : r.inv ? K.COL.v : K.COL.r })), { labelW: 230, title: 'total pago em ' + c.nome });
      };
      $('#cmpSeg').innerHTML = casos.map((c, i) => `<button type="button" data-i="${i}">${esc(c.nome)}</button>`).join('');
      let cur = 0;
      $('#cmpSeg').addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) { cur = +b.dataset.i; draw(cur); } });
      window.addEventListener('lancerta:redraw', () => draw(cur)); window.addEventListener('lancerta:redraw2', () => draw(cur));
      draw(0);
    }
  }
  function tabela(T) {
    if (!$('#taxTab')) return;
    const S = T.series, he = T.extras.home_equity;
    const keys = ['sfh', 'sfi', 'veiculos', 'cdc_bens', 'cons_pub', 'cons_inss', 'cons_priv', 'cons_tot', 'pessoal', 'cheque', 'rotativo', 'selic', 'cdi', 'ipca12'];
    const rows = keys.map(k => { const s = S[k]; const am = s.unidade === 'a.a.' ? C.am(s.valor) * 100 : null;
      return `<tr><td>${esc(s.desc)}</td><td>${pc(s.valor, 2)}</td><td>${am != null && k !== 'selic' && k !== 'cdi' ? pc(am, 2) : '—'}</td><td>${ym(s.data)}</td><td><a href="${esc(s.url)}" target="_blank" rel="noopener">${s.codigo}</a></td></tr>`; });
    rows.push(`<tr><td>${esc(he.desc)}</td><td>${pc((Math.pow(1 + he.valor / 100, 12) - 1) * 100, 2)}</td><td>${pc(he.valor, 2)}</td><td>${ym(he.data)}</td><td><a href="${esc(he.fonte)}" target="_blank" rel="noopener">banco</a></td></tr>`);
    $('#taxTab tbody').innerHTML = rows.join('');
  }

  // ---------- simulador ----------
  function simulador(T) {
    if (!$('#sRes')) return;
    const S = T.series, seg = T.extras.consorcio.segmentos, he = T.extras.home_equity;
    const ALTS = {
      imovel: [['sfh', 'Financiamento SFH', S.sfh.valor, 360, 20, false], ['sfi', 'Financiamento SFI (mercado)', S.sfi.valor, 360, 20, false], ['he', 'Home equity', (Math.pow(1 + he.valor / 100, 12) - 1) * 100, 240, 0, true]],
      auto: [['veic', 'Financiamento de veículo', S.veiculos.valor, 60, 20, true], ['cons', 'Consignado (média)', S.cons_tot.valor, 84, 0, true], ['pes', 'Crédito pessoal', S.pessoal.valor, 48, 0, true]],
      moto: [['veic', 'Financiamento de veículo', S.veiculos.valor, 48, 20, true], ['cdc', 'CDC / crediário', S.cdc_bens.valor, 24, 0, true]],
      pesados: [['veic', 'Financiamento de veículo', S.veiculos.valor, 60, 20, true]],
      servicos: [['cons', 'Consignado servidor', S.cons_pub.valor, 36, 0, true], ['pes', 'Crédito pessoal', S.pessoal.valor, 24, 0, true], ['cdc', 'CDC / crediário', S.cdc_bens.valor, 24, 0, true]]
    };
    let st = { seg: 'imovel' };
    const segBtns = () => $('#sSeg').innerHTML = Object.entries(seg).map(([k, s]) => `<button type="button" data-s="${k}" class="${k === st.seg ? 'on' : ''}">${{ imovel: '🏠', auto: '🚗', moto: '🏍️', pesados: '🚚', servicos: '🛠️' }[k]} ${esc(s.nome)}</button>`).join('');
    function setSeg(k) {
      st.seg = k; const s = seg[k]; segBtns();
      $('#sValor').value = Math.round(s.cartaMedia / 1000) * 1000; $('#sPrazo').value = s.prazo; $('#sAdm').value = s.taxaAdm;
      $('#sAlt').innerHTML = ALTS[k].map((a, i) => `<option value="${i}">${esc(a[1])}</option>`).join(''); setAlt(0);
    }
    function setAlt(i) { const a = ALTS[st.seg][i]; $('#sAlt').value = i; $('#sTaxa').value = a[2].toFixed(2); $('#sPrazoF').value = a[3]; $('#sEnt').value = a[4]; calc(); }
    function calc() {
      const v = +$('#sValor').value || 0, n = Math.max(12, +$('#sPrazo').value || 12), adm = +$('#sAdm').value || 0;
      const a = ALTS[st.seg][+$('#sAlt').value || 0], tx = +$('#sTaxa').value || 0, nf = Math.max(6, +$('#sPrazoF').value || 6), ent = +$('#sEnt').value || 0;
      const cons = C.consorcio(v, adm, n), fin = C.financiamento(T, v, tx, nf, ent, a[5]), inv = C.investir(T, v, cons.parcela);
      const econ = fin.total - cons.total, mx = Math.max(cons.total, fin.total, inv.total);
      const bar = (lbl, val, sub, col) => `<div class="line"><span class="lbl">${lbl}<br><span style="color:var(--mut);font-weight:500;font-size:13px">${sub}</span></span><span class="val">${brl(val)}</span><div class="meter"><i style="width:${(val / mx * 100).toFixed(1)}%;background:${col}"></i></div></div>`;
      $('#sRes').innerHTML = `<h3>Total que você paga (em reais de hoje)</h3>
        ${bar('Consórcio', cons.total, `parcela de ${brl(cons.parcela)} por ${n} meses`, 'var(--g)')}
        ${bar(esc(a[1]), fin.total, `${ent ? 'entrada de ' + brl(fin.entrada) + ' + ' : ''}parcela de ${brl(fin.parcela)} por ${nf} meses`, 'var(--r)')}
        ${bar('Juntar investindo no CDI', inv.total, `guardando ${brl(inv.parcela)} por ${inv.meses} meses`, 'var(--v)')}
        ${econ > 0 ? `<div class="band" style="padding:18px"><div><div class="big" style="font-size:34px">Você economiza <span class="y">${brl(econ)}</span></div><span>${pc(econ / fin.total * 100)} a menos que com ${esc(a[1])}</span></div></div>`
          : `<div class="card" style="border-color:var(--r)"><b class="red">Neste caso o consórcio sai mais caro (${brl(-econ)}).</b><p>Prefira ${esc(a[1])} ou reduza a taxa de administração/prazo do consórcio.</p></div>`}
        <p class="note">Investindo por conta própria você gastaria ${brl(inv.total)}, mas só compraria daqui a ${inv.meses} meses. No consórcio você concorre todo mês por sorteio e pode antecipar com lance.</p>
        <p style="margin-top:14px"><a class="btn" href="#lance" data-go="lance">Como aumentar minhas chances →</a></p>`;
      try { acumSim(T, v, cons, fin, tx, nf, ent, a[1], a[5]); } catch (x) { console.warn('graf', x); }
      $('#sFonte').textContent = `Taxa média do Banco Central para ${a[1].toLowerCase()} e taxa de administração média dos consórcios de ${seg[st.seg].nome.toLowerCase()}. Edite com os números da sua proposta.`;
    }
    $('#sSeg').addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (b) setSeg(b.dataset.s); });
    $('#sAlt').onchange = e => setAlt(+e.target.value);
    ['#sValor', '#sPrazo', '#sAdm', '#sTaxa', '#sPrazoF', '#sEnt'].forEach(id => $(id).addEventListener('input', calc)); window.addEventListener('lancerta:redraw', calc); window.addEventListener('lancerta:redraw2', calc);
    setSeg('imovel');
  }

  function acumSim(T, v, cons, fin, tx, nf, ent, nomeAlt, iof) {
    const el = $('#chSimAcum'); if (!el || !window.Charts) return;
    const K = window.Charts, i = C.am(tx), finv = (v - ent * v / 100) * (1 + (iof ? C.IOF : 0)), p = C.pmt(finv, i, nf);
    const acc = (arr, ini) => { let a = ini || 0; return arr.map(x => a += x); };
    const serieF = acc(Array(nf).fill(p), fin.entrada), serieC = acc(Array(cons.prazo).fill(cons.parcela));
    K.lines(el, [{ name: 'Consórcio', color: K.COL.g, values: serieC }, { name: nomeAlt, color: K.COL.r, values: serieF }], { title: 'acumulado pago mês a mês' });
  }

  // ---------- gráficos com dados da pesquisa (BCB) ----------
  function graficos(G) {
    const K = window.Charts; if (!K) return;
    const curto = m => m === 'Consórcio' ? 'Consórcio' : m.replace('Financiamento ', 'Financ. ');
    const nome = s => s.modalidade === 'Consórcio' ? 'Consórcio (taxa média)' : s.modalidade.replace('Financiamento', 'Financiamento') + (s.cenario.startsWith('Taxa média total') ? ' (SFH+SFI)' : s.cenario.startsWith('Banco do Brasil') ? ' (melhor taxa: BB)' : ' (taxa média)');
    const cores = s => s.modalidade === 'Consórcio' ? K.COL.g : s.cenario.startsWith('Taxa média total') || s.cenario.startsWith('Banco do Brasil') ? K.COL.y : 'Price' in { Price: 1 } && s.modalidade.includes('Price') && s.cenario.startsWith('Taxa média de mercado') ? K.COL.r : K.COL.r;
    const barras = (el, grupo, bem) => { if (!$(el)) return; K.hbars($(el), grupo.series.map(s => ({ name: nome(s), sub: `${s.prazo} meses · ${s.taxa.replace(/ \(.*\)/, '')}`, value: s.total, color: s.modalidade === 'Consórcio' ? K.COL.g : (s.cenario.startsWith('Taxa média total') || s.cenario.startsWith('Banco do Brasil')) ? K.COL.y : K.COL.r })), { labelW: 250 }); };
    barras('#chTotalIm', G.imovel); barras('#chTotalCa', G.carro);
    if ($('#chAcumIm')) K.lines($('#chAcumIm'), G.imovel.series.map(s => ({ name: nome(s), color: s.modalidade === 'Consórcio' ? K.COL.g : (s.cenario.startsWith('Taxa média total') ? K.COL.y : s.modalidade.includes('Price') ? K.COL.v : K.COL.r), dash: s.cenario.startsWith('Taxa média total'), values: s.acumulado })), { ref: { value: G.imovel.valor, label: 'valor do imóvel: ' + brl(G.imovel.valor) } });
    const nomes = { 'ADM CONS NAC HONDA LTDA': 'Honda', 'BB CONSÓRCIOS': 'BB Consórcios', 'BRADESCO CONS. LTDA.': 'Bradesco', 'ADEMICON ADM CONS S.A.': 'Ademicon', 'ITAÚ ADM DE CONSÓRCIOS LTDA': 'Itaú', 'PORTO SEGURO ADM. CONS. LTDA': 'Porto Seguro', 'SICOOB ADM CONS LTDA.': 'Sicoob', 'ADM CONS SICREDI LTDA': 'Sicredi', 'HS ADM CONS S.A.': 'HS Consórcios', 'EMBRACON ADM CONS S.A.': 'Embracon', 'SANTANDER BRASIL ADM CONS LTDA': 'Santander', 'XS5 ADM CONS S.A.': 'XS5 (Caixa)' };
    if ($('#chShare')) { const M = G.market_share; K.hbars($('#chShare'), M.top.map(t => ({ name: nomes[t.nome] || t.nome, sub: t.cotas.toLocaleString('pt-BR') + ' cotas', value: t.share, color: K.COL.b })).concat([{ name: `Outras ${M.n_adm - M.top.length}`, sub: M.outros_cotas.toLocaleString('pt-BR') + ' cotas', value: M.outros_share, color: K.COL.m }]), { fmt: v => pc(v, 1), labelW: 170 }); }
    if ($('#chSeg')) K.hbars($('#chSeg'), G.segmentos.map(s => ({ name: s.nome.replace('Veículos automotores (leves)', 'Carros').replace('Veículos pesados/máquinas', 'Pesados e máquinas'), sub: s.cotas.toLocaleString('pt-BR') + ' cotas', value: s.share, color: K.COL.v })), { fmt: v => pc(v, 1), labelW: 190 });
    if ($('#chLanceSorteio')) K.stacked($('#chLanceSorteio'), G.lance_sorteio.map(r => ({ name: r.nome === 'Total' ? 'Todos os bens' : r.nome, pct: r.pct_lance })));
  }

  // ---------- lance ótimo ----------
  function irr(F) { // menor taxa mensal (>= -5%) que zera o valor presente; varre para evitar raízes espúrias
    const npv = r => F.reduce((a, f, t) => a + f / Math.pow(1 + r, t), 0);
    let pr = -0.05, pv = npv(pr);
    for (let r = -0.0495; r <= 0.5; r += 0.0005) {
      const v = npv(r);
      if (pv === 0) return pr;
      if ((pv < 0) !== (v < 0)) { let lo = pr, hi = r; for (let k = 0; k < 60; k++) { const m = (lo + hi) / 2; if ((npv(lo) < 0) !== (npv(m) < 0)) hi = m; else lo = m; } return (lo + hi) / 2; }
      pr = r; pv = v;
    }
    return null;
  }
  function lanceOtimo() {
    if (!$('#oRes')) return;
    const ids = ['#oCarta', '#oSaldo', '#oVenc', '#oMargem', '#oCaixa', '#oEmb', '#oCotas', '#oParc', '#oRest', '#oEspera'];
    // pré-preenchimento por #hash (não vai para o servidor): ex. /lance-otimo/#carta=90562&caixa=28979
    new URLSearchParams(location.hash.slice(1)).forEach((v, k) => { const el = $('#o' + k.charAt(0).toUpperCase() + k.slice(1)); if (el && /^[\d.,; -]{1,40}$/.test(v)) el.value = v; });
    function calc() {
      const carta = +$('#oCarta').value || 0, saldo = +$('#oSaldo').value || 0, margem = Math.max(0, +$('#oMargem').value || 0);
      const caixa = Math.max(0, +$('#oCaixa').value || 0), embMax = Math.min(100, Math.max(0, +$('#oEmb').value || 0)), ncotas = Math.max(1, Math.round(+$('#oCotas').value || 1));
      const venc = ($('#oVenc').value.match(/\d+(?:[.,]\d+)?/g) || []).map(x => +x.replace(',', '.')).filter(x => x > 0 && x <= 100);
      if (!carta || !venc.length) { $('#oRes').innerHTML = '<h3>Resultado</h3><p>Informe o valor da carta e pelo menos um lance vencedor recente do grupo.</p>'; return; }
      const maior = Math.max(...venc), menor = Math.min(...venc), medio = venc.reduce((a, b) => a + b, 0) / venc.length;
      const sug = Math.min(100, maior + margem), lanceR = sug / 100 * carta;
      const embMaxR = embMax / 100 * carta, embPossivel = caixa + embMaxR;           // maior lance possível com caixa + embutido
      const cabe = lanceR <= embPossivel + 0.5;
      const usado = Math.min(sug, cabe ? sug : embPossivel / carta * 100);          // lance efetivamente possível
      const usadoR = usado / 100 * carta;
      const alvoEmb = Math.min(lanceR, embMaxR), alvoBolso = Math.max(0, lanceR - alvoEmb);
      const embR = alvoEmb, bolso = alvoBolso;
      const credLiq = carta - embR;
      // CET contemplado agora com o lance possível
      const parc = +$('#oParc').value || 0, rest = Math.max(1, Math.round(+$('#oRest').value || 1)), espera = Math.min(rest - 1, Math.max(1, Math.round(+$('#oEspera').value || 1)));
      let cetAgora = null, cetEspera = null;
      if (parc > 0 && saldo > 0) {
        const fluxo = (credito, abate, inicio) => { const F = Array(inicio).fill(0); F[inicio] = credito; let dev = Math.max(0, saldo - abate - inicio * parc);
          for (let k = 1; k <= rest - inicio && dev > 0.5; k++) { const pg = Math.min(parc, dev); F.push(-pg); dev -= pg; } return F; };
        // agora: recebe crédito líquido menos o dinheiro do lance; o lance abate o saldo
        const Fa = fluxo(credLiq - bolso, usadoR, 0); cetAgora = irr(Fa);
        // esperar: paga 'espera' parcelas sem ser contemplado; contemplado sem lance recebe a carta cheia
        const Fe = fluxo(carta, 0, espera);
        // parcelas pagas antes da contemplação entram como saída
        for (let k = 0; k < espera; k++) Fe[k] = -parc;
        cetEspera = irr(Fe);
      }
      const parcelas_pagas_ate_quitar = k => k;
      const avisoCotas = ncotas >= 3 ? `Você tem <b>${ncotas} cotas</b>: concentre o dinheiro em <b>1 ou 2 cotas</b> e deixe as outras só com lance mínimo embutido. Espalhar lances médios costuma fazer todas perderem.`
        : ncotas === 2 ? 'Você tem <b>2 cotas</b>: se o dinheiro não bastar para um lance forte nas duas, concentre em uma e deixe a outra só com lance mínimo embutido. Se der para as duas, oferte em assembleias diferentes.'
        : 'Com <b>1 cota</b>, foque nela: calibre o lance pelo histórico do grupo e escolha um mês de menor disputa.';
      const fmtCet = r => r == null ? '—' : pc(r * 100, 2) + ' a.m.';
      $('#oRes').innerHTML = `<h3>Resultado</h3>
        <div class="kv"><div><b class="grn">${pc(sug, 1)}</b><span>lance sugerido (maior vencedor ${pc(maior, 1)} + ${pc(margem, 1).replace('%', '')} pontos)</span></div>
        <div><b>${brl(lanceR)}</b><span>lance sugerido em reais</span></div>
        <div><b>${pc(medio, 1)}</b><span>média dos vencedores informados (${pc(menor, 1)} a ${pc(maior, 1)})</span></div></div>
        <h3 style="margin-top:14px">De onde sai o lance</h3>
        <div class="kv"><div><b class="y">${brl(bolso)}</b><span>do seu bolso (para o lance sugerido)</span></div><div><b class="v" style="color:var(--v)">${brl(embR)}</b><span>embutido (parte da própria carta)</span></div><div><b>${brl(credLiq)}</b><span>crédito que você recebe</span></div></div>
        ${cabe ? `<p class="grn"><b>Cabe no seu dinheiro:</b> com ${brl(caixa)} disponíveis + até ${brl(embMaxR)} de embutido, você consegue ofertar o lance sugerido. Sobram ${brl(Math.max(0, caixa - bolso))}.</p>`
          : `<p class="red"><b>Não cabe no seu dinheiro:</b> faltam <b>${brl(lanceR - embPossivel)}</b> para o lance sugerido. Com ${brl(caixa)} + embutido de até ${brl(embMaxR)}, o máximo que você consegue ofertar é <b>${pc(embPossivel / carta * 100, 1)}</b>${embPossivel / carta * 100 > maior ? ' — ainda acima do maior vencedor recente.' : ' — abaixo do maior vencedor recente. Considere esperar um mês de menor disputa ou rever a cota escolhida.'}</p>`}
        <h3 style="margin-top:14px">Custo do crédito (CET): ganhar agora x esperar</h3>
        <div class="kv"><div><b>${fmtCet(cetAgora)}</b><span>contemplado agora com lance de ${pc(usado, 1)}${cabe ? '' : ' (o máximo possível com seu dinheiro)'}</span></div><div><b>${fmtCet(cetEspera)}</b><span>esperar ${espera} meses e ser contemplado sem lance</span></div></div>
        ${cetAgora != null && cetEspera != null ? `<p>${cetAgora <= cetEspera ? 'Neste cenário, <b>ser contemplado agora</b> sai com custo mensal menor ou igual ao de esperar.' : 'Neste cenário, <b>esperar</b> sai com custo mensal menor — mas você fica sem o bem (ou sem o crédito) durante a espera, e o sorteio não depende de você.'} Ganhar antes também permite usar o crédito mais cedo.</p>` : '<p>Preencha a parcela mensal e o saldo devedor para ver o CET.</p>'}
        <div class="card" style="margin-top:12px;background:#0a1124"><b>🎯 Estratégia:</b> ${avisoCotas}</div>
        <p class="note">Referência, não garantia: ninguém pode garantir contemplação.</p>`;
    }
    ids.forEach(id => { const e = $(id); if (e) e.addEventListener('input', calc); }); calc();
  }

  // ---------- chance de lance ----------
  function lance() {
    if (!$('#lRes')) return;
    function calc() {
      const carta = +$('#lCarta').value || 0, emb = Math.min(30, +$('#lEmb').value || 0), din = +$('#lDin').value || 0;
      const mn = +$('#lMin').value || 0, md = +$('#lMed').value || 0, mx = +$('#lMax').value || 0;
      const pct = carta ? (emb / 100 * carta + din) / carta * 100 : 0, p = C.chance(pct, mn, md, mx, 0.5), p3 = 1 - Math.pow(1 - p, 3);
      const alvo = (md + mx) / 2, falta = Math.max(0, (alvo - pct) / 100 * carta);
      $('#lRes').innerHTML = `<h3>Seu lance</h3><div class="kv"><div><b>${pc(pct, 1)}</b><span>da carta</span></div><div><b class="${p >= .6 ? 'grn' : p >= .3 ? 'y' : 'red'}">${pc(p * 100)}</b><span>chance na próxima assembleia</span></div><div><b>${pc(p3 * 100)}</b><span>chance em 3 assembleias</span></div><div><b>${brl(carta * (1 - emb / 100))}</b><span>crédito que você recebe</span></div></div>
        ${falta > 0 ? `<p>Para ficar entre o lance médio e o maior (<b>${pc(alvo, 1)}</b>), faltam cerca de <b>${brl(falta)}</b>. Sem esse valor, considere esperar fevereiro/março ou concentrar os recursos em uma única cota.</p>` : `<p class="grn"><b>Lance competitivo</b> para o histórico informado.</p>`}
        <p class="note">Estimativa pelo histórico do grupo + chance de sorteio de 0,5%. Não é garantia.</p>`;
    }
    ['#lCarta', '#lEmb', '#lDin', '#lMin', '#lMed', '#lMax'].forEach(id => $(id).addEventListener('input', calc)); calc();
  }

  // redesenha os gráficos quando a largura muda (layout mobile x desktop) ou quando a aba aparece
  let rsz; window.addEventListener('resize', () => { clearTimeout(rsz); rsz = setTimeout(() => window.dispatchEvent(new Event('lancerta:redraw')), 200); });

  // ---------- checklist de compra (só na tela, nada é salvo) ----------
  const ckBoxes = $$('.chk input[type=checkbox]');
  if (ckBoxes.length) { const upd = () => { const n = ckBoxes.filter(c => c.checked).length; $('#ckProg').textContent = n + ' de ' + ckBoxes.length + ' itens conferidos'; $('#ckBar').style.width = (n / ckBoxes.length * 100) + '%'; ckBoxes.forEach(c => c.closest('.ckl').classList.toggle('feito', c.checked)); };
    ckBoxes.forEach(c => c.addEventListener('change', upd)); upd(); }

  // ---------- área privada (AES-GCM + PBKDF2, tudo no navegador) ----------
  const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  if ($('#pForm')) $('#pForm').addEventListener('submit', async e => {
    e.preventDefault(); $('#pErr').textContent = 'Abrindo…';
    try {
      const E = await (await fetch('/dados/privado.enc.json', { cache: 'no-cache' })).json();
      const base = await crypto.subtle.importKey('raw', new TextEncoder().encode($('#pPass').value), 'PBKDF2', false, ['deriveKey']);
      const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: b64(E.salt), iterations: E.iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
      const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(E.iv) }, key, b64(E.ct));
      renderPriv(JSON.parse(new TextDecoder().decode(pt))); $('#pPass').value = ''; $('#lockbox').style.display = 'none'; $('#pErr').textContent = '';
    } catch (x) { $('#pErr').textContent = 'Senha incorreta.'; }
  });
  function renderPriv(D) {
    $('#privOut').innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><h2>${esc(D.titulo)}</h2><button class="btn alt sm" id="pLock">🔒 Fechar</button></div><p class="sub">${esc(D.subtitulo || '')}</p>` +
      D.blocos.map(b => `<div class="card" style="margin-bottom:16px"><h3>${esc(b.titulo)}</h3>${b.links ? `<p style="display:flex;gap:10px;flex-wrap:wrap">${b.links.map(l => `<a class="btn alt sm" href="${esc(l[1])}">${esc(l[0])}</a>`).join('')}</p>` : ''}${b.kpis ? `<div class="kv">${b.kpis.map(k => `<div><b class="${k[2] || ''}">${esc(k[1])}</b><span>${esc(k[0])}</span></div>`).join('')}</div>` : ''}
        ${b.tabela ? `<div class="tw"><table><thead><tr>${b.tabela.cab.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${b.tabela.linhas.map(l => `<tr>${l.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : ''}
        ${(b.texto || []).map(t => `<p>${esc(t)}</p>`).join('')}</div>`).join('') + `<p class="note">${esc(D.rodape || '')}</p>`;
    $('#pLock').onclick = () => { $('#privOut').innerHTML = ''; $('#lockbox').style.display = ''; };
  }
})();
