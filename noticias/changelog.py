#!/usr/bin/env python3
"""Compara o estado atual de noticias.json/legislacao.json com o da última execução e escreve atualizacoes/ultima.md
com os itens NOVOS (e mudanças de situação na legislação). Guarda o estado em atualizacoes/estado.json.
Imprime 'novos=N' na última linha."""
import os, json
from datetime import datetime, timezone, timedelta
H = os.path.dirname(os.path.abspath(__file__)); R = os.path.join(H, '..')
EST = os.path.join(R, 'atualizacoes', 'estado.json'); OUT = os.path.join(R, 'atualizacoes', 'ultima.md')
BRT = timezone(timedelta(hours=-3))
noti = json.load(open(os.path.join(R, 'site', 'dados', 'noticias.json')))
leg = json.load(open(os.path.join(R, 'site', 'dados', 'legislacao.json')))
antes = json.load(open(EST)) if os.path.exists(EST) else None
agora = datetime.now(BRT).strftime('%d/%m/%Y %H:%M')
L = [f'# Atualização de notícias e legislação — {agora} (horário de Brasília)', '']
novos = 0
if antes is None:
    L.append('Primeira execução: estado inicial gravado. Todos os itens abaixo são a carga inicial.')
ids_n = set(antes['noticias']) if antes else set()
ids_l = antes['legislacao'] if antes else {}
nn = [i for i in noti['itens'] if i['id'] not in ids_n]
nl = [i for i in leg['itens'] if i['id'] not in ids_l]
ml = [i for i in leg['itens'] if i['id'] in ids_l and ids_l[i['id']] != i.get('situacao', '')]
if antes is not None:
    novos = len(nn) + len(nl) + len(ml)
    L.append(f'Novos: {len(nn)} notícias, {len(nl)} itens de legislação; {len(ml)} mudanças de situação.')
    L.append('')
if nn:
    L.append('## Notícias novas'); L += [f"- {i['data_br']} · {i['fonte']} · [{i['titulo']}]({i['link']})" for i in nn]; L.append('')
if nl:
    L.append('## Legislação nova'); L += [f"- {i['casa']} · {i['numero']} · [{i['titulo'][:160]}]({i['link']}) — {i['situacao']}" for i in nl]; L.append('')
if ml:
    L.append('## Mudanças de situação'); L += [f"- {i['casa']} · {i['numero']}: {ids_l[i['id']] or '—'} → {i['situacao']} — [link]({i['link']})" for i in ml]; L.append('')
if antes is not None and novos == 0: L.append('Nada novo desde a última execução.')
falhas = [s['fonte'] for s in noti.get('fontes', []) + leg.get('fontes', []) if not s.get('ok')]
if falhas: L += ['', 'Fontes que não responderam nesta execução: ' + ', '.join(sorted(set(falhas))) + '.']
open(OUT, 'w').write('\n'.join(L) + '\n')
json.dump({'noticias': sorted(set(ids_n) | {i['id'] for i in noti['itens']}),
           'legislacao': {**ids_l, **{i['id']: i.get('situacao', '') for i in leg['itens']}}}, open(EST, 'w'), ensure_ascii=False, indent=0)
print('novos=' + str(novos if antes is not None else len(noti['itens']) + len(leg['itens'])))
