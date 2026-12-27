import test from 'node:test';
import assert from 'node:assert/strict';
import {categoryGroupsForPicker,normalizeCategorySearch} from '../src/category-picker.js';
const groups=[{id:'food',name:'Étel és ital'},{id:'transport',name:'Közlekedés'},{id:'secret',name:'Rejtett',hidden:true}];
const categories=[{id:'grocery',name:'Élelmiszer-vásárlás',group_id:'food'},{id:'restaurant',name:'Éttermek',group_id:'food'},{id:'fuel',name:'Üzemanyag',group_id:'transport'},{id:'hidden',name:'Rejtett kategória',group_id:'food',hidden:true},{id:'hiddengroup',name:'Rejtett csoport tartalma',group_id:'secret'},{id:'orphan',name:'Egyéb',group_id:'missing'}];
test('groups preserve the original order and never expose hidden categories or groups',()=>{
 const result=categoryGroupsForPicker(categories,groups);
 assert.deepEqual(result.map(x=>x.name),['Étel és ital','Közlekedés','Egyéb kategóriák']);
 assert.deepEqual(result.flatMap(x=>x.categories.map(c=>c.id)),['grocery','restaurant','fuel','orphan']);
});
test('search ignores accents and matches either category or group',()=>{
 assert.equal(normalizeCategorySearch(' ÜZEMANYAG '),'uzemanyag');
 assert.deepEqual(categoryGroupsForPicker(categories,groups,'uzem').flatMap(g=>g.categories.map(c=>c.id)),['fuel']);
 assert.deepEqual(categoryGroupsForPicker(categories,groups,'etel').flatMap(g=>g.categories.map(c=>c.id)),['grocery','restaurant']);
 assert.deepEqual(categoryGroupsForPicker(categories,groups,'nincs'),[]);
});
test('a filtered list for transfer or other restricted choices cannot show categories outside that list',()=>{
 const onlyFuel=categories.filter(c=>c.id==='fuel');
 assert.deepEqual(categoryGroupsForPicker(onlyFuel,groups).flatMap(g=>g.categories.map(c=>c.id)),['fuel']);
});
