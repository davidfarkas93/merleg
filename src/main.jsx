import { actualUrl } from './settings';
import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowDownLeft, ArrowLeft, ArrowRightLeft, ArrowUpRight, BadgeCheck, Banknote, BarChart3, BriefcaseBusiness, ChevronDown, ChevronRight, CircleHelp, CircleDollarSign, Clock3, ExternalLink, LayoutDashboard, LockKeyhole, LogOut, Menu, Plus, Search, ShieldCheck, SlidersHorizontal, WalletCards, X, RefreshCw, Landmark, PiggyBank, ListFilter } from 'lucide-react';
import { demoData } from './demo';
import Reports from './Reports.jsx';
import Investments from './Investments.jsx';
import Wealth from './Wealth.jsx';
import Budget from './Budget.jsx';
import CategoryPicker from './CategoryPicker.jsx';
import TransferPicker from './TransferPicker.jsx';
import { byDateDescending, dateLabel, displayCategoryName, filterTransactions, formatAmount, indexById, parseAmount, transactionName } from './model';
import * as actual from './actual';
import { budgetConnectionMessage } from './open-synced-budget';
import '@fontsource-variable/manrope';
import '@fontsource/dm-sans/400.css';
import '@fontsource/dm-sans/500.css';
import '@fontsource/dm-sans/600.css';
import '@fontsource/dm-sans/700.css';
import './style.css';

const AppIcon = ({ className = '' }) => <span className={`app-icon ${className}`} aria-hidden="true"><WalletCards size={21}/></span>;

