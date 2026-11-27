/* RVBR — landing page */
(() => {
'use strict';

/* ===== Ajuste aqui: número do WhatsApp (DDI + DDD + número, só dígitos) ===== */
const WHATSAPP = '5511999999999';
const EMPRESA = 'RVBR Soluções Financeiras Ltda. · CNPJ 00.000.000/0001-00';

/* Mesma tabela padrão do painel admin: [taxa ao cliente %] por parcela */
const TAXAS = [6.9, 9.4, 11.2, 12.9, 14.6, 16.2, 17.8, 19.3, 20.8, 22.2, 23.6, 24.9, 26.2, 27.5, 28.7, 29.9, 31.0, 32.1];
const AJUSTE = { visa: 0, mastercard: 0, elo: 0.6, amex: 1.2, hipercard: 0.9 };
const MIN = 300, MAX = 30000;

const $ = s => document.querySelector(s);
const nf2 = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const brl = v => 'R$ ' + nf2.format(v);
const digits = s => String(s || '').replace(/\D/g, '');

function calc(liquido, n, band) {
  const t = (TAXAS[n - 1] + (AJUSTE[band] || 0)) / 100;
  const total = Math.ceil((liquido / (1 - t)) * 100) / 100;
  return { total, parcela: Math.round((total / n) * 100) / 100, taxa: t };
}
const waLink = msg => `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(msg)}`;

/* ---------- simulador ---------- */
const st = { valor: 2000, n: 10, band: 'visa' };
const inV = $('#s-valor'), rgV = $('#s-range'), rgN = $('#s-parc');

function paintRange(r) { const p = ((r.value - r.min) / (r.max - r.min)) * 100; r.style.setProperty('--p', p + '%'); }

function update(fromInput) {
  const v = Math.min(Math.max(st.valor, 0), MAX);
  const r = calc(Math.max(v, 1), st.n, st.band);
  if (!fromInput) inV.value = nf2.format(st.valor);
  rgV.value = Math.min(Math.max(v, MIN), MAX);
  rgN.value = st.n;
  paintRange(rgV); paintRange(rgN);
  $('#s-parc-out').textContent = st.n + 'x';
  $('#r-n').textContent = st.n;
  $('#r-parc').textContent = brl(r.parcela);
  $('#r-liq').textContent = brl(v);
  $('#r-tot').textContent = brl(r.total);
  const ok = v >= MIN;
  const cta = $('#r-cta');
  cta.style.opacity = ok ? '' : '.5';
  cta.style.pointerEvents = ok ? '' : 'none';
  cta.firstChild.textContent = ok ? 'Quero esse valor ' : `Mínimo de ${brl(MIN)} `;
  const bandNome = $(`#s-band [data-b="${st.band}"]`).textContent;
  cta.href = waLink(`Olá! Fiz uma simulação no site da RVBR e quero receber ${brl(v)} no PIX, pagando ${st.n}x de ${brl(r.parcela)} no cartão ${bandNome}.`);
}

inV.addEventListener('input', () => {
  const d = digits(inV.value).replace(/^0+/, '');
  let v = d ? parseInt(d, 10) / 100 : 0;
  if (v > MAX) v = MAX;
  st.valor = v;
  inV.value = v ? nf2.format(v) : '';
  update(true);
});
inV.addEventListener('blur', () => { if (st.valor < MIN) { st.valor = MIN; update(); } });
rgV.addEventListener('input', () => { st.valor = +rgV.value; update(); });
rgN.addEventListener('input', () => { st.n = +rgN.value; update(); });
document.querySelectorAll('#s-band button').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('#s-band button').forEach(x => x.classList.toggle('on', x === b));
  st.band = b.dataset.b; update();
}));
update();

/* ---------- tabela de exemplo ---------- */
$('#tabela').innerHTML = [1, 2, 3, 6, 10, 12, 15, 18].map(n => {
  const r = calc(1000, n, 'visa');
  return `<tr><td>${n}x</td><td>${brl(r.parcela)}</td><td>${brl(r.total)}</td><td>${brl(1000)}</td></tr>`;
}).join('');

/* ---------- links de WhatsApp ---------- */
document.querySelectorAll('[data-wa]').forEach(a => { a.href = waLink(a.dataset.wa); });

/* ---------- rodapé ---------- */
$('#f-empresa').textContent = EMPRESA;
$('#f-ano').textContent = new Date().getFullYear();

/* ---------- nav com borda ao rolar ---------- */
const nav = $('.nav');
const onScroll = () => nav.classList.toggle('scrolled', window.scrollY > 8);
window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

/* ---------- aparecer ao rolar ---------- */
const els = document.querySelectorAll('.sec-head, .steps li, .feat, .uses li, .table-card, .faq details, .final-in');
if ('IntersectionObserver' in window) {
  els.forEach(el => el.classList.add('reveal'));
  const io = new IntersectionObserver(entries => entries.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }), { rootMargin: '0px 0px -40px 0px' });
  els.forEach(el => io.observe(el));
}
})();
