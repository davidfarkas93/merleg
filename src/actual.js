import { serverURL } from './settings';
import * as actual from '@actual-app/api';
import { clearSession, readSession, requestSessionToken, saveSession } from './session';
import { createMissingTransfer, linkExistingTransfer } from './transfer-create';
import { openSyncedBudget } from './open-synced-budget';

let started = false;
let token = null;
let runtime = null;
let persistenceWarning = '';
function storage() { try { return window.localStorage; } catch { return null; } }
const cacheKey = 'merleg.actual-cache.v1';
let repairedCache = false;
function activeCache() {
  try {
    const saved = storage()?.getItem(cacheKey);
    return /^\/merleg-recovery-[a-f0-9-]{36}$/.test(saved ?? '') ? saved : '/documents';
  } catch {
    return '/documents';
  }
}
async function startRuntime(sessionToken, dataDir = activeCache()) {
  runtime = await actual.init({ serverURL, sessionToken, dataDir });
  started = true;
}

async function openWithRecovery(groupId, encryptionPassword) {
  repairedCache = false;
  await openSyncedBudget(actual, runtime, groupId, encryptionPassword, async () => {
    // Keep the old copy, including any unsynced local edits. Commit the
    // new path only after the new copy has downloaded and synced.
    const dataDir = `/merleg-recovery-${crypto.randomUUID()}`;
    try {
      await actual.shutdown();
      started = false;
      runtime = null;
      await startRuntime(token, dataDir);
      await actual.downloadBudget(groupId, encryptionPassword ? { password: encryptionPassword } : {});
      await actual.sync();
      try { storage()?.setItem(cacheKey, dataDir); } catch { /* Continue without cache persistence. */ }
      repairedCache = true;
    } catch (cause) {
      if (cause?.code === 'token-expired' || cause?.code === 'unauthorized' ||
          cause?.code === 'missing-key' || cause?.code === 'decrypt-failure' ||
          cause?.code === 'budget-not-found') throw cause;
      const error = new Error('A költségvetés új letöltése nem sikerült.', { cause });
      error.code = 'cache-recovery-failed';
      throw error;
    }
  });
}

export async function connect(password) {
  if (started) await disconnect();
  token = await requestSessionToken(serverURL, password);
  try {
    await startRuntime(token);
    const budgets = await actual.getBudgets();
    const unique = new Map();
    for (const budget of budgets) if (budget.groupId) unique.set(budget.groupId, budget);
    return [...unique.values()];
  } catch (error) {
    if (started) await disconnect();
    else {
      try { await fetch(`${serverURL.replace(/\/$/, '')}/account/logout`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token }) }); } catch { /* Best effort revocation. */ }
      token = null;
    }
    throw error;
  }
}

export async function openBudget(budget, encryptionPassword) {
  await openWithRecovery(budget.groupId, encryptionPassword);
  const data = await readData();
  if (!budget.encryptKeyId) persistenceWarning = saveSession(storage(), { serverURL, token, groupId: budget.groupId }) ? '' : 'A böngésző nem engedi a munkamenet mentését, ezért frissítés után újra be kell jelentkezned.';
  else { clearSession(storage()); persistenceWarning = 'A titkosított költségvetés jelszavát nem tároljuk, ezért frissítés után újra be kell jelentkezned.'; }
  return data;
}

export function getPersistenceWarning() {
  const recovery = repairedCache ? 'A költségvetést újra letöltöttük az Actual szerverről. A korábbi helyi példányt megőriztük.' : '';
  return [recovery, persistenceWarning].filter(Boolean).join(' ');
}

export async function restoreSession() {
  const session = readSession(storage(), serverURL);
  if (!session) return null;
  try {
    await startRuntime(session.token);
    token = session.token;
    persistenceWarning = '';
    await openWithRecovery(session.groupId);
    return await readData();
  } catch (error) {
    if (started) { try { await actual.shutdown(); } catch { /* Preserve the original failure. */ } }
    started = false; runtime = null; token = null;
    if (['token-expired', 'unauthorized', 'budget-not-found'].includes(error?.code)) clearSession(storage());
    throw error;
  }
}

