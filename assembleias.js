/* Página "Resultados de assembleias": lê dados/assembleias.json (gerado por pipeline/ingest_assembleias.py). */
(function () {
  'use strict';
  const $ = s => document.querySelector(s);
  if (!$('#asTab')) return;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const f = v => v == null ? '—' : v.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%';
  const dt = s => s.split('-').reverse().join('/');
  let D;
  fetch('/dados/assembleias.json').then(r => r.json()).then(d => { D = d; iniciar(); }).catch(e => { $('#asNota').textContent = 'Não foi possível carregar os resultados agora.'; console.warn(e); });
  function iniciar() {
    $('#asKpis').innerHTML = [[D.grupos.length, 'grupos com resultado'], [D.administradoras.length, 'administradoras cobertas'], [D.grupos.reduce((s, g) => s + g.assembleias, 0), 'assembleias registradas']].map(k => `<div class="card"><div class="big grn">${k[0]}</div><p class="csub">${k[1]}</p></div>`).join('');
    const c = D.cobertura;
    $('#asCob').innerHTML = `<p><b>${D.grupos.length} grupos</b> de <b>${D.administradoras.length} administradoras</b> têm resultado aqui, vindos de páginas públicas. Em ${dt(c.pesquisa_em)} pesquisamos as ${c.administradoras_autorizadas} administradoras autorizadas: só <b>${c.publicam_aberto}</b> publicam o resultado de forma aberta, e elas somam cerca de <b>${String(c.pct_cotas_que_publicam_aberto).replace('.', ',')}% das cotas ativas</b>.</p>
      <div class="tw"><table><thead><tr><th>Fonte</th><th>Grupos</th><th>Período coberto</th><th>Assembleias</th></tr></thead><tbody>${D.administradoras.map(a => `<tr><th><a href="${esc(a.fonte)}" rel="noopener nofollow" target="_blank">${esc(a.administradora)}</a></th><td>${a.grupos}</td><td>${dt(a.primeira)} a ${dt(a.ultima)}</td><td>${a.assembleias}</td></tr>`).join('')}</tbody></table></div>
      <p><b>Não cobrimos as maiores:</b> ${c.maiores_sem_publicacao_aberta.map(esc).join(', ')}. ${esc(c.nota)} <a href="#enviar">Enviar o resultado do seu grupo</a>.</p>
      <p class="note">Segmento (imóvel, carro…) não é informado por essas fontes e por isso não aparece. Números de cota não são coletados nem exibidos. A administradora Ferraz mostra só os últimos 3 meses: guardamos o histórico a cada coleta. Uma administradora cujos termos de uso proíbem a reprodução foi avaliada e não é publicada aqui.</p>`;
    $('#asAdm').insertAdjacentHTML('beforeend', D.administradoras.map(a => `<option>${esc(a.administradora)}</option>`).join(''));
    $('#asAdm').addEventListener('change', tab); $('#asBusca').addEventListener('input', tab); tab();
  }
  function tab() {
    const a = $('#asAdm').value, q = $('#asBusca').value.trim();
    const rs = D.grupos.filter(g => (!a || g.administradora === a) && (!q || g.grupo.indexOf(q) === 0)).sort((x, y) => y.ultima_assembleia.localeCompare(x.ultima_assembleia)).slice(0, 150);
    $('#asTab').innerHTML = '<thead><tr><th>Grupo</th><th>Última assembleia</th><th>Assembleias</th><th>Menor lance</th><th>Lance mediano</th><th>Maior lance</th><th>Contemplados por lance</th><th>Por sorteio</th><th>Fonte</th></tr></thead><tbody>' +
      rs.map(g => `<tr><th>${esc(g.administradora)} · ${esc(g.grupo)}</th><td>${dt(g.ultima_assembleia)}</td><td>${g.assembleias}</td><td>${f(g.lance_min)}</td><td>${f(g.lance_mediano)}</td><td>${f(g.lance_max)}</td><td>${g.contemplados_lance}</td><td>${g.contemplados_sorteio}</td><td>${g.fontes[0] ? `<a href="${esc(g.fontes[0])}" rel="noopener nofollow" target="_blank">ver</a>` : '—'}</td></tr>`).join('') + '</tbody>';
    $('#asNota').textContent = `Mostrando ${rs.length} de ${D.grupos.filter(g => (!a || g.administradora === a) && (!q || g.grupo.indexOf(q) === 0)).length} grupos (mais recentes primeiro). Dados gerados em ${dt(D.gerado_em)}. ${D.aviso}`;
  }
})();
