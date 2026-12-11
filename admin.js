/* Limoncito PDV · app del celular · módulos de Administración: Contabilidad, Facturador DGII, Personal y Configuración.
   Se carga después de modulos.js y usa sus ayudas (campos, formSheet, rango, row, badge, ocupado…). Todo necesita la PC
   (core/api_conta.py, api_rrhh.py y api_config.py). Para agregar una pantalla: una fila en ADMIN y su función. */

// Comparte un archivo (Excel, PDF) con «Compartir» del celular o, si no se puede, lo descarga.
async function compartirArchivo(blob, name, type) {
  const f = new File([blob], name, { type });
  if (navigator.canShare && navigator.canShare({ files: [f] })) {
    try { await navigator.share({ files: [f], title: name }); return; } catch (x) { if (x.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast('Archivo descargado.', 'ok');
}
// Elige un archivo del celular y lo devuelve en base64 (o null).
function elegirArchivo(accept) {
  return new Promise((res) => {
    const i = document.createElement('input');
    i.type = 'file'; i.accept = accept;
    i.addEventListener('change', () => {
      const f = i.files && i.files[0];
      if (!f) return res(null);
      if (f.size > 350 * 1024) { toast('Ese archivo es muy grande.', 'err'); return res(null); }
      const rd = new FileReader();
      rd.onload = () => res(String(rd.result).split(',')[1] || '');
      rd.onerror = () => res(null);
      rd.readAsDataURL(f);
    });
    i.click();
  });
}
// Pestañas dentro de una hoja: [[clave, texto]] y una función por clave que devuelve el HTML.
function pestanas(box, tabs, T, after, first) {
  box.innerHTML = `<div class="seg" style="margin-bottom:10px">${tabs.map(([k, t]) => `<button data-t="${k}">${t}</button>`).join('')}</div><div id="tb"></div>`;
  const show = (k) => { $$('[data-t]', box).forEach((b) => b.classList.toggle('on', b.dataset.t === k)); $('#tb', box).innerHTML = T[k](); if (after) after(k); };
  $$('[data-t]', box).forEach((b) => b.addEventListener('click', () => { vib(10); show(b.dataset.t); }));
  show(first || tabs[0][0]);
  return show;
}

// ---------- CONTABILIDAD ----------
const RAZ_FMT = { x: (v) => `${(+v).toFixed(2)}×`, pct: (v) => `${(+v).toFixed(1)}%`, money: (v) => money(v), veces: (v) => `${(+v).toFixed(1)} veces`, days: (v) => `${Math.round(v)} días` };
const SEM = { ok: ['#1e7a3c', 'Bien'], mid: ['#f2b01e', 'Regular'], bad: ['#b3261e', 'Atención'] };
function verConta() { // sin conexión: «Este mes» y «Este año» de la última conexión, y los gastos (se mandan al volver)
  const L =sheet({ title: 'Contabilidad', full: true, body: '<div id="cg"></div><div id="cx2"></div><div id="cc"></div>', foot: `<button class="btn main" id="ng">${icon('plus', 20)} Registrar gasto</button>` });
  let r = null, tab = 'er', A = '', B = '';
  const T = {
    er: () => `<div class="card">${r.er.map((x) => x.k === 'head' ? `<div class="sm b" style="margin:10px 0 2px">${esc(x.t)}</div>`
      : `<div class="row between sm" style="padding:4px 0;${x.k ? 'border-top:1px solid var(--line);font-weight:700' : ''}${x.k === 'big' ? ';font-size:15px' : ''}">
        <span class="${x.k ? '' : 'mu'}">${esc(x.t)}</span><span class="num ${x.k === 'big' ? (x.v >= 0 ? 'green' : 'red') : ''}">${money(x.v)}</span></div>`).join('')}</div>
      <p class="sm mu">Según las NIIF para las PYMES. El estado completo con notas y firmas se imprime en la PC.</p>`,
    bal: () => `<div class="kgrid">${[['Activo', r.bal.activo], ['Pasivo', r.bal.pasivo], ['Patrimonio', r.bal.patrimonio]].map(([t, v]) => `<div class="k"><div class="t">${t}</div><div class="v num" style="font-size:17px">${money(v)}</div></div>`).join('')}
        <div class="k ${r.bal.cuadra ? '' : 'warn'}"><div class="t">Cuadre</div><div class="v" style="font-size:17px">${r.bal.cuadra ? '✔ Cuadra' : 'No cuadra'}</div></div></div>
      <div class="sm mu" style="margin:-2px 4px 10px">Al ${dmy(r.b)} (la fecha «hasta»)</div>
      ${r.bal.grupos.filter((g) => g.rows.length).map((g) => `<div class="card"><h3>${esc(g.t)}</h3>${g.rows.map((x) => row(esc(x.name), money(x.v))).join('')}
        <div class="tot"><span class="mu">Total</span><b class="num">${money(g.total)}</b></div></div>`).join('')}`,
    raz: () => `<div class="list">${r.raz.map((x) => `<div class="it"><div class="grow"><div class="tt sm">${esc(x.t)}</div><div class="ss">${esc(x.txt)}</div></div>
      <div class="rr"><div class="b num">${x.v == null ? '—' : (RAZ_FMT[x.f] || String)(x.v)}</div>${x.sem ? `<div class="ss" style="color:${SEM[x.sem][0]}">● ${SEM[x.sem][1]}</div>` : ''}</div></div>`).join('')}</div>`,
    gas: () => {
      const max = Math.max(1, ...r.cats.map((c) => c.total));
      return `${r.cats.length ? `<div class="card"><h3>Por categoría <span class="sm mu">(sin ITBIS)</span></h3>${r.cats.map((c) => `<div style="margin:8px 0"><div class="row between sm"><span class="ell">${esc(c.name)}</span><b class="num">${money(c.total)}</b></div>
        <div class="stack" style="margin-top:3px;height:6px"><i style="width:${c.total / max * 100}%;background:#b35c00"></i></div></div>`).join('')}</div>` : ''}
      ${r.gastos.length ? `<div class="list">${r.gastos.map((g) => `<button class="it" data-g="${esc(g.id)}"><div class="grow"><div class="tt ell">${esc(g.prov || g.cat_name)}</div>
        <div class="ss ell">${dmy(g.date)} · ${esc(g.cat_name)}${g.desc ? ' · ' + esc(g.desc) : ''}</div></div><div class="rr"><div class="b num">${money(g.total)}</div><div class="ss">${esc(g.pago)}</div></div></button>`).join('')}</div>
        ${r.n_gastos > r.gastos.length ? `<p class="sm mu">Se muestran ${r.gastos.length} de ${r.n_gastos}. Elige un periodo más corto para ver los demás.</p>` : ''}` : '<div class="empty"><span class="big">🧾</span>No hay gastos en ese periodo.</div>'}`;
    },
  };
  const load = async (a = A, b = B) => {
    A = a; B = b;
    const out = $('#cc', L.bd);
    out.innerHTML = skel(3);
    try { r = await api('conta', { a, b }); } catch (e) { return fail(e); }
    const k = r.k;
    out.innerHTML = `${r.local ? `<div class="fixed">📴 Sin conexión: cifras de la última conexión con la PC (${fechaHora(r.desde)})${r.cambiado ? ', con los gastos que registraste sin conexión' : ''}. Los gastos se mandan solos al volver.</div>` : ''}
      <div class="hero-k" style="padding:14px"><div class="lab">${k.neta >= 0 ? 'Ganancia neta' : 'Pérdida neta'} · ${a === b ? dmy(a) : `${dmy(a)} al ${dmy(b)}`}</div>
        <div class="val num" style="font-size:30px">${money(k.neta)}</div><div class="chips"><span class="chip">Ventas netas ${money(k.ventas)}</span><span class="chip ${k.margen >= 0 ? 'up' : 'down'}">Margen ${pct(k.margen)}</span></div></div>
      <div class="kgrid"><div class="k"><div class="t">Ganancia bruta</div><div class="v num" style="font-size:17px">${money(k.gan)}</div></div>
        <div class="k"><div class="t">Gastos</div><div class="v num" style="font-size:17px">${money(k.gastos)}</div></div>
        <div class="k"><div class="t">Nómina</div><div class="v num" style="font-size:17px">${money(k.nomina)}</div></div>
        <div class="k"><div class="t">Caja y banco</div><div class="v num" style="font-size:17px">${money(r.bal.caja)}</div></div></div><div id="ct"></div>`;
    pestanas($('#ct', out), [['er', 'Resultados'], ['bal', 'Balance'], ['raz', 'Razones'], ['gas', `Gastos (${r.n_gastos})`]], T, (t) => {
      tab = t;
      $$('[data-g]', out).forEach((x) => x.addEventListener('click', () => editarGasto(r.gastos.find((g) => g.id === x.dataset.g), r, () => load())));
    }, tab);
  };
  $('#ng', L.ft).addEventListener('click', () => (r ? editarGasto(null, r, () => { tab = 'gas'; load(); }) : null));
  contaExtras($('#cx2', L.bd), () => [A, B], () => load()); // libros, DGII, documentos y datos fiscales (extra.js)
  rango($('#cg', L.bd), (a, b) => load(a, b), 'mes');
}
function editarGasto(g, r, done) {
  const o = r.opciones;
  const F = [{ k: 'total', t: 'Total pagado (con ITBIS)', type: 'num' }, { k: 'itbis', t: 'ITBIS incluido', type: 'num' },
    { k: 'cat', t: 'Categoría', type: 'sel', opts: o.cats.map((c) => [c.k, c.t]), def: '6299' },
    { k: 'pago', t: 'Forma de pago', type: 'sel', opts: o.pagos.map((p) => [p, p]), def: r.caja ? o.pagos[0] : 'Transferencia',
      hint: '«Efectivo de la caja» lo registra también como salida de caja (se resta en el corte).' },
    { k: 'date', t: 'Fecha', type: 'date', def: today() }, { k: 'prov', t: 'Proveedor', ph: 'Ej.: Edenorte' },
    { k: 'rnc', t: 'RNC del proveedor', ph: '9 u 11 dígitos' }, { k: 'ncf', t: 'NCF o e-NCF (para el 606)', ph: 'B0100000001' }, { k: 'desc', t: 'Descripción' }];
  const L = formSheet({ title: g ? 'Modificar gasto' : 'Nuevo gasto', F, v: g || {}, ok: 'Guardar gasto',
    save: async (d) => {
      if (d.total <= 0) { toast('Escribe el total del gasto.', 'err'); return false; }
      if (d.pago === 'Efectivo de la caja' && (!g || g.pago !== d.pago || g.total !== d.total) &&
        !await dialog({ title: 'Sale de la caja', text: `Se registra una salida de efectivo de ${money(d.total)} en el corte.`, ok: 'Seguir' })) return false;
      const x = await api('gasto_guardar', { ...d, id: g ? g.id : '' }); vib(30); toast(`Gasto guardado: ${x.name}.`, 'ok'); setTimeout(() => done && done(), 280);
    },
    danger: g ? { t: 'Eliminar', run: async () => {
      if (!await dialog({ title: '¿Eliminar este gasto?', text: `${esc(g.cat_name)} · ${money(g.total)}${g.pago === 'Efectivo de la caja' ? '. También se quita su salida de caja.' : ''}`, ok: 'Eliminar', danger: true })) return false;
      await api('gasto_borrar', { id: g.id }); toast('Gasto eliminado.', 'ok'); setTimeout(() => done && done(), 280);
    } } : null });
  const it = $('#f-itbis', L.bd);
  it.insertAdjacentHTML('afterend', '<div class="row" style="gap:8px;margin-top:6px"><button class="btn sm" id="i18">18 %</button><button class="btn sm" id="i0">Sin ITBIS</button></div>');
  $('#i18', L.bd).addEventListener('click', () => { const t = num($('#f-total', L.bd).value); it.value = r2(t - t / 1.18); });
  $('#i0', L.bd).addEventListener('click', () => { it.value = 0; });
}

// ---------- FACTURADOR DGII ----------
function verFG() {
  if (!soloPC()) return;
  const L = sheet({ title: 'Facturador DGII', full: true, body: `<div class="card sm"><b>Cómo funciona</b><div class="mu" style="margin-top:4px">1. Comparte el <b>Excel</b> a la PC (o a tu correo).<br>
    2. En Chrome, abre el Facturador Gratuito y cárgalo con la extensión «e-CF desde Excel»; revisa y emite cada e-CF.<br>
    3. Vuelve aquí con <b>e-NCF</b> y elige el mismo Excel para guardarlos en sus ventas.</div></div>
    <div id="fr"></div><label class="toggle" style="margin-bottom:10px"><input type="checkbox" id="fo" checked><span class="sw"></span><span class="grow">Solo las que no he exportado</span></label><div id="fp"></div>`,
  foot: `<div class="btns two"><button class="btn" id="fi" aria-label="Importar los e-NCF emitidos">${icon('down', 20)} e-NCF</button><button class="btn main" id="fx">${icon('share', 20)} Excel</button></div>` });
  let r = null, A = '', B = '';
  const load = async (a = A, b = B) => {
    A = a; B = b;
    const out = $('#fp', L.bd);
    out.innerHTML = skel(3);
    try { r = await api('fg', { a, b, only: $('#fo', L.bd).checked }); } catch (e) { return fail(e); }
    out.innerHTML = `<div class="hero-k" style="padding:14px"><div class="lab">Facturas a exportar</div><div class="val num" style="font-size:30px">${r.n}</div>
        <div class="chips"><span class="chip">${r.lineas} línea(s)</span>${r.T.map((t) => `<span class="chip">${esc(t.name)} ${money(t.total)}</span>`).join('')}</div></div>
      <div class="change" style="margin-bottom:10px"><span>Ventas del periodo sin e-NCF</span><b class="num">${r.pend}</b></div>
      ${r.W.length ? `<div class="card" style="background:#fde8d0"><h3 style="color:#8a3d00">Revisa (${r.nw})</h3>${r.W.map((w) => `<div class="sm" style="margin:4px 0">${esc(w)}</div>`).join('')}</div>` : ''}
      ${r.items.length ? `<div class="list">${r.items.map((x, i) => `<button class="it" data-i="${i}"><div class="grow"><div class="tt">${esc(x.no)} <span class="badge ${x.tipo === 31 ? 'ok' : ''}">E${x.tipo}</span></div>
        <div class="ss ell">${esc(x.date)} · ${esc(x.name || 'Consumidor final')}${x.rnc ? ' · ' + esc(x.rnc) : ''}</div></div><div class="rr"><div class="b num">${money(x.total)}</div><div class="ss">${x.n} línea(s)</div></div></button>`).join('')}</div>`
        : '<div class="empty"><span class="big">✅</span>No hay ventas por exportar en ese periodo.</div>'}`;
    $$('[data-i]', out).forEach((b2) => b2.addEventListener('click', () => {
      const x = r.items[+b2.dataset.i];
      sheet({ title: x.no, sub: `${esc(x.date)} · E${x.tipo}${x.rnc ? ' · RNC ' + esc(x.rnc) : ''}`, body: `<div class="list" style="box-shadow:none;border:1px solid var(--line)">${x.lines.map((l) => `<div class="it"><div class="grow"><div class="tt sm">${esc(l.d)}</div>
        <div class="ss">${qf(l.q)} ${esc(l.u)} × ${money(l.pu)} sin ITBIS · ITBIS ${esc(l.itbis)}${l.itbis === 'E' ? '' : '%'}${l.desc ? ` · desc. ${money(l.desc)}` : ''}</div></div></div>`).join('')}</div>
        <div class="tot"><span class="mu">Total de la venta</span><b class="num">${money(x.total)}</b></div>` });
    }));
  };
  $('#fo', L.bd).addEventListener('change', () => load());
  $('#fx', L.ft).addEventListener('click', (e) => ocupado(e.currentTarget, async () => {
    if (!r || !r.n) return toast('No hay ventas para exportar en ese periodo.', 'err');
    const nos = r.nos;
    const blob = await api('fg_excel', { a: A, b: B, only: $('#fo', L.bd).checked });
    await compartirArchivo(blob, r.file, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    if (await dialog({ title: '¿Marcar como exportadas?', text: `${nos.length} venta(s) salieron en el Excel. Si las marcas, no se repiten la próxima vez.`, ok: 'Sí, marcar', cancel: 'Todavía no' })) {
      const x = await api('fg_marcar', { nos }); toast(`${x.n} venta(s) marcadas.`, 'ok'); load();
    }
  }));
  $('#fi', L.ft).addEventListener('click', async (e) => {
    const data = await elegirArchivo('.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    if (data == null) return;
    await ocupado(e.currentTarget, async () => {
      const x = await api('fg_importar', { data });
      vib(30);
      if (x.bad.length) await dialog({ title: `${x.ok} e-NCF guardados`, text: `<b>No se aplicaron:</b><br>${x.bad.map(esc).join('<br>')}`, ok: 'Entendido', cancel: '' });
      else toast(`${x.ok} e-NCF guardados en sus ventas.`, 'ok');
      load();
    });
  });
  rango($('#fr', L.bd), (a, b) => load(a, b), 'mes');
}

// ---------- PERSONAL (RRHH y nómina) ----------
let RH = null; // listas (estado civil, formas de pago) de la última consulta
const F_EMP = () => [
  { k: 'fn', t: 'Nombres *' }, { k: 'ln', t: 'Apellidos' }, { k: 'ced', t: 'Cédula', ph: '000-0000000-0' }, { k: 'cargo', t: 'Cargo' },
  { k: 'sal', t: 'Sueldo bruto mensual', type: 'num' }, { k: 'ing', t: 'Fecha de ingreso', type: 'date', hint: 'Se usa en el preaviso, las vacaciones y la regalía.' },
  { k: 'tel', t: 'Teléfono', type: 'tel' }, { k: 'dir', t: 'Dirección' },
  { k: 'civil', t: 'Estado civil', type: 'sel', opts: (RH ? RH.civil : ['Soltero/a']).map((c) => [c, c]) },
  { k: 'sex', t: 'Sexo (para el trato en las cartas)', type: 'sel', opts: [['', 'Se deduce del nombre'], ['F', 'Femenino'], ['M', 'Masculino']] },
  { k: 'act', t: 'Empleado activo', type: 'check', def: true }, { k: 'out', t: 'Fecha de salida (si ya no trabaja)', type: 'date' },
];
const NOM_ST = { borrador: ['Sin pagar', 'low'], pagada: ['Pagada', 'ok'], nueva: ['Nueva', ''] };
function verRRHH(first = 'emp') {
  if (!soloPC()) return;
  const L = sheet({ title: 'Personal', full: true, body: '<div id="rh"></div>', foot: '<div id="rf"></div>' });
  let tab = first;
  const load = async () => {
    const out = $('#rh', L.bd);
    let r;
    try { r = RH = await api('rrhh', {}); } catch (e) { return fail(e); }
    out.innerHTML = `<div class="hero-k" style="padding:14px"><div class="lab">Sueldos de los ${r.n_act} empleado(s) activos</div><div class="val num" style="font-size:28px">${money(r.sal_tot)}</div>
      <div class="chips"><span class="chip">al mes, sin aportes</span></div></div><div id="rt"></div>`;
    pestanas($('#rt', out), [['emp', `Empleados (${r.emps.length})`], ['nom', 'Nóminas'], ['doc', 'Documentos'], ['nav', 'Navidad']], {
      doc: () => '<div id="rx"></div>', nav: () => '<div id="rx"></div>', // se llenan solas (extra.js)
      emp: () => r.emps.length ? `<div class="list">${r.emps.map((e) => `<button class="it" data-e="${esc(e.id)}" ${e.act ? '' : 'style="opacity:.6"'}><div class="av">${esc(initials(e.name))}</div>
        <div class="grow"><div class="tt ell">${esc(e.name)}</div><div class="ss ell">${esc(e.cargo || '—')}${e.antig && e.antig !== '-' ? ' · ' + esc(e.antig) : ''}</div></div>
        <div class="rr"><div class="b num">${money(e.sal)}</div>${e.act ? '' : '<span class="badge gray">Inactivo</span>'}</div></button>`).join('')}</div>` : '<div class="empty"><span class="big">👷</span>Todavía no hay empleados.</div>',
      nom: () => r.noms.length ? `<div class="list">${r.noms.map((n) => `<button class="it" data-n="${esc(n.id)}"><div class="grow"><div class="tt ell">${esc(n.no)} · ${esc(n.label)}</div>
        <div class="ss">${n.n} empleado(s)${n.pago ? ' · pagada el ' + dmy(n.pago) + ' · ' + esc(n.forma) : ''}</div></div>
        <div class="rr"><div class="b num">${money(n.neto)}</div><span class="badge ${NOM_ST[n.status][1]}">${NOM_ST[n.status][0]}</span></div></button>`).join('')}</div>` : '<div class="empty"><span class="big">💵</span>Todavía no hay nóminas.</div>',
    }, (t) => {
      tab = t;
      if (t === 'doc') return rrhhDocsTab($('#rx', out), $('#rf', L.ft));
      if (t === 'nav') return navidadTab($('#rx', out), $('#rf', L.ft), load);
      $('#rf', L.ft).innerHTML = t === 'emp' ? `<button class="btn main" id="ne">${icon('plus', 20)} Nuevo empleado</button>` : `<button class="btn main" id="nn">${icon('plus', 20)} Nueva nómina</button>`;
      const ne = $('#ne', L.ft), nn = $('#nn', L.ft);
      if (ne) ne.addEventListener('click', () => editarEmpleado(null, load));
      if (nn) nn.addEventListener('click', (e) => ocupado(e.currentTarget, async () => { const x = (await api('nomina', {})).item; editarNomina(x, load); }));
      $$('[data-e]', out).forEach((b) => b.addEventListener('click', () => verEmpleado(b.dataset.e, load)));
      $$('[data-n]', out).forEach((b) => b.addEventListener('click', () => verNomina(b.dataset.n, load)));
    }, tab);
  };
  load();
}
async function verEmpleado(id, done) {
  let r;
  try { r = await api('empleado', { id }); } catch (e) { return fail(e); }
  const e = r.item;
  const L = sheet({ title: e.name, sub: `${esc(e.cargo || '')}${e.act ? '' : ' · Inactivo'}`, full: true, body: `
    <div class="hero-k" style="padding:14px"><div class="lab">Sueldo bruto mensual</div><div class="val num" style="font-size:28px">${money(e.sal)}</div>
      <div class="chips">${e.antig && e.antig !== '-' ? `<span class="chip">${esc(e.antig)}</span>` : ''}${e.last ? `<span class="chip">Último neto ${money(e.last.neto)}</span>` : ''}</div></div>
    <div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:10px">${telBtn(e.tel)}</div>
    <div class="card sm">${row('Cédula', esc(e.ced || '—'))}${row('Ingreso', e.ing ? dmy(e.ing) : '—')}${e.out ? row('Salida', dmy(e.out)) : ''}${row('Estado civil', esc(e.civil || '—'))}
      ${e.tel ? row('Teléfono', esc(e.tel)) : ''}${e.dir ? row('Dirección', esc(e.dir)) : ''}</div>
    <div class="sec">Pagos</div>${r.hist.length ? `<div class="list">${r.hist.map((h) => `<div class="it"><div class="grow"><div class="tt sm">${esc(h.no)} · ${esc(h.label)}</div>
      <div class="ss">Bruto ${money(h.bruto)}${h.he ? ' · horas extras ' + money(h.he) : ''} · descuentos ${money(h.desc)}</div></div><div class="rr"><div class="b num">${money(h.neto)}</div>
      <span class="badge ${NOM_ST[h.status][1]}">${NOM_ST[h.status][0]}</span></div></div>`).join('')}</div>` : '<div class="empty">Todavía no tiene pagos.</div>'}
    ${docsEmpleado(e)}`,
  foot: `<button class="btn main" id="ed">${icon('edit', 20)} Modificar los datos</button>` });
  const reload = async () => { await L.close(); if (done) await done(); await verEmpleado(id, done); };
  wireDocsEmpleado(L.bd, e, done);
  $('#ed', L.ft).addEventListener('click', () => editarEmpleado(e, reload, async () => { await L.close(); if (done) done(); }));
}
function editarEmpleado(e, done, onDelete) {
  formSheet({ title: e ? 'Datos del empleado' : 'Nuevo empleado', F: F_EMP(), v: e || { civil: RH && RH.civil[0] },
    save: async (d) => {
      const r = await api('empleado_guardar', { ...d, id: e ? e.id : '' });
      toast(r.aviso || `${r.name} guardado.`, r.aviso ? '' : 'ok', r.aviso ? 4500 : 2600); setTimeout(() => done && done(), 280);
    },
    danger: e ? { t: 'Eliminar', run: async () => {
      if (!await dialog({ title: `¿Eliminar a ${e.name}?`, text: 'Sus nóminas y documentos ya hechos no se borran. Si solo dejó de trabajar, mejor desmarca «Empleado activo».', ok: 'Eliminar', danger: true })) return false;
      await api('empleado_borrar', { id: e.id }); toast('Empleado eliminado.', 'ok'); await back(1); if (onDelete) onDelete(); return false;
    } } : null });
}
async function verNomina(id, done) {
  let x;
  try { x = (await api('nomina', { id })).item; } catch (e) { return fail(e); }
  const pag = x.status === 'pagada', t = x.tot;
  const L = sheet({ title: `${x.no} · ${x.label}`, sub: pag ? `Pagada el ${dmy(x.pago)} · ${esc(x.forma)}` : 'Sin pagar', full: true, body: `
    <div class="hero-k" style="padding:14px"><div class="lab">Neto a pagar</div><div class="val num" style="font-size:30px">${money(t.neto)}</div>
      <div class="chips"><span class="chip">${x.n} empleado(s)</span><span class="chip">Costo para la empresa ${money(t.costo)}</span></div></div>
    <div class="card">${row('Sueldos brutos', money(t.bruto))}${t.he ? row('Horas extras', money(t.he)) : ''}${row('AFP del empleado', '−' + money(t.afp))}${row('ARS (SFS) del empleado', '−' + money(t.ars))}
      ${t.desc - t.afp - t.ars > 0.004 ? row('Otros descuentos', '−' + money(t.desc - t.afp - t.ars)) : ''}<div class="tot"><span class="mu">Neto</span><b class="num">${money(t.neto)}</b></div>
      <div class="sm mu" style="margin-top:6px">Aportes de la empresa (TSS e INFOTEP): ${money(t.eTot)}</div></div>
    <div class="list">${x.rows.filter((r) => r.on).map((r) => `<div class="it"><div class="grow"><div class="tt ell">${esc(r.name)}</div>
      <div class="ss">Bruto ${money(r.bruto)}${r.he ? ' · h. extras ' + money(r.he) : ''} · AFP ${money(r.afp)} · ARS ${money(r.ars)}${r.prest ? ' · otros ' + money(r.prest) : ''}</div></div>
      <div class="rr b num">${money(r.neto)}</div></div>`).join('')}</div>
    ${docsNomina(x)}<p class="sm mu">${pag ? 'Ya pasó a Contabilidad: no se puede modificar.' : 'Al pagarla se hace su asiento en Contabilidad y ya no se puede modificar.'}</p>`,
  foot: pag ? '<div class="btns"><button class="btn danger" id="bo">Borrar la nómina</button></div>'
    : `<div class="btns" style="grid-template-columns:auto auto 1fr"><button class="btn danger" id="bo">Borrar</button><button class="btn" id="ed" aria-label="Modificar">${icon('edit', 20)}</button>
      <button class="btn main" id="pg">${icon('cash', 20)} Pagar</button></div>` });
  const after = async () => { await L.close(); if (done) await done(); };
  const reload = async () => { await after(); await verNomina(id, done); };
  wireDocsNomina(L.bd);
  const on = (s, fn) => { const b = $(s, L.ft); if (b) b.addEventListener('click', fn); };
  on('#ed', () => editarNomina(x, reload));
  on('#pg', () => pagarNomina(x, reload));
  on('#bo', (e) => ocupado(e.currentTarget, async () => {
    if (!pag && !await dialog({ title: `¿Borrar la ${x.label.toLowerCase()}?`, text: 'No se puede deshacer.', ok: 'Borrar', danger: true })) return;
    try { await api('nomina_borrar', { id, force: false }); } catch (err) {
      if (err.status !== 409 || !err.data.confirm || !await dialog({ title: 'Nómina pagada', text: esc(err.message), ok: 'Borrar de todos modos', danger: true })) { if (err.status !== 409) throw err; return; }
      await api('nomina_borrar', { id, force: true });
    }
    toast('Nómina borrada.', 'ok'); await after();
  }));
}
function editarNomina(x, done) {
  const nueva = !x.id;
  const L = sheet({ title: nueva ? 'Nueva nómina' : `Modificar ${x.no}`, sub: `AFP ${x.afpR}% · ARS ${x.arsR}% (se cambian en la PC)`, full: true, body: `
    <div class="row" style="gap:8px"><div class="field grow"><span>Número</span><input id="nno" type="number" inputmode="numeric" class="num" value="${parseInt(String(x.no).replace(/\D/g, ''), 10) || ''}"></div>
      <div class="field grow"><span>Fecha de la nómina</span><input id="nfe" type="date" value="${x.date}"></div></div>
    <p class="sm mu" style="margin:0 2px 10px">Horas extras: escribe el monto total (las horas por tipo se ponen en la PC). «Otros descuentos»: préstamos, avances…</p>
    ${x.rows.map((r, i) => `<div class="card" data-r="${i}"><label class="toggle" style="margin:0 0 6px"><input type="checkbox" class="on" ${r.on ? 'checked' : ''}><span class="sw"></span>
      <span class="grow"><b>${esc(r.name)}</b><span class="sm mu" style="display:block">${esc(r.cargo || '')}</span></span></label>
      <div class="row" style="gap:8px"><div class="field grow"><span>Bruto</span><input class="num br" type="number" step="any" inputmode="decimal" value="${r.bruto}"></div>
        <div class="field grow"><span>H. extras</span><input class="num he" type="number" step="any" inputmode="decimal" value="${r.he || 0}"></div>
        <div class="field grow"><span>Otros desc.</span><input class="num pr" type="number" step="any" inputmode="decimal" value="${r.prest || 0}"></div></div></div>`).join('')}`,
  foot: `<button class="btn main" id="ok">${icon('check', 20)} Guardar nómina</button>` });
  $('#ok', L.ft).addEventListener('click', (e) => ocupado(e.currentTarget, async () => {
    const rows = $$('[data-r]', L.bd).map((c) => { const r = x.rows[+c.dataset.r]; return { eid: r.eid, on: $('.on', c).checked, bruto: num($('.br', c).value), he: num($('.he', c).value), he0: r.he || 0, prest: num($('.pr', c).value) }; });
    if (!rows.some((r) => r.on)) return toast('Marca al menos un empleado.', 'err');
    const r = await api('nomina_guardar', { id: x.id || '', date: $('#nfe', L.bd).value, no: num($('#nno', L.bd).value), rows });
    vib(30); toast(`${r.no} guardada. Revísala y págala cuando toque.`, 'ok', 3500); await L.close(); if (done) done();
  }));
}
function pagarNomina(x, done) {
  const F = [{ k: 'date', t: 'Fecha de pago', type: 'date', def: x.date <= today() ? x.date : today() },
    { k: 'forma', t: 'Se paga', type: 'sel', opts: [['Transferencia', 'Por transferencia (banco)'], ['Efectivo', 'En efectivo']], def: x.forma || 'Transferencia' }];
  if (can('caja')) F.push({ k: 'caja', t: `Sacar de la caja el efectivo (${money(x.tot.neto)})`, type: 'check', def: true, hint: 'Solo si se paga en efectivo; se resta en el corte.' });
  formSheet({ title: `Pagar ${x.label.toLowerCase()}`, extra: `<div class="change"><span>Neto a pagar</span><b class="num">${money(x.tot.neto)}</b></div>`, F, ok: 'Marcar como pagada',
    save: async (d) => {
      if (!await dialog({ title: '¿Marcar como pagada?', text: 'Se hace su asiento en Contabilidad y ya no se puede modificar.', ok: 'Sí, pagada' })) return false;
      const r = await api('nomina_pagar', { ...d, id: x.id, caja: !!d.caja }); vib([30, 50, 60]); toast(`${r.name} pagada.`, 'ok'); setTimeout(() => done && done(), 280);
    } });
}

// ---------- CONFIGURACIÓN ----------
function verConfig() {
  if (!soloPC()) return;
  const L = sheet({ title: 'Configuración', full: true, body: '<div id="cf"></div>' });
  const load = async () => {
    const out = $('#cf', L.bd);
    let r;
    try { r = await api('config', {}); } catch (e) { return fail(e); }
    const em = r.empresa;
    out.innerHTML = `<div class="card"><h3>Datos de la empresa</h3>${r.campos.map((c) => row(esc(c.t), esc(em[c.k] || '—'))).join('')}
        ${row('Costo del inventario', esc((r.costeos.find((c) => c.k === r.costeo) || {}).t || r.costeo))}
        <button class="btn sm" id="ee" style="margin-top:8px">${icon('edit', 18)} Modificar</button></div>
      <div class="sec">Usuarios y permisos</div><div class="list">${r.users.map((u) => `<button class="it" data-u="${esc(u.id)}" ${u.active ? '' : 'style="opacity:.6"'}><div class="av">${esc(initials(u.name))}</div>
        <div class="grow"><div class="tt ell">${esc(u.name)}${u.id === r.me ? ' <span class="sm mu">(tú)</span>' : ''}</div><div class="ss">${esc(u.user)} · ${u.active ? '' : 'inactivo · '}${u.role === 'Administrador' ? 'todo' : u.perms.length + ' permiso(s)'}</div></div>
        <span class="badge ${u.role === 'Administrador' ? 'ok' : ''}">${esc(u.role)}</span></button>`).join('')}
        <button class="it" id="nu"><div class="av">${icon('plus', 20)}</div><div class="grow"><div class="tt">Nuevo usuario</div></div></button></div>
      <div class="sec">Departamentos</div><div class="list">${r.depts.map((d, i) => `<button class="it" data-d="${i}"><div class="grow"><div class="tt">${esc(d.name)}</div></div><div class="rr ss">${d.n} producto(s)</div></button>`).join('')}
        <button class="it" id="nd"><div class="av">${icon('plus', 20)}</div><div class="grow"><div class="tt">Agregar departamento</div></div></button></div>
      <div class="sec">La PC</div><div class="list"><button class="it" id="tk"><div class="av">${icon('print', 20)}</div><div class="grow"><div class="tt">Ticket e impresora</div><div class="ss">Papel, qué sale en el ticket, cajón de dinero</div></div>›</button>
        <button class="it" id="pcr"><div class="av">${icon('db', 20)}</div><div class="grow"><div class="tt">Respaldos y sesiones</div><div class="ss">Respaldar ahora, celulares conectados</div></div>›</button>
        <button class="it" id="ac"><div class="av">${icon('book', 20)}</div><div class="grow"><div class="tt">Actividad</div><div class="ss">Quién hizo qué y cuándo</div></div>›</button>
        <button class="it" id="acx"><div class="av">${icon('share', 20)}</div><div class="grow"><div class="tt">Actividad en Excel</div></div></button></div>
      <p class="sm mu">El lector de código de barras, la carpeta de respaldos y la conexión del celular se configuran en la PC.</p>`;
    $('#ee', out).addEventListener('click', () => formSheet({ title: 'Datos de la empresa', F: [...r.campos.map((c) => ({ k: c.k, t: c.t })),
      { k: 'costeo', t: 'Costo del inventario', type: 'sel', opts: r.costeos.map((c) => [c.k, c.t]) }], v: { ...em, costeo: r.costeo },
    save: async (d) => { await api('empresa_guardar', d); toast('Datos guardados. Salen en los tickets y los PDF.', 'ok'); setTimeout(load, 280); } }));
    $$('[data-u]', out).forEach((b) => b.addEventListener('click', () => editarUsuario(r.users.find((u) => u.id === b.dataset.u), r, load)));
    $('#nu', out).addEventListener('click', () => editarUsuario(null, r, load));
    $$('[data-d]', out).forEach((b) => b.addEventListener('click', () => {
      const d = r.depts[+b.dataset.d];
      formSheet({ title: 'Renombrar departamento', F: [{ k: 'name', t: 'Nombre nuevo', hint: `Cambia también en sus ${d.n} producto(s). Si ya existe, se juntan.` }], v: { name: d.name },
        save: async (x) => { if (!x.name) { toast('Escribe el nombre.', 'err'); return false; } await api('depto_renombrar', { old: d.name, name: x.name }); toast('Departamento renombrado.', 'ok'); setTimeout(load, 280); } });
    }));
    $('#nd', out).addEventListener('click', () => formSheet({ title: 'Nuevo departamento', F: [{ k: 'name', t: 'Nombre' }], ok: 'Agregar',
      save: async (x) => { if (!x.name) { toast('Escribe el nombre.', 'err'); return false; } await api('depto_agregar', x); toast('Departamento agregado.', 'ok'); setTimeout(load, 280); } }));
    $('#ac', out).addEventListener('click', verActividad);
    $('#tk', out).addEventListener('click', verTicket);
    $('#pcr', out).addEventListener('click', verPC);
    $('#acx', out).addEventListener('click', (e) => ocupado(e.currentTarget, () => excelDe('actividad', { a: addDays(today(), -29), b: today() })));
  };
  load();
}
function editarUsuario(u, r, done) {
  const ADMIN = 'Administrador';
  const permsF = [...r.pantallas, ...r.acciones.map((a) => ({ k: a.k, t: '⚙ ' + a.t }))].map((p) => ({ k: 'p_' + p.k, t: p.t, type: 'check' }));
  const roles = r.roles.filter((x) => r.admin || x.k !== ADMIN).map((x) => [x.k, x.k]);
  if (u && u.role === ADMIN && !r.admin) return toast('Solo un Administrador puede cambiar a otro Administrador.', 'err');
  const F = [{ k: 'name', t: 'Nombre (sale en tickets y reportes) *' }, { k: 'user', t: 'Usuario para entrar *', ph: 'p. ej. maria' },
    { k: 'pw', t: u ? 'Contraseña nueva (vacía = no cambiarla)' : 'Contraseña *', ph: 'Al menos 4 caracteres' },
    { k: 'active', t: 'Activo (puede entrar)', type: 'check', def: true }, { k: 'role', t: 'Rol', type: 'sel', opts: roles, def: 'Cajero' }];
  const v = u ? { ...u, pw: '' } : { role: 'Cajero', active: true };
  const base = (u ? u.perms : (r.roles.find((x) => x.k === 'Cajero') || { perms: [] }).perms);
  base.forEach((k) => { v['p_' + k] = true; });
  const L = formSheet({ title: u ? `Usuario ${u.name}` : 'Nuevo usuario', F: [...F, ...permsF], v, extra: '', ok: 'Guardar usuario',
    save: async (d) => {
      const perms = permsF.filter((p) => d[p.k]).map((p) => p.k.slice(2));
      const x = await api('usuario_guardar', { id: u ? u.id : '', name: d.name, user: d.user, pw: d.pw, role: d.role, active: d.active, perms });
      toast(`${x.name} guardado.`, 'ok');
      if (x.relogin) { toast('Cambiaste tu contraseña: vuelve a entrar.', '', 4000); return setTimeout(() => salir(true), 900); }
      setTimeout(() => done && done(), 280);
    },
    danger: u && u.id !== r.me ? { t: 'Eliminar', run: async () => {
      if (!await dialog({ title: `¿Eliminar el usuario ${u.name}?`, text: 'Su actividad pasada se conserva.', ok: 'Eliminar', danger: true })) return false;
      await api('usuario_borrar', { id: u.id }); toast('Usuario eliminado.', 'ok'); setTimeout(() => done && done(), 280);
    } } : null });
  const B = L.bd, rl = $('#f-role', B);
  // los permisos van en su propia sección; al elegir un rol se marcan los suyos (como en la PC)
  $('#f-' + permsF[0].k, B).closest('.toggle').insertAdjacentHTML('beforebegin', '<div class="sec">Permisos</div>');
  const marcar = () => {
    const role = r.roles.find((x) => x.k === rl.value);
    permsF.forEach((p) => {
      const c = $('#f-' + p.k, B);
      if (rl.value === ADMIN) c.checked = true;
      else if (rl.value !== 'Personalizado' && role) c.checked = role.perms.includes(p.k.slice(2));
      c.disabled = rl.value === ADMIN;
    });
  };
  rl.addEventListener('change', marcar);
  if (rl.value === ADMIN) marcar();
  permsF.forEach((p) => $('#f-' + p.k, B).addEventListener('change', () => {
    const role = r.roles.find((x) => x.k === rl.value);
    if (!role || rl.value === ADMIN || rl.value === 'Personalizado') return;
    const now = permsF.filter((q) => $('#f-' + q.k, B).checked).map((q) => q.k.slice(2)).sort().join();
    if (now !== [...role.perms].sort().join()) rl.value = 'Personalizado';
  }));
}
function verActividad() {
  const L = sheet({ title: 'Actividad', full: true, body: '<input id="aq" type="search" placeholder="Buscar: venta, corte, usuario…" style="margin-bottom:10px"><div id="ar"></div><div id="al"></div>' });
  let A = '', B = '', t = 0;
  const load = async () => {
    const out = $('#al', L.bd);
    out.innerHTML = loading();
    let r;
    try { r = await api('actividad', { a: A, b: B, q: $('#aq', L.bd).value }); } catch (e) { return fail(e); }
    out.innerHTML = r.items.length ? `<div class="list">${r.items.map((x) => `<div class="it"><div class="grow"><div class="tt sm">${esc(x.action)}</div>
      <div class="ss">${fechaHora(x.ts)} · ${esc(x.user)}${x.detail ? ' · ' + esc(x.detail) : ''}</div></div></div>`).join('')}</div>
      ${r.n > r.items.length ? `<p class="sm mu">Se muestran ${r.items.length} de ${r.n}. Busca o elige menos días para ver más.</p>` : ''}` : '<div class="empty">No hay actividad con eso.</div>';
  };
  $('#aq', L.bd).addEventListener('input', () => { clearTimeout(t); t = setTimeout(load, 250); });
  rango($('#ar', L.bd), (a, b) => { A = a; B = b; load(); }, 's7');
}

// ---------- menú: una fila por pantalla (sale en ☰ y en «Más», después de los otros módulos) ----------
const ADMIN_MODS = [
  { sec: 'Administración' },
  { k: 'conta', t: 'Contabilidad', ss: 'Estados, libros, gastos y DGII', ic: 'book', ok: () => can('contabilidad'), run: verConta },
  { k: 'fg', t: 'Facturador DGII', ss: 'Excel para los e-CF e importar e-NCF', ic: 'receipt', ok: () => can('facturador'), run: verFG },
  { k: 'rrhh', t: 'Personal', ss: 'Empleados, nóminas, cartas y Navidad', ic: 'people', ok: () => can('rrhh'), run: () => verRRHH() },
  { k: 'cfg', t: 'Configuración', ss: 'Empresa, usuarios, ticket, respaldos', ic: 'user', ok: () => can('config'), run: verConfig },
];
MODS.push(...ADMIN_MODS);
MENU.splice(MENU.findIndex((m) => m.sec === 'App'), 0, ...ADMIN_MODS);
