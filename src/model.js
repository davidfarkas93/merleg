export function displayCategoryName(name) {
  if (name === 'Income') return 'Bevétel (általános)';
  if (name === 'Starting Balances') return 'Nyitóegyenlegek';
  return name;
}

export const byDateDescending = (a, b) => b.date.localeCompare(a.date);

export function formatAmount(amount) {
  if (!Number.isSafeInteger(amount)) return '—';
  return new Intl.NumberFormat('hu-HU', {
    minimumFractionDigits: amount % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(amount / 100);
}

export function transactionName(transaction, payees) {
  return payees[transaction.payee]?.name || transaction.payee_name || transaction.imported_payee || 'Névtelen tétel';
}

export function filterTransactions(transactions, { account = 'all', search = '' } = {}, indexes = {}) {
  const term = search.trim().toLocaleLowerCase('hu');
  return transactions.filter(transaction => {
    if (account !== 'all' && transaction.account !== account) return false;
    if (!term) return true;
    const text = [transactionName(transaction, indexes.payees || {}), transaction.notes, indexes.accounts?.[transaction.account]?.name, indexes.categories?.[transaction.category]?.name].filter(Boolean).join(' ').toLocaleLowerCase('hu');
    return text.includes(term);
  });
}

export function indexById(items) {
  return Object.fromEntries(items.map(item => [item.id, item]));
}

export function transferCandidates(transaction, transactions, indexes, accountId = '') {
  const account = indexes.accounts[transaction.account];
  const blocked = item => item.transfer_id || indexes.payees[item.payee]?.transfer_acct || item.is_parent || item.is_child || item.reconciled || item.starting_balance_flag;
  if (!account || !Number.isSafeInteger(transaction.amount) || transaction.amount === 0 || blocked(transaction)) return [];
  const day = date => Date.parse(`${date}T00:00:00Z`);
  return transactions.filter(item => {
    const other = indexes.accounts[item.account];
    return item.id !== transaction.id && item.account !== transaction.account && (!accountId || item.account === accountId) && other && item.amount === -transaction.amount && !blocked(item);
  }).sort((a, b) => Math.abs(day(a.date) - day(transaction.date)) - Math.abs(day(b.date) - day(transaction.date)) || byDateDescending(a, b));
}

export function parseAmount(input) {
  const normalized = String(input).trim().replace(/[\s\u00a0\u202f]/g, '');
  if (!/^\d{1,12}([.,]\d{1,2})?$/.test(normalized)) throw new Error('Adj meg egy pozitív összeget, legfeljebb két tizedesjeggyel.');
  const [whole, fraction = ''] = normalized.replace(',', '.').split('.');
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  if (!Number.isSafeInteger(cents) || cents <= 0) throw new Error('Az összegnek nullánál nagyobbnak kell lennie.');
  return cents;
}

export function dateLabel(date, options = { month: 'short', day: 'numeric' }) {
  const parsed = new Date(`${date}T12:00:00`);
  return Number.isNaN(parsed.getTime()) ? date : new Intl.DateTimeFormat('hu-HU', options).format(parsed);
}
