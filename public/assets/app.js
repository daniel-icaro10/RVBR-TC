/* RVBR — empréstimos no cartão de crédito
   Aplicação estática: dados ficam no localStorage do navegador. */
(() => {
'use strict';

/* =========================================================
   Utilitários
   ========================================================= */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DAY = 86400000;

const nf2 = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const nf1 = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const nf0 = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
const money = v => nf2.format(v || 0);
const brl = v => 'R$ ' + money(v);
const brlHtml = v => `<small>R$</small>${money(v)}`;
const pct = (x, d = 1) => (d === 1 ? nf1 : nf2).format((x || 0) * 100) + '%';
const compact = v => {
  if (v >= 1e6) return 'R$ ' + nf1.format(v / 1e6) + ' mi';
  if (v >= 1e3) return 'R$ ' + nf0.format(v / 1e3) + ' mil';
  return 'R$ ' + nf0.format(v);
};
const round2 = v => Math.round(v * 100) / 100;
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const pad = n => String(n).padStart(2, '0');
const fDate = iso => { const d = new Date(iso); return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`; };
const fShort = iso => { const d = new Date(iso); return `${pad(d.getDate())} ${MESES[d.getMonth()]}`; };
const fTime = iso => { const d = new Date(iso); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const fDateTime = iso => `${fDate(iso)} às ${fTime(iso)}`;
const relDay = iso => {
  const d = new Date(iso); const today = startOfDay(new Date());
  const diff = Math.round((today - startOfDay(d)) / DAY);
  if (diff === 0) return 'Hoje, ' + fTime(iso);
  if (diff === 1) return 'Ontem, ' + fTime(iso);
  return fShort(iso) + ', ' + fTime(iso);
};
function startOfDay(d) { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; }
const initials = name => String(name || '?').trim().split(/\s+/).filter(Boolean).map((p, i, a) => (i === 0 || i === a.length - 1) ? p[0] : '').join('').toUpperCase().slice(0, 2);
const firstLast = name => { const p = String(name || '').trim().split(/\s+/); return p.length > 1 ? `${p[0]} ${p[p.length - 1]}` : p[0]; };
const digits = s => String(s || '').replace(/\D/g, '');
const uid = () => Math.random().toString(36).slice(2, 10);

const maskCPF = v => { const d = digits(v).slice(0, 11); return d.replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2'); };
const maskPhone = v => { const d = digits(v).slice(0, 11); if (d.length <= 10) return d.replace(/(\d{2})(\d)/, '($1) $2').replace(/(\d{4})(\d)/, '$1-$2'); return d.replace(/(\d{2})(\d)/, '($1) $2').replace(/(\d{5})(\d)/, '$1-$2'); };
const maskCNPJ = v => { const d = digits(v).slice(0, 14); return d.replace(/(\d{2})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1/$2').replace(/(\d{4})(\d{1,2})$/, '$1-$2'); };
const maskCard = v => digits(v).slice(0, 16).replace(/(\d{4})(?=\d)/g, '$1 ');
const maskExp = v => { const d = digits(v).slice(0, 4); return d.length > 2 ? d.slice(0, 2) + '/' + d.slice(2) : d; };
const maskMoney = v => { const d = digits(v).replace(/^0+/, ''); if (!d) return ''; return money(parseInt(d, 10) / 100); };
const parseMoney = v => { const d = digits(v); return d ? parseInt(d, 10) / 100 : 0; };

function validCPF(v) {
  const c = digits(v); if (c.length !== 11 || /^(\d)\1+$/.test(c)) return false;
  let s = 0; for (let i = 0; i < 9; i++) s += +c[i] * (10 - i);
  let r = (s * 10) % 11; if (r === 10) r = 0; if (r !== +c[9]) return false;
  s = 0; for (let i = 0; i < 10; i++) s += +c[i] * (11 - i);
  r = (s * 10) % 11; if (r === 10) r = 0; return r === +c[10];
}
function luhn(num) {
  const d = digits(num); if (d.length < 13) return false;
  let s = 0, alt = false;
  for (let i = d.length - 1; i >= 0; i--) { let n = +d[i]; if (alt) { n *= 2; if (n > 9) n -= 9; } s += n; alt = !alt; }
  return s % 10 === 0;
}
function detectBrand(num) {
  const d = digits(num);
  if (/^(606282|3841)/.test(d)) return 'hipercard';
  if (/^(4011|4312|4389|4514|4576|5041|5066|5067|509|6277|6362|6363|650|6516|6550)/.test(d)) return 'elo';
  if (/^3[47]/.test(d)) return 'amex';
  if (/^(5[1-5]|222[1-9]|22[3-9]|2[3-6]|27[01]|2720)/.test(d)) return 'mastercard';
  if (/^4/.test(d)) return 'visa';
  return null;
}

const BANDEIRAS = [
  { id: 'visa', nome: 'Visa', tag: 'Visa' },
  { id: 'mastercard', nome: 'Mastercard', tag: 'Master' },
  { id: 'elo', nome: 'Elo', tag: 'Elo' },
  { id: 'amex', nome: 'American Express', tag: 'Amex' },
  { id: 'hipercard', nome: 'Hipercard', tag: 'Hiper' },
];
const bandeira = id => BANDEIRAS.find(b => b.id === id) || { id, nome: id, tag: id };

const STATUS = {
  pendente: { label: 'Pendente', desc: 'Aguardando autorização do cartão' },
  aprovada: { label: 'Autorizada', desc: 'Cartão autorizado, aguardando envio do PIX' },
  paga: { label: 'Liquidada', desc: 'PIX enviado ao cliente' },
  cancelada: { label: 'Cancelada', desc: 'Operação cancelada antes da liquidação' },
  estornada: { label: 'Estornada', desc: 'Valor estornado no cartão' },
};
const statusTag = s => `<span class="status ${s}">${STATUS[s]?.label || s}</span>`;
const PIX_TIPOS = { cpf: 'CPF', email: 'E-mail', telefone: 'Telefone', aleatoria: 'Chave aleatória' };

/* =========================================================
   Ícones (traço fino, 24px)
   ========================================================= */
const I = {
  home: '<path d="M4 10.5 12 4l8 6.5V20H4z"/><path d="M10 20v-5h4v5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.4 3.2-5.5 6.5-5.5s5.9 2.1 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c2 .7 3.2 2.5 3.5 5.2"/>',
  percent: '<path d="M19 5 5 19"/><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="17" r="2.5"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  logout: '<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  arrowL: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  arrowR: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  upload: '<path d="M12 20V9M7 14l5-5 5 5M5 4h14"/>',
  print: '<path d="M7 9V4h10v5M7 17H4v-7h16v7h-3"/><path d="M7 14h10v6H7z"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V4H4v12h4"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  chevL: '<path d="m15 6-6 6 6 6"/>',
  chevR: '<path d="m9 6 6 6-6 6"/>',
};
const icon = (n, cls = '') => `<svg viewBox="0 0 24 24" class="${cls}" aria-hidden="true">${I[n]}</svg>`;

/* =========================================================
   Armazenamento
   ========================================================= */
const KEY = 'rvbr.data.v1';
const SKEY = 'rvbr.session';
const TKEY = 'rvbr.theme';

const DEFAULT_RATES = {
  parcelas: [
    [6.9, 3.1], [9.4, 4.6], [11.2, 5.8], [12.9, 7.0], [14.6, 8.1], [16.2, 9.2],
    [17.8, 10.3], [19.3, 11.3], [20.8, 12.3], [22.2, 13.3], [23.6, 14.2], [24.9, 15.1],
    [26.2, 16.0], [27.5, 16.9], [28.7, 17.7], [29.9, 18.5], [31.0, 19.3], [32.1, 20.1],
  ].map(([cliente, mdr], i) => ({ n: i + 1, cliente, mdr })),
  bandeiras: { visa: 0, mastercard: 0, elo: 0.6, amex: 1.2, hipercard: 0.9 },
};
const DEFAULT_CONFIG = {
  empresa: 'RVBR Soluções Financeiras Ltda.',
  cnpj: '41.286.903/0001-52',
  telefone: '(11) 3042-7781',
  endereco: 'Av. Paulista, 1842 — Sala 1207, São Paulo/SP',
  operador: 'Admin',
  emailOperador: 'admin@rvbr.com.br',
  minimo: 100,
  maximo: 30000,
};

function load() {
  try { const raw = localStorage.getItem(KEY); if (raw) return JSON.parse(raw); } catch (e) { /* ignora */ }
  return null;
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { toast('Não foi possível salvar no navegador', true); } }

/* ---------- Dados de demonstração ---------- */
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function genCPF(rnd) {
  const n = Array.from({ length: 9 }, () => Math.floor(rnd() * 10));
  let s = n.reduce((a, d, i) => a + d * (10 - i), 0); let r = (s * 10) % 11; if (r === 10) r = 0; n.push(r);
  s = n.reduce((a, d, i) => a + d * (11 - i), 0); r = (s * 10) % 11; if (r === 10) r = 0; n.push(r);
  return maskCPF(n.join(''));
}

function seed() {
  const rnd = mulberry32(20251127);
  const pick = a => a[Math.floor(rnd() * a.length)];
  const between = (a, b) => a + rnd() * (b - a);
  const nomes = ['Ana', 'Bruno', 'Camila', 'Daniel', 'Eduarda', 'Felipe', 'Gabriela', 'Henrique', 'Isabela', 'João', 'Karina', 'Leonardo', 'Mariana', 'Nicolas', 'Otávio', 'Patrícia', 'Rafaela', 'Samuel', 'Tatiane', 'Vinícius', 'Juliana', 'Marcos', 'Larissa', 'Thiago', 'Beatriz', 'Diego', 'Fernanda', 'Gustavo', 'Letícia', 'Rodrigo'];
  const sobren = ['Silva', 'Souza', 'Oliveira', 'Pereira', 'Lima', 'Carvalho', 'Ferreira', 'Rodrigues', 'Almeida', 'Costa', 'Gomes', 'Martins', 'Araújo', 'Melo', 'Barbosa', 'Ribeiro', 'Cardoso', 'Teixeira', 'Moura', 'Rocha', 'Nascimento', 'Freitas', 'Correia', 'Mendes'];
  const cidades = [['São Paulo', 'SP'], ['Guarulhos', 'SP'], ['Osasco', 'SP'], ['Santo André', 'SP'], ['Campinas', 'SP'], ['Rio de Janeiro', 'RJ'], ['Belo Horizonte', 'MG'], ['Curitiba', 'PR']];
  const now = Date.now();

  const clientes = [];
  const usados = new Set();
  for (let i = 0; i < 32; i++) {
    let nome;
    do { nome = `${pick(nomes)} ${pick(sobren)} ${pick(sobren)}`; } while (usados.has(nome));
    usados.add(nome);
    const [cidade, uf] = pick(cidades);
    const slug = nome.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').split(' ');
    clientes.push({
      id: 'c' + (1000 + i),
      nome, cpf: genCPF(rnd),
      nascimento: `${1965 + Math.floor(rnd() * 35)}-${pad(1 + Math.floor(rnd() * 12))}-${pad(1 + Math.floor(rnd() * 28))}`,
      telefone: maskPhone('119' + String(Math.floor(10000000 + rnd() * 89999999))),
      email: `${slug[0]}.${slug[2]}@${pick(['gmail.com', 'hotmail.com', 'outlook.com', 'uol.com.br'])}`,
      cidade, uf, obs: '',
      criadoEm: new Date(now - between(95, 200) * DAY).toISOString(),
    });
  }

  const operacoes = [];
  let seq = 10241;
  const brandsW = ['visa', 'visa', 'visa', 'mastercard', 'mastercard', 'mastercard', 'mastercard', 'elo', 'elo', 'amex', 'hipercard'];
  const parcW = [1, 2, 3, 3, 4, 5, 6, 6, 6, 8, 10, 10, 10, 12, 12, 12, 12, 15, 18, 18];
  const totalOps = 148;
  const times = Array.from({ length: totalOps }, () => {
    // mais operações recentes (crescimento)
    const back = Math.pow(rnd(), 1.35) * 92;
    const d = new Date(now - back * DAY);
    d.setHours(9 + Math.floor(rnd() * 10), Math.floor(rnd() * 60), 0, 0);
    if (d.getTime() > now) d.setTime(now - rnd() * 3600000);
    return d.getTime();
  }).sort((a, b) => a - b);

  for (const t of times) {
    const c = pick(clientes);
    const b = pick(brandsW);
    const n = pick(parcW);
    const liquido = Math.round(between(3, 120) * (rnd() > 0.85 ? 3 : 1)) * 50;
    const calc = calcular({ modo: 'receber', valor: Math.min(liquido, 28000), n, bandeira: b }, DEFAULT_RATES);
    const ageDays = (now - t) / DAY;
    let status;
    const r = rnd();
    if (ageDays < 0.4) status = r < 0.55 ? 'pendente' : 'aprovada';
    else if (ageDays < 1.5) status = r < 0.15 ? 'pendente' : r < 0.45 ? 'aprovada' : r < 0.95 ? 'paga' : 'cancelada';
    else status = r < 0.88 ? 'paga' : r < 0.96 ? 'cancelada' : 'estornada';

    const criada = new Date(t).toISOString();
    const hist = [{ s: 'pendente', em: criada, txt: 'Operação criada' }];
    const step = m => new Date(t + m * 60000).toISOString();
    if (status === 'aprovada' || status === 'paga' || status === 'estornada') hist.push({ s: 'aprovada', em: step(3 + rnd() * 6), txt: `Autorização ${String(Math.floor(100000 + rnd() * 899999))}` });
    if (status === 'paga' || status === 'estornada') hist.push({ s: 'paga', em: step(12 + rnd() * 40), txt: 'PIX enviado' });
    if (status === 'cancelada') hist.push({ s: 'cancelada', em: step(5 + rnd() * 30), txt: pick(['Cartão recusado pelo emissor', 'Cliente desistiu', 'Limite insuficiente']) });
    if (status === 'estornada') hist.push({ s: 'estornada', em: step(60 * 24 * (1 + rnd() * 4)), txt: 'Contestação do titular' });

    const last4 = String(Math.floor(1000 + rnd() * 8999));
    const tipoPix = pick(['cpf', 'cpf', 'cpf', 'telefone', 'email', 'aleatoria']);
    const chave = tipoPix === 'cpf' ? c.cpf : tipoPix === 'telefone' ? c.telefone : tipoPix === 'email' ? c.email : crypto.randomUUID ? crypto.randomUUID() : uid() + uid();
    operacoes.push({
      id: 'RV-' + (seq++), clienteId: c.id, criadaEm: criada, bandeira: b, last4,
      titular: c.nome.toUpperCase(), n, ...calc, status, pix: { tipo: tipoPix, chave },
      historico: hist.reverse(),
    });
  }
  return { version: 1, seq, clientes, operacoes, taxas: JSON.parse(JSON.stringify(DEFAULT_RATES)), config: { ...DEFAULT_CONFIG } };
}

/* =========================================================
   Cálculo
   ========================================================= */
function rateFor(n, band, rates = db.taxas) {
  const row = rates.parcelas.find(p => p.n === n) || rates.parcelas[0];
  const adj = rates.bandeiras[band] || 0;
  return { cliente: (row.cliente + adj) / 100, mdr: (row.mdr + adj) / 100 };
}
function calcular({ modo, valor, n, bandeira: band }, rates) {
  const r = rateFor(n, band, rates);
  let cobrado, liquido;
  if (modo === 'receber') { liquido = round2(valor); cobrado = Math.ceil((liquido / (1 - r.cliente)) * 100) / 100; }
  else { cobrado = round2(valor); liquido = Math.floor(cobrado * (1 - r.cliente) * 100) / 100; }
  const custo = round2(cobrado * r.mdr);
  const margem = round2(cobrado - liquido - custo);
  return { cobrado, liquido, parcela: round2(cobrado / n), taxa: r.cliente, mdr: r.mdr, custo, margem };
}

/* =========================================================
   Estado
   ========================================================= */
let db = load() || seed();
// migração: perfil antigo de demonstração passa a ser "Admin"
if (db.config.operador === 'Rafael Vasconcelos') db.config.operador = DEFAULT_CONFIG.operador;
if (db.config.emailOperador === 'rafael@rvbr.com.br') db.config.emailOperador = DEFAULT_CONFIG.emailOperador;
save();
let session = (() => { try { return JSON.parse(localStorage.getItem(SKEY)); } catch { return null; } })();

const cliente = id => db.clientes.find(c => c.id === id);
const opsDoCliente = id => db.operacoes.filter(o => o.clienteId === id);
const valida = o => o.status !== 'cancelada' && o.status !== 'estornada';

function applyTheme(t) {
  const root = document.documentElement;
  if (t === 'light' || t === 'dark') root.dataset.theme = t; else delete root.dataset.theme;
}
let theme = (() => { try { return localStorage.getItem(TKEY) || 'system'; } catch { return 'system'; } })();
applyTheme(theme);

/* =========================================================
   Toast / Modal
   ========================================================= */
function toast(msg, err = false) {
  const el = document.createElement('div');
  el.className = 'toast' + (err ? ' err' : '');
  el.innerHTML = `<span class="dot"></span><span>${esc(msg)}</span>`;
  $('#toasts').appendChild(el);
  setTimeout(() => { el.style.transition = 'opacity .2s'; el.style.opacity = '0'; setTimeout(() => el.remove(), 220); }, 2800);
}

function openModal({ title, body, foot = '', size = '', onMount }) {
  const root = $('#modal-root');
  const wrap = document.createElement('div');
  wrap.className = 'overlay';
  wrap.innerHTML = `<div class="modal ${size}" role="dialog" aria-modal="true">
    <div class="modal-head"><h3>${title}</h3><button class="btn ghost sm icon" data-close aria-label="Fechar">${icon('x')}</button></div>
    <div class="modal-body">${body}</div>
    ${foot ? `<div class="modal-foot">${foot}</div>` : ''}
  </div>`;
  root.appendChild(wrap);
  const close = () => { wrap.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = e => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  wrap.addEventListener('mousedown', e => { if (e.target === wrap) close(); });
  $$('[data-close]', wrap).forEach(b => b.addEventListener('click', close));
  bindMasks(wrap);
  onMount && onMount(wrap, close);
  const f = $('input, select, textarea', wrap); f && setTimeout(() => f.focus(), 30);
  return close;
}

function confirmDialog({ title, text, ok = 'Confirmar', danger = false, input = null }) {
  return new Promise(resolve => {
    openModal({
      title, size: 'sm',
      body: `<p style="margin:0 0 ${input ? 16 : 0}px;color:var(--ink-2)">${text}</p>
        ${input ? `<div class="field"><label>${input.label}</label>${input.multiline ? `<textarea class="input" id="dlg-in" placeholder="${esc(input.placeholder || '')}"></textarea>` : `<input class="input" id="dlg-in" placeholder="${esc(input.placeholder || '')}">`}</div>` : ''}`,
      foot: `<button class="btn" data-close>Voltar</button><button class="btn ${danger ? 'danger' : 'primary'}" data-ok>${ok}</button>`,
      onMount(w, close) {
        $('[data-ok]', w).addEventListener('click', () => {
          const v = input ? $('#dlg-in', w).value.trim() : true;
          if (input && input.required && !v) { $('#dlg-in', w).focus(); return; }
          close(); resolve(v);
        });
        $$('[data-close]', w).forEach(b => b.addEventListener('click', () => resolve(null)));
      },
    });
  });
}

/* máscaras declarativas: data-mask="cpf|phone|money|card|exp|cnpj" */
function bindMasks(root) {
  const fns = { cpf: maskCPF, phone: maskPhone, money: maskMoney, card: maskCard, exp: maskExp, cnpj: maskCNPJ };
  $$('[data-mask]', root).forEach(el => {
    const fn = fns[el.dataset.mask]; if (!fn) return;
    el.addEventListener('input', () => { el.value = fn(el.value); });
  });
}

/* =========================================================
   Roteamento
   ========================================================= */
const routes = {
  '': viewDashboard,
  'nova': viewNova,
  'operacoes': viewOperacoes,
  'clientes': viewClientes,
  'taxas': viewTaxas,
  'config': viewConfig,
};
function parseHash() {
  const h = location.hash.replace(/^#\/?/, '');
  const [path, qs] = h.split('?');
  const parts = path.split('/').filter(Boolean);
  return { parts, query: new URLSearchParams(qs || '') };
}
function go(path) { location.hash = '#/' + path.replace(/^\//, ''); }

function render() {
  const app = $('#app');
  $('#modal-root').innerHTML = '';
  if (!session) { app.innerHTML = loginView(); mountLogin(); return; }
  const { parts, query } = parseHash();
  const key = parts[0] || '';
  const view = (routes[key] || viewNotFound)(parts.slice(1), query);
  app.innerHTML = shell(key, view);
  bindShell();
  bindMasks($('.page'));
  view.mount && view.mount($('.page'));
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', render);

/* =========================================================
   Layout
   ========================================================= */
function shell(active, view) {
  const abertas = db.operacoes.filter(o => o.status === 'pendente' || o.status === 'aprovada').length;
  const link = (href, key, ic, label, extra = '') => `<a href="#/${href}" class="${active === key ? 'active' : ''}">${icon(ic)}<span>${label}</span>${extra}</a>`;
  const crumbs = (view.crumbs || []).map((c, i, a) => i === a.length - 1 ? `<b>${esc(c[0])}</b>` : `<a href="#/${c[1]}">${esc(c[0])}</a><span>/</span>`).join('');
  return `<div class="shell">
    <aside class="side">
      <div class="brand"><span class="brand-mark">RVBR<span>.</span></span><span class="brand-sub">crédito no cartão</span></div>
      <nav class="nav">
        <div>
          <div class="nav-group-label">Operação</div>
          ${link('', '', 'home', 'Visão geral')}
          ${link('nova', 'nova', 'plus', 'Nova operação')}
          ${link('operacoes', 'operacoes', 'list', 'Operações', abertas ? `<span class="count">${abertas}</span>` : '')}
        </div>
        <div>
          <div class="nav-group-label">Cadastros</div>
          ${link('clientes', 'clientes', 'users', 'Clientes', `<span class="count">${db.clientes.length}</span>`)}
          ${link('taxas', 'taxas', 'percent', 'Tabela de taxas')}
        </div>
        <div>
          <div class="nav-group-label">Sistema</div>
          ${link('config', 'config', 'gear', 'Configurações')}
        </div>
      </nav>
      <div class="side-foot">
        <div class="avatar">${esc(initials(db.config.operador))}</div>
        <div class="who"><b>${esc(firstLast(db.config.operador))}</b><small>Operador</small></div>
        <button class="btn ghost sm icon" id="logout" title="Sair">${icon('logout')}</button>
      </div>
    </aside>
    <div class="main">
      <header class="topbar">
        <button class="btn ghost icon menu-btn" id="menu" aria-label="Menu">${icon('menu')}</button>
        <div class="crumbs">${crumbs}</div>
        <div class="spacer"></div>
        <form class="search hide-sm" id="gsearch" style="width:260px">${icon('search')}<input class="input" name="q" placeholder="Buscar cliente, CPF ou código" autocomplete="off"></form>
        <button class="btn ghost icon" id="theme" title="Alternar tema">${icon(isDark() ? 'sun' : 'moon')}</button>
        ${active !== 'nova' ? `<a class="btn primary" href="#/nova">${icon('plus')}<span class="hide-sm">Nova operação</span></a>` : ''}
      </header>
      <main class="page">${view.html}</main>
    </div>
  </div>`;
}
function isDark() {
  if (theme === 'dark') return true; if (theme === 'light') return false;
  return window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches;
}
function setTheme(t) { theme = t; try { localStorage.setItem(TKEY, t); } catch { } applyTheme(t); }

function bindShell() {
  $('#logout').addEventListener('click', () => { session = null; try { localStorage.removeItem(SKEY); } catch { } render(); });
  $('#menu').addEventListener('click', () => $('.shell').classList.toggle('nav-open'));
  $$('.nav a').forEach(a => a.addEventListener('click', () => $('.shell').classList.remove('nav-open')));
  $('.main').addEventListener('click', e => { if (!e.target.closest('#menu')) $('.shell').classList.remove('nav-open'); });
  $('#theme').addEventListener('click', () => { setTheme(isDark() ? 'light' : 'dark'); render(); });
  $('#gsearch').addEventListener('submit', e => {
    e.preventDefault();
    const q = e.target.q.value.trim(); if (!q) return;
    const op = db.operacoes.find(o => o.id.toLowerCase() === q.toLowerCase() || o.id.slice(3) === q);
    if (op) return go('operacoes/' + op.id);
    opsFilter.q = q; opsFilter.page = 1;
    go('operacoes');
  });
}

document.addEventListener('keydown', e => {
  if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '')) {
    const s = $('#gsearch input'); if (s && s.offsetParent) { e.preventDefault(); s.focus(); }
  }
});

/* =========================================================
   Login
   ========================================================= */
function loginView() {
  const pagas = db.operacoes.filter(o => o.status === 'paga');
  const vol = pagas.reduce((a, o) => a + o.liquido, 0);
  return `<div class="login">
    <div class="login-left">
      <div class="brand" style="padding:0"><span class="brand-mark">RVBR<span>.</span></span></div>
      <form class="login-form" id="login-form" novalidate>
        <h1>Entrar</h1>
        <p>Acesse o painel de operações.</p>
        <div class="field"><label for="l-email">E-mail</label><input class="input" id="l-email" type="email" value="${esc(db.config.emailOperador)}" autocomplete="username"></div>
        <div class="field"><label for="l-pass">Senha</label><input class="input" id="l-pass" type="password" placeholder="••••••••" autocomplete="current-password"><span class="err">Informe a senha.</span></div>
        <label class="check" style="margin:4px 0 22px"><input type="checkbox" checked> Manter conectado neste computador</label>
        <button class="btn primary" style="width:100%;height:40px" type="submit">Entrar</button>
        <p class="faint" style="font-size:12px;margin-top:18px">Ambiente de demonstração — qualquer senha é aceita.</p>
      </form>
      <div class="login-foot" style="display:flex;justify-content:space-between;gap:12px"><span>© ${new Date().getFullYear()} ${esc(db.config.empresa)}</span><a href="../" style="text-decoration:underline;text-underline-offset:3px">Voltar ao site</a></div>
    </div>
    <div class="login-right">
      <div class="faint" style="font-size:12.5px">Painel do operador</div>
      <div>
        <div class="quote">Crédito no cartão, liquidado no PIX.<br><em>Simule, autorize e acompanhe cada operação em um só lugar.</em></div>
        <div class="login-stats">
          <div><b>${compact(vol)}</b><small>repassados a clientes</small></div>
          <div><b>${nf0.format(pagas.length)}</b><small>operações liquidadas</small></div>
          <div><b>${db.clientes.length}</b><small>clientes ativos</small></div>
        </div>
      </div>
    </div>
  </div>`;
}
function mountLogin() {
  $('#login-form').addEventListener('submit', e => {
    e.preventDefault();
    const p = $('#l-pass');
    if (!p.value) { p.closest('.field').classList.add('invalid'); p.focus(); return; }
    session = { email: $('#l-email').value, em: new Date().toISOString() };
    try { localStorage.setItem(SKEY, JSON.stringify(session)); } catch { }
    if (!location.hash) location.hash = '#/';
    render();
  });
  $('#l-pass').focus();
}

/* =========================================================
   Visão geral
   ========================================================= */
let dashPeriod = 30;

function periodStats(days, offset = 0) {
  const end = startOfDay(new Date()).getTime() + DAY - offset * days * DAY;
  const start = end - days * DAY;
  const ops = db.operacoes.filter(o => { const t = +new Date(o.criadaEm); return t >= start && t < end; });
  const v = ops.filter(valida);
  return {
    ops, valid: v, start, end,
    volume: v.reduce((a, o) => a + o.cobrado, 0),
    repasse: v.reduce((a, o) => a + o.liquido, 0),
    margem: v.reduce((a, o) => a + o.margem, 0),
    count: v.length,
  };
}
function delta(cur, prev) {
  if (!prev) return `<span class="delta flat">—</span>`;
  const d = (cur - prev) / prev;
  const cls = Math.abs(d) < 0.005 ? 'flat' : d > 0 ? 'up' : 'down';
  return `<span class="delta ${cls}">${d > 0 ? '+' : ''}${nf1.format(d * 100)}%</span>`;
}

function viewDashboard() {
  const cur = periodStats(dashPeriod), prev = periodStats(dashPeriod, 1);
  const ticket = cur.count ? cur.volume / cur.count : 0;
  const abertas = db.operacoes.filter(o => o.status === 'pendente' || o.status === 'aprovada').sort((a, b) => b.criadaEm.localeCompare(a.criadaEm));
  const ultimas = [...db.operacoes].sort((a, b) => b.criadaEm.localeCompare(a.criadaEm)).slice(0, 8);

  // bandeiras
  const porB = BANDEIRAS.map(b => ({ ...b, v: cur.valid.filter(o => o.bandeira === b.id).reduce((a, o) => a + o.cobrado, 0) }))
    .filter(b => b.v > 0).sort((a, b) => b.v - a.v);
  const maxB = Math.max(1, ...porB.map(b => b.v));
  // faixas de parcelamento
  const faixas = [['À vista', 1, 1], ['2 a 6x', 2, 6], ['7 a 12x', 7, 12], ['13 a 18x', 13, 18]].map(([l, a, b]) => ({ l, c: cur.valid.filter(o => o.n >= a && o.n <= b).length }));
  const maxF = Math.max(1, ...faixas.map(f => f.c));
  const hour = new Date().getHours();
  const saud = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
  const nome = String(db.config.operador).split(' ')[0];

  const html = `
  <div class="page-head">
    <div><h1>${saud}, ${esc(nome)}</h1><p>${abertas.length ? `${abertas.length} ${abertas.length === 1 ? 'operação aguarda' : 'operações aguardam'} sua ação.` : 'Nenhuma operação pendente no momento.'}</p></div>
    <div class="actions">
      <div class="seg" id="period">
        ${[7, 30, 90].map(d => `<button data-d="${d}" class="${dashPeriod === d ? 'on' : ''}">${d} dias</button>`).join('')}
      </div>
    </div>
  </div>

  <div class="kpis">
    <div class="kpi"><div class="k-label">Volume no cartão ${delta(cur.volume, prev.volume)}</div><div class="k-value">${brlHtml(cur.volume)}</div><div class="k-foot">vs. ${compact(prev.volume)} no período anterior</div></div>
    <div class="kpi"><div class="k-label">Repassado via PIX ${delta(cur.repasse, prev.repasse)}</div><div class="k-value">${brlHtml(cur.repasse)}</div><div class="k-foot">valor líquido aos clientes</div></div>
    <div class="kpi"><div class="k-label">Receita líquida ${delta(cur.margem, prev.margem)}</div><div class="k-value">${brlHtml(cur.margem)}</div><div class="k-foot">margem de ${cur.volume ? pct(cur.margem / cur.volume) : '0%'} sobre o volume</div></div>
    <div class="kpi"><div class="k-label">Operações ${delta(cur.count, prev.count)}</div><div class="k-value">${nf0.format(cur.count)}</div><div class="k-foot">ticket médio ${brl(ticket)}</div></div>
  </div>

  <div class="dash-grid">
    <section class="panel has-chart">
      <div class="panel-head"><h2>Volume no cartão</h2><span class="sub">${dashPeriod === 90 ? 'por semana' : 'por dia'}</span>
        <div class="tools faint" style="font-size:12px">${fShort(new Date(cur.start).toISOString())} — ${fShort(new Date(cur.end - 1).toISOString())}</div></div>
      <div class="chart-wrap" id="chart"></div>
    </section>
    <section class="panel">
      <div class="panel-head"><h2>Distribuição</h2><span class="sub">operações válidas</span></div>
      <div class="panel-body">
        <p class="section-title">Volume por bandeira</p>
        <div class="hbars">
          ${porB.length ? porB.map(b => `<div class="hbar-row"><div class="hb-top"><span>${b.nome}</span><span class="num">${compact(b.v)} · ${pct(b.v / (cur.volume || 1))}</span></div><div class="hbar-track"><div class="hbar-fill" style="width:${(b.v / maxB) * 100}%"></div></div></div>`).join('') : '<div class="faint">Sem dados no período.</div>'}
        </div>
        <p class="section-title" style="margin-top:26px">Operações por parcelamento</p>
        <div class="hbars">
          ${faixas.map(f => `<div class="hbar-row"><div class="hb-top"><span>${f.l}</span><span class="num">${f.c}</span></div><div class="hbar-track"><div class="hbar-fill" style="width:${(f.c / maxF) * 100}%"></div></div></div>`).join('')}
        </div>
      </div>
    </section>
  </div>

  <div class="dash-grid">
    <section class="panel">
      <div class="panel-head"><h2>Últimas operações</h2><div class="tools"><a class="btn sm ghost" href="#/operacoes">Ver todas ${icon('arrowR')}</a></div></div>
      <div class="table-wrap">${opsTable(ultimas, { compact: true })}</div>
    </section>
    <section class="panel">
      <div class="panel-head"><h2>Aguardando ação</h2><span class="sub">${abertas.length}</span></div>
      <div class="list">
        ${abertas.length ? abertas.slice(0, 7).map(o => { const c = cliente(o.clienteId); return `
          <a class="list-item" href="#/operacoes/${o.id}">
            <div class="avatar">${esc(initials(c?.nome))}</div>
            <div class="li-main"><b>${esc(firstLast(c?.nome))}</b><small>${o.id} · ${relDay(o.criadaEm)}</small></div>
            <div class="li-side"><div class="num">${brl(o.liquido)}</div>${statusTag(o.status)}</div>
          </a>`; }).join('') : `<div class="empty"><b>Tudo em dia</b>Nenhuma operação pendente.</div>`}
      </div>
    </section>
  </div>`;

  return {
    crumbs: [['Visão geral', '']], html,
    mount(page) {
      $$('#period button', page).forEach(b => b.addEventListener('click', () => { dashPeriod = +b.dataset.d; render(); }));
      const el = $('#chart', page);
      const draw = () => drawBars(el, buildSeries(cur, dashPeriod));
      draw();
      let raf; const ro = new ResizeObserver(() => { if (!el.isConnected) return ro.disconnect(); cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); });
      ro.observe(el);
    },
  };
}

function buildSeries(cur, days) {
  const bucket = days === 90 ? 7 : 1;
  const out = [];
  for (let t = cur.start; t < cur.end; t += bucket * DAY) {
    const e = Math.min(t + bucket * DAY, cur.end);
    const ops = cur.valid.filter(o => { const x = +new Date(o.criadaEm); return x >= t && x < e; });
    const d0 = new Date(t), d1 = new Date(e - 1);
    out.push({
      label: bucket === 1 ? `${pad(d0.getDate())}/${pad(d0.getMonth() + 1)}` : `${pad(d0.getDate())}/${pad(d0.getMonth() + 1)}`,
      title: bucket === 1 ? `${pad(d0.getDate())} de ${MESES[d0.getMonth()]}` : `${fShort(d0.toISOString())} – ${fShort(d1.toISOString())}`,
      v: ops.reduce((a, o) => a + o.cobrado, 0), c: ops.length,
    });
  }
  return out;
}

function niceMax(m) {
  if (m <= 0) return 1000;
  const raw = m / 4; const p = Math.pow(10, Math.floor(Math.log10(raw))); const n = raw / p;
  const s = (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
  return s * 4;
}
function drawBars(el, data) {
  const W = Math.max(240, el.clientWidth - 40), H = Math.max(240, el.clientHeight - 28);
  const padL = 58, padB = 24, padT = 8;
  const iw = W - padL, ih = H - padB - padT;
  const max = niceMax(Math.max(...data.map(d => d.v)));
  const step = iw / data.length;
  const bw = Math.max(3, Math.min(28, step * 0.62));
  const y = v => padT + ih - (v / max) * ih;
  let g = '';
  for (let i = 0; i <= 4; i++) {
    const v = (max / 4) * i, yy = y(v);
    g += `<line class="${i === 0 ? 'baseline' : 'gridline'}" x1="${padL}" x2="${W}" y1="${yy}" y2="${yy}"/>`;
    g += `<text class="tick" x="${padL - 10}" y="${yy + 3.5}" text-anchor="end">${compact(v).replace('R$ ', '')}</text>`;
  }
  const every = Math.ceil(data.length / Math.max(2, Math.floor(iw / 54)));
  let bars = '', hits = '', labels = '';
  data.forEach((d, i) => {
    const cx = padL + step * i + step / 2;
    const x = cx - bw / 2, top = y(d.v), h = padT + ih - top;
    if (d.v > 0) {
      const r = Math.min(4, bw / 2, h);
      bars += `<path class="bar" data-i="${i}" d="M${x},${padT + ih} V${top + r} Q${x},${top} ${x + r},${top} H${x + bw - r} Q${x + bw},${top} ${x + bw},${top + r} V${padT + ih} Z"/>`;
    }
    hits += `<rect class="hit" data-i="${i}" x="${padL + step * i}" y="${padT}" width="${step}" height="${ih}"/>`;
    if (i % every === 0) labels += `<text class="tick" x="${cx}" y="${H - 6}" text-anchor="middle">${d.label}</text>`;
  });
  el.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Volume no cartão por período">${g}${bars}${labels}${hits}</svg><div class="tooltip"></div>`;
  const tip = $('.tooltip', el);
  const svg = $('svg', el);
  $$('.hit', el).forEach(r => {
    r.addEventListener('mouseenter', () => {
      const i = +r.dataset.i, d = data[i];
      $$('.bar', el).forEach(b => b.classList.toggle('dim', +b.dataset.i !== i));
      tip.innerHTML = `<span>${d.title}</span><b>${brl(d.v)}</b><span>${d.c} ${d.c === 1 ? 'operação' : 'operações'}</span>`;
      const scale = svg.clientWidth / W;
      const cx = (padL + step * i + step / 2) * scale + 20;
      tip.style.left = Math.min(Math.max(cx, 70), el.clientWidth - 70) + 'px';
      tip.style.top = (Math.min(y(d.v), padT + ih - 4) * scale + 16) + 'px';
      tip.classList.add('show');
    });
  });
  svg.addEventListener('mouseleave', () => { tip.classList.remove('show'); $$('.bar', el).forEach(b => b.classList.remove('dim')); });
}

/* =========================================================
   Tabela de operações (reutilizável)
   ========================================================= */
function opsTable(list, { compact: cpt = false, hideClient = false } = {}) {
  if (!list.length) return `<div class="empty"><b>Nenhuma operação encontrada</b>Ajuste os filtros ou crie uma nova operação.</div>`;
  return `<table class="t">
    <thead><tr>
      <th>Código</th>${hideClient ? '' : '<th>Cliente</th>'}<th>Data</th>${cpt ? '' : '<th>Cartão</th>'}<th class="right">Parc.</th>
      <th class="right">No cartão</th>${cpt ? '' : '<th class="right">Cliente recebe</th><th class="right">Margem</th>'}<th>Status</th>
    </tr></thead>
    <tbody>
      ${list.map(o => { const c = cliente(o.clienteId); return `<tr class="link" data-href="#/operacoes/${o.id}">
        <td class="mono nowrap">${o.id}</td>
        ${hideClient ? '' : `<td><div class="cell-main nowrap">${esc(firstLast(c?.nome || 'Cliente removido'))}</div>${cpt ? '' : `<div class="cell-sub mono">${esc(c?.cpf || '')}</div>`}</td>`}
        <td class="nowrap"><div>${fDate(o.criadaEm)}</div>${cpt ? '' : `<div class="cell-sub">${fTime(o.criadaEm)}</div>`}</td>
        ${cpt ? '' : `<td><span class="card-chip"><span class="brand-tag">${bandeira(o.bandeira).tag}</span>•••• ${o.last4}</span></td>`}
        <td class="right mono">${o.n}x</td>
        <td class="right mono nowrap">${brl(o.cobrado)}</td>
        ${cpt ? '' : `<td class="right mono nowrap">${brl(o.liquido)}</td><td class="right mono nowrap muted">${brl(o.margem)}</td>`}
        <td>${statusTag(o.status)}</td>
      </tr>`; }).join('')}
    </tbody>
  </table>`;
}
document.addEventListener('click', e => {
  const tr = e.target.closest('tr[data-href]');
  if (tr && !e.target.closest('a,button,input')) location.hash = tr.dataset.href;
});

/* =========================================================
   Operações — lista
   ========================================================= */
const opsFilter = { q: '', status: 'todas', periodo: '90', bandeira: '', page: 1 };
const PAGE = 15;

function filteredOps() {
  const f = opsFilter; const q = f.q.toLowerCase().trim(); const qd = digits(q);
  const since = f.periodo === 'all' ? 0 : startOfDay(new Date()).getTime() - (+f.periodo - 1) * DAY;
  return db.operacoes.filter(o => {
    if (f.status !== 'todas' && o.status !== f.status) return false;
    if (f.bandeira && o.bandeira !== f.bandeira) return false;
    if (+new Date(o.criadaEm) < since) return false;
    if (q) {
      const c = cliente(o.clienteId);
      const hay = `${o.id} ${c?.nome || ''} ${o.titular}`.toLowerCase();
      if (!hay.includes(q) && !(qd.length >= 3 && (digits(c?.cpf).includes(qd) || o.last4 === qd))) return false;
    }
    return true;
  }).sort((a, b) => b.criadaEm.localeCompare(a.criadaEm));
}

function viewOperacoes(parts) {
  if (parts[0]) return viewOperacao(parts[0]);
  const html = `
  <div class="page-head">
    <div><h1>Operações</h1><p>Histórico completo de empréstimos no cartão.</p></div>
    <div class="actions"><button class="btn" id="csv">${icon('download')} Exportar CSV</button></div>
  </div>
  <section class="panel" id="ops-panel"></section>`;
  return {
    crumbs: [['Operações', 'operacoes']], html,
    mount(page) {
      const panel = $('#ops-panel', page);
      const draw = (keepFocus) => {
        const list = filteredOps();
        const base = db.operacoes.filter(o => {
          const since = opsFilter.periodo === 'all' ? 0 : startOfDay(new Date()).getTime() - (+opsFilter.periodo - 1) * DAY;
          return +new Date(o.criadaEm) >= since;
        });
        const cnt = s => s === 'todas' ? base.length : base.filter(o => o.status === s).length;
        const pages = Math.max(1, Math.ceil(list.length / PAGE));
        opsFilter.page = Math.min(opsFilter.page, pages);
        const slice = list.slice((opsFilter.page - 1) * PAGE, opsFilter.page * PAGE);
        const tot = list.filter(valida);
        panel.innerHTML = `
          <div class="toolbar">
            <div class="search">${icon('search')}<input class="input" id="f-q" placeholder="Código, cliente, CPF ou final do cartão" value="${esc(opsFilter.q)}"></div>
            <select class="input" id="f-per">
              ${[['7', 'Últimos 7 dias'], ['30', 'Últimos 30 dias'], ['90', 'Últimos 90 dias'], ['all', 'Todo o período']].map(([v, l]) => `<option value="${v}" ${opsFilter.periodo === v ? 'selected' : ''}>${l}</option>`).join('')}
            </select>
            <select class="input" id="f-band">
              <option value="">Todas as bandeiras</option>
              ${BANDEIRAS.map(b => `<option value="${b.id}" ${opsFilter.bandeira === b.id ? 'selected' : ''}>${b.nome}</option>`).join('')}
            </select>
          </div>
          <div class="toolbar">
            <div class="chips">
              ${['todas', 'pendente', 'aprovada', 'paga', 'cancelada', 'estornada'].map(s => `<button class="chip ${opsFilter.status === s ? 'on' : ''}" data-s="${s}">${s === 'todas' ? 'Todas' : STATUS[s].label}<span class="c">${cnt(s)}</span></button>`).join('')}
            </div>
            <div style="margin-left:auto;font-size:12.5px" class="muted">Volume filtrado: <span class="mono" style="color:var(--ink)">${brl(tot.reduce((a, o) => a + o.cobrado, 0))}</span> · margem <span class="mono" style="color:var(--ink)">${brl(tot.reduce((a, o) => a + o.margem, 0))}</span></div>
          </div>
          <div class="table-wrap">${opsTable(slice)}</div>
          <div class="pager">
            <span>${list.length ? `${(opsFilter.page - 1) * PAGE + 1}–${Math.min(opsFilter.page * PAGE, list.length)} de ${list.length}` : '0 resultados'}</span>
            <span class="spacer"></span>
            <button class="btn sm icon" id="pg-prev" ${opsFilter.page <= 1 ? 'disabled' : ''} aria-label="Anterior">${icon('chevL')}</button>
            <span class="mono">${opsFilter.page} / ${pages}</span>
            <button class="btn sm icon" id="pg-next" ${opsFilter.page >= pages ? 'disabled' : ''} aria-label="Próxima">${icon('chevR')}</button>
          </div>`;
        const qi = $('#f-q', panel);
        if (keepFocus) { qi.focus(); qi.setSelectionRange(qi.value.length, qi.value.length); }
        qi.addEventListener('input', () => { opsFilter.q = qi.value; opsFilter.page = 1; draw(true); });
        $('#f-per', panel).addEventListener('change', e => { opsFilter.periodo = e.target.value; opsFilter.page = 1; draw(); });
        $('#f-band', panel).addEventListener('change', e => { opsFilter.bandeira = e.target.value; opsFilter.page = 1; draw(); });
        $$('.chip', panel).forEach(c => c.addEventListener('click', () => { opsFilter.status = c.dataset.s; opsFilter.page = 1; draw(); }));
        $('#pg-prev', panel).addEventListener('click', () => { opsFilter.page--; draw(); });
        $('#pg-next', panel).addEventListener('click', () => { opsFilter.page++; draw(); });
      };
      draw();
      $('#csv', page).addEventListener('click', () => exportCSV(filteredOps()));
    },
  };
}

function exportCSV(list) {
  const head = ['Código', 'Data', 'Cliente', 'CPF', 'Bandeira', 'Final', 'Parcelas', 'Valor parcela', 'Valor no cartão', 'Cliente recebe', 'Taxa cliente', 'Custo adquirente', 'Margem', 'Status'];
  const rows = list.map(o => {
    const c = cliente(o.clienteId);
    return [o.id, fDateTime(o.criadaEm), c?.nome || '', c?.cpf || '', bandeira(o.bandeira).nome, o.last4, o.n, money(o.parcela), money(o.cobrado), money(o.liquido), pct(o.taxa, 2), money(o.custo), money(o.margem), STATUS[o.status].label];
  });
  const csv = [head, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\r\n');
  download('﻿' + csv, `rvbr-operacoes-${new Date().toISOString().slice(0, 10)}.csv`, 'text/csv;charset=utf-8');
  toast(`${list.length} operações exportadas`);
}
function download(content, name, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

/* =========================================================
   Operação — detalhe
   ========================================================= */
function viewOperacao(id) {
  const o = db.operacoes.find(x => x.id === id);
  if (!o) return viewNotFound();
  const c = cliente(o.clienteId);
  const b = bandeira(o.bandeira);
  const acoes = {
    pendente: `<button class="btn accent" data-act="aprovar" style="width:100%">Confirmar autorização</button>
               <button class="btn danger" data-act="cancelar" style="width:100%">Cancelar operação</button>`,
    aprovada: `<button class="btn accent" data-act="pagar" style="width:100%">Registrar envio do PIX</button>
               <button class="btn danger" data-act="cancelar" style="width:100%">Cancelar operação</button>`,
    paga: `<button class="btn danger" data-act="estornar" style="width:100%">Registrar estorno</button>`,
    cancelada: '', estornada: '',
  }[o.status];

  const html = `
  <div class="page-head">
    <div>
      <div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap"><h1 class="mono" style="font-weight:500">${o.id}</h1>${statusTag(o.status)}</div>
      <p>${STATUS[o.status].desc} · criada em ${fDateTime(o.criadaEm)}</p>
    </div>
    <div class="actions">
      <button class="btn" data-act="dup">${icon('copy')} Duplicar</button>
      <button class="btn" data-act="print">${icon('print')} Comprovante</button>
    </div>
  </div>

  <div class="detail-grid">
    <div style="display:flex;flex-direction:column;gap:20px">
      <section class="panel">
        <div class="hero-line">
          <div><div class="label">Valor no cartão</div><div class="v">${brlHtml(o.cobrado)}</div></div>
          <div><div class="label">Parcelamento</div><div class="v">${o.n}x <small style="margin-left:2px">de</small>${money(o.parcela)}</div></div>
          <div><div class="label">Cliente recebe</div><div class="v">${brlHtml(o.liquido)}</div></div>
        </div>
        <div class="panel-body grid-2" style="gap:32px">
          <div>
            <p class="section-title">Composição</p>
            <dl class="dl">
              <div><dt>Valor cobrado no cartão</dt><dd>${brl(o.cobrado)}</dd></div>
              <div><dt>Taxa ao cliente (${pct(o.taxa, 2)})</dt><dd>− ${brl(o.cobrado - o.liquido)}</dd></div>
              <div class="total"><dt>Repasse ao cliente</dt><dd>${brl(o.liquido)}</dd></div>
            </dl>
          </div>
          <div>
            <p class="section-title">Resultado RVBR</p>
            <dl class="dl">
              <div><dt>Receita de taxa</dt><dd>${brl(o.cobrado - o.liquido)}</dd></div>
              <div><dt>Custo adquirente (${pct(o.mdr, 2)})</dt><dd>− ${brl(o.custo)}</dd></div>
              <div class="total"><dt>Margem</dt><dd>${brl(o.margem)}</dd></div>
            </dl>
          </div>
        </div>
      </section>

      <section class="panel">
        <div class="panel-head"><h2>Dados da operação</h2></div>
        <div class="panel-body grid-2" style="gap:32px">
          <div>
            <p class="section-title">Cartão</p>
            <dl class="dl">
              <div><dt>Bandeira</dt><dd class="text">${b.nome}</dd></div>
              <div><dt>Número</dt><dd>•••• •••• •••• ${o.last4}</dd></div>
              <div><dt>Titular</dt><dd class="text">${esc(o.titular)}</dd></div>
            </dl>
          </div>
          <div>
            <p class="section-title">Recebimento</p>
            <dl class="dl">
              <div><dt>Forma</dt><dd class="text">PIX</dd></div>
              <div><dt>Tipo de chave</dt><dd class="text">${PIX_TIPOS[o.pix.tipo]}</dd></div>
              <div><dt>Chave</dt><dd style="max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${esc(o.pix.chave)}">${esc(o.pix.chave)}</dd></div>
            </dl>
          </div>
        </div>
      </section>

      <section class="panel">
        <div class="panel-head"><h2>Histórico</h2><div class="tools"><button class="btn sm" data-act="nota">${icon('edit')} Adicionar nota</button></div></div>
        <div class="panel-body">
          <ul class="timeline">
            ${o.historico.map(h => `<li><b>${h.s === 'nota' ? 'Nota' : STATUS[h.s]?.label || h.s}</b><small>${fDateTime(h.em)}</small>${h.txt ? `<p>${esc(h.txt)}</p>` : ''}</li>`).join('')}
          </ul>
        </div>
      </section>
    </div>

    <div style="display:flex;flex-direction:column;gap:20px">
      ${acoes ? `<section class="panel"><div class="panel-head"><h2>Próximo passo</h2></div><div class="panel-body" style="display:flex;flex-direction:column;gap:8px">
        <p class="muted" style="margin:0 0 8px;font-size:13px">${o.status === 'pendente' ? 'Passe o valor na maquininha e confirme quando o emissor autorizar.' : o.status === 'aprovada' ? `Envie <b class="mono" style="color:var(--ink)">${brl(o.liquido)}</b> para a chave PIX do cliente e registre o envio.` : 'Se o titular contestar a compra, registre o estorno.'}</p>
        ${acoes}</div></section>` : ''}
      <section class="panel">
        <div class="panel-head"><h2>Cliente</h2>${c ? `<div class="tools"><a class="btn sm ghost" href="#/clientes/${c.id}">Abrir ${icon('arrowR')}</a></div>` : ''}</div>
        <div class="panel-body">
          ${c ? `<div class="profile" style="margin-bottom:16px"><div class="avatar">${esc(initials(c.nome))}</div><div><b style="font-weight:500">${esc(c.nome)}</b><div class="faint mono" style="font-size:12px">${esc(c.cpf)}</div></div></div>
          <dl class="dl">
            <div><dt>Telefone</dt><dd>${esc(c.telefone)}</dd></div>
            <div><dt>E-mail</dt><dd class="text" style="font-size:13px">${esc(c.email)}</dd></div>
            <div><dt>Operações</dt><dd>${opsDoCliente(c.id).length}</dd></div>
          </dl>` : '<span class="faint">Cliente removido.</span>'}
        </div>
      </section>
    </div>
  </div>`;

  return {
    crumbs: [['Operações', 'operacoes'], [o.id, '']], html,
    mount(page) {
      const push = (s, txt) => { o.historico.unshift({ s, em: new Date().toISOString(), txt }); if (s !== 'nota') o.status = s; save(); render(); };
      $$('[data-act]', page).forEach(btn => btn.addEventListener('click', async () => {
        const a = btn.dataset.act;
        if (a === 'aprovar') {
          const v = await confirmDialog({ title: 'Confirmar autorização', text: `O emissor autorizou a cobrança de <b>${brl(o.cobrado)}</b> em ${o.n}x?`, ok: 'Confirmar', input: { label: 'Código de autorização (NSU)', placeholder: 'Opcional' } });
          if (v !== null) { push('aprovada', v && v !== true ? `Autorização ${v}` : 'Autorização confirmada'); toast('Operação autorizada'); }
        } else if (a === 'pagar') {
          const v = await confirmDialog({ title: 'Registrar envio do PIX', text: `Confirme o envio de <b>${brl(o.liquido)}</b> para a chave ${PIX_TIPOS[o.pix.tipo].toLowerCase()} <span class="mono">${esc(o.pix.chave)}</span>.`, ok: 'Registrar envio', input: { label: 'ID da transação (E2E)', placeholder: 'Opcional' } });
          if (v !== null) { push('paga', v && v !== true ? `PIX enviado · E2E ${v}` : 'PIX enviado'); toast('Operação liquidada'); }
        } else if (a === 'cancelar') {
          const v = await confirmDialog({ title: 'Cancelar operação', text: 'A operação será encerrada e não poderá ser retomada.', ok: 'Cancelar operação', danger: true, input: { label: 'Motivo', placeholder: 'Ex.: cartão recusado', required: true } });
          if (v) { push('cancelada', v); toast('Operação cancelada'); }
        } else if (a === 'estornar') {
          const v = await confirmDialog({ title: 'Registrar estorno', text: `O valor de ${brl(o.cobrado)} será marcado como estornado no cartão.`, ok: 'Registrar estorno', danger: true, input: { label: 'Motivo', placeholder: 'Ex.: contestação do titular', required: true } });
          if (v) { push('estornada', v); toast('Estorno registrado'); }
        } else if (a === 'nota') {
          const v = await confirmDialog({ title: 'Adicionar nota', text: 'A nota fica registrada no histórico da operação.', ok: 'Salvar nota', input: { label: 'Nota', multiline: true, required: true } });
          if (v) { push('nota', v); toast('Nota adicionada'); }
        } else if (a === 'print') {
          printReceipt(o);
        } else if (a === 'dup') {
          draft = newDraft({ clienteId: o.clienteId, modo: 'receber', valor: o.liquido, n: o.n, bandeira: o.bandeira });
          draft.step = 2; go('nova');
        }
      }));
    },
  };
}

function printReceipt(o) {
  const c = cliente(o.clienteId) || {};
  const cfg = db.config;
  $('#print-root').innerHTML = `<div class="receipt">
    <div class="r-head"><div><h1>RVBR.</h1><div style="font-size:11px">${esc(cfg.empresa)}<br>CNPJ ${esc(cfg.cnpj)}</div></div>
    <div style="text-align:right;font-size:11px"><b style="font-size:14px;font-family:var(--mono)">${o.id}</b><br>${fDateTime(o.criadaEm)}<br>${STATUS[o.status].label}</div></div>
    <h2>Cliente</h2>
    <table><tr><td>Nome</td><td>${esc(c.nome)}</td></tr><tr><td>CPF</td><td>${esc(c.cpf)}</td></tr><tr><td>Telefone</td><td>${esc(c.telefone)}</td></tr></table>
    <h2>Cartão</h2>
    <table><tr><td>Bandeira</td><td>${bandeira(o.bandeira).nome}</td></tr><tr><td>Número</td><td>•••• ${o.last4}</td></tr><tr><td>Titular</td><td>${esc(o.titular)}</td></tr></table>
    <h2>Condições</h2>
    <table>
      <tr><td>Valor cobrado no cartão</td><td>${brl(o.cobrado)}</td></tr>
      <tr><td>Parcelamento</td><td>${o.n}x de ${brl(o.parcela)}</td></tr>
      <tr><td>Taxa de serviço</td><td>${pct(o.taxa, 2)} (${brl(o.cobrado - o.liquido)})</td></tr>
      <tr><td><b>Valor creditado ao cliente</b></td><td><b>${brl(o.liquido)}</b></td></tr>
      <tr><td>Forma de crédito</td><td>PIX · ${PIX_TIPOS[o.pix.tipo]} ${esc(o.pix.chave)}</td></tr>
    </table>
    <p class="small">Declaro estar ciente de que o valor acima será cobrado no meu cartão de crédito conforme o parcelamento indicado, incluindo a taxa de serviço, e que o crédito líquido será feito via PIX na chave informada. As parcelas seguem as condições do emissor do cartão.</p>
    <div class="sign"><div>${esc(c.nome)}</div><div>${esc(cfg.empresa)}</div></div>
    <p class="small" style="text-align:center">${esc(cfg.endereco)} · ${esc(cfg.telefone)}</p>
  </div>`;
  window.print();
}

/* =========================================================
   Nova operação
   ========================================================= */
let draft = null;
function newDraft(p = {}) {
  return { step: 1, clienteId: null, modo: 'receber', valor: 1000, n: 10, bandeira: 'visa', card: { num: '', nome: '', exp: '', cvv: '' }, pix: { tipo: 'cpf', chave: '' }, aceite: false, ...p };
}

function viewNova(parts, query) {
  if (!draft) draft = newDraft();
  const qc = query.get('cliente');
  if (qc && cliente(qc)) { draft = newDraft({ clienteId: qc }); draft.step = 2; history.replaceState(null, '', '#/nova'); }
  const steps = ['Cliente', 'Simulação', 'Cartão e PIX', 'Revisão'];
  const html = `
  <div class="page-head">
    <div><h1>Nova operação</h1><p>Simule, registre o cartão e defina o recebimento.</p></div>
    <div class="actions"><button class="btn ghost" id="reset">Recomeçar</button></div>
  </div>
  <div class="steps">${steps.map((s, i) => `<div class="step ${draft.step === i + 1 ? 'on' : draft.step > i + 1 ? 'done' : ''}" data-step="${i + 1}"><span class="n">${draft.step > i + 1 ? '✓' : i + 1}</span><span class="t">${s}</span></div>`).join('')}</div>
  <div class="op-layout">
    <div id="step-body"></div>
    <aside class="panel summary" id="summary"></aside>
  </div>`;
  return {
    crumbs: [['Operações', 'operacoes'], ['Nova operação', '']], html,
    mount(page) {
      $('#reset', page).addEventListener('click', () => { draft = newDraft(); render(); });
      $$('.step.done', page).forEach(s => s.addEventListener('click', () => { draft.step = +s.dataset.step; render(); }));
      const body = $('#step-body', page);
      [stepCliente, stepSimulacao, stepCartao, stepRevisao][draft.step - 1](body);
      bindMasks(body);
      drawSummary();
    },
  };
}

function calcDraft() { return calcular({ modo: draft.modo, valor: draft.valor, n: draft.n, bandeira: draft.bandeira }, db.taxas); }

function drawSummary() {
  const el = $('#summary'); if (!el) return;
  const c = cliente(draft.clienteId);
  const r = calcDraft();
  el.innerHTML = `
    <div class="hero">
      <div class="label">Cliente recebe via PIX</div>
      <div class="v">${brlHtml(r.liquido)}</div>
      <div class="s">cobrando <span class="mono">${brl(r.cobrado)}</span> no cartão</div>
    </div>
    <div class="panel-body">
      <dl class="dl">
        <div><dt>Cliente</dt><dd class="text">${c ? esc(firstLast(c.nome)) : '<span class="faint">—</span>'}</dd></div>
        <div><dt>Bandeira</dt><dd class="text">${bandeira(draft.bandeira).nome}</dd></div>
        <div><dt>Parcelas</dt><dd>${draft.n}x de ${money(r.parcela)}</dd></div>
        <div><dt>Taxa ao cliente</dt><dd>${pct(r.taxa, 2)}</dd></div>
        <div><dt>Custo adquirente</dt><dd>${brl(r.custo)}</dd></div>
        <div class="total"><dt>Margem RVBR</dt><dd>${brl(r.margem)}</dd></div>
      </dl>
    </div>`;
}

function stepNav(body, { back = true, nextLabel = 'Continuar', onNext }) {
  const foot = document.createElement('div');
  foot.className = 'form-foot';
  foot.innerHTML = `${back ? `<button class="btn" data-back>${icon('arrowL')} Voltar</button>` : ''}<span class="spacer"></span><button class="btn primary" data-next>${nextLabel} ${icon('arrowR')}</button>`;
  body.appendChild(foot);
  back && $('[data-back]', foot).addEventListener('click', () => { draft.step--; render(); });
  $('[data-next]', foot).addEventListener('click', onNext);
}

function stepCliente(body) {
  let q = '';
  body.innerHTML = `<section class="panel">
    <div class="panel-head"><h2>Quem é o cliente?</h2><div class="tools"><button class="btn sm" id="novo-cli">${icon('plus')} Cadastrar cliente</button></div></div>
    <div class="panel-body">
      <div class="search" style="margin-bottom:14px">${icon('search')}<input class="input" id="cq" placeholder="Buscar por nome ou CPF"></div>
      <div class="client-pick" id="cpick"></div>
    </div>
  </section>`;
  const drawList = () => {
    const qq = q.toLowerCase(), qd = digits(q);
    const list = db.clientes.filter(c => !q || c.nome.toLowerCase().includes(qq) || (qd && digits(c.cpf).includes(qd)))
      .sort((a, b) => (b.id === draft.clienteId) - (a.id === draft.clienteId) || a.nome.localeCompare(b.nome));
    $('#cpick').innerHTML = list.length ? list.map(c => `<button class="client-opt ${draft.clienteId === c.id ? 'sel' : ''}" data-id="${c.id}"><div class="avatar">${esc(initials(c.nome))}</div><div style="min-width:0"><b>${esc(c.nome)}</b><small>${esc(c.cpf)}</small></div></button>`).join('')
      : `<div class="empty" style="grid-column:1/-1"><b>Nenhum cliente encontrado</b>Cadastre um novo cliente para continuar.</div>`;
    $$('.client-opt').forEach(b => b.addEventListener('click', () => { draft.clienteId = b.dataset.id; drawList(); drawSummary(); }));
    $$('.client-opt').forEach(b => b.addEventListener('dblclick', () => { draft.clienteId = b.dataset.id; draft.step = 2; render(); }));
  };
  drawList();
  $('#cq').addEventListener('input', e => { q = e.target.value; drawList(); });
  $('#novo-cli').addEventListener('click', () => clienteForm(null, c => { draft.clienteId = c.id; drawList(); drawSummary(); }));
  stepNav(body, { back: false, onNext: () => { if (!draft.clienteId) return toast('Selecione um cliente', true); draft.step = 2; render(); } });
}

function stepSimulacao(body) {
  const cfg = db.config;
  body.innerHTML = `<section class="panel">
    <div class="panel-head"><h2>Simulação</h2>
      <div class="tools"><div class="seg" id="modo"><button data-m="receber" class="${draft.modo === 'receber' ? 'on' : ''}">Cliente quer receber</button><button data-m="cobrar" class="${draft.modo === 'cobrar' ? 'on' : ''}">Valor no cartão</button></div></div>
    </div>
    <div class="panel-body">
      <div class="grid-2" style="align-items:end">
        <div class="field">
          <label for="valor" id="valor-lbl">${draft.modo === 'receber' ? 'Valor que o cliente vai receber' : 'Valor a cobrar no cartão'}</label>
          <div class="input-group big"><span class="addon">R$</span><input class="input" id="valor" inputmode="numeric" data-mask="money" value="${money(draft.valor)}"></div>
        </div>
        <div class="field">
          <label>Bandeira</label>
          <select class="input" id="band" style="height:54px">${BANDEIRAS.map(b => `<option value="${b.id}" ${draft.bandeira === b.id ? 'selected' : ''}>${b.nome}</option>`).join('')}</select>
        </div>
      </div>
      <div class="hint faint" style="margin-top:8px;font-size:12px">Limites: ${brl(cfg.minimo)} a ${brl(cfg.maximo)} líquidos por operação.</div>
    </div>
    <div class="table-wrap" style="border-top:1px solid var(--line-2)">
      <table class="t inst-table"><thead><tr><th style="width:36px"></th><th>Parcelas</th><th class="right">Valor da parcela</th><th class="right">Total no cartão</th><th class="right">Cliente recebe</th><th class="right">Taxa</th></tr></thead><tbody id="inst"></tbody></table>
    </div>
  </section>`;
  const drawInst = () => {
    $('#inst').innerHTML = db.taxas.parcelas.map(p => {
      const r = calcular({ modo: draft.modo, valor: draft.valor, n: p.n, bandeira: draft.bandeira }, db.taxas);
      return `<tr data-n="${p.n}" class="${draft.n === p.n ? 'sel' : ''}"><td><span class="radio-dot"></span></td><td class="mono">${p.n}x</td><td class="right mono">${brl(r.parcela)}</td><td class="right mono">${brl(r.cobrado)}</td><td class="right mono">${brl(r.liquido)}</td><td class="right mono muted">${pct(r.taxa, 2)}</td></tr>`;
    }).join('');
    $$('#inst tr').forEach(tr => tr.addEventListener('click', () => { draft.n = +tr.dataset.n; $$('#inst tr').forEach(x => x.classList.toggle('sel', x === tr)); drawSummary(); }));
  };
  drawInst();
  $('#valor').addEventListener('input', e => { draft.valor = parseMoney(e.target.value); drawInst(); drawSummary(); });
  $('#band').addEventListener('change', e => { draft.bandeira = e.target.value; drawInst(); drawSummary(); });
  $$('#modo button').forEach(b => b.addEventListener('click', () => {
    if (draft.modo === b.dataset.m) return;
    const r = calcDraft();
    draft.modo = b.dataset.m;
    draft.valor = draft.modo === 'receber' ? r.liquido : r.cobrado;
    render();
  }));
  stepNav(body, {
    onNext: () => {
      const r = calcDraft();
      if (r.liquido < cfg.minimo) return toast(`Valor líquido mínimo: ${brl(cfg.minimo)}`, true);
      if (r.liquido > cfg.maximo) return toast(`Valor líquido máximo: ${brl(cfg.maximo)}`, true);
      const c = cliente(draft.clienteId);
      if (!draft.pix.chave && c) draft.pix = { tipo: 'cpf', chave: c.cpf };
      if (!draft.card.nome && c) draft.card.nome = c.nome.toUpperCase();
      draft.step = 3; render();
    },
  });
}

function stepCartao(body) {
  const c = cliente(draft.clienteId);
  body.innerHTML = `<section class="panel">
    <div class="panel-head"><h2>Cartão de crédito</h2></div>
    <div class="panel-body" style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:28px;align-items:start" id="card-grid">
      <div style="display:flex;flex-direction:column;gap:14px">
        <div class="field" id="f-num"><label for="cnum">Número do cartão</label><input class="input mono" id="cnum" inputmode="numeric" data-mask="card" placeholder="0000 0000 0000 0000" value="${esc(draft.card.num)}" autocomplete="off"><span class="err">Número de cartão inválido.</span></div>
        <div class="field" id="f-nome"><label for="cnome">Nome impresso</label><input class="input" id="cnome" style="text-transform:uppercase" value="${esc(draft.card.nome)}" autocomplete="off"><span class="err">Informe o nome impresso.</span></div>
        <div class="grid-2">
          <div class="field" id="f-exp"><label for="cexp">Validade</label><input class="input mono" id="cexp" inputmode="numeric" data-mask="exp" placeholder="MM/AA" value="${esc(draft.card.exp)}" autocomplete="off"><span class="err">Validade inválida.</span></div>
          <div class="field" id="f-cvv"><label for="ccvv">CVV</label><input class="input mono" id="ccvv" inputmode="numeric" maxlength="4" placeholder="•••" value="${esc(draft.card.cvv)}" autocomplete="off"><span class="err">CVV inválido.</span></div>
        </div>
        <div class="callout">${icon('info')}<span>Apenas os 4 últimos dígitos ficam salvos. O CVV não é armazenado.</span></div>
      </div>
      <div class="ccard" id="ccard" style="width:300px"></div>
    </div>
  </section>
  <section class="panel" style="margin-top:20px">
    <div class="panel-head"><h2>Recebimento via PIX</h2></div>
    <div class="panel-body">
      <div class="grid-2">
        <div class="field"><label for="ptipo">Tipo de chave</label><select class="input" id="ptipo">${Object.entries(PIX_TIPOS).map(([k, v]) => `<option value="${k}" ${draft.pix.tipo === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
        <div class="field" id="f-chave"><label for="pchave">Chave</label><input class="input" id="pchave" value="${esc(draft.pix.chave)}" autocomplete="off"><span class="err">Chave PIX inválida para o tipo escolhido.</span></div>
      </div>
      ${c ? `<div class="hint faint" style="font-size:12px;margin-top:10px">O PIX deve ser enviado para conta de titularidade de ${esc(firstLast(c.nome))}.</div>` : ''}
    </div>
  </section>`;
  if (window.matchMedia('(max-width: 820px)').matches) $('#card-grid').style.gridTemplateColumns = '1fr';

  const drawCard = () => {
    const brand = detectBrand(draft.card.num) || draft.bandeira;
    $('#ccard').innerHTML = `<div class="cc-top"><span>RVBR</span><span class="cc-brand">${bandeira(brand).tag}</span></div>
      <div class="chip-ic"></div>
      <div class="cc-num">${esc(maskCard(draft.card.num) || '•••• •••• •••• ••••')}</div>
      <div class="cc-bot"><span><small>Titular</small>${esc(draft.card.nome || 'NOME DO TITULAR')}</span><span style="text-align:right;flex:none"><small>Validade</small>${esc(draft.card.exp || 'MM/AA')}</span></div>`;  };
  drawCard();
  const setPh = () => {
    const ph = { cpf: '000.000.000-00', email: 'nome@email.com', telefone: '(00) 00000-0000', aleatoria: 'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx' }[draft.pix.tipo];
    $('#pchave').placeholder = ph;
  };
  setPh();
  $('#cnum').addEventListener('input', e => {
    draft.card.num = maskCard(e.target.value);
    const b = detectBrand(draft.card.num);
    if (b && b !== draft.bandeira && digits(draft.card.num).length >= 6) {
      draft.bandeira = b; drawSummary(); toast(`Bandeira identificada: ${bandeira(b).nome}. Taxas atualizadas.`);
    }
    $('#f-num').classList.remove('invalid'); drawCard();
  });
  $('#cnome').addEventListener('input', e => { draft.card.nome = e.target.value.toUpperCase(); $('#f-nome').classList.remove('invalid'); drawCard(); });
  $('#cexp').addEventListener('input', e => { draft.card.exp = maskExp(e.target.value); $('#f-exp').classList.remove('invalid'); drawCard(); });
  $('#ccvv').addEventListener('input', e => { e.target.value = digits(e.target.value).slice(0, 4); draft.card.cvv = e.target.value; $('#f-cvv').classList.remove('invalid'); });
  $('#ptipo').addEventListener('change', e => {
    draft.pix.tipo = e.target.value;
    draft.pix.chave = draft.pix.tipo === 'cpf' ? (c?.cpf || '') : draft.pix.tipo === 'telefone' ? (c?.telefone || '') : draft.pix.tipo === 'email' ? (c?.email || '') : '';
    $('#pchave').value = draft.pix.chave; setPh(); $('#f-chave').classList.remove('invalid');
  });
  $('#pchave').addEventListener('input', e => {
    if (draft.pix.tipo === 'cpf') e.target.value = maskCPF(e.target.value);
    if (draft.pix.tipo === 'telefone') e.target.value = maskPhone(e.target.value);
    draft.pix.chave = e.target.value; $('#f-chave').classList.remove('invalid');
  });

  stepNav(body, {
    onNext: () => {
      let ok = true;
      const bad = id => { $(id).classList.add('invalid'); ok = false; };
      if (!luhn(draft.card.num)) bad('#f-num');
      if (draft.card.nome.trim().length < 3) bad('#f-nome');
      const [mm, aa] = draft.card.exp.split('/').map(Number);
      const now = new Date(); const yy = now.getFullYear() % 100;
      if (!mm || mm > 12 || aa === undefined || isNaN(aa) || aa < yy || (aa === yy && mm < now.getMonth() + 1)) bad('#f-exp');
      const cvvLen = draft.bandeira === 'amex' ? 4 : 3;
      if (draft.card.cvv.length !== cvvLen) bad('#f-cvv');
      const k = draft.pix.chave.trim();
      const pixOk = { cpf: validCPF(k), email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(k), telefone: digits(k).length >= 10, aleatoria: /^[0-9a-f-]{32,36}$/i.test(k) }[draft.pix.tipo];
      if (!pixOk) bad('#f-chave');
      if (!ok) return toast('Revise os campos destacados', true);
      draft.step = 4; render();
    },
  });
}

function stepRevisao(body) {
  const c = cliente(draft.clienteId);
  const r = calcDraft();
  body.innerHTML = `<section class="panel">
    <div class="panel-head"><h2>Revisão</h2><span class="sub">confira antes de registrar</span></div>
    <div class="panel-body grid-2" style="gap:32px">
      <div>
        <p class="section-title">Cliente</p>
        <dl class="dl">
          <div><dt>Nome</dt><dd class="text">${esc(c?.nome)}</dd></div>
          <div><dt>CPF</dt><dd>${esc(c?.cpf)}</dd></div>
          <div><dt>Telefone</dt><dd>${esc(c?.telefone)}</dd></div>
        </dl>
        <p class="section-title" style="margin-top:24px">Cartão</p>
        <dl class="dl">
          <div><dt>Bandeira</dt><dd class="text">${bandeira(draft.bandeira).nome}</dd></div>
          <div><dt>Número</dt><dd>•••• ${digits(draft.card.num).slice(-4)}</dd></div>
          <div><dt>Titular</dt><dd class="text">${esc(draft.card.nome)}</dd></div>
        </dl>
      </div>
      <div>
        <p class="section-title">Condições</p>
        <dl class="dl">
          <div><dt>Cobrança no cartão</dt><dd>${brl(r.cobrado)}</dd></div>
          <div><dt>Parcelamento</dt><dd>${draft.n}x de ${brl(r.parcela)}</dd></div>
          <div><dt>Taxa ao cliente</dt><dd>${pct(r.taxa, 2)}</dd></div>
          <div class="total"><dt>Cliente recebe</dt><dd>${brl(r.liquido)}</dd></div>
        </dl>
        <p class="section-title" style="margin-top:24px">PIX</p>
        <dl class="dl">
          <div><dt>Tipo</dt><dd class="text">${PIX_TIPOS[draft.pix.tipo]}</dd></div>
          <div><dt>Chave</dt><dd style="max-width:220px;overflow:hidden;text-overflow:ellipsis">${esc(draft.pix.chave)}</dd></div>
        </dl>
      </div>
    </div>
    <div class="panel-foot" style="flex-direction:column;align-items:stretch;gap:12px;padding:16px 20px">
      ${digits(c?.cpf) && draft.card.nome && c && !c.nome.toUpperCase().startsWith(draft.card.nome.split(' ')[0]) ? `<div class="callout warn">${icon('info')}<span>O nome impresso no cartão difere do cliente. Confirme que o titular autorizou a operação.</span></div>` : ''}
      <label class="check"><input type="checkbox" id="aceite" ${draft.aceite ? 'checked' : ''}> O cliente está ciente do valor total cobrado no cartão, da taxa aplicada e do valor líquido que receberá.</label>
    </div>
  </section>`;
  $('#aceite').addEventListener('change', e => { draft.aceite = e.target.checked; });
  stepNav(body, {
    nextLabel: 'Registrar operação',
    onNext: () => {
      if (!draft.aceite) return toast('Confirme a ciência do cliente', true);
      const id = 'RV-' + (db.seq++);
      const now = new Date().toISOString();
      db.operacoes.push({
        id, clienteId: draft.clienteId, criadaEm: now, bandeira: draft.bandeira,
        last4: digits(draft.card.num).slice(-4), titular: draft.card.nome.trim(), n: draft.n, ...r,
        status: 'pendente', pix: { ...draft.pix }, historico: [{ s: 'pendente', em: now, txt: `Operação criada por ${firstLast(db.config.operador)}` }],
      });
      save(); draft = null;
      toast(`Operação ${id} registrada`);
      go('operacoes/' + id);
    },
  });
}

/* =========================================================
   Clientes
   ========================================================= */
const cliFilter = { q: '', sort: 'recentes' };

function viewClientes(parts) {
  if (parts[0]) return viewCliente(parts[0]);
  const html = `
  <div class="page-head">
    <div><h1>Clientes</h1><p>${db.clientes.length} clientes cadastrados.</p></div>
    <div class="actions"><button class="btn primary" id="novo">${icon('plus')} Novo cliente</button></div>
  </div>
  <section class="panel" id="cli-panel"></section>`;
  return {
    crumbs: [['Clientes', 'clientes']], html,
    mount(page) {
      const panel = $('#cli-panel', page);
      const draw = keep => {
        const q = cliFilter.q.toLowerCase(), qd = digits(q);
        const rows = db.clientes.map(c => {
          const ops = opsDoCliente(c.id); const v = ops.filter(valida);
          const last = ops.reduce((m, o) => o.criadaEm > m ? o.criadaEm : m, '');
          return { c, n: ops.length, vol: v.reduce((a, o) => a + o.cobrado, 0), last };
        }).filter(r => !q || r.c.nome.toLowerCase().includes(q) || (qd.length >= 3 && (digits(r.c.cpf).includes(qd) || digits(r.c.telefone).includes(qd))) || r.c.email.toLowerCase().includes(q));
        const s = cliFilter.sort;
        rows.sort((a, b) => s === 'nome' ? a.c.nome.localeCompare(b.c.nome) : s === 'volume' ? b.vol - a.vol : (b.last || b.c.criadoEm).localeCompare(a.last || a.c.criadoEm));
        panel.innerHTML = `
          <div class="toolbar">
            <div class="search">${icon('search')}<input class="input" id="cq" placeholder="Nome, CPF, telefone ou e-mail" value="${esc(cliFilter.q)}"></div>
            <select class="input" id="csort" style="margin-left:auto">
              <option value="recentes" ${s === 'recentes' ? 'selected' : ''}>Atividade recente</option>
              <option value="nome" ${s === 'nome' ? 'selected' : ''}>Nome (A–Z)</option>
              <option value="volume" ${s === 'volume' ? 'selected' : ''}>Maior volume</option>
            </select>
          </div>
          <div class="table-wrap">
            ${rows.length ? `<table class="t"><thead><tr><th>Cliente</th><th>CPF</th><th>Contato</th><th>Cidade</th><th class="right">Operações</th><th class="right">Volume</th><th>Última operação</th></tr></thead><tbody>
            ${rows.map(r => `<tr class="link" data-href="#/clientes/${r.c.id}">
              <td><div style="display:flex;gap:10px;align-items:center"><div class="avatar">${esc(initials(r.c.nome))}</div><div class="cell-main nowrap">${esc(r.c.nome)}</div></div></td>
              <td class="mono nowrap">${esc(r.c.cpf)}</td>
              <td><div class="nowrap mono" style="font-size:12.5px">${esc(r.c.telefone)}</div><div class="cell-sub">${esc(r.c.email)}</div></td>
              <td class="nowrap muted">${esc(r.c.cidade)}${r.c.uf ? '/' + esc(r.c.uf) : ''}</td>
              <td class="right mono">${r.n}</td>
              <td class="right mono nowrap">${brl(r.vol)}</td>
              <td class="nowrap muted">${r.last ? fDate(r.last) : '—'}</td>
            </tr>`).join('')}</tbody></table>` : `<div class="empty"><b>Nenhum cliente encontrado</b>Tente outro termo de busca.</div>`}
          </div>`;
        const qi = $('#cq', panel);
        if (keep) { qi.focus(); qi.setSelectionRange(qi.value.length, qi.value.length); }
        qi.addEventListener('input', () => { cliFilter.q = qi.value; draw(true); });
        $('#csort', panel).addEventListener('change', e => { cliFilter.sort = e.target.value; draw(); });
      };
      draw();
      $('#novo', page).addEventListener('click', () => clienteForm(null, c => go('clientes/' + c.id)));
    },
  };
}

function clienteForm(c, onSaved) {
  const e = c || {};
  const UFS = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');
  openModal({
    title: c ? 'Editar cliente' : 'Novo cliente',
    body: `<form id="cform" class="grid-2" novalidate>
      <div class="field span-2" data-f="nome"><label>Nome completo</label><input class="input" name="nome" value="${esc(e.nome)}"><span class="err">Informe nome e sobrenome.</span></div>
      <div class="field" data-f="cpf"><label>CPF</label><input class="input mono" name="cpf" data-mask="cpf" inputmode="numeric" value="${esc(e.cpf)}" placeholder="000.000.000-00"><span class="err">CPF inválido ou já cadastrado.</span></div>
      <div class="field"><label>Data de nascimento</label><input class="input" type="date" name="nascimento" value="${esc(e.nascimento)}"></div>
      <div class="field" data-f="telefone"><label>Celular</label><input class="input mono" name="telefone" data-mask="phone" inputmode="numeric" value="${esc(e.telefone)}" placeholder="(00) 00000-0000"><span class="err">Telefone inválido.</span></div>
      <div class="field" data-f="email"><label>E-mail</label><input class="input" type="email" name="email" value="${esc(e.email)}"><span class="err">E-mail inválido.</span></div>
      <div class="field"><label>Cidade</label><input class="input" name="cidade" value="${esc(e.cidade)}"></div>
      <div class="field"><label>UF</label><select class="input" name="uf"><option value=""></option>${UFS.map(u => `<option ${e.uf === u ? 'selected' : ''}>${u}</option>`).join('')}</select></div>
      <div class="field span-2"><label>Observações</label><textarea class="input" name="obs" placeholder="Opcional">${esc(e.obs)}</textarea></div>
    </form>`,
    foot: `<button class="btn" data-close>Cancelar</button><button class="btn primary" data-save>${c ? 'Salvar alterações' : 'Cadastrar cliente'}</button>`,
    onMount(w, close) {
      const f = $('#cform', w);
      const submit = () => {
        const d = Object.fromEntries(new FormData(f).entries());
        $$('.field', f).forEach(x => x.classList.remove('invalid'));
        let ok = true; const bad = k => { $(`[data-f="${k}"]`, f).classList.add('invalid'); ok = false; };
        if (d.nome.trim().split(/\s+/).length < 2) bad('nome');
        if (!validCPF(d.cpf) || db.clientes.some(x => x.id !== e.id && digits(x.cpf) === digits(d.cpf))) bad('cpf');
        if (digits(d.telefone).length < 10) bad('telefone');
        if (d.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) bad('email');
        if (!ok) return;
        d.nome = d.nome.trim().replace(/\s+/g, ' ');
        let saved;
        if (c) { Object.assign(c, d); saved = c; }
        else { saved = { id: 'c' + uid(), criadoEm: new Date().toISOString(), ...d }; db.clientes.push(saved); }
        save(); close(); toast(c ? 'Cliente atualizado' : 'Cliente cadastrado');
        onSaved && onSaved(saved);
      };
      $('[data-save]', w).addEventListener('click', submit);
      f.addEventListener('submit', ev => { ev.preventDefault(); submit(); });
      f.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.tagName === 'INPUT') { ev.preventDefault(); submit(); } });
    },
  });
}

function viewCliente(id) {
  const c = cliente(id);
  if (!c) return viewNotFound();
  const ops = opsDoCliente(id).sort((a, b) => b.criadaEm.localeCompare(a.criadaEm));
  const v = ops.filter(valida);
  const vol = v.reduce((a, o) => a + o.cobrado, 0);
  const rec = v.reduce((a, o) => a + o.liquido, 0);
  const marg = v.reduce((a, o) => a + o.margem, 0);
  const idade = c.nascimento ? Math.floor((Date.now() - new Date(c.nascimento)) / (365.25 * DAY)) : null;
  const html = `
  <div class="page-head">
    <div class="profile"><div class="avatar">${esc(initials(c.nome))}</div><div><h1>${esc(c.nome)}</h1><p class="mono" style="font-size:13px;margin-top:4px">${esc(c.cpf)}</p></div></div>
    <div class="actions">
      <button class="btn" id="edit">${icon('edit')} Editar</button>
      ${ops.length ? '' : `<button class="btn danger" id="del">Excluir</button>`}
      <a class="btn primary" href="#/nova?cliente=${c.id}">${icon('plus')} Nova operação</a>
    </div>
  </div>
  <div class="kpis">
    <div class="kpi"><div class="k-label">Operações</div><div class="k-value">${ops.length}</div><div class="k-foot">${v.length} válidas</div></div>
    <div class="kpi"><div class="k-label">Volume no cartão</div><div class="k-value">${brlHtml(vol)}</div><div class="k-foot">soma das operações válidas</div></div>
    <div class="kpi"><div class="k-label">Recebido via PIX</div><div class="k-value">${brlHtml(rec)}</div><div class="k-foot">valor líquido</div></div>
    <div class="kpi"><div class="k-label">Margem gerada</div><div class="k-value">${brlHtml(marg)}</div><div class="k-foot">${vol ? pct(marg / vol) + ' do volume' : '—'}</div></div>
  </div>
  <div class="detail-grid">
    <section class="panel">
      <div class="panel-head"><h2>Operações</h2><span class="sub">${ops.length}</span></div>
      <div class="table-wrap">${opsTable(ops, { hideClient: true })}</div>
    </section>
    <section class="panel">
      <div class="panel-head"><h2>Cadastro</h2></div>
      <div class="panel-body">
        <dl class="dl">
          <div><dt>Celular</dt><dd>${esc(c.telefone)}</dd></div>
          <div><dt>E-mail</dt><dd class="text" style="font-size:13px">${esc(c.email || '—')}</dd></div>
          <div><dt>Nascimento</dt><dd>${c.nascimento ? fDate(c.nascimento + 'T12:00') + (idade ? ` · ${idade} anos` : '') : '—'}</dd></div>
          <div><dt>Cidade</dt><dd class="text">${esc(c.cidade || '—')}${c.uf ? '/' + esc(c.uf) : ''}</dd></div>
          <div><dt>Cliente desde</dt><dd>${fDate(c.criadoEm)}</dd></div>
        </dl>
        ${c.obs ? `<p class="section-title" style="margin-top:20px">Observações</p><p style="margin:0;color:var(--ink-2);white-space:pre-wrap">${esc(c.obs)}</p>` : ''}
      </div>
    </section>
  </div>`;
  return {
    crumbs: [['Clientes', 'clientes'], [firstLast(c.nome), '']], html,
    mount(page) {
      $('#edit', page).addEventListener('click', () => clienteForm(c, () => render()));
      const del = $('#del', page);
      del && del.addEventListener('click', async () => {
        const ok = await confirmDialog({ title: 'Excluir cliente', text: `Excluir <b>${esc(c.nome)}</b>? Esta ação não pode ser desfeita.`, ok: 'Excluir', danger: true });
        if (ok) { db.clientes = db.clientes.filter(x => x.id !== c.id); save(); toast('Cliente excluído'); go('clientes'); }
      });
    },
  };
}

/* =========================================================
   Tabela de taxas
   ========================================================= */
function viewTaxas() {
  const t = JSON.parse(JSON.stringify(db.taxas));
  let exBand = 'visa';
  const html = `
  <div class="page-head">
    <div><h1>Tabela de taxas</h1><p>Taxa cobrada do cliente e custo da adquirente por número de parcelas.</p></div>
    <div class="actions"><button class="btn ghost" id="restore">Restaurar padrão</button><button class="btn primary" id="save-rates" disabled>Salvar tabela</button></div>
  </div>
  <div class="detail-grid">
    <section class="panel">
      <div class="panel-head"><h2>Por parcelamento</h2><span class="sub">valores base (Visa/Mastercard)</span>
        <div class="tools"><span class="faint" style="font-size:12px">Exemplo para</span><select class="input" id="exband" style="height:28px;min-width:0;width:auto;font-size:12.5px">${BANDEIRAS.map(b => `<option value="${b.id}">${b.nome}</option>`).join('')}</select></div></div>
      <div class="table-wrap">
        <table class="t rates"><thead><tr><th>Parcelas</th><th class="right">Taxa ao cliente</th><th class="right">Custo adquirente</th><th>Margem</th><th class="right">R$ 1.000 líquidos</th></tr></thead><tbody id="rate-body"></tbody></table>
      </div>
    </section>
    <div style="display:flex;flex-direction:column;gap:20px">
      <section class="panel">
        <div class="panel-head"><h2>Ajuste por bandeira</h2></div>
        <div class="panel-body">
          <p class="muted" style="margin:0 0 14px;font-size:13px">Pontos percentuais somados à taxa do cliente e ao custo da adquirente.</p>
          <table class="t rates"><tbody>
            ${BANDEIRAS.map(b => `<tr><td style="padding-left:0">${b.nome}</td><td class="right" style="padding-right:0"><span class="pct-input"><span>+</span><input class="input" data-band="${b.id}" value="${nf2.format(t.bandeiras[b.id] || 0)}" inputmode="decimal"><span>p.p.</span></span></td></tr>`).join('')}
          </tbody></table>
        </div>
      </section>
      <section class="panel">
        <div class="panel-head"><h2>Como é calculado</h2></div>
        <div class="panel-body" style="font-size:13px;color:var(--ink-2)">
          <p style="margin:0 0 10px">Para o cliente receber <b>L</b> com taxa <b>t</b>, o valor cobrado no cartão é:</p>
          <p class="mono" style="margin:0 0 14px;padding:10px 12px;background:var(--surface-2);border:1px solid var(--line-2);border-radius:4px;color:var(--ink)">cartão = L ÷ (1 − t)</p>
          <p style="margin:0">A margem RVBR é o valor cobrado menos o repasse ao cliente e o custo da adquirente.</p>
        </div>
      </section>
    </div>
  </div>`;
  return {
    crumbs: [['Tabela de taxas', 'taxas']], html,
    mount(page) {
      const saveBtn = $('#save-rates', page);
      const dirty = () => { saveBtn.disabled = JSON.stringify(t) === JSON.stringify(db.taxas); };
      const parseP = v => { const n = parseFloat(String(v).replace(/\./g, '').replace(',', '.')); return isNaN(n) ? 0 : n; };
      const maxM = () => Math.max(...t.parcelas.map(p => p.cliente - p.mdr), 1);
      const rowCalc = p => {
        const r = calcular({ modo: 'receber', valor: 1000, n: p.n, bandeira: exBand }, t);
        const m = p.cliente - p.mdr;
        return { r, m };
      };
      const drawRows = () => {
        const mm = maxM();
        $('#rate-body', page).innerHTML = t.parcelas.map((p, i) => {
          const { r, m } = rowCalc(p);
          return `<tr data-i="${i}">
            <td class="mono">${p.n}x</td>
            <td class="right"><span class="pct-input"><input class="input" data-k="cliente" value="${nf2.format(p.cliente)}" inputmode="decimal"><span>%</span></span></td>
            <td class="right"><span class="pct-input"><input class="input" data-k="mdr" value="${nf2.format(p.mdr)}" inputmode="decimal"><span>%</span></span></td>
            <td class="nowrap" data-m><span class="margin-bar" style="width:${Math.max(0, m / mm) * 64}px"></span><span class="mono" style="font-size:12.5px;${m < 0 ? 'color:var(--bad)' : ''}">${nf2.format(m)} p.p.</span></td>
            <td class="right mono nowrap" data-ex>${brl(r.cobrado)}<div class="cell-sub">${p.n}x ${money(r.parcela)}</div></td>
          </tr>`;
        }).join('');
        $$('#rate-body input', page).forEach(inp => inp.addEventListener('input', () => {
          const tr = inp.closest('tr'); const p = t.parcelas[+tr.dataset.i];
          p[inp.dataset.k] = Math.max(0, Math.min(90, parseP(inp.value)));
          const { r, m } = rowCalc(p); const mm2 = maxM();
          $('[data-ex]', tr).innerHTML = `${brl(r.cobrado)}<div class="cell-sub">${p.n}x ${money(r.parcela)}</div>`;
          $('[data-m]', tr).innerHTML = `<span class="margin-bar" style="width:${Math.max(0, m / mm2) * 64}px"></span><span class="mono" style="font-size:12.5px;${m < 0 ? 'color:var(--bad)' : ''}">${nf2.format(m)} p.p.</span>`;
          dirty();
        }));
      };
      drawRows();
      $('#exband', page).addEventListener('change', e => { exBand = e.target.value; drawRows(); });
      $$('[data-band]', page).forEach(inp => inp.addEventListener('input', () => { t.bandeiras[inp.dataset.band] = Math.max(0, parseP(inp.value)); drawRows(); dirty(); }));
      saveBtn.addEventListener('click', () => {
        if (t.parcelas.some(p => p.cliente >= 95)) return toast('Taxa ao cliente deve ser menor que 95%', true);
        db.taxas = JSON.parse(JSON.stringify(t)); save(); dirty(); toast('Tabela de taxas salva');
      });
      $('#restore', page).addEventListener('click', async () => {
        const ok = await confirmDialog({ title: 'Restaurar tabela padrão', text: 'As taxas atuais serão substituídas pelos valores padrão.', ok: 'Restaurar' });
        if (ok) { db.taxas = JSON.parse(JSON.stringify(DEFAULT_RATES)); save(); toast('Tabela restaurada'); render(); }
      });
    },
  };
}

/* =========================================================
   Configurações
   ========================================================= */
function viewConfig() {
  const c = db.config;
  const html = `
  <div class="page-head"><div><h1>Configurações</h1><p>Dados da empresa, limites e preferências.</p></div></div>
  <div style="display:flex;flex-direction:column;gap:20px;max-width:860px">
    <section class="panel">
      <div class="panel-head"><h2>Empresa</h2><span class="sub">aparece no comprovante</span></div>
      <form class="panel-body grid-2" id="cfg-emp">
        <div class="field span-2"><label>Razão social</label><input class="input" name="empresa" value="${esc(c.empresa)}"></div>
        <div class="field"><label>CNPJ</label><input class="input mono" name="cnpj" data-mask="cnpj" value="${esc(c.cnpj)}"></div>
        <div class="field"><label>Telefone</label><input class="input mono" name="telefone" data-mask="phone" value="${esc(c.telefone)}"></div>
        <div class="field span-2"><label>Endereço</label><input class="input" name="endereco" value="${esc(c.endereco)}"></div>
      </form>
    </section>
    <section class="panel">
      <div class="panel-head"><h2>Operador e limites</h2></div>
      <form class="panel-body grid-2" id="cfg-op">
        <div class="field"><label>Nome do operador</label><input class="input" name="operador" value="${esc(c.operador)}"></div>
        <div class="field"><label>E-mail de acesso</label><input class="input" name="emailOperador" type="email" value="${esc(c.emailOperador)}"></div>
        <div class="field"><label>Valor líquido mínimo</label><div class="input-group"><span class="addon">R$</span><input class="input mono" name="minimo" data-mask="money" value="${money(c.minimo)}"></div></div>
        <div class="field"><label>Valor líquido máximo</label><div class="input-group"><span class="addon">R$</span><input class="input mono" name="maximo" data-mask="money" value="${money(c.maximo)}"></div></div>
      </form>
      <div class="panel-foot"><span class="faint" style="font-size:12.5px">As alterações acima são salvas juntas.</span><span style="flex:1"></span><button class="btn primary" id="cfg-save">Salvar</button></div>
    </section>
    <section class="panel">
      <div class="panel-head"><h2>Aparência</h2></div>
      <div class="panel-body" style="display:flex;align-items:center;gap:16px;flex-wrap:wrap">
        <span class="muted" style="flex:1;min-width:200px">Tema da interface</span>
        <div class="seg" id="theme-seg">${[['system', 'Sistema'], ['light', 'Claro'], ['dark', 'Escuro']].map(([v, l]) => `<button data-t="${v}" class="${theme === v ? 'on' : ''}">${l}</button>`).join('')}</div>
      </div>
    </section>
    <section class="panel">
      <div class="panel-head"><h2>Dados</h2><span class="sub">armazenados neste navegador</span></div>
      <div class="list">
        <div class="list-item"><div class="li-main"><b>Exportar backup</b><small>Baixa clientes, operações, taxas e configurações em JSON.</small></div><button class="btn" id="exp">${icon('download')} Exportar</button></div>
        <div class="list-item"><div class="li-main"><b>Importar backup</b><small>Substitui todos os dados atuais pelo arquivo escolhido.</small></div><label class="btn">${icon('upload')} Importar<input type="file" id="imp" accept="application/json,.json" hidden></label></div>
        <div class="list-item"><div class="li-main"><b>Restaurar demonstração</b><small>Recria os dados de exemplo.</small></div><button class="btn" id="demo">Restaurar</button></div>
        <div class="list-item"><div class="li-main"><b>Apagar todos os dados</b><small>Remove clientes e operações. Taxas e configurações são mantidas.</small></div><button class="btn danger" id="wipe">Apagar</button></div>
      </div>
    </section>
  </div>`;
  return {
    crumbs: [['Configurações', 'config']], html,
    mount(page) {
      $('#cfg-save', page).addEventListener('click', () => {
        const d = { ...Object.fromEntries(new FormData($('#cfg-emp', page))), ...Object.fromEntries(new FormData($('#cfg-op', page))) };
        d.minimo = parseMoney(d.minimo); d.maximo = parseMoney(d.maximo);
        if (d.maximo <= d.minimo) return toast('O máximo deve ser maior que o mínimo', true);
        if (!d.operador.trim()) return toast('Informe o nome do operador', true);
        Object.assign(db.config, d); save(); toast('Configurações salvas'); render();
      });
      $$('#theme-seg button', page).forEach(b => b.addEventListener('click', () => { setTheme(b.dataset.t); render(); }));
      $('#exp', page).addEventListener('click', () => { download(JSON.stringify(db, null, 2), `rvbr-backup-${new Date().toISOString().slice(0, 10)}.json`, 'application/json'); toast('Backup exportado'); });
      $('#imp', page).addEventListener('change', async e => {
        const f = e.target.files[0]; if (!f) return;
        try {
          const d = JSON.parse(await f.text());
          if (!Array.isArray(d.clientes) || !Array.isArray(d.operacoes) || !d.taxas || !d.config) throw new Error();
          const ok = await confirmDialog({ title: 'Importar backup', text: `O arquivo contém ${d.clientes.length} clientes e ${d.operacoes.length} operações. Os dados atuais serão substituídos.`, ok: 'Importar', danger: true });
          if (ok) { db = d; save(); toast('Backup importado'); render(); }
        } catch { toast('Arquivo inválido', true); }
        e.target.value = '';
      });
      $('#demo', page).addEventListener('click', async () => {
        const ok = await confirmDialog({ title: 'Restaurar demonstração', text: 'Todos os dados atuais serão substituídos pelos dados de exemplo.', ok: 'Restaurar', danger: true });
        if (ok) { db = seed(); save(); draft = null; toast('Dados de demonstração restaurados'); render(); }
      });
      $('#wipe', page).addEventListener('click', async () => {
        const ok = await confirmDialog({ title: 'Apagar todos os dados', text: 'Clientes e operações serão removidos permanentemente deste navegador.', ok: 'Apagar tudo', danger: true });
        if (ok) { db.clientes = []; db.operacoes = []; save(); draft = null; toast('Dados apagados'); render(); }
      });
    },
  };
}

function viewNotFound() {
  return {
    crumbs: [['Não encontrado', '']],
    html: `<div class="empty" style="padding:96px 20px"><b style="font-size:18px">Página não encontrada</b><p>O endereço acessado não existe ou o registro foi removido.</p><a class="btn" href="#/">Voltar ao início</a></div>`,
  };
}

/* início */
render();
})();
