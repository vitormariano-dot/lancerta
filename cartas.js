/* Cartas contempladas: calculadora ilustrativa (entrada + saldo devedor) e UF do formulário. Tudo no navegador; nada é enviado. */
(function () {
  'use strict';
  const $ = s => document.querySelector(s);
  const brl = v => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
  const pc = v => v.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%';
  const uf = $('#caUF');
  if (uf) 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ').forEach(u => { const o = document.createElement('option'); o.value = o.textContent = u; uf.appendChild(o); });
  const F = $('#ccForm'); if (!F) return;
  // taxa mensal i tal que (carta - entrada - taxa) = soma de parcela/(1+i)^k, k=1..n
  function taxa(liquido, p, n) {
    if (liquido <= 0 || p * n <= liquido) return null;
    let lo = 0, hi = 1;
    const vp = i => i === 0 ? p * n : p * (1 - Math.pow(1 + i, -n)) / i;
    for (let k = 0; k < 80; k++) { const m = (lo + hi) / 2; (vp(m) > liquido) ? lo = m : hi = m; }
    return (lo + hi) / 2;
  }
  function calc(e) {
    if (e) e.preventDefault();
    const C = +$('#ccCarta').value, E = +$('#ccAgio').value, n = Math.round(+$('#ccN').value), p = +$('#ccP').value, T = +$('#ccT').value || 0, o = $('#ccOut');
    if (!(C > 0) || !(n >= 1) || !(p >= 0) || E < 0) { o.textContent = 'Preencha o valor da carta, as parcelas que faltam e o valor da parcela.'; return; }
    const tot = E + n * p + T, extra = tot / C - 1, i = taxa(C - E - T, p, n);
    let h = '<b>Desembolso total:</b> ' + brl(tot) + ' (entrada ' + brl(E) + ' + saldo devedor ' + brl(n * p) + (T ? ' + taxa ' + brl(T) : '') + ').<br>' +
      '<b>Sobre o valor da carta:</b> ' + (extra >= 0 ? pc(extra * 100) + ' a mais' : pc(-extra * 100) + ' a menos') + ' que o crédito recebido.<br>';
    h += i == null ? '<b>Taxa efetiva:</b> não calculável com estes números (o que você paga não supera o que recebe, ou a entrada passa da carta).' :
      '<b>Taxa efetiva do crédito:</b> cerca de ' + pc(i * 100 * 1) .replace('%', '') + '% ao mês (' + pc((Math.pow(1 + i, 12) - 1) * 100) + ' ao ano), sem reajuste do saldo.';
    o.innerHTML = h;
  }
  F.addEventListener('submit', calc); F.addEventListener('input', calc); calc();
})();
