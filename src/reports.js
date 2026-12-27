const DAY = 86400000;
const ymd = date => `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
const parseDay = value => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return NaN;
  const time=Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0,10) === value ? time : NaN;
};
export const todayISO = (today=new Date()) => ymd(today);
export function rangeForMonths(count, today=new Date()) {
  const start = new Date(today.getFullYear(),today.getMonth()-count+1,1,12);
  return {start:ymd(start),end:ymd(today)};
}
export function validateRange(start,end) {
  const a=parseDay(start),b=parseDay(end);
  if (!Number.isFinite(a)||!Number.isFinite(b)) return 'Adj meg érvényes kezdő- és záródátumot.';
  if (a>b) return 'A kezdőnap nem lehet később a zárónapnál.';
  if ((b-a)/DAY > 366*10) return 'Legfeljebb 10 éves időszak választható.';
  return '';
}
export function previousRange(start,end) {
  if (validateRange(start,end)) return null;
  const a=parseDay(start),b=parseDay(end),days=Math.round((b-a)/DAY)+1;
  return {start:new Date(a-days*DAY).toISOString().slice(0,10),end:new Date(a-DAY).toISOString().slice(0,10)};
}
export function monthsBetween(start,end) {
  if (validateRange(start,end)) return [];
  const [sy,sm]=start.split('-').map(Number),[ey,em]=end.split('-').map(Number);
  const months=[];
  for(let n=sy*12+sm-1;n<=ey*12+em-1;n++){
    const year=Math.floor(n/12),month=n%12;
    const date=new Date(year,month,1,12),key=`${year}-${String(month+1).padStart(2,'0')}`;
    months.push({key,label:new Intl.DateTimeFormat('hu-HU',{month:'short',...(ey!==sy?{year:'2-digit'}:{})}).format(date),income:0,expense:0});
  }
  return months;
}
export function reportMonths(count,today=new Date()) { const r=rangeForMonths(count,today);return monthsBetween(r.start,r.end); }

export function buildDetailedReport(transactions, accountIds, indexes, start, end, { transfers='exclude', category='all' } = {}) {
  if (validateRange(start,end)) return {months:[],income:0,expense:0,net:0,categories:[],payees:[],rows:[],daily:[]};
  const selected=new Set(accountIds), months=monthsBetween(start,end), byMonth=new Map(months.map(m=>[m.key,m])), byId=new Map(transactions.map(t=>[t.id,t]));
  const groups=new Map(),partners=new Map(),days=new Map(),rows=[];
  const excludedCategory = item => /^((?:párosítatlan|ellenőrzendő) átvezetés|wallet\s*[–-]\s*transfer)$/i.test(indexes.categories[item.category]?.name || '');
  function isTransfer(t,part){return Boolean(part.transfer_id || indexes.payees[part.payee]?.transfer_acct || t.transfer_id || indexes.payees[t.payee]?.transfer_acct || excludedCategory(part) || excludedCategory(t));}
  function outside(t,part) {
    const to=indexes.payees[part.payee]?.transfer_acct || indexes.payees[t.payee]?.transfer_acct || byId.get(part.transfer_id || t.transfer_id)?.account;
    return Boolean(to && !selected.has(to));
  }
  for(const t of transactions) {
    if (!selected.has(t.account)||t.is_child||t.starting_balance_flag||typeof t.date!=='string'||t.date<start||t.date>end) continue;
    const parts=t.is_parent&&t.subtransactions?.length?t.subtransactions:[t];
    for(const part of parts){
      if(!Number.isSafeInteger(part.amount)||part.amount===0) continue;
      if(isTransfer(t,part) && (transfers!=='external' || !outside(t,part))) continue;
      const cat=part.category||'__uncategorized__';if(category!=='all'&&category!==cat)continue;
      const amount=part.amount,month=byMonth.get(t.date.slice(0,7)); if(!month)continue;
      const daily=days.get(t.date)||{date:t.date,income:0,expense:0};
      if(amount>0){month.income+=amount;daily.income+=amount;} else {
        month.expense-=amount;daily.expense-=amount;
        const group=groups.get(cat)||{id:cat,name:indexes.categories[cat]?.name||'Kategória nélkül',amount:0,count:0};group.amount-=amount;group.count++;groups.set(cat,group);
        const payeeId=part.payee||t.payee, payeeName=indexes.payees[payeeId]?.name||part.payee_name||t.payee_name||t.imported_payee||'Névtelen tétel';
        const key=payeeId||payeeName;const partner=partners.get(key)||{id:key,name:payeeName,amount:0,count:0};partner.amount-=amount;partner.count++;partners.set(key,partner);
      }
      days.set(t.date,daily);rows.push({transaction:t,category:cat,amount,payeeId:part.payee||t.payee||null,payeeName:indexes.payees[part.payee||t.payee]?.name||part.payee_name||t.payee_name||t.imported_payee||'Névtelen tétel'});
    }
  }
  const income=months.reduce((s,m)=>s+m.income,0),expense=months.reduce((s,m)=>s+m.expense,0);
  return {months,income,expense,net:income-expense,categories:[...groups.values()].sort((a,b)=>b.amount-a.amount),payees:[...partners.values()].sort((a,b)=>b.amount-a.amount),rows,daily:[...days.values()].sort((a,b)=>a.date.localeCompare(b.date))};
}
export function buildReport(transactions,accountId,indexes,count=6,today=new Date()) {
  const r=rangeForMonths(count,today);return buildDetailedReport(transactions,[accountId],indexes,r.start,r.end);
}

// Ledger history counts parent transactions once, including opening balances and
// transfers. It deliberately does not pretend to contain investment valuations.
export function buildBalanceHistory(transactions,accountIds,start,end){
  const months=monthsBetween(start,end);if(!months.length)return [];
  const selected=new Set(accountIds);
  const rows=transactions.filter(t=>selected.has(t.account)&&!t.is_child&&typeof t.date==='string'&&t.date<=end&&Number.isSafeInteger(t.amount)).sort((a,b)=>a.date.localeCompare(b.date));
  let cursor=0,balance=0;
  return months.map(month=>{
    const [y,m]=month.key.split('-').map(Number);
    const last=new Date(Date.UTC(y,m,0)).toISOString().slice(0,10),cutoff=last<end?last:end;
    while(cursor<rows.length&&rows[cursor].date<=cutoff){balance+=rows[cursor].amount;cursor++;}
    return {...month,date:cutoff,balance};
  });
}
