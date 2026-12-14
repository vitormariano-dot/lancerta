#!/usr/bin/env python3
"""Gera as páginas do site a partir de _src/base.html (todas as abas) -> uma página por aba, com title, description,
canonical, Open Graph, JSON-LD (FAQPage na página de dúvidas), sitemap.xml e robots.txt.
Uso: python3 gerar_paginas.py   (rodar dentro da pasta do site; SITE_URL=https://seu-dominio.com para trocar o domínio)"""
import os, re, json, html
H = os.path.dirname(os.path.abspath(__file__))
SITE = os.environ.get('SITE_URL', 'https://lancerta.onrender.com').rstrip('/')
HOJE = '2026-12-14'

# id: (slug, título, descrição, dados extras a carregar, texto/link do CTA fixo no celular)
R = {
 'inicio': ('', 'Lancerta | O lance decide 80% das contemplações: saiba quanto ofertar',
   'O lance decide 80% das contemplações de consórcio (Banco Central, dez/2021 a set/2026). Calcule quanto ofertar, compare administradoras e veja o custo real. Sem promessa de contemplação.', 'graficos', ('Calcular lance', 'lanceotimo')),
 'oque': ('o-que-e-consorcio', 'O que é consórcio, quanto custa e quando vale a pena | Lancerta',
   'Entenda o consórcio sem juridiquês: como funciona, taxa de administração, fundo de reserva, regulação do Banco Central e quando ele é (ou não) melhor que o financiamento.', 'graficos', ('Simular', 'simulador')),
 'simulador': ('simulador', 'Simulador de consórcio x financiamento x investir | Lancerta',
   'Simule imóvel, carro, moto, pesados ou serviços e veja quanto você paga no consórcio, no financiamento e juntando no CDI, com taxas médias do Banco Central.', '', None),
 'comparar': ('comparar', 'Comparar consórcio, financiamento, consignado e CDI | Lancerta',
   'Gráficos lado a lado do total pago no consórcio e em SFH, SFI, financiamento de veículo, consignado, crédito pessoal, CDC, home equity e investindo no CDI.', '', ('Simular', 'simulador')),
 'ranking': ('ranking-administradoras', 'Ranking das administradoras de consórcio: nota de 0 a 100 | Lancerta',
   'Nota Lancerta de 0 a 100 para 121 administradoras de consórcio: custo, velocidade, solidez, reclamações, sanções e transparência, com selo de confiança, mais regras de lance, FGTS e histórico das 20 maiores.', 'ranking', ('Como escolher', 'comprar')),
 'comprar': ('como-escolher', 'Vou comprar um consórcio: como escolher, checklist e golpes | Lancerta',
   'Checklist do que conferir antes de assinar um consórcio, sinais de golpe, perguntas para o vendedor e os passos para simular, comparar administradoras e planejar o lance.', '', ('Simular', 'simulador')),
 'lance': ('como-funciona-o-lance', 'Como funciona o lance de consórcio e como aumentar suas chances | Lancerta',
   'Lance livre, fixo e embutido explicados, quanto da contemplação vem de lance, como calibrar pelo histórico do grupo e por que concentrar o caixa em 1 ou 2 cotas.', 'graficos', ('Calcular lance ótimo', 'lanceotimo')),
 'lanceotimo': ('lance-otimo', 'Calculadora de lance ótimo de consórcio | Lancerta',
   'Informe a carta, o saldo e os lances vencedores do grupo e veja o lance sugerido, quanto sai do bolso e quanto pode ser embutido, e o custo de ganhar agora ou esperar.', '', ('Ver o ranking', 'ranking')),
 'economia': ('analise-economica', 'Consórcio é crédito mais barato que o consignado? Análise do CET | Lancerta',
   'Calcule o CET (taxa efetiva) de uma cota contemplada e compare com consignado, financiamento, crédito pessoal e cartão, com taxas reais do Banco Central. Veja quando o consórcio perde.', 'credito', ('Calcular lance ótimo', 'lanceotimo')),
 'assembleias': ('resultados-de-assembleias', 'Resultados de assembleias de consórcio por grupo: lances vencedores | Lancerta',
   'Lances vencedores e contemplados por sorteio em assembleias de consórcio, por administradora e grupo, com a fonte pública de cada resultado e a cobertura real (quais administradoras entram e quais não). Envie o resultado do seu grupo.', 'assembleias', ('Calcular lance ótimo', 'lanceotimo')),
 'parceiros': ('parceiros', 'Para corretores e vendedores de consórcio | Lancerta',
   'Ferramentas independentes para corretores de consórcio: comparações prontas, análise de CET e lance, e envio em lote de resultados. Sem comissão sobre cota e sem venda de posição no ranking.', '', None),
 'caso': ('caso-real', 'Caso real, anônimo: concentrar o lance em duas cotas | Lancerta',
   'Como um participante com várias cotas decidiu onde colocar o caixa do lance: concentrar em duas cotas, calcular o CET de cada uma e reduzir o lance das demais. Sem promessa de contemplação.', '', ('Calcular lance ótimo', 'lanceotimo')),
 'precos': ('precos', 'Planos e preços da Lancerta | Grátis, Estratégia e Premium',
   'Plano grátis com simulador, comparações e ranking; plano Estratégia a partir de R$ 39,90 por mês e Premium com acompanhamento. Cobrança ainda não ativa na versão beta.', '', ('Simular', 'simulador')),
 'seguranca': ('seguranca', 'Como verificar uma administradora de consórcio no Banco Central | Lancerta',
   'Consulte se a administradora é autorizada pelo Banco Central, veja a lista oficial das 130 administradoras e aprenda a conferir o vendedor e evitar golpes de carta contemplada.', 'adm', ('Como escolher', 'comprar')),
 'faq': ('duvidas', 'Dúvidas frequentes sobre consórcio e a Lancerta',
   'Respostas sobre segurança do consórcio, contemplação, FGTS, carta contemplada, de onde vêm os números do site e como escolher a administradora.', '', ('Simular', 'simulador')),
 'metodologia': ('metodologia', 'Metodologia e fontes dos dados da Lancerta',
   'De onde vêm os números do site, as datas dos dados do Banco Central, como calculamos cada métrica, as premissas das simulações e o que ainda não se sabe.', '', ('Ver o ranking', 'ranking')),
 'noticias': ('noticias', 'Notícias de consórcio, crédito e juros e legislação em andamento | Lancerta',
   'Notícias recentes sobre consórcio, crédito, juros, Selic e consignado, com link para a fonte, e projetos de lei, normas do Banco Central e anúncios do governo que podem alterar as regras.', 'noticias', ('Ver o ranking', 'ranking')),
 'cartas': ('cartas-contempladas', 'Carta contemplada: como funciona, ágio, saldo devedor e golpes | Lancerta',
   'Como funciona o mercado de cartas de consórcio contempladas: passo a passo, a conta do ágio e do saldo devedor, como verificar a carta na administradora, sinais de golpe e lista de interesse. A Lancerta não recebe pagamentos.', '', ('Ver o guia de erros', 'guia')),
 'quitada': ('carta-quitada', 'Carta de consórcio quitada ou crédito não usado: prazos e como receber | Lancerta',
   'O que a Lei 11.795/2008 e a Resolução BCB 285/2023 dizem sobre receber em dinheiro o crédito não usado, rendimento, recursos não procurados, prazos de 180 dias e 5 anos e como pedir à administradora.', '', ('Ver a legislação', 'legislacao')),
 'legislacao': ('legislacao', 'Legislação do consórcio: leis, normas do Banco Central e STJ | Lancerta',
   'Biblioteca de legislação do consórcio com links oficiais: Lei 11.795/2008, Resoluções BCB 285 e 234, normas revogadas, Tema 312 e Súmula 538 do STJ e o que cada uma muda para o consorciado.', 'biblioteca', ('Ver notícias e projetos', 'noticias')),
 'promocoes': ('promocoes', 'Promoções de administradoras de consórcio, com fonte e validade | Lancerta',
   'Promoções de consórcio mostradas de forma neutra, com administradora, validade, fonte e data de verificação, e formulário para administradoras enviarem campanhas para revisão. Sem alterar o ranking.', 'promocoes', ('Ver o ranking', 'ranking')),
 'guia': ('guia-nao-perca-dinheiro', 'Guia: 12 erros que fazem perder dinheiro em consórcio e como evitar | Lancerta',
   'Os erros mais caros em consórcio, da parcela baixa ao lance no escuro, à carta contemplada sem verificar e ao crédito parado, e como evitar cada um com as ferramentas da Lancerta.', '', ('Calcular lance ótimo', 'lanceotimo')),
 'privado': ('area-privada', 'Área privada | Lancerta', 'Área privada protegida por senha.', '', None),
}
def url(i): s = R[i][0]; return '/' + (s + '/' if s else '')
ROUTES = {i: url(i) for i in R}

