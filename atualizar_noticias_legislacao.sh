#!/bin/bash
# Atualiza Notícias e Legislação em andamento do site Lancerta.
# 1) coleta (RSS/APIs públicas)  2) regera as páginas  3) escreve atualizacoes/ultima.md com o que é NOVO
# 4) empacota os arquivos que mudaram em atualizacoes/para_publicar.txt (para commit/push)  5) sai limpo se nada mudou.
# Commit/push: este ambiente NÃO tem credencial git. Se houver um remoto git configurado (git push funciona), o script
# faz commit e push sozinho; senão deixa a lista em atualizacoes/para_publicar.txt e sai com código 0, e quem chamou
# publica pelo conector do GitHub e dispara o deploy manual no Render (srv-dc7ipogn74is73bc0q4g).
# Uso: ./atualizar_noticias_legislacao.sh        (idempotente: pode rodar todo dia)
set -u
cd "$(dirname "$0")"
mkdir -p atualizacoes
exec 9>atualizacoes/.lock
flock -n 9 || { echo "outra execução em andamento"; exit 0; }
LOG=atualizacoes/ultima-execucao.log
{
echo "== $(date '+%d/%m/%Y %H:%M') início"
python3 noticias/coletar_noticias.py || echo "aviso: coletor de notícias falhou"
python3 noticias/coletar_legislacao.py || echo "aviso: coletor de legislação falhou"
} > "$LOG" 2>&1

# impressão digital do conteúdo, ignorando o carimbo de hora da geração
fp() { python3 - "$1" <<'P'
import sys, json, hashlib
d = json.load(open(sys.argv[1])); d.pop('gerado_em', None); d.pop('fontes', None)
print(hashlib.sha1(json.dumps(d, sort_keys=True, ensure_ascii=False).encode()).hexdigest())
P
}
ANTES_N=$(cat atualizacoes/.fp_noticias 2>/dev/null || echo none); ANTES_L=$(cat atualizacoes/.fp_legislacao 2>/dev/null || echo none)
NOVO_N=$(fp site/dados/noticias.json); NOVO_L=$(fp site/dados/legislacao.json)

python3 noticias/changelog.py >> "$LOG" 2>&1
echo "$NOVO_N" > atualizacoes/.fp_noticias; echo "$NOVO_L" > atualizacoes/.fp_legislacao

if [ "$ANTES_N" = "$NOVO_N" ] && [ "$ANTES_L" = "$NOVO_L" ]; then
  echo "nada mudou desde a última execução"; : > atualizacoes/para_publicar.txt; exit 0
fi

( cd site && LANCERTA_API="${LANCERTA_API:-https://lancerta-api.onrender.com}" python3 gerar_paginas.py >/dev/null ) || { echo "erro ao gerar páginas"; exit 1; }
cat > atualizacoes/para_publicar.txt <<F
site/dados/noticias.json
site/dados/legislacao.json
site/noticias/index.html
site/index.html
atualizacoes/ultima.md
F
echo "mudou: arquivos para publicar em atualizacoes/para_publicar.txt"

if git rev-parse --is-inside-work-tree >/dev/null 2>&1 && git remote get-url origin >/dev/null 2>&1; then
  git add -A site/dados/noticias.json site/dados/legislacao.json site/noticias site/index.html atualizacoes/ultima.md
  git diff --cached --quiet || { git commit -qm "Atualiza notícias e legislação ($(date '+%d/%m/%Y'))" && git push -q origin HEAD && echo "commit e push feitos"; }
else
  echo "sem repositório git/credencial aqui: publique os arquivos listados pelo conector do GitHub e faça o deploy manual no Render"
fi
exit 0
