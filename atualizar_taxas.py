#!/usr/bin/env python3
"""Atualiza site/dados/taxas.json com as séries do Banco Central (SGS).
Uso: python3 atualizar_taxas.py [destino.json]   (depois: commit + push; o Render publica sozinho)
Os demais números (taxa de administração média dos consórcios, home equity) ficam em
EXTRAS abaixo — edite à mão quando sair um dado novo."""
import json, urllib.request, datetime, time, os, sys
SERIES = {  # chave: (código SGS, descrição, unidade)
  'sfh':       (20773, 'Financiamento imobiliário com taxas reguladas (SFH)', 'a.a.'),
  'sfi':       (20772, 'Financiamento imobiliário com taxas de mercado (SFI)', 'a.a.'),
  'imob_total':(20774, 'Financiamento imobiliário, total', 'a.a.'),
  'veiculos':  (20749, 'Aquisição de veículos (CDC veículo)', 'a.a.'),
  'cdc_bens':  (20750, 'Aquisição de outros bens (CDC/crediário)', 'a.a.'),
  'pessoal':   (20742, 'Crédito pessoal não consignado', 'a.a.'),
  'cons_pub':  (20745, 'Consignado de servidor público', 'a.a.'),
  'cons_inss': (20746, 'Consignado INSS', 'a.a.'),
  'cons_priv': (20744, 'Consignado de trabalhador do setor privado', 'a.a.'),
  'cons_tot':  (20747, 'Consignado, total', 'a.a.'),
  'cheque':    (20741, 'Cheque especial', 'a.a.'),
  'rotativo':  (22022, 'Rotativo do cartão de crédito', 'a.a.'),
  'selic':     (432,   'Meta Selic', 'a.a.'),
  'cdi':       (4389,  'CDI anualizado', 'a.a.'),
  'ipca12':    (13522, 'IPCA acumulado em 12 meses', '%'),
  'tr':        (7811,  'TR mensal', 'a.m.'),
}
EXTRAS = {
  'home_equity': {'valor': 1.55, 'unidade': 'a.m.', 'data': '2026-10', 'desc': 'Crédito com garantia de imóvel (home equity), taxa "a partir de" do Itaú; Santander 1,12% e Bradesco 1,59% a.m.',
                  'fonte': 'https://www.itau.com.br/emprestimos-financiamentos/credito-garantia-imovel'},
  'consorcio': {'data': '2026-06', 'fonte': 'https://dadosabertos.bcb.gov.br/dataset/dados-agregados-do-segmento-de-consorcios',
                'fonte_leitura': 'https://consorciodescomplicado.com.br/indicadores-do-consorcio/',
                'cotas_ativas_mi': 13.38, 'inadimplencia': 2.12,
                'segmentos': {
                  'imovel':  {'nome': 'Imóvel', 'taxaAdm': 21.19, 'cartaMedia': 193000, 'prazo': 217},
                  'auto':    {'nome': 'Carro', 'taxaAdm': 15.16, 'cartaMedia': 76000, 'prazo': 90},
                  'moto':    {'nome': 'Moto', 'taxaAdm': 21.07, 'cartaMedia': 20700, 'prazo': 64},
                  'pesados': {'nome': 'Caminhão e pesados', 'taxaAdm': 12.40, 'cartaMedia': 363000, 'prazo': 106},
                  'servicos':{'nome': 'Serviços', 'taxaAdm': 14.08, 'cartaMedia': 15900, 'prazo': 40}}},
}
def get(code):
    url = f'https://api.bcb.gov.br/dados/serie/bcdata.sgs.{code}/dados/ultimos/3?formato=json&_={int(time.time())}'
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0', 'Cache-Control': 'no-cache', 'Accept': 'application/json'})
    for i in range(4):
        try:
            return json.load(urllib.request.urlopen(req, timeout=25))[-1]
        except Exception:
            time.sleep(2)
    raise SystemExit(f'falhou série {code}')
out = {'atualizado': datetime.date.today().isoformat(), 'fonte': 'Banco Central do Brasil, SGS (api.bcb.gov.br)', 'series': {}, 'extras': EXTRAS}
for k, (code, desc, un) in SERIES.items():
    r = get(code); d, m, y = r['data'].split('/')
    out['series'][k] = {'codigo': code, 'desc': desc, 'unidade': un, 'valor': float(r['valor']), 'data': f'{y}-{m}',
                        'url': f'https://api.bcb.gov.br/dados/serie/bcdata.sgs.{code}/dados/ultimos/12?formato=json'}
here = os.path.dirname(os.path.abspath(__file__))
dest = sys.argv[1] if len(sys.argv) > 1 else next(p for p in [os.path.join(here, 'dados', 'taxas.json'), os.path.join(here, 'site', 'dados', 'taxas.json')] if os.path.isdir(os.path.dirname(p)))
json.dump(out, open(dest, 'w'), ensure_ascii=False, indent=1)
print(json.dumps({k: (v['valor'], v['data']) for k, v in out['series'].items()}, ensure_ascii=False))
