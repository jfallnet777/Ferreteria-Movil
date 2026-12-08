/* Limoncito PDV · app del celular · lo que faltaba para que el celular sea igual a la PC: ver y compartir los documentos
   (el mismo HTML que imprime la PC, en PDF o Excel), Inventario, libros contables y DGII, documentos de Personal y
   salario de Navidad, ticket e impresora, respaldos y sesiones, y etiquetas con código de barras.
   Se carga después de admin.js y usa sus ayudas. Todo necesita la PC (core/api_docs.py, api_inventario.py, api_conta.py,
   api_rrhh.py, api_config.py y api_productos.py). Para agregar una pantalla: una fila en EXTRA_MODS y su función. */

const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
// Pide un archivo a la PC y lo comparte (o lo descarga) con el nombre que le puso la PC.
async function bajarArchivo(name, params, def, type) {
  const b = await api(name, params);
  await compartirArchivo(b, b.nombre || def, type || b.type);
}
const excelDe = (doc, params = {}) => bajarArchivo('doc_excel', { doc, ...params }, `${doc}.xlsx`, XLSX);
const pdfDe = (doc, params = {}) => bajarArchivo('doc_pdf', { doc, ...params }, `${doc}.pdf`, 'application/pdf');

// ---------- visor de documentos ----------
const ANCHO_DOC = 780; // ancho de una hoja carta en pantalla: se achica para que quepa en el celular
async function verDocumento(doc, params = {}) {
  if (!soloPC()) return;
  const L = sheet({ title: 'Documento', full: true, body: `<div id="dv">${loading()}</div>`, foot: '<div class="btns two" id="dx"></div>' });
  let r;
  try { r = await api('doc_ver', { doc, ...params }); } catch (e) { fail(e); return L.close(); }
  $('.hd h3', L.el).firstChild.textContent = r.title;
  const box = $('#dv', L.bd);
  box.innerHTML = '<div class="docv"><iframe sandbox="allow-same-origin" title="Documento"></iframe></div><p class="sm mu">Toca PDF para compartirlo o imprimirlo desde el celular.</p>';
  const wrap = $('.docv', box), ifr = $('iframe', box);
  const fit = () => {
    const k = Math.min(1, wrap.clientWidth / ANCHO_DOC);
    const h = ifr.contentDocument ? ifr.contentDocument.documentElement.scrollHeight : 1000;
    ifr.style.height = h + 'px';
    ifr.style.transform = `scale(${k})`;
    wrap.style.height = Math.ceil(h * k) + 'px';
  };
  ifr.addEventListener('load', () => { fit(); setTimeout(fit, 300); });
  ifr.srcdoc = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>html{background:#fff}body{margin:18px;font-family:"Segoe UI",Roboto,Arial,sans-serif;font-size:12px;color:#1d2733}
    img{max-width:100%}table{border-collapse:collapse}</style></head><body>${r.html}</body></html>`;
  const ft = $('#dx', L.ft);
  ft.innerHTML = `${r.excel ? `<button class="btn" id="dxl">${icon('book', 20)} Excel</button>` : ''}${r.pdf ? `<button class="btn main" id="dpf">${icon('share', 20)} PDF</button>` : ''}`;
  if (!r.excel || !r.pdf) ft.classList.remove('two');
  const on = (s, fn) => { const b = $(s, ft); if (b) b.addEventListener('click', (e) => ocupado(e.currentTarget, fn)); };
  on('#dpf', () => pdfDe(doc, params));
  on('#dxl', () => excelDe(doc, params));
}
// Lista de documentos para elegir: [{t, ss, doc, p, xl: solo Excel}]
function menuDocs(title, items) {
  const L = sheet({ title, body: `<div class="list">${items.map((x, i) => `<button class="it" data-i="${i}"><div class="av">${icon(x.xl ? 'book' : 'file', 20)}</div>
    <div class="grow"><div class="tt">${esc(x.t)}</div>${x.ss ? `<div class="ss">${esc(x.ss)}</div>` : ''}</div>${x.xl ? '<span class="badge gray">Excel</span>' : '›'}</button>`).join('')}</div>` });
  $$('[data-i]', L.bd).forEach((b) => b.addEventListener('click', () => {
    const x = items[+b.dataset.i];
    if (x.xl) return ocupado(b, () => excelDe(x.doc, x.p));
    verDocumento(x.doc, x.p);
  }));
}

// ---------- INVENTARIO ----------
const INV_TABS = [['reporte', 'Existencias'], ['entradas', 'Entradas'], ['ajustes', 'Ajustes'], ['bajos', 'Bajos'], ['movimientos', 'Movimientos']];
function verInventario(first = 'reporte') {
  if (!soloPC()) return;
  const L = sheet({ title: 'Inventario', full: true, body: '<div id="ih"></div><div class="pills" id="itb"></div><div id="ix"></div><div id="il"></div>',
    foot: `<div class="btns" style="grid-template-columns:1fr 1fr auto"><button class="btn" id="aj">${icon('edit', 20)} Ajustar</button>
      <button class="btn main" id="ag">${icon('down', 20)} Agregar</button><button class="btn" id="ip" aria-label="Reporte de inventario en PDF">${icon('file', 20)}</button></div>` });
  let cual = first, A = '', B = '', q = '', t = 0;
  const B0 = L.bd;
  $('#itb', B0).innerHTML = INV_TABS.map(([k, x]) => `<button class="pill ${k === cual ? 'on' : ''}" data-c="${k}">${x}</button>`).join('');
  const extras = () => {
    const x = $('#ix', B0);
    if (cual === 'movimientos') { x.innerHTML = '<div id="ir"></div><input id="iq" type="search" placeholder="Producto…" style="margin-bottom:10px">'; rango($('#ir', x), (a, b) => { A = a; B = b; load(); }, 's7'); }
    else if (cual === 'reporte') { x.innerHTML = '<input id="iq" type="search" placeholder="Buscar producto, código o departamento" style="margin-bottom:10px">'; load(); }
    else { x.innerHTML = ''; load(); }
    const iq = $('#iq', x);
    if (iq) { iq.value = q; iq.addEventListener('input', () => { q = iq.value; clearTimeout(t); t = setTimeout(load, 250); }); }
  };
  const movRow = (m) => `<div class="it"><div class="grow"><div class="tt sm ell">${esc(m.name)}</div><div class="ss">${fechaHora(m.ts)} · ${esc(m.kind)}${m.ref ? ' · ' + esc(m.ref) : ''}${m.note ? ' · ' + esc(m.note) : ''}</div></div>
    <div class="rr"><div class="b num ${m.qty < 0 ? 'red' : 'green'}">${m.qty > 0 ? '+' : ''}${qf(m.qty)}</div><div class="ss">quedó ${qf(m.after)}</div></div></div>`;
  const load = async () => {
    const out = $('#il', B0);
    out.innerHTML = loading();
    let r;
    try { r = await api('inventario', { cual, a: A, b: B, q }); } catch (e) { return fail(e); }
    $('#ih', B0).innerHTML = `<div class="hero-k" style="padding:14px"><div class="lab">${r.costos ? 'Inventario al costo' : 'Productos con inventario'}</div>
      <div class="val num" style="font-size:28px">${r.costos ? money(r.cost) : r.n}</div><div class="chips">${r.costos ? `<span class="chip">${r.n} producto(s)</span><span class="chip">A precio de venta ${money(r.sale)}</span>` : ''}
      <span class="chip ${r.bajos_n ? 'down' : 'up'}">${r.bajos_n} bajo(s) de mínimo</span></div></div>`;
    let h = '';
    if (cual === 'reporte') {
      h = (r.depts.length ? `<div class="card"><h3>Por departamento</h3>${r.depts.map((d) => row(`${esc(d.name)} · ${d.n}`, r.costos ? money(d.cost) : money(d.sale))).join('')}
        <div class="sm mu" style="margin-top:6px">${r.costos ? 'Valor al costo.' : 'Valor a precio de venta.'}</div></div>` : '')
        + (r.items.length ? `<div class="list">${r.items.map((x) => `<button class="it" data-p="${esc(x.id)}"><div class="grow"><div class="tt ell">${esc(x.name)}</div>
          <div class="ss ell">${x.code ? esc(x.code) + ' · ' : ''}${esc(x.dept || 'Sin departamento')}${x.cost != null ? ' · costo ' + money(x.cost) : ''}</div></div>
          <div class="rr"><div class="b num ${x.stock <= 0 ? 'red' : ''}">${qf(x.stock)} ${esc(x.unit)}</div>${x.val != null ? `<div class="ss">${money(x.val)}</div>` : `<div class="ss">${money(x.price)}</div>`}</div></button>`).join('')}</div>
          ${r.n_items > r.items.length ? `<p class="sm mu">Se muestran ${r.items.length} de ${r.n_items}. Busca para ver los demás.</p>` : ''}` : '<div class="empty">No hay productos con eso.</div>');
    } else if (cual === 'bajos') {
      h = r.items.length ? `<div class="list">${r.items.map((x) => `<button class="it" data-p="${esc(x.id)}"><div class="grow"><div class="tt ell">${esc(x.name)}</div>
        <div class="ss">${esc(x.dept || '')} · mínimo ${qf(x.min)}</div></div><div class="rr"><span class="badge ${x.stock <= 0 ? 'out' : 'low'}">${qf(x.stock)} ${esc(x.unit)}</span></div></button>`).join('')}</div>`
        : '<div class="empty"><span class="big">✅</span>Nada por debajo del mínimo.</div>';
    } else {
      h = r.items.length ? `<div class="list">${r.items.map(movRow).join('')}</div>${r.n_items > r.items.length ? `<p class="sm mu">Se muestran ${r.items.length} de ${r.n_items}.</p>` : ''}`
        : `<div class="empty">No hay ${cual === 'movimientos' ? 'movimientos en ese periodo' : cual}.</div>`;
    }
    out.innerHTML = h;
    $$('[data-p]', out).forEach((b) => b.addEventListener('click', () => accionesInv(b.dataset.p, load)));
  };
  $$('[data-c]', B0).forEach((b) => b.addEventListener('click', () => { cual = b.dataset.c; q = ''; $$('[data-c]', B0).forEach((x) => x.classList.toggle('on', x === b)); vib(10); extras(); }));
  const pedir = async (fn) => { const p = await elegirProducto(); if (p) fn(p.id, load); };
  $('#ag', L.ft).addEventListener('click', () => pedir(invAgregar));
  $('#aj', L.ft).addEventListener('click', () => pedir(invAjustar));
  $('#ip', L.ft).addEventListener('click', () => verDocumento('inventario'));
  extras();
}
function accionesInv(id, done) {
  const L = sheet({ title: 'Producto', body: `<div class="list"><button class="it" id="a1"><div class="av">${icon('down', 20)}</div><div class="grow"><div class="tt">Agregar mercancía</div><div class="ss">Llegó, compré</div></div>›</button>
    <button class="it" id="a2"><div class="av">${icon('edit', 20)}</div><div class="grow"><div class="tt">Ajustar la existencia</div><div class="ss">Conteo, dañado, pérdida</div></div>›</button>
    <button class="it" id="a3"><div class="av">${icon('tag', 20)}</div><div class="grow"><div class="tt">Ver la ficha</div></div>›</button></div>` });
  const go = async (fn) => { await L.close(); fn(); };
  $('#a1', L.bd).addEventListener('click', () => go(() => invAgregar(id, done)));
  $('#a2', L.bd).addEventListener('click', () => go(() => invAjustar(id, done)));
  $('#a3', L.bd).addEventListener('click', () => go(() => verProducto(id)));
}
async function invAgregar(id, done) {
  let x;
  try { x = (await api('inv_producto', { id })).item; } catch (e) { return fail(e); }
  const F = [{ k: 'qty', t: `Cantidad que entra (${x.unit})`, type: 'num' }];
  if (x.costos) F.push({ k: 'cost', t: 'Costo por unidad', type: 'num', def: x.last_cost, hint: `Costo ${x.costeo === 'ultimo' ? 'último' : 'promedio'} actual: ${money(x.cost)}` });
  F.push({ k: 'price', t: 'Precio de venta', type: 'num', def: x.price, hint: can('productos') ? '' : 'Para cambiarlo hace falta el permiso de productos.' },
    { k: 'note', t: 'Nota (factura, proveedor…)', ph: 'Opcional' });
  const L = formSheet({ title: 'Agregar mercancía', sub: esc(x.name), F, ok: 'Agregar al inventario',
    extra: `<div class="change"><span>Hay ahora</span><b class="num">${qf(x.stock)}</b></div><div id="nc" class="sm mu" style="margin:-4px 2px 10px"></div>`,
    save: async (d) => {
      if (d.qty <= 0) { toast('Escribe la cantidad.', 'err'); return false; }
      const r = await api('inv_agregar', { ...d, id }); vib(30); beep(); toast(`${r.name}. Ahora hay ${qf(r.stock)}.`, 'ok', 3200); setTimeout(() => done && done(), 280);
    } });
  if (!x.costos) return;
  let t = 0;
  const ver = () => { clearTimeout(t); t = setTimeout(async () => {
    const q = num($('#f-qty', L.bd).value), c = num($('#f-cost', L.bd).value);
    if (q <= 0) { $('#nc', L.bd).textContent = ''; return; }
    try { const r = await api('inv_costo', { id, qty: q, cost: c }); $('#nc', L.bd).textContent = `El costo quedaría en ${money(r.new)} (ahora ${money(r.cost)}).`; } catch (e) { /* solo informativo */ }
  }, 300); };
  ['#f-qty', '#f-cost'].forEach((s) => $(s, L.bd).addEventListener('input', ver));
}
async function invAjustar(id, done) {
  let x;
  try { x = (await api('inv_producto', { id })).item; } catch (e) { return fail(e); }
  const L = formSheet({ title: 'Ajustar existencia', sub: esc(x.name), ok: 'Guardar ajuste',
    F: [{ k: 'real', t: `Lo que hay de verdad (${x.unit})`, type: 'num', def: x.stock }, { k: 'note', t: 'Motivo', ph: 'Conteo físico, dañado, pérdida…' }],
    extra: `<div class="change"><span>Según el sistema</span><b class="num">${qf(x.stock)}</b></div><div id="df" class="sm mu" style="margin:-4px 2px 10px"></div>`,
    save: async (d) => {
      const r = await api('inv_ajustar', { ...d, id }); vib(30); toast(`${r.name}. Ahora hay ${qf(r.stock)}.`, 'ok', 3200); setTimeout(() => done && done(), 280);
    } });
  const df = () => { const v = r2(num($('#f-real', L.bd).value) - x.stock); $('#df', L.bd).textContent = v ? `Diferencia: ${v > 0 ? '+' : ''}${qf(v)}` : 'Sin cambio.'; };
  $('#f-real', L.bd).addEventListener('input', df); df();
}

// ---------- CONTABILIDAD: documentos, libros, DGII y datos fiscales ----------
function contaExtras(box, per, reload) {
  box.innerHTML = `<div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:12px"><button class="btn sm" id="xl">${icon('book', 18)} Libros</button>
    <button class="btn sm" id="xd">${icon('receipt', 18)} DGII</button><button class="btn sm" id="xf">${icon('file', 18)} Estados y reportes</button>
    <button class="btn sm" id="xs">${icon('edit', 18)} Datos fiscales</button></div>`;
  $('#xl', box).addEventListener('click', () => verLibros(reload));
  $('#xd', box).addEventListener('click', () => verDGII());
  $('#xf', box).addEventListener('click', () => {
    const [a, b] = per(), p = { a, b };
    menuDocs('Estados y reportes', [
      { t: 'Estado de resultados', ss: 'Con firmas', doc: 'resultados', p }, { t: 'Estado de situación financiera', ss: `Al ${dmy(b)}`, doc: 'situacion', p },
      { t: 'Cambios en el patrimonio y flujos de efectivo', doc: 'patrimonio', p }, { t: 'Estados financieros completos', ss: 'NIIF para las PYMES, con notas', doc: 'estados', p },
      { t: 'Libro diario', doc: 'diario', p }, { t: 'Balanza de comprobación', doc: 'balanza', p }, { t: 'Catálogo de cuentas', doc: 'catalogo', p },
      { t: 'Contabilidad completa', ss: 'Resultados, diario, balanza y gastos', doc: 'estados', p, xl: true },
      { t: 'Balance general', doc: 'situacion', p, xl: true }, ...(can('costos') ? [{ t: 'Ganancias por producto', doc: 'ganancias', p, xl: true }] : []),
    ]);
  });
  $('#xs', box).addEventListener('click', async () => {
    let r;
    try { r = await api('libros', { a: today(), b: today() }); } catch (x) { return fail(x); }
    const f = r.fis;
    formSheet({ title: 'Datos fiscales', sub: 'Salen en los estados financieros', v: f, ok: 'Guardar',
      F: [{ k: 'capital', t: 'Capital social registrado (0 = el de la cuenta 3101)', type: 'num', hint: 'Para la reserva legal.' },
        { k: 'isr_on', t: 'Estimar el impuesto sobre la renta (ISR)', type: 'check' }, { k: 'isr', t: 'Tasa del ISR (%)', type: 'num' },
        { k: 'reserva', t: 'Separar la reserva legal (5 % de la ganancia)', type: 'check' }, { k: 'actividad', t: 'Actividad económica' },
        { k: 'contador', t: 'Contador' }, { k: 'exequatur', t: 'Exequátur del contador' }, { k: 'gerente', t: 'Gerente o administrador' }],
      save: async (d) => { await api('fis_guardar', d); toast('Datos fiscales guardados.', 'ok'); } });
  });
}
function verLibros(reloadConta) {
  if (!soloPC()) return;
  const L = sheet({ title: 'Libros contables', full: true, body: '<div id="lr"></div><div id="lb"></div>',
    foot: `<div class="btns two"><button class="btn" id="nc">${icon('plus', 20)} Cuenta</button><button class="btn main" id="na">${icon('plus', 20)} Asiento</button></div>` });
  let r = null, tab = 'dia', A = '', B = '';
  const T = {
    dia: () => `<div class="change sm" style="margin-bottom:10px"><span>${r.n} asiento(s) · Debe ${money(r.debe)} · Haber ${money(r.haber)}</span><b class="${r.cuadra ? 'green' : 'red'}">${r.cuadra ? '✔' : 'No cuadra'}</b></div>
      ${r.diario.length ? r.diario.map((e) => `<div class="card" ${e.manual ? `data-m="${esc(e.id)}" style="border-left:4px solid #b35c00"` : ''}><div class="row between sm"><b>#${e.no} · ${dmy(e.date)}</b><span class="mu">${esc(e.ref)}</span></div>
        <div class="sm" style="margin:4px 0 6px;${e.manual ? 'color:#b35c00' : ''}">${esc(e.desc)}${e.manual ? ' · manual (toca para borrarlo)' : ''}</div>
        ${e.lines.map((l) => `<div class="row between sm" style="padding:2px 0"><span class="ell" style="${l.d ? '' : 'padding-left:16px'}">${esc(l.cta)} ${esc(l.name)}</span>
          <span class="num">${l.d ? money(l.d) : ''}${l.h ? `<span class="mu">${money(l.h)}</span>` : ''}</span></div>`).join('')}</div>`).join('')
        + (r.n > r.diario.length ? `<p class="sm mu">Se muestran los últimos ${r.diario.length} de ${r.n}. Elige un periodo más corto o mira el PDF.</p>` : '')
        : '<div class="empty">No hay asientos en ese periodo.</div>'}`,
    bal: () => `<div class="list">${r.balanza.map((x) => `<div class="it"><div class="grow"><div class="tt sm ell">${esc(x.cta)} ${esc(x.name)}</div>
        <div class="ss">Debe ${money(x.debe)} · Haber ${money(x.haber)}</div></div><div class="rr b num">${x.sd ? money(x.sd) : `<span class="mu">${money(x.sa)}</span>`}</div></div>`).join('')}</div>
      <p class="sm mu">El saldo en negro es deudor; en gris, acreedor.</p>`,
    cat: () => {
      let last = '';
      return `<div class="list">${r.catalogo.map((x) => {
        const g = x.code.slice(0, 2) !== last ? (last = x.code.slice(0, 2), `<div class="it" style="background:#f6f8fb"><div class="tt sm" style="color:var(--blue)">${esc(last)} ${esc(x.grupo)}</div></div>`) : '';
        return `${g}<${x.propia ? `button data-c="${esc(x.code)}"` : 'div'} class="it"><div class="grow"><div class="tt sm ell">${esc(x.code)} ${esc(x.name)}${x.propia ? ' <span class="badge">propia</span>' : ''}</div>
          <div class="ss">${x.nat === 'D' ? 'Deudora' : 'Acreedora'}${x.t606 ? ' · 606 tipo ' + esc(x.t606) : ''}</div></div><div class="rr num sm">${Math.abs(x.v) >= 0.005 ? money(x.v) : ''}</div></${x.propia ? 'button' : 'div'}>`;
      }).join('')}</div><p class="sm mu">Las cuentas propias (las que agregaste) se pueden quitar si no se han usado.</p>`;
    },
  };
  const after = (t) => {
    tab = t;
    $$('[data-m]', L.bd).forEach((c) => c.addEventListener('click', async () => {
      const e = r.diario.find((x) => x.id === c.dataset.m);
      if (!await dialog({ title: '¿Eliminar este asiento manual?', text: esc(e.desc), ok: 'Eliminar', danger: true })) return;
      try { await api('asiento_borrar', { id: e.id }); toast('Asiento eliminado.', 'ok'); load(); if (reloadConta) reloadConta(); } catch (x) { fail(x); }
    }));
    $$('[data-c]', L.bd).forEach((c) => c.addEventListener('click', async () => {
      if (!await dialog({ title: `¿Quitar la cuenta ${c.dataset.c}?`, text: 'Solo si no tiene gastos, facturas ni asientos.', ok: 'Quitar', danger: true })) return;
      try { await api('cuenta_quitar', { code: c.dataset.c }); toast('Cuenta quitada.', 'ok'); load(); } catch (x) { fail(x); }
    }));
  };
  const load = async (a = A, b = B) => {
    A = a; B = b;
    const out = $('#lb', L.bd);
    out.innerHTML = skel(3);
    try { r = await api('libros', { a, b }); } catch (e) { return fail(e); }
    out.innerHTML = '<div id="lt"></div>';
    pestanas($('#lt', out), [['dia', 'Diario'], ['bal', 'Balanza'], ['cat', 'Catálogo']], T, after, tab);
  };
  $('#na', L.ft).addEventListener('click', () => r && editarAsiento(r, () => { tab = 'dia'; load(); if (reloadConta) reloadConta(); }));
  $('#nc', L.ft).addEventListener('click', () => r && formSheet({ title: 'Cuenta propia', ok: 'Agregar',
    F: [{ k: 'code', t: 'Código (4 dígitos; los 2 primeros son el grupo)', ph: 'Ej.: 1112', type: 'tel' }, { k: 'name', t: 'Nombre', ph: 'Ej.: Banco Popular cta. 123-456789-0' },
      { k: 'gasto', t: 'Se puede elegir al registrar un gasto o una factura de proveedor', type: 'check' },
      { k: 't606', t: 'Tipo 606 (DGII), si es un gasto', type: 'sel', opts: [['', '—'], ...r.t606.map((x) => [x.k, x.t])] }],
    extra: `<p class="sm mu">Grupos: ${r.grupos.map((g) => esc(g.t)).join(' · ')}</p>`,
    save: async (d) => { await api('cuenta_agregar', d); toast('Cuenta agregada.', 'ok'); tab = 'cat'; setTimeout(load, 280); } }));
  rango($('#lr', L.bd), (a, b) => load(a, b), 'mes');
}
function editarAsiento(r, done) {
  const opts = `<option value="">— elegir cuenta —</option>${r.cuentas.map((c) => `<option value="${esc(c.k)}">${esc(c.t)}</option>`).join('')}`;
  const linea = () => `<div class="card ln" style="padding:10px"><select class="cta" style="margin-bottom:6px">${opts}</select>
    <div class="row" style="gap:8px"><input class="num de" type="number" step="any" inputmode="decimal" placeholder="Debe"><input class="num ha" type="number" step="any" inputmode="decimal" placeholder="Haber"></div></div>`;
  const L = sheet({ title: 'Asiento manual', full: true, body: `<div class="field"><span>Fecha</span><input id="af" type="date" value="${today()}"></div>
    <div class="field"><span>Descripción</span><input id="ad" type="text" placeholder="Ej.: Aporte de capital del socio"></div>
    <div id="al">${linea()}${linea()}</div><button class="btn sm" id="am">${icon('plus', 18)} Otra cuenta</button><div class="change sm" style="margin-top:12px" id="at"></div>`,
  foot: `<button class="btn main" id="ok">${icon('check', 20)} Guardar asiento</button>` });
  const lines = () => $$('.ln', L.bd).map((c) => ({ cta: $('.cta', c).value, debe: num($('.de', c).value), haber: num($('.ha', c).value) })).filter((x) => x.cta && (x.debe || x.haber));
  const tot = () => { const ls = lines(), de = r2(ls.reduce((s, x) => s + x.debe, 0)), ha = r2(ls.reduce((s, x) => s + x.haber, 0));
    $('#at', L.bd).innerHTML = `<span>Debe ${money(de)} · Haber ${money(ha)}</span><b class="${de && de === ha ? 'green' : 'red'}">${de && de === ha ? 'Cuadra ✔' : 'No cuadra'}</b>`; };
  L.bd.addEventListener('input', tot); L.bd.addEventListener('change', tot); tot();
  $('#am', L.bd).addEventListener('click', () => { $('#al', L.bd).insertAdjacentHTML('beforeend', linea()); });
  $('#ok', L.ft).addEventListener('click', (e) => ocupado(e.currentTarget, async () => {
    await api('asiento_guardar', { date: $('#af', L.bd).value, desc: $('#ad', L.bd).value.trim(), lines: lines() });
    vib(30); toast('Asiento guardado.', 'ok'); await L.close(); if (done) done();
  }));
}
function verDGII() {
  if (!soloPC()) return;
  const ym0 = today().slice(0, 7);
  const L = sheet({ title: 'DGII: IT-1, 606 y 607', full: true, body: `<div class="field"><span>Mes</span><input id="dm" type="month" value="${ym0}"></div><div id="dr"></div>`,
    foot: `<div class="btns two"><button class="btn" id="dx">${icon('book', 20)} Excel 606/607</button><button class="btn main" id="dv">${icon('file', 20)} Resumen</button></div>` });
  const ym = () => $('#dm', L.bd).value || ym0;
  const load = async () => {
    const out = $('#dr', L.bd);
    out.innerHTML = skel(2);
    let r;
    try { r = await api('dgii', { ym: ym() }); } catch (e) { return fail(e); }
    const I = r.it1;
    out.innerHTML = `<div class="hero-k" style="padding:14px"><div class="lab">ITBIS ${I.pagar > 0 ? 'a pagar' : 'a favor'} · IT-1</div><div class="val num" style="font-size:30px">${money(I.pagar || I.favor)}</div>
      <div class="chips"><span class="chip">Cobrado ${money(I.cobrado)}</span><span class="chip">Adelantado ${money(I.adelantado)}</span></div></div>
      <div class="card">${row('Ventas del mes', money(I.ventas))}${row('Devoluciones', money(I.devol))}${Object.entries(I.tasas || {}).map(([k, x]) => row(`Base al ${esc(k)} %`, money(x.base))).join('')}
        ${row('Exento', money(I.exento))}${row('Con e-NCF / sin e-NCF', `${I.con_ncf} / ${I.sin_ncf}`)}${row('Formato 607 (ventas)', `${r.n607} línea(s)`)}${row('Formato 606 (compras)', `${r.n606} línea(s)`)}</div>
      ${r.avisos.length ? `<div class="card" style="background:#fde8d0"><h3 style="color:#8a3d00">Revisa</h3>${r.avisos.map((w) => `<div class="sm" style="margin:4px 0">${esc(w)}</div>`).join('')}</div>` : ''}
      <p class="sm mu">Confirma los montos con tu contador antes de declarar.</p>`;
  };
  $('#dm', L.bd).addEventListener('change', load);
  $('#dv', L.ft).addEventListener('click', () => verDocumento('dgii', { ym: ym() }));
  $('#dx', L.ft).addEventListener('click', (e) => ocupado(e.currentTarget, () => excelDe('dgii', { ym: ym() })));
  load();
}

// ---------- PERSONAL: documentos y salario de Navidad ----------
const KIND_DOC = { car: 'Carta de trabajo', vac: 'Constancia de vacaciones', pre: 'Preaviso', liq: 'Liquidación' };
const KIND_PL = { car: 'cartas de trabajo', vac: 'constancias de vacaciones', pre: 'preavisos', liq: 'liquidaciones' };
const DOC_PREV = { pre: 'dias', vac: 'dias', liq: 'ded' }; // la ayuda y el cálculo salen debajo de este campo
const TRATO = [['F', 'Señora'], ['M', 'Señor']];
// Campos de cada documento: los mismos del formulario de la PC. why = qué recalcula la PC al cambiarlo.
const DOC_F = {
  pre: (x) => [{ k: 'tipo', t: 'Quién da el preaviso', type: 'sel', opts: [['emp', 'La empresa (desahucio)'], ['tra', 'El empleado (renuncia con preaviso)']] },
    { k: 'trato', t: 'Trato en la carta', type: 'sel', opts: TRATO }, { k: 'date', t: 'Fecha de la carta', type: 'date', why: 'date' },
    { k: 'inicio', t: 'Se hace efectivo a partir del', type: 'date', why: 'dias' }, { k: 'dias', t: 'Días de preaviso', type: 'num', why: 'dias' },
    { k: 'term', t: 'Fecha en que termina el contrato', type: 'date' }, { k: 'cargo', t: 'Cargo (como saldrá en la carta)' }, ...lugar(), { k: 'note', t: 'Observaciones (opcional)' }],
  vac: () => [{ k: 'date', t: 'Fecha de la constancia', type: 'date' }, { k: 'per', t: 'Período vacacional', ph: 'Ej.: 2025-2026' },
    { k: 'dias', t: 'Días laborables de vacaciones', type: 'num', why: 'fechas' }, { k: 'desde', t: 'Primer día de vacaciones', type: 'date', why: 'fechas' },
    { k: 'hasta', t: 'Último día de vacaciones', type: 'date' }, { k: 'reint', t: 'Se reintegra el', type: 'date' }, { k: 'pago', t: 'Incluir el pago de las vacaciones', type: 'check' },
    { k: 'monto', t: 'Monto de las vacaciones (RD$)', type: 'num' }, { k: 'trato', t: 'Trato en la constancia', type: 'sel', opts: TRATO }, ...lugar()],
  car: () => [{ k: 'trato', t: 'Trato en la carta', type: 'sel', opts: TRATO }, { k: 'date', t: 'Fecha de la carta', type: 'date' },
    { k: 'dest', t: 'Dirigida a (opcional)', ph: 'Vacío = A quien corresponda' }, { k: 'fin', t: 'Para fines de (opcional)', ph: 'Ej.: trámite bancario' },
    { k: 'sueldo', t: 'Incluir el salario en la carta', type: 'check' }, { k: 'sal', t: 'Salario mensual (RD$)', type: 'num' }, { k: 'cargo', t: 'Cargo (como saldrá en la carta)' }, ...lugar()],
  liq: (x) => [{ k: 'out', t: 'Fecha de terminación del contrato', type: 'date', why: 'out' }, { k: 'motivo', t: 'Motivo de la terminación', type: 'sel', opts: x.motivos.map((m) => [m, m]), why: 'motivo' },
    { k: 'incPre', t: 'Pagar el preaviso (la empresa no lo dio)', type: 'check', why: 'calc' }, { k: 'incCes', t: 'Pagar el auxilio de cesantía', type: 'check', why: 'calc' },
    { k: 'sal', t: 'Salario mensual (RD$)', type: 'num', why: 'calc' },
    { k: 'vac', t: 'Vacaciones del último año cumplido', type: 'sel', opts: [['no', 'No las ha tomado (se pagan 14 o 18 días)'], ['si', 'Ya las tomó (solo la parte proporcional)']], why: 'vac' },
    { k: 'vpd', t: 'Vacaciones del último año, sin disfrutar (días)', type: 'num', why: 'calc' }, { k: 'vpr', t: 'Vacaciones proporcionales no disfrutadas (días)', type: 'num', why: 'calc' },
    { k: 'navm', t: 'Salario de Navidad: meses trabajados en el año', type: 'num', why: 'calc' }, { k: 'spd', t: 'Salario pendiente de pago (días)', type: 'num', why: 'calc' },
    { k: 'otr', t: 'Otros ingresos (RD$)', type: 'num', why: 'calc' }, { k: 'ded', t: 'Deducciones: préstamos, adelantos (RD$)', type: 'num', why: 'calc' },
    { k: 'trato', t: 'Trato en el documento', type: 'sel', opts: TRATO }, { k: 'date', t: 'Fecha del documento', type: 'date' }, ...lugar()],
};
function lugar() { return [{ k: 'city', t: 'Lugar' }, { k: 'rep', t: 'Nombre del administrador (opcional)', ph: 'Sale sobre la firma' }]; }
async function editarDocRRHH(kind, id, eid, done) {
  let x;
  try { x = await api('rrhh_doc', { kind, id: id || '', eid: eid || '' }); } catch (e) { return fail(e); }
  const F = [{ k: 'eid', t: 'Empleado', type: 'sel', opts: x.emps.map((e) => [e.k, e.t]), why: 'emp' },
    { k: 'ing', t: 'Fecha de ingreso del empleado', type: 'date', why: 'ing' }, ...DOC_F[kind](x)];
  const L = sheet({ title: `${id ? 'Editar' : 'Nuevo'}: ${x.title}`, sub: id ? esc(x.no) : '', full: true,
    body: (() => { const i = F.findIndex((f) => f.k === DOC_PREV[kind]) + 1 || F.length; return `${campos(F.slice(0, i), x.f)}<div id="dh" class="card sm" style="display:none"></div>${campos(F.slice(i), x.f)}`; })(),
    foot: `<button class="btn main" id="ok">${icon('file', 20)} Guardar y ver el documento</button>` });
  const B = L.bd;
  const pon = (r) => {
    F.forEach((f) => { const el = $('#f-' + f.k, B); const v = r.f[f.k]; if (!el || v === undefined) return; if (f.type === 'check') el.checked = !!v; else el.value = v ?? ''; });
    const ing = $('#f-ing', B);
    ing.disabled = !!r.ing_emp;
    if (r.ing_emp) ing.value = r.ing_emp;
    const h = $('#dh', B);
    let html = r.hint ? esc(r.hint) : '';
    if (r.prev) html += `<div class="mu" style="margin:${html ? 8 : 0}px 0 6px">Tiempo de servicio: <b>${esc(r.prev.antig)}</b> · Salario diario: <b>${money(r.prev.dia)}</b></div>`
      + (r.prev.it.length ? r.prev.it.map((i) => row(esc(i.c), money(i.amt))).join('') : '<div class="mu">Sin conceptos.</div>') + `<div class="tot"><span class="mu">Total a pagar</span><b class="num">${money(r.prev.total)}</b></div>`;
    if (!r.ing_emp) html = '⚠ Este empleado no tiene fecha de ingreso. Escríbela arriba y se guardará en sus datos.<br>' + html;
    h.innerHTML = html; h.style.display = html ? '' : 'none';
  };
  pon(x);
  const datos = () => ({ ...leer(B, F), ing: $('#f-ing', B).value });
  F.filter((f) => f.why).forEach((f) => $('#f-' + f.k, B).addEventListener('change', async () => {
    try { pon(await api('rrhh_doc_sug', { kind, why: f.why, f: datos() })); } catch (e) { fail(e); }
  }));
  $('#ok', L.ft).addEventListener('click', (e) => ocupado(e.currentTarget, async () => {
    const r = await api('rrhh_doc_guardar', { kind, id: id || '', f: datos() });
    vib(30); toast(`${r.no} guardado.`, 'ok'); await L.close(); if (done) done();
    verDocumento('rrhh_doc', { kind, id: r.id });
  }));
}
// Pestaña «Documentos» de Personal
async function rrhhDocsTab(box, foot) {
  box.innerHTML = loading();
  let r;
  try { r = await api('rrhh_docs', {}); } catch (e) { return fail(e); }
  let kind = box.dataset.k || 'car';
  const paint = () => {
    box.dataset.k = kind;
    const X = r.docs[kind];
    box.innerHTML = `<div class="pills">${Object.entries(KIND_DOC).map(([k, t]) => `<button class="pill ${k === kind ? 'on' : ''}" data-k="${k}">${t} (${r.docs[k].length})</button>`).join('')}</div>
      ${X.length ? `<div class="list">${X.map((d) => `<button class="it" data-d="${esc(d.id)}"><div class="grow"><div class="tt ell">${esc(d.no)} · ${esc(d.ename)}</div><div class="ss ell">${dmy(d.date)} · ${esc(d.det)}</div></div>
        <div class="rr">${d.total != null ? `<div class="b num">${money(d.total)}</div>` : ''}›</div></button>`).join('')}</div>` : `<div class="empty"><span class="big">📄</span>No hay ${KIND_PL[kind]} todavía.</div>`}`;
    $$('[data-k]', box).forEach((b) => b.addEventListener('click', () => { kind = b.dataset.k; vib(10); paint(); }));
    $$('[data-d]', box).forEach((b) => b.addEventListener('click', () => accionesDocRRHH(kind, X.find((d) => d.id === b.dataset.d), () => rrhhDocsTab(box, foot))));
    foot.innerHTML = `<button class="btn main" id="nd">${icon('plus', 20)} ${KIND_DOC[kind]}</button>`;
    $('#nd', foot).addEventListener('click', () => editarDocRRHH(kind, '', '', () => rrhhDocsTab(box, foot)));
  };
  paint();
}
function accionesDocRRHH(kind, d, done) {
  const L = sheet({ title: `${d.no} · ${d.ename}`, sub: esc(KIND_DOC[kind]), body: `<div class="list">
    <button class="it" id="v"><div class="av">${icon('file', 20)}</div><div class="grow"><div class="tt">Ver y compartir (PDF)</div></div>›</button>
    <button class="it" id="e"><div class="av">${icon('edit', 20)}</div><div class="grow"><div class="tt">Editar</div></div>›</button>
    <button class="it" id="b"><div class="av" style="color:var(--red)">${icon('x', 20)}</div><div class="grow"><div class="tt">Borrar</div></div></button></div>` });
  $('#v', L.bd).addEventListener('click', async () => { await L.close(); verDocumento('rrhh_doc', { kind, id: d.id }); });
  $('#e', L.bd).addEventListener('click', async () => { await L.close(); editarDocRRHH(kind, d.id, '', done); });
  $('#b', L.bd).addEventListener('click', async () => {
    if (!await dialog({ title: '¿Borrar este documento?', text: `${esc(d.no)} · ${esc(d.ename)}`, ok: 'Borrar', danger: true })) return;
    try { await api('rrhh_doc_borrar', { kind, id: d.id }); toast('Documento borrado.', 'ok'); await L.close(); if (done) done(); } catch (e) { fail(e); }
  });
}
// Pestaña «Navidad» de Personal
async function navidadTab(box, foot, reload) {
  const y = +(box.dataset.y || today().slice(0, 4));
  box.innerHTML = loading();
  let r;
  try { r = (await api('rrhh_docs', { y })).navidad; } catch (e) { return fail(e); }
  box.dataset.y = y;
  box.innerHTML = `<div class="row" style="gap:8px;margin-bottom:10px"><select id="ny">${[0, 1, 2].map((k) => `<option ${y === +today().slice(0, 4) - k ? 'selected' : ''}>${+today().slice(0, 4) - k}</option>`).join('')}</select>
      <button class="btn sm" id="nv">${icon('file', 18)} Ver</button><button class="btn sm" id="nx">${icon('book', 18)} Excel</button></div>
    <div class="change sm"><span>Salario de Navidad ${y} (art. 219)</span><b class="num">${money(r.total)}</b></div>
    ${r.nom ? `<div class="change sm" style="margin-top:8px"><span>Nómina ${esc(r.nom.no)} · ${esc(NOM_ST[r.nom.status][0])}</span><b class="num">${money(r.nom.neto)}</b></div>` : ''}
    ${r.rows.length ? `<div class="list" style="margin-top:10px">${r.rows.map((x) => `<div class="it"><div class="grow"><div class="tt ell">${esc(x.name)}</div>
      <div class="ss">${(+x.meses).toFixed(1)} meses · base ${money(x.base)} · ${esc(x.fuente)}</div></div><div class="rr b num green">${money(x.monto)}</div></div>`).join('')}</div>` : '<div class="empty">No hay empleados con salario de Navidad ese año.</div>'}
    <p class="sm mu">La duodécima parte de lo devengado en el año, a pagar a más tardar el 20 de diciembre. No lleva AFP, ARS ni ISR.</p>`;
  $('#ny', box).addEventListener('change', (e) => { box.dataset.y = e.target.value; navidadTab(box, foot, reload); });
  $('#nv', box).addEventListener('click', () => verDocumento('navidad', { y }));
  $('#nx', box).addEventListener('click', (e) => ocupado(e.currentTarget, () => excelDe('navidad', { y })));
  foot.innerHTML = `<button class="btn main" id="np">${icon('cash', 20)} ${r.nom ? 'Abrir su nómina' : 'Preparar la nómina de Navidad'}</button>`;
  $('#np', foot).addEventListener('click', (e) => ocupado(e.currentTarget, async () => {
    const x = await api('navidad_preparar', { y });
    toast(x.ya ? 'Ya existía: se abre la que hay.' : 'Nómina de Navidad preparada (sin pagar). Revísala y págala.', 'ok', 3500);
    verNomina(x.id, reload);
  }));
}
function docsNomina(x) {
  const id = esc(x.id);
  return `<div class="row" style="gap:8px;flex-wrap:wrap;margin:8px 0"><button class="btn sm" data-dn="nomina" data-id="${id}">${icon('file', 18)} Nómina</button>
    <button class="btn sm" data-dn="volantes" data-id="${id}">${icon('receipt', 18)} Volantes</button><button class="btn sm" data-dn="costo_tss" data-id="${id}">${icon('file', 18)} Costo y TSS</button>
    <button class="btn sm" data-xn="nomina" data-id="${id}">${icon('book', 18)} Excel</button><button class="btn sm" data-xn="costo_tss" data-id="${id}">${icon('book', 18)} Excel TSS</button></div>`;
}
function wireDocsNomina(root) {
  $$('[data-dn]', root).forEach((b) => b.addEventListener('click', () => verDocumento(b.dataset.dn, { id: b.dataset.id })));
  $$('[data-xn]', root).forEach((b) => b.addEventListener('click', () => ocupado(b, () => excelDe(b.dataset.xn, { id: b.dataset.id }))));
}
function docsEmpleado(e) {
  return `<div class="sec">Documentos</div><div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:10px">${Object.entries(KIND_DOC).map(([k, t]) => `<button class="btn sm" data-nk="${k}">${icon('plus', 18)} ${t}</button>`).join('')}
    <button class="btn sm" data-hx="${esc(e.id)}">${icon('book', 18)} Historial en Excel</button></div>`;
}
function wireDocsEmpleado(root, e, done) {
  $$('[data-nk]', root).forEach((b) => b.addEventListener('click', () => editarDocRRHH(b.dataset.nk, '', e.id, done)));
  $$('[data-hx]', root).forEach((b) => b.addEventListener('click', () => ocupado(b, () => excelDe('historial', { id: e.id }))));
}

// ---------- CONFIGURACIÓN: ticket e impresora, respaldos y sesiones ----------
async function verTicket() {
  let c;
  try { c = await api('ticket_cfg', {}); } catch (e) { return fail(e); }
  const F = [{ k: 'tw', t: 'Ancho del papel', type: 'sel', opts: [[80, '80 mm'], [58, '58 mm']] },
    { k: 'printer', t: 'Impresora de tickets (de la PC)', type: 'sel', opts: [['', 'Preguntar cada vez'], ...c.printers.map((p) => [p, p])] },
    { k: 'fs', t: 'Tamaño de la letra', type: 'sel', opts: c.tamanos.map((x) => [x.k, x.t]) }, { k: 'logo_px', t: 'Tamaño del logo', type: 'sel', opts: c.logos.map((x) => [x.k, x.t]) },
    { k: 'copies', t: 'Copias al imprimir', type: 'sel', opts: [1, 2, 3, 4, 5].map((n) => [n, `${n} copia(s)`]) },
    { k: 'ask_print', t: 'Marcar «Imprimir ticket» por defecto al cobrar', type: 'check' },
    { k: 'cajon', t: 'Abrir el cajón al cobrar en efectivo', type: 'check' }, { k: 'cajon_pin', t: 'Conector del cajón', type: 'sel', opts: c.pines.map((x) => [x.k, x.t]) },
    ...c.opciones.map((o) => ({ k: 'o_' + o.k, t: o.t, type: 'check' })),
    { k: 'slogan', t: 'Frase debajo del nombre (opcional)', ph: 'Ej.: Todo para tu construcción' }, { k: 'foot', t: 'Mensaje al pie del ticket', ph: '¡Gracias por su compra!' },
    { k: 'foot2', t: 'Segundo mensaje al pie', ph: 'Cambios solo con este ticket, dentro de 7 días' }];
  const v = { ...c, ...c.tk };
  c.opciones.forEach((o) => { v['o_' + o.k] = c.tk[o.k]; });
  const L = sheet({ title: 'Ticket e impresora', full: true, body: `${campos(F, v)}<div class="sec">Vista previa</div><div class="docv tk"><iframe sandbox="allow-same-origin" title="Ticket"></iframe></div>`,
    foot: `<div class="btns" style="grid-template-columns:auto auto 1fr"><button class="btn" id="tc" aria-label="Probar cajón">${icon('cash', 20)}</button>
      <button class="btn" id="tp" aria-label="Imprimir ticket de prueba">${icon('print', 20)}</button><button class="btn main" id="ok">${icon('check', 20)} Guardar</button></div>` });
  const B = L.bd, ifr = $('iframe', B);
  const datos = () => {
    const d = leer(B, F), tk = { fs: num(d.fs), logo_px: num(d.logo_px), copies: num(d.copies), slogan: d.slogan, foot2: d.foot2 };
    c.opciones.forEach((o) => { tk[o.k] = d['o_' + o.k]; });
    return { tw: num(d.tw), printer: d.printer, ask_print: d.ask_print, cajon: d.cajon, cajon_pin: num(d.cajon_pin), foot: d.foot, tk };
  };
  let t = 0;
  const vista = () => { clearTimeout(t); t = setTimeout(async () => {
    const d = datos();
    try {
      const r = await api('ticket_vista', d);
      ifr.style.width = (d.tw === 58 ? 220 : 300) + 'px';
      ifr.onload = () => { ifr.style.height = ifr.contentDocument.documentElement.scrollHeight + 'px'; };
      ifr.srcdoc = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>body{margin:8px;font-family:"Segoe UI",Roboto,Arial,sans-serif;font-size:11px}img{max-width:100%}</style></head><body>${r.html}</body></html>`;
    } catch (e) { /* solo la vista previa */ }
  }, 250); };
  B.addEventListener('change', vista); B.addEventListener('input', vista); vista();
  $('#ok', L.ft).addEventListener('click', (e) => ocupado(e.currentTarget, async () => { await api('ticket_guardar', datos()); toast('Configuración del ticket guardada.', 'ok'); await L.close(); }));
  $('#tp', L.ft).addEventListener('click', (e) => ocupado(e.currentTarget, async () => { await api('ticket_guardar', datos()); const r = await api('ticket_prueba', {}); toast(r.msg, 'ok', 3500); }));
  $('#tc', L.ft).addEventListener('click', (e) => ocupado(e.currentTarget, async () => { const r = await api('cajon_probar', {}); toast(r.msg, '', 3500); }));
}
async function verPC() {
  let r;
  try { r = await api('pc', {}); } catch (e) { return fail(e); }
  const L = sheet({ title: 'Respaldos y sesiones', full: true, body: '<div id="pcx"></div>',
    foot: `<button class="btn main" id="rb">${icon('db', 20)} Hacer un respaldo ahora</button>` });
  const paint = () => {
    $('#pcx', L.bd).innerHTML = `<div class="change sm"><span>Último respaldo automático</span><b>${r.ultimo ? fechaHora(r.ultimo) : '—'}</b></div>
      <p class="sm mu">${r.auto.on ? `Al cerrar el programa se guarda una copia (se dejan las últimas ${r.auto.keep}).` : 'El respaldo automático está apagado.'} La carpeta y cargar un respaldo se hacen en la PC.</p>
      <div class="sec">Respaldos en la carpeta</div>${r.respaldos.length ? `<div class="list">${r.respaldos.map((x) => `<div class="it"><div class="grow"><div class="tt sm ell">${esc(x.name)}</div>
        <div class="ss">${fechaHora(x.ts)}</div></div><div class="rr ss">${x.kb.toLocaleString('es-DO')} KB</div></div>`).join('')}</div>` : '<div class="empty">No hay respaldos en la carpeta.</div>'}
      <div class="sec">Celulares conectados</div><div class="list">${r.sesiones.map((s) => `<div class="it"><div class="av">${esc(initials(s.name))}</div><div class="grow"><div class="tt">${esc(s.name)}</div>
        <div class="ss">${esc(s.dev || '')}${s.last ? ' · visto ' + fechaHora(s.last) : s.ts ? ' · entró ' + fechaHora(s.ts) : ''}</div></div></div>`).join('')}
        <button class="it" id="sx"><div class="av" style="color:var(--red)">${icon('out', 20)}</div><div class="grow"><div class="tt">Cerrar todas las sesiones</div><div class="ss">Cada uno tendrá que volver a entrar (tú también)</div></div></button></div>`;
    $('#sx', L.bd).addEventListener('click', async () => {
      if (!await dialog({ title: '¿Cerrar todas las sesiones del celular?', text: 'Sirve si se perdió un celular. Todos tendrán que volver a entrar, también tú.', ok: 'Cerrar todas', danger: true })) return;
      try { await api('sesiones_cerrar', {}); toast('Sesiones cerradas. Vuelve a entrar.', '', 3500); setTimeout(() => salir(true), 900); } catch (e) { fail(e); }
    });
  };
  paint();
  $('#rb', L.ft).addEventListener('click', (e) => ocupado(e.currentTarget, async () => {
    const x = await api('respaldo_ahora', {}); r.respaldos = x.respaldos; r.ultimo = Date.now(); paint(); vib(30); toast(`Respaldo guardado: ${x.name}`, 'ok', 3500);
  }));
}

