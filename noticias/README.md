# Notícias e legislação em andamento (Lancerta)

Páginas: `/noticias/` (notícias + seção "Legislação em andamento") e o bloco "Últimas notícias" na home.

## Arquivos
- `coletar_noticias.py` → `site/dados/noticias.json`. Fontes: Google Notícias RSS (consultas consórcio, Selic/Copom, consignado, educação financeira, site:gov.br), notas à imprensa do Banco Central, Agência Brasil (economia), InfoMoney, Estadão (economia), g1 Economia, Agência Gov. Guarda só título, fonte, data, trecho curto (quando o feed traz) e link para a matéria original.
- `coletar_legislacao.py` → `site/dados/legislacao.json`. Fontes: dados abertos da Câmara (`/api/v2/proposicoes?keywords=`), dados abertos do Senado (`/dadosabertos/processo?termo=`), busca de normativos do BCB/CMN e notas à imprensa do BCB. Campos: número, casa, assunto, autor, situação/última tramitação, datas, impacto possível (análise nossa, rotulada) e link oficial.
- `changelog.py` → `atualizacoes/ultima.md` (itens novos e mudanças de situação desde a execução anterior) e `atualizacoes/estado.json`.
- `../atualizar_noticias_legislacao.sh` → ponto de entrada único.

## Rotina
Rodar `./atualizar_noticias_legislacao.sh` (diário). É idempotente: se nada mudou, imprime "nada mudou" e sai com 0.
Se mudou, regera as páginas e grava `atualizacoes/para_publicar.txt` com os arquivos a publicar.

**Commit/push:** este ambiente não tem credencial git, então o script só faz commit/push se houver um repositório git com remoto configurado. Caso contrário, quem executa a rotina publica os arquivos listados pelo conector do GitHub e dispara o deploy manual no Render (serviço `srv-dc7ipogn74is73bc0q4g`). Depois, confira https://lancerta.onrender.com/noticias/.

O site é estático: a atualização só aparece depois de publicar e fazer o deploy. Uma atualização mais frequente que a rotina diária exigiria um processo agendado com acesso de escrita ao repositório (ou um backend), o que não existe hoje no plano gratuito.

## Cuidados
- "Consórcio" também significa consórcio público/empresarial; o coletor descarta esses sentidos.
- Google Notícias: só entram veículos de uma lista de fontes conhecidas; links do Google mudam a cada leitura, por isso o coletor reaproveita id e link de títulos já vistos.
- Se uma fonte falhar, o conteúdo anterior dela é mantido.
