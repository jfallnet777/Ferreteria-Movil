// Limoncito PDV · base local del celular: vender y consultar SIN la PC.
//
// - BASE: copia de los datos de la PC (api 'copia', core/combinar.copia) o un respaldo .json de la PC.
// - COLA: ventas hechas sin conexión que la PC todavía no tiene. Cada una lleva `muid` (identificador único) y un
//   número del celular (M<dispositivo>-00001). La PC las agrega sin duplicar (core/combinar.agregar_ventas).
// - W: BASE con la COLA aplicada (existencias y saldos ya descontados). Con eso responde LOCAL.call(), que devuelve
//   lo mismo que la API de la PC (core/api.py) para: me, buscar, producto, clientes, totales, vender, inicio,
//   ventas, venta y bajos. Lo demás necesita la PC.
// Todo se guarda en IndexedDB del celular: nunca se sube a GitHub ni a internet.
'use strict';

const LOCAL = (() => {
  const PM = ['Efectivo', 'Tarjeta', 'Transferencia', 'Crédito'];
  const MIXTO = 'Mixto';
  const ECF = [{ k: 32, t: 'Consumo (E32)' }, { k: 31, t: 'Crédito fiscal (E31)' }, { k: 44, t: 'Régimen especial (E44)' }, { k: 45, t: 'Gubernamental (E45)' }];
  const DIAS_VENTAS = 45;
  const SOLO_PC = 'Esto necesita conexión con la PC. Sin conexión puedes vender, consultar precios y existencias, clientes y ventas.';

  // ---------- guardar en el celular (IndexedDB) ----------
  let dbp = null;
  const idb = () => dbp || (dbp = new Promise((res, rej) => {
    const r = indexedDB.open('limoncito', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  }));
  const kget = async (k) => { const d = await idb(); return new Promise((res, rej) => { const q = d.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); };
  const kset = async (k, v) => { const d = await idb(); return new Promise((res, rej) => { const t = d.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = () => res(); t.onerror = () => rej(t.error); }); };

  // ---------- números y reglas (las mismas de core/logic.py) ----------
  const n = (v) => { const x = parseFloat(String(v ?? '').replace(/,/g, '')); return isFinite(x) ? x : 0; };
  const r2 = (v) => Math.round((n(v) + 1e-9) * 100) / 100;
  const r3 = (v) => Math.round(n(v) * 1000) / 1000;
  const rate = (t) => { t = String(t ?? '18'); return t === 'E' || t === '0' ? 0 : n(t) / 100; };
  const gross = (l) => r2(n(l.qty) * n(l.price));
  const disc = (l) => {
    const v = n(l.dval);
    if (v <= 0) return 0;
    const g = gross(l), m = l.dmode || '%';
    const d = m === 'p' ? g - r2(n(l.qty) * v) : m === '%' ? g * Math.min(v, 100) / 100 : v;
    return r2(Math.min(Math.max(d, 0), g));
  };
  const amt = (l) => r2(gross(l) - disc(l));
  const finalPrice = (l) => (n(l.qty) ? r2(amt(l) / n(l.qty)) : n(l.price));
  const totals = (lines) => {
    let T = 0, sub = 0, tax = 0, dsc = 0;
    for (const l of lines) { const a = amt(l), x = a / (1 + rate(l.tax)); T += a; sub += x; tax += a - x; dsc += disc(l); }
    return { T: r2(T), sub: r2(sub), tax: r2(tax), desc: r2(dsc) };
  };
  const profit = (l) => amt(l) / (1 + rate(l.tax)) - n(l.qty) * n(l.cost) / (1 + rate(l.tax));
  const isDev = (s) => (s || {}).kind === 'dev';
  const parts = (s) => {
    if (s.pays && s.pays.length) { const o = {}; for (const p of s.pays) o[p.pm] = (o[p.pm] || 0) + n(p.amt); return o; }
    return { [s.pm || 'Efectivo']: n(s.total) };
  };
  const creditPart = (s) => parts(s)['Crédito'] || 0;
  const pmText = (s) => (s.pays && s.pays.length ? 'Mixto: ' + Object.entries(parts(s)).map(([m, v]) => `${m} ${Math.abs(v).toFixed(2)}`).join(' + ') : s.pm || '');
  const ticketNo = (s) => s.mno || `${isDev(s) ? 'D' : 'T'}-${String(Math.trunc(n(s.no))).padStart(5, '0')}`;
  const money = (v) => 'RD$ ' + n(v).toLocaleString('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const dmy = (iso) => { const [y, m, d] = String(iso || '').slice(0, 10).split('-'); return d ? `${d}/${m}/${y}` : ''; };
  const hoy = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  const diasAtras = (k) => { const d = new Date(hoy() + 'T12:00'); d.setDate(d.getDate() - k); return d.toISOString().slice(0, 10); };
  const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/["”″]/g, '').replace(/\s+/g, ' ').trim();
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 12));
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const err = (m, status = 400, data) => Object.assign(new Error(m), { status, data: data || {} });

  // ---------- datos ----------
  let BASE = null, COLA = [], W = null, UNITS = {};

  function dev() {
    let d = localStorage.getItem('dev');
    if (!d) { d = Array.from(crypto.getRandomValues(new Uint8Array(3)), (b) => '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'[b % 32]).join(''); localStorage.setItem('dev', d); }
    return d;
  }
  const devName = () => localStorage.getItem('devName') || `Celular ${dev()}`;
  function nextMno() {
    const k = n(localStorage.getItem('mseq')) + 1;
    localStorage.setItem('mseq', String(k));
    return `M${dev()}-${String(k).padStart(5, '0')}`;
  }

  // Normaliza lo que venga: la copia de la PC, un respaldo .json del programa ({app, datos}) o los datos tal cual.
  function desde(o, src) {
    if (o && o.app === 'limoncito-movil') return Object.assign(clone(o), { _src: src || 'pc', _loaded: Date.now() });
    const D = o && o.datos && typeof o.datos === 'object' ? o.datos : o;
    if (!D || !Array.isArray(D.products) || !Array.isArray(D.sales)) throw err('Ese archivo no es un respaldo de Limoncito PDV.');
    const bal = {};
    for (const s of D.sales) if (s.status !== 'cancelada' && creditPart(s)) bal[s.client_id] = (bal[s.client_id] || 0) + creditPart(s);
    for (const p of D.pays || []) bal[p.client_id] = (bal[p.client_id] || 0) - n(p.amount);
    const pop = {};
    for (const s of D.sales.slice(0, 3000)) if (s.status !== 'cancelada' && !isDev(s)) for (const l of s.lines || []) if (l.pid) pop[l.pid] = (pop[l.pid] || 0) + 1;
    const c = D.cfg || {};
    const ts = o.exportado ? Date.parse(o.exportado.replace(' ', 'T')) || Date.now() : Date.now();
    const desdeV = diasAtras(DIAS_VENTAS);
    return {
      app: 'limoncito-movil', v: 1, ts, today: hoy(), _src: src || 'archivo', _loaded: Date.now(),
      cfg: { name: c.name || 'Ferretería El Limoncito SRL', rnc: c.rnc || '', tel: c.tel || '', addr: c.addr || '', foot: c.foot || '' },
      products: D.products, clients: (D.clients || []).map((x) => ({ id: x.id, name: x.name, rnc: x.rnc, phone: x.phone, limit: x.limit })),
      users: (D.users || []).filter((u) => u.active !== false && u.pw), todos: null, units: null,
      pend: {}, ent: { n: 0, atrasadas: 0 }, oc: 0, bal, pop,
      muids: D.sales.filter((s) => s.muid).map((s) => s.muid),
      sales: D.sales.filter((s) => s.date >= desdeV),
    };
  }

  function aplicar(v) {
    const by = W._by;
    for (const l of v.doc.lines) {
      const p = by[l.pid];
      if (p && p.inv !== false) p.stock = r3(n(p.stock) - n(l.qty));
    }
    const cr = creditPart(v.doc) - (v.doc.pm === 'Crédito' ? n(v.doc.ab) : 0);
    if (cr && v.doc.client_id) W.bal[v.doc.client_id] = r2((W.bal[v.doc.client_id] || 0) + cr);
    W.sales.unshift(v.doc);
  }
  function rehacer() {
    if (!BASE) { W = null; return; }
    W = clone(BASE);
    W.bal = W.bal || {};
    W.clients = W.clients || [];
    W._by = Object.fromEntries(W.products.map((p) => [p.id, p]));
    for (const v of COLA) aplicar(v);
  }

  async function ready() {
    try {
      BASE = (await kget('base')) || null;
      COLA = (await kget('cola')) || [];
      UNITS = (await kget('units')) || {};
    } catch (e) { BASE = null; COLA = []; }
    rehacer();
  }

  // Pone una copia nueva. Las ventas de la cola que la PC ya tiene (su muid viene en la copia) salen de la cola.
  async function setBase(o, src) {
    const b = desde(o, src);
    if (b.units) { UNITS = b.units; await kset('units', UNITS); }
    const ya = new Set(b.muids || []);
    const antes = COLA.length;
    COLA = COLA.filter((v) => !ya.has(v.muid));
    BASE = b;
    await kset('base', BASE);
    await kset('cola', COLA);
    rehacer();
    return { productos: BASE.products.length, clientes: BASE.clients.length, confirmadas: antes - COLA.length };
  }
  async function quitar(muids) {
    const q = new Set(muids);
    COLA = COLA.filter((v) => !q.has(v.muid));
    await kset('cola', COLA);
    rehacer();
  }

  const info = () => (BASE ? { src: BASE._src, ts: BASE.ts, loaded: BASE._loaded, productos: BASE.products.length, clientes: (BASE.clients || []).length, cola: COLA.length,
    total: r2(COLA.reduce((a, v) => a + n(v.doc.total), 0)) } : null);
  const cola = () => COLA.map((v) => ({ muid: v.muid, mno: v.mno, ts: v.ts, total: v.doc.total, client: v.doc.rname || (cliente(v.doc.client_id) || {}).name || '', user: v.user }));
  const paraPC = () => COLA.map(({ doc, ...v }) => v); // lo que se manda: sin el documento armado (la PC lo arma otra vez)
  function exportar() {
    return new Blob([JSON.stringify({ app: 'limoncito-movil-ventas', v: 1, dev: devName(), exportado: new Date().toISOString(), ventas: paraPC() }, null, 1)],
      { type: 'application/json' });
  }

  // ---------- usuarios ----------
  const userBy = (k, v) => ((W && W.users) || []).find((u) => String(u[k] || '').toLowerCase() === String(v || '').toLowerCase());
  const hex = (buf) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
  async function checkPw(u, pw) {
    const [alg, it, salt, h] = String(u.pw || '').split('$');
    if (alg !== 'pbkdf2' || !salt || !h) return false;
    if (!(window.crypto && crypto.subtle)) throw err('Para entrar sin la PC abre la app por su enlace seguro (https).');
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(String(pw)), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new Uint8Array(salt.match(/../g).map((x) => parseInt(x, 16))), iterations: +it }, key, 256);
    return hex(bits) === h;
  }
  async function login(user, pw) {
    if (!W) throw err('Este celular todavía no tiene datos. Conéctalo una vez con la PC o carga un respaldo.', 0);
    const u = userBy('user', String(user || '').trim());
    if (!u || !(await checkPw(u, pw))) throw err('Usuario o contraseña incorrectos.', 401);
    return u.id;
  }
  const isAdmin = (u) => !u || u.role === 'Administrador';
  const TODOS = ['ventas', 'entregas', 'clientes', 'productos', 'inventario', 'ordenes', 'corte', 'reportes', 'costos', 'precio', 'descuento',
    'cancelar', 'devolucion', 'caja', 'cotizaciones', 'pedidos', 'config'];
  function perms(u) { return isAdmin(u) ? (W.todos || TODOS) : u.perms || []; }
  function me(uid) {
    const u = userBy('id', uid);
    if (!u) throw err('Tu usuario ya no está en los datos del celular. Vuelve a entrar.', 401);
    return { user: { id: u.id, name: u.name, role: u.role, login: u.user }, perms: perms(u), empresa: { name: W.cfg.name, tel: W.cfg.tel, rnc: W.cfg.rnc },
      pm: PM, ecf: ECF, today: hoy(), printer: false, local: true };
  }

  // ---------- ayudas para responder igual que la PC ----------
  const unitAbbr = (c) => ((UNITS[String(c)] || [])[0] || 'UND');
  const unitName = (c) => ((UNITS[String(c)] || [])[1] || 'Unidad');
  const cliente = (id) => (W ? W.clients.find((c) => c.id === id) : null);
  function prod(p, full, can) {
    const o = { id: p.id, code: p.code || '', name: p.name || '', dept: p.dept || '', price: n(p.price), wprice: n(p.wprice), stock: n(p.stock), min: n(p.min),
      inv: p.inv !== false, unit: unitAbbr(p.unit), granel: p.sell === 'granel', tax: String(p.tax || '18'), pend: n((W.pend || {})[p.id]) };
    if (can('costos')) { o.cost = n(p.cost); o.margin = n(p.cost) > 0 ? Math.round((n(p.price) / n(p.cost) - 1) * 1000) / 10 : 0; }
    if (full) {
      o.unit_name = unitName(p.unit);
      o.moves = [];
      const d = diasAtras(30);
      o.sold30 = r3(activas().filter((s) => s.date >= d).reduce((a, s) => a + s.lines.filter((l) => l.pid === p.id).reduce((b, l) => b + n(l.qty), 0), 0));
      o.low = o.inv && o.stock <= o.min;
    }
    return o;
  }
  const activas = () => W.sales.filter((s) => s.status !== 'cancelada');
  const pendienteEnt = (s) => (s.ent && !isDev(s) && s.status !== 'cancelada' ? s.lines.map((l, i) => r3(n(l.qty) - n((s.ent.taken || [])[i]) - (s.ent.deliv || []).reduce((a, d) => a + n((d.items || [])[i]), 0))) : null);
  function row(s) {
    const c = cliente(s.client_id) || {};
    const P = pendienteEnt(s);
    return { id: s.id, no: ticketNo(s), ts: s.ts, date: s.date, total: n(s.total), pm: pmText(s), client: s.rname || c.name || '', cajero: s.cajero || '',
      status: s.status || 'ok', dev: isDev(s), n: s.lines.length, ent: P && P.some((x) => x > 0) ? 'Pendiente' : '', local: !!s.local };
  }
  function wa(s) {
    const c = cliente(s.client_id) || {};
    const nom = c.name ? ' ' + String(c.name).split(' ')[0].toLowerCase().replace(/^./, (x) => x.toUpperCase()) : '';
    let t = `Hola${nom}, gracias por su compra.\nTicket ${ticketNo(s)} del ${dmy(s.date)}: ${money(Math.abs(n(s.total)))}\nForma de pago: ${pmText(s)}`;
    if (creditPart(s) > 0 && c.id) t += `\nSaldo de su cuenta: ${money(W.bal[c.id] || 0)}`;
    t += `\n\n${W.cfg.name}${W.cfg.tel ? '\nTel. ' + W.cfg.tel : ''}`;
    const tel = String(c.phone || '').replace(/\D/g, '');
    const ph = tel.length === 10 && /^(809|829|849)/.test(tel) ? '1' + tel : tel;
    return { phone: ph, text: t, url: `https://wa.me/${ph}?text=${encodeURIComponent(t)}` };
  }
  function lineas(items, can) {
    const out = [];
    for (const it of items || []) {
      const p = W._by[it.id];
      const q = r3(it.qty);
      if (!p || q <= 0) continue;
      const pr0 = it.ws && n(p.wprice) > 0 ? n(p.wprice) : n(p.price);
      const l = { pid: p.id, code: p.code || '', name: p.name, qty: q, price: pr0, list: n(p.price), cost: n(p.cost), tax: String(p.tax || '18'), unit: p.unit, granel: p.sell === 'granel' };
      if (pr0 <= 0) throw err(`«${p.name}» no tiene precio de venta.`);
      const pr = it.price;
      if (pr != null && pr !== '' && Math.abs(n(pr) - pr0) > 0.004) {
        if (!(can('precio') || can('descuento'))) throw err('Tu usuario no puede cambiar precios.', 403);
        if (n(pr) > pr0 && !can('precio')) throw err('Tu usuario solo puede hacer descuentos.', 403);
        if (n(pr) > pr0) l.price = r2(pr);
        else { const x = Math.max(r2(pr), r2(Math.max(0, l.cost))); if (x < pr0 - 0.004) { l.dmode = 'p'; l.dval = x; } } // nunca por debajo del costo
      }
      out.push(l);
    }
    if (!out.length) throw err('El ticket está vacío.');
    return out;
  }
  function mix(total, amounts) {
    const a = {};
    for (const [m, v] of Object.entries(amounts || {})) if (PM.includes(m) && r2(v) > 0) a[m] = r2(v);
    const otros = r2(Object.entries(a).filter(([m]) => m !== 'Efectivo').reduce((x, [, v]) => x + v, 0));
    const ef = a.Efectivo || 0;
    if (otros > total + 0.004) throw err('La tarjeta, la transferencia y el crédito no pueden pasar del total (el cambio solo se da en efectivo).');
    if (otros + ef + 0.004 < total) throw err(`Faltan ${money(total - otros - ef)} para completar el total.`);
    const ch = r2(Math.max(0, otros + ef - total));
    return { pays: Object.entries(a).map(([m, v]) => ({ pm: m, amt: m === 'Efectivo' ? r2(v - ch) : v })).filter((p) => p.amt > 0), ch };
  }

  // ---------- acciones sin la PC ----------
  const A = {
    me: (p, u) => me(u.id),
    buscar(p, u, can) {
      const q = String(p.q || '').trim();
      const pop = W.pop || {};
      if (!q) return { items: W.products.filter((x) => n(x.price) > 0).sort((a, b) => (pop[b.id] || 0) - (pop[a.id] || 0)).slice(0, 30).map((x) => prod(x, false, can)), fixed: '', exact: false };
      const ql = q.toLowerCase();
      const ex = W.products.find((x) => String(x.code || '').trim().toLowerCase() === ql);
      if (ex) return { items: [prod(ex, false, can)], fixed: '', exact: true };
      const words = norm(q).split(' ');
      const hits = [];
      for (const x of W.products) {
        const name = norm(x.name), hay = `${norm(x.code)} ${name} ${norm(x.dept)}`;
        if (!words.every((w) => hay.includes(w) || (w.length > 3 && w.endsWith('s') && hay.includes(w.slice(0, -1))))) continue;
        const sc = (name.startsWith(words[0]) ? 50 : 0) + (norm(x.code).startsWith(words[0]) ? 40 : 0) + Math.min(30, pop[x.id] || 0) - name.length / 100;
        hits.push([sc, x]);
      }
      hits.sort((a, b) => b[0] - a[0]);
      return { items: hits.slice(0, n(p.limit) || 60).map(([, x]) => prod(x, false, can)), fixed: '', exact: false };
    },
    producto(p, u, can) {
      const x = W._by[p.id] || W.products.find((y) => String(y.code || '').trim().toLowerCase() === String(p.code || '').trim().toLowerCase());
      if (!x) throw err('No encontré ese producto.', 404);
      return { item: prod(x, true, can) };
    },
    clientes(p) {
      const q = norm(p.q);
      let out = W.clients.filter((c) => !q || q.split(' ').every((w) => norm(`${c.name} ${c.rnc} ${c.phone}`).includes(w)))
        .map((c) => ({ id: c.id, name: c.name || '', rnc: c.rnc || '', phone: c.phone || '', bal: r2(W.bal[c.id] || 0), limit: n(c.limit) }));
      if (p.deuda) out = out.filter((c) => c.bal > 0.004).sort((a, b) => b.bal - a.bal);
      else out.sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()));
      return { items: out.slice(0, 200), total: r2(out.reduce((a, c) => a + (c.bal > 0 ? c.bal : 0), 0)) };
    },
    totales(p, u, can) {
      const ls = lineas(p.lines, can);
      return { T: totals(ls).T, lines: ls.map((l) => ({ id: l.pid, price: finalPrice(l), amt: amt(l), list: n(l.price) })) };
    },
    async vender(p, u, can) {
      const ya = p.muid && COLA.find((v) => v.muid === p.muid); // el mismo cobro dos veces: no se duplica
      if (ya) return { sale: row(ya.doc), change: ya.doc.change, wa: wa(ya.doc), pend: !!ya.doc.ent, printed: '', local: true };
      const ls = lineas(p.lines, can);
      const T = totals(ls).T;
      const pay = Object.assign({}, p.pay || {});
      const pm = pay.pm || 'Efectivo';
      if (!PM.concat([MIXTO]).includes(pm)) throw err('Forma de pago no válida.');
      const cid = pay.client_id || '';
      let paid = pm === 'Efectivo' ? n(pay.paid) : T;
      if (pm === 'Efectivo' && paid <= 0) paid = T;
      if (pm === 'Efectivo' && paid + 0.004 < T) throw err('Lo que pagó el cliente no alcanza para el total.');
      const ab = pm === 'Crédito' ? Math.min(n(pay.ab), T) : 0;
      let fiado = pm === 'Crédito' ? T - ab : 0, pays = null, ch = 0;
      if (pm === MIXTO) { const m = mix(T, pay.pays); pays = m.pays; ch = m.ch; fiado = n(pay.pays && pay.pays['Crédito']); }
      const c = cliente(cid);
      if (fiado > 0) {
        if (!c) throw err('Para vender a crédito elige un cliente.');
        const lim = n(c.limit), nb = n(W.bal[cid]) + fiado;
        if (lim && nb > lim + 0.004 && !p.force) throw err(`Con esta venta ${c.name} quedaría debiendo ${money(nb)}, más que su límite de ${money(lim)}.`, 409, { confirm: true });
      }
      const ecf = Math.trunc(n(pay.ecf)) || 32;
      let rnc = String(pay.rnc || '').replace(/\D/g, '');
      if (!rnc && c && [31, 44, 45].includes(ecf)) rnc = String(c.rnc || '').replace(/\D/g, '');
      if ([31, 44, 45].includes(ecf) && !/^(\d{9}|\d{11})$/.test(rnc)) throw err('Este comprobante necesita el RNC (9 dígitos) o la cédula (11 dígitos) del cliente.');
      const rname = String(pay.rname || '').trim() || (rnc && c ? c.name : '') || '';
      const t = totals(ls);
      const muid = String(p.muid || uuid()), mno = nextMno(), ts = Date.now(), date = hoy(), user = me(u.id).user.name;
      const doc = { id: 'm:' + muid, muid, mno, local: true, ts, date, lines: ls, total: t.T, sub: t.sub, tax: t.tax, desc: t.desc, pm, paid: r2(paid), client_id: cid,
        ecf, rnc, rname, note: 'Vendido sin conexión en el celular', status: 'ok', cajero: user, ab: r2(ab) };
      if (pays && pays.length > 1) { doc.pm = MIXTO; doc.pays = pays; doc.paid = r2(T + ch); doc.ab = 0; } else if (pays) { doc.pm = pays[0].pm; doc.paid = r2(T + ch); }
      doc.change = ['Efectivo', MIXTO].includes(doc.pm) ? r2(Math.max(0, doc.paid - doc.total)) : 0;
      let pend = false;
      if (p.ent) {
        const tk = ls.map((l, i) => r3(Math.min(Math.max(n((p.ent.taken || [])[i]), 0), n(l.qty))));
        if (!tk.every((x, i) => x >= n(ls[i].qty) - 1e-9)) { pend = true; doc.ent = { taken: tk, deliv: [], addr: String(p.ent.addr || '').trim(), date2: p.ent.date2 || date, note: String(p.ent.note || '').trim(), ts }; }
      }
      // lo que se manda a la PC: lo mismo que pidió la pantalla de cobrar, con el precio final de cada línea
      const v = { muid, mno, dev: devName(), ts, date, user, doc,
        lines: ls.map((l, i) => ({ id: l.pid, qty: l.qty, ws: !!(p.lines[i] || {}).ws, price: finalPrice(l), list: l.list, name: l.name, code: l.code, tax: l.tax, unitc: l.unit })),
        pay: { pm, paid, client_id: cid, ecf, rnc, rname, ab, pays: pm === MIXTO ? pay.pays : undefined }, ent: doc.ent ? { taken: doc.ent.taken, addr: doc.ent.addr, date2: doc.ent.date2, note: doc.ent.note } : null };
      COLA.push(v);
      await kset('cola', COLA);
      aplicar(v);
      return { sale: row(doc), change: doc.change, wa: wa(doc), pend, printed: '', local: true };
    },
    inicio(p, u, can) {
      const act = activas(), h0 = hoy();
      const dia = (d) => { const S = act.filter((s) => s.date === d); return { date: d, total: r2(S.reduce((a, s) => a + n(s.total), 0)), n: S.filter((s) => !isDev(s)).length,
        gan: r2(S.reduce((a, s) => a + s.lines.reduce((b, l) => b + profit(l), 0), 0)) }; };
      const dias = [6, 5, 4, 3, 2, 1, 0].map((k) => dia(diasAtras(k)));
      const h = dias[6], ay = dia(diasAtras(1));
      const by = {};
      for (const s of act.filter((x) => x.date === h0)) for (const [m, v] of Object.entries(parts(s))) by[m] = r2((by[m] || 0) + v);
      const low = W.products.filter((x) => x.inv !== false && n(x.stock) <= n(x.min));
      const top = {};
      for (const s of act.filter((x) => x.date === h0)) for (const l of s.lines) { const g = top[l.name] || (top[l.name] = { name: l.name, qty: 0, amt: 0, unit: unitAbbr(l.unit) }); g.qty += n(l.qty); g.amt += amt(l); }
      const out = { hoy: h, ayer: ay, dias, by_pm: by, avg: h.n ? r2(h.total / h.n) : 0, cxc: r2(Object.values(W.bal).reduce((a, v) => a + (v > 0 ? v : 0), 0)),
        bajos: low.length, bajos_top: low.sort((a, b) => (n(a.stock) - n(a.min)) - (n(b.stock) - n(b.min))).slice(0, 6).map((x) => ({ id: x.id, name: x.name, stock: n(x.stock), min: n(x.min), unit: unitAbbr(x.unit) })),
        ent: W.ent || { n: 0, atrasadas: 0 }, top: Object.values(top).sort((a, b) => b.amt - a.amt).slice(0, 5).map((t) => ({ name: t.name, qty: r3(t.qty), amt: r2(t.amt), unit: t.unit })),
        ultimas: W.sales.slice(0, 8).map(row), costos: can('costos'), oc: n(W.oc) };
      if (!can('costos')) for (const d of dias.concat([ay])) delete d.gan;
      return out;
    },
    ventas(p) {
      const d = String(p.date || hoy()).slice(0, 10);
      const S = W.sales.filter((s) => s.date === d), act = S.filter((s) => s.status !== 'cancelada');
      return { date: d, items: S.map(row), total: r2(act.reduce((a, s) => a + n(s.total), 0)), n: act.filter((s) => !isDev(s)).length };
    },
    venta(p) {
      const s = W.sales.find((x) => x.id === p.id);
      if (!s) throw err('No encontré esa venta (puede que sea de antes de la copia del celular).', 404);
      const r = row(s), P = pendienteEnt(s) || s.lines.map(() => 0);
      r.lines = s.lines.map((l, i) => ({ name: l.name, qty: n(l.qty), unit: unitAbbr(l.unit), price: finalPrice(l), amt: amt(l), pend: Math.max(0, P[i]) }));
      Object.assign(r, { sub: n(s.sub), tax: n(s.tax), desc: n(s.desc), change: n(s.change), paid: n(s.paid), wa: wa(s), ecf: (ECF.find((e) => e.k === (Math.trunc(n(s.ecf)) || 32)) || {}).t || '', rnc: s.rnc || '' });
      return { item: r };
    },
    bajos(p, u, can) {
      const low = W.products.filter((x) => x.inv !== false && n(x.stock) <= n(x.min))
        .sort((a, b) => (n(a.stock) - n(a.min)) - (n(b.stock) - n(b.min)) || String(a.name).toLowerCase().localeCompare(String(b.name).toLowerCase()));
      return { items: low.slice(0, 300).map((x) => prod(x, false, can)) };
    },
  };
  const PERM = { clientes: ['ventas', 'clientes'], totales: ['ventas'], vender: ['ventas'], inicio: ['reportes'], ventas: ['reportes', 'corte'],
    venta: ['reportes', 'corte', 'ventas'], bajos: ['inventario', 'productos', 'ordenes'] };

  async function call(name, p, uid) {
    if (!W) throw err('Este celular no tiene datos todavía.', 0);
    if (!A[name]) throw err(SOLO_PC, 503);
    const u = userBy('id', uid);
    if (!u) throw err('Tu sesión terminó. Vuelve a entrar.', 401);
    const pr = perms(u);
    const can = (k) => pr.includes(k);
    if (PERM[name] && !PERM[name].some(can)) throw err('Tu usuario no tiene permiso para esto.', 403);
    return A[name](p || {}, u, can);
  }

  return { ready, has: () => !!W, uuid, tieneUsuario: (uid) => !!(W && userBy('id', uid)), puede: (name) => !!A[name], setBase, quitar, info, cola, paraPC, exportar, login, me, call, dev, devName, SOLO_PC,
    leerArchivo: async (file) => JSON.parse((await file.text()).replace(/^﻿/, '')) };
})();
