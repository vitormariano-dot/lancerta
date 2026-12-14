/* Ranking Lancerta: Nota 0 a 100 das administradoras (dados/nota.json, metodologia v1.0). */
(function () {
  'use strict';
  const $ = s => document.querySelector(s);
  if (!$('#ntTab')) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const n0 = v => v == null ? '—' : v.toLocaleString('pt-BR', { maximumFractionDigits: 0 });
  const n1 = v => v == null ? '—' : v.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const n2 = v => v == null ? '—' : v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const DIMS = [['custo', 'Custo'], ['velocidade', 'Velocidade'], ['solidez', 'Solidez'], ['reclamacoes', 'Reclamações'], ['sancoes', 'Sanções'], ['transparencia', 'Transparência']];
  const SEGN = { imoveis: 'imóveis', autos: 'carros', motos: 'motos', pesados: 'pesados', servicos: 'serviços', outros: 'outros bens' };
  const SELO = { A: 'dado robusto', B: 'dado razoável', C: 'indicação, pouco dado' };
  let D, R, estado = { c: '', seg: '', nome: '', aberta: false, ord: { k: 'nota', dir: -1 }, n: 40 };
  const norm = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  fetch('/dados/nota.json').then(r => r.json()).then(d => { D = d; R = d.administradoras.filter(a => a.status === 'Ranqueada'); iniciar(); })
    .catch(e => { $('#ntNota').textContent = 'Não foi possível carregar o ranking agora.'; console.warn(e); });

  const COLS = [
    { k: 'nota', t: 'Nota', v: a => a.nota, f: a => `<b class="nota">${n1(a.nota)}</b><div class="bar"><i style="width:${a.nota}%"></i></div>` },
    { k: 'nome', t: 'Administradora', v: a => a.nome, txt: true, f: a => `<b>${esc(a.nome)}</b>${a.assoc ? ' <span class="tag corretora" title="Atende apenas associados ou membros do grupo">só associados</span>' : ''}<br><span class="mut">${esc(a.tipo)} · ${esc(a.uf || '')} · ${n0(a.cotas)} cotas</span>` },
    { k: 'conf', t: 'Selo', v: a => a.conf, txt: true, f: a => `<span class="seal ${a.conf}" title="${esc(SELO[a.conf])}">${a.conf}</span>` }
  ].concat(DIMS.map(([k, t]) => ({ k, t, v: a => a.dims[k], f: a => { const v = a.dims[k], imp = (a.imputadas || '').indexOf(k) >= 0; return `<span class="dm ${v >= 66 ? 'hi' : v >= 33 ? 'md' : 'lo'}"${imp ? ' title="Sem dado: 30 pontos"' : ''}>${n0(v)}${imp ? '*' : ''}</span>`; } })));

  function iniciar() {
    $('#ntConf').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; estado.c = b.dataset.c; estado.n = 40; document.querySelectorAll('#ntConf button').forEach(x => x.classList.toggle('on', x === b)); tab(); });
    $('#ntSeg').addEventListener('change', e => { estado.seg = e.target.value; estado.n = 40; tab(); });
    $('#ntNome').addEventListener('input', e => { estado.nome = norm(e.target.value.trim()); estado.n = 40; tab(); });
    $('#ntAberta').addEventListener('change', e => { estado.aberta = e.target.checked; estado.n = 40; tab(); });
    $('#ntMais').addEventListener('click', () => { estado.n += 40; tab(); });
    const th = $('#ntTab thead'), sort = k => { const c = COLS.find(x => x.k === k); estado.ord = estado.ord.k === k ? { k, dir: -estado.ord.dir } : { k, dir: c.txt ? 1 : -1 }; head(); tab(); };
    th.addEventListener('click', e => { const h = e.target.closest('th'); if (h) sort(h.dataset.k); });
    th.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { const h = e.target.closest('th'); if (h) { e.preventDefault(); sort(h.dataset.k); } } });
    $('#ntTab tbody').addEventListener('click', e => { if (e.target.closest('a')) return; const tr = e.target.closest('tr.m'); if (tr) alterna(tr); });
    $('#ntTab tbody').addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('tr.m')) { e.preventDefault(); alterna(e.target); } });
    const nr = D.administradoras.filter(a => a.status !== 'Ranqueada');
    $('#ntNR').textContent = `Administradoras não ranqueadas (${nr.length})`;
    $('#ntNRTab').innerHTML = '<thead><tr><th>Administradora</th><th>Motivo</th><th>Cotas ativas</th></tr></thead><tbody>' + nr.map(a => `<tr><th>${esc(a.nome)}${a.assoc ? ' <span class="tag corretora">só associados</span>' : ''}</th><td>${esc(a.status.replace('Não ranqueada: ', ''))}</td><td>${n0(a.cotas)}</td></tr>`).join('') + '</tbody>';
    head(); tab();
  }
  function head() { const o = estado.ord; $('#ntTab thead').innerHTML = '<tr><th aria-hidden="true"></th>' + COLS.map(c => `<th data-k="${c.k}" tabindex="0" role="button" aria-sort="${o.k === c.k ? (o.dir > 0 ? 'ascending' : 'descending') : 'none'}">${c.t}${o.k === c.k ? (o.dir > 0 ? ' ▲' : ' ▼') : ''}</th>`).join('') + '</tr>'; }
  function lista() {
    const c = COLS.find(x => x.k === estado.ord.k);
    return R.filter(a => (!estado.c || a.conf === estado.c) && (!estado.seg || (a.segmentos || '').split('|').includes(estado.seg)) && (!estado.nome || norm(a.nome).includes(estado.nome)) && (!estado.aberta || !a.assoc))
      .sort((a, b) => { const x = c.v(a), y = c.v(b); if (x == null && y == null) return 0; if (x == null) return 1; if (y == null) return -1; return c.txt ? estado.ord.dir * String(x).localeCompare(String(y), 'pt-BR') : estado.ord.dir * (x - y); });
  }
  function tab() {
    const L = lista(), V = L.slice(0, estado.n);
    $('#ntTab tbody').innerHTML = V.map(a => `<tr class="m" tabindex="0" role="button" aria-expanded="false" data-c="${a.cnpj}"><td class="pos">${a.pos}º</td>${COLS.map(c => `<td>${c.f(a)}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${COLS.length + 1}">Nenhuma administradora com esses filtros.</td></tr>`;
    $('#ntMais').hidden = L.length <= estado.n;
    $('#ntNota').textContent = `Mostrando ${V.length} de ${L.length} administradoras${estado.seg ? ' em ' + SEGN[estado.seg] : ''}. A posição (nº) é a geral entre as 121; ordene pelas colunas. Dados BCB: ${D.meta.data_base_bcb}. Metodologia v${D.meta.versao}.`;
  }
  function alterna(tr) {
    const nx = tr.nextElementSibling;
    if (nx && nx.classList.contains('det')) { nx.remove(); tr.setAttribute('aria-expanded', 'false'); return; }
    const a = R.find(x => x.cnpj === tr.dataset.c); if (!a) return;
    tr.setAttribute('aria-expanded', 'true');
    tr.insertAdjacentHTML('afterend', `<tr class="det"><td colspan="${COLS.length + 1}">${detalhe(a)}</td></tr>`);
  }
  function detalhe(a) {
    const P = D.meta.pesos, imp = a.imputadas || '';
    const barras = DIMS.map(([k, t]) => { const v = a.dims[k], pt = v * P[k] / 100; return `<div class="dl"><span>${t} <small>(peso ${P[k]}%)</small></span><div class="bar big"><i style="width:${v}%"></i></div><b>${n1(v)}</b><small>${n1(pt)} pts${imp.indexOf(k) >= 0 ? ' · sem dado: 30' : ''}</small></div>`; }).join('');
    const bc = a.bcb || {}, cg = a.cg, ra = a.ra, pas = a.pas || {}, tr = a.transp || {};
    const l = [];
    l.push(`<b>Custo:</b> taxa de administração média ${n2(a.taxaAdm)}% da carta; custo ${a.custoRel == null ? '—' : n2(a.custoRel)}× a média do segmento (menor que 1 = mais barato).`);
    l.push(`<b>Velocidade:</b> ${n2(a.contemplMes)}% das cotas não contempladas contempladas por mês; ${a.velRel == null ? '—' : n2(a.velRel)}× a média do segmento.`);
    l.push(`<b>Solidez:</b> ${n1(a.atraso)}% das cotas em atraso, ${n1(a.exclusao)}% de exclusão, ${n0(a.cotas)} cotas ativas (${n2(a.share)}% do mercado), crescimento em 12 meses ${a.cresc12m == null ? '—' : n1(a.cresc12m)}%.`);
    l.push(`<b>Reclamações:</b> BCB, ${n0(bc.procedentes4sem)} procedentes em 4 semestres (${n1(bc.taxa4sem)} por milhão; ${n1(bc.taxa4semAjust)} com ajuste)${cg ? `; Consumidor.gov.br: ${n0(cg.total6m)} reclamações em 6 meses, ${n1(cg.solucao)}% resolvidas` : '; sem dado suficiente no Consumidor.gov.br'}${ra ? `; Reclame Aqui: ${esc(ra.reputacao || '')} ${ra.resolve != null ? n1(ra.resolve) + '% resolvidas' : ''}` : ''}.`);
    l.push(`<b>Sanções:</b> ${pas.penalidades ? `${pas.penalidades} penalidade(s) no BCB, ${pas.desde2021} desde 2021${pas.multas ? ', ' + pas.multas + ' multa(s)' : ''}` : 'nenhuma penalidade em processo sancionador do BCB'}.`);
    l.push(`<b>Transparência:</b> site ${tr.site ? 'cadastrado' : 'não cadastrado'}${tr.siteResponde ? ' e no ar' : ''}; ${tr.linkAssembleia ? 'tem' : 'não tem'} link de assembleia; ${tr.publicaResultado ? 'publica resultado de assembleia aberto' : 'não publica resultado aberto'}.`);
    return `<div class="grid g2"><div><h4>Como chegou a ${n1(a.nota)} <span class="seal ${a.conf}">${a.conf}</span> <small>${esc(SELO[a.conf])}</small></h4>${barras}</div><div><h4>Os números por trás</h4><ul class="ck">${l.map(x => `<li>${x}</li>`).join('')}</ul>${a.assoc ? '<p class="note"><b>Só associados:</b> esta administradora atende apenas membros do grupo.</p>' : ''}<p class="note">Processos judiciais não entram na nota. <a href="#metodologia" data-go="metodologia">Metodologia</a></p></div></div>`;
  }
})();
