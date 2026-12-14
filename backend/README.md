# Backend da Lancerta (opcional, plano gratuito do Render)
Recebe (1) resultados de assembleia enviados por usuários e (2) interesse de parceiros. **Nada é publicado sem revisão.**
- Rotas públicas: `POST /api/assembleias`, `POST /api/parceiros`, `GET /health`.
- Moderação (cabeçalho `Authorization: Bearer $ADMIN_TOKEN`): `GET /admin/pendentes`, `POST /admin/aprovar/:id`, `/admin/rejeitar/:id`, `/admin/apagar/:id` (pedido de exclusão, LGPD), `GET /admin/exportar` (aprovados, mesmo esquema do pipeline: salvar em `pipeline/aprovados.json` e rodar `ingest_assembleias.py`).
- LGPD: não grava IP, CPF, nome ou número de contrato. Resultados: administradora, grupo, data, lance. Parceiros: nome e contato, só para retorno.
- Plano gratuito: serviço dorme após inatividade e **o disco é efêmero**; exportar os aprovados com frequência. Se a demanda justificar, migrar para banco gerenciado.
- Para ativar: criar Web Service Node (plano Free) com `rootDir: backend`, `startCommand: node server.js`, variáveis `ADMIN_TOKEN` e `ALLOW_ORIGIN`; depois `LANCERTA_API=https://<servico>.onrender.com python3 site/gerar_paginas.py` e publicar o site.

## Exportação mensal (obrigatória)
O disco do plano gratuito é efêmero: tudo se perde em deploy, reinício ou quando o serviço é recriado. **Uma vez por mês** (e antes de qualquer deploy), rode `ADMIN_TOKEN=... ./exportar.sh` e guarde o arquivo fora do Render. `GET /admin/exportar-tudo` devolve todos os registros (exige `Authorization: Bearer $ADMIN_TOKEN`); `GET /admin/exportar` devolve só os resultados de assembleia aprovados.
Resultados de assembleia guardam apenas administradora, grupo, data, tipo (lance/sorteio) e percentual. Parceiros: nome e contato informados por eles, só para retorno.
