export function demoData() {
  const today = new Date();
  const day = offset => new Date(today.getTime() - offset * 86400000).toISOString().slice(0, 10);
  return {
    accounts: [
      { id: 'a', name: 'Minta folyószámla', offbudget: false, balance: 94000000 },
      { id: 'b', name: 'Minta hitelkártya', offbudget: false, balance: -11845000 },
      { id: 'c', name: 'Minta megtakarítás', offbudget: true, balance: 210000000 },
      { id: 'd', name: 'Minta befektetés', offbudget: true, balance: 184000000 },
    ],
    categories: [
      { id: 'food', name: 'Élelmiszer', group_id: 'daily', is_income: false }, { id: 'home', name: 'Otthon', group_id: 'daily', is_income: false },
      { id: 'income', name: 'Bevétel', group_id: 'income-group', is_income: true }, { id: 'transport', name: 'Közlekedés', group_id: 'daily', is_income: false },
    ],
    categoryGroups: [{id:'daily',name:'Mindennapi kiadások'}, {id:'income-group',name:'Bevételek',is_income:true}],
    payees: [
      { id: 'p1', name: 'Élelmiszerbolt' }, { id: 'p2', name: 'Jóváírás' },
      { id: 'p3', name: 'Bútorbolt' }, { id: 'p4', name: 'Benzinkút' },
      { id: 'p5', name: 'Minta megtakarítás', transfer_acct: 'c' },
    ],
    transactions: [
      { id: 't1', account: 'a', payee: 'p1', category: 'food', date: day(0), amount: -1845000, notes: 'Heti bevásárlás', cleared: true },
      { id: 't2', account: 'a', payee: 'p2', category: 'income', date: day(1), amount: 24500000, notes: 'Havi jóváírás', cleared: true },
      { id: 't3', account: 'b', payee: 'p3', category: 'home', date: day(2), amount: -3499000, notes: '', cleared: true },
      { id: 't4', account: 'a', payee: 'p4', category: 'transport', date: day(3), amount: -1680000, notes: '', cleared: true },
      { id: 't5', account: 'a', payee: 'p5', date: day(4), amount: -5000000, notes: 'Megtakarítás', cleared: true },
      { id: 't6', account: 'b', payee: 'p2', date: day(1), amount: 1845000, notes: 'Párosítható mintatétel', cleared: true },
    ],
  };
}
