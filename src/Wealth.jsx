import React, { useEffect, useMemo, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, BriefcaseBusiness, CircleAlert, Landmark, RefreshCw, ShieldCheck } from 'lucide-react';
import { createWealthRows, summarizeWealth, HEALTH_IDS } from './wealth';
import { loadPortfolio } from './portfolio';
import './wealth.css';

const fmt = n => new Intl.NumberFormat('hu-HU',{style:'currency',currency:'HUF',maximumFractionDigits:0}).format(n);
const date = d => d ? new Intl.DateTimeFormat('hu-HU',{year:'numeric',month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(`${d.slice(0,10)}T12:00:00Z`)) : 'ismeretlen';
const oldSnapshot = d => !d || Date.now()-Date.parse(`${d.slice(0,10)}T12:00:00Z`) > 30*86400000;
const KEY='merleg.wealth.selection.v1';
function savedChoices() { try { const x=JSON.parse(localStorage.getItem(KEY)||'{}');return x && typeof x==='object' && !Array.isArray(x)?x:{}; } catch { return {}; } }
const demoPortfolio = [{ id:'demo-portfolio',snapshot:new Date().toISOString().slice(0,10),holdings:[{quantity:1,marketValue:{base:1840000},asOfDate:new Date().toISOString().slice(0,10)}]}];

export default function Wealth({data, demo, navigate}) {
  const [portfolios,setPortfolios]=useState(null), [error,setError]=useState(''), [loading,setLoading]=useState(false), [choices,setChoices]=useState(savedChoices);
  async function load() {
    if (demo) { setPortfolios(demoPortfolio);setError('');return; }
    setLoading(true);setError('');
    try { setPortfolios(await loadPortfolio()); } catch(e) { setPortfolios([]);setError(e.message || 'Nem érhetők el a befektetési adatok.'); } finally { setLoading(false); }
  }
  useEffect(() => { load(); }, [demo]);
  const rows=useMemo(()=>createWealthRows(data.accounts,portfolios,choices,demo),[data.accounts,portfolios,choices,demo]);
  const total=summarizeWealth(rows);
  const pending=portfolios===null && !demo;
  function toggle(row) {
    const next={...choices,[row.id]:!row.selected}; if (row.healthPair) for (const id of HEALTH_IDS) next[id]=!row.selected;setChoices(next);
    if(!demo) try {localStorage.setItem(KEY,JSON.stringify(next));} catch { /* Selection remains valid until reload. */ }
  }
  const selectedFamily=rows.some(r=>r.selected&&r.family);
  const old=rows.filter(r=>r.selected&&r.portfolio&&r.asOf&&oldSnapshot(r.asOf));
  const groups=[{title:'Napi pénzügyek',description:'Bankszámlák, készpénz és egyéb napi számlák',rows:rows.filter(r=>!r.offbudget)},{title:'Megtakarítások és befektetések',description:'Kereten kívüli számlák',rows:rows.filter(r=>r.offbudget)}];
  return <>
    <div className="page-title"><div><span className="eyebrow">TELJES KÉP</span><h1>Vagyonod</h1><p>A kiválasztott számláid becsült értéke egy helyen.</p></div><button className="refresh-button" onClick={load} disabled={loading} aria-label="Befektetések frissítése"><RefreshCw size={16} className={loading?'spinning':''}/><span>Befektetések frissítése</span></button></div>
    <section className="wealth-hero" aria-label="Összesített vagyon"><div className="wealth-hero-top"><div><span className="wealth-kicker">{total.missing ? 'NEM TELJES ÖSSZEG' : 'BECSÜLT NETTÓ VAGYON'}</span><strong className="wealth-number">{pending?'Betöltés…':fmt(total.net)}</strong><p>{pending?'Befektetések betöltése…':`${total.included} számla értéke alapján`}{!pending&&total.missing>0?` · ${total.missing} számla értéke hiányzik`:''}</p></div><span className="wealth-hero-icon"><Landmark size={25}/></span></div><div className="wealth-metrics"><div><span><ArrowUpRight size={15}/> Pozitív egyenlegek</span><strong>{fmt(total.positive)}</strong></div><div><span><ArrowDownRight size={15}/> Negatív egyenlegek</span><strong>{fmt(total.negative)}</strong></div><div><span><ShieldCheck size={15}/> Kiválasztva</span><strong>{total.selected} / {rows.length} számla</strong></div></div></section>
    {error && <div className="wealth-alert" role="alert"><CircleAlert size={18}/><span>{error} A Lightyear-számlák piaci értéke nélkül a fenti összeg nem teljes.</span></div>}
    {total.missing>0 && !error && !pending && <div className="wealth-alert" role="status"><CircleAlert size={18}/><span>Hiányzó érték vagy nem azonosított deviza miatt az összeg nem teljes. Az érintett számlákat lent jelöltük.</span></div>}
    {old.length>0 && <div className="wealth-alert" role="status"><CircleAlert size={18}/><span>A {old.map(r=>r.name).join(' és ')} állománya több mint 30 napos kivonatból származik, ezért új ügyletek hiányozhatnak.</span></div>}
    {selectedFamily && <p className="wealth-caption">Az összeg családi vagy gyerekszámlát is tartalmaz. A kapcsolókkal kiválaszthatod, mit számoljunk bele.</p>}
    {groups.filter(g=>g.rows.length).map(g=><section className="wealth-section" key={g.title}><div className="wealth-section-title"><div><h2>{g.title}</h2><p>{g.description}</p></div><span>{g.rows.length} számla</span></div><div className="wealth-list">{g.rows.map(r=><div className={`wealth-row ${!r.selected?'wealth-row--off':''}`} key={r.id}><span className="wealth-row-icon">{r.portfolio?<BriefcaseBusiness size={19}/>:<Landmark size={19}/>}</span><div className="wealth-row-main"><strong>{r.name}</strong><small>{r.reason || (r.portfolio?`${r.source} · kivonat: ${date(r.asOf)}${r.priceOld?' · régi árfolyam':''}`:r.healthPending?'Elszámolási ellenoldal · nem személyes tartozás':r.healthPair?'Az egészségpénztári egyenleggel együtt':r.family?'Családi vagy gyerekszámla · Actual-egyenleg':r.source)}</small></div><div className="wealth-value"><strong>{r.value===null?'—':fmt(r.value)}</strong><small>{r.selected?'Beleszámít':'Kihagyva'}</small></div><label className="wealth-toggle"><input type="checkbox" checked={r.selected} onChange={()=>toggle(r)} aria-label={`${r.name} beszámítása`}/><span aria-hidden="true"/></label></div>)}</div></section>)}
    {rows.some(r=>r.healthPending)&&<p className="wealth-footnote">Az egészségpénztári egyenleget és a követeléseket együtt számoljuk: a negatív pénztári összeg elszámolási ellenoldal, nem személyes tartozás. A két számla együtt kapcsolható.</p>}
    <div className="wealth-footer"><span>A Lightyear-számláknál az Actual-egyenleg helyett a piaci érték szerepel, így nem számoljuk kétszer. Az Actual egyenlegei a könyvelt adatokon alapulnak.</span><button onClick={()=>navigate('investments')}>Befektetések részletei →</button></div>
  </>;
}
