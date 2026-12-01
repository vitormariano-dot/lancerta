/* Lancerta — motor de cálculo (roda 100% no navegador). Licença: proprietária, uso demo. */
(function (g) {
  'use strict';
  const E = {};

  // Taxas médias de referência (% a.m.) — médias BCB, pessoa física, set/2026 (séries SGS). Editáveis pelo usuário.
  E.BCB_REF = [
    { id: 'imob', nome: 'Financiamento imobiliário', taxa: 0.99 },
    { id: 'cons_serv', nome: 'Consignado servidor público', taxa: 1.81 },
    { id: 'cons_tot', nome: 'Consignado (média geral)', taxa: 2.11 },
    { id: 'pessoal', nome: 'Crédito pessoal não consignado', taxa: 6.42 },
    { id: 'cheque', nome: 'Cheque especial', taxa: 7.53 },
    { id: 'rotativo', nome: 'Rotativo do cartão', taxa: 15.29 }
  ];
  E.IOF_TETO = 0.0338; // 0,38% fixo + 0,0082%/dia, teto 3% ao ano → 3,38%

  E.npv = (flows, r) => flows.reduce((s, f, t) => s + f / Math.pow(1 + r, t), 0);
  E.irr = function (flows) {
    // procura um intervalo com troca de sinal numa grade (fluxos podem ter mais de uma troca)
    let lo = NaN, hi = NaN, flo, fhi;
    const grid = []; for (let r = -0.05; r <= 0.3; r += 0.0025) grid.push(r);
    for (let k = 0; k < grid.length - 1; k++) {
      const a = E.npv(flows, grid[k]), b = E.npv(flows, grid[k + 1]);
      if (isFinite(a) && isFinite(b) && a * b <= 0) { lo = grid[k]; hi = grid[k + 1]; flo = a; fhi = b; break; }
    }
    if (isNaN(lo)) return NaN;
    for (let i = 0; i < 200; i++) {
      const mid = (lo + hi) / 2, fm = E.npv(flows, mid);
      if (Math.abs(fm) < 1e-8) return mid;
      if (flo * fm < 0) { hi = mid; fhi = fm; } else { lo = mid; flo = fm; }
    }
    return (lo + hi) / 2;
  };
  E.anual = m => Math.pow(1 + m, 12) - 1;
  E.mensal = a => Math.pow(1 + a, 1 / 12) - 1;
  E.pmt = (pv, i, n) => i === 0 ? pv / n : pv * i / (1 - Math.pow(1 + i, -n));

  // Estado da cota após um lance (embPct em % da carta; din em R$)
  E.posLance = function (c, embPct, din, modo) {
    const fator = 1 + (c.taxaAdm + (c.fundoReserva || 0)) / 100;
    const total = c.carta * fator;
    const p0 = total / c.prazo;
    const rest = Math.max(1, c.prazo - c.pagas);
    const saldo = total * rest / c.prazo;
    const emb = Math.min(embPct, c.embutidoMax) / 100 * c.carta;
    const lance = emb + din;
    const lancePct = lance / c.carta * 100;
    const novoSaldo = Math.max(0, saldo - lance);
    let meses, parcela;
    if (modo === 'prazo') { parcela = p0; meses = Math.max(1, Math.ceil(novoSaldo / p0)); }
    else { meses = rest; parcela = novoSaldo / rest; }
    return { p0, rest, saldo, emb, din, lance, lancePct, novoSaldo, meses, parcela, cartaLiq: c.carta - emb };
  };

  // CET-equivalente da cota: TIR do crédito líquido recebido vs parcelas futuras (marginal, a partir de hoje).
  // Resultado real (sem correção) + versão nominal somando o índice de correção.
  E.cetCota = function (c, embPct, din, opts) {
    opts = opts || {};
    const s = E.posLance(c, embPct, din, opts.modo);
    let flows;
    if (opts.vida && c.pagas > 0) {
      // visão "vida inteira": inclui as parcelas já pagas antes da contemplação
      flows = []; for (let t = 0; t < c.pagas; t++) flows.push(-s.p0);
      flows.push(s.cartaLiq - s.din);
    } else flows = [s.cartaLiq - s.din];
    for (let t = 1; t <= s.meses; t++) flows.push(-s.parcela);
    let real = E.irr(flows);
    if (s.cartaLiq - s.din <= 0 && !opts.vida) real = NaN;
    const idx = E.mensal((opts.indiceAA != null ? opts.indiceAA : 4.5) / 100);
    const nominal = isFinite(real) ? (1 + real) * (1 + idx) - 1 : NaN;
    return Object.assign({}, s, { real, nominal, flows });
  };

  // CET de um empréstimo com IOF financiado (taxa nominal % a.m., n meses)
  E.cetEmprestimo = function (taxaAM, n, iof) {
    const P = 1000, i = taxaAM / 100, iofv = iof == null ? E.IOF_TETO : iof;
    const pm = E.pmt(P * (1 + iofv), i, n);
    const flows = [P]; for (let t = 1; t <= n; t++) flows.push(-pm);
    return E.irr(flows);
  };

  // Probabilidade de contemplação por lance — distribuição triangular do lance vencedor
  // (mín, média, máx das últimas assembleias) + chance de sorteio.
  E.triCDF = function (x, a, c, b) {
    if (b <= a) return x >= a ? 1 : 0;
    c = Math.min(Math.max(c, a), b);
    if (x <= a) return 0; if (x >= b) return 1;
    if (x <= c) return (x - a) * (x - a) / ((b - a) * (c - a || 1e-9));
    return 1 - (b - x) * (b - x) / ((b - a) * (b - c || 1e-9));
  };
  E.probAssembleia = function (c, lancePct, ajustePP) {
    const aj = ajustePP || 0, h = c.hist;
    const pl = E.triCDF(lancePct, h.min + aj, h.media + aj, h.max + aj);
    const s = (c.sorteioPct || 0) / 100;
    return pl + (1 - pl) * s;
  };
  E.probEm = (p, k) => 1 - Math.pow(1 - p, k);
  // Menor lance (% da carta) para atingir prob. alvo numa assembleia
  E.lanceParaProb = function (c, alvo, ajustePP) {
    for (let x = 0; x <= 100; x += 0.1) if (E.probAssembleia(c, x, ajustePP) >= alvo) return Math.round(x * 10) / 10;
    return NaN;
  };

  // Ranking: para cada cota, lance mínimo para a chance-alvo, usando embutido primeiro.
  E.ranking = function (cotas, ref, opts) {
    opts = opts || {};
    const alvo = opts.alvo || 0.7, aj = opts.ajustePP || 0;
    return cotas.filter(c => !c.contemplada).map(c => {
      const lp = E.lanceParaProb(c, alvo, aj);
      const embPct = Math.min(c.embutidoMax, isFinite(lp) ? lp : c.embutidoMax);
      const din = Math.max(0, ((isFinite(lp) ? lp : 0) - embPct) / 100 * c.carta);
      const r = E.cetCota(c, embPct, din, opts);
      const spread = isFinite(r.nominal) ? ref - r.nominal * 100 : -Infinity;
      return { cota: c, lancePct: lp, embPct, din, cet: r, spread, prob: E.probAssembleia(c, r.lancePct, aj) };
    }).sort((a, b) => (b.spread - a.spread) || (a.din - b.din));
  };

  // Fluxo de caixa mensal (horizonte n meses) com plano de lances
  E.fluxo = function (perfil, plano, n) {
    n = n || 24;
    const out = []; let caixa = perfil.reserva;
    const hoje = new Date(); const m0 = hoje.getMonth();
    const st = {};
    perfil.cotas.forEach(c => { st[c.id] = { contemplada: !!c.contemplada, parcela: E.posLance(c, 0, 0).p0 * (c.contemplada ? 1 : 1), fim: c.prazo - c.pagas }; });
    for (let t = 1; t <= n; t++) {
      let ent = perfil.renda, sai = perfil.despesas + (perfil.outrasDividas || 0);
      const mes = (m0 + t) % 12; // 0=jan
      if (perfil.decimo && mes === 11) ent += perfil.decimo;
      const rend = caixa > 0 ? caixa * (perfil.rendimentoAM || 0) / 100 : caixa * (perfil.custoNegativoAM || 8) / 100;
      const eventos = [];
      perfil.cotas.forEach(c => {
        const s = st[c.id];
        if (t <= s.fim) sai += s.parcela;
        (plano || []).filter(p => p.cotaId === c.id && p.mes === t && !s.contemplada).forEach(p => {
          const r = E.posLance(c, p.embPct, p.din, p.modo);
          sai += p.din; s.contemplada = true; s.parcela = r.parcela; s.fim = t + r.meses;
          eventos.push('Lance ' + c.nome);
          if (c.destino === 'caixa') s.creditoEm = t + (c.carencia || 6), s.credito = r.cartaLiq;
        });
        if (s.creditoEm === t) { ent += s.credito; eventos.push('Crédito liberado ' + c.nome); }
      });
      caixa = caixa + ent - sai + rend;
      out.push({ t, mes, ent, sai, rend, caixa, eventos });
    }
    return out;
  };


  // Troca do bem de referência
  // Hipótese alinhada à Res. BCB 285/2023 art. 30, § único, I: o saldo é recalculado
  // pelo percentual ainda não amortizado, já com taxa de administração e fundo de reserva.
  // Lei 11.795/2008 art. 24: o crédito do contemplado é o do bem na assembleia.
  E.bemFator = c => 1 + (Number(c.taxaAdm || 0) + Number(c.fundoReserva || 0)) / 100;
  E.bemFrac = function (c) {
    const n = Math.max(1, Number(c.prazo) || 1);
    const r = Math.max(1, n - (Number(c.pagas) || 0));
    return { n, r, f: r / n };
  };
  E.inferBem = function (c) {
    const fat = E.bemFator(c), fr = E.bemFrac(c);
    const p = Number(c.parcela) || (c.carta * fat / fr.n);
    return { C1: p * fr.n / fat, S1: p * fr.r, fat, n: fr.n, r: fr.r, p };
  };
  E.simBem = function (c, C1, travado, metodo) {
    const C0 = Number(c.carta) || 0, fat = E.bemFator(c), fr = E.bemFrac(c);
    const p0 = c.carta * fat / fr.n;
    const S0 = Number(c.saldoDev) || (C0 * fat * fr.f);
    const dC = C1 - C0, dS = dC * fat * fr.f;
    const Sperc = Math.max(0, C1 * fat * fr.f), Sinc = Math.max(0, S0 + dS);
    const S1 = metodo === 'saldo' ? Sinc : Sperc;
    const p1 = S1 / fr.r;
    const locked = !!(c.contemplada && travado);
    const carta = locked ? C0 : C1;
    const flows = [carta];
    for (let t = 1; t <= fr.r; t++) flows.push(-p1);
    const cet = flows[0] > 0 ? E.irr(flows) : NaN;
    return { C0, C1, S0, S1, p0, p1, dC, dS, fat, n: fr.n, r: fr.r, f: fr.f, carta, locked, cet, dParcela: p1 - p0, pag: p1 * fr.r, metodo: metodo === 'saldo' ? 'saldo' : 'perc' };
  };

  g.LancertaEngine = E;
})(typeof window !== 'undefined' ? window : globalThis);

