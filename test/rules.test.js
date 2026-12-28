// Needs the local Firestore emulator: npx firebase-tools emulators:exec --only firestore --project split-app-3e053 "node --test"
const test = require('node:test'), a = require('node:assert/strict');
const base = 'http://127.0.0.1:8080/v1/projects/split-app-3e053/databases/(default)/documents/';
const G = 'groups/' + 'a'.repeat(20);
const val = v => typeof v === 'string' ? { stringValue: v } : typeof v === 'number' ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v }) : { mapValue: { fields: enc(v) } };
const enc = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, val(v)]));
const put = async (p, o) => (await fetch(base + p, { method: 'PATCH', body: JSON.stringify({ fields: enc(o) }) })).status;
const get = async p => (await fetch(base + p)).status;
const group = { name: 'Goa', cur: 'INR', at: 1 }, entry = { kind: 'expense', title: 'Taxi', payer: 'p0', amount: 100, parts: { p0: 50, p1: 50 }, mode: 'equal', date: '2026-01-02', at: 1 };

test('a group link gives access, but groups cannot be listed', async () => {
  a.equal(await put(G, group), 200); a.equal(await get(G), 200);
  a.equal(await get('groups'), 403); a.equal(await get('groups/short'), 403); a.equal(await put('groups/short', group), 403);
  a.equal(await put('other/x', group), 403);
});
test('groups and people are checked', async () => {
  for (const bad of [{ name: '' }, { name: 'x'.repeat(61) }, { cur: 'XXX' }, { extra: 1 }]) a.equal(await put(G, { ...group, ...bad }), 403, JSON.stringify(bad));
  a.equal(await put(G + '/members/p0', { name: 'Asha', at: 0 }), 200); a.equal(await put(G + '/members/p0', { name: 5, at: 0 }), 403);
});
test('entries are checked', async () => {
  a.equal(await put(G + '/entries/e1', entry), 200);
  a.equal(await put(G + '/entries/e2', { kind: 'payment', payer: 'p0', amount: 5, parts: { p1: 5 }, date: '2026-01-02', at: 1 }), 200);
  a.equal(await put(G + '/entries/e3', { ...entry, mode: 'shares', shares: { p0: 1.5, p1: 1.5 } }), 200);
  a.equal(await put(G + '/entries/e5', { ...entry, cat: 'food' }), 200);
  a.equal(await get(G + '/entries'), 200);
  for (const bad of [{ amount: -1 }, { amount: 1.5 }, { amount: '9' }, { title: '' }, { kind: 'x' }, { date: 'today' }, { extra: 'x' }, { cat: 'nope' }, { parts: {} }]) a.equal(await put(G + '/entries/e4', { ...entry, ...bad }), 403, JSON.stringify(bad));
});
