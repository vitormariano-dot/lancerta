#!/usr/bin/env python3
"""Coleta legislação em andamento e normas que podem alterar consórcio, crédito, consignado e juros:
Câmara (dados abertos), Senado (dados abertos), normas do BCB/CMN (busca de normativos) e anúncios do governo (feeds do BCB e gov.br).
Guarda título/ementa curta, número, autor, situação, datas e link oficial. O "impacto possível" é análise nossa, rotulada como tal.
Saída: site/dados/legislacao.json.  Uso: python3 coletar_legislacao.py"""
import os, re, sys, json, urllib.parse
import xml.etree.ElementTree as ET
from datetime import datetime, timezone, timedelta
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from comum import baixar, limpar, chave, BRT

H = os.path.dirname(os.path.abspath(__file__))
SAIDA = os.path.join(H, '..', 'site', 'dados', 'legislacao.json')
HOJE = datetime.now(BRT)
ANO_MIN = HOJE.year - 3          # proposições apresentadas nos últimos anos ou ainda em tramitação recente
TEMAS = ['consórcio', 'consorcio', 'consignado', 'crédito consignado', 'juros', 'superendividamento', 'endividamento']
TIPOS_CAMARA_OK = {'PL', 'PLP', 'MPV', 'PEC', 'PLV', 'PDL'}
REL = re.compile(r'cons[óo]rci|consignad|juros|endivida|cr[ée]dito|financiamento|sistema financeiro|banco central|consumidor', re.I)
NAO = re.compile(r'cons[óo]rcio (p[úu]blico|intermunicipal|de munic|empresarial)|intermunicipal|cons[óo]rcios p[úu]blicos', re.I)

def tema_de(t):
    t = t.lower()
    if re.search(r'cons[óo]rci', t) and not NAO.search(t): return 'consorcio'
    if 'consignad' in t: return 'consignado'
    if 'endivida' in t: return 'credito'
    if 'juros' in t: return 'juros'
    if re.search(r'cr[ée]dito|financiamento', t): return 'credito'
    return 'outros'

def impacto(tema, txt):
    t = txt.lower()
    if tema == 'consorcio':
        if re.search(r'administradoras de cons[óo]rcio', t) and not re.search(r'lei n', t): return 'Norma do Banco Central dirigida a administradoras de consórcio; pode mudar obrigações delas, sem efeito direto automático no seu contrato.'
        if re.search(r'golpe|fraude|enganosa|oferta', t): return 'Pode mudar regras de oferta e proteção contra golpes com cotas de consórcio.'
        if re.search(r'taxa de administra|cobran|multa|devolu|restitui', t): return 'Pode alterar custos, cobranças ou devolução de valores ao consorciado.'
        return 'Pode alterar regras do sistema de consórcios (Lei 11.795/2008) ou direitos do consorciado.'
    if tema == 'consignado':
        if re.search(r'limite|teto|taxa', t): return 'Pode mudar limites de juros ou de margem do crédito consignado.'
        return 'Pode mudar regras do crédito consignado.'
    if tema == 'juros': return 'Pode afetar o custo do crédito e, indiretamente, a comparação entre consórcio e financiamento.'
    if tema == 'credito': return 'Pode mudar regras de crédito, financiamento ou tratamento do superendividamento.'
    return 'Relação com consórcio ou crédito a avaliar.'

FORA = re.compile(r'entes subnacionais|estados,? (o )?distrito federal e (os )?munic|d[íi]vida p[úu]blica|d[íi]vida dos estados|fundo de financiamento estudantil|fies|cr[ée]dito rural|cr[ée]dito suplementar|apostas|bets?\b|jogos de azar|microempresa|simples nacional|recupera[çc][ãa]o judicial|exporta|agroneg|produtor rural|coopera', re.I)
PESSOA = re.compile(r'consumidor|pessoa[s]? f[íi]sica|aposentad|pensionist|trabalhador|fam[íi]lia|idos|servidor|mutu[áa]rio|correntista|cliente|usu[áa]rio|benefici[áa]rio|folha de pagamento|empr[ée]stimo|cart[ãa]o|cheque especial|financiamento imobili|cet\b|custo efetivo', re.I)
def relevante(txt):
    if not REL.search(txt) or NAO.search(txt) or FORA.search(txt): return False
    if re.search(r'cons[óo]rci|consignad|endivida', txt, re.I): return True
    return bool(PESSOA.search(txt)) and not re.search(r'juros de mora|corre[çc][ãa]o monet[áa]ria e juros', txt, re.I)

itens, status = [], []