function App() {
  const [data, setData] = useState(null);
  const [restoring, setRestoring] = useState(true);
  const [restoreError, setRestoreError] = useState('');
  const [demo, setDemo] = useState(false);
  const [page, setPage] = useState('overview');
  const [accountId, setAccountId] = useState('all');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(null);
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [linkError, setLinkError] = useState('');
  const [navOpen, setNavOpen] = useState(false);

  const indexes = useMemo(() => data ? ({ accounts: indexById(data.accounts), categories: indexById(data.categories), payees: indexById(data.payees), categoryGroups: data.categoryGroups || [] }) : ({ accounts: {}, categories: {}, payees: {}, categoryGroups: [] }), [data]);
  const transactions = useMemo(() => data ? [...data.transactions].sort(byDateDescending) : [], [data]);
  const visible = useMemo(() => filterTransactions(transactions, { account: accountId, search: query }, indexes), [transactions, accountId, query, indexes]);
  const activeAccount = indexes.accounts[accountId];

  async function restore() {
    setRestoring(true); setRestoreError('');
    try { const restored = await actual.restoreSession(); if (restored) { setData(restored); setNotice(actual.getPersistenceWarning()); } }
    catch (error) { setRestoreError(budgetConnectionMessage(error, 'Nem sikerült visszaállítani a munkamenetet. Próbáld újra.')); }
    finally { setRestoring(false); }
  }
  useEffect(() => { restore(); }, []);

  useEffect(() => {
    function onKey(e) { if (e.key === 'Escape' && !busy) { setSelected(null); setCreating(false); setNavOpen(false); } }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [busy]);

  useEffect(() => {
    if (!data || demo || busy || selected || creating) return;
    const timer = window.setInterval(async () => {
      if (document.visibilityState !== 'visible') return;
      setBusy(true);
      try { setData(await actual.refresh()); }
      catch { setNotice('Az Actual-adatok automatikus frissítése nem sikerült.'); }
      finally { setBusy(false); }
    }, 120000);
    return () => window.clearInterval(timer);
  }, [data, demo, busy, selected, creating]);

  function navigate(next, account = 'all') {
    setPage(next); setAccountId(account); setQuery(''); setSelected(null); setNavOpen(false);
    window.scrollTo({ top: 0 });
  }
  async function refresh() {
    if (busy) return;
    if (demo) { setNotice('A mintaadatok naprakészek.'); return; }
    setBusy(true); setNotice('');
    try { setData(await actual.refresh()); setNotice('Az Actual-adatok frissültek.'); }
    catch (error) { setNotice(error.message || 'A frissítés nem sikerült.'); }
    finally { setBusy(false); }
  }
  async function bankRefresh() {
    if (busy) return;
    setNavOpen(false);
    if (demo) { setNotice('A bemutató nem kapcsolódik bankhoz.'); return; }
    setBusy(true); setNotice('');
    try { const { result, data: refreshed } = await actual.bankSync(); setData(refreshed); setNotice(`Banki frissítés kész. ${result.newTransactions.length} új tétel érkezett.`); }
    catch (error) { setNotice(error.message || 'A banki frissítés nem sikerült.'); }
    finally { setBusy(false); }
  }
  async function saveTransaction(transaction, changes) {
    if (demo) {
      setData(previous => ({ ...previous, transactions: previous.transactions.map(item => item.id === transaction.id ? { ...item, ...changes } : item) }));
      setSelected(null); setNotice('A mintaadat módosult.'); return;
    }
    setBusy(true); setNotice('');
    try { setData(await actual.updateTransaction(transaction.id, changes)); setSelected(null); setNotice('A módosítást mentettük és szinkronizáltuk.'); }
    catch (error) { setNotice(error.message || 'A mentés nem sikerült.'); }
    finally { setBusy(false); }
  }
  async function linkTransactions(source, target, categoryId) {
    setBusy(true); setNotice(''); setLinkError('');
    try {
      if (demo) {
        const notes = [...new Set([source.notes, target.notes].filter(Boolean))].join('\n') || null;
        setData(previous => ({ ...previous, transactions: previous.transactions.map(item => item.id === source.id ? { ...item, transfer_id: target.id, category: indexes.accounts[source.account]?.offbudget ? null : categoryId || null, notes } : item.id === target.id ? { ...item, transfer_id: source.id, category: indexes.accounts[target.account]?.offbudget ? null : categoryId || null, notes } : item) }));
      } else setData(await actual.linkTransactions(source, target, categoryId));
      setSelected(null); setNotice('A két tételt átvezetésként összekapcsoltuk.');
    } catch (error) { setLinkError(error.message || 'Az összekapcsolás nem sikerült.'); }
    finally { setBusy(false); }
  }
  async function createTransferCounterpart(source, targetId, categoryId) {
    setBusy(true); setNotice(''); setLinkError('');
    try {
      if (demo) {
        const mirrorId = crypto.randomUUID();
        setData(previous => ({ ...previous, transactions: previous.transactions.map(item => item.id === source.id ? { ...item, transfer_id: mirrorId, category: indexes.accounts[source.account]?.offbudget ? null : categoryId || null } : item).concat([{ id: mirrorId, account: targetId, date: source.date, amount: -source.amount, transfer_id: source.id, notes: source.notes, category: indexes.accounts[targetId]?.offbudget ? null : categoryId || null, cleared: false }]), accounts: previous.accounts.map(account => account.id === targetId ? { ...account, balance: account.balance - source.amount } : account) }));
      } else setData(await actual.createTransferCounterpart(source, targetId, categoryId));
      setSelected(null); setNotice('Az ellenoldali tétel elkészült, az átvezetést összekapcsoltuk.');
    } catch (error) { setLinkError(error.message || 'Az ellenoldal létrehozása nem sikerült.'); }
    finally { setBusy(false); }
  }
  async function createTransaction(account, transaction) {
    setBusy(true); setNotice('');
    try {
      if (demo) {
        setData(previous => ({ ...previous, transactions: [{ ...transaction, account, id: crypto.randomUUID() }, ...previous.transactions], accounts: previous.accounts.map(item => item.id === account ? { ...item, balance: item.balance + transaction.amount } : item) }));
        setCreating(false); setNotice('A mintatételt hozzáadtuk.');
      } else {
        const result = await actual.addTransaction(account, transaction);
        if (result.data) setData(result.data);
        setCreating(false);
        setNotice(result.synced ? 'A tételt mentettük és szinkronizáltuk.' : 'A tétel elkészült ezen az eszközön, de a szinkron nem sikerült. Ne hozd létre újra; próbáld meg a frissítést.');
      }
    } catch { setNotice('A mentés nem fejeződött be. Újrapróbálás előtt ellenőrizd az Actualban, létrejött-e a tétel.'); }
    finally { setBusy(false); }
  }
  async function logout() {
    setBusy(true);
    try { if (!demo) await actual.disconnect(); setData(null); setDemo(false); setPage('overview'); setSelected(null); setNotice(''); }
    catch (error) { setNotice(error.message || 'A kijelentkezés nem sikerült.'); }
    finally { setBusy(false); }
  }

  if (restoring) return <div className="login-page"><div className="login-brand"><AppIcon/><strong>mérleg</strong></div><div className="session-loading" role="status">A munkamenet visszaállítása…</div></div>;
  if (!data) return <Login restoreError={restoreError} onRetry={restore} onConnected={result => { setData(result); setDemo(false); setRestoreError(''); setNotice(actual.getPersistenceWarning()); }} onDemo={() => { setData(demoData()); setDemo(true); }} />;

  return <div className="app-shell">
    <aside className={`sidebar ${navOpen ? 'sidebar--open' : ''}`} aria-label="Fő navigáció">
      <div className="brand"><AppIcon/><div><strong>mérleg</strong><span>az Actual adataiddal</span></div><button className="icon-button sidebar-close" onClick={() => setNavOpen(false)} aria-label="Menü bezárása"><X size={20}/></button></div>
      <div className="nav-caption">PÉNZÜGYEK</div>
      <nav className="side-nav">
        <Nav icon={LayoutDashboard} label="Áttekintés" active={page === 'overview'} onClick={() => navigate('overview')}/>
        <Nav icon={CircleDollarSign} label="Havi keret" active={page === 'budget'} onClick={() => navigate('budget')}/>
        <Nav icon={WalletCards} label="Számlák" active={page === 'accounts'} onClick={() => navigate('accounts')}/>
        <Nav icon={ArrowRightLeft} label="Tranzakciók" active={page === 'transactions'} onClick={() => navigate('transactions')}/>
        <Nav icon={Landmark} label="Vagyon" active={page === 'wealth'} onClick={() => navigate('wealth')}/>
        <Nav icon={BriefcaseBusiness} label="Befektetések" active={page === 'investments'} onClick={() => navigate('investments')}/>
        <Nav icon={BarChart3} label="Jelentések" active={page === 'reports'} onClick={() => navigate('reports')}/>
        <Nav icon={RefreshCw} label="Banki frissítés" active={false} onClick={bankRefresh}/>
      </nav>
      <div className="nav-caption second">ACTUAL BUDGET</div>
      <a className="side-link" href={actualUrl} target="_blank" rel="noreferrer"><SlidersHorizontal size={18}/><span>Beállítások és költségkeret</span><ExternalLink size={14}/></a>
      <div className="sidebar-bottom"><div className="connection"><span className={`connection-dot ${demo ? 'connection-dot--demo' : ''}`}></span><div><strong>{demo ? 'Mód: bemutató' : 'Actual kapcsolódva'}</strong><small>{demo ? 'Kitalált adatokkal' : 'Saját szerver'}</small></div></div><button className="icon-button" onClick={logout} disabled={busy} aria-label="Kijelentkezés"><LogOut size={18}/></button></div>
    </aside>
    {navOpen && <button className="nav-scrim" aria-label="Menü bezárása" onClick={() => setNavOpen(false)}/>}
    <div className="workspace">
      <header className="topbar"><div className="topbar-left"><button className="icon-button menu-button" onClick={() => setNavOpen(true)} aria-label="Menü megnyitása"><Menu size={21}/></button><span className="crumb-brand">mérleg</span><span className="crumb-sep">/</span><span>{page === 'overview' ? 'Áttekintés' : page === 'accounts' ? 'Számlák' : page === 'reports' ? 'Jelentések' : page === 'investments' ? 'Befektetések' : page === 'budget' ? 'Havi keret' : page === 'wealth' ? 'Vagyon' : activeAccount ? activeAccount.name : 'Tranzakciók'}</span></div><div className="topbar-actions">{demo && <span className="demo-chip">MINTAADATOK</span>}<button className="refresh-button" onClick={refresh} disabled={busy} title="Actual-adatok frissítése"><RefreshCw size={16} className={busy ? 'spinning' : ''}/><span>Frissítés</span></button><button className="top-add" onClick={() => setCreating(true)} disabled={busy || !data.accounts.length} aria-label="Új tétel"><Plus size={18}/><span>Új tétel</span></button></div></header>
      <main className="main" id="main-content">
        {notice && <div role="status" className="notice"><span>{notice}</span><button onClick={() => setNotice('')} aria-label="Értesítés bezárása"><X size={16}/></button></div>}
        {page === 'overview' && <Overview data={data} transactions={transactions} indexes={indexes} navigate={navigate} select={setSelected}/>}
        {page === 'accounts' && <Accounts data={data} navigate={navigate}/>}
        {page === 'transactions' && <Transactions accounts={data.accounts} account={activeAccount} accountId={accountId} onAccount={setAccountId} query={query} setQuery={setQuery} rows={visible} indexes={indexes} select={setSelected} navigate={navigate}/>}
        {page === 'budget' && <Budget data={data} demo={demo}/>}
        {page === 'wealth' && <Wealth data={data} demo={demo} navigate={navigate}/>}
        {page === 'investments' && <Investments demo={demo}/>}
        {page === 'reports' && <Reports data={data} transactions={transactions} indexes={indexes} select={setSelected} demo={demo}/>}
      </main>
    </div>
    <nav className="bottom-nav" aria-label="Mobil navigáció"><MobileNav icon={LayoutDashboard} label="Áttekintés" active={page === 'overview'} onClick={() => navigate('overview')}/><MobileNav icon={CircleDollarSign} label="Keret" active={page === 'budget'} onClick={() => navigate('budget')}/><MobileNav icon={WalletCards} label="Számlák" active={page === 'accounts'} onClick={() => navigate('accounts')}/><MobileNav icon={ArrowRightLeft} label="Tételek" active={page === 'transactions'} onClick={() => navigate('transactions')}/><MobileNav icon={Landmark} label="Vagyon" active={page === 'wealth'} onClick={() => navigate('wealth')}/><MobileNav icon={BarChart3} label="Jelentések" active={page === 'reports'} onClick={() => navigate('reports')}/></nav>
    {selected && <TransactionDialog transaction={selected} transactions={transactions} indexes={indexes} categories={data.categories} categoryGroups={data.categoryGroups} onClose={() => { if (!busy) { setSelected(null); setLinkError(''); } }} onSave={saveTransaction} onLink={linkTransactions} onCreateTransfer={createTransferCounterpart} linkError={linkError} busy={busy}/>}
    {creating && <CreateDialog accounts={data.accounts} categories={data.categories} categoryGroups={data.categoryGroups} initialAccount={activeAccount?.id} onClose={() => !busy && setCreating(false)} onSave={createTransaction} busy={busy}/>}
  </div>;
}

function CreateDialog({ accounts, categories, categoryGroups, initialAccount, onClose, onSave, busy }) {
  const [account, setAccount] = useState(initialAccount || accounts.find(item => !item.offbudget)?.id || accounts[0]?.id || '');
  const [direction, setDirection] = useState('expense'); const [amount, setAmount] = useState('');
  const [payee, setPayee] = useState(''); const [category, setCategory] = useState(''); const [notes, setNotes] = useState('');
  const [date, setDate] = useState(() => { const now = new Date(); return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10); });
  const [error, setError] = useState(''); const offbudget = accounts.find(item => item.id === account)?.offbudget;
  function submit(e) { e.preventDefault(); try { const cents = parseAmount(amount); if (!account || !date) throw new Error('Válassz számlát és dátumot.'); onSave(account, { amount: direction === 'expense' ? -cents : cents, date, ...(payee.trim() ? { payee_name: payee.trim() } : {}), ...(!offbudget && category ? { category } : {}), ...(notes ? { notes } : {}), cleared: false }); } catch (cause) { setError(cause.message); } }
  return <div className="modal-backdrop" onMouseDown={e => { if (!busy && e.target === e.currentTarget) onClose(); }}><div className="transaction-dialog" role="dialog" aria-modal="true" aria-labelledby="create-title"><header><span>ÚJ TRANZAKCIÓ</span><button className="icon-button" onClick={onClose} disabled={busy} aria-label="Bezárás"><X size={20}/></button></header><h2 className="create-title" id="create-title">Új tétel</h2><form onSubmit={submit}><label htmlFor="new-account">Számla</label><select id="new-account" value={account} onChange={e => setAccount(e.target.value)}>{accounts.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}</select><label htmlFor="new-direction">Típus</label><select id="new-direction" value={direction} onChange={e => setDirection(e.target.value)}><option value="expense">Kiadás</option><option value="income">Bevétel</option></select><label htmlFor="new-amount">Összeg</label><input id="new-amount" inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} placeholder="Például 12 500" required/><label htmlFor="new-date">Dátum</label><input id="new-date" type="date" value={date} onChange={e => setDate(e.target.value)} required/><label htmlFor="new-payee">Partner</label><input id="new-payee" value={payee} onChange={e => setPayee(e.target.value)} placeholder="Partner neve"/>{!offbudget && <><label htmlFor="new-category">Kategória</label><CategoryPicker id="new-category" value={category} onChange={setCategory} categories={categories} groups={categoryGroups} disabled={busy}/></>}<label htmlFor="new-notes">Megjegyzés</label><textarea id="new-notes" rows="2" value={notes} onChange={e => setNotes(e.target.value)}/><small>Átvezetést a meglévő Actual felületen tudsz létrehozni.</small>{error && <div className="form-error" role="alert">{error}</div>}<div className="dialog-actions"><button className="secondary-button" type="button" onClick={onClose} disabled={busy}>Mégse</button><button className="primary-button" disabled={busy}>{busy ? 'Mentés…' : 'Tétel mentése'}</button></div></form></div></div>;
}

