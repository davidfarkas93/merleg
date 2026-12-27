import { getPortfolioToken } from './actual';
async function read(path, token) {
  const res = await fetch(`/portfolio/${path}`, { headers: { 'X-Actual-Token': token }, cache: 'no-store' });
  if (!res.ok) throw new Error(res.status === 401 || res.status === 403 ? 'A munkamenet lejárt, jelentkezz be újra.' : 'A portfóliószolgáltatás most nem érhető el.');
  return res.json();
}
export async function loadPortfolio() {
  const token = getPortfolioToken();
  if (!token) throw new Error('A munkamenet nem érhető el, jelentkezz be újra.');
  const list = await read('accounts', token);
  return Promise.all(list.filter(a => a.isActive && !a.isArchived).map(async a => {
    const [holdings, snapshots] = await Promise.all([read(`holdings?accountId=${encodeURIComponent(a.id)}`, token), read(`snapshots?accountId=${encodeURIComponent(a.id)}`, token)]);
    return { ...a, holdings, snapshot: snapshots.filter(s => s.isDateValid).sort((x,y) => y.snapshotDate.localeCompare(x.snapshotDate))[0]?.snapshotDate };
  }));
}
