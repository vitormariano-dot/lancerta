# Lancerta (nome provisório)

Consórcio tratado como crédito: CET-equivalente de cada cota vs. taxas médias do Banco Central, simulador de lance (embutido + dinheiro), chance de contemplação pelo histórico do grupo, ranking de cotas e fluxo de caixa com plano de lances.

- `index.html` — landing page comercial
- `app.html` + `app.js` — app demo (perfis múltiplos no `localStorage`, nada é enviado a servidor)
- `engine.js` — motor de cálculo (TIR, CET com IOF, distribuição triangular de lances, ranking, fluxo)

Site estático, sem build. Todos os dados exibidos na demo são **fictícios**.

Aviso: ferramenta educativa de cálculo; não é recomendação de investimento nem oferta de crédito ou de consórcio.

A aba **Bem** simula a troca do bem de referência da cota (carta, saldo, parcela, CET e caixa), com a regra documentada (Lei 11.795/2008 e Resolução BCB 285/2023). Os números da demo são fictícios.
