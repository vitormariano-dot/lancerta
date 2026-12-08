# Lancerta (nome provisório)

Site comercial estático sobre consórcio: o que é, simulador consórcio x financiamento x investir, comparações com as taxas médias do Banco Central, como funciona o lance, preços, segurança e FAQ.

- `index.html` + `site.js` + `core.js` + `site.css` — site público (abas; a última é a área privada)
- `dados/pesquisa.json` e `dados/administradoras.json` — números da pesquisa (simulação 300 mil/100 mil, 130 administradoras). **Para atualizar:** `python3 importar_pesquisa.py /caminho/da/pesquisa`.
- `dados/taxas.json` — taxas do Banco Central (SGS) e médias de consórcio. **Para atualizar:** `python3 atualizar_taxas.py` e faça commit/push.
- `dados/privado.enc.json` — conteúdo privado **criptografado** (AES-GCM 256, chave derivada por PBKDF2-SHA256, 600 mil iterações). A senha e o texto claro não ficam neste repositório.
- `app.html` / `app.js` / `engine.js` — painel avançado (beta) com dados de exemplo fictícios, salvos só no navegador.

Ferramenta educativa de cálculo; não é recomendação de investimento, não é instituição financeira e não garante contemplação.