export async function readData() {
  const accounts = (await actual.getAccounts()).filter(account => !account.closed);
  const categories = await actual.getCategories();
  const categoryGroups = await actual.getCategoryGroups();
  const payees = await actual.getPayees();
  const transactions = [];
  for (const account of accounts) {
    account.balance = await actual.getAccountBalance(account.id);
    const rows = await actual.getTransactions(account.id, '1900-01-01', '2099-12-31');
    transactions.push(...rows.filter(row => !row.is_child));
  }
  return { accounts, categories, categoryGroups, payees, transactions };
}

export async function refresh() {
  await actual.sync();
  return readData();
}

export async function bankSync() {
  const result = await actual.runBankSync();
  try {
    await actual.sync();
    return { result, data: await readData() };
  } catch (cause) {
    const error = new Error('A banki frissítés lefutott, de az adatok újbóli betöltése nem sikerült. Próbáld újra az Actual frissítését.');
    error.cause = cause;
    throw error;
  }
}

export async function updateTransaction(id, changes) {
  await actual.updateTransaction(id, changes);
  try {
    await actual.sync();
  } catch (cause) {
    const error = new Error('A módosítás elkészült ezen az eszközön, de a szinkronizálás nem sikerült. Próbáld újra a frissítést.');
    error.cause = cause;
    throw error;
  }
  return readData();
}

export async function linkTransactions(source, target, categoryId) {
  await actual.sync();
  const data = await readData();
  try {
    await linkExistingTransfer(actual, data, source, target, categoryId);
    await actual.sync();
    return await readData();
  } catch (cause) {
    const error = new Error(`A párosítás nem fejeződött be ellenőrizhetően: ${cause.message} Újrapróbálás előtt frissíts, és ellenőrizd mindkét tételt az Actualban.`);
    error.cause = cause;
    throw error;
  }
}

export async function createTransferCounterpart(source, targetId, categoryId) {
  await actual.sync();
  const data = await readData();
  try {
    await createMissingTransfer(actual, data, source, targetId, categoryId);
    await actual.sync();
    return await readData();
  } catch (cause) {
    const error = new Error(`Az ellenoldal létrehozása nem fejeződött be ellenőrizhetően: ${cause.message} Frissítés után ellenőrizd a tételeket, mielőtt újra próbálkozol.`);
    error.cause = cause;
    throw error;
  }
}

export async function addTransaction(accountId, transaction) {
  await actual.addTransactions(accountId, [transaction]);
  try {
    await actual.sync();
    return { data: await readData(), synced: true };
  } catch {
    let data = null;
    try { data = await readData(); } catch { /* The local transaction may still exist. */ }
    return { data, synced: false };
  }
}

export async function disconnect() {
  clearSession(storage());
  if (started) {
    try { try { await actual.sync(); } catch { /* Continue local sign-out when offline. */ } await runtime.send('subscribe-sign-out'); }
    finally { try { await actual.shutdown(); } finally { started = false; runtime = null; token = null; } }
  }
}

export function getPortfolioToken() { return token; }

export async function readBudgetMonth(month) {
  if (!started) throw new Error('A költségvetés nincs megnyitva.');
  await actual.sync();
  const prefs = await actual.getPreferences();
  return { mode: prefs.budgetType || 'envelope', month: await actual.getBudgetMonth(month) };
}

export async function saveBudgetAmount(month, categoryId, amount, expected) {
  if (!started) throw new Error('A költségvetés nincs megnyitva.');
  if (!Number.isSafeInteger(amount) || !Number.isSafeInteger(expected)) throw new Error('Érvénytelen keretösszeg.');
  await actual.sync();
  const prefs = await actual.getPreferences();
  if ((prefs.budgetType || 'envelope') !== 'envelope') throw new Error('A költségvetés módja megváltozott.');
  const current = await actual.getBudgetMonth(month);
  const category = current.categoryGroups.filter(g => !g.is_income && !g.hidden).flatMap(g => g.categories || []).find(c => c.id === categoryId && !c.hidden);
  if (!category) throw new Error('A kategória már nem elérhető. Frissítsd a nézetet.');
  if (category.budgeted !== expected) throw new Error('Ezt a keretet közben másik eszközön módosítottad. Frissíts, és ellenőrizd újra.');
  await actual.setBudgetAmount(month, categoryId, amount);
  try { await actual.sync(); }
  catch (cause) { const error = new Error('A keret ezen az eszközön megváltozott, de a szinkron nem sikerült. Frissítés és ellenőrzés előtt ne mentsd újra.'); error.cause = cause; throw error; }
  return { mode: 'envelope', month: await actual.getBudgetMonth(month) };
}
