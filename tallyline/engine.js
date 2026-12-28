/* Tallyline bookkeeping engine. All money is integer cents. The ledger is always
   rebuilt from the source records, so reports cannot drift from the documents. */
(function (root) {
  const SYS = { ar: '1100', vatIn: '1200', ap: '2000', vatOut: '2100', equity: '3000' };

  function chart(mode) {
    const a = (id, name, type, bank) => ({ id, name, type, bank: !!bank });
    const base = [
      a('1000', 'Bank account', 'asset', true), a('1010', 'Cash', 'asset', true), a('1020', 'Savings', 'asset', true),
      a('1100', 'Money owed to you', 'asset'), a('1200', 'VAT on purchases', 'asset'), a('1500', 'Equipment & assets', 'asset'),
      a('2000', 'Bills to pay', 'liability'), a('2100', 'VAT on sales', 'liability'), a('2300', 'Loans', 'liability'), a('2400', 'Credit card', 'liability', true),
      a('3000', 'Opening balances', 'equity'), a('3100', mode === 'personal' ? 'Own contributions' : "Owner's capital & drawings", 'equity')
    ];
    const business = [
      ['4000', 'Sales', 'income'], ['4100', 'Services', 'income'], ['4900', 'Other income', 'income'],
      ['5000', 'Cost of sales', 'expense'], ['6000', 'Rent', 'expense'], ['6010', 'Salaries & wages', 'expense'],
      ['6020', 'Utilities', 'expense'], ['6030', 'Software & internet', 'expense'], ['6040', 'Marketing', 'expense'],
      ['6050', 'Travel & fuel', 'expense'], ['6060', 'Bank charges', 'expense'], ['6070', 'Professional fees', 'expense'], ['6900', 'General expenses', 'expense']
    ];
    const personal = [
      ['4000', 'Salary', 'income'], ['4100', 'Side income', 'income'], ['4900', 'Other income', 'income'],
      ['6000', 'Housing', 'expense'], ['6010', 'Groceries', 'expense'], ['6020', 'Utilities', 'expense'], ['6030', 'Phone & internet', 'expense'],
      ['6040', 'Transport', 'expense'], ['6050', 'Health', 'expense'], ['6060', 'Bank charges', 'expense'], ['6070', 'Education', 'expense'],
      ['6080', 'Eating out & fun', 'expense'], ['6900', 'Other spending', 'expense']
    ];
    return base.concat((mode === 'personal' ? personal : business).map(r => a(...r)));
  }

  const fresh = (settings) => ({
    v: 1, settings: Object.assign({ name: 'My books', mode: 'business', currency: 'ZAR', vat: false, rate: 15 }, settings),
    accounts: chart(settings && settings.mode), contacts: [], docs: [], tx: [], journals: [], budgets: {}, seq: 1
  });

  const lineNet = l => Math.round(l.qty * l.price);
  const lineVat = l => Math.round(lineNet(l) * (l.rate || 0) / 100);
  function totals(doc) {
    const net = doc.lines.reduce((s, l) => s + lineNet(l), 0);
    const vat = doc.lines.reduce((s, l) => s + lineVat(l), 0);
    const paid = doc.payments.reduce((s, p) => s + p.amount, 0);
    return { net, vat, total: net + vat, paid, due: net + vat - paid };
  }
  const splitVat = (gross, rate) => { const vat = rate ? Math.round(gross * rate / (100 + rate)) : 0; return { net: gross - vat, vat }; };

  function ledger(db) {
    const out = [];
    const post = (date, ref, memo, account, amount) => {   // amount > 0 is a debit
      if (amount) out.push({ date, ref, memo, account, debit: amount > 0 ? amount : 0, credit: amount < 0 ? -amount : 0 });
    };
    for (const d of db.docs) {
      if (d.status !== 'posted') continue;
      const inv = d.kind === 'invoice', sign = inv ? 1 : -1, t = totals(d);
      const who = (db.contacts.find(c => c.id === d.contactId) || {}).name || '';
      post(d.date, d.no, who, inv ? SYS.ar : SYS.ap, sign * t.total);
      for (const l of d.lines) post(d.date, d.no, l.desc, l.account, -sign * lineNet(l));
      post(d.date, d.no, 'VAT', inv ? SYS.vatOut : SYS.vatIn, -sign * t.vat);
      for (const p of d.payments) {
        post(p.date, d.no, 'Payment ' + who, p.account, sign * p.amount);
        post(p.date, d.no, 'Payment ' + who, inv ? SYS.ar : SYS.ap, -sign * p.amount);
      }
    }
    for (const x of db.tx) {
      if (x.type === 'transfer') { post(x.date, 'TRF', x.desc, x.cat, x.amount); post(x.date, 'TRF', x.desc, x.account, -x.amount); continue; }
      const s = x.type === 'in' ? 1 : -1, { net, vat } = splitVat(x.amount, x.rate);
      const ref = x.type === 'in' ? 'IN' : 'OUT';
      post(x.date, ref, x.desc, x.account, s * x.amount);
      post(x.date, ref, x.desc, x.cat, -s * net);
      post(x.date, ref, x.desc, x.type === 'in' ? SYS.vatOut : SYS.vatIn, -s * vat);
    }
    for (const j of db.journals) for (const l of j.lines) post(j.date, 'JNL', j.memo, l.account, l.debit - l.credit);
    return out.sort((a, b) => a.date.localeCompare(b.date));
  }

  // Net debit balance per account for a date range (either end may be '')
  function balances(db, from, to, entries) {
    const b = {};
    for (const e of entries || ledger(db)) {
      if ((from && e.date < from) || (to && e.date > to)) continue;
      b[e.account] = (b[e.account] || 0) + e.debit - e.credit;
    }
    return b;
  }

  function profitAndLoss(db, from, to, entries) {
    const b = balances(db, from, to, entries);
    const pick = (type, s) => db.accounts.filter(a => a.type === type && b[a.id]).map(a => ({ id: a.id, name: a.name, amount: s * b[a.id] }));
    const income = pick('income', -1), expense = pick('expense', 1);
    const sum = r => r.reduce((s, x) => s + x.amount, 0);
    return { income, expense, totalIncome: sum(income), totalExpense: sum(expense), profit: sum(income) - sum(expense) };
  }

  function balanceSheet(db, to, entries) {
    const b = balances(db, '', to, entries);
    const pick = (type, s) => db.accounts.filter(a => a.type === type && b[a.id]).map(a => ({ id: a.id, name: a.name, amount: s * b[a.id] }));
    const assets = pick('asset', 1), liabilities = pick('liability', -1), equity = pick('equity', -1);
    const earnings = profitAndLoss(db, '', to, entries).profit;
    if (earnings) equity.push({ id: '', name: 'Accumulated profit', amount: earnings });
    const sum = r => r.reduce((s, x) => s + x.amount, 0);
    return { assets, liabilities, equity, totalAssets: sum(assets), totalLiabilities: sum(liabilities), totalEquity: sum(equity) };
  }

  function aged(db, kind, asAt) {
    const rows = {};
    for (const d of db.docs) {
      if (d.kind !== kind || d.status !== 'posted' || d.date > asAt) continue;
      const due = totals(d).total - d.payments.filter(p => p.date <= asAt).reduce((s, p) => s + p.amount, 0);
      if (!due) continue;
      const days = Math.floor((Date.parse(asAt) - Date.parse(d.due)) / 864e5);
      const i = days <= 0 ? 0 : days <= 30 ? 1 : days <= 60 ? 2 : days <= 90 ? 3 : 4;
      (rows[d.contactId] = rows[d.contactId] || [0, 0, 0, 0, 0])[i] += due;
    }
    return rows;
  }

  const api = { SYS, chart, fresh, lineNet, lineVat, totals, splitVat, ledger, balances, profitAndLoss, balanceSheet, aged };
  if (typeof module !== 'undefined') module.exports = api; else root.Books = api;
})(this);
