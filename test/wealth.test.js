import test from 'node:test';
import assert from 'node:assert/strict';
import { accountPolicy, summarizeWealth } from '../src/wealth.js';

const ids = { bank:'bank', card:'card', health:'fund', claim:'claim', invest:'investment', portfolio:'portfolio' };
const { createWealthRows } = accountPolicy({
  huf: [ids.bank, ids.card, ids.health, ids.claim],
  portfolios: { [ids.invest]: ids.portfolio },
  health: [ids.health, ids.claim],
});
const accounts=[{id:ids.bank,balance:10000000},{id:ids.card,balance:-2500000},{id:ids.health,balance:-2000000},{id:ids.claim,balance:5000000},{id:ids.invest,balance:30000000}];
const portfolio=[{id:ids.portfolio,snapshot:'2026-12-03',holdings:[{quantity:1,marketValue:{base:375000},asOfDate:'2026-12-04'}]}];
test('market value replaces Actual investment balance and paired health balances net together',()=>{
 const rows=createWealthRows(accounts,portfolio); const total=summarizeWealth(rows);
 assert.equal(rows.find(r=>r.id===ids.invest).value,375000);
 assert.equal(rows.find(r=>r.id===ids.health).selected,true);
 assert.equal(rows.find(r=>r.id===ids.claim).selected,true);
 assert.equal(total.positive,525000);assert.equal(total.negative,-45000);assert.equal(total.net,480000);assert.equal(total.missing,0);
 const excluded=createWealthRows(accounts,portfolio,{[ids.health]:false});assert.equal(summarizeWealth(excluded).net,450000);assert.equal(excluded.find(r=>r.id===ids.claim).selected,false);
});
test('unavailable investments and unidentified currencies cannot quietly appear in complete total',()=>{
 const rows=createWealthRows([...accounts,{id:'unknown',balance:12300}],[]);
 assert.equal(rows.find(r=>r.id===ids.invest).value,null);assert.equal(rows.find(r=>r.id==='unknown').value,null);
 assert.equal(summarizeWealth(rows).missing,2);
});
test('missing quotes and missing snapshot refuse incomplete valuation rather than count zero',()=>{
 for(const incomplete of [{...portfolio[0],snapshot:null},{...portfolio[0],holdings:[{quantity:1,marketValue:{base:null}}]},{...portfolio[0],holdings:[]}]) {
  const row=createWealthRows([accounts[4]],[incomplete])[0];assert.equal(row.value,null);assert.equal(summarizeWealth([row]).missing,1);
 }
});
test('user selection excludes values and removes missing values from selected subtotal',()=>{
 const rows=createWealthRows(accounts,[],{[ids.invest]:false});let total=summarizeWealth(rows);
 assert.equal(total.missing,0);assert.equal(total.net,105000);assert.equal(total.selected,4);
});
