/* Biblioteca de legislação: lê dados/biblioteca.json (curado, com fonte oficial por item). */
(function () {
  'use strict';
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let ITENS = [], tipo = 'Todos', q = '';
  const fmt = d => d ? d.split('-').reverse().join('/') : '';
  function pinta() {
    const L = $('#lgLista'); if (!L) return;
    const f = ITENS.filter(i => (tipo === 'Todos' || i.tipo.startsWith(tipo)) && (!q || (i.id + ' ' + i.titulo + ' ' + i.muda + ' ' + (i.pontos || []).join(' ')).toLowerCase().includes(q)));
    L.innerHTML = f.length ? f.map(i => '<div class="card lg"><div class="nmeta"><span class="ntag">' + esc(i.tipo) + '</span> <span class="ntag ' + (i.situacao === 'vigente' ? 'ok' : 'rev') + '">' + esc(i.situacao) + '</span></div>' +
      '<h3>' + esc(i.id) + '</h3><p class="csub">' + esc(i.titulo) + '</p><p><b>O que muda para você:</b> ' + esc(i.muda) + '</p>' +
      ((i.pontos || []).length ? '<ul class="ck">' + i.pontos.map(p => '<li>' + esc(p) + '</li>').join('') + '</ul>' : '') +
      (i.revisao ? '<p class="note"><b>Em revisão:</b> ' + esc(i.revisao) + '</p>' : '') +
      '<p style="margin-top:10px"><a class="btn alt sm" href="' + esc(i.link) + '" target="_blank" rel="noopener">Texto oficial · ' + esc(i.fonte) + ' ↗</a></p></div>').join('') : '<p class="csub">Nada encontrado.</p>';
  }
  function chips() {
    const ts = ['Todos'].concat([...new Set(ITENS.map(i => i.tipo.replace(/ \(revogada\)/, '')))]);
    $('#lgTipo').innerHTML = ts.map(t => '<button type="button" class="' + (t === tipo ? 'on' : '') + '" data-t="' + esc(t) + '">' + esc(t) + '</button>').join('');
  }
  fetch('/dados/biblioteca.json').then(r => r.json()).then(d => {
    ITENS = d.itens; $('#lgAtualizado').textContent = 'Biblioteca conferida em ' + fmt(d.atualizado) + '. ' + ITENS.length + ' itens.';
    chips(); pinta();
  }).catch(() => { $('#lgLista').innerHTML = '<p class="csub">Biblioteca indisponível agora.</p>'; });
  $('#lgTipo').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; tipo = b.dataset.t; chips(); pinta(); });
  $('#lgBusca').addEventListener('input', e => { q = e.target.value.trim().toLowerCase(); pinta(); });
})();
