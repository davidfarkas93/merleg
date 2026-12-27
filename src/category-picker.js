import { displayCategoryName } from './model.js';
export const normalizeCategorySearch = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('hu').trim();
export function categoryGroupsForPicker(categories,groups,query='') {
 const term=normalizeCategorySearch(query), visible=categories.filter(c=>!c.hidden), byGroup=new Map();
 for(const c of visible){const key=c.group_id||'__ungrouped__';if(!byGroup.has(key))byGroup.set(key,[]);byGroup.get(key).push(c)}
 const result=[];
 for(const group of groups||[]){
  const items=byGroup.get(group.id)||[];byGroup.delete(group.id);if(group.hidden)continue;
  const groupMatch=term&&normalizeCategorySearch(group.name).includes(term);
  const shown=term&&!groupMatch?items.filter(c=>normalizeCategorySearch(displayCategoryName(c.name)).includes(term)):items;
  if(shown.length)result.push({id:group.id,name:group.name,categories:shown});
 }
 const left=[...byGroup.values()].flat();const match=term?left.filter(c=>normalizeCategorySearch(displayCategoryName(c.name)).includes(term)):left;
 if(match.length)result.push({id:'__ungrouped__',name:'Egyéb kategóriák',categories:match});
 return result;
}