function Nav({ icon: Icon, label, active, onClick }) { return <button className={`nav-item ${active ? 'is-active' : ''}`} onClick={onClick} aria-current={active ? 'page' : undefined}><Icon size={18}/><span>{label}</span></button>; }
function MobileNav({ icon: Icon, label, active, onClick }) { return <button className={active ? 'is-active' : ''} onClick={onClick} aria-current={active ? 'page' : undefined}><Icon size={20}/><span>{label}</span></button>; }

function Login({ onConnected, onDemo, restoreError, onRetry }) {
  const [password, setPassword] = useState(''); const [encryption, setEncryption] = useState('');
  const [budgets, setBudgets] = useState(null); const [choice, setChoice] = useState('');
  const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  async function signIn(event) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      const available = await actual.connect(password); setPassword('');
      if (!available.length) { await actual.disconnect(); throw new Error('Nem található megnyitható Actual-költségvetés.'); }
      if (available.length === 1 && !available[0].encryptKeyId) { onConnected(await actual.openBudget(available[0])); return; }
      setBudgets(available); setChoice(available[0].groupId);
    } catch (cause) { setError(budgetConnectionMessage(cause, 'Nem sikerült kapcsolódni az Actualhoz.')); }
    finally { setBusy(false); }
  }
  async function pickBudget(event) {
    event.preventDefault(); setBusy(true); setError('');
    try { onConnected(await actual.openBudget(budgets.find(item => item.groupId === choice), encryption)); setEncryption(''); }
    catch (cause) { setError(budgetConnectionMessage(cause, 'A költségvetést nem sikerült megnyitni.')); }
    finally { setBusy(false); }
  }
  const selected = budgets?.find(item => item.groupId === choice);
  return <div className="login-page"><div className="login-brand"><AppIcon/><strong>mérleg</strong></div><div className="login-grid"><div className="login-intro"><span className="login-kicker"><span/> A SAJÁT PÉNZÜGYEIDHEZ</span><h1>Tisztábban látni<br/><em>jó érzés.</em></h1><p>A számláid és a mindennapi pénzügyeid egy nyugodtabb, átláthatóbb helyen.</p><div className="login-proof"><ShieldCheck size={18}/><span>A saját Actual szerveredhez kapcsolódik</span></div></div><div className="login-card"><div className="login-card-icon"><LockKeyhole size={21}/></div><h2>{budgets ? 'Költségvetés kiválasztása' : 'Üdv újra!'}</h2><p>{budgets ? 'Válaszd ki, melyik költségvetést szeretnéd megnyitni.' : 'Lépj be az Actual szervered jelszavával.'}</p>{restoreError && <div className="session-error" role="alert"><span>{restoreError}</span><button type="button" className="text-button" onClick={onRetry}>Újrapróbálás</button></div>}<form onSubmit={budgets ? pickBudget : signIn}>{budgets ? <><label htmlFor="budget">Költségvetés</label><select id="budget" value={choice} onChange={event => setChoice(event.target.value)}>{budgets.map(item => <option key={item.groupId} value={item.groupId}>{item.name}</option>)}</select>{selected?.encryptKeyId && <><label htmlFor="encryption">Titkosítási jelszó</label><input id="encryption" type="password" value={encryption} onChange={event => setEncryption(event.target.value)} required /></>}</> : <><label htmlFor="password">Actual jelszó</label><input id="password" type="password" value={password} onChange={event => setPassword(event.target.value)} autoComplete="current-password" required placeholder="Add meg a jelszavad"/></>}{error && <div className="form-error" role="alert">{error}</div>}<button className="primary-button login-submit" disabled={busy}>{busy ? 'Kapcsolódás…' : budgets ? 'Megnyitás' : 'Belépés'}</button></form><div className="login-divider"><span/>vagy<span/></div><button className="demo-button" onClick={onDemo} disabled={busy}>Megnézem mintaadatokkal <ChevronRight size={17}/></button><small>A jelszavadat nem mentjük el. A bejelentkezést ezen az eszközön tartjuk meg a kijelentkezésig.</small></div></div></div>;
}

