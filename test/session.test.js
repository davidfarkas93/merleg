import test from 'node:test';
import assert from 'node:assert/strict';
import { SESSION_KEY, clearSession, readSession, requestSessionToken, saveSession } from '../src/session.js';

function memoryStorage() {
  const map = new Map();
  return { getItem: key => map.get(key) ?? null, setItem: (key, value) => map.set(key, value), removeItem: key => map.delete(key) };
}

test('only the matching server session is restored and logout removes it', () => {
  const storage = memoryStorage();
  const session = { serverURL: 'https://actual.example', token: 'example-token', groupId: 'budget-1' };
  assert.equal(saveSession(storage, session), true);
  assert.deepEqual(readSession(storage, session.serverURL), session);
  assert.equal(readSession(storage, 'https://another.example'), null);
  clearSession(storage);
  assert.equal(storage.getItem(SESSION_KEY), null);
  assert.equal(readSession(storage, session.serverURL), null);
});

test('broken or unavailable browser storage does not crash the login', () => {
  const storage = memoryStorage(); storage.setItem(SESSION_KEY, '{bad-json');
  assert.equal(readSession(storage, 'https://actual.example'), null);
  assert.equal(saveSession(null, {}), false);
  assert.doesNotThrow(() => clearSession(null));
});

test('login uses Actual password endpoint, rejects errors, and returns only the session token', async () => {
  let request;
  const token = await requestSessionToken('https://actual.example/', 'secret', async (url, options) => {
    request = { url, options };
    return { ok: true, json: async () => ({ status: 'ok', data: { token: 'session-value' } }) };
  });
  assert.equal(token, 'session-value');
  assert.equal(request.url, 'https://actual.example/account/login');
  assert.deepEqual(JSON.parse(request.options.body), { password: 'secret', loginMethod: 'password' });
  await assert.rejects(requestSessionToken('https://actual.example', 'bad', async () => ({ ok: false, json: async () => ({ status: 'error', reason: 'invalid-password' }) })), error => error.code === 'invalid-password');
});
