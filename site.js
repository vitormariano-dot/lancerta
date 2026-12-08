(function () {
  'use strict';
  const C = window.Core, $ = s => document.querySelector(s), $$ = s => Array.from(document.querySelectorAll(s));
  const brl = v => isFinite(v) ? v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }) : '—';
  const pc = (v, d) => isFinite(v) ? v.toLocaleString('pt-BR', { minimumFractionDigits: d == null ? 0 : d, maximumFractionDigits: d == null ? 0 : d }) + '%' : '—';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const ym = s => { const [y, m] = s.split('-'); return MES[+m - 1] + '/' + y; };

  // ---------- navegação por abas ----------
  const TABS = $$('#tabs button').map(b => b.dataset.go);
  function go(t, push) {
    if (!TABS.includes(t)) t = 'inicio';
    $$('.pane').forEach(p => p.classList.toggle('on', p.id === t));
    $$('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.go === t));
    const ab = $('#tabs button.on'); if (ab && ab.scrollIntoView) ab.scrollIntoView({ block: 'nearest', inline: 'center' });
    $('#sticky').style.display = (t === 'simulador' || t === 'privado') ? 'none' : '';
    if (push) history.pushState(null, '', '#' + t);
    window.scrollTo(0, 0);
  }
  document.addEventListener('click', e => { const a = e.target.closest('[data-go]'); if (a) { e.preventDefault(); go(a.dataset.go, true); } });
  window.addEventListener('popstate', () => go(location.hash.slice(1)));
  go(location.hash.slice(1) || 'inicio');

  const getJ = u => fetch(u, { cache: 'no-cache' }).then(r => r.json());
  Promise.all([getJ('dados/taxas.json'), getJ('dados/pesquisa.json'), getJ('dados/administradoras.json')]).then(([T, P, A]) => { init(T, P); admLista(A); }).catch(e => console.warn('dados', e));

  function init(T, P) {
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
    comparar(T, casos); tabela(T); simulador(T); lance();
  }
  function admLista(A) {
    const norm = x => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const draw = q => {
      const n = norm(q || ''), L = A.lista.filter(a => !n || norm(a.n).includes(n) || a.c.includes(n.replace(/\D/g, '') || '@'));
      $('#admTab').innerHTML = L.map(a => `<tr><td>${esc(a.n)}</td><td>${esc(a.c)}</td><td>${esc(a.uf)}</td><td>${a.cotas.toLocaleString('pt-BR')}</td><td>${a.tx != null ? pc(a.tx, 2) : '—'}</td><td>${a.s ? `<a href="https://${esc(a.s.replace(/^https?:\/\//, ''))}" target="_blank" rel="noopener nofollow">${esc(a.s)}</a>` : '—'}</td></tr>`).join('') || '<tr><td colspan="6"><b class="red">Não encontrada na lista do Banco Central.</b> Se ela diz que é administradora de consórcio, não feche negócio.</td></tr>';
    };
    $('#admBusca').addEventListener('input', e => draw(e.target.value)); draw('');
  }

  // ---------- comparações ----------
  function comparar(T, casos) {
    $('#cmpOut').innerHTML = casos.map(c => {
      const rows = [{ nome: 'Consórcio', nota: `taxa adm. ${pc(c.taxaAdm, 2)} + 2% fundo, ${c.prazo} meses`, total: c.cons.total, parcela: c.cons.parcela, cons: true }]
        .concat(c.alts.map(a => ({ nome: a.nome, nota: a.nota, total: a.r.total, parcela: a.r.parcela, econ: a.econ })))
        .concat([{ nome: 'Juntar investindo no CDI', nota: `mesma parcela do consórcio, ${c.inv.meses} meses até juntar`, total: c.inv.total, parcela: c.inv.parcela, inv: true }]);
      const mx = Math.max(...rows.map(r => r.total));
      return `<div class="card"><div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px"><h3>${esc(c.nome)}: ${brl(c.valor)}</h3><span class="pill y">valor médio das cartas no Brasil</span></div>
      <div class="tw" style="margin-top:12px"><table><thead><tr><th>Caminho</th><th>Total pago (hoje)</th><th>Parcela</th><th>Consórcio sai</th></tr></thead><tbody>
      ${rows.map(r => `<tr><td><b>${esc(r.nome)}</b><br><span style="color:var(--mut);font-size:12.5px">${esc(r.nota)}</span><div class="meter" style="margin-top:6px"><i style="width:${(r.total / mx * 100).toFixed(1)}%;background:${r.cons ? 'var(--g)' : r.inv ? 'var(--v)' : 'var(--r)'}"></i></div></td>
        <td><b>${brl(r.total)}</b></td><td>${brl(r.parcela)}</td><td>${r.cons ? '—' : r.inv ? `<span class="pill r">${pc((r.total / c.cons.total - 1) * 100)} mais caro que investir</span>` : (r.econ > 0 ? `<span class="pill g">${pc(r.econ * 100)} mais barato</span>` : `<span class="pill r">${pc(-r.econ * 100)} mais caro</span>`)}</td></tr>`).join('')}
      </tbody></table></div>
      <p class="note">Investir sai mais barato porque o seu dinheiro rende juros a seu favor — mas você só compra depois de ${c.inv.meses} meses (~${(c.inv.meses / 12).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} anos). No consórcio você pode ser contemplado já no primeiro mês, por sorteio ou lance.</p></div>`;
    }).join('');
  }
  function tabela(T) {
    const S = T.series, he = T.extras.home_equity;
    const keys = ['sfh', 'sfi', 'veiculos', 'cdc_bens', 'cons_pub', 'cons_inss', 'cons_priv', 'cons_tot', 'pessoal', 'cheque', 'rotativo', 'selic', 'cdi', 'ipca12'];
    const rows = keys.map(k => { const s = S[k]; const am = s.unidade === 'a.a.' ? C.am(s.valor) * 100 : null;
      return `<tr><td>${esc(s.desc)}</td><td>${pc(s.valor, 2)}</td><td>${am != null && k !== 'selic' && k !== 'cdi' ? pc(am, 2) : '—'}</td><td>${ym(s.data)}</td><td><a href="${esc(s.url)}" target="_blank" rel="noopener">${s.codigo}</a></td></tr>`; });
    rows.push(`<tr><td>${esc(he.desc)}</td><td>${pc((Math.pow(1 + he.valor / 100, 12) - 1) * 100, 2)}</td><td>${pc(he.valor, 2)}</td><td>${ym(he.data)}</td><td><a href="${esc(he.fonte)}" target="_blank" rel="noopener">banco</a></td></tr>`);
    $('#taxTab tbody').innerHTML = rows.join('');
  }

  // ---------- simulador ----------
  function simulador(T) {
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
      $('#sFonte').textContent = `Taxa média do Banco Central para ${a[1].toLowerCase()} e taxa de administração média dos consórcios de ${seg[st.seg].nome.toLowerCase()}. Edite com os números da sua proposta.`;
    }
    $('#sSeg').addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (b) setSeg(b.dataset.s); });
    $('#sAlt').onchange = e => setAlt(+e.target.value);
    ['#sValor', '#sPrazo', '#sAdm', '#sTaxa', '#sPrazoF', '#sEnt'].forEach(id => $(id).addEventListener('input', calc));
    setSeg('imovel');
  }

  // ---------- chance de lance ----------
  function lance() {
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

  // ---------- área privada (AES-GCM + PBKDF2, tudo no navegador) ----------
  const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  $('#pForm').addEventListener('submit', async e => {
    e.preventDefault(); $('#pErr').textContent = 'Abrindo…';
    try {
      const E = await (await fetch('dados/privado.enc.json', { cache: 'no-cache' })).json();
      const base = await crypto.subtle.importKey('raw', new TextEncoder().encode($('#pPass').value), 'PBKDF2', false, ['deriveKey']);
      const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: b64(E.salt), iterations: E.iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
      const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(E.iv) }, key, b64(E.ct));
      renderPriv(JSON.parse(new TextDecoder().decode(pt))); $('#pPass').value = ''; $('#lockbox').style.display = 'none'; $('#pErr').textContent = '';
    } catch (x) { $('#pErr').textContent = 'Senha incorreta.'; }
  });
  function renderPriv(D) {
    $('#privOut').innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><h2>${esc(D.titulo)}</h2><button class="btn alt sm" id="pLock">🔒 Fechar</button></div><p class="sub">${esc(D.subtitulo || '')}</p>` +
      D.blocos.map(b => `<div class="card" style="margin-bottom:16px"><h3>${esc(b.titulo)}</h3>${b.kpis ? `<div class="kv">${b.kpis.map(k => `<div><b class="${k[2] || ''}">${esc(k[1])}</b><span>${esc(k[0])}</span></div>`).join('')}</div>` : ''}
        ${b.tabela ? `<div class="tw"><table><thead><tr>${b.tabela.cab.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${b.tabela.linhas.map(l => `<tr>${l.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : ''}
        ${(b.texto || []).map(t => `<p>${esc(t)}</p>`).join('')}</div>`).join('') + `<p class="note">${esc(D.rodape || '')}</p>`;
    $('#pLock').onclick = () => { $('#privOut').innerHTML = ''; $('#lockbox').style.display = ''; };
  }
})();