def camara():
    vistos = set(); n = 0
    for tema in TEMAS:
        url = 'https://dadosabertos.camara.leg.br/api/v2/proposicoes?' + urllib.parse.urlencode({'keywords': tema, 'ordem': 'DESC', 'ordenarPor': 'id', 'itens': 40})
        d = json.loads(baixar(url, accept='application/json'))['dados']
        for p in d:
            if p['id'] in vistos or p['siglaTipo'] not in TIPOS_CAMARA_OK: continue
            if p['ano'] < ANO_MIN: continue
            em = p.get('ementa') or ''
            if not relevante(em): continue
            vistos.add(p['id'])
            try:
                det = json.loads(baixar(f"https://dadosabertos.camara.leg.br/api/v2/proposicoes/{p['id']}", accept='application/json'))['dados']
                st = det.get('statusProposicao') or {}
                autores = json.loads(baixar(f"https://dadosabertos.camara.leg.br/api/v2/proposicoes/{p['id']}/autores", accept='application/json'))['dados']
                autor = ', '.join(a['nome'] for a in autores[:2]) + (' e outros' if len(autores) > 2 else '')
            except Exception:
                st, autor = {}, ''
            situacao = st.get('descricaoSituacao') or st.get('descricaoTramitacao') or ''
            if st.get('descricaoTramitacao') and st.get('descricaoSituacao') and st['descricaoTramitacao'] != st['descricaoSituacao']:
                situacao = f"{st['descricaoSituacao']} ({st['descricaoTramitacao']}{', ' + st['siglaOrgao'] if st.get('siglaOrgao') else ''})"
            ult = (st.get('dataHora') or p['dataApresentacao'])[:10]
            tm = tema_de(em)
            itens.append({'id': 'cam-' + str(p['id']), 'casa': 'Câmara dos Deputados', 'tipo': 'proposicao', 'numero': f"{p['siglaTipo']} {p['numero']}/{p['ano']}",
                          'titulo': limpar(em, 330), 'autor': autor, 'situacao': situacao, 'data': p['dataApresentacao'][:10], 'ultima': ult,
                          'tema': tm, 'impacto': impacto(tm, em), 'link': f"https://www.camara.leg.br/proposicoesWeb/fichadetramitacao?idProposicao={p['id']}"})
            n += 1
    return n

def senado():
    vistos = set(); n = 0
    for tema in TEMAS:
        url = 'https://legis.senado.leg.br/dadosabertos/processo?' + urllib.parse.urlencode({'termo': tema})
        d = json.loads(baixar(url, accept='application/json'))
        for p in d:
            k = p.get('codigoMateria')
            if k in vistos: continue
            ident = p.get('identificacao', '')
            if not re.match(r'(PL|PLP|MPV|PEC|PLV|PDL)\b', ident): continue
            if p.get('tramitando') != 'Sim': continue
            em = p.get('ementa') or ''
            if not relevante(em): continue
            if int((p.get('dataApresentacao') or '0')[:4] or 0) < ANO_MIN - 3: continue
            vistos.add(k)
            tm = tema_de(em)
            itens.append({'id': 'sen-' + str(k), 'casa': 'Senado Federal', 'tipo': 'proposicao', 'numero': ident.replace('  ', ' '),
                          'titulo': limpar(em, 330), 'autor': p.get('autoria', ''), 'situacao': (p.get('situacaoAtual') or '').capitalize(),
                          'data': p.get('dataApresentacao', ''), 'ultima': p.get('dataSituacaoAtual') or p.get('dataApresentacao', ''),
                          'tema': tm, 'impacto': impacto(tm, em),
                          'link': f"https://www25.senado.leg.br/web/atividade/materias/-/materia/{k}"})
            n += 1
    return n