function PageTitle({ eyebrow, title, description, children }) { return <div className="page-title"><div>{eyebrow && <span className="eyebrow">{eyebrow}</span>}<h1>{title}</h1>{description && <p>{description}</p>}</div>{children}</div>; }
function SectionTitle({ title, action, onClick }) { return <div className="section-title"><h2>{title}</h2>{action && <button className="text-button" onClick={onClick}>{action}<ChevronRight size={15}/></button>}</div>; }
function AccountIcon({ offbudget, name = '' }) { return <span className={`account-icon ${offbudget ? 'account-icon--savings' : ''}`} aria-hidden="true">{offbudget ? <PiggyBank size={19}/> : <Landmark size={19}/>}</span>; }
function AccountCard({ account, onClick }) { return <button className="account-card" onClick={onClick}><div className="account-card-top"><AccountIcon offbudget={account.offbudget}/><span className="account-kind">{account.offbudget ? 'MEGTAKARÍTÁS' : 'NAPI PÉNZÜGYEK'}</span><ChevronRight size={17} className="muted-icon"/></div><div className="account-card-body"><span>{account.name}</span><strong>{formatAmount(account.balance)}</strong><small>Aktuális egyenleg az Actualban</small></div></button>; }

function Overview({ data, transactions, indexes, navigate, select }) {
  const featured = data.accounts.filter(a => !a.offbudget).slice(0, 3);
  const showAccounts = featured.length ? featured : data.accounts.slice(0, 3);
  const now = new Intl.DateTimeFormat('hu-HU', { month: 'long', year: 'numeric' }).format(new Date());
  return <><PageTitle eyebrow={now} title="Pénzügyeid, egy helyen." description="Üdv újra! Itt van minden, ami most fontos."/><div className="overview-heading"><SectionTitle title="Számláid" action="Összes számla" onClick={() => navigate('accounts')}/><span className="subtle">{data.accounts.length} aktív számla</span></div><div className="account-grid">{showAccounts.map(account => <AccountCard key={account.id} account={account} onClick={() => navigate('transactions', account.id)}/>)}</div><div className="overview-columns"><section><SectionTitle title="Legutóbbi tranzakciók" action="Összes tétel" onClick={() => navigate('transactions')}/><div className="panel transaction-panel">{transactions.length ? transactions.slice(0, 7).map(tx => <TransactionRow key={tx.id} tx={tx} indexes={indexes} onClick={() => select(tx)}/>) : <Empty text="Még nincsenek tranzakciók."/>}</div></section><section><SectionTitle title="Megtakarítások" action="Számlák" onClick={() => navigate('accounts')}/><div className="panel compact-accounts">{data.accounts.filter(a => a.offbudget).slice(0, 5).map(account => <CompactAccount key={account.id} account={account} onClick={() => navigate('transactions', account.id)}/>)}{!data.accounts.some(a => a.offbudget) && <Empty text="Még nincs megtakarítási számlád."/>}</div><div className="info-note"><ShieldCheck size={17}/><span>Az egyenlegek számlánként láthatók. Különböző devizákat nem összegzünk.</span></div></section></div></>;
}
function CompactAccount({ account, onClick }) { return <button className="compact-account" onClick={onClick}><AccountIcon offbudget={account.offbudget}/><span className="account-copy"><strong>{account.name}</strong><small>{account.offbudget ? 'Kereten kívül' : 'Költségkeretben'}</small></span><strong className="tabular">{formatAmount(account.balance)}</strong><ChevronRight size={16} className="muted-icon"/></button>; }
function Accounts({ data, navigate }) { const groups = [{ label: 'Napi pénzügyek', desc: 'A költségkeretbe bevont számlák', items: data.accounts.filter(a => !a.offbudget) }, { label: 'Megtakarítások és egyéb számlák', desc: 'A költségkereten kívül', items: data.accounts.filter(a => a.offbudget) }]; return <><PageTitle eyebrow="SAJÁT SZÁMLÁK" title="Számlák" description={`${data.accounts.length} aktív számlád egy helyen.`}/>{groups.map(group => group.items.length > 0 && <section className="account-section" key={group.label}><div className="group-heading"><div><h2>{group.label}</h2><p>{group.desc}</p></div><span className="count-badge">{group.items.length}</span></div><div className="account-grid account-grid--all">{group.items.map(account => <AccountCard key={account.id} account={account} onClick={() => navigate('transactions', account.id)}/>)}</div></section>)}</>; }

