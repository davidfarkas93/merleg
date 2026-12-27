import test from 'node:test';
import assert from 'node:assert/strict';
import { budgetGroups, budgetMonth, formatEditableAmount, parseBudgetAmount, shiftBudgetMonth } from '../src/budget.js';
test('budget amounts parse zero, negatives and exact fractional amounts without floating point loss',()=>{
 assert.equal(parseBudgetAmount('1 234,50'),123450);assert.equal(parseBudgetAmount('-50,05'),-5005);assert.equal(parseBudgetAmount('0'),0);
 for(const x of ['','1,234','1.000,00','--1','1e3','1abc'])assert.throws(()=>parseBudgetAmount(x));
 assert.equal(formatEditableAmount(-5005),'-50,05');assert.equal(formatEditableAmount(123400),'1234');
});
test('month navigation handles year boundaries',()=>{
 assert.equal(shiftBudgetMonth('2026-01',-1),'2025-12');assert.equal(shiftBudgetMonth('2026-12',1),'2027-01');assert.throws(()=>shiftBudgetMonth('2026-13',1));
 assert.equal(budgetMonth(new Date(2026,0,1,12)),'2026-01');
});
test('category view omits income and hidden entries and can show unused categories',()=>{
 const m={categoryGroups:[{id:'g',categories:[{id:'spent',spent:-1,budgeted:0,balance:-1},{id:'empty',spent:0,budgeted:0,balance:0},{id:'hidden',hidden:true,spent:-3}]},{id:'income',is_income:true,categories:[{id:'incomeCat',spent:1}]}]};
 assert.deepEqual(budgetGroups(m).flatMap(x=>x.categories.map(c=>c.id)),['spent']);assert.deepEqual(budgetGroups(m,true).flatMap(x=>x.categories.map(c=>c.id)),['spent','empty']);
});
