import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openSyncedBudget, budgetConnectionMessage } from '../src/open-synced-budget.js';

const failure = (code) => Object.assign(new Error(code), { code });
const runtime = (files = []) => ({ send: async () => files });

test('opens the synced local copy explicitly before syncing it', async () => {
  const calls = [];
  await openSyncedBudget({
    loadBudget: async (id) => calls.push(id),
    sync: async () => calls.push('sync'),
  }, runtime([{ groupId: 'budget-group', id: 'existing' }]), 'budget-group', undefined, assert.fail);
  assert.deepEqual(calls, ['existing', 'sync']);
});

test('recovers unreadable local storage without syncing the failed copy', async () => {
  let recovered = false;
  await openSyncedBudget({
    loadBudget: async () => { throw failure('opening-budget'); },
    sync: assert.fail,
  }, runtime([{ groupId: 'budget-group', id: 'broken' }]), 'budget-group', undefined, async () => { recovered = true; });
  assert.equal(recovered, true);
});

test('retains the lock error for a copy open on another tab', async () => {
  await assert.rejects(openSyncedBudget({
    loadBudget: async () => { throw failure('budget-in-use'); },
    sync: assert.fail,
  }, runtime([{ groupId: 'budget-group', id: 'locked' }]), 'budget-group', undefined, assert.fail), { code: 'budget-in-use' });
  assert.match(budgetConnectionMessage(failure('budget-in-use')), /másik Mérleg-lapon/);
});

test('extracts the original open error after the SDK masks it with a null metadata exception', async () => {
  let stored = [];
  let recovered = false;
  await openSyncedBudget({
    downloadBudget: async () => {
      stored = [{ groupId: 'budget-group', id: 'new-copy' }];
      throw new Error('wk() is null');
    },
    loadBudget: async () => { throw failure('storage-lost'); },
    sync: assert.fail,
  }, { send: async () => stored }, 'budget-group', undefined, async () => { recovered = true; });
  assert.equal(recovered, true);
});

test('validates the encryption password through Actual even for a cached copy', async () => {
  const calls = [];
  await openSyncedBudget({
    downloadBudget: async (id, opts) => calls.push([id, opts]),
    loadBudget: assert.fail,
    sync: async () => calls.push('sync'),
  }, runtime([{ groupId: 'budget-group', id: 'encrypted', encryptKeyId: 'key' }]), 'budget-group', 'test-password', assert.fail);
  assert.deepEqual(calls, [['budget-group', { password: 'test-password' }], 'sync']);
});
