// Backend mínimo da Lancerta (sem dependências): recebe resultados de assembleia e interesse de parceiros, com moderação.
// Pensado para o plano GRATUITO do Render. Atenção: o disco do plano gratuito é efêmero; use /admin/exportar e salve em pipeline/aprovados.json.
// Variáveis: ADMIN_TOKEN (obrigatória), ALLOW_ORIGIN (ex.: https://lancerta.onrender.com), DATA_DIR (padrão ./data)
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const PORT = process.env.PORT || 8080, TOKEN = process.env.ADMIN_TOKEN || '', ORIGIN = process.env.ALLOW_ORIGIN || '';
const DIR = process.env.DATA_DIR || path.join(__dirname, 'data'); fs.mkdirSync(DIR, { recursive: true });
const ARQ = path.join(DIR, 'envios.json');
let DB = fs.existsSync(ARQ) ? JSON.parse(fs.readFileSync(ARQ, 'utf8')) : [];
const salvar = () => fs.writeFileSync(ARQ, JSON.stringify(DB));
const lim = new Map();   // limite por IP em memória (o IP nunca é gravado)
const SALT = crypto.randomBytes(8).toString('hex');
function limitar(ip) { const k = crypto.createHash('sha1').update(SALT + ip).digest('hex'), t = Date.now(), a = (lim.get(k) || []).filter(x => t - x < 3600e3); a.push(t); lim.set(k, a); return a.length <= 10; }
const CPF = /\d{3}\.?\d{3}\.?\d{3}-?\d{2}/;
const txt = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, n);

function valida(rota, b) {
  if (b.site) return null;   // honeypot preenchido = robô
  if (rota === 'assembleias') {
    const d = { administradora: txt(b.administradora, 60), grupo: txt(b.grupo, 12), data_assembleia: txt(b.data_assembleia, 10), tipo_lance: b.tipo_lance === 'sorteio' ? 'sorteio' : 'lance', percentual_vencedor: b.percentual_vencedor === '' ? '' : Number(b.percentual_vencedor), };
    if (!d.administradora || !/^\d{1,8}$/.test(d.grupo) || !/^\d{4}-\d{2}-\d{2}$/.test(d.data_assembleia) || d.data_assembleia > new Date().toISOString().slice(0, 10)) return null;
    if (d.tipo_lance === 'lance' && !(d.percentual_vencedor > 0 && d.percentual_vencedor <= 100)) return null;
    if (CPF.test(JSON.stringify(d))) return null;
    return d;
  }
  if (rota === 'cartas') {   // lista de interesse em carta contemplada (a Lancerta não intermedeia nem recebe pagamentos)
    const SEG = ['imovel', 'veiculo', 'moto', 'pesados', 'servicos'], UFS = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');
    const d = { lado: b.lado === 'vender' ? 'vender' : b.lado === 'comprar' ? 'comprar' : '', segmento: SEG.includes(b.segmento) ? b.segmento : '', valor_aprox: Math.round(Number(b.valor_aprox) || 0), uf: UFS.includes(String(b.uf).toUpperCase()) ? String(b.uf).toUpperCase() : '', contato: txt(b.contato, 80), consentimento: b.consentimento === true };
    if (!d.lado || !d.segmento || !d.uf || !(d.valor_aprox >= 1000 && d.valor_aprox <= 100000000) || d.contato.length < 6 || !d.consentimento) return null;
    if (CPF.test(d.contato) && !/@/.test(d.contato) && d.contato.replace(/\D/g, '').length === 11 && /\.|-/.test(d.contato)) return null;   // parece CPF, não telefone
    return d;
  }
  if (rota === 'interesse') {   // interesse em orientação jurídica (só registro de contato; a Lancerta não presta serviço jurídico)
    const d = { tema: ['carta-quitada', 'legislacao'].includes(b.tema) ? b.tema : '', contato: txt(b.contato, 80), consentimento: b.consentimento === true };
    return d.tema && d.contato.length >= 6 && d.consentimento ? d : null;
  }
  if (rota === 'promocoes') {   // promoção enviada por administradora/parceiro; só vai ao ar após revisão
    const d = { administradora: txt(b.administradora, 60), titulo: txt(b.titulo, 120), validade: txt(b.validade, 10), link: txt(b.link, 200), contato: txt(b.contato, 80), consentimento: b.consentimento === true };
    if (!d.administradora || !d.titulo || !/^https:\/\/[^\s]+$/.test(d.link) || !/^\d{4}-\d{2}-\d{2}$/.test(d.validade) || d.contato.length < 6 || !d.consentimento) return null;
    return d;
  }
  const d = { nome: txt(b.nome, 80), contato: txt(b.contato, 80), volume: Number(b.volume) || 0, administradoras: txt(b.administradoras, 120) };
  return d.nome && d.contato ? d : null;
}
function corpo(req) { return new Promise((ok, no) => { let s = ''; req.on('data', c => { s += c; if (s.length > 4096) { no(new Error('grande')); req.destroy(); } }); req.on('end', () => { try { ok(JSON.parse(s || '{}')); } catch (e) { no(e); } }); }); }
const admin = req => TOKEN && req.headers.authorization === 'Bearer ' + TOKEN;
// limite global: no máximo 300 envios por hora no serviço inteiro (protege o disco efêmero)
let glob = []; function limitarGlobal() { const t = Date.now(); glob = glob.filter(x => t - x < 3600e3); if (glob.length >= 300) return false; glob.push(t); return true; }
// limite de registros guardados
const MAX = 5000;

