/* Formulários de contribuição (resultado de assembleia) e de interesse de parceiro.
   Enviam JSON para a API definida em <meta name="lancerta-api" content="https://...">. Sem API configurada, o formulário só valida e avisa. */
(function () {
  'use strict';
  const $ = s => document.querySelector(s);
  const API = ((document.querySelector('meta[name="lancerta-api"]') || {}).content || '').replace(/\/$/, '');
  function ligar(form, msg, rota, montar) {
    const F = $(form), M = $(msg); if (!F) return;
    F.addEventListener('submit', async e => {
      e.preventDefault(); M.textContent = '';
      const r = montar(); if (r.erro) { M.textContent = r.erro; return; }
      if (!API) { M.textContent = 'Recebimento ainda não está no ar. Seus dados não foram enviados nem guardados.'; return; }
      M.textContent = 'Enviando…';
      try {
        const x = await fetch(API + rota, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(r.dados) });
        M.textContent = x.ok ? 'Recebido! Vai para revisão antes de aparecer no site.' : 'Não foi possível enviar agora (' + x.status + '). Tente mais tarde.';
        if (x.ok) F.reset();
      } catch (_) { M.textContent = 'Sem conexão com o serviço de recebimento. Tente mais tarde.'; }
    });
  }
  ligar('#asForm', '#fMsg', '/api/assembleias', () => {
    const d = { administradora: $('#fAdm').value.trim(), grupo: $('#fGrupo').value.trim(), data_assembleia: $('#fData').value, tipo_lance: $('#fTipo').value, percentual_vencedor: $('#fPct').value, fonte_url: $('#fFonte').value.trim(), site: $('#fSite').value };
    if (!d.administradora || !/^\d{1,8}$/.test(d.grupo)) return { erro: 'Informe a administradora e o número do grupo (só números).' };
    if (!d.data_assembleia || d.data_assembleia > new Date().toISOString().slice(0, 10)) return { erro: 'Informe a data da assembleia (não pode ser futura).' };
    if (d.tipo_lance === 'lance' && !(+d.percentual_vencedor > 0 && +d.percentual_vencedor <= 100)) return { erro: 'Informe o lance vencedor em % da carta (de 0,1 a 100).' };
    if (/\d{3}\.?\d{3}\.?\d{3}-?\d{2}/.test(d.administradora + d.fonte_url)) return { erro: 'Não envie CPF ou dados pessoais.' };
    if (!$('#fOk').checked) return { erro: 'Marque a autorização para publicar.' };
    return { dados: d };
  });
  ligar('#paForm', '#pMsg', '/api/parceiros', () => {
    const d = { nome: $('#pNome').value.trim(), contato: $('#pCont').value.trim(), volume: $('#pVol').value, administradoras: $('#pAdm').value.trim(), site: $('#pSite').value };
    if (!d.nome || !d.contato) return { erro: 'Informe nome e um contato.' };
    if (!$('#pOk').checked) return { erro: 'Marque a autorização (LGPD).' };
    return { dados: d };
  });
})();
