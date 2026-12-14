#!/bin/bash
# Rotina mensal: roda os coletores, acumula o histórico (Ferraz mostra só 3 meses) e regera site/dados/assembleias.json.
# Solução é coletada só para uso local (termos proíbem publicar) e nunca entra no JSON público.
set -e
cd "$(dirname "$0")"
bash /workspace/pesquisa-consorcio/assembleias/coletores/coletar_tudo.sh
python3 ingest_assembleias.py