http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x'), send = (c, o) => { res.writeHead(c, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': ORIGIN || 'https://lancerta.onrender.com', 'Vary': 'Origin', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS' }); res.end(JSON.stringify(o)); };
  if (req.method === 'OPTIONS') return send(204, {});
  try {
    if (u.pathname === '/health') return send(200, { ok: true });
    const m = u.pathname.match(/^\/api\/(assembleias|parceiros|cartas|promocoes|interesse)$/);
    if (m && req.method === 'POST') {
      if (ORIGIN && req.headers.origin && req.headers.origin !== ORIGIN) return send(403, { erro: 'origem não permitida' });
      if (!limitarGlobal() || !limitar(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '')) return send(429, { erro: 'muitas tentativas' });
      const d = valida(m[1], await corpo(req)); if (!d) return send(400, { erro: 'dados inválidos' });
      if (DB.length >= MAX) return send(503, { erro: 'limite de envios atingido' });
      DB.push({ id: crypto.randomBytes(6).toString('hex'), tipo: m[1], estado: 'pendente', em: new Date().toISOString(), dados: d }); salvar();
      return send(201, { ok: true });
    }
    if (u.pathname.startsWith('/admin/')) {
      if (!admin(req)) return send(401, { erro: 'não autorizado' });
      if (u.pathname === '/admin/pendentes') return send(200, DB.filter(x => x.estado === 'pendente'));
      if (u.pathname === '/admin/exportar-tudo') return send(200, DB);
      if (u.pathname === '/admin/exportar') return send(200, DB.filter(x => x.tipo === (u.searchParams.get('tipo') === 'promocoes' ? 'promocoes' : 'assembleias') && x.estado === 'aprovado').map(x => Object.assign({}, x.dados, { coletado_em: x.em })));
      const a = u.pathname.match(/^\/admin\/(aprovar|rejeitar|apagar)\/(\w+)$/);
      if (a && req.method === 'POST') { const i = DB.findIndex(x => x.id === a[2]); if (i < 0) return send(404, {}); if (a[1] === 'apagar') DB.splice(i, 1); else DB[i].estado = a[1] === 'aprovar' ? 'aprovado' : 'rejeitado'; salvar(); return send(200, { ok: true }); }
    }
    send(404, { erro: 'não encontrado' });
  } catch (e) { send(400, { erro: 'requisição inválida' }); }
}).listen(PORT, () => console.log('lancerta-api na porta', PORT));
