#!/usr/bin/env python3
"""Coleta notícias públicas (RSS/Atom) sobre consórcio, crédito, juros/Selic, consignado e finanças pessoais.
Guarda só título, fonte, data, um trecho curto e o link para a matéria original. Nunca copia o texto inteiro.
Saída: site/dados/noticias.json.  Uso: python3 coletar_noticias.py"""
import os, re, sys, json, html
import xml.etree.ElementTree as ET
from datetime import datetime, timezone, timedelta
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from comum import baixar, limpar, data_rss, data_iso, chave, fmt_data, BRT

H = os.path.dirname(os.path.abspath(__file__))
SAIDA = os.path.join(H, '..', 'site', 'dados', 'noticias.json')
AGORA = datetime.now(timezone.utc)
IDADE_MAX = timedelta(days=60)
GN = 'https://news.google.com/rss/search?q=%s&hl=pt-BR&gl=BR&ceid=BR:pt-419'

# (nome da fonte, url, categoria padrão, filtrar por palavras-chave?)
FONTES = [
    ('Google Notícias', GN % '%22cons%C3%B3rcio%22', 'consorcio', False),
    ('Google Notícias', GN % '%22cons%C3%B3rcio+de+im%C3%B3veis%22+OR+%22cons%C3%B3rcio+de+ve%C3%ADculos%22+OR+%22cota+de+cons%C3%B3rcio%22+OR+%22administradora+de+cons%C3%B3rcio%22', 'consorcio', False),
    ('Google Notícias', GN % 'Selic+OR+Copom', 'juros', False),
    ('Google Notícias', GN % 'consignado', 'consignado', False),
    ('Google Notícias', GN % '%22educa%C3%A7%C3%A3o+financeira%22+OR+%22finan%C3%A7as+pessoais%22', 'financas', False),
    ('Google Notícias', GN % 'site%3Agov.br+%28cons%C3%B3rcio+OR+consignado+OR+cr%C3%A9dito+OR+juros%29', 'governo', True),
    ('Banco Central', 'https://www.bcb.gov.br/api/feed/sitebcb/sitefeeds/notasImprensa', 'governo', True),
    ('Agência Brasil', 'https://agenciabrasil.ebc.com.br/rss/economia/feed.xml', 'financas', True),
    ('InfoMoney', 'https://www.infomoney.com.br/feed/', 'financas', True),
    ('Estadão', 'https://www.estadao.com.br/arc/outboundfeeds/feeds/rss/sections/economia/?outputType=xml', 'financas', True),
    ('g1 Economia', 'https://g1.globo.com/rss/g1/economia/', 'financas', True),
    ('Agência Gov', 'https://agenciagov.ebc.com.br/rss.xml', 'governo', True),
]

TEMAS = {
    'consorcio': r'cons[óo]rcio',
    'consignado': r'consignad',
    'juros': r'selic|copom|juros|taxa b[áa]sica',
    'credito': r'cr[ée]dito|financiamento|endivida|d[íi]vida',
    'financas': r'educa[çc][ãa]o financeira|finan[çc]as pessoais|poupan[çc]a|infla[çc][ãa]o|ipca|d[óo]lar|endivida|serasa|nome sujo|or[çc]amento dom[ée]stico|consumidor',
}
RELEVANTE = re.compile('|'.join(TEMAS.values()), re.I)
# "consórcio" também significa consórcio público/empresarial, cartel etc. Excluir esses sentidos.
NAO_CONSORCIO = re.compile(r'cons[óo]rcio (p[úu]blico|intermunicipal|empresarial|de empresas|para (constru|aterro)|vencedor|licita|saudita|modular|respons)|saudita|manchester|nvidia|openai|leil[ãa]o|tomar empr[ée]stimo|ônibus|onibus|metr[ôo]|torre|transmiss|m[óo]dular|intermunicipal|pcc|m[áa]fia|aterro|licita[çc]|obra|prefeitura|saneamento|transporte p[úu]blico|cons[óo]rcio nordeste|sa[úu]de|vacina|aeroporto|rodovia', re.I)
CONSORCIO_OK = re.compile(r'cota|im[óo]ve|imobili|ve[íi]cul|carro|moto|caminh|automó|administradora|lance|contempla|abac\b|sistema de cons[óo]rcios|carta de cr[ée]dito|consorciad|cons[óo]rcios\b|cr[ée]dito|financ|banco|nubank|planej|patrim|investimento|comprar|reforma|casa|golpe|fraude', re.I)
LIXO = re.compile(r'hor[óo]scopo|signo|bbb|celebridade|fofoca|\bbet\b|cassino|sortead|eua\b|estados unidos|argentina|nova zel|europa|jap[ãa]o|spacex|aplicativo do|instabilidade', re.I)
CONFIAVEIS = re.compile(r'g1|globo|valor|estad|folha|infomoney|exame|let.s money|agencia brasil|agência brasil|cnn|uol|o globo|correio braziliense|gazeta do povo|metropoles|moneytimes|money times|isto|veja|terra|r7|suno|banco central|gov\.br|governo federal|camara|câmara|senado|poder360|bloomberg|reuters|broadcast|estadao|forbes|infomoney|uol economia|extra|oglobo|agenciabrasil|ebc|band|sbt|jota|migalhas|conjur', re.I)

