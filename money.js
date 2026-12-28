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

  // Match the biggest debt with the biggest credit until everyone is at zero
  function settle(bal) {
    const left = { ...bal }, out = [];
    for (;;) {
      const ids = Object.keys(left).sort((a, b) => left[a] - left[b]);
      const from = ids[0], to = ids[ids.length - 1];
      if (!ids.length || left[from] >= 0 || left[to] <= 0) return out;
      const amount = Math.min(-left[from], left[to]);
      left[from] += amount; left[to] -= amount;
      out.push({ from, to, amount });
    }
  }

  return { parse, equal, byShares, valid, balances, settle, total };
})();
if (typeof module !== 'undefined') module.exports = Money;
