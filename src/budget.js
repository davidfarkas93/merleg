export function budgetMonth(value=new Date()) { return `${value.getFullYear()}-${String(value.getMonth()+1).padStart(2,'0')}`; }
export function shiftBudgetMonth(month,offset) {
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new Error('Érvénytelen hónap.');
  const [y,m]=month.split('-').map(Number),d=new Date(y,m-1+offset,1,12);
  return budgetMonth(d);
}
export function parseBudgetAmount(input) {
 const value=String(input).trim().replace(/[\s\u00a0\u202f]/g,'');
 if(!/^-?\d{1,12}([.,]\d{1,2})?$/.test(value)) throw new Error('Adj meg egy összeget, legfeljebb két tizedesjeggyel.');
 const sign=value.startsWith('-')?-1:1,[whole,fraction='']=value.replace(/^-/, '').replace(',','.').split('.');
 const amount=sign*(Number(whole)*100+Number(fraction.padEnd(2,'0')));
 if(!Number.isSafeInteger(amount))throw new Error('Az összeg túl nagy.');
 return amount;
}
export function formatEditableAmount(amount) {
 if(!Number.isSafeInteger(amount))return '0';
 const sign=amount<0?'-':'',value=Math.abs(amount),whole=Math.floor(value/100),fraction=value%100;
 return sign+whole+(fraction?','+String(fraction).padStart(2,'0'):'');
}
export function budgetGroups(month,showAll=false) {
 return (month?.categoryGroups||[]).filter(g=>!g.is_income&&!g.hidden).map(group=>({...group,categories:(group.categories||[]).filter(c=>!c.hidden&&(showAll||c.budgeted||c.spent||c.balance))})).filter(group=>group.categories.length);
}