function TransactionIcon({ tx, payees }) {
  const transfer = Boolean(tx.transfer_id || payees[tx.payee]?.transfer_acct);
  const direction = tx.amount > 0 ? 'in' : tx.amount < 0 ? 'out' : '';
  const Icon = transfer ? ArrowRightLeft : direction === 'in' ? ArrowDownLeft : ArrowUpRight;
  const tone = direction && !transfer ? ` transaction-icon--${direction}` : '';
  return <span className={`transaction-icon${tone}`} aria-hidden="true"><Icon size={18}/></span>;
}

function TransactionAmount({ amount, detail }) {
  const value = formatAmount(amount);
  const direction = value === '—' ? undefined : amount > 0 ? 'in' : amount < 0 ? 'out' : undefined;
  return <strong className={`transaction-amount tabular${detail ? ' dialog-amount' : ''}`} data-direction={direction}>
    {direction === 'in' ? `+${value}` : value}
  </strong>;
}

function TransactionRow({ tx, indexes, onClick, showDate = true }) {
  const category = displayCategoryName(indexes.categories[tx.category]?.name);
  const transfer = Boolean(tx.transfer_id || indexes.payees[tx.payee]?.transfer_acct);
  return <button className="transaction-row" onClick={onClick}>
    <TransactionIcon tx={tx} payees={indexes.payees}/>
    <span className="transaction-copy">
      <strong>{transactionName(tx, indexes.payees)}</strong>
      <small>{transfer ? 'Átvezetés' : category || 'Kategória nélkül'}{indexes.accounts[tx.account]?.name ? ` · ${indexes.accounts[tx.account].name}` : ''}</small>
    </span>
    <span className="transaction-right">
      <TransactionAmount amount={tx.amount}/>
      {showDate && <small>{dateLabel(tx.date)}</small>}
    </span>
    <ChevronRight size={16} className="row-chevron"/>
  </button>;
}