base = open(os.path.join(H, '_src', 'base.html'), encoding='utf-8').read()
head_tpl, rest = base.split('<!--HEAD-->')
pre_main, after = rest.split('<main>', 1)
main_html, tail = after.split('</main>', 1)
parts = re.split(r'<!-- =+ [^\n]*? =+ -->\n', main_html)
panes = {}
for ch in parts:
    m = re.search(r'<section class="pane" id="(\w+)"', ch)
    if m: panes[m.group(1)] = ch.strip('\n')
assert set(panes) == set(R), set(R) ^ set(panes)

def fix_links(h, pagina):
    h = re.sub(r'href="#(\w+)"', lambda m: 'href="%s"' % ROUTES.get(m.group(1), m.group(0)[6:-1]), h)
    return h

def tab_on(h, pagina):   # marca a aba ativa
    return re.sub(r'<a data-go="%s" href="([^"]*)"( class="([^"]*)")?>' % pagina, lambda m: '<a data-go="%s" href="%s" class="%s" aria-current="page">' % (pagina, m.group(1), ((m.group(3) + ' ') if m.group(3) else '') + 'on'), h)

def faq_ld():
    out = []
    for q, a in re.findall(r'<details><summary>(.*?)</summary><p>(.*?)</p></details>', panes['faq'], flags=re.S):
        out.append({'@type': 'Question', 'name': html.unescape(re.sub(r'<[^>]+>', '', q)).strip(),
                    'acceptedAnswer': {'@type': 'Answer', 'text': html.unescape(re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', '', a))).strip()}})
    return {'@context': 'https://schema.org', '@type': 'FAQPage', 'mainEntity': out}

def head(i):
    slug, title, desc, extra, cta = R[i]
    u = SITE + url(i)
    noidx = i == 'privado'
    carregar = ['/dados/taxas.json', '/dados/pesquisa.json'] + (['/dados/noticias.json'] if i == 'inicio' else []) + (['/dados/graficos.json'] if 'graficos' in extra else []) + (['/dados/administradoras.json'] if 'adm' in extra else []) + (['/dados/ranking.json', '/dados/nota.json', '/dados/historico.json'] if 'ranking' in extra else []) + (['/dados/credito.json'] if 'credito' in extra else []) + (['/dados/assembleias.json'] if 'assembleias' in extra else []) + (['/dados/noticias.json'] if 'noticias' in extra else []) + (['/dados/biblioteca.json'] if 'biblioteca' in extra else []) + (['/dados/promocoes.json'] if 'promocoes' in extra else [])
    if i == 'privado': carregar = ['/dados/privado.enc.json']
    ld = []
    if i == 'inicio':
        ld += [{'@context': 'https://schema.org', '@type': 'WebSite', 'name': 'Lancerta', 'url': SITE + '/', 'inLanguage': 'pt-BR'},
               {'@context': 'https://schema.org', '@type': 'Organization', 'name': 'Lancerta', 'url': SITE + '/', 'logo': SITE + '/favicon.svg'}]
    else:
        ld.append({'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': [
            {'@type': 'ListItem', 'position': 1, 'name': 'Início', 'item': SITE + '/'}, {'@type': 'ListItem', 'position': 2, 'name': title.split(' | ')[0], 'item': u}]})
    if i == 'faq': ld.append(faq_ld())
    t = html.escape(title, quote=True); d = html.escape(desc, quote=True)
    lines = [f'<title>{t}</title>', f'<meta name="description" content="{d}">', f'<link rel="canonical" href="{u}">',
        '<meta name="robots" content="noindex,nofollow">' if noidx else '<meta name="robots" content="index,follow,max-image-preview:large">',
        '<meta name="theme-color" content="#060914"><meta name="color-scheme" content="dark">',
        '<meta property="og:type" content="website"><meta property="og:site_name" content="Lancerta"><meta property="og:locale" content="pt_BR">',
        f'<meta property="og:title" content="{t}">', f'<meta property="og:description" content="{d}">', f'<meta property="og:url" content="{u}">',
        f'<meta property="og:image" content="{SITE}/og.svg"><meta property="og:image:type" content="image/svg+xml"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="Lancerta: consórcio comparado, explicado e com estratégia de lance">',
        '<meta name="twitter:card" content="summary_large_image">', f'<meta name="twitter:title" content="{t}">', f'<meta name="twitter:description" content="{d}">', f'<meta name="twitter:image" content="{SITE}/og.svg">']
    if i in ('assembleias', 'parceiros', 'cartas', 'quitada', 'legislacao', 'promocoes'): lines.append('<meta name="lancerta-api" content="%s">' % os.environ.get('LANCERTA_API', ''))
    lines += [f'<link rel="preload" href="{c}" as="fetch" crossorigin>' for c in carregar]
    lines += ['<script type="application/ld+json">' + json.dumps(x, ensure_ascii=False, separators=(',', ':')) + '</script>' for x in ld]
    return '\n'.join(lines), extra

def build(i):
    slug, title, desc, extra, cta = R[i]
    hd, ex = head(i)
    carrega = ('adm ' if 'adm' in ex else '') + ('graficos ' if 'graficos' in ex else '') + ('ranking ' if 'ranking' in ex else '')
    body_pane = panes[i].replace('<section class="pane" id="%s">' % i, '<section class="pane on" id="%s">' % i, 1)
    sticky = '' if cta is None else f'<div class="sticky" id="sticky"><b>Consórcio sem juros: veja quanto você economiza</b><a class="btn" href="{url(cta[1])}" data-go="{cta[1]}">{cta[0]}</a></div>'
    scripts = ('<script>window.ROUTES=%s</script>\n<script defer src="/core.js"></script>\n<script defer src="/charts.js"></script>\n<script defer src="/site.js"></script>' % json.dumps(ROUTES, separators=(',', ':')))
    if i in ('assembleias', 'parceiros', 'cartas', 'quitada', 'legislacao', 'promocoes'): scripts += '\n<script defer src="/contribuir.js"></script>'
    if i == 'assembleias': scripts += '\n<script defer src="/assembleias.js"></script>'
    if i == 'cartas': scripts += '\n<script defer src="/cartas.js"></script>'
    if i == 'legislacao': scripts += '\n<script defer src="/legislacao.js"></script>'
    if i == 'promocoes': scripts += '\n<script defer src="/promocoes.js"></script>'
    if i == 'economia': scripts += '\n<script defer src="/economia.js"></script>'
    if i == 'ranking': scripts += '\n<script defer src="/nota.js"></script>'
    if i in ('ranking', 'economia'): scripts += '\n<script defer src="/historico.js"></script>'
    if i == 'ranking': scripts += '\n<script defer src="/ranking.js"></script>'
    if i in ('inicio', 'noticias'): scripts += '\n<script defer src="/noticias.js"></script>'
    doc = head_tpl + hd + pre_main.replace('<body>', '<body data-pane="%s" data-load="%s">' % (i, carrega.strip())) + '<main>\n' + body_pane + '\n</main>' + tail.replace('<!--STICKY-->', sticky).replace('<!--SCRIPTS-->', scripts)
    doc = tab_on(fix_links(doc, i), i)
    out = os.path.join(H, slug, 'index.html') if slug else os.path.join(H, 'index.html')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    open(out, 'w', encoding='utf-8').write(doc)
    return out

for i in R: print(build(i))
urls = [i for i in R if i != 'privado']
open(os.path.join(H, 'sitemap.xml'), 'w', encoding='utf-8').write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + ''.join(
    f'  <url><loc>{SITE}{url(i)}</loc><lastmod>{HOJE}</lastmod><changefreq>{"weekly" if i in ("inicio", "ranking", "comparar") else "monthly"}</changefreq><priority>{"1.0" if i == "inicio" else "0.8" if i in ("ranking", "simulador", "comprar", "lanceotimo", "economia") else "0.6"}</priority></url>\n' for i in urls) + '</urlset>\n')
open(os.path.join(H, 'robots.txt'), 'w').write(f'User-agent: *\nAllow: /\nDisallow: /area-privada/\nDisallow: /app.html\nDisallow: /_src/\n\nSitemap: {SITE}/sitemap.xml\n')
print('sitemap', len(urls), 'urls;', SITE)
