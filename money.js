// Money maths for the split app. Every amount is a whole number of paise/cents.
const Money = (() => {
  const total = o => Object.values(o).reduce((a, b) => a + b, 0);

  // "1,200.50" -> 120050; null when it is not a plain positive amount
  function parse(text) {
    const s = String(text ?? '').replace(/[\s,₹$€£]/g, '');
    if (!/^(\d{1,10}(\.\d{0,2})?|\.\d{1,2})$/.test(s)) return null;
    const [whole, frac = ''] = s.split('.');
    return Number(whole || 0) * 100 + Number(frac.padEnd(2, '0'));
  }

  // Proportional split; leftover paise go to the largest remainders, then list order
  function byShares(amount, shares) {
    const ids = Object.keys(shares).filter(id => shares[id] > 0);
    const all = ids.reduce((a, id) => a + shares[id], 0);
    const rows = ids.map((id, i) => {
      const raw = amount * shares[id] / all;
      return { id, i, n: Math.floor(raw), rest: raw - Math.floor(raw) };
    });
    let left = amount - rows.reduce((a, r) => a + r.n, 0);
    for (const r of [...rows].sort((a, b) => b.rest - a.rest || a.i - b.i)) {
      if (left <= 0) break;
      r.n++; left--;
    }
    return Object.fromEntries(rows.map(r => [r.id, r.n]));
  }

  const equal = (amount, ids) => byShares(amount, Object.fromEntries(ids.map(id => [id, 1])));

  // Saved data is shared, so check an entry before it counts
  function valid(e) {
    return !!e && Number.isSafeInteger(e.amount) && e.amount > 0 && typeof e.payer === 'string' &&
      !!e.parts && typeof e.parts === 'object' &&
      Object.values(e.parts).every(n => Number.isSafeInteger(n) && n >= 0) && total(e.parts) === e.amount;
  }

  // Positive: gets money back. Negative: owes. Payments use the same shape as expenses.
  function balances(ids, entries) {
    const b = Object.fromEntries(ids.map(id => [id, 0]));
    for (const e of entries.filter(valid)) {
      b[e.payer] = (b[e.payer] || 0) + e.amount;
      for (const id in e.parts) b[id] = (b[id] || 0) - e.parts[id];
    }
    return b;
  }

  // Everyone pays back the person who paid for them. Two people who owe each other pay only the
  // difference, and money that would go round in a circle is left out.
  function debts(entries) {
    const owes = {};
    const add = (from, to, n) => {
      const back = Math.min(owes[to]?.[from] || 0, n);
      if (back && !(owes[to][from] -= back)) delete owes[to][from];
      if (n > back) (owes[from] ??= {})[to] = (owes[from][to] || 0) + n - back;
    };
    for (const e of entries.filter(valid)) for (const id in e.parts) if (id !== e.payer && e.parts[id]) add(id, e.payer, e.parts[id]);

    const circle = () => {
      const done = new Set();
      const walk = (id, path) => {
        if (path.includes(id)) return path.slice(path.indexOf(id));
        if (done.has(id)) return null;
        for (const to in owes[id]) { const found = walk(to, [...path, id]); if (found) return found; }
        done.add(id);
        return null;
      };
      for (const id in owes) { const found = walk(id, []); if (found) return found; }
      return null;
    };
    for (let c; (c = circle());) {
      const steps = c.map((id, i) => [id, c[(i + 1) % c.length]]);
      const n = Math.min(...steps.map(([a, b]) => owes[a][b]));
      for (const [a, b] of steps) if (!(owes[a][b] -= n)) delete owes[a][b];
    }
    return Object.keys(owes).flatMap(from => Object.keys(owes[from]).map(to => ({ from, to, amount: owes[from][to] })));
  }

  // What each person still owes each other person, before the two directions are subtracted.
  // owed(a, b) - owed(b, a) is always the true difference between them.
  function ledger(entries) {
    const spent = {}, paid = {};
    const get = (o, a, b) => o[a]?.[b] || 0;
    for (const e of entries.filter(valid)) for (const id in e.parts) {
      if (id === e.payer || !e.parts[id]) continue;
      const [o, a, b] = e.kind === 'payment' ? [paid, e.payer, id] : [spent, id, e.payer];
      (o[a] ??= {})[b] = get(o, a, b) + e.parts[id];
    }
    const net = (a, b) => get(spent, a, b) - get(paid, a, b) - get(spent, b, a) + get(paid, b, a);
    const owed = (a, b) => {
      if (!net(a, b) && (get(paid, a, b) || get(paid, b, a))) return 0; // paid up: nothing left either way
      return Math.max(0, get(spent, a, b) - get(paid, a, b)) + Math.max(0, get(paid, b, a) - get(spent, b, a));
    };
    return { owed, net };
  }

  return { parse, equal, byShares, valid, balances, debts, ledger, total };
})();
if (typeof module !== 'undefined') module.exports = Money;
