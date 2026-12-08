/* Motor das comparações do site público. Todos os números vêm de dados/taxas.json (Banco Central). */
(function (g) {
  'use strict';
  const C = {};
  C.am = aa => Math.pow(1 + aa / 100, 1 / 12) - 1;             // % a.a. -> fração a.m.
  C.pmt = (pv, i, n) => i === 0 ? pv / n : pv * i / (1 - Math.pow(1 + i, -n));
  C.IOF = 0.0338;                                              // IOF máximo PF: 0,38% + 0,0082%/dia (teto 365 dias)
  C.FUNDO_RESERVA = 2;                                         // % típico (premissa)
  C.IR_LONGO = 0.15;                                           // IR renda fixa > 720 dias

  // Taxa mensal de inflação (deflator para "valores de hoje")
  C.ipcaM = T => C.am(T.series.ipca12.valor);

  // Consórcio: parcelas corrigidas pelo índice do grupo (≈ inflação). Em valores de hoje, total = carta × (1 + adm + fundo).
  C.consorcio = function (valor, adm, prazo, fr) {
    fr = fr == null ? C.FUNDO_RESERVA : fr;
    const total = valor * (1 + (adm + fr) / 100);
    return { tipo: 'consorcio', total, parcela: total / prazo, prazo, custo: total - valor };
  };

  // Financiamento Price com taxa nominal fixa (% a.a.), entrada, IOF opcional. Total trazido a valores de hoje pelo IPCA.
  C.financiamento = function (T, valor, taxaAA, prazo, entradaPct, iof) {
    const ent = valor * (entradaPct || 0) / 100, fin = (valor - ent) * (1 + (iof ? C.IOF : 0));
    const i = C.am(taxaAA), p = C.pmt(fin, i, prazo), d = C.ipcaM(T);
    let real = ent, nominal = ent;
    for (let t = 1; t <= prazo; t++) { real += p / Math.pow(1 + d, t); nominal += p; }
    return { tipo: 'financiamento', total: real, nominal, parcela: p, prazo, entrada: ent, custo: real - valor };
  };

  // Empréstimo mensal (% a.m.) — para home equity, que é divulgado ao mês
  C.emprestimoAM = function (T, valor, taxaAM, prazo, iof) {
    return C.financiamento(T, valor, (Math.pow(1 + taxaAM / 100, 12) - 1) * 100, prazo, 0, iof);
  };

  // Juntar investindo no CDI (líquido de IR) a mesma parcela do consórcio. Retorno real = acima da inflação.
  C.investir = function (T, valor, parcela) {
    const cdiL = C.am(T.series.cdi.valor) * (1 - C.IR_LONGO), d = C.ipcaM(T);
    const r = (1 + cdiL) / (1 + d) - 1;
    const n = Math.ceil(Math.log(1 + valor * r / parcela) / Math.log(1 + r));
    return { tipo: 'investir', meses: n, total: n * parcela, parcela, rReal: r };
  };

  C.economia = (cons, alt) => 1 - cons.total / alt.total;

  // Casos de comparação padrão por segmento (premissas visíveis no site)
  C.casos = function (T) {
    const S = T.series, seg = T.extras.consorcio.segmentos, he = T.extras.home_equity;
    const out = [];
    const add = (segId, nome, alts) => {
      const s = seg[segId], cons = C.consorcio(s.cartaMedia, s.taxaAdm, s.prazo);
      out.push({ segId, nome, valor: s.cartaMedia, prazo: s.prazo, taxaAdm: s.taxaAdm, cons, inv: C.investir(T, s.cartaMedia, cons.parcela),
        alts: alts.map(a => Object.assign({}, a, { r: a.f(s), econ: 0 })).map(a => (a.econ = C.economia(cons, a.r), a)) });
    };
    add('imovel', 'Imóvel', [
      { id: 'sfh', nome: 'Financiamento SFH', nota: `${fmtP(S.sfh.valor)} a.a., 20% de entrada, 360 meses`, f: s => C.financiamento(T, s.cartaMedia, S.sfh.valor, 360, 20) },
      { id: 'sfi', nome: 'Financiamento SFI (taxa de mercado)', nota: `${fmtP(S.sfi.valor)} a.a., 20% de entrada, 360 meses`, f: s => C.financiamento(T, s.cartaMedia, S.sfi.valor, 360, 20) },
      { id: 'he', nome: 'Home equity', nota: `${fmtP(he.valor)} a.m., 240 meses, com IOF`, f: s => C.emprestimoAM(T, s.cartaMedia, he.valor, 240, true) }]);
    add('auto', 'Carro', [
      { id: 'veic', nome: 'Financiamento de veículo', nota: `${fmtP(S.veiculos.valor)} a.a., 20% de entrada, 60 meses, com IOF`, f: s => C.financiamento(T, s.cartaMedia, S.veiculos.valor, 60, 20, true) },
      { id: 'cons', nome: 'Consignado (média)', nota: `${fmtP(S.cons_tot.valor)} a.a., 84 meses, com IOF`, f: s => C.financiamento(T, s.cartaMedia, S.cons_tot.valor, 84, 0, true) }]);
    add('moto', 'Moto', [
      { id: 'veic', nome: 'Financiamento de veículo', nota: `${fmtP(S.veiculos.valor)} a.a., 20% de entrada, 48 meses, com IOF`, f: s => C.financiamento(T, s.cartaMedia, S.veiculos.valor, 48, 20, true) },
      { id: 'cdc', nome: 'CDC / crediário', nota: `${fmtP(S.cdc_bens.valor)} a.a., 24 meses, com IOF`, f: s => C.financiamento(T, s.cartaMedia, S.cdc_bens.valor, 24, 0, true) }]);
    add('pesados', 'Caminhão e pesados', [
      { id: 'veic', nome: 'Financiamento de veículo (proxy)', nota: `${fmtP(S.veiculos.valor)} a.a., 20% de entrada, 60 meses, com IOF`, f: s => C.financiamento(T, s.cartaMedia, S.veiculos.valor, 60, 20, true) }]);
    add('servicos', 'Serviços (reforma, estudo, festa)', [
      { id: 'cons', nome: 'Consignado servidor', nota: `${fmtP(S.cons_pub.valor)} a.a., 36 meses, com IOF`, f: s => C.financiamento(T, s.cartaMedia, S.cons_pub.valor, 36, 0, true) },
      { id: 'pes', nome: 'Crédito pessoal', nota: `${fmtP(S.pessoal.valor)} a.a., 24 meses, com IOF`, f: s => C.financiamento(T, s.cartaMedia, S.pessoal.valor, 24, 0, true) },
      { id: 'cdc', nome: 'CDC / crediário', nota: `${fmtP(S.cdc_bens.valor)} a.a., 24 meses, com IOF`, f: s => C.financiamento(T, s.cartaMedia, S.cdc_bens.valor, 24, 0, true) }]);
    return out;
  };
  // Manchete: maior economia contra financiamentos de compra do bem (SFH, SFI, veículo) — não contra cartão/pessoal
  C.manchete = function (T) {
    let best = null;
    C.casos(T).forEach(c => c.alts.filter(a => ['sfh', 'sfi', 'veic'].includes(a.id)).forEach(a => { if (!best || a.econ > best.econ) best = { econ: a.econ, caso: c, alt: a }; }));
    return best;
  };
  // Chance de contemplação por lance: distribuição triangular (menor, médio, maior lance vencedor) + sorteio
  C.tri = function (x, a, c, b) {
    if (b <= a) return x >= a ? 1 : 0; c = Math.min(Math.max(c, a), b);
    if (x <= a) return 0; if (x >= b) return 1;
    return x <= c ? (x - a) ** 2 / ((b - a) * ((c - a) || 1e-9)) : 1 - (b - x) ** 2 / ((b - a) * ((b - c) || 1e-9));
  };
  C.chance = (lance, min, med, max, sorteio) => { const p = C.tri(lance, min, med, max), s = (sorteio || 0) / 100; return p + (1 - p) * s; };
  function fmtP(v) { return v.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + '%'; }
  C.fmtP = fmtP;
  g.Core = C;
})(typeof window !== 'undefined' ? window : globalThis);