def categoria(titulo, padrao):
    t = titulo.lower()
    for k in ('consorcio', 'consignado', 'juros', 'credito', 'financas'):
        if re.search(TEMAS[k], t, re.I): return k
    return padrao

def relevante(titulo, trecho, filtrar):
    t = titulo + ' ' + trecho
    if LIXO.search(t): return False
    if re.search(TEMAS['consorcio'], titulo, re.I):
        if NAO_CONSORCIO.search(titulo): return False
        if not CONSORCIO_OK.search(titulo): return False
    if not filtrar: return True
    return bool(RELEVANTE.search(t))

def itens_xml(b):
    root = ET.fromstring(b)
    for el in root.iter():
        tag = el.tag.split('}')[-1]
        if tag in ('item', 'entry'):
            yield el

def campo(el, nome):
    for c in el:
        if c.tag.split('}')[-1] == nome:
            return c
    return None

def texto(el, nome):
    c = campo(el, nome)
    return (c.text or '').strip() if c is not None else ''

def link_de(el):
    for c in el:
        if c.tag.split('}')[-1] == 'link':
            return (c.get('href') or c.text or '').strip()
    return ''

def coletar():
    saida, status, vistos = [], [], set()
    for fonte, url, padrao, filtrar in FONTES:
        try:
            b = baixar(url)
            n = 0
            for el in itens_xml(b):
                tit = limpar(texto(el, 'title'), 200)
                link = link_de(el)
                if not tit or not link.startswith('http'): continue
                fonte_item = fonte
                s = campo(el, 'source')
                if fonte == 'Google Notícias':
                    if s is not None and (s.text or '').strip(): fonte_item = s.text.strip()
                    # o Google acrescenta " - Fonte" ao título
                    if fonte_item and tit.endswith(' - ' + fonte_item): tit = tit[: -len(fonte_item) - 3].strip()
                desc = texto(el, 'description') or texto(el, 'content') or texto(el, 'summary')
                trecho = limpar(desc, 180)
                if fonte == 'Google Notícias' or trecho.startswith(tit[:40]) and fonte_item in trecho: trecho = ''
                if '<img' in desc and len(trecho) < 25: trecho = ''
                d = data_rss(texto(el, 'pubDate')) or data_iso(texto(el, 'updated') or texto(el, 'published') or texto(el, 'date'))
                if d is None or AGORA - d > IDADE_MAX or d > AGORA + timedelta(days=1): continue
                if not relevante(tit, trecho, filtrar): continue
                if fonte == 'Google Notícias' and not CONFIAVEIS.search(fonte_item): continue
                if fonte == 'Google Notícias' and padrao == 'consorcio' and not re.search(TEMAS['consorcio'], tit, re.I): continue
                k = re.sub(r'\W+', '', tit.lower())[:70]
                if k in vistos: continue
                vistos.add(k)
                saida.append({'id': chave(tit, link), 'titulo': tit, 'fonte': fonte_item, 'via': fonte if fonte != fonte_item else '',
                              'data': d.astimezone(BRT).strftime('%Y-%m-%d'), 'data_br': fmt_data(d), 'ts': int(d.timestamp()),
                              'trecho': trecho, 'link': link, 'categoria': categoria(tit, padrao)})
                n += 1
            status.append({'fonte': fonte, 'url': url.split('?')[0] if 'google' not in url else 'Google Notícias RSS', 'ok': True, 'itens': n})
        except Exception as e:
            status.append({'fonte': fonte, 'url': url.split('?')[0], 'ok': False, 'erro': type(e).__name__})
    saida.sort(key=lambda x: -x['ts'])
    return saida, status

