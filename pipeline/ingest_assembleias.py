#!/usr/bin/env python3
"""Pipeline de resultados de assembleia (Lancerta).
Entrada: CSVs dos coletores (colunas em SCHEMA.md) + envios de usuários JÁ APROVADOS (aprovados.json, mesmo esquema).
Saída: site/dados/assembleias.json (agregado por administradora e grupo; sem dados pessoais).
Regras: (1) SOLUÇÃO fica FORA de tudo que é publicado (termos de uso proíbem copiar/publicar; só local, em local/, até autorização por escrito);
(2) histórico persistido em historico/publico.csv (o Ferraz só mostra 3 meses); (3) sem número de cota em nenhuma saída pública (lista de colunas fechada);
(4) segmento vem vazio nas fontes e fica vazio ("não informado").
Uso: python3 ingest_assembleias.py [pasta_com_csvs]   (padrão: /workspace/pesquisa-consorcio/assembleias/amostras)"""
import csv, json, os, sys, glob, statistics, datetime, re
H = os.path.dirname(os.path.abspath(__file__))
SRC = sys.argv[1] if len(sys.argv) > 1 else '/workspace/pesquisa-consorcio/assembleias/amostras'
OUT = os.path.join(H, '..', 'site', 'dados', 'assembleias.json')
HIST = os.path.join(H, 'historico', 'publico.csv'); LOCAL = os.path.join(H, 'local', 'solucao_acumulado.csv')
os.makedirs(os.path.dirname(HIST), exist_ok=True); os.makedirs(os.path.dirname(LOCAL), exist_ok=True)
SO_LOCAL = ('solucao', 'solução', 'solucao')          # nunca publicar
def so_local(adm): a = (adm or '').lower(); return a.startswith('solu')
IGNORAR_ARQ = {'todas.csv', 'solucao.csv'}              # todas.csv duplica as demais; solucao.csv é tratado só em local/
COLUNAS = ['administradora', 'grupo', 'segmento', 'data_assembleia', 'tipo_lance', 'percentual_vencedor', 'qtd_contemplados', 'fonte_url', 'coletado_em']
TIPOS = {'sorteio', 'lance', 'livre', 'fixo', 'embutido', 'lance_livre', 'lance_fixo'}
rejeitadas = []

def valida(r, origem):
    try:
        if not r['administradora'].strip() or not str(r['grupo']).strip(): raise ValueError('administradora/grupo vazio')
        d = datetime.date.fromisoformat(r['data_assembleia'])
        if d > datetime.date.today() or d.year < 2015: raise ValueError('data fora do intervalo')
        t = r['tipo_lance'].strip().lower()
        if t not in TIPOS: raise ValueError('tipo de lance desconhecido: ' + t)
        p = r.get('percentual_vencedor', '')
        pv = None if p in ('', None) else float(p)
        if pv is not None and not (0 < pv <= 100): raise ValueError('percentual fora de 0-100')
        if t == 'sorteio': pv = None
        if not re.match(r'^https?://', r.get('fonte_url') or '') and origem != 'usuario': raise ValueError('sem fonte_url')
        return dict(administradora=r['administradora'].strip(), grupo=str(r['grupo']).strip(), segmento=(r.get('segmento') or '').strip().lower(), data=d.isoformat(), tipo='sorteio' if t == 'sorteio' else 'lance', pct=pv, n=int(float(r.get('qtd_contemplados') or 1)), fonte=r.get('fonte_url') or '', origem=origem)
    except Exception as e:
        rejeitadas.append((origem, r.get('administradora'), r.get('grupo'), str(e))); return None

linhas, vistos = [], set()
def chave(v): return (v['administradora'], v['grupo'], v['data'], v['tipo'], v['pct'])
def le_csv(f, origem):
    out = []
    with open(f, encoding='utf-8-sig') as fh:
        for r in csv.DictReader(fh):
            if 'cota' in r: r.pop('cota')                # nunca carregar número de cota
            v = valida({k: r.get(k, '') for k in COLUNAS}, origem)
            if v: out.append(v)
    return out
# 1) histórico já acumulado (persistência)
if os.path.exists(HIST):
    for v in le_csv(HIST, 'coleta'):
        if not so_local(v['administradora']) and chave(v) not in vistos: vistos.add(chave(v)); linhas.append(v)
# 2) coleta nova
for f in sorted(glob.glob(os.path.join(SRC, '*.csv'))):
    if os.path.basename(f) in IGNORAR_ARQ: print('não publicável / duplicado, pulado:', os.path.basename(f)); continue
    with open(f, encoding='utf-8-sig') as fh:
        rd = csv.DictReader(fh)
        if not rd.fieldnames or 'percentual_vencedor' not in rd.fieldnames:   # ex.: loteria_federal.csv tem outro esquema
            print('ignorado (esquema diferente):', os.path.basename(f)); continue
        for r in rd:
            v = valida(r, 'coleta')
            if not v or so_local(v['administradora']): continue
            k = chave(v)
            if k in vistos: continue
            vistos.add(k); linhas.append(v)
