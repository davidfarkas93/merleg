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

test('runtime settings select a site without carrying over the other origin', async () => {
  const { resolveSettings } = await import('../src/settings.js');
  const env = { VITE_ACTUAL_WEB_URL: 'https://other.example', VITE_BUDGET_NOTICE: '{"message":"old"}' };
  const site = resolveSettings({serverURL: 'https://app.example/api', accountMap: {huf:['test']}, budgetNotice:null}, env);
  assert.equal(site.actualUrl, site.serverURL);
  assert.deepEqual(site.accountMap.huf, ['test']);
  assert.equal(site.budgetNotice, null);
  assert.equal(resolveSettings({actualUrl: 'https://other.example/app'}).actualUrl, 'https://other.example/app');
});
