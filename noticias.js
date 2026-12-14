/* Notícias e legislação em andamento: lê dados/noticias.json e dados/legislacao.json (gerados por noticias/coletar_*.py). */
(function () {
  'use strict';
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const CAT = { consorcio: 'Consórcio', consignado: 'Consignado', juros: 'Juros e Selic', credito: 'Crédito', financas: 'Finanças pessoais', governo: 'Governo' };
  const TEMAS = { consorcio: 'Consórcio', consignado: 'Consignado', juros: 'Juros', credito: 'Crédito', outros: 'Outros' };
  const TIPOS = { proposicao: 'Projetos de lei', norma: 'Normas BCB/CMN', anuncio: 'Anúncios oficiais' };
  const seguro = u => /^https?:\/\//.test(u) ? u : '#';
  const dataBR = d => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d || ''); return m ? `${m[3]}/${m[2]}/${m[1]}` : (d || ''); };
  function card(n) {
    return `<article class="card ncard"><div><span class="ntag">${esc(CAT[n.categoria] || 'Notícia')}</span><span class="nmeta">${esc(n.fonte)} · ${esc(n.data_br)}</span></div>` +
      `<h3><a href="${esc(seguro(n.link))}" target="_blank" rel="noopener nofollow">${esc(n.titulo)}</a></h3>` +
      (n.trecho ? `<p>${esc(n.trecho)}</p>` : '') +
      `<a class="mcta" href="${esc(seguro(n.link))}" target="_blank" rel="noopener nofollow">Ler na fonte →</a></article>`;
  }
  const getJSON = u => fetch(u).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });

  // bloco da home
  if ($('#homeNot')) getJSON('/dados/noticias.json').then(d => {
    const vistos = new Set(), lst = [];
    // prioriza consórcio, depois o resto, sem repetir fonte em sequência
    const ord = d.itens.filter(i => i.categoria === 'consorcio').concat(d.itens.filter(i => i.categoria !== 'consorcio'));
    for (const i of ord) { if (lst.length >= 3) break; if (vistos.has(i.fonte)) continue; vistos.add(i.fonte); lst.push(i); }
    $('#homeNot').innerHTML = lst.length ? lst.map(card).join('') : '<p class="csub">Sem notícias no momento.</p>';
  }).catch(() => { $('#homeNot').innerHTML = '<p class="csub">Notícias indisponíveis agora.</p>'; });

  if (!$('#notLista')) return;
  let NOT = [], cat = '', lim = 12;
  function chips(el, ops, atual, cb) {
    el.innerHTML = ops.map(([v, t]) => `<button type="button" data-v="${v}" class="${v === atual ? 'on' : ''}">${esc(t)}</button>`).join('');
    el.onclick = e => { const b = e.target.closest('button'); if (b) cb(b.dataset.v); };
  }
  function pintaNot() {
    const lst = NOT.filter(n => !cat || n.categoria === cat);
    $('#notLista').innerHTML = lst.length ? lst.slice(0, lim).map(card).join('') : '<p class="csub">Nenhuma notícia neste tema agora.</p>';
    $('#notMais').hidden = lst.length <= lim;
    const ops = [['', 'Todas']].concat(Object.entries(CAT).filter(([k]) => NOT.some(n => n.categoria === k)));
    chips($('#notCat'), ops, cat, v => { cat = v; lim = 12; pintaNot(); });
  }
  $('#notMais').onclick = () => { lim += 12; pintaNot(); };
  getJSON('/dados/noticias.json').then(d => { NOT = d.itens; $('#ntAtualizado').textContent = 'Última atualização: ' + d.gerado_em + ' (horário de Brasília).'; pintaNot(); })
    .catch(() => { $('#notLista').innerHTML = '<p class="csub">Notícias indisponíveis agora.</p>'; });

  let LEG = [], tipo = '';
  function pintaLeg() {
    const lst = LEG.filter(i => !tipo || i.tipo === tipo);
    const linhas = lst.map(i => `<tr><td><b>${esc(i.numero)}</b><br><span class="nmeta">${esc(i.casa)}</span></td><td>${esc(i.titulo)}<br><span class="ntag">${esc(TEMAS[i.tema] || '')}</span></td>` +
      `<td>${esc(i.autor || '—')}</td><td>${esc(i.situacao || '—')}<br><span class="nmeta">Última movimentação: ${esc(dataBR(i.ultima))}</span></td>` +
      `<td class="imp">${esc(i.impacto)} <i>(análise)</i></td><td><a href="${esc(seguro(i.link))}" target="_blank" rel="noopener">Ver oficial →</a></td></tr>`).join('');
    $('#legTab').innerHTML = '<thead><tr><th>Número</th><th>Assunto</th><th>Autor</th><th>Situação</th><th>Impacto possível (análise)</th><th>Link</th></tr></thead><tbody>' + (linhas || '<tr><td colspan="6">Nada encontrado.</td></tr>') + '</tbody>';
    chips($('#legTipo'), [['', 'Tudo']].concat(Object.entries(TIPOS).filter(([k]) => LEG.some(i => i.tipo === k))), tipo, v => { tipo = v; pintaLeg(); });
  }
  getJSON('/dados/legislacao.json').then(d => { LEG = d.itens; pintaLeg(); }).catch(() => { $('#legTab').innerHTML = '<tbody><tr><td>Legislação indisponível agora.</td></tr></tbody>'; });
})();
