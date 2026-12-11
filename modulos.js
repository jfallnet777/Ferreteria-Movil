/* Limoncito PDV · app del celular · módulos: Clientes y cobros, Productos y compras, Caja y reportes.
   Se carga después de app.js y usa sus ayudas ($, api, sheet, dialog, money…). Todo necesita la PC (core/api_*.py).

   Para agregar un módulo: una fila en MODS (sale en el menú ☰ y en «Más») y su función. Los formularios son
   listas de campos (campos / leer), así se agregan datos sin tocar el HTML. */

// ---------- ayudas ----------
const addDays = (iso, n) => { const d = new Date(iso + 'T12:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const BADGE = { Abierta: '', Aceptada: 'ok', Rechazada: 'out', Facturada: 'gray', Vencida: 'low', Pendiente: '', 'Listo para entregar': 'ok',
  Entregado: 'gray', Cancelado: 'out', Borrador: 'gray', Enviada: 'low', Recibida: 'ok', Cancelada: 'out', Pagada: 'ok', 'Vence pronto': 'low', 'Al día': '' };
const badge = (st) => `<span class="badge ${BADGE[st] ?? (String(st).startsWith('Vencida') ? 'out' : '')}">${esc(st)}</span>`;
const loading = () => skel(3).replace(/height:140px/, 'height:64px');
const soloPC = () => { if (S.mode === 'pc') return true; toast('Esto necesita la conexión con la PC.', 'err'); return false; };
const telBtn = (phone) => phone ? `<a class="btn sm" href="tel:${esc(phone)}" style="text-decoration:none">${icon('phone', 18)} Llamar</a>` : '';
const waBtn = (wa, t = 'WhatsApp') => wa && wa.url ? `<a class="btn sm wa" href="${esc(wa.url)}" target="_blank" rel="noopener" style="text-decoration:none">${icon('wa', 18)} ${t}</a>` : '';
const row = (k, v, cls = '') => `<div class="row between sm" style="padding:3px 0"><span class="mu">${k}</span><span class="num ${cls}">${v}</span></div>`;
const pct = (v) => (v == null ? '—' : `${(+v).toFixed(1)}%`);

// Formularios declarativos. Campo: {k, t, type: text|num|date|sel|area|check|tel|email, opts: [[valor, texto]], ph, hint}
function campos(F, v = {}) {
  return F.map((f) => {
    const val = v[f.k] ?? f.def ?? '';
    const id = `f-${f.k}`;
    if (f.type === 'check') return `<label class="toggle"><input type="checkbox" id="${id}" ${val ? 'checked' : ''}><span class="sw"></span><span class="grow">${esc(f.t)}${f.hint ? `<span class="sm mu" style="display:block">${esc(f.hint)}</span>` : ''}</span></label>`;
    let inp;
    if (f.type === 'sel') inp = `<select id="${id}">${f.opts.map(([o, t]) => `<option value="${esc(o)}" ${String(o) === String(val) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
    else if (f.type === 'area') inp = `<textarea id="${id}" rows="3" placeholder="${esc(f.ph || '')}">${esc(val)}</textarea>`;
    else {
      const ty = { num: 'number" step="any" inputmode="decimal', date: 'date', tel: 'tel', email: 'email' }[f.type] || 'text';
      inp = `<input id="${id}" type="${ty}" value="${esc(val)}" placeholder="${esc(f.ph || '')}" ${f.type === 'num' ? 'class="num"' : ''}>`;
    }
    return `<div class="field"><span>${esc(f.t)}</span>${inp}${f.hint ? `<div class="sm mu" style="margin-top:4px">${esc(f.hint)}</div>` : ''}</div>`;
  }).join('');
}
function leer(root, F) {
  const o = {};
  for (const f of F) {
    const el = $(`#f-${f.k}`, root);
    if (!el) continue;
    o[f.k] = f.type === 'check' ? el.checked : f.type === 'num' ? num(el.value) : el.value.trim();
  }
  return o;
}
// Botón que espera la respuesta: se desactiva y muestra el giro mientras tanto.
async function ocupado(btn, fn) {
  if (btn.disabled) return;
  const old = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = '<div class="spin" style="width:22px;height:22px;margin:auto"></div>';
  try { await fn(); } catch (e) { fail(e); } finally { if (btn.isConnected) { btn.disabled = false; btn.innerHTML = old; } }
}
// Hoja con formulario: guarda con `save(datos)`; si devuelve algo distinto de false, se cierra.
function formSheet({ title: t, sub = '', F, v = {}, extra = '', ok = 'Guardar', save, danger }) {
  const L = sheet({ title: t, sub, full: true, body: `${extra}${campos(F, v)}`,
    foot: `<div class="btns ${danger ? 'two' : ''}" ${danger ? 'style="grid-template-columns:auto 1fr"' : ''}>${danger ? `<button class="btn danger" id="del">${esc(danger.t)}</button>` : ''}<button class="btn main" id="ok">${esc(ok)}</button></div>` });
  $('#ok', L.ft).addEventListener('click', (e) => ocupado(e.currentTarget, async () => { if (await save(leer(L.bd, F), L) !== false) await L.close(); }));
  if (danger) $('#del', L.ft).addEventListener('click', (e) => ocupado(e.currentTarget, async () => { if (await danger.run(L) !== false) await L.close(); }));
  return L;
}
// Periodo para reportes: botones rápidos y fechas a mano.
function rango(box, onChange, def = 'hoy') {
  const t = today(), d = new Date(t + 'T12:00');
  const mes = (k) => { const a = new Date(d.getFullYear(), d.getMonth() + k, 1), b = new Date(d.getFullYear(), d.getMonth() + k + 1, 0); const f = (x) => new Date(x - x.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); return [f(a), f(b)]; };
  const R = { hoy: ['Hoy', t, t], ayer: ['Ayer', addDays(t, -1), addDays(t, -1)], s7: ['7 días', addDays(t, -6), t], s30: ['30 días', addDays(t, -29), t],
    mes: ['Este mes', ...mes(0)], mesp: ['Mes pasado', ...mes(-1)], ano: ['Este año', t.slice(0, 4) + '-01-01', t] };
  box.innerHTML = `<div class="pills">${Object.entries(R).map(([k, [n]]) => `<button class="pill ${k === def ? 'on' : ''}" data-r="${k}">${n}</button>`).join('')}</div>
    <div class="row" style="gap:8px;margin-bottom:10px"><input type="date" id="ra" value="${R[def][1]}"><input type="date" id="rb" value="${R[def][2]}"></div>`;
  const fire = () => onChange($('#ra', box).value, $('#rb', box).value);
  $$('[data-r]', box).forEach((b) => b.addEventListener('click', () => {
    $$('[data-r]', box).forEach((x) => x.classList.toggle('on', x === b));
    $('#ra', box).value = R[b.dataset.r][1]; $('#rb', box).value = R[b.dataset.r][2]; vib(10); fire();
  }));
  ['#ra', '#rb'].forEach((s) => $(s, box).addEventListener('change', () => { $$('[data-r]', box).forEach((x) => x.classList.remove('on')); fire(); }));
  fire();
}
// Barras simples (serie de {lab, v, txt}).
// Con muchas columnas solo se rotula la más alta, para que los números no se monten.
function barras(items, hoy = -1) {
  const max = Math.max(1, ...items.map((x) => Math.abs(x.v)));
  const pocas = items.length <= 12;
  return `<div class="bars free">${items.map((x, i) => `<div class="bar ${i === hoy ? 'today' : ''}">
    <i style="height:${Math.max(3, Math.abs(x.v) / max * 100)}%;animation-delay:${Math.min(i, 20) * 30}ms"><b>${x.v && (pocas || Math.abs(x.v) === max) ? short(x.v) : ''}</b></i><span>${esc(x.lab)}</span></div>`).join('')}</div>`;
}
function elegirDe({ title: t, items, render, empty = 'No hay nada.', ph = 'Buscar…', match }) {
  return new Promise((res) => {
    const L = sheet({ title: t, full: true, body: `<input id="eq" type="search" placeholder="${esc(ph)}" style="margin-bottom:12px"><div id="el"></div>` });
    let chosen = null;
    const paint = () => {
      const q = $('#eq', L.bd).value.trim().toLowerCase();
      const X = items.filter((x) => !q || match(x).toLowerCase().includes(q));
      $('#el', L.bd).innerHTML = X.length ? `<div class="list">${X.slice(0, 150).map((x, i) => `<button class="it" data-i="${items.indexOf(x)}">${render(x, i)}</button>`).join('')}</div>` : `<div class="empty">${empty}</div>`;
      $$('[data-i]', L.bd).forEach((b) => b.addEventListener('click', async () => { chosen = items[+b.dataset.i]; await L.close(); }));
    };
    const orig = L.remove;
    L.remove = () => { orig(); res(chosen); };
    $('#eq', L.bd).addEventListener('input', paint);
    paint();
  });
}
// Producto para una cotización, pedido u orden: busca por nombre o código (también con la cámara).
function elegirProducto() {
  return new Promise((res) => {
    const L = sheet({ title: 'Agregar producto', full: true, body: '<div id="pr"></div>' });
    let chosen = null;
    const out = document.createElement('div');
    $('#pr', L.bd).appendChild(out);
    const load = async (q, enter) => {
      out.innerHTML = loading();
      let r;
      try { r = await api('buscar', { q }); } catch (e) { fail(e); out.innerHTML = ''; return; }
      if (enter && r.exact && r.items[0]) { chosen = r.items[0]; return L.close(); }
      out.innerHTML = r.items.length ? `<div class="list">${r.items.map((p, i) => `<button class="it" data-i="${i}"><div class="grow"><div class="tt">${esc(p.name)}</div>
        <div class="ss">${p.code ? esc(p.code) + ' · ' : ''}${stockBadge(p)}</div></div><div class="rr"><div class="pr num">${money(p.price)}</div></div></button>`).join('')}</div>` : '<div class="empty">No encontré ese producto.</div>';
      $$('[data-i]', out).forEach((b) => b.addEventListener('click', async () => { chosen = r.items[+b.dataset.i]; await L.close(); }));
    };
    searchBar($('#pr', L.bd), 'Nombre o código…', load, () => scanner({ title: 'Escanea el producto', onCode: async (code) => {
      const r = await api('buscar', { q: code });
      if (r.exact && r.items[0]) { chosen = r.items[0]; return { ok: true, close: true, after: () => L.close() }; }
      return { ok: false, text: `No hay ningún producto con el código ${code}` };
    } }));
    const orig = L.remove;
    L.remove = () => { orig(); res(chosen); };
    load('');
  });
}

// ---------- CLIENTES ----------
const F_CLIENTE = [
  { k: 'name', t: 'Nombre o razón social *' },
  { k: 'rnc', t: 'RNC o cédula', ph: '9 dígitos (RNC) u 11 (cédula)' },
  { k: 'phone', t: 'Teléfono / WhatsApp', type: 'tel' },
  { k: 'addr', t: 'Dirección' },
  { k: 'email', t: 'Correo (para el e-CF)', type: 'email' },
  { k: 'limit', t: 'Límite de crédito (0 = sin límite)', type: 'num' },
  { k: 'notes', t: 'Notas', type: 'area' },
];
function verClientes() { // también sin conexión: los clientes nuevos, cambios y abonos se mandan solos a la PC
  const L = sheet({ title: 'Clientes', full: true, body: `<div class="row" style="gap:8px;margin-bottom:12px"><input id="cq" type="search" placeholder="Nombre, RNC o teléfono" class="grow">
    ${can('clientes') ? `<button class="btn main sm" id="cn">${icon('plus', 18)} Nuevo</button>` : ''}</div>
    <div class="seg" style="margin-bottom:10px"><button data-f="" class="on">Todos</button><button data-f="1">Los que deben</button></div><div id="cl"></div>` });
  let deuda = false, t = 0;
  const load = async () => {
    const out = $('#cl', L.bd);
    let r;
    try { r = await api('clientes', { q: $('#cq', L.bd).value, deuda }); } catch (e) { return fail(e); }
    out.innerHTML = (deuda ? `<div class="change" style="margin-bottom:10px"><span>Total por cobrar</span><b class="num">${money(r.total)}</b></div>` : '') +
      (r.items.length ? `<div class="list">${r.items.map((c) => `<button class="it" data-c="${esc(c.id)}"><div class="av">${esc(initials(c.name))}</div><div class="grow"><div class="tt ell">${esc(c.name)}</div>
      <div class="ss">${esc(c.rnc || c.phone || '')}${c.limit ? ' · límite ' + money(c.limit) : ''}</div></div>
      <div class="rr">${c.bal > 0.004 ? `<div class="b amber num">${money(c.bal)}</div><div class="ss">debe</div>` : c.bal < -0.004 ? `<div class="b green num">${money(-c.bal)}</div><div class="ss">a favor</div>` : ''}</div></button>`).join('')}</div>` :
        '<div class="empty"><span class="big">👥</span>No hay clientes con ese nombre.</div>');
    $$('[data-c]', out).forEach((b) => b.addEventListener('click', () => verCliente(b.dataset.c, load)));
  };
  $('#cq', L.bd).addEventListener('input', () => { clearTimeout(t); t = setTimeout(load, 220); });
  $$('[data-f]', L.bd).forEach((b) => b.addEventListener('click', () => { deuda = !!b.dataset.f; $$('[data-f]', L.bd).forEach((x) => x.classList.toggle('on', x === b)); load(); }));
  const cn = $('#cn', L.bd);
  if (cn) cn.addEventListener('click', () => editarCliente(null, (id) => { load(); verCliente(id, load); }));
  load();
}
async function verCliente(id, done) {
  let c;
  try { c = (await api('cliente', { id })).item; } catch (e) { return fail(e); }
  const debe = (c.cuentas || []).filter((x) => !x.pagado).length;
  const tabs = [['tk', `Por ticket${debe ? ` (${debe})` : ''}`], ['mov', 'Movimientos']].concat(c.local ? [] : [['hist', 'Historial'], ['docs', `Documentos (${c.docs.length})`]]);
  const L = sheet({ title: c.name, sub: `${c.rnc ? 'RNC ' + esc(c.rnc) + ' · ' : ''}${c.seg ? esc(c.seg) : ''}`, full: true, body: `
    <div class="hero-k" style="padding:14px"><div class="lab">${c.bal < -0.004 ? 'Saldo a favor' : 'Debe'}</div><div class="val num" style="font-size:28px">${money(Math.abs(c.bal))}</div>
      <div class="chips">${c.limit ? `<span class="chip">Límite ${money(c.limit)}</span>` : ''}<span class="chip">${c.n} compra(s) · ${money(c.tot)}</span>
      ${c.last ? `<span class="chip">Última ${dmy(c.last)}</span>` : ''}${c.next ? `<span class="chip">Seguimiento ${dmy(c.next)}</span>` : ''}</div></div>
    <div class="btns two" style="margin-bottom:10px">${can('clientes') ? `<button class="btn main" id="ab">${icon('cash', 20)} Abonar</button>` : ''}
      ${can('clientes') ? `<button class="btn" id="ed">${icon('edit', 20)} Datos</button>` : ''}</div>
    <div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:10px">${telBtn(c.phone)}${waBtn(c.wa_cobro, 'Recordar cobro')}${waBtn(c.wa_estado, 'Estado de cuenta')}
      ${can('cotizaciones') ? `<button class="btn sm" id="nq">${icon('file', 18)} Cotizar</button>` : ''}${can('pedidos') ? `<button class="btn sm" id="np">${icon('box', 18)} Pedido</button>` : ''}
      ${can('crm') ? `<button class="btn sm" id="nc">${icon('chat', 18)} Anotar contacto</button>` : ''}${can('clientes') ? `<button class="btn sm" id="ec">${icon('file', 18)} Estado de cuenta</button>` : ''}</div>
    ${c.local ? '<div class="fixed">📴 Sin conexión: lo que hagas aquí (datos y abonos) se manda solo a la PC cuando vuelva la conexión.</div>' : ''}
    ${c.phone || c.addr || c.email || c.notes ? `<div class="card sm">${c.phone ? row('Teléfono', esc(c.phone)) : ''}${c.addr ? row('Dirección', esc(c.addr)) : ''}${c.email ? row('Correo', esc(c.email)) : ''}${c.notes ? `<div class="mu" style="margin-top:6px">${esc(c.notes)}</div>` : ''}</div>` : ''}
    <div class="seg">${tabs.map(([k, t], i) => `<button data-t="${k}" class="${i ? '' : 'on'}">${t}</button>`).join('')}</div><div id="tb"></div>` });
  const B = L.bd;
  const T = {
    tk: () => (c.cuentas || []).length ? `<div class="list">${c.cuentas.map(cuentaItem).join('')}</div>` : '<div class="empty">No tiene ventas a crédito.</div>',
    mov: () => c.stmt.length ? `<div class="list">${c.stmt.map((r) => `<div class="it"><div class="grow"><div class="tt sm">${esc(r.txt)}</div><div class="ss">${fechaHora(r.ts)}</div></div>
      <div class="rr"><div class="b num ${r.a ? 'green' : 'amber'}">${r.a ? '−' + money(r.a) : '+' + money(r.c)}</div><div class="ss">saldo ${money(r.bal)}</div></div></div>`).join('')}</div>` : '<div class="empty">No tiene movimientos a crédito.</div>',
    hist: () => c.tl.length ? `<div class="list">${c.tl.map((e) => `<div class="it"><div class="av" style="font-size:16px">${esc(e.ic)}</div><div class="grow"><div class="tt sm">${esc(e.txt)}</div>
      <div class="ss">${fechaHora(e.ts)}</div></div>${e.amt != null ? `<div class="rr b num">${money(e.amt)}</div>` : ''}</div>`).join('')}</div>` : '<div class="empty">Sin historial.</div>',
    docs: () => c.docs.length ? `<div class="list">${c.docs.map(docRow).join('')}</div>` : '<div class="empty">No tiene cotizaciones ni pedidos abiertos.</div>',
  };
  const show = (k) => {
    $$('[data-t]', B).forEach((b) => b.classList.toggle('on', b.dataset.t === k)); $('#tb', B).innerHTML = T[k]();
    $$('[data-doc]', B).forEach((b) => b.addEventListener('click', () => verDoc(b.dataset.doc, reload)));
    $$('[data-cta]', B).forEach((b) => b.addEventListener('click', () => verCuentaTicket(c.cuentas.find((x) => x.id === b.dataset.cta), c.name)));
  };
  $$('[data-t]', B).forEach((b) => b.addEventListener('click', () => show(b.dataset.t)));
  show('tk');
  const reload = async () => { await L.close(); if (done) await done(); await verCliente(id, done); }; // en orden: la de abajo se refresca antes de volver a abrir esta
  const on = (s, fn) => { const b = $(s, B); if (b) b.addEventListener('click', fn); };
  on('#ab', () => abonar(c, reload));
  on('#ed', () => editarCliente(c, reload, async () => { await L.close(); if (done) done(); }));
  on('#nq', () => editarDoc({ kind: 'quote', party_id: c.id, party: c.name }, reload));
  on('#np', () => editarDoc({ kind: 'order_c', party_id: c.id, party: c.name }, reload));
  on('#nc', () => anotarCRM({ id: c.id, name: c.name }, reload));
  on('#ec', () => verDocumento('estado_cliente', { id: c.id }));
}
// ---------- cuentas por cobrar (por ticket, como la lista a mano: fecha, cliente = fiado, abonó…, saldo) ----------
const abonosTxt = (it) => it.abonos.map((a) => `Abonó ${money(a.amt)}${a.date ? ' el ' + dmy(a.date).slice(0, 5) : ''}`).join(' · ');
function cuentaItem(it) {
  return `<button class="it" data-cta="${esc(it.id)}"><div class="av" style="font-size:12px;${it.pagado ? 'background:var(--green-l);color:var(--green)' : ''}">${it.pagado ? '✓' : dmy(it.date).slice(0, 5)}</div>
    <div class="grow"><div class="tt ell">${esc(it.client || 'Ticket ' + it.no)}</div>
    <div class="ss">${it.client ? esc(it.no) + ' · ' : ''}${dmy(it.date)} · Fiado ${money(it.cargo)}${it.abonos.length ? ' · ' + abonosTxt(it) : ''}</div></div>
    <div class="rr">${it.pagado ? '<span class="badge ok">Pagado</span>' : `<div class="b amber num">${money(it.saldo)}</div><div class="ss">saldo</div>`}</div></button>`;
}
function verCuentaTicket(it, cliente) {
  if (!it) return;
  const L = sheet({ title: `Ticket ${it.no}`, sub: `${esc(cliente || it.client || '')} · ${dmy(it.date)}`, body: `
    <div class="kv" style="margin-bottom:12px"><div><div class="t">Fiado</div><div class="v num">${money(it.cargo)}</div></div>
      <div><div class="t">Abonado</div><div class="v num green">${money(it.abonado)}</div></div>
      <div><div class="t">${it.pagado ? 'Estado' : 'Saldo'}</div><div class="v num ${it.pagado ? 'green' : 'amber'}">${it.pagado ? 'Pagado' : money(it.saldo)}</div></div></div>
    <div class="sec" style="margin-top:4px">Abonos</div>
    ${it.abonos.length ? `<div class="list">${it.abonos.reduce((o, a) => { o.q = r2(o.q - a.amt); o.h += `<div class="it"><div class="grow"><div class="tt sm">${esc(a.txt)}</div><div class="ss">${a.date ? dmy(a.date) : ''}</div></div>
      <div class="rr"><div class="b num green">−${money(a.amt)}</div><div class="ss">queda ${money(o.q)}</div></div></div>`; return o; }, { q: it.cargo, h: '' }).h}</div>` : '<div class="empty">Todavía no tiene abonos.</div>'}
    <p class="sm mu">Los abonos del cliente se reparten del ticket más viejo al más nuevo.</p>`,
    foot: `<div class="btns two"><button class="btn" id="vt">${icon('file', 20)} Ver</button><button class="btn main" id="pt">${icon('down', 20)} PDF</button></div>` });
  $('#vt', L.ft).addEventListener('click', () => verDocumento('cxc_ticket', { id: it.id }));
  $('#pt', L.ft).addEventListener('click', async () => { if (soloPC()) try { await pdfDe('cxc_ticket', { id: it.id }); } catch (e) { fail(e); } });
}
// Reporte del mes o del año: lo fiado, lo abonado y lo que falta, ticket por ticket. También sin conexión (con la copia).
async function verCxC() {
  const hoy0 = S.me.today || new Date().toISOString().slice(0, 10);
  const st = { y: +hoy0.slice(0, 4), m: +hoy0.slice(5, 7), pend: false, anios: [+hoy0.slice(0, 4)] };
  const L = sheet({ title: 'Cuentas por cobrar', full: true, body: '<div id="cx"></div>',
    foot: `<div class="btns two"><button class="btn" id="cv">${icon('file', 20)} Ver reporte</button><button class="btn main" id="cp">${icon('down', 20)} PDF</button></div>` });
  const box = $('#cx', L.bd);
  const params = () => ({ y: st.y, m: st.m || 0, pend: st.pend });
  const load = async () => {
    box.innerHTML = loading();
    let r;
    try { r = await api('cxc', params()); } catch (e) { box.innerHTML = ''; return fail(e); }
    st.anios = r.anios || st.anios;
    const T = r.tot;
    box.innerHTML = `
      <div class="row" style="gap:8px;margin-bottom:8px"><select id="cy" style="width:auto">${st.anios.map((y) => `<option ${y === st.y ? 'selected' : ''}>${y}</option>`).join('')}</select>
        <label class="toggle grow" style="padding:0"><input type="checkbox" id="cd" ${st.pend ? 'checked' : ''}><span class="sw"></span><span class="sm">Solo los que deben</span></label></div>
      <div class="pills"><button class="pill ${st.m ? '' : 'on'}" data-m="0">Todo el año</button>${MESES_C.map((nm, i) => `<button class="pill ${st.m === i + 1 ? 'on' : ''}" data-m="${i + 1}">${nm}</button>`).join('')}</div>
      ${r.local ? '<div class="fixed">📴 Sin conexión: con los datos del celular (incluye lo que hiciste sin conexión).</div>' : ''}
      <div class="hero-k" style="padding:14px"><div class="lab">Falta por cobrar · ${esc(r.titulo)}</div><div class="val num" style="font-size:28px">${money(T.saldo)}</div>
        <div class="chips"><span class="chip">Fiado ${money(T.cargo)}</span><span class="chip">Abonado ${money(T.abonado)}</span><span class="chip">${T.n} ticket(s) · ${T.pagados} pagados</span></div></div>
      <div class="change sm" style="background:#eef3fa;color:var(--blue)"><span>Abonos recibidos en el periodo</span><b class="num">${money(T.cobrado)}</b></div>
      ${r.meses ? `<div class="card"><h3>Por mes</h3>${r.meses.filter((x) => x.n).map((x) => `<button class="row between sm" data-mm="${x.m}" style="width:100%;padding:7px 0;border-bottom:1px solid var(--line)">
        <span class="b">${x.name}</span><span class="mu">${x.n} · fiado ${money(x.cargo)}</span><span class="b num ${x.saldo > 0.004 ? 'amber' : 'green'}">${money(x.saldo)}</span></button>`).join('') || '<div class="mu sm">Sin ventas a crédito este año.</div>'}</div>` : ''}
      <div class="sec">Tickets</div>
      ${r.items.length ? `<div class="list">${r.items.map(cuentaItem).join('')}</div>` : '<div class="empty"><span class="big">🧾</span>No hay ventas a crédito en este periodo.</div>'}`;
    $('#cy', box).addEventListener('change', (e) => { st.y = +e.target.value; load(); });
    $('#cd', box).addEventListener('change', (e) => { st.pend = e.target.checked; load(); });
    $$('[data-m]', box).forEach((b) => b.addEventListener('click', () => { st.m = +b.dataset.m; load(); }));
    $$('[data-mm]', box).forEach((b) => b.addEventListener('click', () => { st.m = +b.dataset.mm; load(); }));
    $$('[data-cta]', box).forEach((b) => b.addEventListener('click', () => verCuentaTicket(r.items.find((x) => x.id === b.dataset.cta))));
    const on = $('.pill.on', box); if (on) on.scrollIntoView({ inline: 'center', block: 'nearest' });
  };
  $('#cv', L.ft).addEventListener('click', () => verDocumento('cxc', params()));
  $('#cp', L.ft).addEventListener('click', async () => { if (soloPC()) try { await pdfDe('cxc', params()); } catch (e) { fail(e); } });
  load();
}
const MESES_C = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

function editarCliente(c, done, onDelete) {
  formSheet({ title: c ? 'Datos del cliente' : 'Nuevo cliente', F: F_CLIENTE, v: c || {},
    save: async (d) => { const r = await api('cliente_guardar', { ...d, id: c ? c.id : '' }); toast(`${r.name} guardado.`, 'ok'); setTimeout(() => done && done(r.id), 280); },
    danger: c && c.can_del ? { t: 'Eliminar', run: async () => {
      if (!await dialog({ title: `¿Eliminar a ${c.name}?`, text: 'No se puede deshacer.', ok: 'Eliminar', danger: true })) return false;
      await api('cliente_borrar', { id: c.id }); toast('Cliente eliminado.', 'ok'); await back(1); if (onDelete) onDelete(); return false;
    } } : null });
}
function abonar(c, done) {
  const pms = S.me.pm.filter((m) => m !== 'Crédito').map((m) => [m, m]);
  const F = [{ k: 'amount', t: 'Cantidad que abona', type: 'num', def: c.bal > 0 ? c.bal : '' }, { k: 'pm', t: 'Forma de pago', type: 'sel', opts: pms, def: 'Efectivo' },
    { k: 'note', t: 'Comentario', ph: 'Ej.: núm. de transferencia' }];
  if (S.me.printer) F.push({ k: 'print', t: 'Imprimir el recibo en la caja', type: 'check' });
  let force = false;
  formSheet({ title: `Abono de ${c.name}`, extra: `<div class="change"><span>Saldo actual</span><b class="num">${money(c.bal)}</b></div>`, F, ok: 'Registrar abono',
    save: async (d) => {
      if (d.amount <= 0) { toast('Escribe la cantidad.', 'err'); return false; }
      try {
        const r = await api('abonar', { ...d, client_id: c.id, force });
        vib([30, 50, 60]); beep(); toast(`Abono registrado. Nuevo saldo: ${money(r.bal)}${r.printed ? ' · ' + r.printed : ''}`, 'ok', 4000);
        setTimeout(() => done && done(), 280);
      } catch (e) {
        if (e.status === 409 && e.data.confirm && await dialog({ title: 'Abono mayor que el saldo', text: esc(e.message), ok: 'Sí, registrar' })) { force = true; return api('abonar', { ...d, client_id: c.id, force }).then((r) => { toast(`Abono registrado. Saldo: ${money(r.bal)}`, 'ok'); setTimeout(() => done && done(), 280); }); }
        if (e.status !== 409) throw e;
        return false;
      }
    } });
}

// ---------- COTIZACIONES, PEDIDOS Y ÓRDENES DE COMPRA ----------
const DOCS = {
  quote: { t: 'Cotizaciones', one: 'Cotización', perm: 'cotizaciones', party: 'Cliente', d2: 'Válida hasta', ic: 'file' },
  order_c: { t: 'Pedidos de clientes', one: 'Pedido', perm: 'pedidos', party: 'Cliente', d2: 'Fecha de entrega', ic: 'box' },
  order_p: { t: 'Órdenes de compra', one: 'Orden de compra', perm: 'ordenes', party: 'Proveedor', d2: 'Llega el', ic: 'truck' },
};
// Cambios de estado: qué tipos, desde qué estados y cómo se ve el botón.
const DOC_ACC = [
  { k: 'aceptar', t: '✓ Aceptada', kinds: ['quote'], st: ['Abierta', 'Rechazada'] },
  { k: 'rechazar', t: 'Rechazada', kinds: ['quote'], st: ['Abierta', 'Aceptada'] },
  { k: 'listo', t: '📦 Listo para entregar', kinds: ['order_c'], st: ['Pendiente'] },
  { k: 'enviar', t: '📨 Marcar enviada', kinds: ['order_p'], st: ['Borrador'] },
  { k: 'cancelar', t: 'Cancelar', kinds: ['order_c', 'order_p'], st: ['Pendiente', 'Listo para entregar', 'Borrador', 'Enviada'], danger: true },
  { k: 'borrar', t: 'Eliminar', kinds: ['quote'], st: ['Abierta', 'Aceptada', 'Rechazada'], danger: true },
];
const realSt = (st) => (st === 'Vencida' ? 'Abierta' : st);
function docRow(o) {
  return `<button class="it" data-doc="${esc(o.id)}"><div class="av" style="font-size:11px">${esc(o.no.split('-')[0])}</div><div class="grow"><div class="tt ell">${esc(o.no)} · ${esc(o.party)}</div>
    <div class="ss">${dmy(o.date)} · ${o.n} producto(s)${o.date2 ? ' · ' + DOCS[o.kind].d2.toLowerCase() + ' ' + dmy(o.date2) : ''}</div></div>
    <div class="rr"><div class="pr num">${money(o.total)}</div>${badge(o.status)}</div></button>`;
}
function verDocs(kind) { // las órdenes de compra también sin conexión (web/local.js); cotizaciones y pedidos con la PC
  if (kind !== 'order_p' && !soloPC()) return;
  const K = DOCS[kind];
  const L = sheet({ title: K.t, full: true, body: `<div class="row" style="gap:8px;margin-bottom:12px"><input id="dq" type="search" placeholder="Número o nombre" class="grow">
    <button class="btn main sm" id="dn">${icon('plus', 18)} Nueva</button></div>
    <div class="seg" style="margin-bottom:10px"><button data-c="abiertos" class="on">Abiertas</button><button data-c="todos">Todas</button></div>
    ${kind === 'order_p' && S.mode === 'pc' ? `<button class="pick" id="sug" style="margin-bottom:10px">${icon('bulb', 20)}<span class="grow">Pedido sugerido: qué comprar según lo que se vende</span><span class="mu">›</span></button>` : ''}<div id="dl"></div>` });
  let cual = 'abiertos', t = 0;
  const load = async () => {
    const out = $('#dl', L.bd);
    out.innerHTML = loading();
    let r;
    try { r = await api('docs', { kind, cual, q: $('#dq', L.bd).value }); } catch (e) { return fail(e); }
    out.innerHTML = (r.local ? '<div class="fixed">📴 Sin conexión: lo que hagas aquí se manda solo a la PC al volver.</div>' : '') + (r.items.length ? `<div class="change" style="margin-bottom:10px"><span>${r.items.length} documento(s)</span><b class="num">${money(r.total)}</b></div><div class="list">${r.items.map(docRow).join('')}</div>` :
      `<div class="empty"><span class="big">📄</span>No hay ${K.t.toLowerCase()} ${cual === 'abiertos' ? 'abiertas' : ''}.</div>`);
    $$('[data-doc]', out).forEach((b) => b.addEventListener('click', () => verDoc(b.dataset.doc, load)));
  };
  $('#dq', L.bd).addEventListener('input', () => { clearTimeout(t); t = setTimeout(load, 220); });
  $$('[data-c]', L.bd).forEach((b) => b.addEventListener('click', () => { cual = b.dataset.c; $$('[data-c]', L.bd).forEach((x) => x.classList.toggle('on', x === b)); load(); }));
  $('#dn', L.bd).addEventListener('click', () => editarDoc({ kind }, load));
  const sg = $('#sug', L.bd);
  if (sg) sg.addEventListener('click', () => verSugerido(load));
  load();
}
async function verDoc(id, done) {
  let o;
  try { o = (await api('doc', { id })).item; } catch (e) { return fail(e); }
  const K = DOCS[o.kind], st = realSt(o.status);
  const acc = DOC_ACC.filter((a) => a.kinds.includes(o.kind) && a.st.includes(st));
  const venta = o.kind !== 'order_p' && o.editable && can('ventas');
  const recibir = o.kind === 'order_p' && ['Borrador', 'Enviada'].includes(st);
  const L = sheet({ title: `${K.one} ${o.no}`, sub: `${esc(o.party)} · ${dmy(o.date)}`, full: true, body: `
    <div class="row between" style="margin-bottom:10px">${badge(o.status)}<span class="sm mu">${K.d2}: <b>${dmy(o.date2)}</b></span></div>
    ${o.sale_no ? `<div class="change"><span>Cobrado en la venta</span><b>${esc(o.sale_no)}</b></div>` : ''}
    <div class="list" style="box-shadow:none;border:1px solid var(--line)">${o.lines.map((l) => `<div class="it"><div class="grow"><div class="tt">${esc(l.name)}</div>
      <div class="ss">${qf(l.qty)} ${esc(l.unit)} × ${money(l.price)}</div></div><div class="rr b num">${money(l.amt)}</div></div>`).join('')}</div>
    ${row('Subtotal', money(o.sub))}${row('ITBIS', money(o.tax))}
    <div class="tot"><span class="mu">Total</span><b class="num">${money(o.total)}</b></div>
    ${o.note ? `<p class="sm"><b>Nota:</b> ${esc(o.note)}</p>` : ''}
    ${o.local ? '<div class="fixed">📴 Sin conexión: los cambios se mandan solos a la PC al volver. El PDF sale con la PC.</div>' : ''}
    <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:6px">${o.local ? '' : `<button class="btn sm" id="dpdf">${icon('file', 18)} PDF</button>`}${telBtn(o.phone)}${waBtn(o.wa, 'Mandar por WhatsApp')}
      ${acc.map((a) => `<button class="btn sm ${a.danger ? 'danger' : ''}" data-a="${a.k}">${esc(a.t)}</button>`).join('')}</div>`,
  foot: `<div class="btns">${venta ? `<div class="btns two"><button class="btn" id="caja">${icon('receipt', 20)} A la caja</button><button class="btn main" id="cob">${icon('cart', 20)} Cobrar aquí</button></div>` : ''}
    ${recibir ? `<button class="btn main" id="rec">${icon('down', 20)} Recibir mercancía</button>` : ''}
    ${o.editable ? `<button class="btn" id="ed">${icon('edit', 20)} Modificar</button>` : ''}</div>` });
  const reload = async () => { await L.close(); if (done) await done(); await verDoc(id, done); }; // en orden: la de abajo se refresca antes de volver a abrir esta
  const pdf = $('#dpdf', L.bd);
  if (pdf) pdf.addEventListener('click', () => verDocumento('documento', { id }));
  $$('[data-a]', L.bd).forEach((b) => b.addEventListener('click', () => ocupado(b, async () => {
    const a = DOC_ACC.find((x) => x.k === b.dataset.a);
    if (a.danger && !await dialog({ title: `¿${a.t} ${o.no}?`, text: 'No se puede deshacer.', ok: a.t, danger: true })) return;
    await api('doc_estado', { id, accion: a.k }); vib(30); toast(`${o.no}: listo.`, 'ok');
    if (a.k === 'borrar') { await L.close(); if (done) done(); } else reload();
  })));
  const on = (s, fn) => { const b = $(s, L.ft); if (b) b.addEventListener('click', fn); };
  on('#ed', () => editarDoc(o, reload));
  on('#rec', () => recibirOrden(o, reload));
  on('#caja', (e) => ocupado(e.currentTarget, async () => { const r = await api('doc_a_caja', { id }); vib(40); toast(`«${r.name}» está en la caja de la PC: al cobrarlo queda ${o.kind === 'quote' ? 'facturada' : 'entregado'}.`, 'ok', 4200); }));
  on('#cob', async () => {
    if (S.cart.lines.length && !await dialog({ title: '¿Reemplazar el ticket?', text: 'El ticket del celular tiene productos. Se cambian por los de este documento.', ok: 'Reemplazar' })) return;
    let cli = null;
    if (o.party_id) { try { const c = (await api('cliente', { id: o.party_id })).item; cli = { id: c.id, name: c.name, bal: c.bal, limit: c.limit, rnc: c.rnc }; } catch (e) { cli = { id: o.party_id, name: o.party, bal: 0, limit: 0, rnc: '' }; } }
    S.cart = { lines: o.lines.filter((l) => l.id).map((l) => ({ id: l.id, name: l.name, code: '', unit: l.unit, price: l.list, wprice: 0, qty: l.qty, granel: !Number.isInteger(+l.qty), stock: 0, inv: false,
      pz: Math.abs(l.price - l.list) > 0.005 ? l.price : null })), client: cli, ws: false, src: (o.kind === 'quote' ? 'quote:' : 'order:') + o.id };
    saveCart(); await back(LAYERS.length); go('vender'); verCarrito();
  });
}
// Editor de cotización, pedido u orden de compra: cliente o proveedor, fecha, nota y productos.
async function editarDoc(o, done) {
  const K = DOCS[o.kind], sup = o.kind === 'order_p';
  // price = precio normal (o costo en las órdenes); pz = el precio puesto a mano (descuento) si es otro
  const st = { party_id: o.party_id || '', party: o.party_id ? o.party : '', ws: !!o.ws, lines: (o.lines || []).filter((l) => l.id).map((l) => ({ id: l.id, name: l.name, unit: l.unit, qty: l.qty,
    price: sup ? l.price : l.list, pz: !sup && Math.abs(l.price - l.list) > 0.005 ? l.price : null })) };
  const canPz = sup ? can('costos') : canAny('precio', 'descuento');
  const L = sheet({ title: o.id ? `Modificar ${o.no}` : `${K.one} nueva`, full: true, body: `
    <div class="field"><span>${K.party}</span><button class="pick" id="pp">${icon(sup ? 'store' : 'user', 20)}<span class="grow ell" id="pn"></span><span class="mu">Elegir ›</span></button></div>
    ${!sup ? `<div class="field"><span>Nombre (si no es un cliente guardado)</span><input id="pname" value="${esc(o.pname || '')}" placeholder="Opcional"></div>` : ''}
    <div class="field"><span>${K.d2}</span><input type="date" id="d2" value="${esc(o.date2 || addDays(today(), sup ? 7 : o.kind === 'quote' ? 15 : 3))}"></div>
    ${!sup ? `<label class="toggle"><input type="checkbox" id="ws" ${st.ws ? 'checked' : ''}><span class="sw"></span><span class="grow">Precio por mayor</span></label>` : ''}
    <div class="sec row between"><span>Productos</span><button class="btn sm main" id="add">${icon('plus', 18)} Agregar</button></div><div id="ls"></div>
    <div class="field" style="margin-top:12px"><span>Nota</span><textarea id="note" rows="2">${esc(o.note || '')}</textarea></div>`,
  foot: '<button class="btn main" id="ok">Guardar</button>' });
  const B = L.bd;
  const unit = (l) => (l.pz != null ? l.pz : l.price);
  const paint = () => {
    $('#pn', B).textContent = st.party || (sup ? 'Elige el proveedor' : 'Público en general');
    const tot = st.lines.reduce((a, l) => a + l.qty * unit(l), 0);
    $('#ls', B).innerHTML = st.lines.length ? st.lines.map((l, i) => `<div class="line"><div><div class="nm">${esc(l.name)}</div>
      <button class="sm ${canPz ? 'bluec' : 'mu'}" data-pz="${i}" style="padding:4px 0">${money(unit(l))} / ${esc(l.unit)}${canPz ? ' · cambiar' : ''}</button></div>
      <div class="b num" style="text-align:right">${money(l.qty * unit(l))}</div>
      <div class="step"><button data-m="${i}">−</button><input data-q="${i}" type="number" step="any" inputmode="decimal" value="${l.qty}"><button data-pl="${i}">+</button></div>
      <button class="sm red" data-del="${i}" style="justify-self:end">Quitar</button></div>`).join('') + `<div class="tot"><span class="mu">Total aprox. (con ITBIS)</span><b class="num">${money(tot)}</b></div>` :
      '<div class="empty" style="padding:18px">Agrega los productos con el botón de arriba.</div>';
    const set = (i, q) => { if (q <= 0) st.lines.splice(i, 1); else st.lines[i].qty = Math.round(q * 1000) / 1000; paint(); };
    $$('[data-m]', B).forEach((b) => b.addEventListener('click', () => set(+b.dataset.m, st.lines[+b.dataset.m].qty - 1)));
    $$('[data-pl]', B).forEach((b) => b.addEventListener('click', () => set(+b.dataset.pl, st.lines[+b.dataset.pl].qty + 1)));
    $$('[data-q]', B).forEach((b) => b.addEventListener('change', () => set(+b.dataset.q, num(b.value))));
    $$('[data-del]', B).forEach((b) => b.addEventListener('click', () => set(+b.dataset.del, 0)));
    $$('[data-pz]', B).forEach((b) => b.addEventListener('click', async () => {
      if (!canPz) return toast(sup ? 'Tu usuario no ve los costos.' : 'Tu usuario no puede cambiar precios.', 'err');
      const l = st.lines[+b.dataset.pz];
      const v = await dialog({ title: sup ? 'Costo por unidad' : 'Precio por unidad', text: sup ? 'Lo que cobra el proveedor (con ITBIS).' : `Precio normal ${money(l.price)}. ${can('precio') ? '' : 'Solo puedes bajarlo.'} Nunca baja del costo.`, input: { type: 'number', value: unit(l) }, ok: 'Poner' });
      if (v === null || num(v) <= 0) return;
      const n = r2(num(v));
      if (!sup && n > l.price && !can('precio')) return toast('Tu usuario solo puede hacer descuentos.', 'err');
      l.pz = Math.abs(n - l.price) < 0.005 ? null : n; paint();
    }));
  };
  const priceOf = (p) => (sup ? (p.cost || 0) : st.ws && p.wprice > 0 ? p.wprice : p.price);
  $('#pp', B).addEventListener('click', async () => {
    if (sup) { const s = await elegirProveedor(); if (s) { st.party_id = s.id; st.party = s.name; paint(); } }
    else elegirCliente((c) => { st.party_id = c ? c.id : ''; st.party = c ? c.name : ''; paint(); });
  });
  const ws = $('#ws', B);
  if (ws) ws.addEventListener('change', () => { st.ws = ws.checked; toast('Los productos que agregues usan ' + (st.ws ? 'el precio por mayor.' : 'el precio normal.'), '', 2200); });
  $('#add', B).addEventListener('click', async () => {
    const p = await elegirProducto();
    if (!p) return;
    let q = 1;
    if (p.granel) { const v = await dialog({ title: p.name, text: `¿Cuánto? (${esc(p.unit)})`, input: { type: 'number', value: 1 }, ok: 'Agregar' }); if (v === null || num(v) <= 0) return; q = num(v); }
    const l = st.lines.find((x) => x.id === p.id);
    if (l) l.qty = Math.round((l.qty + q) * 1000) / 1000; else st.lines.push({ id: p.id, name: p.name, unit: p.unit, qty: q, price: priceOf(p), pz: null });
    vib(20); paint();
  });
  $('#ok', L.ft).addEventListener('click', (e) => ocupado(e.currentTarget, async () => {
    if (!st.lines.length) return toast('Agrega al menos un producto.', 'err');
    if (sup && !st.party_id) return toast('Elige el proveedor.', 'err');
    const r = await api('doc_guardar', { id: o.id || '', kind: o.kind, party_id: st.party_id, pname: $('#pname', B) ? $('#pname', B).value : '', date2: $('#d2', B).value,
      note: $('#note', B).value, ws: st.ws, lines: st.lines.map((l) => ({ id: l.id, qty: l.qty, price: l.pz != null ? l.pz : (sup ? l.price : null) })) });
    vib([30, 50, 60]); toast(`${r.no} guardada por ${money(r.total)}.`, 'ok');
    await L.close(); if (done) done(r.id);
  }));
  paint();
}
function recibirOrden(o, done) {
  const F = [];
  if (can('costos')) F.push({ k: 'cost', t: 'Actualizar el costo de los productos con el de esta orden', type: 'check', def: true });
  F.push({ k: 'bill', t: 'Crear la factura por pagar (CxP) del proveedor', type: 'check', def: true }, { k: 'ncf', t: 'NCF de la factura del proveedor', ph: 'B0100000001' },
    { k: 'due', t: 'Vence', type: 'date', def: addDays(today(), 30) });
  formSheet({ title: `Recibir ${o.no}`, sub: `${esc(o.party)} · ${money(o.total)}`, F, ok: 'Recibir en el inventario',
    extra: `<p class="sm mu">Revisa que llegó todo. Si llegó distinto (cantidad o costo), primero corrige la orden con «Modificar».</p>`,
    save: async (d) => { const r = await api('recibir', { id: o.id, ...d }); vib([30, 50, 60]); beep(); toast(`Orden ${r.no} recibida.${r.bill ? ' Factura creada en CxP.' : ''}`, 'ok', 3500); setTimeout(() => done && done(), 280); } });
}
async function verSugerido(done) {
  let r;
  try { r = await api('sugerido', {}); } catch (e) { return fail(e); }
  const by = {};
  r.items.forEach((x, i) => { (by[x.sup] = by[x.sup] || []).push([x, i]); });
  const L = sheet({ title: 'Pedido sugerido', sub: 'Según lo vendido en 30 días, para cubrir 15 días más el mínimo', full: true, body: r.items.length ? Object.entries(by).map(([s, X]) => `<div class="sec">${esc(s)}</div>
    <div class="list">${X.map(([x, i]) => `<div class="it"><input type="checkbox" data-ck="${i}" checked style="width:22px;height:22px;flex:none">
      <div class="grow"><div class="tt">${esc(x.name)}</div><div class="ss">Hay ${qf(x.stock)} · mín. ${qf(x.min)} · ${qf(x.daily)}/día${x.onorder ? ' · pedido ' + qf(x.onorder) : ''} · ${esc(x.why)}</div></div>
      <input data-qq="${i}" type="number" step="any" inputmode="decimal" value="${x.qty}" class="num" style="width:76px"></div>`).join('')}</div>`).join('') :
    '<div class="empty"><span class="big">👍</span>No hace falta comprar nada por ahora.</div>',
  foot: r.items.length ? '<button class="btn main" id="ok">Crear órdenes en borrador</button>' : '' });
  if (!r.items.length) return;
  $('#ok', L.ft).addEventListener('click', (e) => ocupado(e.currentTarget, async () => {
    const items = r.items.map((x, i) => ({ id: x.id, sid: x.sid, qty: $(`[data-ck="${i}"]`, L.bd).checked ? num($(`[data-qq="${i}"]`, L.bd).value) : 0 })).filter((x) => x.qty > 0);
    const o = await api('sugerido_crear', { items });
    toast(`${o.items.length} orden(es) creada(s) en borrador: ${o.items.map((x) => x.no).join(', ')}`, 'ok', 4500);
    await L.close(); if (done) done();
  }));
}

// ---------- SEGUIMIENTO (CRM) ----------
const ACTS = ['Llamada', 'WhatsApp', 'Visita', 'Correo', 'Reunión', 'Nota'];
function verCRM() {
  if (!soloPC()) return;
  const L = sheet({ title: 'Seguimiento de clientes', full: true, body: `<div class="seg" style="margin-bottom:10px"><button data-v="seg" class="on">Pendientes</button><button data-v="cli">Clientes</button></div><div id="cr"></div>`,
    foot: `<button class="btn main" id="nw">${icon('chat', 20)} Anotar un contacto</button>` });
  let vista = 'seg', segSel = '';
  const load = async () => {
    const out = $('#cr', L.bd);
    out.innerHTML = loading();
    let r;
    try { r = await api('crm', { seg: segSel }); } catch (e) { return fail(e); }
    if (vista === 'seg') {
      out.innerHTML = r.items.length ? `<div class="list">${r.items.map((a) => `<div class="it"><div class="av" style="font-size:16px">${a.late ? '⏰' : a.today ? '📌' : '📅'}</div>
        <div class="grow"><div class="tt ell">${esc(a.client)}</div><div class="ss">${esc(a.tipo)}: ${esc(a.note)}</div>
        <div class="ss ${a.late ? 'red' : a.today ? 'amber' : ''}">${a.late ? 'Atrasado · ' : a.today ? 'Hoy · ' : ''}${dmy(a.next)}</div></div>
        <div class="rr" style="display:flex;flex-direction:column;gap:6px"><button class="btn sm" data-h="${esc(a.id)}">✓ Hecho</button>
        <button class="btn sm" data-o="${esc(a.client_id)}">Ver</button></div></div>`).join('')}</div>` : '<div class="empty"><span class="big">✅</span>No hay seguimientos pendientes.</div>';
    } else {
      out.innerHTML = `<div class="pills"><button class="pill ${segSel ? '' : 'on'}" data-s="">Todos</button>
        ${Object.entries(r.segs).map(([k, n]) => `<button class="pill ${segSel === k ? 'on' : ''}" data-s="${esc(k)}"><i style="background:${r.colores[k]}"></i>${esc(k)} ${n}</button>`).join('')}</div>
        <div class="list">${r.clientes.map((c) => `<button class="it" data-o="${esc(c.id)}"><div class="av" style="background:${r.colores[c.seg]}22;color:${r.colores[c.seg]}">${esc(initials(c.name))}</div>
        <div class="grow"><div class="tt ell">${esc(c.name)}</div><div class="ss">${esc(c.seg)} · ${c.n} compra(s)${c.last ? ' · última ' + dmy(c.last) : ''}</div></div>
        <div class="rr"><div class="b num">${money(c.tot)}</div>${c.bal > 0.004 ? `<div class="ss amber">debe ${money(c.bal)}</div>` : ''}</div></button>`).join('')}</div>`;
      $$('[data-s]', out).forEach((b) => b.addEventListener('click', () => { segSel = b.dataset.s; load(); }));
    }
    $$('[data-h]', out).forEach((b) => b.addEventListener('click', () => ocupado(b, async () => { await api('crm_hecho', { id: b.dataset.h }); vib(30); toast('Seguimiento hecho.', 'ok'); load(); })));
    $$('[data-o]', out).forEach((b) => b.addEventListener('click', () => verCliente(b.dataset.o, load)));
  };
  $$('[data-v]', L.bd).forEach((b) => b.addEventListener('click', () => { vista = b.dataset.v; $$('[data-v]', L.bd).forEach((x) => x.classList.toggle('on', x === b)); load(); }));
  $('#nw', L.ft).addEventListener('click', () => anotarCRM(null, load));
  load();
}
function anotarCRM(c, done) {
  const st = { c };
  const F = [{ k: 'tipo', t: 'Cómo fue el contacto', type: 'sel', opts: ACTS.map((a) => [a, a]), def: 'Llamada' }, { k: 'note', t: 'Qué se habló *', type: 'area', ph: 'Ej.: quiere precio de varilla para la obra' },
    { k: 'next', t: 'Próximo seguimiento (opcional)', type: 'date' }];
  const L = formSheet({ title: 'Anotar contacto', F, ok: 'Guardar',
    extra: `<div class="field"><span>Cliente</span><button class="pick" id="cc">${icon('user', 20)}<span class="grow ell" id="cn">${c ? esc(c.name) : 'Elige el cliente'}</span><span class="mu">›</span></button></div>
      <div class="pills" style="margin-top:-4px" id="qd">${[['Mañana', 1], ['En 3 días', 3], ['En una semana', 7], ['En un mes', 30]].map(([t, n]) => `<button class="pill" data-n="${n}">${t}</button>`).join('')}</div>`,
    save: async (d) => {
      if (!st.c) { toast('Elige el cliente.', 'err'); return false; }
      if (!d.note) { toast('Escribe una nota.', 'err'); return false; }
      await api('crm_guardar', { ...d, client_id: st.c.id }); vib(30); toast('Contacto anotado.', 'ok'); setTimeout(() => done && done(), 280);
    } });
  $('#cc', L.bd).addEventListener('click', () => elegirCliente((x) => { if (x) { st.c = x; $('#cn', L.bd).textContent = x.name; } }, true));
  $$('[data-n]', L.bd).forEach((b) => b.addEventListener('click', () => { $('#f-next', L.bd).value = addDays(today(), +b.dataset.n); vib(10); }));
  // la fila de fechas rápidas va justo encima del campo de la fecha
  const nx = $('#f-next', L.bd).closest('.field');
  nx.after($('#qd', L.bd));
}

// ---------- PRODUCTOS ----------
async function editarProducto(id, done) {
  if (!soloPC()) return;
  let D, p = {};
  try { D = await api('producto_datos'); if (id) p = (await api('producto_ficha', { id })).item; } catch (e) { return fail(e); }
  const F = [
    { k: 'name', t: 'Descripción *' }, { k: 'code', t: 'Código (o escanéalo)' },
    { k: 'dept', t: 'Departamento', ph: 'Ej.: Plomería', def: 'General' },
    { k: 'sell', t: 'Se vende por', type: 'sel', opts: [['unidad', 'Unidad (entero)'], ['granel', 'Granel (peso o medida, con decimales)']], def: 'unidad' },
    { k: 'unit', t: 'Unidad de medida (DGII)', type: 'sel', opts: D.units.map((u) => [u.c, u.t]), def: 43 },
    { k: 'bs', t: 'Bien o servicio', type: 'sel', opts: [[1, 'Bien'], [2, 'Servicio']], def: 1 },
    ...(D.costos ? [{ k: 'cost', t: 'Costo (con ITBIS)', type: 'num' }] : []),
    { k: 'price', t: 'Precio de venta (con ITBIS)', type: 'num' }, { k: 'wprice', t: 'Precio por mayor (0 = no tiene)', type: 'num' },
    { k: 'tax', t: 'ITBIS', type: 'sel', opts: D.tax.map((x) => [x.k, x.t]), def: '18' },
    { k: 'inv', t: 'Lleva inventario', type: 'check', def: true },
    { k: 'stock', t: id ? 'Existencia (cambiarla deja un ajuste)' : 'Existencia inicial', type: 'num', def: 0 },
    { k: 'min', t: 'Mínimo (avisa cuando quede poco)', type: 'num', def: 0 },
    { k: 'sup', t: 'Proveedor habitual', type: 'sel', opts: [['', '—'], ...D.sups.map((s) => [s.id, s.name])], def: '' },
  ];
  const L = formSheet({ title: id ? 'Modificar producto' : 'Nuevo producto', F, v: p, ok: 'Guardar producto',
    extra: `<datalist id="dl-dep">${D.depts.map((d) => `<option value="${esc(d)}">`).join('')}</datalist>`,
    save: async (d) => {
      if (!d.name) { toast('Escribe la descripción.', 'err'); return false; }
      if (id && !can('inventario')) delete d.stock;
      const r = await api('producto_guardar', { ...d, id: id || '' }); vib(30); toast(`«${r.name}» guardado.`, 'ok'); setTimeout(() => done && done(r.id), 280);
    } });
  $('#f-dept', L.bd).setAttribute('list', 'dl-dep');
  if (id && !can('inventario')) $('#f-stock', L.bd).disabled = true;
  // escanear el código
  const code = $('#f-code', L.bd);
  code.insertAdjacentHTML('afterend', `<button class="btn sm" id="scn" style="margin-top:6px">${icon('scan', 18)} Escanear</button>`);
  $('#scn', L.bd).addEventListener('click', () => scanner({ title: 'Escanea el código del producto', onCode: async (c) => { code.value = c; return { ok: true, text: c }; } }));
}

// ---------- PROVEEDORES ----------
const F_PROV = (cats) => [
  { k: 'name', t: 'Nombre o razón social *' }, { k: 'rnc', t: 'RNC', ph: '9 dígitos' },
  { k: 'cat', t: 'Categoría', type: 'sel', opts: cats.map((c) => [c, c]), def: 'Mercancía' },
  { k: 'contact', t: 'Persona de contacto' }, { k: 'phone', t: 'Teléfono / WhatsApp', type: 'tel' }, { k: 'email', t: 'Correo', type: 'email' },
  { k: 'days', t: 'Días de crédito', type: 'num', def: 30 }, { k: 'addr', t: 'Dirección' }, { k: 'notes', t: 'Notas', type: 'area' },
];
let CATS_PROV = ['Mercancía', 'Materiales de construcción', 'Electricidad', 'Plomería', 'Pinturas', 'Herramientas', 'Servicios', 'Otros'];
async function elegirProveedor() {
  let r;
  try { r = await api('proveedores', {}); } catch (e) { fail(e); return null; }
  CATS_PROV = r.cats;
  return elegirDe({ title: 'Elegir proveedor', items: r.items, match: (s) => `${s.name} ${s.phone}`, empty: 'No hay proveedores. Créalo en Proveedores.',
    render: (s) => `<div class="av">${esc(initials(s.name))}</div><div class="grow"><div class="tt ell">${esc(s.name)}</div><div class="ss">${esc(s.cat)}</div></div>` });
}
function verProveedores() {
  if (!soloPC()) return;
  const L = sheet({ title: 'Proveedores', full: true, body: `<div class="row" style="gap:8px;margin-bottom:12px"><input id="sq" type="search" placeholder="Nombre, RNC o teléfono" class="grow">
    ${canAny('srm', 'ordenes') ? `<button class="btn main sm" id="sn">${icon('plus', 18)} Nuevo</button>` : ''}</div><div id="sl"></div>` });
  let t = 0;
  const load = async () => {
    const out = $('#sl', L.bd);
    let r;
    try { r = await api('proveedores', { q: $('#sq', L.bd).value }); } catch (e) { return fail(e); }
    CATS_PROV = r.cats;
    out.innerHTML = (r.saldo > 0 ? `<div class="change" style="margin-bottom:10px"><span>Les debemos</span><b class="num">${money(r.saldo)}</b></div>` : '') +
      (r.items.length ? `<div class="list">${r.items.map((s) => `<button class="it" data-s="${esc(s.id)}"><div class="av">${esc(initials(s.name))}</div><div class="grow"><div class="tt ell">${esc(s.name)}</div>
      <div class="ss">${esc(s.cat)}${s.phone ? ' · ' + esc(s.phone) : ''}${s.stars !== '—' ? ' · ' + esc(s.stars) : ''}</div></div>
      <div class="rr">${s.saldo > 0.004 ? `<div class="b amber num">${money(s.saldo)}</div><div class="ss">por pagar</div>` : ''}</div></button>`).join('')}</div>` : '<div class="empty"><span class="big">🏪</span>No hay proveedores.</div>');
    $$('[data-s]', out).forEach((b) => b.addEventListener('click', () => verProveedor(b.dataset.s, load)));
  };
  $('#sq', L.bd).addEventListener('input', () => { clearTimeout(t); t = setTimeout(load, 220); });
  const sn = $('#sn', L.bd);
  if (sn) sn.addEventListener('click', () => editarProveedor(null, load));
  load();
}
function editarProveedor(s, done) {
  formSheet({ title: s ? 'Datos del proveedor' : 'Nuevo proveedor', F: F_PROV(CATS_PROV), v: s || {},
    save: async (d) => { const r = await api('proveedor_guardar', { ...d, id: s ? s.id : '' }); toast(`${r.name} guardado.`, 'ok'); setTimeout(() => done && done(r.id), 280); } });
}
async function verProveedor(id, done) {
  let s;
  try { s = (await api('proveedor', { id })).item; } catch (e) { return fail(e); }
  const L = sheet({ title: s.name, sub: `${esc(s.cat)}${s.rnc ? ' · RNC ' + esc(s.rnc) : ''}`, full: true, body: `
    <div class="kv"><div><div class="t">Les debemos</div><div class="v ${s.saldo > 0 ? 'amber' : ''}">${money(s.saldo)}</div></div><div><div class="t">Comprado</div><div class="v">${money(s.compras)}</div></div>
      <div><div class="t">Entregas a tiempo</div><div class="v">${pct(s.ontime)}</div></div><div><div class="t">Calificación</div><div class="v">${esc(s.stars)}</div></div></div>
    <div class="row" style="gap:8px;flex-wrap:wrap;margin:10px 0">${telBtn(s.phone)}${waBtn(s.wa)}${canAny('srm', 'ordenes') ? `<button class="btn sm" id="ed">${icon('edit', 18)} Datos</button>` : ''}
      ${can('ordenes') ? `<button class="btn sm main" id="no">${icon('plus', 18)} Orden de compra</button>` : ''}${canAny('srm', 'cxp') ? `<button class="btn sm" id="es">${icon('file', 18)} Estado de cuenta</button>` : ''}</div>
    ${s.contact || s.addr || s.email ? `<div class="card sm">${s.contact ? row('Contacto', esc(s.contact)) : ''}${s.addr ? row('Dirección', esc(s.addr)) : ''}${s.email ? row('Correo', esc(s.email)) : ''}${row('Crédito', s.days + ' días')}</div>` : ''}
    ${s.bills.length ? `<div class="sec">Facturas por pagar</div><div class="list">${s.bills.map(billRow).join('')}</div>` : ''}
    ${s.orders.length ? `<div class="sec">Órdenes de compra</div><div class="list">${s.orders.map(docRow).join('')}</div>` : ''}
    ${s.freq.length ? `<div class="sec">Lo que se le pide seguido</div><div class="list">${s.freq.map((f) => `<div class="it"><div class="grow"><div class="tt">${esc(f.name)}</div>
      <div class="ss">en ${f.veces} de ${f.de} órdenes · última ${qf(f.qty)}</div></div>${f.price != null ? `<div class="rr num">${money(f.price)}</div>` : ''}</div>`).join('')}</div>` : ''}` });
  const reload = async () => { await L.close(); if (done) await done(); await verProveedor(id, done); }; // en orden: la de abajo se refresca antes de volver a abrir esta
  const on = (q, fn) => { const b = $(q, L.bd); if (b) b.addEventListener('click', fn); };
  on('#ed', () => editarProveedor(s, reload));
  on('#no', () => editarDoc({ kind: 'order_p', party_id: s.id, party: s.name }, reload));
  on('#es', () => verDocumento('estado_proveedor', { id: s.id }));
  $$('[data-doc]', L.bd).forEach((b) => b.addEventListener('click', () => verDoc(b.dataset.doc, reload)));
  $$('[data-bill]', L.bd).forEach((b) => b.addEventListener('click', () => { if (can('cxp')) pagarFactura(s.bills.find((x) => x.id === b.dataset.bill), reload); }));
}

// ---------- CUENTAS POR PAGAR ----------
function billRow(b) {
  return `<button class="it" data-bill="${esc(b.id)}"><div class="grow"><div class="tt ell">${esc(b.sup)}${b.ncf ? ' · ' + esc(b.ncf) : ''}</div>
    <div class="ss ell">${esc(b.desc || 'Factura')} · vence ${dmy(b.due)}</div></div>
    <div class="rr"><div class="pr num ${b.bal > 0.004 ? 'amber' : ''}">${money(b.bal > 0.004 ? b.bal : b.total)}</div>${badge(b.status.startsWith('Vencida') ? b.status : b.status)}</div></button>`;
}
let CXP = null; // listas (formas de pago, categorías, proveedores) de la última consulta
function verCxP() {
  if (!soloPC()) return;
  const L = sheet({ title: 'Cuentas por pagar', full: true, body: `<div id="cx"></div>`, foot: `<button class="btn main" id="nb">${icon('plus', 20)} Registrar factura de proveedor</button>` });
  let cual = 'pend';
  const load = async () => {
    const out = $('#cx', L.bd);
    let r;
    try { r = CXP = await api('cxp', { cual }); } catch (e) { return fail(e); }
    out.innerHTML = `<div class="hero-k" style="padding:14px"><div class="lab">Les debemos a los proveedores</div><div class="val num" style="font-size:28px">${money(r.total)}</div>
      <div class="chips">${r.vencido > 0 ? `<span class="chip down">Vencido ${money(r.vencido)}</span>` : '<span class="chip up">Nada vencido</span>'}</div></div>
      <div class="row" style="gap:8px;margin-bottom:10px"><button class="btn sm" id="cpd">${icon('file', 18)} Antigüedad en PDF</button><button class="btn sm" id="cxl">${icon('book', 18)} Excel</button></div>
      ${r.aging.length ? `<div class="card"><h3>Antigüedad por proveedor</h3>${r.aging.map((a) => `<div style="margin:8px 0"><div class="row between sm"><b class="ell">${esc(a.name)}</b><b class="num">${money(a.tot)}</b></div>
        <div class="stack" style="margin-top:4px">${a.b.map((v, i) => `<i style="width:${v / a.tot * 100}%;background:${['#1e7a3c', '#f2b01e', '#f28a1e', '#d9541e', '#b3261e'][i]}"></i>`).join('')}</div></div>`).join('')}
        <div class="legend">${r.buckets.map((t, i) => `<div><s style="background:${['#1e7a3c', '#f2b01e', '#f28a1e', '#d9541e', '#b3261e'][i]}"></s>${esc(t)}</div>`).join('')}</div></div>` : ''}
      <div class="seg" style="margin-bottom:10px">${[['pend', 'Pendientes'], ['venc', 'Vencidas'], ['all', 'Todas']].map(([k, t]) => `<button data-c="${k}" class="${cual === k ? 'on' : ''}">${t}</button>`).join('')}</div>
      ${r.items.length ? `<div class="list">${r.items.map(billRow).join('')}</div>` : '<div class="empty"><span class="big">✅</span>No hay facturas aquí.</div>'}`;
    $$('[data-c]', out).forEach((b) => b.addEventListener('click', () => { cual = b.dataset.c; load(); }));
    $('#cpd', out).addEventListener('click', () => verDocumento('cxp'));
    $('#cxl', out).addEventListener('click', (e) => ocupado(e.currentTarget, () => excelDe('cxp')));
    $$('[data-bill]', out).forEach((b) => b.addEventListener('click', () => verFactura(r.items.find((x) => x.id === b.dataset.bill), load)));
  };
  $('#nb', L.ft).addEventListener('click', () => nuevaFactura(load));
  load();
}
function verFactura(b, done) {
  const L = sheet({ title: b.sup, sub: `${b.ncf ? esc(b.ncf) + ' · ' : ''}${dmy(b.date)}`, body: `${badge(b.status)}
    <div style="margin-top:10px">${row('Descripción', esc(b.desc || '—'))}${row('Vence', dmy(b.due))}${row('Total', money(b.total))}${row('Pagado', money(b.paid))}</div>
    <div class="tot"><span class="mu">Saldo</span><b class="num">${money(b.bal)}</b></div>
    ${b.pays.length ? `<div class="sec">Pagos</div>${b.pays.map((p) => row(`${dmy(p.date)} · ${esc(p.pago)}${p.note ? ' · ' + esc(p.note) : ''}`, money(p.amount))).join('')}` : ''}`,
  foot: b.bal > 0.004 ? `<button class="btn main" id="pg">${icon('wallet', 20)} Registrar pago</button>` : '' });
  const pg = $('#pg', L.ft);
  if (pg) pg.addEventListener('click', () => pagarFactura(b, async () => { await L.close(); if (done) done(); }));
}
async function pagarFactura(b, done) {
  if (!CXP) { try { CXP = await api('cxp', {}); } catch (e) { return fail(e); } }
  formSheet({ title: `Pagar a ${b.sup}`, extra: `<div class="change"><span>Saldo de la factura</span><b class="num">${money(b.bal)}</b></div>`, ok: 'Registrar pago',
    F: [{ k: 'amount', t: 'Monto que se paga', type: 'num', def: b.bal }, { k: 'pago', t: 'Forma de pago', type: 'sel', opts: CXP.pagos.map((p) => [p, p]), def: 'Transferencia' },
      { k: 'date', t: 'Fecha', type: 'date', def: today() }, { k: 'note', t: 'Nota (núm. de transferencia o cheque…)' }],
    save: async (d) => {
      if (d.pago === 'Efectivo de la caja' && !await dialog({ title: 'Sale de la caja', text: `Se registra una salida de efectivo de ${money(d.amount)} en el corte.`, ok: 'Seguir' })) return false;
      const r = await api('cxp_pagar', { ...d, id: b.id }); vib(30); toast(`Pago registrado. Saldo: ${money(r.bal)}`, 'ok'); setTimeout(() => done && done(), 280);
    } });
}
async function nuevaFactura(done) {
  if (!CXP) { try { CXP = await api('cxp', {}); } catch (e) { return fail(e); } }
  if (!CXP.sups.length) return toast('Primero crea el proveedor (Proveedores).', 'err');
  const F = [{ k: 'supplier_id', t: 'Proveedor', type: 'sel', opts: CXP.sups.map((s) => [s.id, s.name]) }, { k: 'ncf', t: 'NCF', ph: 'B0100000001' },
    { k: 'desc', t: 'Descripción', ph: 'Ej.: flete, mercancía, luz' }, { k: 'cat', t: 'Es de', type: 'sel', opts: CXP.cats.map((c) => [c.k, c.t]), def: '1104' },
    { k: 'date', t: 'Fecha de la factura', type: 'date', def: today() }, { k: 'due', t: 'Vence', type: 'date' },
    { k: 'total', t: 'Total (con ITBIS)', type: 'num' }, { k: 'itbis', t: 'ITBIS incluido', type: 'num', hint: 'Pulsa «18 %» para calcularlo del total.' }];
  const L = formSheet({ title: 'Factura de proveedor', F, ok: 'Guardar factura',
    save: async (d) => { await api('cxp_nueva', d); vib(30); toast('Factura registrada.', 'ok'); setTimeout(() => done && done(), 280); } });
  const it = $('#f-itbis', L.bd);
  it.insertAdjacentHTML('afterend', '<div class="row" style="gap:8px;margin-top:6px"><button class="btn sm" id="i18">18 %</button><button class="btn sm" id="i0">0</button></div>');
  $('#i18', L.bd).addEventListener('click', () => { const t = num($('#f-total', L.bd).value); it.value = r2(t - t / 1.18); });
  $('#i0', L.bd).addEventListener('click', () => { it.value = 0; });
  const due = () => { const s = CXP.sups.find((x) => x.id === $('#f-supplier_id', L.bd).value); $('#f-due', L.bd).value = addDays($('#f-date', L.bd).value || today(), s ? s.days : 30); };
  $('#f-supplier_id', L.bd).addEventListener('change', due);
  $('#f-date', L.bd).addEventListener('change', due);
  due();
}

// ---------- CORTE DE CAJA ----------
function verCorte() {
  if (!soloPC()) return;
  const st = { per: 'turno', date: today(), user: '' };
  const L = sheet({ title: 'Corte de caja', full: true, body: '<div id="ct"></div>', foot: '<div id="cf"></div>' });
  const load = async () => {
    const out = $('#ct', L.bd);
    let r;
    try { r = await api('corte', st); } catch (e) { return fail(e); }
    const c = r.c;
    const otras = Object.keys(c.by).filter((m) => m !== 'Efectivo' && (c.by[m] || c.ab[m]));
    out.innerHTML = `<div class="seg" style="margin-bottom:8px"><button data-p="turno" class="${st.per === 'turno' ? 'on' : ''}">Turno actual</button><button data-p="dia" class="${st.per === 'dia' ? 'on' : ''}">Un día</button></div>
      <div class="row" style="gap:8px;margin-bottom:10px">${st.per === 'dia' ? `<input type="date" id="cd" value="${st.date}">` : ''}
        <select id="cu"><option value="">Todos los usuarios</option>${r.users.map((u) => `<option ${u === st.user ? 'selected' : ''}>${esc(u)}</option>`).join('')}</select></div>
      <div class="sm mu" style="margin-bottom:8px">${esc(r.txt)}</div>
      <div class="hero-k" style="padding:14px"><div class="lab">Dinero que debe haber en la caja</div><div class="val num" style="font-size:30px">${money(c.exp)}</div>
        <div class="chips"><span class="chip">${c.n} venta(s)</span><span class="chip">Vendido ${money(c.total)}</span>${c.gan != null ? `<span class="chip">Ganancia ${money(c.gan)}</span>` : ''}</div></div>
      <div class="card"><h3>Efectivo</h3>${row('Fondo de caja', money(c.fondo))}${row('Ventas en efectivo', money(c.by.Efectivo))}${row('Abonos en efectivo', money(c.ab.Efectivo))}
        ${row('Entradas', money(c.ent))}${row('Salidas', c.sal ? '−' + money(c.sal) : money(0), c.sal ? 'red' : '')}${c.devEf ? row('Devoluciones y cancelaciones', '−' + money(c.devEf), 'red') : ''}
        <div class="tot"><span class="mu">Esperado</span><b class="num">${money(c.exp)}</b></div></div>
      ${otras.length ? `<div class="card"><h3>Otras formas de pago (no están en la caja)</h3>${otras.map((m) => row(`Ventas ${m.toLowerCase()}`, money(c.by[m])) + (c.ab[m] ? row(`Abonos ${m.toLowerCase()}`, money(c.ab[m])) : '')).join('')}
        ${Object.entries(c.dev).filter(([m]) => m !== 'Efectivo').map(([m, v]) => row(`Devoluciones ${m.toLowerCase()}`, '−' + money(v), 'red')).join('')}</div>` : ''}
      ${c.nc || c.nd ? `<div class="sm mu" style="margin:-4px 4px 10px">${c.nc} cancelada(s) · ${c.nd} devolución(es)</div>` : ''}
      ${c.depts.length ? `<div class="card"><h3>Por departamento</h3>${c.depts.map((d) => row(esc(d.name), money(d.amt))).join('')}</div>` : ''}
      ${c.cash.length ? `<div class="sec">Entradas y salidas</div><div class="list">${c.cash.map((x) => `<div class="it"><div class="grow"><div class="tt sm">${esc(x.note || (x.type === 'entrada' ? 'Entrada' : 'Salida'))}</div>
        <div class="ss">${fechaHora(x.ts)} · ${esc(x.cajero)}</div></div><div class="rr b num ${x.type === 'salida' ? 'red' : 'green'}">${x.type === 'salida' ? '−' : '+'}${money(x.amount)}</div></div>`).join('')}</div>` : ''}
      ${r.hist.length ? `<div class="sec">Cortes anteriores</div><div class="list">${r.hist.map((h) => `<button class="it" data-h="${esc(h.id)}"><div class="grow"><div class="tt sm">${fechaHora(h.ts)} · ${esc(h.cajero)}</div>
        <div class="ss">Esperado ${money(h.exp)} · contado ${money(h.counted)}</div></div><div class="rr b num ${Math.abs(h.diff) < 0.005 ? 'green' : 'red'}">${Math.abs(h.diff) < 0.005 ? 'Cuadró' : (h.diff > 0 ? '+' : '−') + money(Math.abs(h.diff))}</div></button>`).join('')}</div>` : ''}`;
    $('#cf', L.ft).innerHTML = `<div class="btns ${r.turno && S.me.printer ? 'two' : ''}" style="grid-template-columns:auto 1fr">${S.me.printer ? `<button class="btn" id="pr">${icon('print', 20)}${r.turno ? '' : ' Imprimir el cuadre'}</button>` : ''}
      ${r.turno ? `<button class="btn main" id="hc">${icon('check', 20)} Hacer el corte</button>` : ''}</div>`;
    $$('[data-p]', out).forEach((b) => b.addEventListener('click', () => { st.per = b.dataset.p; load(); }));
    const cd = $('#cd', out);
    if (cd) cd.addEventListener('change', () => { st.date = cd.value; load(); });
    $('#cu', out).addEventListener('change', (e) => { st.user = e.target.value; load(); });
    $$('[data-h]', out).forEach((b) => b.addEventListener('click', () => ocupado(b, async () => { if (!S.me.printer) return toast('La PC no tiene impresora configurada.', 'err'); toast((await api('corte_imprimir', { id: b.dataset.h })).msg, 'ok'); })));
    const pr = $('#pr', L.ft);
    if (pr) pr.addEventListener('click', (e) => ocupado(e.currentTarget, async () => toast((await api('corte_imprimir', st)).msg, 'ok')));
    const hc = $('#hc', L.ft);
    if (hc) hc.addEventListener('click', () => hacerCorte(c, r.keep, load));
  };
  load();
}
function hacerCorte(c, keep, done) {
  const L = formSheet({ title: 'Hacer el corte', ok: 'Cerrar el turno',
    extra: `<div class="change"><span>Debe haber</span><b class="num">${money(c.exp)}</b></div><div class="change" id="df" style="margin-top:8px"><span>Escribe lo que contaste</span><b></b></div>`,
    F: [{ k: 'counted', t: 'Dinero contado en la caja', type: 'num' }, { k: 'keep', t: 'Dejar de fondo para el próximo turno', type: 'num', def: keep },
      { k: 'note', t: 'Nota', ph: 'Opcional' }, ...(S.me.printer ? [{ k: 'print', t: 'Imprimir el corte en la caja', type: 'check', def: true }] : [])],
    save: async (d) => {
      if (!await dialog({ title: '¿Hacer el corte?', text: `Contado ${money(d.counted)} · esperado ${money(c.exp)}. Empieza un turno nuevo.`, ok: 'Hacer el corte' })) return false;
      const r = await api('corte_hacer', { ...d, print: !!d.print });
      vib([30, 50, 60]); beep(Math.abs(r.diff) < 0.005);
      toast(Math.abs(r.diff) < 0.005 ? 'Corte guardado: la caja cuadró ✔' : `Corte guardado. ${r.diff > 0 ? 'Sobrante' : 'Faltante'} ${money(Math.abs(r.diff))}`, Math.abs(r.diff) < 0.005 ? 'ok' : '', 4500);
      setTimeout(() => done && done(), 280);
    } });
  const inp = $('#f-counted', L.bd), df = $('#df', L.bd);
  inp.addEventListener('input', () => {
    if (inp.value === '') { df.className = 'change'; df.innerHTML = '<span>Escribe lo que contaste</span><b></b>'; return; }
    const d = r2(num(inp.value) - c.exp);
    df.className = 'change' + (Math.abs(d) < 0.005 ? '' : ' bad');
    df.innerHTML = Math.abs(d) < 0.005 ? '<span>Caja cuadrada ✔</span><b></b>' : `<span>${d > 0 ? 'Sobrante' : 'Faltante'}</span><b class="num">${money(Math.abs(d))}</b>`;
  });
}
function movCaja(type) {
  if (!soloPC()) return;
  formSheet({ title: type === 'entrada' ? 'Entrada de efectivo' : 'Salida de efectivo', ok: 'Registrar',
    F: [{ k: 'amount', t: 'Cantidad', type: 'num' }, { k: 'note', t: type === 'salida' ? 'Concepto' : 'Comentario', ph: type === 'salida' ? 'Ej.: pago al camión de la arena' : 'Ej.: fondo de caja, cambio' }],
    save: async (d) => {
      if (d.amount <= 0) { toast('Escribe la cantidad.', 'err'); return false; }
      await api('caja_mov', { ...d, type }); vib(30); toast(`${type === 'entrada' ? 'Entrada' : 'Salida'} de ${money(d.amount)} registrada.`, 'ok');
    } });
}

// ---------- DEVOLUCIONES Y CANCELACIONES (desde el detalle de una venta) ----------
async function devolucion(id) {
  if (!soloPC()) return;
  let r;
  try { r = await api('devolucion_info', { id }); } catch (e) { return fail(e); }
  const s = r.item, anyLeft = s.lines.some((l) => l.left > 0);
  const L = sheet({ title: `Devolución · ${s.no}`, sub: `${esc(s.client || 'Público en general')} · ${money(s.total)} · ${esc(s.pm)}`, full: true, body: `
    ${s.returns.length ? `<div class="sm mu" style="margin-bottom:8px">Ya tiene: ${s.returns.map((x) => `${esc(x.no)} (${money(-x.total)})`).join(', ')}</div>` : ''}
    ${r.dev && anyLeft ? `<div class="sec">¿Qué devuelve el cliente?</div>${s.lines.map((l) => `<div class="row between" style="padding:8px 0;border-bottom:1px solid var(--line)">
      <div class="grow"><div class="b">${esc(l.name)}</div><div class="sm mu">Compró ${qf(l.qty)} ${esc(l.unit)}${l.ya ? ` · ya devolvió ${qf(l.ya)}` : ''} · ${money(l.each)} c/u</div></div>
      ${l.left > 0 ? `<div class="step"><button data-dm="${l.i}">−</button><input data-dq="${l.i}" data-max="${l.left}" data-each="${l.each}" type="number" step="any" inputmode="decimal" value="0"><button data-dp="${l.i}">+</button></div>` : '<span class="badge gray">devuelto</span>'}</div>`).join('')}
      <div class="field" style="margin-top:12px"><span>Motivo</span><select id="why">${r.motivos.map((m) => `<option>${esc(m)}</option>`).join('')}</select></div>
      ${S.me.printer ? '<label class="toggle"><input type="checkbox" id="dpr"><span class="sw"></span><span class="grow">Imprimir el comprobante en la caja</span></label>' : ''}
      <div class="change" id="dt"><span>A devolver</span><b class="num">${money(0)}</b></div>` : r.dev ? '<div class="empty">Ya se devolvió todo de esta venta.</div>' : ''}
    ${r.cancel && s.can_cancel ? `<div class="card" style="margin-top:14px"><b>Cancelar toda la venta</b><p class="sm mu">La mercancía vuelve al inventario.${s.ef ? ` Devuelve <b>${money(s.ef)}</b> en efectivo: se resta en el corte.` : ''}${s.encf ? ` Tiene el e-NCF ${esc(s.encf)}: emite la nota de crédito (E34) en el Facturador.` : ''}</p>
      <button class="btn danger" id="cn">Cancelar la venta completa</button></div>` : ''}`,
  foot: r.dev && anyLeft ? `<button class="btn main" id="ok" disabled>${icon('undo', 20)} Hacer la devolución</button>` : '' });
  const B = L.bd;
  const total = () => r2($$('[data-dq]', B).reduce((a, i) => a + num(i.value) * num(i.dataset.each), 0));
  const upd = () => { const t = total(); const d = $('#dt', B); if (d) d.innerHTML = `<span>A devolver</span><b class="num">${money(t)}</b>`; const ok = $('#ok', L.ft); if (ok) ok.disabled = t <= 0; };
  const clamp = (i, v) => { const el = $(`[data-dq="${i}"]`, B); el.value = Math.min(num(el.dataset.max), Math.max(0, Math.round(v * 1000) / 1000)); upd(); };
  $$('[data-dm]', B).forEach((b) => b.addEventListener('click', () => clamp(b.dataset.dm, num($(`[data-dq="${b.dataset.dm}"]`, B).value) - 1)));
  $$('[data-dp]', B).forEach((b) => b.addEventListener('click', () => clamp(b.dataset.dp, num($(`[data-dq="${b.dataset.dp}"]`, B).value) + 1)));
  $$('[data-dq]', B).forEach((i) => i.addEventListener('change', () => clamp(i.dataset.dq, num(i.value))));
  const ok = $('#ok', L.ft);
  if (ok) ok.addEventListener('click', () => ocupado(ok, async () => {
    const qtys = Object.fromEntries($$('[data-dq]', B).map((i) => [i.dataset.dq, num(i.value)]).filter(([, q]) => q > 0));
    if (!await dialog({ title: `¿Devolver ${money(total())}?`, text: 'La mercancía vuelve al inventario y el dinero sale por la misma forma de pago.', ok: 'Sí, devolver', danger: true })) return;
    const x = await api('devolver', { id, qtys, why: $('#why', B).value, print: !!($('#dpr', B) && $('#dpr', B).checked) });
    vib([30, 50, 60]); toast(`Devolución ${x.no} hecha: ${money(x.amount)} (${x.pm})${x.printed ? ' · ' + x.printed : ''}`, 'ok', 4500); await L.close();
  }));
  const cn = $('#cn', B);
  if (cn) cn.addEventListener('click', () => ocupado(cn, async () => {
    if (!await dialog({ title: `¿Cancelar toda la venta ${s.no}?`, text: `${money(s.total)}. La mercancía vuelve al inventario. No se puede deshacer.`, ok: 'Sí, cancelar', danger: true })) return;
    await api('cancelar_venta', { id, why: $('#why', B) ? $('#why', B).value : 'Devolución' }); vib([30, 50, 60]); toast(`Venta ${s.no} cancelada.`, 'ok'); await L.close();
  }));
}

// ---------- REPORTES ----------
function verReporte() {
  if (!soloPC()) return;
  const L = sheet({ title: 'Reporte de ventas', full: true, body: '<div id="rg"></div><div id="rp"></div>' });
  rango($('#rg', L.bd), async (a, b) => {
    const out = $('#rp', L.bd);
    out.innerHTML = skel(3);
    let r;
    try { r = await api('reporte', { a, b }); } catch (e) { return fail(e); }
    const pmT = Object.values(r.by_pm).reduce((x, y) => x + Math.max(0, y), 0) || 1;
    const maxD = Math.max(1, ...r.depts.map((d) => d.neto));
    out.innerHTML = `<div class="hero-k" style="padding:14px"><div class="lab">${a === b ? dmy(a) : `${dmy(a)} al ${dmy(b)}`}</div><div class="val num" style="font-size:30px">${money(r.total)}</div>
      <div class="chips"><span class="chip">${r.n} ticket(s)</span><span class="chip">Prom. ${money(r.avg)}</span>${r.costos ? `<span class="chip up">Ganancia ${money(r.gan)} · ${r.margen}%</span>` : ''}</div></div>
      <div class="kgrid"><div class="k"><div class="t">ITBIS cobrado</div><div class="v num" style="font-size:18px">${money(r.tax)}</div></div>
        <div class="k ${r.devs ? 'warn' : ''}"><div class="t">Devoluciones</div><div class="v num" style="font-size:18px">${money(r.devs)}</div><div class="s">${r.canceladas} cancelada(s)</div></div></div>
      <div class="row" style="gap:8px;margin-bottom:10px"><button class="btn sm" id="vpd">${icon('file', 18)} Ventas en PDF</button>${r.costos ? `<button class="btn sm" id="gxl">${icon('book', 18)} Ganancias en Excel</button>` : ''}</div>
      ${r.serie.length > 1 ? `<div class="card"><h3>${r.serie[0].date.length === 7 ? 'Por mes' : 'Por día'}</h3>${barras(r.serie.map((x) => ({ lab: x.date.length === 7 ? x.date.slice(5) + '/' + x.date.slice(2, 4) : (r.serie.length > 10 ? x.date.slice(8) : DIAS[new Date(x.date + 'T12:00').getDay()]), v: x.total })))}</div>` : ''}
      ${Object.keys(r.by_pm).length ? `<div class="card"><h3>Cómo pagaron</h3><div class="stack">${Object.entries(r.by_pm).map(([m, x]) => `<i style="width:${Math.max(0, x) / pmT * 100}%;background:${PMC[m] || '#999'}"></i>`).join('')}</div>
        <div class="legend">${Object.entries(r.by_pm).map(([m, x]) => `<div><s style="background:${PMC[m] || '#999'}"></s>${esc(m)}<span class="v num">${money(x)}</span></div>`).join('')}</div></div>` : ''}
      ${r.cajeros.length ? `<div class="card"><h3>Por cajero</h3>${r.cajeros.map((c) => row(`${esc(c.name)} · ${c.n} ticket(s)`, money(c.total))).join('')}</div>` : ''}
      ${r.depts.length ? `<div class="card"><h3>Por departamento <span class="sm mu">(sin ITBIS)</span></h3>${r.depts.map((d) => `<div style="margin:8px 0"><div class="row between sm"><span class="ell">${esc(d.name)}</span>
        <span class="num"><b>${money(d.neto)}</b>${d.gan != null ? ` <span class="mu">· gan. ${money(d.gan)}</span>` : ''}</span></div><div class="stack" style="margin-top:3px;height:6px"><i style="width:${Math.max(0, d.neto) / maxD * 100}%;background:#0d5bb5"></i></div></div>`).join('')}</div>` : ''}
      ${r.top.length ? `<div class="sec">Lo más vendido</div><div class="list">${r.top.map((t, i) => `<div class="it"><div class="av">${i + 1}</div><div class="grow"><div class="tt ell">${esc(t.name)}</div>
        <div class="ss">${qf(t.qty)} ${esc(t.unit)}${t.gan != null ? ' · gan. ' + money(t.gan) : ''}</div></div><div class="rr b num">${money(t.amt)}</div></div>`).join('')}</div>` : '<div class="empty">No hubo ventas en ese periodo.</div>'}
      ${r.costos && r.sin_costo ? `<p class="sm mu">${r.sin_costo} línea(s) vendidas sin costo: la ganancia sale más alta de lo real.</p>` : ''}`;
    $$('.bars.free', out).forEach((b) => { b.scrollLeft = b.scrollWidth; }); // lo más reciente a la vista
    $('#vpd', out).addEventListener('click', () => verDocumento('ventas', { a, b }));
    const gx = $('#gxl', out);
    if (gx) gx.addEventListener('click', (e) => ocupado(e.currentTarget, () => excelDe('ganancias', { a, b })));
  });
}

// ---------- INDICADORES (KPIs) ----------
// Lista declarativa de indicadores: [clave, texto, formato, ¿subir es bueno?, permiso extra]
const KPIS = [
  ['ventas', 'Ventas', 'm', true], ['n', 'Tickets', 'n', true], ['avg', 'Ticket promedio', 'm', true], ['items', 'Artículos por ticket', 'd', true],
  ['gan', 'Ganancia bruta', 'm', true], ['margen', 'Margen bruto', '%', true], ['neta', 'Utilidad neta', 'm', true], ['gastos', 'Gastos', 'm', false],
  ['clientes', 'Clientes que compraron', 'n', true], ['nuevos', 'Clientes nuevos', 'n', true], ['conv', 'Cotizaciones ganadas', '%', true], ['q_open', 'Cotizado abierto', 'm', true],
  ['cxc', 'Por cobrar', 'm', false], ['cxp', 'Por pagar', 'm', false], ['inv', 'Inventario (costo)', 'm', null], ['dias_inv', 'Días de inventario', 'd', false],
  ['bajos', 'Productos bajos', 'n', false], ['ped_pend', 'Pedidos pendientes', 'n', false],
];
function verKpis() {
  if (!soloPC()) return;
  const L = sheet({ title: 'Indicadores', full: true, body: '<div id="kg"></div><div id="kp"></div>' });
  const fmt = (v, f) => (v == null ? '—' : f === 'm' ? money(v) : f === '%' ? `${(+v).toFixed(1)}%` : f === 'd' ? (+v).toFixed(1) : qf(v));
  rango($('#kg', L.bd), async (a, b) => {
    const out = $('#kp', L.bd);
    out.innerHTML = skel(3);
    let r;
    try { r = await api('kpis', { a, b }); } catch (e) { return fail(e); }
    out.innerHTML = `<div class="sm mu" style="margin-bottom:8px">Comparado con ${dmy(r.pa)} al ${dmy(r.pb)}</div>
      <div class="kgrid">${KPIS.map(([k, t, f, up]) => {
        const v = r.k[k], p = r.p[k];
        const d = v != null && p ? (v - p) / Math.abs(p) * 100 : null;
        const good = d == null || up == null || Math.abs(d) < 0.5 ? '' : (d > 0) === up ? 'up' : 'down';
        return `<div class="k"><div class="t">${esc(t)}</div><div class="v num" style="font-size:18px">${fmt(v, f)}</div>
          <div class="s">${d == null ? '&nbsp;' : `<span class="chip ${good}" style="padding:1px 6px">${d >= 0 ? '▲' : '▼'} ${Math.abs(d).toFixed(0)}%</span>`}</div></div>`;
      }).join('')}</div>
      <div class="card"><h3>Ventas por día de la semana</h3>${barras(r.dow.map((x) => ({ lab: x.d, v: x.total })))}</div>
      <div class="card"><h3>Ventas por hora</h3>${barras(r.hrs.map((x) => ({ lab: String(x.h), v: x.total })))}</div>`;
  }, 'mes');
}

// ---------- menú: una fila por módulo (sale en ☰ y en «Más») ----------
const MODS = [
  { sec: 'Clientes y cobros' },
  { k: 'cli', t: 'Clientes', ss: 'Cuenta, abonos, historial y WhatsApp', ic: 'people', ok: () => canAny('clientes', 'crm'), run: verClientes },
  { k: 'cxc', t: 'Cuentas por cobrar', ss: 'Lo fiado por mes y año, abonos y saldo (PDF)', ic: 'receipt', ok: () => can('clientes'), run: verCxC },
  { k: 'cot', t: 'Cotizaciones', ss: 'Cotizar, aceptar y cobrar', ic: 'file', ok: () => can('cotizaciones'), run: () => verDocs('quote') },
  { k: 'ped', t: 'Pedidos de clientes', ss: 'Apartar y avisar cuando esté listo', ic: 'box', ok: () => can('pedidos'), run: () => verDocs('order_c') },
  { k: 'crm', t: 'Seguimiento', ss: 'Llamadas y visitas pendientes', ic: 'chat', ok: () => can('crm'), run: verCRM },
  { sec: 'Productos y compras' },
  { k: 'np', t: 'Nuevo producto', ss: 'Para modificar uno, ábrelo en Precios', ic: 'tag', ok: () => can('productos'), run: () => editarProducto(null, (id) => verProducto(id)) },
  { k: 'prov', t: 'Proveedores', ss: 'Datos, saldo y lo que se les pide', ic: 'store', ok: () => canAny('srm', 'ordenes', 'cxp'), run: verProveedores },
  { k: 'oc2', t: 'Órdenes de compra', ss: 'Hacer, enviar y recibir', ic: 'truck', ok: () => can('ordenes'), run: () => verDocs('order_p') },
  { k: 'sug', t: 'Pedido sugerido', ss: 'Qué comprar según lo que se vende', ic: 'bulb', ok: () => can('ordenes'), run: () => verSugerido() },
  { k: 'cxp', t: 'Cuentas por pagar', ss: 'Facturas de proveedores y pagos', ic: 'wallet', ok: () => can('cxp'), run: verCxP },
  { sec: 'Caja y reportes' },
  { k: 'corte', t: 'Corte de caja', ss: 'Cuadre del turno o de un día', ic: 'cash', ok: () => can('corte'), run: verCorte },
  { k: 'ent2', t: 'Entrada de efectivo', ss: 'Fondo, cambio', ic: 'down', ok: () => can('caja'), run: () => movCaja('entrada') },
  { k: 'sal2', t: 'Salida de efectivo', ss: 'Pagos que salen de la caja', ic: 'out', ok: () => can('caja'), run: () => movCaja('salida') },
  { k: 'dev2', t: 'Devoluciones', ss: 'Abre la venta en Ventas del día', ic: 'undo', ok: () => canAny('devolucion', 'cancelar') && canAny('reportes', 'corte'), run: () => verVentasDia() },
  { k: 'rep', t: 'Reporte de ventas', ss: 'Por día, pago, cajero y producto', ic: 'chart', ok: () => can('reportes'), run: verReporte },
  { k: 'kpi', t: 'Indicadores', ss: 'Cómo va el negocio vs. el periodo anterior', ic: 'gauge', ok: () => can('kpis'), run: verKpis },
];
// Al menú ☰: antes de la sección «App».
MENU.splice(MENU.findIndex((m) => m.sec === 'App'), 0, ...MODS);
// A «Más»: las mismas filas, por sección, antes de las opciones de la app.
VIEWS.mas = ((orig) => (v) => {
  orig(v);
  const secs = [];
  for (const m of MODS) {
    if (m.sec) secs.push({ t: m.sec, items: [] });
    else if (m.ok()) secs[secs.length - 1].items.push(m);
  }
  const html = secs.filter((s) => s.items.length).map((s) => `<div class="sec">${esc(s.t)}</div><div class="list">${s.items.map((m) => `<button class="it" data-mod="${m.k}">
    <div class="av">${icon(m.ic, 20)}</div><div class="grow"><div class="tt">${esc(m.t)}</div><div class="ss">${esc(m.ss)}</div></div>›</button>`).join('')}</div>`).join('');
  const first = $('.list', v);
  if (first && html) first.insertAdjacentHTML('beforebegin', html + '<div class="sec">Más</div>');
  $$('[data-mod]', v).forEach((b) => b.addEventListener('click', () => { vib(10); MODS.find((m) => m.k === b.dataset.mod).run(); }));
})(VIEWS.mas);