def normas():
    n = 0; vistos = set()
    ini = (HOJE - timedelta(days=365 * 3)).strftime('%Y-%m-%d'); fim = HOJE.strftime('%Y-%m-%d')
    for termo in ['consórcio', 'consignado', 'juros', 'crédito']:
        q = urllib.parse.quote(f'ContentType:normativo AND contentSource:normativos AND {termo}')
        url = (f'https://www.bcb.gov.br/api/search/app/normativos/buscanormativos?querytext={q}&rowlimit=300&startrow=0&sortlist=Data1OWSDATE:descending'
               f'&refinementfilters=Data:range(datetime({ini}),datetime({fim}))')
        d = json.loads(baixar(url))
        for r in d.get('Rows', []):
            tipo = r.get('TipodoNormativoOWSCHCS', '')
            if not re.search(r'Resolu[çc][ãa]o (BCB|CMN)|Instru[çc][ãa]o Normativa BCB|Resolu[çc][ãa]o Conjunta', tipo): continue
            num = str(int(float(r.get('NumeroOWSNMBR', '0'))))
            k = tipo + num
            if k in vistos: continue
            assunto = limpar(r.get('AssuntoNormativoOWSMTXT', ''), 330)
            resumo = limpar(r.get('HitHighlightedSummary', ''), 400)
            base_txt = assunto + ' ' + resumo   # a busca encontra o termo no texto da norma, nem sempre no assunto
            if not relevante(assunto + ' ' + termo) and termo not in ('consórcio', 'consignado'): continue
            if NAO.search(assunto): continue
            if NAO.search(base_txt): continue
            if termo == 'consórcio' and not re.search(r'cons[óo]rci', base_txt, re.I): continue
            if termo == 'consignado' and not re.search(r'consignad', base_txt, re.I): continue
            if termo in ('juros', 'crédito') and not (PESSOA.search(assunto) and re.search(r'juros|custo efetivo|tarif|cr[ée]dito consignado|cheque especial|rotativo', assunto, re.I)): continue
            if re.search(r'regimento interno|liquidez|demonstra|contab|auditoria|open finance|open banking|funcaf|previdência|nome aprovado|leiaute|remessa|atos p[úu]blicos|autoriza[çc][ãa]o seletiva|limite m[íi]nimo|gerenciamento de riscos', assunto, re.I): continue
            if (r.get('data') or '')[:10] < ini: continue
            vistos.add(k)
            dt = (r.get('data') or '')[:10]
            tm = tema_de(base_txt)
            itens.append({'id': 'nor-' + chave(k), 'casa': 'Banco Central / CMN', 'tipo': 'norma', 'numero': f"{tipo} nº {num}",
                          'titulo': assunto, 'autor': r.get('ResponsavelOWSText', ''), 'situacao': 'Norma publicada' + (' (revogada)' if r.get('RevogadoOWSBOOL') == '1' else ''),
                          'data': dt, 'ultima': dt, 'tema': tm, 'impacto': impacto(tm, assunto),
                          'link': 'https://www.bcb.gov.br/estabilidadefinanceira/exibenormativo?' + urllib.parse.urlencode({'tipo': tipo, 'numero': num})})
            n += 1
    return n

def anuncios():
    n = 0
    fontes = [('Banco Central', 'https://www.bcb.gov.br/api/feed/sitebcb/sitefeeds/notasImprensa')]
    lim = (HOJE - timedelta(days=120)).date().isoformat()
    for fonte, url in fontes:
        root = ET.fromstring(baixar(url))
        for e in root.iter():
            if e.tag.split('}')[-1] != 'entry': continue
            g = lambda nome: next(((c.text or '') for c in e if c.tag.split('}')[-1] == nome), '')
            tit = limpar(g('title'), 220)
            corpo = limpar(g('content'), 400)
            link = next((c.get('href') for c in e if c.tag.split('}')[-1] == 'link'), '')
            dt = g('updated')[:10]
            if dt < lim or not re.search(r'cons[óo]rci|consignad|juros|cr[ée]dito|copom|selic|endivida', tit + ' ' + corpo, re.I): continue
            if NAO.search(tit): continue
            tm = tema_de(tit + ' ' + corpo)
            itens.append({'id': 'anu-' + chave(tit, link), 'casa': fonte, 'tipo': 'anuncio', 'numero': 'Nota à imprensa',
                          'titulo': tit, 'autor': fonte, 'situacao': 'Anúncio oficial', 'data': dt, 'ultima': dt, 'tema': tm,
                          'impacto': impacto(tm, tit + ' ' + corpo), 'link': link.replace('//detalhe', '/detalhe')})
            n += 1
    return n

for nome, fn in (('Câmara', camara), ('Senado', senado), ('Normas BCB/CMN', normas), ('Anúncios BCB', anuncios)):
    try:
        status.append({'fonte': nome, 'ok': True, 'itens': fn()})
    except Exception as e:
        status.append({'fonte': nome, 'ok': False, 'erro': type(e).__name__ + ': ' + str(e)[:80]})

antigo = json.load(open(SAIDA)) if os.path.exists(SAIDA) else None
if antigo:
    ok_fontes = {s['fonte'] for s in status if s['ok']}
    pref = {'Câmara': 'cam-', 'Senado': 'sen-', 'Normas BCB/CMN': 'nor-', 'Anúncios BCB': 'anu-'}
    ids = {i['id'] for i in itens}
    for s in status:   # fonte fora do ar: mantém o que já havia dela
        if not s['ok']:
            itens += [i for i in antigo['itens'] if i['id'].startswith(pref[s['fonte']]) and i['id'] not in ids]

itens.sort(key=lambda x: x['ultima'] or x['data'], reverse=True)
json.dump({'gerado_em': HOJE.strftime('%d/%m/%Y %H:%M'), 'itens': itens, 'fontes': status,
           'nota': 'Dados públicos da Câmara, do Senado e do Banco Central. O "impacto possível" é uma leitura nossa, não uma previsão de aprovação.'},
          open(SAIDA, 'w'), ensure_ascii=False, indent=1)
print('legislacao:', len(itens))
for s in status: print('  ', s)
