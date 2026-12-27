import { accountMap } from './settings.js';

// Only explicitly mapped accounts may contribute a HUF balance.
export function accountPolicy({ huf = [], portfolios = {}, health = [], family = [] } = {}) {
  const HUF_IDS = new Set(huf);
  const PORTFOLIOS = Object.assign(Object.create(null), portfolios);
  const HEALTH_IDS = [...health];
  const HEALTH_ID = HEALTH_IDS[0];
  const FAMILY_IDS = new Set(family);

  function createWealthRows(accounts, portfolios, choices = {}, demo = false) {
    const byId = new Map((portfolios || []).map(p => [p.id, p]));
    return accounts.map(account => {
      const portfolioId = demo && account.id === 'd' ? 'demo-portfolio' : PORTFOLIOS[account.id];
      const healthPending = !demo && account.id === HEALTH_ID && account.balance < 0;
      const healthPair = HEALTH_IDS.includes(account.id);
      const selected = (healthPair ? choices[HEALTH_ID] : choices[account.id]) ?? true;
      const family = FAMILY_IDS.has(account.id);
      let value = null, reason = '', source = 'Actual-egyenleg', asOf = null, priceOld = false;
      if (portfolioId) {
        const portfolio = byId.get(portfolioId);
        if (!portfolio) reason = 'A befektetési érték nem elérhető';
        else {
          const holdings = portfolio.holdings.filter(h => !h.isClosed && Number(h.quantity) !== 0);
          if (!portfolio.snapshot || !holdings.length || holdings.some(h => !Number.isFinite(h.marketValue?.base))) reason = 'Hiányos befektetési árfolyam vagy állomány';
          else {
            value = holdings.reduce((sum,h) => sum + h.marketValue.base,0);
            asOf = portfolio.snapshot;
            priceOld = holdings.some(h => !h.asOfDate || (Date.now() - Date.parse(h.asOfDate.slice(0,10)+'T12:00:00Z')) > 7*86400000);
          }
          source = 'Piaci érték';
        }
      } else if (demo || HUF_IDS.has(account.id)) {
        if (Number.isSafeInteger(account.balance)) value = account.balance / 100;
        else reason = 'Érvénytelen Actual-egyenleg';
      } else reason = 'A számla devizája nincs azonosítva';
      return { ...account, selected, value, reason, source, asOf, priceOld, healthPending, healthPair, family, portfolio: Boolean(portfolioId) };
    });
  }

  return { createWealthRows, isKnownHufAccount: id => HUF_IDS.has(id), HEALTH_IDS };
}

export const { createWealthRows, isKnownHufAccount, HEALTH_IDS } =
  accountPolicy(accountMap);

export function summarizeWealth(rows) {
  const selected = rows.filter(r => r.selected);
  const included = selected.filter(r => Number.isFinite(r.value));
  const missing = selected.filter(r => !Number.isFinite(r.value));
  const positive = included.reduce((n,r) => n + Math.max(0,r.value),0);
  const negative = included.reduce((n,r) => n + Math.min(0,r.value),0);
  return { net:positive+negative, positive, negative, missing:missing.length, included:included.length, selected:selected.length };
}
