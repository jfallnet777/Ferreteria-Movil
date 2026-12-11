// Limoncito PDV · app del celular. Sin librerías: habla con la PC por api/<acción> (core/api.py).
// Sin conexión con la PC trabaja con la copia del celular (local.js): vende y consulta, y las ventas se mandan
// solas a la PC cuando vuelve la conexión (o con el archivo de «Datos del celular»).
// La app vive en GitHub Pages; la PC (su puente, por Tailscale) es la dirección guardada en PC.url. El código QR de
// Configuración › Celular la trae en el enlace (#pc=…) y la app la guarda sola.
// Pantallas (VIEWS): inicio, vender, precios, almacen, mas. Las hojas que suben desde abajo (sheet) se cierran
// con el botón Atrás del celular. Para agregar una pantalla: una función en VIEWS y su entrada en TABS.
'use strict';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const NF = new Intl.NumberFormat('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const money = (v) => 'RD$ ' + NF.format(+v || 0);
const qf = (v) => (+v || 0).toLocaleString('es-DO', { maximumFractionDigits: 3 });
const r2 = (v) => Math.round((+v || 0) * 100) / 100;
const num = (v) => { const n = parseFloat(String(v ?? '').replace(/,/g, '')); return isFinite(n) ? n : 0; };
const short = (v) => { v = +v || 0; return v >= 1e6 ? (v / 1e6).toFixed(1) + 'M' : v >= 1e3 ? (v / 1e3).toFixed(v >= 1e4 ? 0 : 1) + 'k' : String(Math.round(v)); };
const dmy = (iso) => { const [y, m, d] = String(iso || '').slice(0, 10).split('-'); return d ? `${d}/${m}/${y}` : ''; };
const hm = (ts) => new Date(+ts).toLocaleTimeString('es-DO', { hour: 'numeric', minute: '2-digit' });
const DIAS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const initials = (s) => String(s || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);

const IC = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/>',
  cart: '<circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2.5 3h2.6l2.4 12.2h11.3l2-8.2H6.2"/>',
  tag: '<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
  box: '<path d="M21 8 12 3 3 8v8l9 5 9-5Z"/><path d="m3 8 9 5 9-5"/><path d="M12 13v8"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  scan: '<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/><path d="M8 8v8M11 8v8M14 8v8M17 8v8"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14.8-4.2L3 9"/><path d="M3 4v5h5"/><path d="M4 13a8 8 0 0 0 14.8 4.2L21 15"/><path d="M21 20v-5h-5"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  flash: '<path d="M13 2 4 14h7l-1 8 9-12h-7Z"/>',
  truck: '<path d="M3 6h11v10H3z"/><path d="M14 9h4l3 3v4h-7"/><circle cx="7" cy="18" r="1.8"/><circle cx="17" cy="18" r="1.8"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  out: '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><path d="m10 17-5-5 5-5"/><path d="M5 12h12"/>',
  share: '<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="m8.2 10.8 7.6-4.4M8.2 13.2l7.6 4.4"/>',
  print: '<path d="M6 9V3h12v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M6 14h12v7H6z"/>',
  wa: '<path d="M4 20l1.3-3.9A8 8 0 1 1 8 19Z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-1 .8a4 4 0 0 1-2-2l.8-1-1-2Z"/>',
  receipt: '<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2Z"/><path d="M9 8h6M9 12h6"/>',
  people: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6"/>',
  phone: '<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M10.5 18.5h3"/>',
  down: '<path d="M12 4v12M6 10l6 6 6-6M5 20h14"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
  check: '<path d="M5 12.5 10 17 19 7"/>',
  book: '<path d="M4 19.5V5a2 2 0 0 1 2-2h14v16H6a2 2 0 0 0-2 2"/><path d="M20 19v3H6a2 2 0 0 1 0-4h14"/><path d="M9 7h7M9 11h5"/>',
  db: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  file: '<path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8Z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
  chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z"/><path d="M8.5 12h.01M12 12h.01M15.5 12h.01"/>',
  cash: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 9v.01M18 15v.01"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  gauge: '<path d="M4.5 17a8.5 8.5 0 1 1 15 0"/><path d="m12 13 4-5"/><circle cx="12" cy="13" r="1.3"/>',
  store: '<path d="M3 9 4.5 4h15L21 9"/><path d="M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0"/><path d="M5 11v10h14V11"/><path d="M10 21v-5h4v5"/>',
  wallet: '<path d="M19 7V5a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H5a2 2 0 0 1-2-2V6"/><path d="M17 13.5h.01"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
  edit: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16Z"/><path d="m13.5 6.5 4 4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  bulb: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3Z"/>',
};
const icon = (n, s = 24, w = 2) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n] || ''}</svg>`;
const PMC = { Efectivo: '#1e7a3c', Tarjeta: '#0d5bb5', Transferencia: '#7c4dff', 'Crédito': '#f28a1e' };
const PME = { Efectivo: '💵', Tarjeta: '💳', Transferencia: '🏦', 'Crédito': '📒', Mixto: '➗' };
const EST = { Pendiente: '', Parcial: 'low', Atrasada: 'out', Entregada: 'ok' };

// ---------- estado ----------
const S = {
  token: localStorage.getItem('tok') || '',
  me: null, tab: '', sub: {}, install: null, timer: 0,
  mode: 'pc', // 'pc' = conectado con la PC; 'local' = trabajando con la copia del celular
  luid: localStorage.getItem('luid') || '', syncing: false, watch: 0,
  cart: (() => { try { return JSON.parse(localStorage.getItem('cart')) || null; } catch (e) { return null; } })() || { lines: [], client: null, ws: false },
};
const can = (k) => !!S.me && S.me.perms.includes(k);
const canAny = (...k) => k.some(can);
const saveCart = () => localStorage.setItem('cart', JSON.stringify(S.cart));

// ---------- API ----------
class ApiError extends Error { constructor(m, status, data) { super(m); this.status = status; this.data = data || {}; } }
// Dónde está la PC: la dirección de su puente (Tailscale), guardada en el celular.
const PC = { url: localStorage.getItem('pc') || '' };
const pcBase = () => PC.url;
const normUrl = (u) => { u = String(u || '').trim(); if (!u) return ''; if (!/^https?:\/\//i.test(u)) u = 'https://' + u; return u.replace(/[#?].*$/, '').replace(/\/*$/, '/'); };
async function pcFetch(base, name, params, ms = 15000) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    return await fetch(base + 'api/' + name, {
      method: 'POST', cache: 'no-store', signal: ctl.signal,
      headers: Object.assign({ 'Content-Type': 'application/json' }, S.token ? { Authorization: 'Bearer ' + S.token } : {}),
      body: JSON.stringify(params),
    });
  } finally { clearTimeout(t); }
}
async function ping(base, ms = 3500) {
  try { const r = await pcFetch(base, 'ping', {}, ms); return r.ok && (await r.json()).app === 'limoncito-pdv'; } catch (e) { return false; }
}
async function localApi(name, params) {
  try {
    const r = await LOCAL.call(name, params, S.luid);
    if (LOCAL.cambia(name)) online(false); // la franja de arriba cuenta lo que falta por mandar
    return r;
  } catch (e) {
    if (e.status === 401) { salir(true); }
    throw new ApiError(e.message, e.status ?? 400, e.data);
  }
}
const LARGAS = /^(copia|sync|sync_ops|sync_clientes)$|_(pdf|excel)$/; // pueden tardar más (mucho dato o un archivo)
const SIN_PC = 'Sin conexión con la PC. Revisa el internet (y Tailscale) y que el programa esté abierto en la caja.';
async function api(name, params = {}) {
  if (S.mode === 'local' && name !== 'login') return localApi(name, params);
  let r;
  try {
    if (!PC.url) throw new Error('sin dirección');
    if (navigator.onLine === false) throw new Error('sin internet'); // no esperar a que venza el tiempo
    r = await pcFetch(pcBase(), name, params, LARGAS.test(name) ? 45000 : 8000);
  } catch (e) {
    online(false);
    // sin la PC: pasa a trabajar con la copia del celular (vigilar() la busca cada 20 s), así los toques que siguen
    // no vuelven a esperar a la PC. Lo que el celular puede hacer solo, lo hace (y se manda después).
    if (S.me && S.luid && LOCAL.tieneUsuario(S.luid)) {
      aLocal();
      if (LOCAL.puede(name)) return localApi(name, params);
    }
    throw new ApiError(SIN_PC, 0);
  }
  online(true);
  const ct = r.headers.get('Content-Type') || '';
  if (r.ok && !ct.includes('json')) { // archivo: lleva el nombre que le puso la PC (b.nombre)
    const b = await r.blob(), cd = r.headers.get('Content-Disposition') || '';
    const m = /filename\*=UTF-8''([^;]+)/i.exec(cd) || /filename="([^"]+)"/i.exec(cd);
    try { b.nombre = m ? decodeURIComponent(m[1]) : ''; } catch (e) { b.nombre = m ? m[1] : ''; }
    return b;
  }
  const j = await r.json().catch(() => ({ error: 'La PC respondió algo raro. Intenta de nuevo.' }));
  if (r.status === 401 && name !== 'login') { salir(true); throw new ApiError(j.error, 401, j); }
  if (!r.ok) throw new ApiError(j.error || 'Algo salió mal.', r.status, j);
  return j;
}
function online(ok) {
  const d = $('#dot'), b = $('#off');
  const loc = S.mode === 'local';
  if (d) { d.classList.toggle('off', !ok && !loc); d.classList.toggle('loc', loc); d.title = loc ? 'Trabajando sin la PC' : 'Conexión con la PC'; }
  if (!b) return;
  b.classList.toggle('hide', ok && !loc);
  const i = LOCAL.info();
  b.innerHTML = loc ? `📴 Sin la PC · datos del ${i ? fechaHora(i.ts) : '—'}${i && i.cola ? ` · <b>${i.cola} venta(s) por mandar</b>` : ''}${i && i.colac ? ` · <b>${i.colac} cambio(s) por mandar</b>` : ''} ›` : 'Sin conexión con la PC';
}
const fechaHora = (ts) => new Date(+ts).toLocaleString('es-DO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

// ---------- sin la PC y de vuelta ----------
function aLocal() {
  if (S.mode === 'local') return;
  S.mode = 'local';
  online(false);
  toast('Sin conexión con la PC: sigues vendiendo con los datos del celular. Las ventas se mandan solas cuando vuelva.', '', 4500);
  vigilar();
}
// Mientras trabaja sin la PC, revisa cada 20 s si ya volvió la conexión.
function vigilar() {
  clearInterval(S.watch);
  S.watch = setInterval(async () => {
    if (S.mode !== 'local' || document.hidden || LAYERS.length || !PC.url) return;
    if (await ping(pcBase())) volverPC();
  }, 20000);
}
async function volverPC() {
  if (S.mode !== 'local') return;
  S.mode = 'pc';
  clearInterval(S.watch);
  online(true);
  if (!S.token) return vLogin('Ya hay conexión con la PC. Entra para mandar las ventas del celular.');
  try { S.me = await api('me'); } catch (e) { return; } // 401: api() ya mostró la entrada
  toast('Conectado otra vez con la PC.', 'ok');
  await sincronizar(true);
  go(S.tab, true);
}
// Manda a la PC las ventas hechas sin conexión y trae una copia nueva de los datos.
async function sincronizar(quiet, force) {
  if (S.mode !== 'pc' || S.syncing || !S.me) return;
  S.syncing = true;
  try {
    // primero los cambios (clientes, abonos, gastos, órdenes de compra): las ventas fiadas pueden ser a un cliente creado sin conexión
    const O = LOCAL.opsParaPC();
    if (O.length) {
      const r = await api('sync_ops', { dev: LOCAL.devName(), ops: O });
      await LOCAL.quitarOps(r.hechas, r.mapa, r.errores);
      if (r.hechas.length) toast(`Se pasaron a la PC ${r.hechas.length} cambio(s) hechos sin conexión.`, 'ok', 3800);
      if (r.errores.length) toast(`La PC no aceptó ${r.errores.length} cambio(s): ${r.errores[0].error} (detalle en Datos del celular).`, 'err', 7000);
    }
    const V = LOCAL.paraPC();
    if (V.length && can('ventas')) {
      const r = await api('sync', { dev: LOCAL.devName(), ventas: V });
      await LOCAL.quitar(r.nuevas.concat(r.repetidas).map((x) => x.muid));
      if (r.nuevas.length) toast(`Se mandaron ${r.nuevas.length} venta(s) del celular a la PC.`, 'ok', 3800);
      if (r.errores.length) toast(`${r.errores.length} venta(s) no se pudieron mandar: ${r.errores[0].error}`, 'err', 6000);
    }
    const i = LOCAL.info();
    if (force || V.length || O.length || !i || i.src !== 'pc' || Date.now() - i.loaded > 5 * 60e3) await LOCAL.setBase(await api('copia'), 'pc');
    if (!quiet) toast('Datos del celular al día.', 'ok');
  } catch (e) { if (!quiet) fail(e); } finally { S.syncing = false; online(S.mode === 'pc'); }
}

// ---------- avisos, diálogos, hojas ----------
function toast(msg, kind = '', ms = 2600) {
  const t = document.createElement('div');
  t.className = 'toast ' + kind;
  t.textContent = msg;
  $('#toasts').appendChild(t);
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 300); }, ms);
}
const fail = (e) => { if (e && e.status !== 401) toast(e.message || String(e), 'err', 4200); };
function vib(ms = 30) { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) { /* sin vibración */ } }
let AC = null;
function beep(ok = true) {
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const o = AC.createOscillator(), g = AC.createGain();
    o.frequency.value = ok ? 1760 : 320; o.type = ok ? 'sine' : 'square';
    g.gain.setValueAtTime(.18, AC.currentTime); g.gain.exponentialRampToValueAtTime(.001, AC.currentTime + (ok ? .09 : .25));
    o.connect(g).connect(AC.destination); o.start(); o.stop(AC.currentTime + (ok ? .1 : .26));
  } catch (e) { /* sin sonido */ }
}

function dialog({ title, text = '', input = null, ok = 'Aceptar', cancel = 'Cancelar', danger = false }) {
  return new Promise((res) => {
    const d = document.createElement('div');
    d.className = 'dlg';
    d.innerHTML = `<div role="dialog" aria-modal="true"><h4>${esc(title)}</h4>${text ? `<p>${text}</p>` : ''}
      ${input ? `<input id="dlg-in" ${input.type === 'number' ? 'type="number" step="any" inputmode="decimal"' : 'type="text"'}
        value="${esc(input.value ?? '')}" placeholder="${esc(input.ph || '')}" style="margin-bottom:16px">` : ''}
      <div class="btns">${cancel ? `<button class="btn" data-r="0">${esc(cancel)}</button>` : ''}
      <button class="btn ${danger ? 'danger' : 'main'}" data-r="1" ${cancel ? '' : 'style="grid-column:1/-1"'}>${esc(ok)}</button></div></div>`;
    document.body.appendChild(d);
    const inp = $('#dlg-in', d);
    if (inp) { setTimeout(() => { inp.focus(); inp.select(); }, 60); inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') done(true); }); }
    const done = (v) => { d.remove(); res(v ? (inp ? inp.value : true) : (inp ? null : false)); };
    d.addEventListener('click', (e) => { const b = e.target.closest('[data-r]'); if (b) done(b.dataset.r === '1'); else if (e.target === d && cancel) done(false); });
  });
}

// Hojas y capas que se cierran con Atrás: cada una deja una entrada en el historial.
const LAYERS = [];
let popWait = null;
function pushLayer(layer) {
  LAYERS.push(layer);
  history.pushState({ s: LAYERS.length }, '');
}
function back(n = 1) {
  return new Promise((res) => { if (!LAYERS.length) return res(); popWait = res; history.go(-Math.min(n, LAYERS.length)); });
}
window.addEventListener('popstate', (e) => {
  const depth = (e.state && e.state.s) || 0;
  while (LAYERS.length > depth) LAYERS.pop().remove();
  if (popWait) { const r = popWait; popWait = null; r(); }
});

function sheet({ title, sub = '', body = '', foot = '', full = false }) {
  const bk = document.createElement('div');
  bk.className = 'back';
  const sh = document.createElement('section');
  sh.className = 'sheet' + (full ? ' full' : '');
  sh.setAttribute('role', 'dialog');
  sh.innerHTML = `<div class="hd"><h3>${esc(title)}${sub ? `<span class="mu sm" style="display:block;font-weight:400">${sub}</span>` : ''}</h3>
    <button class="x" aria-label="Cerrar">${icon('x', 20)}</button></div><div class="bd">${body}</div>${foot ? `<div class="ft">${foot}</div>` : ''}`;
  document.body.append(bk, sh);
  requestAnimationFrame(() => { bk.classList.add('in'); sh.classList.add('in'); });
  const L = {
    el: sh, bd: $('.bd', sh), ft: $('.ft', sh),
    remove() { bk.classList.remove('in'); sh.classList.remove('in'); setTimeout(() => { bk.remove(); sh.remove(); }, 260); },
    close: () => back(1),
  };
  bk.addEventListener('click', () => L.close());
  $('.x', sh).addEventListener('click', () => L.close());
  pushLayer(L);
  return L;
}

// ---------- arranque ----------
let booted = false;
async function boot() {
  if (!booted) {
    booted = true;
    if ('serviceWorker' in navigator && window.isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
    window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); S.install = e; });
    window.addEventListener('hashchange', () => { if (/[#&]pc=/.test(location.hash)) return boot(); const t = location.hash.slice(1); if (S.me && t !== S.tab && TABS.some((x) => x.k === t && x.ok())) go(t); });
    window.addEventListener('offline', () => { if (S.me && S.mode !== 'local' && S.luid && LOCAL.tieneUsuario(S.luid)) aLocal(); }); // se fue el internet: sin esperar
window.addEventListener('online', () => { if (S.mode === 'local' && PC.url) ping(pcBase()).then((ok) => ok && volverPC()); else online(true); });
    window.addEventListener('offline', () => online(false));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden || !S.me) return;
      if (S.mode === 'pc') { sincronizar(true); if (S.tab === 'inicio') go('inicio', true); }
      else if (PC.url) ping(pcBase()).then((ok) => ok && volverPC());
    });
    await LOCAL.ready();
  }
  // el código QR de la PC trae su dirección: https://…github.io/…/#pc=https%3A%2F%2Fpc.ts.net%2F
  const m = /[#&]pc=([^&]+)/.exec(location.hash);
  if (m) { const u = normUrl(decodeURIComponent(m[1])); if (u) { PC.url = u; localStorage.setItem('pc', u); } history.replaceState(null, '', location.pathname); }
  const hayPC = !!PC.url && await ping(PC.url, 4500);
  if (hayPC) {
    S.mode = 'pc';
    if (!S.token) return vLogin();
    try {
      S.me = await api('me');
      S.luid = S.me.user.id; localStorage.setItem('luid', S.luid);
      shell();
      sincronizar(true, !LOCAL.tieneUsuario(S.luid));
      return;
    } catch (e) {
      if (e.status === 401) return; // api() ya mostró la entrada
      if (e.status !== 0) { fail(e); return vLogin(); }
    }
  }
  // sin la PC: con la copia del celular
  if (LOCAL.has()) {
    S.mode = 'local';
    if (S.luid) { try { S.me = LOCAL.me(S.luid); shell(); vigilar(); return; } catch (e) { /* hay que entrar */ } }
    vigilar();
    return vLogin();
  }
  if (!PC.url) return vConectar();
  vSinPC(new ApiError(SIN_PC, 0));
}

// Primera vez en la app de GitHub: dirección de la PC o un respaldo para trabajar sin ella.
function vConectar(msg = '') {
  $('#app').innerHTML = `<div class="login"><div class="hero"><img src="logo-256.png" alt="Logo">
    <h1>Limoncito PDV</h1><p>Conecta este celular con la ferretería</p></div>
    <form id="cf" autocomplete="off">
      <label>Dirección de la PC<input name="url" inputmode="url" autocapitalize="none" spellcheck="false" placeholder="https://mi-pc.tailnet.ts.net" value="${esc(PC.url)}"></label>
      <div class="err ${msg ? '' : 'hide'}" id="cerr">${esc(msg)}</div>
      <button class="btn main" id="cbtn">${icon('link', 20)} Conectar</button>
      <p class="mu sm" style="margin:0">La dirección sale en la PC: <b>Configuración › Celular</b> (la de Tailscale, con https). Con Tailscale encendido en este celular.</p>
      <div class="or"><span>o</span></div>
      <button type="button" class="btn" id="cfile">${icon('db', 20)} Cargar un respaldo de la PC (.json)</button>
      <p class="mu sm" style="margin:0">Para vender y consultar sin la PC. Las ventas se pasan después a la PC (por la red o con un archivo).</p>
    </form><div class="foot">Los datos se quedan en este celular: no se suben a internet.</div></div>`;
  $('#cf').addEventListener('submit', async (e) => {
    e.preventDefault();
    const u = normUrl(e.target.url.value);
    if (!u) return;
    const b = $('#cbtn');
    b.disabled = true; b.innerHTML = '<div class="spin" style="width:22px;height:22px;border-color:rgba(255,255,255,.35);border-top-color:#fff"></div>';
    if (await ping(u, 8000)) { PC.url = u; localStorage.setItem('pc', u); boot(); return; }
    b.disabled = false; b.innerHTML = `${icon('link', 20)} Conectar`;
    $('#cerr').textContent = 'No respondió. Revisa la dirección, que Tailscale esté encendido aquí y en la PC, y que el programa esté abierto.';
    $('#cerr').classList.remove('hide');
  });
  $('#cfile').addEventListener('click', () => cargarRespaldo(() => { S.mode = 'local'; vigilar(); vLogin(); }));
}

// Elige un .json (respaldo de la PC o copia) y lo deja como datos del celular.
function cargarRespaldo(after) {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = '.json,application/json';
  inp.addEventListener('change', async () => {
    const f = inp.files && inp.files[0];
    if (!f) return;
    try {
      const r = await LOCAL.setBase(await LOCAL.leerArchivo(f), 'archivo');
      toast(`Respaldo cargado: ${r.productos} productos y ${r.clientes} clientes.${r.confirmadas ? ` ${r.confirmadas} venta(s) del celular ya estaban en la PC.` : ''}`, 'ok', 4500);
      online(S.mode === 'pc');
      if (after) after();
    } catch (e) { toast(e instanceof SyntaxError ? 'Ese archivo no es un respaldo válido.' : e.message, 'err', 4500); }
  });
  inp.click();
}

function vSinPC(e) {
  $('#app').innerHTML = `<div class="boot" style="padding:24px;text-align:center"><img src="logo-256.png" alt="">
    <div><b style="font-size:18px">No se pudo hablar con la PC</b><p class="mu">${esc(e.message)}</p></div>
    <button class="btn main" id="retry" style="max-width:280px">${icon('refresh', 20)} Intentar de nuevo</button>
    <button class="btn" id="cpc" style="max-width:280px">${icon('link', 20)} Cambiar la dirección de la PC</button>
    <button class="btn" id="cres" style="max-width:280px">${icon('db', 20)} Trabajar con un respaldo</button></div>`;
  $('#retry').addEventListener('click', () => { $('#app').innerHTML = '<div class="boot"><div class="spin"></div></div>'; boot(); });
  if ($('#cpc')) $('#cpc').addEventListener('click', () => vConectar());
  $('#cres').addEventListener('click', () => cargarRespaldo(() => { S.mode = 'local'; vigilar(); vLogin(); }));
}

function vLogin(msg = '') {
  S.me = null;
  $('#app').innerHTML = `<div class="login"><div class="hero"><img src="logo-256.png" alt="Logo">
    <h1>Limoncito PDV</h1><p>Ferretería en tu bolsillo</p></div>
    <form id="lf" autocomplete="on">
      <label>Usuario<input name="user" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" required value="${esc(localStorage.getItem('lastUser') || '')}"></label>
      <label>Contraseña<input name="pw" type="password" autocomplete="current-password" required></label>
      <div class="err ${msg ? '' : 'hide'}" id="lerr">${esc(msg)}</div>
      <button class="btn main" id="lbtn">Entrar</button>
      <p class="mu sm" style="margin:0;text-align:center">Usa el mismo usuario y contraseña de la PC de la caja.</p>
      <button type="button" class="btn sm" id="lpc">${icon('link', 18)} ${PC.url ? 'Cambiar la dirección de la PC' : 'Conectar con la PC'}</button>
      <button type="button" class="btn sm" id="lman">${icon('book', 18)} Manual de uso</button>
    </form><div class="foot">${S.mode === 'local' && LOCAL.has() ? `📴 Sin la PC: entras con los datos del celular (${fechaHora(LOCAL.info().ts)}).` : 'El programa tiene que estar abierto en la PC de la caja.'}</div></div>`;
  if ($('#lpc')) $('#lpc').addEventListener('click', () => vConectar());
  $('#lman').addEventListener('click', verManual);
  const f = $('#lf');
  (f.user.value ? f.pw : f.user).focus();
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const b = $('#lbtn');
    b.disabled = true; b.innerHTML = '<div class="spin" style="width:22px;height:22px;border-color:rgba(255,255,255,.35);border-top-color:#fff"></div>';
    const user = f.user.value.trim();
    try {
      let r = null;
      try { r = await api('login', { user, pw: f.pw.value }); } catch (e) {
        if (e.status !== 0 || !LOCAL.has()) throw e;
      }
      localStorage.setItem('lastUser', user);
      if (r) { // con la PC
        S.mode = 'pc'; S.token = r.token; localStorage.setItem('tok', r.token);
        delete r.token; S.me = r;
        S.luid = r.user.id; localStorage.setItem('luid', S.luid);
        vib(20); shell(); sincronizar(true, true); // al entrar, copia nueva: así sigue funcionando si se va la conexión
        return;
      }
      // sin la PC: la contraseña se revisa con la copia del celular
      S.luid = await LOCAL.login(user, f.pw.value); localStorage.setItem('luid', S.luid);
      S.mode = 'local'; S.me = LOCAL.me(S.luid);
      vib(20); shell(); vigilar();
      toast('Entraste sin la PC: vendes con los datos del celular.', '', 3500);
    } catch (err) {
      $('#lerr').textContent = err.message; $('#lerr').classList.remove('hide');
      f.classList.remove('shake'); void f.offsetWidth; f.classList.add('shake'); vib([40, 40, 40]);
      b.disabled = false; b.textContent = 'Entrar'; f.pw.select();
    }
  });
}

async function salir(expired) {
  if (!expired && S.mode === 'pc') { try { await api('logout'); } catch (e) { /* igual se sale */ } }
  S.token = ''; localStorage.removeItem('tok');
  S.luid = ''; localStorage.removeItem('luid');
  while (LAYERS.length) LAYERS.pop().remove();
  vLogin(expired ? 'Tu sesión terminó. Vuelve a entrar.' : '');
}

// ---------- marco: barra de arriba, pantalla y navegación ----------
const TABS = [
  { k: 'inicio', t: 'Inicio', ic: 'home', ok: () => can('reportes') },
  { k: 'vender', t: 'Vender', ic: 'cart', ok: () => can('ventas') },
  { k: 'precios', t: 'Precios', ic: 'tag', ok: () => true },
  { k: 'almacen', t: 'Almacén', ic: 'box', ok: () => canAny('entregas', 'ordenes', 'inventario', 'productos') },
  { k: 'mas', t: 'Más', ic: 'menu', ok: () => true },
];
function shell() {
  $('#app').innerHTML = `<div id="off" class="offline hide">Sin conexión con la PC</div>
    <header class="top"><button class="ic" id="mn" aria-label="Menú" aria-expanded="false">${icon('menu', 22)}</button>
    <h2 id="ttl"></h2><span class="dot" id="dot" title="Conexión con la PC"></span>
    <button class="ic" id="rf" aria-label="Actualizar">${icon('refresh', 20)}</button></header>
    <main id="view"></main><div id="cb"></div><aside class="side" id="side" aria-label="Menú"></aside>
    <nav class="tabs">${TABS.filter((t) => t.ok()).map((t) => `<button data-t="${t.k}">${icon(t.ic)}<span>${t.t}</span></button>`).join('')}</nav>`;
  $$('nav.tabs button').forEach((b) => b.addEventListener('click', () => { vib(10); go(b.dataset.t); }));
  $('#rf').addEventListener('click', () => { vib(10); go(S.tab, true); });
  $('#mn').addEventListener('click', () => { vib(10); toggleDrawer(); });
  $('#off').addEventListener('click', datosCel);
  online(S.mode === 'pc');
  const want = location.hash.slice(1);
  const ok = TABS.filter((t) => t.ok()).map((t) => t.k);
  go(ok.includes(want) ? want : ok[0]);
}
function title(t, sub = '') { $('#ttl').innerHTML = `${esc(t)}${sub ? `<span class="sub">${esc(sub)}</span>` : ''}`; }
function go(tab, keepScroll) {
  clearInterval(S.timer);
  S.tab = tab;
  history.replaceState(LAYERS.length ? { s: LAYERS.length } : null, '', '#' + tab);
  $$('nav.tabs button').forEach((b) => b.classList.toggle('on', b.dataset.t === tab));
  const v = $('#view');
  v.className = '';
  void v.offsetWidth;
  if (!keepScroll) window.scrollTo(0, 0);
  VIEWS[tab](v);
  cartbar();
  pintarLado();
}

// ---------- pantalla ancha (PC, tableta acostada) ----------
// Con 1000 px o más: el menú queda fijo a la izquierda (el mismo MENU del ☰) y en Vender/Precios el ticket queda
// fijo a la derecha, como en la caja. En el celular no cambia nada. El diseño lo hace app.css (@media min-width:1000px).
function ancho() { return window.matchMedia('(min-width: 1000px)').matches; }
window.matchMedia('(min-width: 1000px)').addEventListener('change', () => { if (S.me && $('#view')) { if (DRAWER) back(1); go(S.tab, true); } });
function pintarLado() {
  const sd = $('#side');
  if (!sd) return;
  if (!ancho()) { sd.innerHTML = ''; return; }
  const u = S.me.user;
  const isOn = (m) => (m.on ? m.on() : S.tab === m.k);
  sd.innerHTML = `<div class="dh"><img src="logo-256.png" alt=""><div class="grow"><b class="ell" style="display:block">${esc(S.me.empresa.name)}</b>
      <span class="sm ell" style="display:block;opacity:.85">${esc(u.name)} · ${esc(u.role)}</span></div></div>
    <nav class="dn">${menuItems().map((m) => m.sec ? `<div class="ds">${esc(m.sec)}</div>` :
      `<button class="di ${isOn(m) ? 'on' : ''} ${m.cls || ''}" data-k="${m.k}">${icon(m.ic, 20)}<span>${esc(m.t)}</span></button>`).join('')}</nav>
    <div class="df sm">Limoncito PDV</div>`;
  const by = Object.fromEntries(MENU.filter((m) => m.k).map((m) => [m.k, m]));
  $$('.di', sd).forEach((b) => b.addEventListener('click', () => { vib(10); by[b.dataset.k].run(); }));
}

// ---------- menú lateral (☰): acceso a todos los módulos, se abre y se cierra ----------
// Lista declarativa: para agregar un módulo, añade una fila. `on` dice si está marcado.
const sub = (k) => () => { S.sub.almacen = k; go('almacen'); };
const MENU = [
  { k: 'inicio', t: 'Inicio', ic: 'home', ok: () => can('reportes'), run: () => go('inicio') },
  { k: 'vender', t: 'Vender', ic: 'cart', ok: () => can('ventas'), run: () => go('vender') },
  { k: 'precios', t: 'Precios y existencias', ic: 'tag', ok: () => true, run: () => go('precios') },
  { sec: 'Almacén' },
  { k: 'ent', t: 'Por entregar', ic: 'truck', ok: () => can('entregas'), run: sub('ent'), on: () => S.tab === 'almacen' && S.sub.almacen === 'ent' },
  { k: 'oc', t: 'Recibir compras', ic: 'down', ok: () => can('ordenes'), run: sub('oc'), on: () => S.tab === 'almacen' && S.sub.almacen === 'oc' },
  { k: 'bajos', t: 'Existencia baja', ic: 'box', ok: () => canAny('inventario', 'productos', 'ordenes'), run: sub('bajos'), on: () => S.tab === 'almacen' && S.sub.almacen === 'bajos' },
  { sec: 'Negocio' },
  { k: 'vdia', t: 'Ventas del día', ic: 'receipt', ok: () => canAny('reportes', 'corte'), run: () => verVentasDia() },
  { k: 'deud', t: 'Clientes que deben', ic: 'people', ok: () => canAny('ventas', 'clientes'), run: () => verDeudores() },
  { sec: 'App' },
  { k: 'datos', t: 'Datos del celular', ic: 'db', ok: () => true, run: () => datosCel() },
  { k: 'mas', t: 'Más opciones', ic: 'menu', ok: () => true, run: () => go('mas') },
  { k: 'inst', t: 'Instalar en el celular', ic: 'phone', ok: () => true, run: () => instalar() },
  { k: 'manual', t: 'Manual de uso', ic: 'book', ok: () => true, run: () => verManual() },
  { k: 'acerca', t: 'Acerca de', ic: 'info', ok: () => true, run: () => acerca() },
  { k: 'salir', t: 'Cerrar sesión', ic: 'out', ok: () => true, run: () => pedirSalir(), cls: 'danger' },
];
let DRAWER = null;
function menuItems() {
  // Quita las secciones que quedan vacías por permisos.
  const out = [];
  for (const m of MENU) {
    if (m.sec) out.push(m);
    else if (m.ok()) out.push(m);
  }
  return out.filter((m, i) => !m.sec || (out[i + 1] && !out[i + 1].sec));
}
function toggleDrawer() { if (DRAWER) back(1); else openDrawer(); }
function openDrawer() {
  if (DRAWER || LAYERS.length) return;
  const u = S.me.user;
  const isOn = (m) => (m.on ? m.on() : S.tab === m.k);
  const bk = document.createElement('div');
  bk.className = 'back';
  const dr = document.createElement('aside');
  dr.className = 'drawer';
  dr.setAttribute('role', 'dialog');
  dr.setAttribute('aria-label', 'Menú');
  dr.innerHTML = `<div class="dh"><div class="av">${esc(initials(u.name))}</div><div class="grow"><b class="ell" style="display:block">${esc(u.name)}</b>
      <span class="sm ell" style="display:block;opacity:.85">${esc(u.role)} · ${esc(S.me.empresa.name)}</span></div>
      <button class="x" aria-label="Cerrar menú">${icon('x', 20)}</button></div>
    <nav class="dn">${menuItems().map((m) => m.sec ? `<div class="ds">${esc(m.sec)}</div>` :
      `<button class="di ${isOn(m) ? 'on' : ''} ${m.cls || ''}" data-k="${m.k}">${icon(m.ic, 20)}<span>${esc(m.t)}</span></button>`).join('')}</nav>
    <div class="df sm">Limoncito PDV · celular</div>`;
  document.body.append(bk, dr);
  requestAnimationFrame(() => { bk.classList.add('in'); dr.classList.add('in'); });
  const mn = $('#mn'); if (mn) mn.setAttribute('aria-expanded', 'true');
  const L = DRAWER = {
    el: dr,
    remove() {
      DRAWER = null; if (mn) mn.setAttribute('aria-expanded', 'false');
      bk.classList.remove('in'); dr.classList.remove('in'); dr.style.transform = '';
      setTimeout(() => { bk.remove(); dr.remove(); }, 260);
    },
    close: () => back(1),
  };
  bk.addEventListener('click', () => L.close());
  $('.x', dr).addEventListener('click', () => L.close());
  const by = Object.fromEntries(MENU.filter((m) => m.k).map((m) => [m.k, m]));
  $$('.di', dr).forEach((b) => b.addEventListener('click', async () => { vib(10); await L.close(); by[b.dataset.k].run(); }));
  // Deslizar a la izquierda cierra el menú.
  let x0 = null, dx = 0;
  dr.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; dx = 0; dr.style.transition = 'none'; }, { passive: true });
  dr.addEventListener('touchmove', (e) => { if (x0 == null) return; dx = Math.min(0, e.touches[0].clientX - x0); dr.style.transform = `translateX(${dx}px)`; }, { passive: true });
  dr.addEventListener('touchend', () => { dr.style.transition = ''; if (dx < -70) L.close(); else dr.style.transform = ''; x0 = null; });
  pushLayer(L);
}
// Deslizar desde el borde izquierdo abre el menú.
(() => {
  let x0 = null, y0 = 0;
  document.addEventListener('touchstart', (e) => { const t = e.touches[0]; x0 = (S.me && !LAYERS.length && !ancho() && t.clientX < 22) ? t.clientX : null; y0 = t.clientY; }, { passive: true });
  document.addEventListener('touchmove', (e) => {
    if (x0 == null) return;
    const t = e.touches[0];
    if (Math.abs(t.clientY - y0) > 40) { x0 = null; return; }
    if (t.clientX - x0 > 50 && $('#mn')) { x0 = null; openDrawer(); }
  }, { passive: true });
})();
// Manual de uso: la guía de la PC (guia/guia.html), que publicar_github.py pone en manual.html. Se abre en una hoja,
// así no se pierde el ticket ni la pantalla abierta; se cierra con la X o con Atrás.
async function verManual() {
  const L = sheet({ title: 'Manual de uso', full: true, body: '<div class="manual"><div class="spin"></div></div>' });
  const box = $('.manual', L.bd);
  let ok = false;
  try { ok = (await fetch('manual.html', { method: 'HEAD' })).ok; } catch (e) { ok = !!(await caches.match('manual.html', { ignoreSearch: true }).catch(() => null)); }
  box.innerHTML = ok ? '<iframe src="manual.html" title="Manual de uso"></iframe>'
    : '<div class="empty">El manual no está en esta copia de la app. Se agrega al publicarla con <b>python publicar_github.py</b>; mientras tanto, está en la PC: menú Inicio › Limoncito PDV › Guía.</div>';
}
function acerca() {
  sheet({ title: 'Acerca de', body: `<div style="text-align:center"><img src="logo-256.png" alt="" width="110"><h3 style="margin:8px 0 2px">Limoncito PDV</h3>
    <p class="mu">App del celular para ${esc(S.me.empresa.name)}.<br>Usa los mismos datos que la PC de la caja.</p><p class="sm mu">Autor: Juan Francisco Cruz Almonte</p></div>` });
}
async function pedirSalir() {
  if (await dialog({ title: '¿Cerrar sesión?', text: 'Para volver a entrar necesitas tu usuario y contraseña.', ok: 'Cerrar sesión', danger: true })) salir(false);
}
function skel(n = 4) { return Array.from({ length: n }, (_, i) => `<div class="skel" style="height:${i ? 64 : 140}px;margin-bottom:12px"></div>`).join(''); }

// ---------- INICIO ----------
async function vInicio(v) {
  const d0 = new Date();
  title(`Hola, ${S.me.user.name.split(' ')[0]}`, d0.toLocaleDateString('es-DO', { weekday: 'long', day: 'numeric', month: 'long' }));
  if (!v.innerHTML.trim()) v.innerHTML = skel();
  let d;
  try { d = await api('inicio'); } catch (e) { fail(e); return; }
  if (S.tab !== 'inicio') return;
  const h = d.hoy, ay = d.ayer;
  const pct = ay.total > 0 ? (h.total - ay.total) / ay.total * 100 : null;
  const max = Math.max(1, ...d.dias.map((x) => x.total));
  const pmT = Object.values(d.by_pm).reduce((a, b) => a + Math.max(0, b), 0) || 1;
  v.innerHTML = `
    <div class="hero-k"><div class="lab">Ventas de hoy</div><div class="val num">${money(h.total)}</div>
      <div class="chips">${pct === null ? '' : `<span class="chip ${pct >= 0 ? 'up' : 'down'}">${pct >= 0 ? '▲' : '▼'} ${Math.abs(pct).toFixed(0)}% vs. ayer</span>`}
      <span class="chip">${h.n} ticket${h.n === 1 ? '' : 's'}</span><span class="chip">Prom. ${money(d.avg)}</span>
      ${d.costos ? `<span class="chip">Ganancia ${money(h.gan)}</span>` : ''}</div></div>
    <div class="kgrid">
      ${canAny('ventas', 'clientes') ? `<button class="k ${d.cxc > 0 ? 'warn' : ''}" data-go="deben"><div class="t">${icon('people', 15)} Por cobrar</div><div class="v num">${money(d.cxc)}</div><div class="s">Fiado a clientes</div></button>` : ''}
      ${canAny('inventario', 'productos', 'ordenes') ? `<button class="k ${d.bajos ? 'bad' : ''}" data-go="bajos"><div class="t">${icon('box', 15)} Existencia baja</div><div class="v">${d.bajos}</div><div class="s">productos en el mínimo</div></button>` : ''}
      ${can('entregas') ? `<button class="k ${d.ent.atrasadas ? 'bad' : d.ent.n ? 'warn' : ''}" data-go="ent"><div class="t">${icon('truck', 15)} Por entregar</div><div class="v">${d.ent.n}</div><div class="s">${d.ent.atrasadas ? d.ent.atrasadas + ' atrasada(s)' : 'ventas pendientes'}</div></button>` : ''}
      ${can('ordenes') ? `<button class="k" data-go="oc"><div class="t">${icon('down', 15)} Compras</div><div class="v">${d.oc}</div><div class="s">órdenes por recibir</div></button>` : ''}
    </div>
    <div class="card"><h3>Últimos 7 días</h3><div class="bars">${d.dias.map((x, i) => `<div class="bar ${i === 6 ? 'today' : ''}">
      <i style="height:${Math.max(3, x.total / max * 100)}%;animation-delay:${i * 40}ms"><b>${x.total ? short(x.total) : ''}</b></i>
      <span>${i === 6 ? 'Hoy' : DIAS[new Date(x.date + 'T12:00').getDay()]}</span></div>`).join('')}</div></div>
    ${Object.keys(d.by_pm).length ? `<div class="card"><h3>Cómo pagaron hoy</h3>
      <div class="stack">${Object.entries(d.by_pm).map(([m, x]) => `<i style="width:${Math.max(0, x) / pmT * 100}%;background:${PMC[m] || '#999'}"></i>`).join('')}</div>
      <div class="legend">${Object.entries(d.by_pm).map(([m, x]) => `<div><s style="background:${PMC[m] || '#999'}"></s>${esc(m)}<span class="v num">${money(x)}</span></div>`).join('')}</div></div>` : ''}
    ${d.top.length ? `<div class="sec">Lo más vendido hoy</div><div class="list">${d.top.map((t, i) => `<div class="it"><div class="av">${i + 1}</div>
      <div class="grow"><div class="tt ell">${esc(t.name)}</div><div class="ss">${qf(t.qty)} ${esc(t.unit)}</div></div><div class="rr b num">${money(t.amt)}</div></div>`).join('')}</div>` : ''}
    <div class="sec">Últimas ventas</div>
    <div class="list">${d.ultimas.length ? d.ultimas.map(saleRow).join('') : '<div class="empty">Todavía no hay ventas.</div>'}</div>`;
  $$('[data-go]', v).forEach((b) => b.addEventListener('click', () => {
    const g = b.dataset.go;
    if (g === 'deben') return verDeudores();
    S.sub.almacen = g; go('almacen');
  }));
  wireSales(v);
  clearInterval(S.timer);
  S.timer = setInterval(() => { if (!document.hidden && S.tab === 'inicio' && !LAYERS.length) vInicio(v); }, 60000);
}
function saleRow(s) {
  const st = s.local ? '<span class="badge low">📴 por mandar</span>' : s.status === 'cancelada' ? '<span class="badge out">Cancelada</span>' : s.dev ? '<span class="badge gray">Devolución</span>' :
    s.ent && s.ent !== 'Entregada' ? `<span class="badge ${EST[s.ent] || ''}">🚚 ${esc(s.ent)}</span>` : '';
  return `<button class="it" data-sale="${esc(s.id)}"><div class="av" style="font-size:12px">${esc(s.no.split('-')[0])}</div>
    <div class="grow"><div class="tt ell">${esc(s.no)} · ${esc(s.client || 'Público en general')}</div>
    <div class="ss ell">${hm(s.ts)} · ${esc(s.pm)} · ${esc(s.cajero)}</div></div>
    <div class="rr"><div class="pr num ${s.total < 0 ? 'red' : ''}">${money(s.total)}</div>${st}</div></button>`;
}
function wireSales(root) { $$('[data-sale]', root).forEach((b) => b.addEventListener('click', () => verVenta(b.dataset.sale))); }

// ---------- buscador (Vender y Precios) ----------
function searchBar(v, ph, onQuery, onScan) {
  v.insertAdjacentHTML('afterbegin', `<div class="search"><div class="box">${icon('search', 20)}
    <input id="q" type="search" placeholder="${esc(ph)}" autocomplete="off" enterkeyhint="search">
    <button class="x hide" id="qx" aria-label="Borrar">${icon('x', 18)}</button></div>
    <button class="scanbtn" id="sc" aria-label="Escanear código">${icon('scan', 24)}</button></div>`);
  const q = $('#q', v), qx = $('#qx', v);
  let t = 0;
  q.addEventListener('input', () => { qx.classList.toggle('hide', !q.value); clearTimeout(t); t = setTimeout(() => onQuery(q.value.trim()), 230); });
  q.addEventListener('keydown', (e) => { if (e.key === 'Enter') { clearTimeout(t); onQuery(q.value.trim(), true); if (!ancho()) q.blur(); } }); // en la PC sigue listo para el próximo código
  qx.addEventListener('click', () => { q.value = ''; qx.classList.add('hide'); onQuery(''); q.focus(); });
  $('#sc', v).addEventListener('click', onScan);
  return q;
}
function stockBadge(p) {
  if (!p.inv) return '<span class="badge gray">sin inventario</span>';
  const c = p.stock <= 0 ? 'out' : p.stock <= p.min ? 'low' : 'ok';
  return `<span class="badge ${c}">${qf(p.stock)} ${esc(p.unit)}</span>`;
}

// ---------- VENDER ----------
async function vVender(v) {
  title('Vender', S.cart.lines.length ? `${S.cart.lines.length} en el ticket` : 'Busca o escanea');
  v.innerHTML = '<div id="res"></div>';
  const res = $('#res', v);
  const load = async (q, enter) => {
    res.innerHTML = skel(3).replace(/height:140px/, 'height:64px');
    let r;
    try { r = await api('buscar', { q }); } catch (e) { fail(e); res.innerHTML = ''; return; }
    if (enter && r.exact && r.items[0]) { addToCart(r.items[0], r.items[0].qty || 1); $('#q').value = ''; $('#qx').classList.add('hide'); return load(''); }
    res.innerHTML = (r.fixed ? `<div class="fixed">Mostrando resultados de «<b>${esc(r.fixed)}</b>»</div>` : '') +
      (q ? '' : '<div class="sec" style="margin-top:4px">Los más vendidos</div>') +
      (r.items.length ? `<div class="list">${r.items.map(prodRow).join('')}</div>` :
        `<div class="empty"><span class="big">🔍</span>No encontré «${esc(q)}».<br>Prueba con otra palabra o escanea el código.</div>`);
    wireProds(res, r.items);
  };
  if (ancho()) setTimeout(() => { const q = $('#q', v); if (q && S.tab === 'vender' && !LAYERS.length) q.focus(); }, 0); // PC: escribir o pasar el lector sin tocar nada
  searchBar(v, 'Buscar producto o código…', load, () => scanner({ title: 'Escanea para vender', continuous: true, onCode: async (code, ui) => {
    const r = await api('buscar', { q: code });
    if (r.exact && r.items[0]) { const p = r.items[0]; addToCart(p, p.qty || 1, true); return { ok: true, text: `✓ ${p.name} · ${money(p.price)}` }; }
    return { ok: false, text: `No hay ningún producto con el código ${code}` };
  } }));
  load('');
}
function prodRow(p) {
  return `<div class="it" data-p="${esc(p.id)}"><div class="grow"><div class="tt">${esc(p.name)}</div>
    <div class="ss">${p.code ? esc(p.code) + ' · ' : ''}${stockBadge(p)}${p.pend ? ` <span class="badge low">🚚 ${qf(p.pend)}</span>` : ''}</div></div>
    <div class="rr"><div class="pr num">${money(p.price)}</div>${p.wprice > 0 ? `<div class="ss">Mayor ${money(p.wprice)}</div>` : ''}</div>
    ${can('ventas') && S.tab === 'vender' ? `<button class="add" data-add="${esc(p.id)}" aria-label="Agregar">+</button>` : ''}</div>`;
}
function wireProds(root, items) {
  const by = Object.fromEntries(items.map((p) => [p.id, p]));
  $$('[data-p]', root).forEach((el) => el.addEventListener('click', async (e) => {
    const add = e.target.closest('[data-add]');
    const p = by[el.dataset.p];
    if (add) {
      if (p.granel) { const q = await dialog({ title: p.name, text: `¿Cuánto? (${esc(p.unit)})`, input: { type: 'number', value: 1 }, ok: 'Agregar' }); if (q === null || num(q) <= 0) return; addToCart(p, num(q)); }
      else addToCart(p, 1);
      add.classList.remove('pop'); void add.offsetWidth; add.classList.add('pop');
      return;
    }
    verProducto(p.id);
  }));
}

// ---------- carrito ----------
function lineUnit(l) { return l.pz != null ? l.pz : (S.cart.ws && l.wprice > 0 ? l.wprice : l.price); }
function lineAmt(l) { return r2(l.qty * lineUnit(l)); }
function cartTotal() { return r2(S.cart.lines.reduce((a, l) => a + lineAmt(l), 0)); }
function addToCart(p, qty = 1, quiet) {
  const l = S.cart.lines.find((x) => x.id === p.id && x.pz == null);
  if (l) l.qty = Math.round((l.qty + qty) * 1000) / 1000;
  else S.cart.lines.push({ id: p.id, name: p.name, code: p.code, unit: p.unit, price: p.price, wprice: p.wprice, qty, granel: p.granel, stock: p.stock, inv: p.inv, pz: null });
  saveCart(); vib(25); cartbar(true);
  if (!quiet) toast(`✓ ${p.name}`, 'ok', 1200);
  if (p.inv && p.stock - qty < 0) toast(`Ojo: el sistema dice que quedan ${qf(p.stock)} ${p.unit}.`, '', 2600);
}
function cartbar(bump) {
  const cb = $('#cb');
  if (!cb) return;
  const n = S.cart.lines.length;
  const lado = ancho() && (S.tab === 'vender' || S.tab === 'precios') && can('ventas');
  document.body.classList.toggle('con-ticket', lado);
  cb.className = lado ? 'ticket-lado' : '';
  if (lado) { // PC: el ticket fijo a la derecha, siempre a la vista (el mismo de la hoja «Ticket»)
    $('#view').classList.remove('cart-on');
    cb.innerHTML = `<div class="tl-hd">${icon('receipt', 20)}<h3>Ticket</h3><span class="badge">${n}</span></div><div class="tl-bd"></div><div class="tl-ft"></div>`;
    const bd = $('.tl-bd', cb), ft = $('.tl-ft', cb);
    if (n) verCarrito({ bd, ft, close() {} });
    else bd.innerHTML = '<div class="empty"><span class="big">🛒</span>El ticket está vacío.<br>Busca, escanea o pulsa <b>+</b> en un producto.</div>';
    if (S.tab === 'vender') title('Vender', n ? `${n} en el ticket` : 'Busca o escanea');
    return;
  }
  const show = n && (S.tab === 'vender' || S.tab === 'precios') && can('ventas');
  $('#view').classList.toggle('cart-on', !!show);
  if (!show) { cb.innerHTML = ''; return; }
  cb.innerHTML = `<div class="cartbar" ${bump ? 'style="animation:pop .3s"' : ''}><span class="n">${n}</span>
    <div class="grow"><div class="sm" style="opacity:.75">Ticket${S.cart.client ? ' · ' + esc(S.cart.client.name) : ''}</div><b class="num" style="font-size:18px">${money(cartTotal())}</b></div>
    <button class="go">Ver y cobrar ›</button></div>`;
  $('.cartbar', cb).addEventListener('click', verCarrito);
  if (S.tab === 'vender') title('Vender', `${n} en el ticket`);
}
// panel: {bd, ft} del ticket fijo de la pantalla ancha; sin panel, se abre en una hoja (celular).
function verCarrito(panel) {
  const L = panel && panel.bd ? panel : sheet({ title: 'Ticket', foot: '<div></div>', full: true });
  const paint = () => {
    const ls = S.cart.lines;
    if (!ls.length) { L.close(); cartbar(); return; }
    const hasW = ls.some((l) => l.wprice > 0);
    L.bd.innerHTML = `
      <button class="pick" id="cli">${icon('user', 20)}<span class="grow ell">${S.cart.client ? esc(S.cart.client.name) : 'Público en general'}</span><span class="mu">Cliente ›</span></button>
      ${hasW ? `<label class="toggle"><input type="checkbox" id="ws" ${S.cart.ws ? 'checked' : ''}><span class="sw"></span><span class="grow">Precio por mayor</span></label>` : ''}
      <div>${ls.map((l, i) => `<div class="line"><div><div class="nm">${esc(l.name)}</div>
        <button class="sm ${canAny('precio', 'descuento') ? 'bluec' : 'mu'}" data-pz="${i}" style="padding:4px 0">${money(lineUnit(l))} / ${esc(l.unit)}${l.pz != null ? ' ✎' : canAny('precio', 'descuento') ? ' · cambiar' : ''}</button></div>
        <div class="b num" style="text-align:right">${money(lineAmt(l))}</div>
        <div class="step"><button data-m="${i}" aria-label="Menos">−</button><input data-q="${i}" type="number" step="any" inputmode="decimal" value="${l.qty}"><button data-pl="${i}" aria-label="Más">+</button></div>
        <button class="sm red" data-del="${i}" style="justify-self:end">Quitar</button></div>`).join('')}</div>
      <div class="tot"><span class="mu">Total</span><b class="num">${money(cartTotal())}</b></div>
      <button class="btn danger sm" id="vac" style="margin-top:6px">Vaciar el ticket</button>`;
    L.ft.innerHTML = `<div class="btns two" style="grid-template-columns:auto 1fr"><button class="btn" id="caja">${icon('receipt', 20)} A la caja</button>
      <button class="btn main" id="cob">Cobrar</button></div>`;
    $('#cli', L.bd).addEventListener('click', () => elegirCliente((c) => { S.cart.client = c; saveCart(); paint(); cartbar(); }));
    const ws = $('#ws', L.bd);
    if (ws) ws.addEventListener('change', () => { S.cart.ws = ws.checked; saveCart(); paint(); cartbar(); });
    const set = (i, q) => { if (q <= 0) { ls.splice(i, 1); } else ls[i].qty = Math.round(q * 1000) / 1000; saveCart(); vib(10); paint(); cartbar(); };
    $$('[data-m]', L.bd).forEach((b) => b.addEventListener('click', () => { const l = ls[+b.dataset.m]; set(+b.dataset.m, l.qty - (l.granel && l.qty < 1 ? l.qty : 1)); }));
    $$('[data-pl]', L.bd).forEach((b) => b.addEventListener('click', () => set(+b.dataset.pl, ls[+b.dataset.pl].qty + 1)));
    $$('[data-q]', L.bd).forEach((b) => b.addEventListener('change', () => set(+b.dataset.q, num(b.value))));
    $$('[data-del]', L.bd).forEach((b) => b.addEventListener('click', () => set(+b.dataset.del, 0)));
    $$('[data-pz]', L.bd).forEach((b) => b.addEventListener('click', async () => {
      if (!canAny('precio', 'descuento')) return toast('Tu usuario no puede cambiar precios.', 'err');
      const l = ls[+b.dataset.pz];
      const base = S.cart.ws && l.wprice > 0 ? l.wprice : l.price;
      const v = await dialog({ title: 'Precio por unidad', text: `Precio normal: <b>${money(base)}</b>. ${can('precio') ? '' : 'Solo puedes bajarlo (descuento).'} Nunca baja del costo.`, input: { type: 'number', value: lineUnit(l) }, ok: 'Poner precio' });
      if (v === null) return;
      const n = r2(num(v));
      if (n <= 0) return;
      if (n > base && !can('precio')) return toast('Tu usuario solo puede hacer descuentos.', 'err');
      l.pz = Math.abs(n - base) < .005 ? null : n; saveCart(); paint(); cartbar();
    }));
    $('#vac', L.bd).addEventListener('click', async () => { if (await dialog({ title: '¿Vaciar el ticket?', text: 'Se quitan todos los productos.', ok: 'Vaciar', danger: true })) { S.cart = { lines: [], client: null, ws: false }; saveCart(); L.close(); cartbar(); title('Vender', 'Busca o escanea'); } });
    $('#caja', L.ft).addEventListener('click', aCaja);
    $('#cob', L.ft).addEventListener('click', cobrar);
    $('#cob', L.ft).textContent = `Cobrar ${money(cartTotal())}`;
  };
  paint();
}
const cartLines = () => S.cart.lines.map((l) => ({ id: l.id, qty: l.qty, ws: S.cart.ws, price: l.pz }));
function vaciar() { S.cart = { lines: [], client: null, ws: false }; saveCart(); cartbar(); }
// src: el ticket vino de una cotización o pedido (modulos.js) y al cobrarlo queda facturado o entregado.

async function aCaja() {
  const def = S.cart.client ? S.cart.client.name.split(' ').slice(0, 2).join(' ') : `📱 ${S.me.user.name.split(' ')[0]}`;
  const name = await dialog({ title: 'Mandar a la caja', text: 'El pedido queda abierto en la PC para que el cajero lo cobre. ¿Con qué nombre?', input: { value: def }, ok: 'Mandar' });
  if (name === null) return;
  try {
    const r = await api('a_caja', { lines: cartLines(), client_id: S.cart.client ? S.cart.client.id : '', name: name.trim() || def });
    vaciar(); await back(LAYERS.length); vib(40);
    toast(`Listo: «${r.name}» está en la caja por ${money(r.total)}.`, 'ok', 3500);
    if (S.tab === 'vender') go('vender');
  } catch (e) { fail(e); }
}

function elegirCliente(cb, soloCredito) {
  const L = sheet({ title: 'Elegir cliente', body: `<input id="cq" type="search" placeholder="Nombre, RNC o teléfono" style="margin-bottom:12px"><div id="cl"></div>`, full: true });
  const q = $('#cq', L.bd), out = $('#cl', L.bd);
  let t = 0;
  const load = async () => {
    let r;
    try { r = await api('clientes', { q: q.value }); } catch (e) { return fail(e); }
    out.innerHTML = `<div class="list">${soloCredito ? '' : '<button class="it" data-c=""><div class="av">—</div><div class="grow"><div class="tt">Público en general</div><div class="ss">Sin cliente</div></div></button>'}
      ${r.items.map((c) => `<button class="it" data-c="${esc(c.id)}"><div class="av">${esc(initials(c.name))}</div><div class="grow"><div class="tt ell">${esc(c.name)}</div>
        <div class="ss">${esc(c.rnc || c.phone || '')}${c.limit ? ' · límite ' + money(c.limit) : ''}</div></div>
        <div class="rr">${c.bal > 0 ? `<div class="b amber num">${money(c.bal)}</div><div class="ss">debe</div>` : ''}</div></button>`).join('')}</div>`;
    const by = Object.fromEntries(r.items.map((c) => [c.id, c]));
    $$('[data-c]', out).forEach((b) => b.addEventListener('click', async () => { await L.close(); cb(b.dataset.c ? by[b.dataset.c] : null); }));
  };
  q.addEventListener('input', () => { clearTimeout(t); t = setTimeout(load, 220); });
  load();
}

async function cobrar() {
  let tt;
  try { tt = await api('totales', { lines: cartLines(), src: S.cart.src || '' }); } catch (e) { return fail(e); }
  const T = tt.T;
  tt.lines.forEach((x, i) => { const l = S.cart.lines[i]; if (l && l.pz != null && Math.abs(x.price - l.pz) > .005) { l.pz = x.price; toast('Un precio quedaba por debajo del costo: subió al costo.', '', 3500); } });
  saveCart();
  const st = { pm: 'Efectivo', client: S.cart.client, ent: false, print: false, force: false, muid: LOCAL.uuid() }; // muid: el mismo cobro nunca entra dos veces
  const ecfs = S.me.ecf.map((e) => `<option value="${e.k}">${esc(e.t)}</option>`).join('');
  const L = sheet({ title: 'Cobrar', full: true, body: `
    <div class="tot" style="padding-top:0"><span class="mu">Total a cobrar</span><b class="num" style="font-size:32px">${money(T)}</b></div>
    <div class="pms">${['Efectivo', 'Tarjeta', 'Transferencia', 'Crédito', 'Mixto'].map((m) => `<button class="pm" data-pm="${m}"><span class="e">${PME[m]}</span>${m === 'Transferencia' ? 'Transfer.' : m}</button>`).join('')}</div>
    <div id="pmx"></div>
    <div class="field"><span>Cliente</span><button class="pick" id="cli2">${icon('user', 20)}<span class="grow ell" id="cln"></span><span class="mu">Cambiar ›</span></button><div class="sm mu" id="cinfo"></div></div>
    <div class="field"><span>Comprobante</span><select id="ecf">${ecfs}</select></div>
    <div class="field hide" id="rncf"><span>RNC o cédula del cliente</span><input id="rnc" inputmode="numeric" placeholder="9 u 11 dígitos"></div>
    <label class="toggle"><input type="checkbox" id="ent"><span class="sw"></span><span class="grow">Queda mercancía por entregar<span class="sm mu" style="display:block">Se lleva una parte ahora o se le lleva después</span></span></label>
    <div id="entx" class="hide"></div>
    ${S.me.printer ? '<label class="toggle"><input type="checkbox" id="prt"><span class="sw"></span><span class="grow">Imprimir el ticket en la caja</span></label>' : ''}`,
  foot: `<button class="btn main" id="ok">Cobrar ${money(T)}</button>` });
  const B = L.bd;
  const pmx = $('#pmx', B);
  const paintCli = () => {
    $('#cln', B).textContent = st.client ? st.client.name : 'Público en general';
    $('#cinfo', B).innerHTML = st.client ? `Saldo ${money(st.client.bal)}${st.client.limit ? ` · Límite ${money(st.client.limit)} · Disponible ${money(st.client.limit - st.client.bal)}` : ''}` : '';
    if (st.client && st.client.rnc && !$('#rnc', B).value) $('#rnc', B).value = st.client.rnc;
    if (st.client && String(st.client.rnc || '').replace(/\D/g, '').length === 9 && $('#ecf', B).value === '32') { $('#ecf', B).value = '31'; paintEcf(); }
  };
  const paintEcf = () => $('#rncf', B).classList.toggle('hide', !['31', '44', '45'].includes($('#ecf', B).value));
  const check = () => {
    const ok = $('#ok', L.ft);
    let msg = '';
    if (st.pm === 'Efectivo') {
      const p = num($('#paid', B).value) || 0;
      const ch = r2(p - T);
      const box = $('#chg', B);
      box.className = 'change' + (p && ch < 0 ? ' bad' : '');
      box.innerHTML = !p ? '<span>Escribe con cuánto paga (o «Exacto»)</span><b></b>' : ch < 0 ? `<span>Falta</span><b class="num">${money(-ch)}</b>` : `<span>Cambio</span><b class="num">${money(ch)}</b>`;
      if (p && ch < -.004) msg = 'Falta dinero';
    } else if (st.pm === 'Mixto') {
      const a = Object.fromEntries($$('[data-mx]', B).map((i) => [i.dataset.mx, num(i.value)]));
      const otros = r2((a.Tarjeta || 0) + (a.Transferencia || 0) + (a['Crédito'] || 0)), ef = a.Efectivo || 0;
      const box = $('#chg', B);
      const falta = r2(T - otros - ef);
      box.className = 'change' + (falta > .004 || otros > T + .004 ? ' bad' : '');
      box.innerHTML = otros > T + .004 ? '<span>Tarjeta, transferencia y crédito no pueden pasar del total</span><b></b>' :
        falta > .004 ? `<span>Falta</span><b class="num">${money(falta)}</b>` : `<span>${falta < -.004 ? 'Cambio' : 'Completo ✓'}</span><b class="num">${falta < -.004 ? money(-falta) : ''}</b>`;
      if (falta > .004 || otros > T + .004) msg = 'x';
      if ((a['Crédito'] || 0) > 0 && !st.client) msg = 'x';
    } else if (st.pm === 'Crédito' && !st.client) msg = 'x';
    ok.disabled = !!msg;
  };
  const paintPm = () => {
    $$('[data-pm]', B).forEach((b) => b.classList.toggle('on', b.dataset.pm === st.pm));
    const rounds = [...new Set([Math.ceil(T / 100) * 100, Math.ceil(T / 500) * 500, Math.ceil(T / 1000) * 1000, Math.ceil(T / 2000) * 2000])].filter((x) => x > T).slice(0, 3);
    if (st.pm === 'Efectivo') {
      pmx.innerHTML = `<div class="field"><span>Paga con</span><input class="big-in num" id="paid" type="number" step="any" inputmode="decimal" placeholder="${NF.format(T)}"></div>
        <div class="quick"><button data-v="${T}">Exacto</button>${rounds.map((x) => `<button data-v="${x}">${NF.format(x).replace('.00', '')}</button>`).join('')}</div><div class="change" id="chg"></div>`;
      $$('.quick [data-v]', pmx).forEach((b) => b.addEventListener('click', () => { $('#paid', B).value = b.dataset.v; vib(10); check(); }));
      $('#paid', B).addEventListener('input', check);
    } else if (st.pm === 'Crédito') {
      pmx.innerHTML = `<div class="field"><span>Abono inicial (opcional)</span><input class="num" id="ab" type="number" step="any" inputmode="decimal" placeholder="0.00"></div>
        ${st.client ? '' : '<div class="change bad"><span>Para vender a crédito elige el cliente</span><b></b></div>'}`;
    } else if (st.pm === 'Mixto') {
      pmx.innerHTML = ['Efectivo', 'Tarjeta', 'Transferencia', 'Crédito'].map((m) => `<div class="field"><span>${PME[m]} ${m}</span>
        <div class="row"><input class="num grow" data-mx="${m}" type="number" step="any" inputmode="decimal" placeholder="0.00"><button class="btn sm" data-rest="${m}">Resto</button></div></div>`).join('') + '<div class="change" id="chg"></div>';
      $$('[data-mx]', pmx).forEach((i) => i.addEventListener('input', check));
      $$('[data-rest]', pmx).forEach((b) => b.addEventListener('click', () => {
        const others = $$('[data-mx]', pmx).filter((i) => i.dataset.mx !== b.dataset.rest).reduce((a, i) => a + num(i.value), 0);
        $(`[data-mx="${b.dataset.rest}"]`, pmx).value = Math.max(0, r2(T - others)) || ''; check();
      }));
    } else pmx.innerHTML = '';
    check();
  };
  const paintEnt = () => {
    const box = $('#entx', B);
    box.classList.toggle('hide', !st.ent);
    if (!st.ent) return;
    box.innerHTML = `<div class="card" style="background:#f7f9fc;box-shadow:none"><div class="sm mu" style="margin-bottom:8px">¿Cuánto se lleva <b>ahora</b>? Lo demás queda pendiente y sale en el comprobante de entrega.</div>
      ${S.cart.lines.map((l, i) => `<div class="row between" style="padding:6px 0"><div class="grow"><div class="b ell">${esc(l.name)}</div><div class="sm mu">Compró ${qf(l.qty)} ${esc(l.unit)}</div></div>
        <div class="step"><button data-tm="${i}">−</button><input data-tk="${i}" type="number" step="any" inputmode="decimal" value="0"><button data-tp="${i}">+</button></div></div>`).join('')}
      <div class="field"><span>Dirección o lugar de entrega</span><input id="addr" placeholder="Opcional"></div>
      <div class="field"><span>Fecha de entrega</span><input id="d2" type="date" value="${today()}"></div>
      <div class="field"><span>Nota</span><input id="enote" placeholder="Ej.: llamar antes"></div></div>`;
    const clamp = (i, v) => { const q = S.cart.lines[i].qty; $(`[data-tk="${i}"]`, box).value = Math.min(q, Math.max(0, Math.round(v * 1000) / 1000)); };
    $$('[data-tm]', box).forEach((b) => b.addEventListener('click', () => clamp(+b.dataset.tm, num($(`[data-tk="${b.dataset.tm}"]`, box).value) - 1)));
    $$('[data-tp]', box).forEach((b) => b.addEventListener('click', () => clamp(+b.dataset.tp, num($(`[data-tk="${b.dataset.tp}"]`, box).value) + 1)));
    $$('[data-tk]', box).forEach((i) => i.addEventListener('change', () => clamp(+i.dataset.tk, num(i.value))));
  };
  $$('[data-pm]', B).forEach((b) => b.addEventListener('click', () => { st.pm = b.dataset.pm; vib(10); paintPm(); }));
  $('#cli2', B).addEventListener('click', () => elegirCliente((c) => { st.client = c; S.cart.client = c; saveCart(); paintCli(); paintPm(); }));
  $('#ecf', B).addEventListener('change', paintEcf);
  $('#ent', B).addEventListener('change', (e) => { st.ent = e.target.checked; paintEnt(); });
  paintCli(); paintEcf(); paintPm();
  $('#ok', L.ft).addEventListener('click', async () => {
    const ok = $('#ok', L.ft);
    const pay = { pm: st.pm, client_id: st.client ? st.client.id : '', ecf: +$('#ecf', B).value, rnc: $('#rnc', B).value };
    if (st.pm === 'Efectivo') pay.paid = num($('#paid', B).value) || T;
    if (st.pm === 'Crédito') pay.ab = num($('#ab', B).value);
    if (st.pm === 'Mixto') pay.pays = Object.fromEntries($$('[data-mx]', B).map((i) => [i.dataset.mx, num(i.value)]));
    const body = { lines: cartLines(), pay, print: !!($('#prt', B) && $('#prt', B).checked), force: st.force, muid: st.muid, src: S.cart.src || '' };
    if (st.ent) body.ent = { taken: $$('[data-tk]', B).map((i) => num(i.value)), addr: $('#addr', B).value, date2: $('#d2', B).value, note: $('#enote', B).value };
    ok.disabled = true; ok.innerHTML = '<div class="spin" style="width:22px;height:22px;border-color:rgba(255,255,255,.35);border-top-color:#fff"></div>';
    try {
      const r = await api('vender', body);
      vaciar(); beep(); vib([30, 50, 60]);
      await back(LAYERS.length);
      exito(r);
      if (S.tab === 'vender') go('vender');
    } catch (e) {
      ok.disabled = false; ok.textContent = `Cobrar ${money(T)}`;
      if (e.status === 409 && e.data.confirm) {
        if (await dialog({ title: 'Pasa del límite de crédito', text: esc(e.message) + '<br><br>¿Vender de todos modos?', ok: 'Sí, vender' })) { st.force = true; ok.click(); }
        return;
      }
      fail(e);
    }
  });
}

function exito(r) {
  const s = r.sale;
  const L = sheet({ title: 'Venta cobrada', full: true, body: `
    <div style="text-align:center"><div class="ok-anim"><svg viewBox="0 0 24 24"><path d="M5 12.5 10 17 19 7"/></svg></div>
    <div class="mu">Ticket ${esc(s.no)}${s.client ? ' · ' + esc(s.client) : ''}</div><div class="b num" style="font-size:30px;margin:4px 0">${money(s.total)}</div>
    <div class="mu sm">${esc(s.pm)}</div></div>
    ${r.change > 0 ? `<div class="bigchange">Cambio para el cliente<b class="num">${money(r.change)}</b></div>` : ''}
    ${r.pend ? '<div class="change" style="background:var(--orange-l);color:var(--amber)"><span>🚚 Queda mercancía por entregar</span><b></b></div>' : ''}
    ${r.printed ? `<p class="mu sm" style="text-align:center">${esc(r.printed)}</p>` : ''}
    ${r.local ? '<p class="mu sm" style="text-align:center">📴 Guardada en el celular: se manda sola a la PC cuando haya conexión.</p>' : ''}
    <div class="btns" style="margin-top:16px">
      <button class="btn main" id="pdf">${icon('share', 20)} Compartir ticket${r.local ? '' : ' (PDF)'}</button>
      <button class="btn wa" id="wa">${icon('wa', 20)} Mandar por WhatsApp</button>
      ${S.me.printer && !r.printed ? `<button class="btn" id="pr">${icon('print', 20)} Imprimir en la caja</button>` : ''}
    </div>`, foot: '<button class="btn lime" id="nv">Nueva venta</button>' });
  $('#pdf', L.bd).addEventListener('click', (e) => (r.local ? compartirTexto(r.wa, s.no) : compartirPDF(s, e.currentTarget)));
  $('#wa', L.bd).addEventListener('click', () => window.open(r.wa.url, '_blank'));
  const pr = $('#pr', L.bd);
  if (pr) pr.addEventListener('click', async () => { try { const x = await api('imprimir', { id: s.id }); toast(x.msg, 'ok'); } catch (e) { fail(e); } });
  $('#nv', L.ft).addEventListener('click', async () => { await L.close(); if (S.tab !== 'vender' && can('ventas')) go('vender'); });
}

async function compartirPDF(s, btn) {
  const old = btn ? btn.innerHTML : '';
  if (btn) { btn.disabled = true; btn.innerHTML = '<div class="spin" style="width:22px;height:22px;border-color:rgba(255,255,255,.35);border-top-color:#fff"></div>'; }
  try {
    const blob = await api('ticket_pdf', { id: s.id });
    const f = new File([blob], `${s.no}.pdf`, { type: 'application/pdf' });
    if (navigator.canShare && navigator.canShare({ files: [f] })) {
      try { await navigator.share({ files: [f], title: `Ticket ${s.no}` }); return; } catch (x) { if (x.name === 'AbortError') return; }
    }
    // sin «Compartir» (o no se pudo): se descarga
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = f.name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast('PDF descargado.', 'ok');
  } catch (e) { fail(e); } finally { if (btn) { btn.disabled = false; btn.innerHTML = old; } }
}

async function verVenta(id) {
  let r;
  try { r = (await api('venta', { id })).item; } catch (e) { return fail(e); }
  const L = sheet({ title: `Venta ${r.no}`, sub: `${dmy(r.date)} · ${hm(r.ts)} · ${esc(r.cajero)}`, body: `
    ${r.status === 'cancelada' ? '<div class="change bad"><span>Venta cancelada</span><b></b></div>' : ''}
    <div class="list" style="box-shadow:none;border:1px solid var(--line)">${r.lines.map((l) => `<div class="it"><div class="grow"><div class="tt">${esc(l.name)}</div>
      <div class="ss">${qf(l.qty)} ${esc(l.unit)} × ${money(l.price)}${l.pend > 0 ? ` · <span class="amber">🚚 faltan ${qf(l.pend)}</span>` : ''}</div></div><div class="rr b num">${money(l.amt)}</div></div>`).join('')}</div>
    ${r.desc ? `<div class="row between sm"><span class="mu">Descuentos</span><span class="num">−${money(r.desc)}</span></div>` : ''}
    <div class="row between sm"><span class="mu">ITBIS</span><span class="num">${money(r.tax)}</span></div>
    <div class="tot"><span class="mu">Total</span><b class="num">${money(r.total)}</b></div>
    <div class="row between sm"><span class="mu">Pago</span><span>${esc(r.pm)}</span></div>
    ${r.change ? `<div class="row between sm"><span class="mu">Cambio</span><span class="num">${money(r.change)}</span></div>` : ''}
    <div class="row between sm"><span class="mu">Cliente</span><span>${esc(r.client || 'Público en general')}</span></div>
    <div class="row between sm"><span class="mu">Comprobante</span><span>${esc(r.ecf)}${r.rnc ? ' · ' + esc(r.rnc) : ''}</span></div>`,
  foot: `<div class="btns two"><button class="btn" id="pdf">${icon('share', 20)} PDF</button><button class="btn wa" id="wa">${icon('wa', 20)} WhatsApp</button></div>
    ${S.me.printer ? `<button class="btn sm" id="pr" style="width:100%;margin-top:10px">${icon('print', 18)} Imprimir copia en la caja</button>` : ''}
    ${S.mode === 'pc' && canAny('devolucion', 'cancelar') && !r.dev && r.status !== 'cancelada' ? `<button class="btn sm" id="dev" style="width:100%;margin-top:10px">${icon('undo', 18)} Devolución o cancelación</button>` : ''}` });
  const dv = $('#dev', L.ft);
  if (dv) dv.addEventListener('click', async () => { await L.close(); devolucion(id); });
  $('#pdf', L.ft).addEventListener('click', (e) => (S.mode === 'local' ? compartirTexto(r.wa, r.no) : compartirPDF(r, e.currentTarget)));
  $('#wa', L.ft).addEventListener('click', () => window.open(r.wa.url, '_blank'));
  const pr = $('#pr', L.ft);
  if (pr) pr.addEventListener('click', async () => { try { toast((await api('imprimir', { id })).msg, 'ok'); } catch (e) { fail(e); } });
}

// ---------- PRECIOS ----------
async function vPrecios(v) {
  title('Precios y existencias', 'Busca o escanea un producto');
  v.innerHTML = '<div id="res"></div>';
  const res = $('#res', v);
  const load = async (q, enter) => {
    if (!q) { res.innerHTML = `<div class="empty"><span class="big">🏷️</span>Escribe el nombre o el código,<br>o pulsa el botón azul para escanear.</div>`; return; }
    res.innerHTML = skel(3).replace(/height:140px/, 'height:64px');
    let r;
    try { r = await api('buscar', { q }); } catch (e) { fail(e); return; }
    if (enter && r.exact && r.items[0]) return verProducto(r.items[0].id);
    res.innerHTML = (r.fixed ? `<div class="fixed">Mostrando resultados de «<b>${esc(r.fixed)}</b>»</div>` : '') +
      (r.items.length ? `<div class="list">${r.items.map(prodRow).join('')}</div>` : `<div class="empty"><span class="big">🔍</span>No encontré «${esc(q)}».</div>`);
    wireProds(res, r.items);
  };
  searchBar(v, 'Nombre o código del producto…', load, () => scanner({ title: 'Escanea para ver el precio', onCode: async (code) => {
    const r = await api('buscar', { q: code });
    if (r.exact && r.items[0]) return { ok: true, close: true, after: () => verProducto(r.items[0].id) };
    return { ok: false, text: `No hay ningún producto con el código ${code}` };
  } }));
  load('');
}

async function verProducto(id) {
  let p;
  try { p = (await api('producto', { id })).item; } catch (e) { return fail(e); }
  const disp = p.inv ? r2(p.stock - p.pend) : null;
  const L = sheet({ title: p.name, sub: `${p.code ? esc(p.code) + ' · ' : ''}${esc(p.dept)}`, body: `
    <div class="pbig"><div class="p num">${money(p.price)}</div><div class="w">${p.wprice > 0 ? 'Por mayor ' + money(p.wprice) + ' · ' : ''}por ${esc(p.unit_name || p.unit)}</div></div>
    <div class="kv">
      <div><div class="t">Existencia</div><div class="v ${!p.inv ? '' : p.stock <= 0 ? 'red' : p.low ? 'amber' : 'green'}">${p.inv ? qf(p.stock) + ' ' + esc(p.unit) : '—'}</div></div>
      <div><div class="t">Mínimo</div><div class="v">${p.inv ? qf(p.min) : '—'}</div></div>
      ${p.pend ? `<div><div class="t">🚚 Apartado (por entregar)</div><div class="v amber">${qf(p.pend)}</div></div><div><div class="t">Disponible</div><div class="v">${qf(disp)}</div></div>` : ''}
      <div><div class="t">Vendido (30 días)</div><div class="v">${qf(p.sold30)}</div></div>
      ${p.cost != null ? `<div><div class="t">Costo · margen</div><div class="v">${money(p.cost)}<span class="sm mu"> · ${p.margin}%</span></div></div>` : `<div><div class="t">ITBIS</div><div class="v">${p.tax === 'E' ? 'Exento' : p.tax + '%'}</div></div>`}
    </div>
    ${S.mode === 'pc' && ((can('inventario') && p.inv) || can('productos')) ? `<div class="row" style="gap:8px;flex-wrap:wrap;margin:10px 0">${can('inventario') && p.inv ? `<button class="btn sm" id="ima">${icon('down', 18)} Agregar mercancía</button><button class="btn sm" id="iaj">${icon('edit', 18)} Ajustar</button>` : ''}
      ${can('productos') ? `<button class="btn sm" id="iet">${icon('tag', 18)} Etiqueta</button>` : ''}</div>` : ''}
    ${p.moves.length ? `<div class="sec">Últimos movimientos</div><div class="moves">${p.moves.map((m) => `<div class="it"><div class="grow"><div class="tt sm">${esc(m.kind)} ${m.ref ? '· ' + esc(m.ref) : ''}</div>
      <div class="ss">${new Date(m.ts).toLocaleString('es-DO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</div></div>
      <div class="rr"><div class="b num ${m.qty < 0 ? 'red' : 'green'}">${m.qty > 0 ? '+' : ''}${qf(m.qty)}</div><div class="ss">queda ${qf(m.after)}</div></div></div>`).join('')}</div>` : ''}`,
  foot: `<div class="btns ${can('ventas') && can('inventario') && p.inv ? 'two' : ''}" style="grid-template-columns:auto 1fr">
    ${can('inventario') && p.inv ? '<button class="btn" id="cnt">📋 Contar</button>' : ''}
    ${can('ventas') ? `<button class="btn main" id="add">${icon('cart', 20)} Agregar al ticket</button>` : ''}</div>
    ${can('productos') && S.mode === 'pc' ? `<button class="btn sm" id="edp" style="width:100%;margin-top:10px">${icon('edit', 18)} Modificar el producto</button>` : ''}` });
  const re = async () => { await L.close(); verProducto(p.id); };
  [['#ima', () => invAgregar(p.id, re)], ['#iaj', () => invAjustar(p.id, re)], ['#iet', () => verEtiquetas(p)]].forEach(([s, fn]) => { const b = $(s, L.bd); if (b) b.addEventListener('click', fn); });
  const edp = $('#edp', L.ft);
  if (edp) edp.addEventListener('click', async () => { await L.close(); editarProducto(p.id, () => verProducto(p.id)); });
  const add = $('#add', L.ft);
  if (add) add.addEventListener('click', async () => {
    let q = 1;
    if (p.granel) { const v = await dialog({ title: p.name, text: `¿Cuánto? (${esc(p.unit)})`, input: { type: 'number', value: 1 }, ok: 'Agregar' }); if (v === null || num(v) <= 0) return; q = num(v); }
    addToCart(p, q); await L.close();
  });
  const cnt = $('#cnt', L.ft);
  if (cnt) cnt.addEventListener('click', async () => {
    const v = await dialog({ title: 'Conteo físico', text: `¿Cuántos <b>${esc(p.unit)}</b> hay de verdad? La existencia queda en lo que cuentes (ahora dice ${qf(p.stock)}).`, input: { type: 'number', value: '' , ph: qf(p.stock) }, ok: 'Guardar conteo' });
    if (v === null || v === '') return;
    try { const r = await api('contar', { id: p.id, qty: num(v) }); toast(r.diff ? `Existencia: ${qf(r.stock)} (${r.diff > 0 ? '+' : ''}${qf(r.diff)})` : 'Cuadra: no hubo cambio.', 'ok'); await L.close(); verProducto(p.id); } catch (e) { fail(e); }
  });
}

// ---------- ALMACÉN ----------
async function vAlmacen(v) {
  title('Almacén');
  const segs = [['ent', '🚚 Por entregar', can('entregas')], ['oc', '📥 Recibir', can('ordenes')], ['bajos', '⚠️ Bajos', canAny('inventario', 'productos', 'ordenes')]].filter((x) => x[2]);
  let cur = segs.find((x) => x[0] === S.sub.almacen) ? S.sub.almacen : segs[0][0];
  v.innerHTML = `<div class="seg">${segs.map(([k, t]) => `<button data-s="${k}">${t}</button>`).join('')}</div><div id="ax"></div>`;
  const ax = $('#ax', v);
  const show = (k) => { cur = k; S.sub.almacen = k; $$('.seg [data-s]', v).forEach((b) => b.classList.toggle('on', b.dataset.s === k)); ax.innerHTML = skel(3).replace(/height:140px/, 'height:90px'); ({ ent: aEntregas, oc: aOrdenes, bajos: aBajos })[k](ax); };
  $$('.seg [data-s]', v).forEach((b) => b.addEventListener('click', () => { vib(10); show(b.dataset.s); }));
  show(cur);
}
async function aEntregas(ax, modo = 'venta') {
  let r;
  try { r = await api('entregas', { cual: 'pend' }); } catch (e) { return fail(e); }
  ax.innerHTML = `<div class="seg" style="background:transparent;padding:0;margin-bottom:8px"><button data-m="venta" class="${modo === 'venta' ? 'on' : ''}">Por venta (${r.items.length})</button>
    <button data-m="prod" class="${modo === 'prod' ? 'on' : ''}">Por producto (${r.productos.length})</button></div>` + (modo === 'prod' ?
    (r.productos.length ? `<div class="list">${r.productos.map((x) => `<div class="it"><div class="grow"><div class="tt">${esc(x.name)}</div><div class="ss">${x.n} venta(s) · hay ${x.stock == null ? '—' : qf(x.stock)}</div></div>
      <div class="rr"><div class="pr num amber">${qf(x.qty)}</div><div class="ss">${esc(x.unit)} apartados</div></div></div>`).join('')}</div>` : '<div class="empty"><span class="big">✅</span>No hay mercancía por entregar.</div>') :
    (r.items.length ? r.items.map((s) => `<button class="card it" data-e="${esc(s.id)}" style="display:block;border:0">
      <div class="row between"><b>${esc(s.client)}</b><span class="badge ${EST[s.estado] || ''}">${esc(s.estado)}</span></div>
      <div class="ss" style="margin:4px 0 8px">${esc(s.no)} · entregar el ${dmy(s.date2)}${s.addr ? ' · 📍 ' + esc(s.addr) : ''}</div>
      ${s.lines.map((l) => `<div class="row between sm"><span class="ell grow">${esc(l.name)}</span><b class="num">${qf(l.pend)} ${esc(l.unit)}</b></div>`).join('')}</button>`).join('') :
      '<div class="empty"><span class="big">✅</span>No hay mercancía por entregar.</div>'));
  $$('[data-m]', ax).forEach((b) => b.addEventListener('click', () => aEntregas(ax, b.dataset.m)));
  const by = Object.fromEntries(r.items.map((s) => [s.id, s]));
  $$('[data-e]', ax).forEach((b) => b.addEventListener('click', () => entregar(by[b.dataset.e], () => aEntregas(ax, modo))));
}
function entregar(s, done) {
  const L = sheet({ title: `Entregar · ${s.no}`, sub: esc(s.client), full: true, body: `
    ${s.phone ? `<a class="pick" href="tel:${esc(s.phone)}" style="text-decoration:none;margin-bottom:10px">${icon('phone', 20)}<span class="grow">${esc(s.phone)}</span><span class="mu">Llamar ›</span></a>` : ''}
    ${s.addr ? `<p class="sm"><b>📍 Dónde:</b> ${esc(s.addr)}</p>` : ''}${s.note ? `<p class="sm"><b>Nota:</b> ${esc(s.note)}</p>` : ''}
    <div class="sec">¿Qué se entrega ahora?</div>
    ${s.lines.map((l) => `<div class="row between" style="padding:8px 0;border-bottom:1px solid var(--line)"><div class="grow"><div class="b">${esc(l.name)}</div><div class="sm mu">Faltan ${qf(l.pend)} ${esc(l.unit)}</div></div>
      <div class="step"><button data-dm="${l.i}">−</button><input data-dq="${l.i}" data-max="${l.pend}" type="number" step="any" inputmode="decimal" value="${l.pend}"><button data-dp="${l.i}">+</button></div></div>`).join('')}
    <div class="field"><span>Nota del conduce</span><input id="dn" placeholder="Ej.: recibió Pedro"></div>
    ${S.me.printer ? '<label class="toggle"><input type="checkbox" id="dpr"><span class="sw"></span><span class="grow">Imprimir el conduce en la caja</span></label>' : ''}
    ${s.deliv.length ? `<div class="sec">Entregas anteriores</div>${s.deliv.map((d) => `<div class="sm mu">${esc(d.no)} · ${dmy(d.date)} · ${esc(d.by)}</div>`).join('')}` : ''}`,
  foot: `<button class="btn main" id="ok">${icon('truck', 20)} Registrar entrega</button>` });
  const B = L.bd;
  const clamp = (i, v) => { const el = $(`[data-dq="${i}"]`, B); el.value = Math.min(num(el.dataset.max), Math.max(0, Math.round(v * 1000) / 1000)); };
  $$('[data-dm]', B).forEach((b) => b.addEventListener('click', () => clamp(b.dataset.dm, num($(`[data-dq="${b.dataset.dm}"]`, B).value) - 1)));
  $$('[data-dp]', B).forEach((b) => b.addEventListener('click', () => clamp(b.dataset.dp, num($(`[data-dq="${b.dataset.dp}"]`, B).value) + 1)));
  $$('[data-dq]', B).forEach((i) => i.addEventListener('change', () => clamp(i.dataset.dq, num(i.value))));
  $('#ok', L.ft).addEventListener('click', async (e) => {
    const qtys = Object.fromEntries($$('[data-dq]', B).map((i) => [i.dataset.dq, num(i.value)]));
    e.currentTarget.disabled = true;
    try {
      const r = await api('entregar', { id: s.id, qtys, note: $('#dn', B).value, print: !!($('#dpr', B) && $('#dpr', B).checked) });
      vib([30, 50, 60]); beep();
      toast(`Conduce ${r.no} registrado · ${r.estado}${r.printed ? ' · ' + r.printed : ''}`, 'ok', 3800);
      await L.close(); done();
    } catch (err) { e.currentTarget.disabled = false; fail(err); }
  });
}
async function aOrdenes(ax) {
  let r;
  try { r = await api('ordenes'); } catch (e) { return fail(e); }
  ax.innerHTML = r.items.length ? r.items.map((o) => `<button class="card it" data-o="${esc(o.id)}" style="display:block;border:0">
    <div class="row between"><b>${esc(o.party)}</b><b class="num">${money(o.total)}</b></div>
    <div class="ss" style="margin-top:4px">${esc(o.no)} · ${o.lines.length} producto(s) · llega el ${dmy(o.date2)}</div></button>`).join('') :
    '<div class="empty"><span class="big">📭</span>No hay órdenes de compra enviadas esperando mercancía.</div>';
  // la orden se abre en su ficha (modulos.js): ahí se recibe, con la factura por pagar si se quiere
  $$('[data-o]', ax).forEach((b) => b.addEventListener('click', () => verDoc(b.dataset.o, () => aOrdenes(ax))));
}
async function aBajos(ax) {
  let r;
  try { r = await api('bajos'); } catch (e) { return fail(e); }
  ax.innerHTML = r.items.length ? `<div class="list">${r.items.map((p) => `<button class="it" data-b="${esc(p.id)}"><div class="grow"><div class="tt">${esc(p.name)}</div>
    <div class="ss">Mínimo ${qf(p.min)} ${esc(p.unit)}${p.pend ? ' · 🚚 ' + qf(p.pend) + ' apartados' : ''}</div></div><div class="rr">${stockBadge(p)}</div></button>`).join('')}</div>` :
    '<div class="empty"><span class="big">👍</span>Ningún producto está en el mínimo.</div>';
  $$('[data-b]', ax).forEach((b) => b.addEventListener('click', () => verProducto(b.dataset.b)));
}

// ---------- MÁS ----------
function vMas(v) {
  title('Más');
  const u = S.me.user;
  v.innerHTML = `<div class="card user-card"><div class="av">${esc(initials(u.name))}</div><div class="grow"><b style="font-size:17px">${esc(u.name)}</b>
      <div class="mu sm">${esc(u.role)} · ${esc(S.me.empresa.name)}</div></div></div>
    <div class="list">
      ${canAny('reportes', 'corte') ? `<button class="it" id="m-v"><div class="av">${icon('receipt', 20)}</div><div class="grow"><div class="tt">Ventas del día</div><div class="ss">Tickets, total y detalle</div></div>›</button>` : ''}
      ${canAny('ventas', 'clientes') ? `<button class="it" id="m-d"><div class="av">${icon('people', 20)}</div><div class="grow"><div class="tt">Clientes que deben</div><div class="ss">Saldos y recordatorio por WhatsApp</div></div>›</button>` : ''}
      <button class="it" id="m-c"><div class="av">${icon('db', 20)}</div><div class="grow"><div class="tt">Datos del celular</div><div class="ss">Trabajar sin la PC, mandar ventas, respaldos</div></div>›</button>
      <button class="it" id="m-i"><div class="av">${icon('phone', 20)}</div><div class="grow"><div class="tt">Instalar en el celular</div><div class="ss">Como una app, con su ícono</div></div>›</button>
      <button class="it" id="m-m"><div class="av">${icon('book', 20)}</div><div class="grow"><div class="tt">Manual de uso</div><div class="ss">La guía completa, también sin conexión</div></div>›</button>
      <button class="it" id="m-a"><div class="av">${icon('info', 20)}</div><div class="grow"><div class="tt">Acerca de</div><div class="ss">Limoncito PDV para celular</div></div>›</button>
    </div>
    <button class="btn danger" id="m-x">${icon('out', 20)} Cerrar sesión</button>`;
  const on = (id, fn) => { const b = $(id, v); if (b) b.addEventListener('click', fn); };
  on('#m-v', verVentasDia);
  on('#m-d', verDeudores);
  on('#m-c', datosCel);
  on('#m-i', instalar);
  on('#m-m', verManual);
  on('#m-a', acerca);
  on('#m-x', pedirSalir);
}
function verVentasDia() {
  const L = sheet({ title: 'Ventas del día', full: true, body: `<input type="date" id="vd" value="${today()}" style="margin-bottom:12px"><div id="vl"></div>` });
  const load = async () => {
    const out = $('#vl', L.bd);
    out.innerHTML = skel(3).replace(/height:140px/, 'height:64px');
    let r;
    try { r = await api('ventas', { date: $('#vd', L.bd).value }); } catch (e) { return fail(e); }
    out.innerHTML = `<div class="hero-k" style="padding:14px"><div class="lab">${dmy(r.date)}</div><div class="val num" style="font-size:28px">${money(r.total)}</div>
      <div class="chips"><span class="chip">${r.n} ticket(s)</span></div></div>
      <div class="list">${r.items.length ? r.items.map(saleRow).join('') : '<div class="empty">No hubo ventas ese día.</div>'}</div>`;
    wireSales(out);
  };
  $('#vd', L.bd).addEventListener('change', load);
  load();
}
async function verDeudores() {
  let r;
  try { r = await api('clientes', { deuda: true }); } catch (e) { return fail(e); }
  const emp = S.me.empresa;
  const L = sheet({ title: 'Clientes que deben', sub: `Total ${money(r.total)}`, full: true, body: r.items.length ? `<div class="list">${r.items.map((c) => {
    const tel = String(c.phone || '').replace(/\D/g, '');
    const n = tel.length === 10 && /^(809|829|849)/.test(tel) ? '1' + tel : tel;
    const txt = `Hola ${String(c.name).split(' ')[0]}, le saludamos de ${emp.name}.\nLe recordamos que tiene un saldo pendiente de ${money(c.bal)}.\nSi ya pagó, por favor ignore este mensaje. ¡Gracias!`;
    return `<div class="it"><div class="av">${esc(initials(c.name))}</div><div class="grow"><div class="tt ell">${esc(c.name)}</div><div class="ss">${esc(c.phone || 'sin teléfono')}${c.limit ? ' · límite ' + money(c.limit) : ''}</div></div>
      <div class="rr"><div class="pr num amber">${money(c.bal)}</div>${n ? `<a class="sm" style="color:#128c7e;font-weight:700" target="_blank" rel="noopener" href="https://wa.me/${n}?text=${encodeURIComponent(txt)}">WhatsApp ›</a>` : ''}</div></div>`;
  }).join('')}</div>` : '<div class="empty"><span class="big">🎉</span>Nadie debe.</div>' });
  return L;
}
function instalar() {
  const L = sheet({ title: 'Instalar en el celular', body: `
    ${S.install ? `<button class="btn main" id="ins" style="margin-bottom:14px">${icon('down', 20)} Instalar ahora</button>` : ''}
    <p><b>Android (Chrome):</b> menú <b>⋮</b> › <b>Instalar app</b> (o «Agregar a la pantalla principal»).</p>
    <p><b>iPhone (Safari):</b> botón <b>Compartir</b> › <b>Agregar a inicio</b>.</p>
    <p class="mu sm">Queda con el ícono de la ferretería y abre a pantalla completa. Funciona aunque no haya conexión con la PC; con Tailscale encendido se conecta sola y manda las ventas.</p>` });
  const b = $('#ins', L.bd);
  if (b) b.addEventListener('click', async () => { S.install.prompt(); await S.install.userChoice.catch(() => {}); S.install = null; L.close(); });
}

// ---------- datos del celular: copia, ventas por mandar, respaldos ----------
function datosCel() {
  const L = sheet({ title: 'Datos del celular', full: true, body: '<div id="dc"></div>' });
  const box = $('#dc', L.bd);
  const paint = async () => {
    const i = LOCAL.info(), C = LOCAL.cola(), loc = S.mode === 'local', P = LOCAL.pendientes(), X = await LOCAL.rechazados();
    box.innerHTML = `
      <div class="card" style="display:flex;gap:12px;align-items:center"><div class="av" style="width:44px;height:44px;border-radius:14px;display:grid;place-items:center;background:${loc ? 'var(--orange-l)' : 'var(--green-l)'};font-size:20px">${loc ? '📴' : '🟢'}</div>
        <div class="grow"><b>${loc ? 'Trabajando sin la PC' : 'Conectado con la PC'}</b><div class="sm mu">${loc ? 'Vendes y consultas con la copia del celular.' : 'Todo va directo a la PC.'}</div>
        <div class="sm mu ell">${PC.url ? esc(PC.url) : 'Sin dirección de la PC'}</div></div></div>
      <div class="sec">Copia de los datos en el celular</div>
      <div class="card">${i ? `<div class="row between"><span class="mu">Del</span><b>${fechaHora(i.ts)}</b></div>
        <div class="row between"><span class="mu">Vino de</span><span>${i.src === 'pc' ? 'la PC (por la red)' : 'un respaldo (.json)'}</span></div>
        <div class="row between"><span class="mu">Productos · clientes</span><span class="num">${i.productos} · ${i.clientes}</span></div>` :
        '<div class="mu">Este celular todavía no tiene copia. Conéctalo con la PC o carga un respaldo.</div>'}</div>
      <div class="sec">Ventas por mandar a la PC</div>
      ${C.length ? `<div class="list">${C.map((v) => `<div class="it"><div class="grow"><div class="tt">${esc(v.mno)} · ${esc(v.client || 'Público en general')}</div>
        <div class="ss">${fechaHora(v.ts)} · ${esc(v.user)}</div></div><div class="rr b num">${money(v.total)}</div></div>`).join('')}</div>
        <div class="tot"><span class="mu">Total</span><b class="num">${money(i.total)}</b></div>` :
        '<div class="card mu">✅ Ninguna: todo lo vendido está en la PC.</div>'}
      ${P.length ? `<div class="sec">Otros cambios por mandar a la PC</div><div class="list">${P.slice(0, 40).map((x) => `<div class="it"><div class="grow"><div class="tt sm">${esc(x.que)}</div>
        <div class="ss">${fechaHora(x.ts)}${x.user ? ' · ' + esc(x.user) : ''}</div></div></div>`).join('')}</div>${P.length > 40 ? `<p class="sm mu">Y ${P.length - 40} más.</p>` : ''}
        <p class="sm mu">Clientes, abonos, gastos y órdenes de compra hechos sin conexión. Se mandan antes que las ventas.</p>` : ''}
      ${X.length ? `<div class="sec">La PC no los aceptó</div><div class="list">${X.slice(0, 15).map((x) => `<div class="it"><div class="grow"><div class="tt sm">${esc(x.que)}</div>
        <div class="ss red">${esc(x.error)}</div><div class="ss">${fechaHora(x.ts)}</div></div></div>`).join('')}</div><p class="sm mu">Hazlos otra vez con la PC conectada si todavía hacen falta.</p>` : ''}
      <div class="btns" style="margin-top:14px">
        ${!loc ? `<button class="btn main" id="dsync">${icon('refresh', 20)} ${C.length || (i && i.colac) ? 'Mandar a la PC y actualizar' : 'Actualizar la copia'}</button>` :
          PC.url ? `<button class="btn main" id="dtry">${icon('refresh', 20)} Buscar la PC otra vez</button>` : ''}
        ${C.length || (i && i.colac) ? `<button class="btn" id="dexp">${icon('share', 20)} Exportar lo que falta por mandar (.json)</button>` : ''}
        <button class="btn" id="dres">${icon('db', 20)} Cargar un respaldo de la PC (.json)</button>
        <button class="btn" id="dpc">${icon('link', 20)} ${PC.url ? 'Cambiar la dirección de la PC' : 'Conectar con la PC'}</button>
      </div>
      <div class="field" style="margin-top:14px"><span>Nombre de este celular (sale en las ventas que manda)</span><input id="dname" value="${esc(LOCAL.devName())}"></div>
      <p class="sm mu">Sin conexión, el celular vende con su copia: baja la existencia y suma al saldo del cliente en el celular, y cada venta lleva su número (${esc('M' + LOCAL.dev())}-00001). Al volver la conexión se manda sola: la PC agrega solo lo nuevo, nunca duplica, y le da su número de ticket.
        También puedes crear y cambiar clientes, registrar abonos, ver sus cuentas y las cuentas por cobrar, registrar gastos y ver la contabilidad del mes y del año (de la última conexión), y hacer, enviar y recibir órdenes de compra: todo se manda solo al volver.
        Sin conexión no se puede: mandar a la caja, imprimir, el PDF, entregas, órdenes ni conteos.</p>`;
    const on = (id, fn) => { const b = $(id, box); if (b) b.addEventListener('click', fn); };
    on('#dsync', async (e) => { e.currentTarget.disabled = true; await sincronizar(false, true); paint(); });
    on('#dtry', async (e) => {
      e.currentTarget.disabled = true;
      if (await ping(pcBase())) { await L.close(); volverPC(); } else { toast('La PC todavía no responde.', 'err'); paint(); }
    });
    on('#dexp', () => exportarVentas());
    on('#dres', () => cargarRespaldo(() => { paint(); if (S.me) go(S.tab, true); }));
    on('#dpc', async () => { await back(LAYERS.length); vConectar(); });
    $('#dname', box).addEventListener('change', (e) => { localStorage.setItem('devName', e.target.value.trim().slice(0, 40)); });
  };
  paint();
}
async function exportarVentas() {
  const blob = LOCAL.exportar();
  const name = `Ventas del celular ${LOCAL.devName()} ${today()}.json`.replace(/[\\/:*?"<>|]/g, '');
  const f = new File([blob], name, { type: 'application/json' });
  if (navigator.canShare && navigator.canShare({ files: [f] })) {
    try { await navigator.share({ files: [f], title: 'Ventas del celular' }); return; } catch (x) { if (x.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast('Archivo descargado. Impórtalo en la PC: Configuración › Celular.', 'ok', 4500);
}
// Sin la PC no hay PDF: se comparte el ticket como texto.
async function compartirTexto(wa, no) {
  try { if (navigator.share) { await navigator.share({ title: `Ticket ${no}`, text: wa.text }); return; } } catch (x) { if (x.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(wa.text); toast('Ticket copiado: pégalo donde quieras.', 'ok'); } catch (e) { window.open(wa.url, '_blank'); }
}

// ---------- escáner con la cámara ----------
async function scanner({ title: ttl, continuous = false, onCode }) {
  if (!window.isSecureContext) return dialog({ title: 'La cámara necesita el enlace seguro', text: 'Abre la app por su enlace <b>https://</b> de GitHub. Mientras tanto, escribe el código en el buscador.', cancel: '', ok: 'Entendido' });
  if (!('BarcodeDetector' in window)) return dialog({ title: 'Este navegador no lee códigos', text: 'Usa <b>Google Chrome</b> en Android. Mientras tanto, escribe el código en el buscador.', cancel: '', ok: 'Entendido' });
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
  } catch (e) {
    return dialog({ title: 'No se pudo abrir la cámara', text: 'Dale permiso a la cámara para esta app (candado junto a la dirección › Permisos).', cancel: '', ok: 'Entendido' });
  }
  const want = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'code_93', 'itf', 'codabar', 'qr_code'];
  const sup = await BarcodeDetector.getSupportedFormats().catch(() => want);
  const det = new BarcodeDetector({ formats: want.filter((f) => sup.includes(f)) });
  const el = document.createElement('div');
  el.className = 'scan';
  el.innerHTML = `<video playsinline muted></video><div class="frame"></div>
    <div class="bar"><button id="sx" aria-label="Cerrar">${icon('x', 22)}</button><span class="t">${esc(ttl)}</span><button id="tl" class="hide" aria-label="Linterna">${icon('flash', 22)}</button></div>
    <div class="msg"><div id="sl"></div>${continuous ? '<button class="done" id="sd">Listo</button>' : '<div class="sm" style="opacity:.8">Apunta al código de barras</div>'}</div>`;
  document.body.appendChild(el);
  const video = $('video', el), frame = $('.frame', el);
  video.srcObject = stream;
  await video.play().catch(() => {});
  const track = stream.getVideoTracks()[0];
  let torch = false, alive = true, busy = false, last = '', lastT = 0;
  try { if ((track.getCapabilities() || {}).torch) $('#tl', el).classList.remove('hide'); } catch (e) { /* sin linterna */ }
  $('#tl', el).addEventListener('click', async (e) => { torch = !torch; e.currentTarget.classList.toggle('on', torch); try { await track.applyConstraints({ advanced: [{ torch }] }); } catch (x) { /* nada */ } });
  const layer = { remove() { alive = false; stream.getTracks().forEach((t) => t.stop()); el.remove(); } };
  pushLayer(layer);
  $('#sx', el).addEventListener('click', () => back(1));
  const sd = $('#sd', el);
  if (sd) sd.addEventListener('click', async () => { await back(1); if (S.cart.lines.length && S.tab === 'vender') verCarrito(); });
  const tick = async () => {
    if (!alive) return;
    if (!busy && video.readyState >= 2) {
      try {
        const codes = await det.detect(video);
        const c = codes[0] && String(codes[0].rawValue || '').trim();
        if (c && (c !== last || Date.now() - lastT > 1800)) {
          last = c; lastT = Date.now(); busy = true;
          frame.classList.add('hit'); setTimeout(() => frame.classList.remove('hit'), 300);
          let r;
          try { r = await onCode(c); } catch (e) { r = { ok: false, text: e.message }; }
          beep(r.ok); vib(r.ok ? 60 : [80, 60, 80]);
          if (r.close) { await back(1); if (r.after) r.after(); return; }
          if (r.text) $('#sl', el).innerHTML = `<div class="last">${esc(r.text)}${continuous && S.cart.lines.length ? `<div class="sm" style="opacity:.75;margin-top:4px">${S.cart.lines.length} en el ticket · ${money(cartTotal())}</div>` : ''}</div>`;
          if (!continuous && r.ok) { await back(1); return; }
          setTimeout(() => { busy = false; }, 700);
        }
      } catch (e) { /* cuadro sin código */ }
    }
    setTimeout(tick, 110);
  };
  tick();
}

const VIEWS = { inicio: vInicio, vender: vVender, precios: vPrecios, almacen: vAlmacen, mas: vMas };
// Arranca cuando ya cargaron todos los archivos (modulos.js agrega pantallas y filas al menú).
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else setTimeout(boot, 0);