// ---------- ETIQUETAS ----------
async function verEtiquetas(first) {
  if (!soloPC()) return;
  let c;
  try { c = await api('etiquetas_cfg', {}); } catch (e) { return fail(e); }
  const items = []; // [{id, name, code, price, n}]
  const add = (p, n = 1) => { const x = items.find((i) => i.id === p.id); if (x) x.n += n; else items.push({ id: p.id, name: p.name, code: p.code || '', price: p.price, n }); };
  if (first) add(first);
  const F = [{ k: 'size', t: 'Tamaño', type: 'sel', opts: c.tamanos.map((x) => [x.k, x.t]) }, ...c.casillas.map((x) => ({ k: x.k, t: x.t, type: 'check' }))];
  const L = sheet({ title: 'Etiquetas con código de barras', full: true, body: `<div class="row" style="gap:8px;margin-bottom:10px"><button class="btn sm main" id="ep">${icon('plus', 18)} Producto</button>
      <select id="ed" class="grow"><option value="">Agregar un departamento…</option>${c.depts.map((d) => `<option>${esc(d)}</option>`).join('')}</select></div>
    <div id="el"></div><div class="sec">Opciones</div>${campos(F, c.o)}`,
  foot: `<div class="btns" style="grid-template-columns:auto 1fr"><button class="btn" id="ec">${icon('tag', 20)} Dar códigos</button><button class="btn main" id="ok">${icon('share', 20)} PDF de etiquetas</button></div>` });
  const B = L.bd;
  const paint = () => {
    const n = items.reduce((s, x) => s + x.n, 0), sin = items.filter((x) => !x.code).length;
    $('#el', B).innerHTML = items.length ? `<div class="list">${items.map((x, i) => `<div class="it"><div class="grow"><div class="tt ell">${esc(x.name)}</div>
      <div class="ss" style="${x.code ? '' : 'color:var(--red)'}">${x.code ? esc(x.code) : 'sin código'} · ${money(x.price)}</div></div>
      <div class="row" style="gap:6px"><input class="num cp" data-i="${i}" type="number" inputmode="numeric" min="0" value="${x.n}" style="width:64px;text-align:center"><button class="btn sm" data-x="${i}" aria-label="Quitar">${icon('x', 16)}</button></div></div>`).join('')}</div>
      <div class="sm mu" style="margin:-4px 2px 10px">${n} etiqueta(s) de ${items.length} producto(s)${sin ? ` · <span style="color:var(--red)">${sin} sin código</span>` : ''}</div>` : '<div class="empty"><span class="big">🏷</span>Agrega productos para hacer sus etiquetas.</div>';
    $$('.cp', B).forEach((inp) => inp.addEventListener('input', () => { items[+inp.dataset.i].n = Math.max(0, Math.round(num(inp.value))); }));
    $$('[data-x]', B).forEach((b) => b.addEventListener('click', () => { items.splice(+b.dataset.x, 1); paint(); }));
  };
  paint();
  $('#ep', B).addEventListener('click', async () => { const p = await elegirProducto(); if (p) { add(p); paint(); } });
  $('#ed', B).addEventListener('change', async (e) => {
    const d = e.target.value; e.target.value = '';
    if (!d) return;
    try { (await api('etiquetas_dept', { dept: d })).items.forEach((p) => add(p)); paint(); } catch (x) { fail(x); }
  });
  const lista = () => items.filter((x) => x.n > 0).map((x) => ({ id: x.id, n: x.n }));
  $('#ec', L.ft).addEventListener('click', (e) => ocupado(e.currentTarget, async () => {
    const sin = items.filter((x) => !x.code);
    if (!sin.length) return toast('Todos ya tienen código.', '');
    if (!await dialog({ title: `¿Dar código a ${sin.length} producto(s)?`, text: 'Se les da un código de barras interno (EAN-13 que empieza con 200). Queda guardado y la caja lo reconoce al escanear.', ok: 'Dar códigos' })) return;
    const r = await api('codigos_internos', { items: sin.map((x) => ({ id: x.id, n: 1 })) });
    for (const x of sin) { try { const p = (await api('producto', { id: x.id })).item; x.code = p.code || ''; } catch (er) { /* se ve al volver a abrir */ } }
    paint(); toast(`${r.n} código(s) dados.`, 'ok');
  }));
  $('#ok', L.ft).addEventListener('click', (e) => ocupado(e.currentTarget, async () => {
    if (!lista().length) return toast('Agrega al menos un producto.', 'err');
    await bajarArchivo('etiquetas_pdf', { items: lista(), o: leer(B, F) }, 'Etiquetas.pdf', 'application/pdf');
  }));
}

// ---------- menú ----------
const EXTRA_MODS = [
  { k: 'inv', t: 'Inventario', ss: 'Existencias, entradas, ajustes y movimientos', ic: 'box', ok: () => can('inventario'), run: () => verInventario() },
  { k: 'etq', t: 'Etiquetas', ss: 'Códigos de barras en PDF para imprimir', ic: 'tag', ok: () => can('productos'), run: () => verEtiquetas() },
];
for (const arr of [MODS, MENU]) {
  const i = arr.findIndex((m) => m.k === 'cxp');
  arr.splice(i + 1, 0, ...EXTRA_MODS);
}
