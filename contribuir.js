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
        M.textContent = x.ok ? (rota === '/api/assembleias' || rota === '/api/promocoes' ? 'Recebido! Vai para revisão antes de aparecer no site.' : 'Recebido! Obrigado. Guardamos só o que você informou, para este fim.') : 'Não foi possível enviar agora (' + x.status + '). Tente mais tarde.';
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
  ligar('#caForm', '#caMsg', '/api/cartas', () => {
    const d = { lado: $('#caLado').value, segmento: $('#caSeg').value, valor_aprox: $('#caVal').value, uf: $('#caUF').value, contato: $('#caCont').value.trim(), consentimento: $('#caOk').checked, site: $('#caSite').value };
    if (!d.lado || !d.segmento || !d.uf) return { erro: 'Escolha se quer comprar ou vender, o segmento e a UF.' };
    if (!(+d.valor_aprox >= 1000)) return { erro: 'Informe o valor aproximado da carta.' };
    if (d.contato.length < 6) return { erro: 'Informe um e-mail ou WhatsApp para retorno.' };
    if (/\d{3}\.\d{3}\.\d{3}-\d{2}/.test(d.contato)) return { erro: 'Não envie CPF.' };
    if (!d.consentimento) return { erro: 'Marque a autorização (LGPD).' };
    return { dados: d };
  });
  ligar('#prForm', '#prMsg', '/api/promocoes', () => {
    const d = { administradora: $('#prAdm').value.trim(), titulo: $('#prTit').value.trim(), validade: $('#prVal').value, link: $('#prLink').value.trim(), contato: $('#prCont').value.trim(), consentimento: $('#prOk').checked, site: $('#prSite').value };
    if (!d.administradora || !d.titulo) return { erro: 'Informe a administradora e o título da promoção.' };
    if (!/^https:\/\/\S+$/.test(d.link)) return { erro: 'Informe o link oficial começando com https://.' };
    if (!d.validade || d.validade < new Date().toISOString().slice(0, 10)) return { erro: 'Informe a data de validade (não pode ser passada).' };
    if (d.contato.length < 6) return { erro: 'Informe um contato para confirmarmos.' };
    if (!d.consentimento) return { erro: 'Marque a autorização (LGPD).' };
    return { dados: d };
  });
  document.querySelectorAll('.jForm').forEach((F, k) => {
    const M = F.querySelector('.jMsg'); F.id = F.id || 'jf' + k; F.querySelector('.jMsg').id = 'jm' + k;
    ligar('#' + F.id, '#jm' + k, '/api/interesse', () => {
      const d = { tema: F.dataset.tema, contato: F.querySelector('.jCont').value.trim(), consentimento: F.querySelector('.jOk').checked, site: F.querySelector('.jSite').value };
      if (d.contato.length < 6) return { erro: 'Informe um e-mail ou WhatsApp.' };
      if (!d.consentimento) return { erro: 'Marque a autorização (LGPD).' };
      return { dados: d };
    });
  });
})();
