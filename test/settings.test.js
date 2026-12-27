import test from 'node:test';
import assert from 'node:assert/strict';
import { accountPolicy, createWealthRows, isKnownHufAccount } from '../src/wealth.js';
import { serverURL, actualUrl, budgetNotice } from '../src/settings.js';

test('a clean checkout has no site mapping or external default', () => {
  assert.equal(serverURL, 'http://127.0.0.1:5006');
  assert.equal(actualUrl, serverURL);
  assert.equal(budgetNotice, null);
  assert.equal(isKnownHufAccount('bank'), false);
  assert.equal(createWealthRows([{ id: 'bank', balance: 500 }], [])[0].value, null);
});

test('HUF and family settings only apply to the configured accounts', () => {
  const policy = accountPolicy({ huf: ['local'], family: ['local'] });
  const rows = policy.createWealthRows([{ id: 'local', balance: -745 }, { id: 'other', balance: 0 }], []);
  assert.equal(rows[0].value, -7.45);
  assert.equal(rows[0].family, true);
  assert.equal(rows[1].family, false);
  assert.equal(rows[1].value, null);
  assert.equal(policy.isKnownHufAccount('local'), true);
});