function Transactions({ accounts, account, accountId, onAccount, query, setQuery, rows, indexes, select }) {
  const [limit, setLimit] = useState(100);
  useEffect(() => setLimit(100), [accountId, query]);
  const grouped = rows.slice(0, limit).reduce((groups, item) => { (groups[item.date] ||= []).push(item); return groups; }, {});
  return <><PageTitle eyebrow={account ? 'SZÁMLA' : 'PÉNZMOZGÁSOK'} title={account ? account.name : 'Tranzakciók'} description={account ? 'A számládhoz tartozó tételek.' : 'Az összes számlád pénzmozgásai.'}>{account && <div className="account-balance"><span>Egyenleg</span><strong>{formatAmount(account.balance)}</strong></div>}</PageTitle><div className="transaction-toolbar"><div className="search-wrap"><Search size={19}/><input aria-label="Tranzakciók keresése" placeholder="Keresés a tranzakciók között" value={query} onChange={e => setQuery(e.target.value)}/>{query && <button aria-label="Keresés törlése" onClick={() => setQuery('')}><X size={16}/></button>}</div><div className="select-wrap"><ListFilter size={17}/><select aria-label="Számla kiválasztása" value={accountId} onChange={e => onAccount(e.target.value)}><option value="all">Minden számla</option>{accounts.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select><ChevronDown size={16}/></div></div><div className="results-line"><span>{rows.length} tétel</span><span>Legújabb elöl</span></div>{rows.length ? Object.entries(grouped).map(([date, items]) => <section key={date} className="date-group"><h2>{dateLabel(date, { year: 'numeric', month: 'long', day: 'numeric' })}</h2><div className="panel transaction-panel">{items.map(tx => <TransactionRow key={tx.id} tx={tx} indexes={indexes} onClick={() => select(tx)} showDate={false}/>)}</div></section>) : <div className="panel"><Empty text={query ? 'Nincs találat erre a keresésre.' : 'Nincsenek megjeleníthető tranzakciók.'}/></div>}{limit < rows.length && <button className="secondary-button load-more" onClick={() => setLimit(value => value + 100)}>További tételek megjelenítése</button>}</>;
}
function Empty({ text }) { return <div className="empty"><p>{text}</p></div>; }

function TransactionDialog({ transaction, transactions, indexes, categories, categoryGroups, onClose, onSave, onLink, onCreateTransfer, linkError, busy }) {
  const [notes, setNotes] = useState(transaction.notes || '');
  const [category, setCategory] = useState(transaction.category || '');
  const payee = indexes.payees[transaction.payee];
  const isTransfer = Boolean(transaction.transfer_id || payee?.transfer_acct);
  const categoryLocked = isTransfer || transaction.is_parent || transaction.reconciled;
  function submit(e) { e.preventDefault(); const changes = {}; if (notes !== (transaction.notes || '')) changes.notes = notes; if (!categoryLocked && category !== (transaction.category || '')) changes.category = category || null; if (!Object.keys(changes).length) { onClose(); return; } onSave(transaction, changes); }
  return <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}><div className="transaction-dialog" role="dialog" aria-modal="true" aria-labelledby="transaction-title"><header><span>TRANZAKCIÓ</span><button className="icon-button" onClick={onClose} disabled={busy} aria-label="Bezárás"><X size={20}/></button></header><div className="dialog-title"><TransactionIcon tx={transaction} payees={indexes.payees}/><div><h2 id="transaction-title">{transactionName(transaction, indexes.payees)}</h2><p>{dateLabel(transaction.date, { year: 'numeric', month: 'long', day: 'numeric' })}</p></div></div><TransactionAmount amount={transaction.amount} detail/><div className="dialog-meta"><span>Számla</span><strong>{indexes.accounts[transaction.account]?.name || '—'}</strong></div>{!isTransfer && !transaction.is_parent && !transaction.is_child && !transaction.reconciled && !transaction.starting_balance_flag && <TransferPicker transaction={transaction} transactions={transactions} indexes={indexes} categories={categories} categoryGroups={categoryGroups} onLink={onLink} onCreate={onCreateTransfer} busy={busy} error={linkError}/>}<form onSubmit={submit}><label htmlFor="category">Kategória</label><CategoryPicker id="category" value={category} onChange={setCategory} categories={categories} groups={categoryGroups} disabled={categoryLocked || busy}/>{categoryLocked && <small>Az átvezetés, bontott vagy egyeztetett tétel kategóriája az Actualban kezelhető.</small>}<label htmlFor="notes">Megjegyzés</label><textarea id="notes" rows="3" value={notes} onChange={e => setNotes(e.target.value)} disabled={busy} placeholder="Megjegyzés hozzáadása"/><div className="dialog-actions"><button className="secondary-button" type="button" onClick={onClose} disabled={busy}>Mégse</button><button className="primary-button" disabled={busy}>{busy ? 'Mentés…' : 'Módosítások mentése'}</button></div></form></div></div>;
}

createRoot(document.getElementById('root')).render(<App/>);