ap = os.path.join(H, 'aprovados.json')
if os.path.exists(ap):
    for r in json.load(open(ap, encoding='utf-8')):
        v = valida(r, 'usuario')
        if v and not so_local(v['administradora']):
            k = (v['administradora'], v['grupo'], v['data'], v['tipo'], v['pct'])
            if k not in vistos: vistos.add(k); linhas.append(v)

# Solução: acumula só em local/ (não entra em nenhuma saída publicada)
sol = os.path.join(SRC, 'solucao.csv')
if os.path.exists(sol):
    ant = le_csv(LOCAL, 'local') if os.path.exists(LOCAL) else []
    novas = {chave(v): v for v in ant + le_csv(sol, 'local')}
    with open(LOCAL, 'w', encoding='utf-8', newline='') as fh:
        w = csv.writer(fh); w.writerow(COLUNAS)
        for v in sorted(novas.values(), key=lambda x: (x['grupo'], x['data'])): w.writerow([v['administradora'], v['grupo'], v['segmento'], v['data'], v['tipo'], '' if v['pct'] is None else v['pct'], v['n'], v['fonte'], ''])
    print('Solução (somente local, NÃO publicada):', len(novas), 'linhas em', os.path.relpath(LOCAL, H))
# persistir histórico público (sem Solução, sem cota)
with open(HIST, 'w', encoding='utf-8', newline='') as fh:
    w = csv.writer(fh); w.writerow(COLUNAS)
    for v in sorted((x for x in linhas if x['origem'] != 'usuario'), key=lambda x: (x['administradora'], x['grupo'], x['data'])):
        w.writerow([v['administradora'], v['grupo'], '', v['data'], v['tipo'], '' if v['pct'] is None else v['pct'], v['n'], v['fonte'], ''])
grupos = {}
for v in linhas: grupos.setdefault((v['administradora'], v['grupo']), []).append(v)
saida = []
for (adm, gr), rs in sorted(grupos.items()):
    lances = sorted(x['pct'] for x in rs if x['tipo'] == 'lance' and x['pct'] is not None)
    datas = sorted({x['data'] for x in rs})
    saida.append({'administradora': adm, 'grupo': gr, 'ultima_assembleia': datas[-1], 'assembleias': len(datas),
        'contemplados_lance': sum(x['n'] for x in rs if x['tipo'] == 'lance'), 'contemplados_sorteio': sum(x['n'] for x in rs if x['tipo'] == 'sorteio'),
        'lance_min': lances[0] if lances else None, 'lance_mediano': round(statistics.median(lances), 2) if lances else None, 'lance_max': lances[-1] if lances else None,
        'fontes': sorted({x['fonte'] for x in rs if x['fonte']})[:2], 'origem': sorted({x['origem'] for x in rs})})
adms = {}
for g in saida:
    a = adms.setdefault(g['administradora'], {'administradora': g['administradora'], 'grupos': 0, 'ultima': '', 'primeira': '9999', 'assembleias': 0, 'fonte': g['fontes'][0] if g['fontes'] else ''})
    a['grupos'] += 1; a['ultima'] = max(a['ultima'], g['ultima_assembleia']); a['assembleias'] += g['assembleias']
for v in linhas:
    a = adms.get(v['administradora'])
    if a: a['primeira'] = min(a['primeira'], v['data'])
FONTES_HOME = {'ABM Consórcios': 'https://consorcio.abmnet.org.br/assembleias/index.html', 'Brenner': 'https://www.brennerconsorcio.com.br/resultados.html', 'Ferraz': 'https://ferraz.com.br/resultados-da-assembleia/', 'Fipal': 'https://aol.consorciofipal.com.br/assembleia.php?pagina=anteriores&segmento=FIP'}
for a in adms.values(): a['fonte'] = FONTES_HOME.get(a['administradora'], a['fonte'])
# Cobertura (pesquisa de 13/12/2026, relatorio.md dos coletores): números fixos e datados
cobertura = {'pesquisa_em': '2026-12-13', 'administradoras_autorizadas': 130, 'publicam_aberto': 14, 'pct_cotas_que_publicam_aberto': 2.7,
  'maiores_sem_publicacao_aberta': ['Honda', 'BB', 'Bradesco', 'Ademicon', 'Itaú', 'Porto', 'Sicoob', 'Sicredi', 'HS', 'Embracon', 'Santander', 'Caixa/XS5'],
  'nota': 'Nenhuma das 12 maiores administradoras publica o lance vencedor de forma aberta (só em app com login, em vídeo, ou o site recusa acesso automatizado). Por isso, para elas, o envio pelos usuários é o caminho principal.'}
json.dump({'gerado_em': datetime.date.today().isoformat(), 'aviso': 'Resultados públicos de assembleia coletados das páginas das próprias administradoras (e envios de usuários aprovados). Lance vencedor de uma assembleia não prevê o seguinte. Segmento (imóvel/auto) não é informado pelas fontes.',
           'cobertura': cobertura, 'administradoras': sorted(adms.values(), key=lambda a: a['administradora']), 'grupos': saida}, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('linhas válidas:', len(linhas), '| grupos:', len(saida), '| administradoras:', len(adms), '| rejeitadas:', len(rejeitadas))
assert not any(so_local(a) for a in adms), 'Solução não pode ser publicada'
for r in rejeitadas[:6]: print('  rejeitada', r)