if __name__ == '__main__':
    itens, status = coletar()
    antigo = json.load(open(SAIDA)) if os.path.exists(SAIDA) else None
    ok = sum(1 for s in status if s['ok'])
    if ok == 0 and antigo:
        print('nenhuma fonte respondeu; mantendo noticias.json anterior'); sys.exit(0)
    # se poucas fontes responderam, preserva itens antigos ainda válidos
    if antigo and ok < len(FONTES) / 2:
        ids = {i['id'] for i in itens}
        lim = (AGORA - IDADE_MAX).timestamp()
        itens += [i for i in antigo.get('itens', []) if i['id'] not in ids and i['ts'] >= lim]
        itens.sort(key=lambda x: -x['ts'])
    lim, cat, final = {}, {}, []
    TETO = {'consorcio': 25, 'consignado': 12, 'juros': 18, 'credito': 12, 'financas': 12, 'governo': 8}
    for i in itens:   # teto por fonte e por categoria, para uma fonte ou tema não dominar
        lim[i['fonte']] = lim.get(i['fonte'], 0) + 1
        if lim[i['fonte']] > 8: continue
        c = i['categoria']
        if cat.get(c, 0) >= TETO.get(c, 8): continue
        cat[c] = cat.get(c, 0) + 1
        final.append(i)
    final = final[:70]
    # links do Google Notícias mudam a cada leitura: guarda a coleta anterior e reaproveita id/link de títulos já vistos,
    # e mantém itens anteriores ainda válidos que o feed deixou de listar (evita republicar sem novidade real)
    if antigo:
        ant = {re.sub(r'\W+', '', i['titulo'].lower())[:70]: i for i in antigo.get('itens', [])}
        novos_lst = []
        for i in final:
            k = re.sub(r'\W+', '', i['titulo'].lower())[:70]
            if k in ant and ant[k].get('via') == 'Google Notícias':
                i['id'], i['link'] = ant[k]['id'], ant[k]['link']
            novos_lst.append(i)
        ks = {re.sub(r'\W+', '', i['titulo'].lower())[:70] for i in novos_lst}
        lim_ts = (AGORA - IDADE_MAX).timestamp()
        for k, i in ant.items():
            if k not in ks and i['ts'] >= lim_ts: novos_lst.append(i)
        novos_lst.sort(key=lambda x: -x['ts'])
        lim, cat, final = {}, {}, []
        for i in novos_lst:
            lim[i['fonte']] = lim.get(i['fonte'], 0) + 1
            if lim[i['fonte']] > 8: continue
            c = i['categoria']
            if cat.get(c, 0) >= TETO.get(c, 8): continue
            cat[c] = cat.get(c, 0) + 1
            final.append(i)
        final = final[:70]
    for i in final: i.pop('ts_tmp', None)
    json.dump({'gerado_em': datetime.now(BRT).strftime('%d/%m/%Y %H:%M'), 'itens': final, 'fontes': status,
               'nota': 'Títulos e links vêm dos feeds públicos das próprias fontes. Mostramos só título, fonte, data, trecho curto e link para a matéria original.'},
              open(SAIDA, 'w'), ensure_ascii=False, indent=1)
    print('noticias:', len(final), '| fontes ok:', ok, '/', len(FONTES))
    for s in status: print('  ', s)
