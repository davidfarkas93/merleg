import test from 'node:test';
import assert from 'node:assert/strict';
import { buildReport, reportMonths } from '../src/reports.js';

const indexes = { categories: { food: { name: 'Élelmiszer' }, transfer: { name: 'Párosítatlan átvezetés' } }, payees: { transfer: { transfer_acct: 'other' } } };
test('reports sum only the selected account and period, including split lines without double counting', () => {
  const rows = [
    { id: 'one', account: 'a', date: '2026-11-24', amount: -20000, category: 'food' },
    { id: 'income', account: 'a', date: '2026-12-01', amount: 100000 },
    { id: 'split', account: 'a', date: '2026-12-02', amount: -50000, is_parent: true, subtransactions: [{ amount: -30000, category: 'food' }, { amount: -20000 }] },
    { id: 'transfer', account: 'a', date: '2026-12-02', amount: -70000, payee: 'transfer' },
    { id: 'unpaired-transfer', account: 'a', date: '2026-12-02', amount: 50000, category: 'transfer' },
    { id: 'opening', account: 'a', date: '2026-12-02', amount: 40000, starting_balance_flag: true },
    { id: 'other', account: 'b', date: '2026-12-02', amount: -60000 },
    { id: 'future', account: 'a', date: '2026-12-05', amount: -80000 },
    { id: 'old', account: 'a', date: '2026-09-01', amount: -90000 },
  ];
  const result = buildReport(rows, 'a', indexes, 3, new Date(2026, 11, 4));
  assert.equal(result.income, 100000);
  assert.equal(result.expense, 70000);
  assert.equal(result.net, 30000);
  assert.deepEqual(result.months.map(m => [m.key, m.income, m.expense]), [['2026-10', 0, 0], ['2026-11', 0, 20000], ['2026-12', 100000, 50000]]);
  assert.deepEqual(result.categories.map(c => [c.id, c.amount]), [['food', 50000], ['__uncategorized__', 20000]]);
});

test('month range crosses year boundary in chronological order', () => {
  assert.deepEqual(reportMonths(3, new Date(2026, 0, 10)).map(m => m.key), ['2025-11', '2025-12', '2026-01']);
});

test('previous comparison uses the same number of calendar days across a year and leap day', async () => {
 const {previousRange,validateRange}=await import('../src/reports.js');
 assert.deepEqual(previousRange('2024-02-28','2024-03-01'),{start:'2024-02-25',end:'2024-02-27'});
 assert.deepEqual(previousRange('2026-01-01','2026-01-05'),{start:'2025-12-27',end:'2025-12-31'});
 assert.ok(validateRange('2024-02-30','2024-03-01'));assert.ok(validateRange('2026-02-01','2026-01-01'));
});
test('selected account boundary includes only identified external transfers and does not double count internal transfers',async()=>{
 const {buildDetailedReport}=await import('../src/reports.js');
 const ix={categories:indexes.categories,payees:{...indexes.payees,toB:{transfer_acct:'b'},toC:{transfer_acct:'c'},toA:{transfer_acct:'a'}}};
 const tx=[{id:'ab',account:'a',date:'2026-12-01',amount:-10000,payee:'toB',transfer_id:'ba'},
 {id:'ba',account:'b',date:'2026-12-01',amount:10000,payee:'toA',transfer_id:'ab'},
 {id:'ac',account:'a',date:'2026-12-02',amount:-20000,payee:'toC',transfer_id:'ca'},
 {id:'unknown',account:'a',date:'2026-12-02',amount:-30000,category:'transfer'},
 {id:'bill',account:'a',date:'2026-12-03',amount:-40000,category:'food',payee_name:'Shop'},
 {id:'income',account:'b',date:'2026-12-03',amount:80000}];
 const report=buildDetailedReport(tx,['a','b'],ix,'2026-12-01','2026-12-03',{transfers:'external'});
 assert.equal(report.expense,60000);assert.equal(report.income,80000);assert.equal(report.rows.length,3);assert.equal(report.payees.find(p=>p.name==='Shop').amount,40000);
 const excluded=buildDetailedReport(tx,['a','b'],ix,'2026-12-01','2026-12-03');assert.equal(excluded.expense,40000);
 const food=buildDetailedReport(tx,['a','b'],ix,'2026-12-01','2026-12-03',{category:'food'});assert.equal(food.expense,40000);assert.equal(food.income,0);
});

test('ledger history includes opening balances and internal transfers once, with the last month clipped to end date',async()=>{
 const {buildBalanceHistory}=await import('../src/reports.js');
 const tx=[{account:'a',date:'2026-09-01',amount:100000,starting_balance_flag:true},
 {account:'a',date:'2026-10-10',amount:-10000},{account:'a',date:'2026-11-02',amount:-20000,transfer_id:'z'},
 {account:'b',date:'2026-11-02',amount:20000,transfer_id:'x'},{account:'a',date:'2026-11-03',amount:-10000,is_parent:true},
 {account:'a',date:'2026-11-03',amount:-10000,is_child:true},{account:'a',date:'2026-11-18',amount:5000},
 {account:'a',date:'2026-11-30',amount:9000}];
 const rows=buildBalanceHistory(tx,['a','b'],'2026-10-12','2026-11-20');
 assert.deepEqual(rows.map(x=>[x.date,x.balance]),[['2026-10-31',90000],['2026-11-20',85000]]);
});


test('renamed historical unpaired transfer category remains excluded from income and expenses', async()=>{
 const {buildDetailedReport}=await import('../src/reports.js');const ix={categories:{x:{name:'Ellenőrzendő átvezetés'}},payees:{}};
 const report=buildDetailedReport([{id:'a',account:'a',date:'2026-12-01',amount:-10000,category:'x'}],['a'],ix,'2026-12-01','2026-12-31');assert.equal(report.expense,0);assert.equal(report.rows.length,0);
});
