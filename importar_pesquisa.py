#!/usr/bin/env python3
"""Gera site/dados/pesquisa.json e site/dados/administradoras.json a partir de /workspace/pesquisa-consorcio/*.csv.
Rode de novo quando a pesquisa for refeita (scripts/build.py, taxas.py, simulacao.py da pesquisa)."""
import csv, json, os, sys
SRC = sys.argv[1] if len(sys.argv) > 1 else '/workspace/pesquisa-consorcio'
_h = os.path.dirname(os.path.abspath(__file__)); DST = os.path.join(_h, 'dados') if os.path.isdir(os.path.join(_h, 'dados')) else os.path.join(_h, 'site', 'dados')
rows = list(csv.DictReader(open(f'{SRC}/simulacao-consorcio-vs-financiamento.csv', encoding='utf-8-sig')))
def pick(bem, mod, cen=None, prazo=None):
    for r in rows:
        if r['bem'] == bem and r['modalidade'] == mod and (cen is None or cen in r['cenario']) and (prazo is None or r['prazo_meses'] == str(prazo)):
            return r
    raise SystemExit(f'linha não encontrada: {bem} {mod} {cen} {prazo}')
f = lambda r, k: float(r[k]) if r[k] else None
im_c = pick('Imóvel', 'Consórcio', 'média do mercado'); im_f = pick('Imóvel', 'Financiamento SAC', 'SFI')
im_t = pick('Imóvel', 'Financiamento SAC', 'total'); im_p = pick('Imóvel', 'Financiamento Price', 'SFI')
ca_c = pick('Carro', 'Consórcio', 'média do mercado'); ca_f = pick('Carro', 'Financiamento Price', 'veículos', 60)
seg = {r['segmento']: r for r in csv.DictReader(open(f'{SRC}/mercado-segmentos.csv', encoding='utf-8-sig'))}
adm = list(csv.DictReader(open(f'{SRC}/administradoras-bcb.csv', encoding='utf-8-sig')))
P = {
  'data': '2026-12-07', 'fonte': 'Pesquisa Lancerta com dados do BCB (grupos set/2026; SGS out/2026; Panorama jun/2026)',
  'imovel': {'valor': f(im_c, 'valor'), 'prazo': int(im_c['prazo_meses']), 'cons_total': f(im_c, 'total_pago_nominal'), 'cons_taxa': im_c['taxa'],
             'fin_total': f(im_f, 'total_pago_nominal'), 'fin_real': f(im_f, 'total_pago_real_hoje'), 'fin_taxa': im_f['taxa'], 'fin_fonte': im_f['fonte_taxa'],
             'econ_nominal': f(im_f, 'economia_consorcio_media_vs_este_nominal_pct'), 'econ_real': f(im_f, 'economia_consorcio_media_vs_este_real_pct'),
             'econ_total_nominal': f(im_t, 'economia_consorcio_media_vs_este_nominal_pct'), 'econ_total_real': f(im_t, 'economia_consorcio_media_vs_este_real_pct'),
             'econ_price_nominal': f(im_p, 'economia_consorcio_media_vs_este_nominal_pct'), 'claim': 40},
  'carro': {'valor': f(ca_c, 'valor'), 'prazo': int(ca_c['prazo_meses']), 'cons_total': f(ca_c, 'total_pago_nominal'), 'cons_taxa': ca_c['taxa'],
            'fin_total': f(ca_f, 'total_pago_nominal'), 'fin_real': f(ca_f, 'total_pago_real_hoje'), 'fin_taxa': ca_f['taxa'], 'fin_prazo': int(ca_f['prazo_meses']), 'fin_fonte': ca_f['fonte_taxa'],
            'econ_nominal': f(ca_f, 'economia_consorcio_media_vs_este_nominal_pct'), 'econ_real': f(ca_f, 'economia_consorcio_media_vs_este_real_pct'), 'claim': 30},
  'mercado': {'administradoras': len(adm), 'cotas_ativas': int(seg['TOTAL']['bcb_ultimo_cotas_ativas']), 'cotas_data': 'set/2026',
              'pct_contemplacoes_lance': 80, 'exclusao_pct': 48.8, 'exclusao_imoveis_pct': 54.3,
              'tx_imoveis_min': {'adm': 'Sicoob', 'tx': 9.2}, 'tx_imoveis_max': {'adm': 'Rodobens', 'tx': 25.3}}
}
json.dump(P, open(f'{DST}/pesquisa.json', 'w'), ensure_ascii=False, indent=1)
A = [{'n': a['nome'], 'c': a['cnpj_raiz_8'], 'uf': a['uf'], 'm': a['municipio'], 's': a['site_cadastrado_bcb'], 'cotas': int(a['cotas_ativas'] or 0), 'tx': float(a['taxa_adm_media_ponderada_pct']) if a['taxa_adm_media_ponderada_pct'] else None} for a in adm]
A.sort(key=lambda x: -x['cotas'])
json.dump({'data': '2026-12-07', 'fonte': 'https://olinda.bcb.gov.br/olinda/servico/Instituicoes_em_funcionamento/versao/v1/odata/SedesConsorcios', 'lista': A}, open(f'{DST}/administradoras.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(json.dumps(P, ensure_ascii=False)[:900]); print(len(A), 'administradoras')
