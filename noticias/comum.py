"""Funções comuns dos coletores de notícias e legislação (só biblioteca padrão)."""
import re, html, json, hashlib, urllib.request, urllib.parse
from datetime import datetime, timezone, timedelta
from email.utils import parsedate_to_datetime

UA = 'Mozilla/5.0 (compatible; LancertaBot/1.0; +https://lancerta.onrender.com)'
BRT = timezone(timedelta(hours=-3))

def baixar(url, timeout=30, accept=None, tentativas=3):
    import time
    h = {'User-Agent': UA}
    if accept: h['Accept'] = accept
    erro = None
    for t in range(tentativas):
        try:
            req = urllib.request.Request(url, headers=h)
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.read()
        except Exception as e:
            erro = e; time.sleep(2 + 3 * t)
    raise erro

def limpar(s, n=220):
    s = html.unescape(s or '')
    s = re.sub(r'<[^>]+>', ' ', s)
    s = html.unescape(s)
    s = re.sub(r'\s+', ' ', s).strip()
    if len(s) > n:
        s = s[:n].rsplit(' ', 1)[0].rstrip(' ,;:.-') + '…'
    return s

def data_rss(s):
    try:
        d = parsedate_to_datetime(s.strip())
        if d.tzinfo is None: d = d.replace(tzinfo=timezone.utc)
        return d
    except Exception:
        return None

def data_iso(s):
    try:
        s = s.strip()
        d = datetime.fromisoformat(s.replace('Z', '+00:00'))
        if d.tzinfo is None: d = d.replace(tzinfo=BRT)
        return d
    except Exception:
        return None

def chave(*p):
    return hashlib.sha1('|'.join(p).encode()).hexdigest()[:12]

def fmt_data(d):
    return d.astimezone(BRT).strftime('%d/%m/%Y')
