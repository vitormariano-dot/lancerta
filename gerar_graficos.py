#!/usr/bin/env python3
"""Gera site/dados/graficos.json a partir dos CSVs da pesquisa (nenhum número inventado).
Uso: python3 gerar_graficos.py [/caminho/pesquisa-consorcio]"""
import csv, json, os, sys, re
R = sys.argv[1] if len(sys.argv) > 1 else '/workspace/pesquisa-consorcio'
H = os.path.dirname(os.path.abspath(__file__))
DST = os.path.join(H, 'dados') if os.path.isdir(os.path.join(H, 'dados')) else os.path.join(H, 'site', 'dados')
rd = lambda f: list(csv.DictReader(open(os.path.join(R, f), encoding='utf-8-sig')))

def am(aa): return (1 + aa) ** (1 / 12) - 1
def taxa_aa(s): return float(re.match(r'([\d.]+)%', s).group(1)) / 100

sim = rd('simulacao-consorcio-vs-financiamento.csv')
def pick(bem, mod, cen):
    return next(r for r in sim if r['bem'] == bem and r['modalidade'] == mod and r['cenario'].startswith(cen))

def serie(r):
    n = int(r['prazo_meses']); C = float(r['valor']); mod = r['modalidade']
    if mod == 'Consórcio':
        p = float(r['total_pago_nominal']) / n; fl = [p] * n
    else:
        i = am(taxa_aa(r['taxa']))
        if 'SAC' in mod:
            a = C / n; fl = [a + (C - a * k) * i for k in range(n)]
        else:
            pmt = C * i / (1 - (1 + i) ** -n); fl = [pmt] * n
    tot = sum(fl); alvo = float(r['total_pago_nominal'])
    assert abs(tot - alvo) < max(5, alvo * 0.0005), (mod, r['cenario'], tot, alvo)
    cum, acc = [], 0.0
    for f in fl: acc += f; cum.append(round(acc))
    return {'modalidade': mod, 'cenario': r['cenario'], 'taxa': r['taxa'], 'prazo': n, 'parcela_inicial': float(r['parcela_inicial']),
            'total': alvo, 'total_real': float(r['total_pago_real_hoje']), 'fonte': r['fonte_taxa'], 'acumulado': cum, 'parcelas': [round(f, 2) for f in fl]}

im = [serie(pick('Imóvel', 'Consórcio', 'Taxa adm média do mercado')),
      serie(pick('Imóvel', 'Financiamento SAC', 'Taxa média de mercado')),
      serie(pick('Imóvel', 'Financiamento Price', 'Taxa média de mercado')),
      serie(pick('Imóvel', 'Financiamento SAC', 'Taxa média total'))]
ca = [serie(pick('Carro', 'Consórcio', 'Taxa adm média do mercado')),
      serie(pick('Carro', 'Financiamento Price', 'Taxa média aquisição')),  # 48 m: first match? handled below
      ]
# carro financiamento 60 meses (CDC de veículos)
ca[1] = serie(next(r for r in sim if r['bem'] == 'Carro' and r['modalidade'] == 'Financiamento Price' and r['prazo_meses'] == '60' and r['cenario'].startswith('Taxa média aquisição')))
ca.append(serie(next(r for r in sim if r['bem'] == 'Carro' and 'Banco do Brasil' in r['cenario'])))

# market share
rk = rd('ranking-administradoras.csv')
tot = sum(int(r['cotas_ativas']) for r in rk)
top = [{'nome': r['administradora'], 'cotas': int(r['cotas_ativas']), 'share': float(r['share_cotas_pct']), 'tipo': r['tipo_controlador_inferido'], 'data': r['data_base']} for r in rk[:10]]
outros = tot - sum(t['cotas'] for t in top)
seg = rd('mercado-segmentos.csv')
segmentos = [{'nome': r['segmento'], 'cotas': int(r['bcb_ultimo_cotas_ativas'])} for r in seg if r['segmento'] != 'TOTAL']
totseg = sum(s['cotas'] for s in segmentos)
for s in segmentos: s['share'] = round(100 * s['cotas'] / totseg, 2)

# lance x sorteio (Panorama BCB jun/2026)
pan = rd('panorama-bcb-jun2026-metricas.csv')
ls = {}
for r in pan:
    if r['grupo'] != 'Ativos Contemplados': continue
    m = r['metrica']
    mm = re.search(r'- (Total|Imóveis|Automóveis|Motocicletas|Outros Bens Móveis e Serviços)$', m)
    if not mm: continue
    k = mm.group(1); d = ls.setdefault(k, {})
    if 'por Lance' in m: d['lance'] = float(r['valor'])
    elif 'por Sorteio' in m: d['sorteio'] = float(r['valor'])
    else: d['total'] = float(r['valor'])
lance_sorteio = []
for k in ['Total', 'Imóveis', 'Automóveis', 'Motocicletas', 'Outros Bens Móveis e Serviços']:
    d = ls[k]; t = d.get('total') or d['lance'] + d['sorteio']
    lance_sorteio.append({'nome': k, 'lance_mil': d['lance'], 'sorteio_mil': d['sorteio'], 'total_mil': t,
                          'pct_lance': round(100 * d['lance'] / (d['lance'] + d['sorteio']), 1)})

out = {'fonte': 'Pesquisa Lancerta com dados do BCB: simulação consórcio x financiamento (grupos set/2026, SGS out/2026), ranking de administradoras (set/2026; Honda ago/2026), Panorama de Consórcios jun/2026',
       'imovel': {'valor': 300000, 'prazo': 200, 'series': im},
       'carro': {'valor': 100000, 'series': ca},
       'market_share': {'total_cotas': tot, 'top': top, 'outros_cotas': outros, 'outros_share': round(100 * outros / tot, 2), 'n_adm': len(rk)},
       'segmentos': segmentos,
       'lance_sorteio': lance_sorteio}
json.dump(out, open(os.path.join(DST, 'graficos.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
print('ok', DST, os.path.getsize(os.path.join(DST, 'graficos.json')))
for s in im + ca: print(s['modalidade'], s['cenario'][:40], s['prazo'], s['total'], s['acumulado'][-1])
print(lance_sorteio); print(top[:3], outros, segmentos)
