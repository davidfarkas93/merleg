import React, { useEffect, useState } from 'react';
import { BriefcaseBusiness, RefreshCw, ShieldCheck } from 'lucide-react';
import { loadPortfolio } from './portfolio';
import './investments.css';

const fmt = (n, c = 'HUF', max = c === 'HUF' ? 0 : 2) => new Intl.NumberFormat('hu-HU', { style: 'currency', currency: c, maximumFractionDigits: max }).format(n);
const qty = n => new Intl.NumberFormat('hu-HU', { maximumFractionDigits: 9 }).format(n);
const stale = (d, days) => !d || Date.now() - new Date(`${d.slice(0,10)}T12:00:00Z`).getTime() > days * 86400000;
const date = d => d ? new Intl.DateTimeFormat('hu-HU', { year:'numeric', month:'short', day:'numeric', timeZone:'UTC' }).format(new Date(`${d.slice(0,10)}T12:00:00Z`)) : 'nem ismert';
export default function Investments({ demo }) {
  const [accounts, setAccounts] = useState(null); const [error,setError] = useState(''); const [loading,setLoading] = useState(false);
  async function load() {
    if (demo) { setAccounts([]); return; }
    setLoading(true); setError('');
    try {
      const result = await loadPortfolio();
      setAccounts(result);
    } catch (e) { setError(e.message || 'Az adatok betöltése nem sikerült.'); } finally { setLoading(false); }
  }
  useEffect(() => { load(); }, [demo]);
  return <>
    <div className="page-title"><div><span className="eyebrow">VAGYONOD</span><h1>Befektetések</h1><p>A Lightyear-számláid értéke, a legutóbbi kivonatok alapján.</p></div><button className="refresh-button" onClick={load} disabled={loading}><RefreshCw size={16} className={loading ? 'spinning' : ''}/><span>Értékek újratöltése</span></button></div>
    {error && <div role="alert" className="invest-message">{error}</div>}
    {!accounts && !error && <div className="panel invest-message" role="status">Befektetések betöltése…</div>}
    {accounts?.length === 0 && <div className="panel invest-message">{demo ? 'A bemutatóban nincsenek befektetési adatok.' : 'Még nincs követett befektetési számla.'}</div>}
    {accounts?.map(a => <PortfolioAccount key={a.id} account={a}/>)}
    {accounts?.length > 0 && <div className="info-note invest-note"><ShieldCheck size={18}/><span>A piaci érték tájékoztató jellegű. Az Actualban szereplő számlaegyenleg a könyvelt pénzmozgásokból számolódik; a fenti értéket ne add hozzá még egyszer. Új ügylet után friss Lightyear-kivonat szükséges.</span></div>}
  </>;
}
function PortfolioAccount({account:a}) {
  const rows = a.holdings.filter(h => !h.isClosed && Number(h.quantity) !== 0);
  const complete = rows.every(h => Number.isFinite(h.marketValue?.base));
  const total = complete ? rows.reduce((sum,h) => sum + h.marketValue.base,0) : null;
  return <section className="invest-account"><div className="invest-head"><div className="invest-account-title"><span className="invest-icon"><BriefcaseBusiness size={19}/></span><div><h2>{a.name}</h2><p>Készlet a {date(a.snapshot)}-i kivonatból</p></div></div><div className="invest-total"><span>Becsült piaci érték</span><strong>{total === null ? 'Nem teljes' : fmt(total)}</strong></div></div>
    {stale(a.snapshot, 30) && <p className="invest-warning" role="status">A készlet több mint 30 napos kivonatból származik. Az új ügyletek még hiányozhatnak.</p>}
    {!complete && <p className="invest-warning" role="status">Hiányzó árfolyam miatt az összérték jelenleg nem számítható ki.</p>}
    <div className="invest-list">{rows.map(h => <div className="invest-row" key={h.id}><div className="invest-name"><strong>{h.holdingType === 'cash' ? `${h.localCurrency} készpénz` : (h.instrument?.symbol || 'Értékpapír')}</strong><small>{h.holdingType === 'cash' ? 'Pénzegyenleg' : (h.instrument?.name || 'Befektetési eszköz')}</small></div><div className="invest-detail"><strong>{qty(h.quantity)} {h.holdingType === 'cash' ? h.localCurrency : 'db'}</strong><small>{h.price == null ? 'Nincs árfolyam' : `${fmt(h.price,h.localCurrency)} / ${h.holdingType === 'cash' ? 'egység' : 'db'}`}</small></div><div className="invest-value"><strong>{h.marketValue?.base == null ? '—' : fmt(h.marketValue.base)}</strong><small>{stale(h.asOfDate, 7) ? 'Régi ár' : 'Ár'}: {date(h.asOfDate)}</small></div></div>)}</div>
  </section>;
}
