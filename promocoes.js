/* Promoções: lê dados/promocoes.json. Só entram itens revisados, com fonte, validade e data de verificação. */
(function () {
  'use strict';
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fmt = d => d ? d.split('-').reverse().join('/') : '';
  const hoje = new Date().toISOString().slice(0, 10);
  fetch('/dados/promocoes.json').then(r => r.json()).then(d => {
    const L = $('#prLista'), it = (d.itens || []).filter(i => !i.validade || i.validade >= hoje);
    $('#prAtualizado').textContent = 'Lista conferida em ' + fmt(d.verificado_em || d.atualizado) + '. Promoções vencidas saem da lista.';
    if (!it.length) { L.innerHTML = '<div class="card"><h3>Em breve</h3><p>Ainda não há promoções verificadas no ar. Quando houver, aparecem aqui com fonte, validade e data de verificação.</p></div>'; return; }
    L.innerHTML = it.map(i => '<div class="card"><div class="nmeta"><span class="ntag">' + esc(i.administradora) + '</span>' + (i.afiliado ? ' <span class="ntag rev">link de afiliado</span>' : '') + '</div>' +
      '<h3>' + esc(i.titulo) + '</h3><p>' + esc(i.detalhe) + '</p><ul class="ck"><li><b>Validade:</b> ' + (i.validade ? 'até ' + fmt(i.validade) : 'sem data de término divulgada') + '</li><li><b>Fonte:</b> ' + esc(i.fonte) + '</li><li><b>Verificado em:</b> ' + fmt(i.verificado_em) + '</li></ul>' +
      '<p style="margin-top:10px"><a class="btn alt sm" href="' + esc(i.link) + '" target="_blank" rel="noopener' + (i.afiliado ? ' sponsored' : '') + '">Ver a fonte ↗</a></p></div>').join('');
  }).catch(() => { $('#prLista').innerHTML = '<p class="csub">Promoções indisponíveis agora.</p>'; });
})();
