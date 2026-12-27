import React, { useState } from 'react';
import { ArrowRightLeft } from 'lucide-react';
import CategoryPicker from './CategoryPicker.jsx';
import { dateLabel, formatAmount, transactionName, transferCandidates } from './model';
import { similarOpposite } from './transfer-create';

export default function TransferPicker({ transaction, transactions, indexes, categories, categoryGroups, busy, error, onLink, onCreate }) {
  const [open, setOpen] = useState(false);
  const [targetId, setTargetId] = useState('');
  const [candidateId, setCandidateId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const source = indexes.accounts[transaction.account];
  const target = indexes.accounts[targetId];
  const availableAccounts = Object.values(indexes.accounts).filter(a => a.id !== transaction.account && !a.closed);
  const candidates = target ? transferCandidates(transaction, transactions, indexes, targetId) : [];
  const near = target ? similarOpposite(transaction, transactions, targetId, indexes.payees) : [];
  const candidate = candidates.find(item => item.id === candidateId);
  const crossBudget = target && source && target.offbudget !== source.offbudget;
  const budgetAmount = source?.offbudget ? -transaction.amount : transaction.amount;
  const choices = categories.filter(category => !category.hidden && Boolean(category.is_income) === (budgetAmount > 0));
  function chooseTarget(e) { setTargetId(e.target.value); setCandidateId(''); setCategoryId(''); }
  return <div className="transfer-link"><button type="button" className="secondary-button transfer-toggle" disabled={busy} onClick={() => setOpen(!open)}><ArrowRightLeft size={17}/> {open ? 'Párosítás bezárása' : 'Összekapcsolás átvezetésként'}</button>{open && <div className="transfer-options"><p>Válaszd ki a másik számlát. Ellenőrizd, hogy a két számla devizája azonos.</p><label htmlFor="transfer-account">Másik számla</label><select id="transfer-account" value={targetId} onChange={chooseTarget} disabled={busy}><option value="">Válassz számlát</option>{availableAccounts.map(account => <option value={account.id} key={account.id}>{account.name}</option>)}</select>{target && <>{crossBudget && <><label htmlFor="transfer-category">Költségkeret-kategória</label><CategoryPicker id="transfer-category" value={categoryId} onChange={setCategoryId} categories={choices} groups={categoryGroups} disabled={busy} placeholder="Válassz kategóriát"/></>}{candidates.length > 0 && <><label htmlFor="transfer-candidate">Meglévő ellenoldali tétel</label><select id="transfer-candidate" value={candidateId} onChange={e => setCandidateId(e.target.value)} disabled={busy}><option value="">Válassz tételt</option>{candidates.map(item => <option key={item.id} value={item.id}>{dateLabel(item.date, { year:'numeric', month:'short', day:'numeric' })} · {transactionName(item, indexes.payees)} · {formatAmount(item.amount)}</option>)}</select><small>A megjegyzéseket egyesítjük; az átvezetés kategóriáit a számlák típusa alapján kezeljük.</small><button type="button" className="primary-button" disabled={!candidate || busy || (crossBudget && !categoryId)} onClick={() => onLink(transaction, candidate, categoryId)}>Meglévő tételek összekapcsolása</button></>}{near.length ? <small>Van hasonló, közeli dátumú tétel ezen a számlán, ezért itt nem kínálunk új ellenoldalt.</small> : <div className="transfer-create"><strong>Hiányzik az ellenoldal?</strong><small>Új, {formatAmount(-transaction.amount)} összegű tétel jön létre ezen a számlán, az eredeti tétel dátumával.</small><button type="button" className="secondary-button" disabled={busy || (crossBudget && !categoryId)} onClick={() => onCreate(transaction, targetId, categoryId)}>Ellenoldali tétel létrehozása</button></div>}<small>Az itt még nem mentett módosítások nem kerülnek mentésre.</small></>}{error && <div className="form-error" role="alert">{error}</div>}</div>}</div>;
}
