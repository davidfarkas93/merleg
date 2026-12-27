import test from 'node:test';
import assert from 'node:assert/strict';
import { byDateDescending, filterTransactions, formatAmount, indexById, parseAmount, transactionName, transferCandidates } from '../src/model.js';

test('amounts preserve signs and fractional units', () => {
  assert.equal(formatAmount(-123456), '-1234,56');
  assert.equal(formatAmount(500), '5');
  assert.equal(formatAmount(null), '—');
});

test('search combines account filtering with payee, category and notes', () => {
  const rows = [
    { id: 'one', account: 'a', payee: 'p', category: 'c', notes: 'Havi tétel' },
    { id: 'two', account: 'b', payee: 'p', category: 'c' },
  ];
  const indexes = { payees: { p: { name: 'Bolt' } }, categories: { c: { name: 'Élelmiszer' } }, accounts: { a: { name: 'Prémium' }, b: { name: 'Másik' } } };
  assert.deepEqual(filterTransactions(rows, { account: 'a', search: 'ÉLELMISZER' }, indexes).map(item => item.id), ['one']);
  assert.deepEqual(filterTransactions(rows, { search: 'havi' }, indexes).map(item => item.id), ['one']);
  assert.equal(transactionName({ imported_payee: 'Eredeti név' }, {}), 'Eredeti név');
});

test('dates sort newest first and indexes retain identity', () => {
  const items = [{ id: 'a', date: '2020-01-01' }, { id: 'b', date: '2026-12-04' }];
  assert.deepEqual([...items].sort(byDateDescending).map(item => item.id), ['b', 'a']);
  assert.equal(indexById(items).a, items[0]);
});

test('new transaction amounts are parsed exactly and ambiguous input is refused', () => {
  assert.equal(parseAmount('1 234,50'), 123450);
  assert.equal(parseAmount('2.5'), 250);
  assert.throws(() => parseAmount('1,234.50'));
  assert.throws(() => parseAmount('0'));
  assert.throws(() => parseAmount('-100'));
});

test('transfer suggestions require a different account and opposite amount', () => {
  const indexes = { accounts: { a: { offbudget: false }, b: { offbudget: false }, c: { offbudget: true } }, payees: { transfer: { transfer_acct: 'a' } } };
  const original = { id: 'a1', account: 'a', amount: -30000000, date: '2026-11-24' };
  const rows = [
    { id: 'far', account: 'b', amount: 30000000, date: '2026-10-24' },
    { id: 'near', account: 'b', amount: 30000000, date: '2026-11-25' },
    { id: 'wrong-sum', account: 'b', amount: 29999900, date: '2026-11-25' },
    { id: 'same-account', account: 'a', amount: 30000000, date: '2026-11-25' },
    { id: 'other-budget', account: 'c', amount: 30000000, date: '2026-11-25' },
    { id: 'linked', account: 'b', amount: 30000000, date: '2026-11-25', transfer_id: 'x' },
    { id: 'payee-transfer', account: 'b', amount: 30000000, date: '2026-11-25', payee: 'transfer' },
    { id: 'split', account: 'b', amount: 30000000, date: '2026-11-25', is_parent: true },
    { id: 'reconciled', account: 'b', amount: 30000000, date: '2026-11-25', reconciled: true },
  ];
  assert.deepEqual(transferCandidates(original, rows, indexes).map(item => item.id), ['near', 'other-budget', 'far']);
  assert.deepEqual(transferCandidates(original, rows, indexes, 'c').map(item => item.id), ['other-budget']);
  assert.deepEqual(transferCandidates(original, rows, indexes, 'b').map(item => item.id), ['near', 'far']);
  assert.deepEqual(transferCandidates({ ...original, transfer_id: 'x' }, rows, indexes), []);
});
