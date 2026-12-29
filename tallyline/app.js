/* Tallyline app: screens, forms and storage. Data stays in this browser. */
(function () {
  const B = window.Books, KEY = 'tallyline-v1', root = document.getElementById('app');
  const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
  const addDays = (s, n) => new Date(Date.parse(s) + n * 864e5).toISOString().slice(0, 10);
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const cents = v => { const n = Number(String(v).replace(/[^0-9.-]/g, '')); return Number.isFinite(n) ? Math.round(n * 100) : 0; };
  const dec = c => (c / 100).toFixed(2);

  let db = null, saveOk = true, range = { from: today().slice(0, 4) + '-01-01', to: today() }, report = 'pl', search = '';
  try { const s = localStorage.getItem(KEY); if (s) db = JSON.parse(s); } catch (e) { saveOk = false; }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); saveOk = true; } catch (e) { saveOk = false; toast('Could not save in this browser. Export a backup in Settings.'); } }

  const money = c => { try { return new Intl.NumberFormat('en-ZA', { style: 'currency', currency: db.settings.currency }).format(c / 100); } catch (e) { return dec(c); } };
  const acct = id => db.accounts.find(a => a.id === id) || { name: id };
  const contact = id => db.contacts.find(c => c.id === id) || { name: '—' };
  const banks = () => db.accounts.filter(a => a.bank);
  const rate = () => db.settings.vat ? Number(db.settings.rate) || 0 : 0;

  const opts = (list, sel) => list.map(a => `<option value="${esc(a.id)}"${a.id === sel ? ' selected' : ''}>${esc(a.name)}</option>`).join('');
  const field = (label, name, value = '', type = 'text', extra = '') => `<label>${label}<input name="${name}" type="${type}" value="${esc(value)}" ${extra}></label>`;
  const select = (label, name, html, extra = '') => `<label>${label}<select name="${name}" ${extra}>${html}</select></label>`;
  const table = (head, rows, empty) => rows.length ? `<div class="scroll"><table><thead><tr>${head.map(h => `<th${h[0] === '>' ? ' class="num"' : ''}>${h.replace('>', '')}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>` : `<p class="empty">${empty}</p>`;
  const td = v => `<td>${v}</td>`, num = v => `<td class="num">${v}</td>`;
  const btn = (act, label, id = '', cls = 'small') => `<button type="button" class="${cls}" data-act="${act}" data-id="${esc(id)}">${label}</button>`;

  function toast(msg) { const t = document.getElementById('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 3200); }

  function modal(title, body, onsubmit, okLabel = 'Save') {
    const d = document.getElementById('dialog');
    d.innerHTML = `<form novalidate><header><h3>${title}</h3><button type="button" data-close aria-label="Close">✕</button></header><div class="fields">${body}</div><p class="error" role="alert"></p><footer><button type="button" class="small" data-close>${onsubmit ? 'Cancel' : 'Close'}</button>${onsubmit ? `<button class="primary">${okLabel}</button>` : ''}</footer></form>`;
    $$('[data-close]', d).forEach(b => b.onclick = () => d.close());
    const f = $('form', d);
    f.onsubmit = e => {
      e.preventDefault(); if (!onsubmit) return;
      const err = onsubmit(Object.fromEntries(new FormData(f)), f);
      if (err) { $('.error', d).textContent = err; return; }
      save(); d.close(); render();
    };
    d.showModal(); return f;
  }

  async function download(filename, data) {
    try {
      const dl = window.claude?.use ? await window.claude.use('downloads') : null;
      if (dl) { await dl.save({ filename, data }); return; }
      if (window.claude?.use) throw new Error('unavailable');
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data])); a.download = filename; a.click(); URL.revokeObjectURL(a.href);
    } catch (e) { modal('Copy this file', `<p>The download did not start. Copy the text below and save it as <b>${esc(filename)}</b>.</p><textarea rows="10" readonly>${esc(data)}</textarea>`); }
  }
  const csv = rows => rows.map(r => r.map(v => { let s = String(v ?? ''); if (/^[=+@\t\r]|^-(?!\d)/.test(s)) s = "'" + s; return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',')).join('\n');

  const LOGO = document.getElementById('logo').innerHTML;

  /* The website hero shows the real dashboard, drawn from sample records that are never saved. */
  function preview() {
    const mine = db; sample();
    const nav = ['Overview', 'Invoices', 'Bills', 'Banking', 'Contacts', 'Budgets', 'Accounts', 'Reports'];
    document.getElementById('preview').innerHTML = `<aside>${nav.map((n, i) => `<span class="${i ? '' : 'on'}">${n}</span>`).join('')}</aside><div class="view">${views.dashboard()}</div>`;
    db = mine;
  }

  /* ---------- setup & sample data ---------- */
  function setupScreen() {
    root.innerHTML = `<div class="setup">${LOGO}<p class="eyebrow">SET UP YOUR BOOKS</p><h2>Two minutes,<br><em>then you're in.</em></h2>
    <form id="setup" class="fields">${field('Name of business or household', 'name', '', 'text', 'required maxlength="60"')}
    ${select('Books for', 'mode', '<option value="business">A business</option><option value="personal">Personal finances</option>')}
    ${select('Currency', 'currency', ['ZAR', 'USD', 'EUR', 'GBP', 'NAD', 'BWP', 'INR', 'AUD'].map(c => `<option>${c}</option>`).join(''))}
    ${select('VAT registered?', 'vat', '<option value="">No</option><option value="1">Yes</option>')}
    ${field('VAT rate %', 'rate', '15', 'number', 'min="0" max="100" step="0.5"')}
    <button class="primary">Create my books</button></form>${btn('sample', 'Or explore with sample data', '', 'link')}</div>`;
    $('#setup').onsubmit = e => {
      e.preventDefault(); const v = Object.fromEntries(new FormData(e.target));
      db = B.fresh({ name: v.name.trim() || 'My books', mode: v.mode, currency: v.currency, vat: !!v.vat, rate: Number(v.rate) || 0 });
      save(); render();
    };
  }
  function sample() {
    db = B.fresh({ name: 'Sample Studio', mode: 'business', currency: 'ZAR', vat: true, rate: 15, sample: true });
    const t = today(), ago = n => addDays(t, -n);
    db.contacts = [{ id: 'c1', name: 'Harbour Café (sample)', kind: 'Customer', email: '' }, { id: 'c2', name: 'Ridge Fitness (sample)', kind: 'Customer', email: '' }, { id: 's1', name: 'City Office Park (sample)', kind: 'Supplier', email: '' }];
    db.journals = [{ id: uid(), date: ago(170), memo: 'Opening bank balance', lines: [{ account: '1000', debit: 4000000, credit: 0 }, { account: '3000', debit: 0, credit: 4000000 }] }];
    const doc = (kind, no, who, days, price, account, desc, paid) => {
      const d = { id: uid(), kind, no, contactId: who, date: ago(days), due: ago(days - 30), status: 'posted', lines: [{ desc, qty: 1, price, rate: 15, account }], payments: [] };
      if (paid) d.payments.push({ id: uid(), date: ago(Math.max(days - 14, 0)), amount: B.totals(d).total, account: '1000' });
      db.docs.push(d);
    };
    for (let m = 5; m >= 0; m--) {
      doc('invoice', `INV-00${10 - m * 2}`, 'c1', m * 30 + 20, 1850000 + (5 - m) * 120000, '4100', 'Monthly retainer', m > 0);
      doc('invoice', `INV-00${11 - m * 2}`, 'c2', m * 30 + 12, 920000 + (m % 3) * 210000, '4000', 'Website work', m > 1);
      doc('bill', `RENT-${6 - m}`, 's1', m * 30 + 25, 850000, '6000', 'Office rent', m > 0);
      db.tx.push({ id: uid(), type: 'out', date: ago(m * 30 + 3), desc: 'Software subscriptions', amount: 189900, account: '1000', cat: '6030', rate: 15 });
      db.tx.push({ id: uid(), type: 'out', date: ago(m * 30 + 6), desc: 'Fuel', amount: 140000 + m * 9000, account: '1000', cat: '6050', rate: 0 });
    }
    db.budgets = { 6030: 250000, 6050: 150000, 6000: 1000000 }; db.seq = 12;
  }

  /* ---------- screens ---------- */
  const views = {};
  const head = (title, actions = '') => `<div class="view-head"><h2>${title}</h2><div class="actions">${actions}</div></div>`;
  const stat = (label, value, note = '') => `<div class="stat"><span>${label}</span><b>${value}</b><small>${note}</small></div>`;

  views.dashboard = () => {
    const L = B.ledger(db), all = B.balances(db, '', today(), L), t = today();
    const cash = banks().reduce((s, a) => s + (all[a.id] || 0), 0);
    const month = B.profitAndLoss(db, t.slice(0, 8) + '01', t, L);
    const open = k => db.docs.filter(d => d.kind === k && d.status === 'posted' && B.totals(d).due > 0);
    const months = [...Array(6)].map((_, i) => { const d = new Date(Date.UTC(+t.slice(0, 4), +t.slice(5, 7) - 6 + i, 1)); const k = d.toISOString().slice(0, 7); const p = B.profitAndLoss(db, k + '-01', k + '-31', L); return { k, i: p.totalIncome, e: p.totalExpense, label: d.toLocaleString('en', { month: 'short', timeZone: 'UTC' }) }; });
    const max = Math.max(1, ...months.map(m => Math.max(m.i, m.e)));
    const overdue = open('invoice').filter(d => d.due < t);
    return head('Overview', btn('new-invoice', '+ Invoice', '', 'primary') + btn('new-tx', '+ Money in / out')) +
      `<div class="stats">${stat('CASH & BANK', money(cash))}${stat('OWED TO YOU', money(open('invoice').reduce((s, d) => s + B.totals(d).due, 0)), `${overdue.length} overdue`)}${stat('BILLS TO PAY', money(open('bill').reduce((s, d) => s + B.totals(d).due, 0)), `${open('bill').length} open`)}${stat('PROFIT THIS MONTH', money(month.profit), `${money(month.totalIncome)} in · ${money(month.totalExpense)} out`)}</div>
      <section class="panel"><h3>Income and expenses, last 6 months</h3><div class="chart">${months.map(m => `<div class="col"><div class="bars"><i class="in" style="height:${Math.max(0, m.i) / max * 100}%" title="Income ${esc(money(m.i))}"></i><i class="out" style="height:${Math.max(0, m.e) / max * 100}%" title="Expenses ${esc(money(m.e))}"></i></div><span>${m.label}</span></div>`).join('')}</div><p class="legend"><i class="in"></i>Income <i class="out"></i>Expenses</p></section>
      <section class="panel"><h3>Overdue invoices</h3>${table(['Number', 'Customer', 'Due', '>Outstanding'], overdue.map(d => `<tr>${td(btn('view-doc', esc(d.no), d.id, 'link'))}${td(esc(contact(d.contactId).name))}${td(d.due)}${num(money(B.totals(d).due))}</tr>`), 'Nothing is overdue.')}</section>`;
  };

  const status = d => { if (d.status !== 'posted') return d.status; const t = B.totals(d); return t.due <= 0 ? 'paid' : d.due < today() ? 'overdue' : t.paid ? 'part paid' : 'open'; };
  function docList(kind) {
    const inv = kind === 'invoice';
    const rows = db.docs.filter(d => d.kind === kind && (d.no + ' ' + contact(d.contactId).name).toLowerCase().includes(search)).sort((a, b) => b.date.localeCompare(a.date))
      .map(d => `<tr>${td(btn('view-doc', esc(d.no), d.id, 'link'))}${td(esc(contact(d.contactId).name))}${td(d.date)}${td(d.due)}${td(`<mark class="${status(d).replace(' ', '-')}">${status(d)}</mark>`)}${num(money(B.totals(d).total))}${num(money(B.totals(d).due))}</tr>`);
    return head(inv ? 'Invoices' : 'Bills', btn('new-' + kind, inv ? '+ New invoice' : '+ New bill', '', 'primary')) +
      `<input class="search" type="search" id="search" placeholder="Search number or name" value="${esc(search)}">` +
      table(['Number', inv ? 'Customer' : 'Supplier', 'Date', 'Due', 'Status', '>Total', '>Outstanding'], rows, inv ? 'No invoices yet. Create one to see it here.' : 'No bills yet.');
  }
  views.invoices = () => docList('invoice');
  views.bills = () => docList('bill');

  views.banking = () => {
    const all = B.balances(db, '', today());
    const rows = db.tx.filter(x => x.desc.toLowerCase().includes(search)).sort((a, b) => b.date.localeCompare(a.date))
      .map(x => `<tr>${td(x.date)}${td(esc(x.desc))}${td(esc(acct(x.account).name))}${td(esc(acct(x.cat).name))}${num((x.type === 'in' ? '+' : x.type === 'out' ? '−' : '⇄ ') + money(x.amount))}${td(btn('edit-tx', 'Edit', x.id) + btn('del-tx', 'Delete', x.id))}</tr>`);
    return head('Banking', btn('new-tx', '+ Money in / out', '', 'primary') + btn('import', 'Import bank CSV')) +
      `<div class="stats">${banks().map(a => stat(esc(a.name.toUpperCase()), money((all[a.id] || 0)))).join('')}</div><input class="search" type="search" id="search" placeholder="Search description" value="${esc(search)}">` +
      table(['Date', 'Description', 'Account', 'Category', '>Amount', ''], rows, 'No transactions yet. Add one or import a bank statement.');
  };

  views.contacts = () => head('Contacts', btn('new-contact', '+ Contact', '', 'primary')) +
    table(['Name', 'Type', 'Email', ''], db.contacts.map(c => `<tr>${td(esc(c.name))}${td(esc(c.kind))}${td(esc(c.email))}${td(btn('edit-contact', 'Edit', c.id) + btn('del-contact', 'Delete', c.id))}</tr>`), 'Add the people you invoice and pay.');

  views.budgets = () => {
    const t = today(), b = B.balances(db, t.slice(0, 8) + '01', t);
    return head('Budgets') + '<p class="hint">Set a monthly limit per category. Figures are for this month, excluding VAT you can claim.</p>' +
      table(['Category', '>Budget', '>Spent', 'Progress', ''], db.accounts.filter(a => a.type === 'expense').map(a => { const max = db.budgets[a.id] || 0, used = b[a.id] || 0, p = max ? used / max * 100 : 0; return `<tr>${td(esc(a.name))}${num(max ? money(max) : '—')}${num(money(used))}${td(max ? `<div class="meter${p > 100 ? ' over' : ''}"><i style="width:${Math.min(100, Math.max(0, p))}%"></i></div>${Math.round(p)}%` : '')}${td(btn('budget', 'Set', a.id))}</tr>`; }), '');
  };

  views.accounts = () => {
    const b = B.balances(db, '', '');
    return head('Accounts', btn('new-account', '+ Account', '', 'primary') + btn('new-journal', '+ Journal entry')) +
      table(['Code', 'Name', 'Type', '>Balance', ''], [...db.accounts].sort((a, c) => a.id.localeCompare(c.id)).map(a => `<tr>${td(a.id)}${td(esc(a.name))}${td(a.type)}${num(money(['asset', 'expense'].includes(a.type) ? (b[a.id] || 0) : -(b[a.id] || 0)))}${td(btn('ledger', 'History', a.id))}</tr>`), '') +
      '<h3 class="sub">Journal entries</h3>' + table(['Date', 'Memo', '>Amount', ''], db.journals.map(j => `<tr>${td(j.date)}${td(esc(j.memo))}${num(money(j.lines.reduce((s, l) => s + l.debit, 0)))}${td(btn('del-journal', 'Delete', j.id))}</tr>`), 'Use a journal entry for opening balances and adjustments.');
  };

  function reportData() {
    const L = B.ledger(db), { from, to } = range, rows = [];
    const sec = (title, list, total) => { rows.push([title]); list.forEach(x => rows.push([x.name, x.amount])); rows.push(['Total ' + title.toLowerCase(), total, 'total']); };
    let title, cols = ['Account', 'Amount'];
    if (report === 'pl') { const p = B.profitAndLoss(db, from, to, L); title = 'Profit and loss'; sec('Income', p.income, p.totalIncome); sec('Expenses', p.expense, p.totalExpense); rows.push(['Net profit', p.profit, 'total']); }
    if (report === 'bs') { const s = B.balanceSheet(db, to, L); title = 'Balance sheet at ' + to; sec('Assets', s.assets, s.totalAssets); sec('Liabilities', s.liabilities, s.totalLiabilities); sec('Equity', s.equity, s.totalEquity); rows.push(['Liabilities and equity', s.totalLiabilities + s.totalEquity, 'total']); }
    if (report === 'tb') { const b = B.balances(db, '', to, L); title = 'Trial balance at ' + to; cols = ['Account', 'Debit', 'Credit']; let d = 0, c = 0; db.accounts.filter(a => b[a.id]).forEach(a => { const v = b[a.id]; v > 0 ? d += v : c -= v; rows.push([a.name, v > 0 ? v : '', v < 0 ? -v : '']); }); rows.push(['Total', d, c, 'total']); }
    if (report === 'vat') { const b = B.balances(db, from, to, L); const o = -(b[B.SYS.vatOut] || 0), i = b[B.SYS.vatIn] || 0; title = 'VAT summary (invoice basis)'; rows.push(['VAT on sales', o], ['VAT on purchases', i], [o - i >= 0 ? 'VAT payable' : 'VAT refundable', Math.abs(o - i), 'total']); }
    if (report === 'ar' || report === 'ap') { title = (report === 'ar' ? 'Aged receivables' : 'Aged payables') + ' at ' + to; cols = ['Name', 'Current', '1–30', '31–60', '61–90', '90+']; Object.entries(B.aged(db, report === 'ar' ? 'invoice' : 'bill', to)).forEach(([id, v]) => rows.push([contact(id).name, ...v])); }
    return { title, cols, rows };
  }
  views.reports = () => {
    const r = reportData(), n = r.cols.length;
    const body = r.rows.map(row => { if (row.length === 1) return `<tr class="section"><td colspan="${n}">${esc(row[0])}</td></tr>`; const tot = row[row.length - 1] === 'total'; const cells = tot ? row.slice(0, -1) : row; return `<tr class="${tot ? 'total' : ''}">${td(esc(cells[0]))}${cells.slice(1).map(v => num(v === '' ? '' : money(v))).join('')}</tr>`; });
    return head('Reports', btn('csv', 'Export CSV') + btn('print', 'Print')) +
      `<div class="tabs">${[['pl', 'Profit & loss'], ['bs', 'Balance sheet'], ['tb', 'Trial balance'], ['vat', 'VAT'], ['ar', 'Who owes you'], ['ap', 'Who you owe']].map(([k, l]) => `<button type="button" data-act="report" data-id="${k}" class="${report === k ? 'on' : ''}">${l}</button>`).join('')}</div>
      <div class="range"><label>From<input type="date" id="from" value="${range.from}"></label><label>To<input type="date" id="to" value="${range.to}"></label></div>
      <section class="panel print-area"><h3>${esc(db.settings.name)} · ${r.title}</h3>${table(r.cols.map((c, i) => i ? '>' + c : c), body, 'Nothing to show for these dates.')}</section>`;
  };

  views.settings = () => head('Settings') + `<section class="panel"><form id="settings" class="fields">${field('Name', 'name', db.settings.name)}${field('Address and VAT number (shown on invoices)', 'details', db.settings.details || '')}${field('Payment details (shown on invoices)', 'bankInfo', db.settings.bankInfo || '')}${select('VAT registered?', 'vat', `<option value="">No</option><option value="1"${db.settings.vat ? ' selected' : ''}>Yes</option>`)}${field('VAT rate %', 'rate', db.settings.rate, 'number', 'min="0" max="100" step="0.5"')}<button class="primary">Save settings</button></form></section>
    <section class="panel"><h3>Your data</h3><p class="hint">Your books are stored only in this browser. Clearing browser data deletes them, so export a backup regularly.</p><div class="actions">${btn('backup', 'Export backup')}<label class="small file">Restore backup<input type="file" id="restore" accept=".json,application/json"></label>${btn('reset', 'Delete all books', '', 'small danger')}</div></section>`;

  /* ---------- forms ---------- */
  const contactFields = c => field('Name', 'name', c.name, 'text', 'maxlength="80"') + select('Type', 'kind', ['Customer', 'Supplier'].map(k => `<option${c.kind === k ? ' selected' : ''}>${k}</option>`).join('')) + field('Email', 'email', c.email, 'email');

  function docForm(kind, doc) {
    const inv = kind === 'invoice', cats = db.accounts.filter(a => a.type === (inv ? 'income' : 'expense') || (!inv && a.id === '1500'));
    const d = doc || { date: today(), due: addDays(today(), 30), no: inv ? 'INV-' + String(db.seq).padStart(4, '0') : '', lines: [{ desc: '', qty: 1, price: 0, account: cats[0].id, rate: rate() }] };
    const line = l => `<div class="line" data-rate="${l.rate}"><input class="desc" aria-label="Description" placeholder="Description" value="${esc(l.desc)}"><input class="qty" aria-label="Quantity" type="number" min="0" step="any" value="${l.qty}"><input class="price" aria-label="Unit price excluding VAT" type="number" step="0.01" placeholder="Unit price" value="${l.price ? dec(l.price) : ''}"><select class="cat" aria-label="Category">${opts(cats, l.account)}</select>${db.settings.vat ? `<select class="vat" aria-label="VAT">${[...new Set([rate(), l.rate, 0])].map(r => `<option value="${r}"${r === l.rate ? ' selected' : ''}>VAT ${r}%</option>`).join('')}</select>` : ''}<button type="button" class="rm" aria-label="Remove line">✕</button></div>`;
    const f = modal(doc ? `Edit ${esc(d.no)}` : inv ? 'New invoice' : 'New bill',
      field(inv ? 'Customer' : 'Supplier', 'who', d.contactId ? contact(d.contactId).name : '', 'text', 'list="who" autocomplete="off"') + `<datalist id="who">${db.contacts.map(c => `<option value="${esc(c.name)}">`).join('')}</datalist>` +
      field('Number', 'no', d.no) + field('Date', 'date', d.date, 'date') + field('Due date', 'due', d.due, 'date') +
      `<div class="lines">${d.lines.map(line).join('')}</div><button type="button" class="small" id="addline">+ Add line</button><p id="sum"></p>` +
      select('Save as', 'status', `<option value="posted">Final (records it in your books)</option><option value="draft"${d.status === 'draft' ? ' selected' : ''}>Draft</option>`),
      v => {
        const lines = read().filter(l => l.desc || l.price);
        const who = v.who.trim();
        if (!who) return 'Enter a name.';
        if (!v.no.trim()) return 'Enter a number.';
        if (!v.date || !v.due) return 'Enter both dates.';
        if (db.docs.some(x => x.kind === kind && x !== doc && x.no === v.no.trim() && x.status !== 'void')) return 'That number is already used.';
        if (!lines.length || lines.reduce((s, l) => s + B.lineNet(l), 0) <= 0) return 'Add at least one line with a price.';
        let c = db.contacts.find(x => x.name.toLowerCase() === who.toLowerCase());
        if (!c) { c = { id: uid(), name: who, kind: inv ? 'Customer' : 'Supplier', email: '' }; db.contacts.push(c); }
        const rec = { id: doc ? doc.id : uid(), kind, no: v.no.trim(), contactId: c.id, date: v.date, due: v.due, status: v.status, lines, payments: doc ? doc.payments : [] };
        if (doc) Object.assign(doc, rec); else { db.docs.push(rec); if (inv) db.seq++; }
      });
    const read = () => $$('.line', f).map(el => ({ desc: $('.desc', el).value.trim(), qty: Number($('.qty', el).value) || 0, price: cents($('.price', el).value), account: $('.cat', el).value, rate: $('.vat', el) ? Number($('.vat', el).value) : Number(el.dataset.rate) || 0 }));
    const sum = () => { const t = B.totals({ lines: read(), payments: [] }); $('#sum', f).textContent = `Subtotal ${money(t.net)} · VAT ${money(t.vat)} · Total ${money(t.total)}`; };
    f.addEventListener('input', sum);
    f.addEventListener('click', e => { if (e.target.classList.contains('rm') && $$('.line', f).length > 1) { e.target.parentElement.remove(); sum(); } });
    $('#addline', f).onclick = () => { $('.lines', f).insertAdjacentHTML('beforeend', line({ desc: '', qty: 1, price: 0, account: cats[0].id, rate: rate() })); };
    sum();
  }

  function viewDoc(d) {
    const inv = d.kind === 'invoice', t = B.totals(d), c = contact(d.contactId), s = db.settings;
    const sheet = `<div class="sheet print-area"><div class="sheet-top"><div><b>${esc(s.name)}</b><p>${esc(s.details || '')}</p></div><div><h4>${inv ? (s.vat ? 'TAX INVOICE' : 'INVOICE') : 'BILL'}</h4><p>${esc(d.no)}<br>Date ${d.date}<br>Due ${d.due}</p></div></div><p>${inv ? 'To' : 'From'}: <b>${esc(c.name)}</b> ${esc(c.email || '')}</p>
    ${table(['Description', '>Qty', '>Price', '>VAT', '>Amount'], d.lines.map(l => `<tr>${td(esc(l.desc))}${num(l.qty)}${num(money(l.price))}${num(money(B.lineVat(l)))}${num(money(B.lineNet(l)))}</tr>`), '')}
    <dl><dt>Subtotal</dt><dd>${money(t.net)}</dd><dt>VAT</dt><dd>${money(t.vat)}</dd><dt>Total</dt><dd>${money(t.total)}</dd><dt>Paid</dt><dd>${money(t.paid)}</dd><dt><b>Balance due</b></dt><dd><b>${money(t.due)}</b></dd></dl>${inv && s.bankInfo ? `<p>Payment details: ${esc(s.bankInfo)}</p>` : ''}${d.status !== 'posted' ? `<p><b>${d.status.toUpperCase()}</b></p>` : ''}</div>`;
    const actions = `<div class="actions">${d.status === 'posted' && t.due > 0 ? btn('pay', 'Record payment', d.id, 'primary') : ''}${d.status !== 'void' && !d.payments.length ? btn('edit-doc', 'Edit', d.id) : ''}${d.payments.length ? btn('unpay', 'Undo last payment', d.id) : ''}${inv ? btn('dl-doc', 'Download', d.id) : ''}${btn('print', 'Print')}${d.status === 'draft' ? btn('del-doc', 'Delete draft', d.id) : d.status === 'posted' && !d.payments.length ? btn('void', 'Void', d.id) : ''}</div>`;
    modal(esc(d.no), sheet + actions);
  }

  function txForm(x) {
    const d = x || { type: 'out', date: today(), desc: '', amount: 0, account: '1000', cat: '', rate: rate() };
    const cats = type => type === 'transfer' ? banks() : db.accounts.filter(a => !a.bank && !Object.values(B.SYS).includes(a.id) && (type === 'in' ? ['income', 'equity', 'liability'].includes(a.type) : ['expense', 'asset', 'liability', 'equity'].includes(a.type))).sort((a, b) => (a.type === (type === 'in' ? 'income' : 'expense') ? 0 : 1) - (b.type === (type === 'in' ? 'income' : 'expense') ? 0 : 1));
    const f = modal(x ? 'Edit transaction' : 'Money in / out',
      select('Type', 'type', [['out', 'Money out'], ['in', 'Money in'], ['transfer', 'Transfer between accounts']].map(([k, l]) => `<option value="${k}"${d.type === k ? ' selected' : ''}>${l}</option>`).join('')) +
      field('Date', 'date', d.date, 'date') + field('Description', 'desc', d.desc) + field(db.settings.vat ? 'Amount (including VAT)' : 'Amount', 'amount', d.amount ? dec(d.amount) : '', 'number', 'step="0.01" min="0"') +
      select('Bank / cash account', 'account', opts(banks(), d.account)) + select('Category or destination', 'cat', opts(cats(d.type), d.cat)) +
      (db.settings.vat ? select('VAT included', 'rate', [...new Set([0, rate(), d.rate || 0])].map(r => `<option value="${r}"${r === d.rate ? ' selected' : ''}>${r}%</option>`).join('')) : ''),
      v => {
        const amount = cents(v.amount);
        if (!v.date || !v.desc.trim()) return 'Enter a date and description.';
        if (amount <= 0) return 'Enter an amount above zero.';
        if (v.type === 'transfer' && v.cat === v.account) return 'Choose two different accounts.';
        const type = acct(v.cat).type, rec = { id: x ? x.id : uid(), type: v.type, date: v.date, desc: v.desc.trim(), amount, account: v.account, cat: v.cat, rate: v.type === 'transfer' || ['equity', 'liability'].includes(type) ? 0 : Number(v.rate) || 0 };
        if (x) Object.assign(x, rec); else db.tx.push(rec);
      });
    f.elements.type.onchange = () => { f.elements.cat.innerHTML = opts(cats(f.elements.type.value)); };
  }

  function parseCSV(text) {
    const rows = []; let row = [], cell = '', q = false; const sep = text.split('\n')[0].includes(';') ? ';' : ',';
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
      else if (c === '"') q = true; else if (c === sep) { row.push(cell); cell = ''; }
      else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; } else if (c !== '\r') cell += c;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows;
  }
  function importForm() {
    const inc = db.accounts.find(a => a.id === '4900'), exp = db.accounts.find(a => a.id === '6900');
    const f = modal('Import bank statement', `<p class="hint">CSV with three columns: date (YYYY-MM-DD or DD/MM/YYYY), description, amount (negative for money out). Rows go to “${esc(inc.name)}” or “${esc(exp.name)}” with no VAT; edit each to categorise it. Skip payments you already recorded on an invoice or bill.</p>${select('Into account', 'account', opts(banks()))}<label>CSV file<input type="file" id="csvfile" accept=".csv,text/csv"></label><textarea name="text" rows="6" placeholder="…or paste rows here"></textarea>`,
      v => {
        let added = 0; const seen = new Map();
        db.tx.filter(x => x.account === v.account).forEach(x => { const k = [x.date, x.desc, x.type, x.amount].join('|'); seen.set(k, (seen.get(k) || 0) + 1); });
        for (const r of parseCSV(v.text)) {
          if (r.length < 3) continue;
          let date = r[0].trim().replace(/\//g, '-'); const m = date.match(/^(\d{2})-(\d{2})-(\d{4})$/); if (m) date = `${m[3]}-${m[2]}-${m[1]}`;
          const amt = cents(r[2]), desc = r[1].trim();
          if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || isNaN(Date.parse(date)) || !amt) continue;
          const type = amt > 0 ? 'in' : 'out', k = [date, desc, type, Math.abs(amt)].join('|');
          if (seen.get(k) > 0) { seen.set(k, seen.get(k) - 1); continue; }
          db.tx.push({ id: uid(), type, date, desc, amount: Math.abs(amt), account: v.account, cat: type === 'in' ? inc.id : exp.id, rate: 0 }); added++;
        }
        if (!added) return 'No new rows found. Check the column order and date format.';
        toast(`${added} transactions imported`);
      }, 'Import');
    $('#csvfile', f).onchange = async e => { const file = e.target.files[0]; if (file) f.elements.text.value = await file.text(); };
  }

  function journalForm() {
    const row = () => `<div class="line j"><select aria-label="Account">${opts([...db.accounts].sort((a, b) => a.id.localeCompare(b.id)).filter(a => ![B.SYS.ar, B.SYS.ap].includes(a.id)))}</select><input aria-label="Debit" class="dr" type="number" step="0.01" min="0" placeholder="Debit"><input aria-label="Credit" class="cr" type="number" step="0.01" min="0" placeholder="Credit"></div>`;
    const f = modal('Journal entry', field('Date', 'date', today(), 'date') + field('Memo', 'memo') + `<p class="hint">For an opening bank balance: debit the bank account and credit Opening balances.</p><div class="lines">${row()}${row()}</div><button type="button" class="small" id="addline">+ Add line</button>`,
      v => {
        const lines = $$('.line', f).map(el => ({ account: $('select', el).value, debit: cents($('.dr', el).value), credit: cents($('.cr', el).value) })).filter(l => l.debit || l.credit);
        const d = lines.reduce((s, l) => s + l.debit, 0), c = lines.reduce((s, l) => s + l.credit, 0);
        if (!v.date || !v.memo.trim()) return 'Enter a date and memo.';
        if (lines.some(l => (l.debit && l.credit) || l.debit < 0 || l.credit < 0)) return 'Each line takes a positive debit or credit, not both.';
        if (!d || d !== c) return `Debits (${money(d)}) and credits (${money(c)}) must match.`;
        db.journals.push({ id: uid(), date: v.date, memo: v.memo.trim(), lines });
      });
    $('#addline', f).onclick = () => $('.lines', f).insertAdjacentHTML('beforeend', row());
  }

  /* ---------- actions ---------- */
  const close = () => document.getElementById('dialog').close();
  const confirmBox = (msg, ok, label) => modal('Are you sure?', `<p>${msg}</p>`, () => { ok(); }, label);
  const find = (list, id) => list.find(x => x.id === id);
  const actions = {
    sample: () => { sample(); save(); render(); },
    'new-invoice': () => docForm('invoice'), 'new-bill': () => docForm('bill'),
    'view-doc': id => viewDoc(find(db.docs, id)),
    'edit-doc': id => { close(); const d = find(db.docs, id); docForm(d.kind, d); },
    'del-doc': id => { close(); confirmBox('Delete this draft?', () => { db.docs = db.docs.filter(d => d.id !== id); }, 'Delete'); },
    void: id => { close(); confirmBox('Void this document? It stays listed but leaves your books.', () => { find(db.docs, id).status = 'void'; }, 'Void'); },
    unpay: id => { close(); confirmBox('Remove the last payment on this document?', () => { find(db.docs, id).payments.pop(); }, 'Remove'); },
    pay: id => { close(); const d = find(db.docs, id), due = B.totals(d).due; modal('Record payment', field('Date', 'date', today(), 'date') + field('Amount', 'amount', dec(due), 'number', 'step="0.01"') + select('Account', 'account', opts(banks())), v => { const a = cents(v.amount); if (!v.date) return 'Enter a date.'; if (a <= 0 || a > due) return `Enter an amount up to ${money(due)}.`; d.payments.push({ id: uid(), date: v.date, amount: a, account: v.account }); }); },
    'dl-doc': id => { const d = find(db.docs, id); download(d.no.replace(/[^\w-]/g, '_') + '.html', `<!DOCTYPE html><meta charset="utf-8"><title>${esc(d.no)}</title><style>body{font:14px sans-serif;max-width:700px;margin:40px auto;color:#222}.sheet-top{display:flex;justify-content:space-between}table{width:100%;border-collapse:collapse}td,th{border-bottom:1px solid #ddd;padding:8px;text-align:left}.num{text-align:right}dl{display:grid;grid-template-columns:1fr auto;gap:4px;margin-left:55%}dd{margin:0;text-align:right}</style>` + $('.sheet').outerHTML); },
    print: () => { if (window.claude) toast('Printing is blocked in this preview. Use Download or Export, or host the files yourself.'); else window.print(); },
    'new-tx': () => txForm(), 'edit-tx': id => txForm(find(db.tx, id)),
    'del-tx': id => confirmBox('Delete this transaction?', () => { db.tx = db.tx.filter(x => x.id !== id); }, 'Delete'),
    import: importForm,
    'new-contact': () => modal('New contact', contactFields({ name: '', email: '', kind: 'Customer' }), v => { if (!v.name.trim()) return 'Enter a name.'; db.contacts.push({ id: uid(), ...v, name: v.name.trim() }); }),
    'edit-contact': id => { const c = find(db.contacts, id); modal('Edit contact', contactFields(c), v => { if (!v.name.trim()) return 'Enter a name.'; Object.assign(c, v); }); },
    'del-contact': id => { if (db.docs.some(d => d.contactId === id)) return toast('This contact has invoices or bills, so it cannot be deleted.'); confirmBox('Delete this contact?', () => { db.contacts = db.contacts.filter(c => c.id !== id); }, 'Delete'); },
    budget: id => modal('Monthly budget · ' + esc(acct(id).name), field('Limit (0 to remove)', 'max', db.budgets[id] ? dec(db.budgets[id]) : '', 'number', 'step="0.01" min="0"'), v => { const n = cents(v.max); if (n > 0) db.budgets[id] = n; else delete db.budgets[id]; }),
    'new-account': () => modal('New account', field('Name', 'name') + select('Type', 'type', ['expense', 'income', 'asset', 'liability', 'equity'].map(t => `<option>${t}</option>`).join('')) + select('Is it a bank, cash or card account?', 'bank', '<option value="">No</option><option value="1">Yes</option>'), v => { if (!v.name.trim()) return 'Enter a name.'; if (v.bank && !['asset', 'liability'].includes(v.type)) return 'A bank or card account must be an asset or liability.'; const start = { asset: 1600, liability: 2500, equity: 3200, income: 4200, expense: 6100 }[v.type]; let n = start; while (db.accounts.some(a => a.id === String(n))) n++; db.accounts.push({ id: String(n), name: v.name.trim(), type: v.type, bank: !!v.bank }); }),
    'new-journal': journalForm,
    'del-journal': id => confirmBox('Delete this journal entry?', () => { db.journals = db.journals.filter(j => j.id !== id); }, 'Delete'),
    ledger: id => { let run = 0; const sign = ['asset', 'expense'].includes(acct(id).type) ? 1 : -1; modal(esc(acct(id).name), table(['Date', 'Ref', 'Memo', '>Amount', '>Balance'], B.ledger(db).filter(e => e.account === id).map(e => { const v = sign * (e.debit - e.credit); run += v; return `<tr>${td(e.date)}${td(esc(e.ref))}${td(esc(e.memo))}${num(money(v))}${num(money(run))}</tr>`; }), 'No entries yet.')); },
    report: id => { report = id; render(); },
    csv: () => { const r = reportData(); download(r.title.replace(/[^\w-]+/g, '-') + '.csv', csv([r.cols, ...r.rows.map(row => (row[row.length - 1] === 'total' ? row.slice(0, -1) : row).map(v => typeof v === 'number' ? dec(v) : v))])); },
    backup: () => download(`tallyline-backup-${today()}.json`, JSON.stringify(db)),
    reset: () => confirmBox('This permanently deletes every record in this browser. Export a backup first.', () => { db = null; try { localStorage.removeItem(KEY); } catch (e) {} setTimeout(render); }, 'Delete everything')
  };

  // Restored files are untrusted: keep only well-formed records, and ids/numbers that are safe to show.
  function validBackup(x) {
    const id = v => typeof v === 'string' && /^[\w-]{0,40}$/.test(v), int = Number.isSafeInteger, date = v => /^\d{4}-\d{2}-\d{2}$/.test(v), fin = Number.isFinite;
    try {
      return x.v === 1 && typeof x.settings.name === 'string' && /^[A-Z]{3}$/.test(x.settings.currency) && fin(Number(x.settings.rate)) && int(x.seq) &&
        x.accounts.every(a => id(a.id) && typeof a.name === 'string' && ['asset', 'liability', 'equity', 'income', 'expense'].includes(a.type)) &&
        x.contacts.every(c => id(c.id) && typeof c.name === 'string') &&
        x.docs.every(d => id(d.id) && ['invoice', 'bill'].includes(d.kind) && ['draft', 'posted', 'void'].includes(d.status) && typeof d.no === 'string' && date(d.date) && date(d.due) && d.lines.every(l => fin(l.qty) && int(l.price) && fin(l.rate) && id(l.account)) && d.payments.every(p => date(p.date) && int(p.amount) && id(p.account))) &&
        x.tx.every(t => id(t.id) && ['in', 'out', 'transfer'].includes(t.type) && date(t.date) && typeof t.desc === 'string' && int(t.amount) && id(t.account) && id(t.cat)) &&
        x.journals.every(j => id(j.id) && date(j.date) && j.lines.every(l => id(l.account) && int(l.debit) && int(l.credit))) &&
        Object.entries(x.budgets).every(([k, v]) => id(k) && int(v));
    } catch (e) { return false; }
  }

  const NAV = [['dashboard', 'Overview'], ['invoices', 'Invoices'], ['bills', 'Bills'], ['banking', 'Banking'], ['contacts', 'Contacts'], ['budgets', 'Budgets'], ['accounts', 'Accounts'], ['reports', 'Reports'], ['settings', 'Settings']];
  let current = 'dashboard';
  function render() {
    const hash = location.hash.slice(1), isApp = hash === 'app' || hash.startsWith('app-');
    document.body.classList.toggle('in-app', isApp);
    if (!isApp) return;
    if (!db) return setupScreen();
    const next = hash.slice(4) || 'dashboard', v = views[next] ? next : 'dashboard';
    if (v !== current) search = '';
    current = v;
    root.innerHTML = `<aside>${LOGO}<nav>${NAV.map(([k, l]) => `<a href="#app-${k}" class="${k === v ? 'on' : ''}">${l}</a>`).join('')}</nav><small>${esc(db.settings.name)}${db.settings.sample ? ' · SAMPLE DATA' : ''}<br>${saveOk ? 'Saved in this browser' : 'NOT SAVING — export a backup'}</small></aside><div class="view">${views[v]()}</div>`;
    const s = $('#search'); if (s) s.oninput = () => { search = s.value.toLowerCase(); render(); const n = $('#search'); n.focus(); n.value = s.value; };
    for (const k of ['from', 'to']) { const el = $('#' + k); if (el) el.onchange = () => { range[k] = el.value || range[k]; render(); }; }
    const set = $('#settings'); if (set) set.onsubmit = e => { e.preventDefault(); const f = Object.fromEntries(new FormData(set)); Object.assign(db.settings, f, { name: f.name.trim() || db.settings.name, vat: !!f.vat, rate: Number(f.rate) || 0 }); save(); render(); toast('Settings saved'); };
    const rs = $('#restore'); if (rs) rs.onchange = async () => { let x; try { x = JSON.parse(await rs.files[0].text()); } catch (e) {} if (!validBackup(x)) return toast('That file is not a Tallyline backup.'); confirmBox('Replace your current books with this backup?', () => { db = x; }, 'Restore'); rs.value = ''; };
  }

  document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) actions[b.dataset.act](b.dataset.id); });
  window.addEventListener('hashchange', () => { document.getElementById('dialog').close(); render(); const h = location.hash.slice(1); if (h.startsWith('app') || h === 'home' || !h) window.scrollTo(0, 0); });
  preview();
  render();
})();
