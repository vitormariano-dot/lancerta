#!/bin/sh
# Exporta TODOS os envios (pendentes, aprovados, parceiros) para um arquivo local. Rodar pelo menos 1x por mês:
# o disco do plano gratuito do Render é apagado a cada deploy/reinício.
# Uso: ADMIN_TOKEN=... ./exportar.sh [https://lancerta-api.onrender.com] [arquivo-saida.json]
API=${1:-https://lancerta-api.onrender.com}; OUT=${2:-backup-envios-$(date +%Y%m%d).json}
[ -n "$ADMIN_TOKEN" ] || { echo "defina ADMIN_TOKEN"; exit 1; }
curl -fsS -H "Authorization: Bearer $ADMIN_TOKEN" "$API/admin/exportar-tudo" -o "$OUT" && echo "salvo em $OUT ($(wc -c < "$OUT") bytes)"
