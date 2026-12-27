import { indexById, transferCandidates } from './model.js';

export async function linkExistingTransfer(api, data, original, counterpart, categoryId) {
  const left = data.transactions.find(item => item.id === original.id), right = data.transactions.find(item => item.id === counterpart.id);
  const indexes = { accounts: indexById(data.accounts), payees: indexById(data.payees) };
  const unchanged = (a, b) => a && ['id', 'account', 'amount', 'date', 'category', 'notes', 'payee', 'transfer_id', 'cleared', 'reconciled'].every(key => (a[key] ?? null) === (b[key] ?? null));
  if (!unchanged(left, original) || !unchanged(right, counterpart) || !transferCandidates(left, [right], indexes).length) throw new Error('A tételek időközben megváltoztak. Frissíts, és válaszd ki őket újra.');
  const leftAccount = indexes.accounts[left.account], rightAccount = indexes.accounts[right.account];
  const toRight = data.payees.find(payee => payee.transfer_acct === right.account), toLeft = data.payees.find(payee => payee.transfer_acct === left.account);
  if (!toRight || !toLeft) throw new Error('Az Actual átvezetési partnere nem található.');
  const crossBudget = leftAccount.offbudget !== rightAccount.offbudget;
  const onBudgetAmount = leftAccount.offbudget ? right.amount : left.amount;
  const category = data.categories.find(c => c.id === categoryId && !c.hidden);
  if (crossBudget && (!category || Boolean(category.is_income) !== (onBudgetAmount > 0))) throw new Error('Válassz az átvezetés irányának megfelelő kategóriát.');
  const notes = [...new Set([left.notes, right.notes].filter(Boolean))].join('\n') || null;
  const leftBalance = await api.getAccountBalance(left.account), rightBalance = await api.getAccountBalance(right.account);
  await api.updateTransaction(left.id, { payee: toRight.id, transfer_id: right.id, notes, category: crossBudget && !leftAccount.offbudget ? categoryId : null });
  await api.updateTransaction(right.id, { payee: toLeft.id, transfer_id: left.id, notes, category: crossBudget && !rightAccount.offbudget ? categoryId : null });
  const l = (await api.getTransactions(left.account, left.date, left.date)).find(t => t.id === left.id), r = (await api.getTransactions(right.account, right.date, right.date)).find(t => t.id === right.id);
  if (l?.transfer_id !== right.id || r?.transfer_id !== left.id || l.amount !== left.amount || r.amount !== right.amount || await api.getAccountBalance(left.account) !== leftBalance || await api.getAccountBalance(right.account) !== rightBalance || (crossBudget && (leftAccount.offbudget ? r : l).category !== categoryId)) throw new Error('A párosítás ellenőrzése sikertelen.');
  return { left: l, right: r };
}

export function similarOpposite(source, transactions, targetId, payees) {
  const day = value => Date.parse(`${value}T00:00:00Z`);
  return transactions.filter(t => t.account === targetId && t.amount === -source.amount && !t.transfer_id && !payees[t.payee]?.transfer_acct && !t.is_parent && !t.is_child && !t.reconciled && Math.abs(day(t.date) - day(source.date)) <= 7 * 86400000);
}

export async function createMissingTransfer(api, data, original, targetId, categoryId) {
  const source = data.transactions.find(t => t.id === original.id);
  const account = data.accounts.find(a => a.id === source?.account);
  const target = data.accounts.find(a => a.id === targetId && !a.closed);
  const payees = Object.fromEntries(data.payees.map(p => [p.id, p]));
  const unchanged = source && ['id', 'account', 'amount', 'date', 'category', 'notes', 'payee', 'transfer_id', 'cleared', 'reconciled'].every(k => (source[k] ?? null) === (original[k] ?? null));
  if (!unchanged || !account || !target || account.id === target.id || source.transfer_id || payees[source.payee]?.transfer_acct || source.is_parent || source.is_child || source.reconciled || source.starting_balance_flag || !source.amount) throw new Error('A tétel vagy a számla megváltozott. Frissíts, és próbáld újra.');
  if (similarOpposite(source, data.transactions, targetId, payees).length) throw new Error('A cél­számlán van hasonló meglévő tétel; előbb ellenőrizd, nehogy duplikátum keletkezzen.');
  const targetPayee = data.payees.find(p => p.transfer_acct === target.id);
  const sourcePayee = data.payees.find(p => p.transfer_acct === account.id);
  if (!targetPayee || !sourcePayee) throw new Error('Az Actual átvezetési partnere nem található.');
  const crossBudget = account.offbudget !== target.offbudget;
  const onBudgetAmount = account.offbudget ? -source.amount : source.amount;
  const category = data.categories.find(c => c.id === categoryId && !c.hidden);
  if (crossBudget && (!category || Boolean(category.is_income) !== (onBudgetAmount > 0))) throw new Error('Válassz az átvezetés irányának megfelelő kategóriát.');
  const beforeSource = await api.getAccountBalance(account.id), beforeTarget = await api.getAccountBalance(target.id);
  const beforeRows = await api.getTransactions(target.id, source.date, source.date);
  await api.updateTransaction(source.id, { payee: targetPayee.id, category: crossBudget && !account.offbudget ? categoryId : null });
  let updated = (await api.getTransactions(account.id, source.date, source.date)).find(t => t.id === source.id);
  if (!updated?.transfer_id) throw new Error('Az ellenoldal nem jött létre.');
  if (crossBudget && account.offbudget) await api.updateTransaction(updated.transfer_id, { category: categoryId });
  const targetRows = await api.getTransactions(target.id, source.date, source.date);
  const mirror = targetRows.find(t => t.id === updated.transfer_id);
  updated = (await api.getTransactions(account.id, source.date, source.date)).find(t => t.id === source.id);
  if (!mirror || mirror.transfer_id !== source.id || mirror.amount !== -source.amount || mirror.payee !== sourcePayee.id || targetRows.length !== beforeRows.length + 1 || await api.getAccountBalance(account.id) !== beforeSource || await api.getAccountBalance(target.id) !== beforeTarget - source.amount) throw new Error('Az ellenoldali tétel ellenőrzése sikertelen.');
  const budgetRow = account.offbudget ? mirror : updated;
  if (crossBudget && budgetRow.category !== categoryId) throw new Error('Az átvezetés kategóriájának ellenőrzése sikertelen.');
  return { source: updated, mirror };
}
