const test=require('node:test'),a=require('node:assert/strict');
const {parse,equal,byShares,balances,debts,ledger}=require('../money.js');
const sum=o=>Object.values(o).reduce((x,y)=>x+y,0);
test('parse reads amounts into whole paise',()=>{
  a.equal(parse('1,200.50'),120050);a.equal(parse('0.1'),10);a.equal(parse('₹ 99'),9900);a.equal(parse('19.99'),1999);
  for(const bad of['','abc','-5','1.234','1e5','.',null])a.equal(parse(bad),null,String(bad));
});
test('equal split keeps every paisa',()=>{
  a.deepEqual(equal(10000,['a','b','c']),{a:3334,b:3333,c:3333});
  a.deepEqual(equal(1,['a','b']),{a:1,b:0});a.deepEqual(equal(100,[]),{});
});
test('shares split is proportional and exact',()=>{
  a.deepEqual(byShares(30000,{a:2,b:1}),{a:20000,b:10000});
  a.equal(sum(byShares(10001,{a:1,b:1,c:1.5})),10001);a.deepEqual(byShares(100,{a:0}),{});
});
const E=(payer,amount,parts,kind='expense')=>({kind,payer,amount,parts});
test('balances and payments',()=>{
  const x=[E('a',900,{a:300,b:300,c:300}),E('b',300,{a:300},'payment')];
  a.deepEqual(balances(['a','b','c'],x),{a:300,b:0,c:-300});
});
test('malformed entries are ignored',()=>{
  a.deepEqual(balances(['a','b'],[E('a',900,{a:1}),E('a',-5,{b:-5}),E('a','9',{b:9}),{}]),{a:0,b:0});
});
const pay=(from,to,n)=>E(from,n,{[to]:n},'payment');
const list=x=>debts(x).map(d=>`${d.from}>${d.to} ${d.amount}`).sort();
test('people pay back whoever paid for them',()=>{
  const x=[E('dhandapani',7400,equal(7400,['dhandapani','ashok','kali','logesh','chandran'])),
    E('nagarajan',11000,equal(11000,['dhandapani','ashok','kali','logesh','karthick','nagarajan','chandran']))];
  a.deepEqual(debts(x).filter(d=>d.from==='karthick'),[{from:'karthick',to:'nagarajan',amount:1571}]);
  a.deepEqual(debts(x).filter(d=>d.from==='ashok').map(d=>[d.to,d.amount]).sort(),[['dhandapani',1480],['nagarajan',1572]]);
  a.equal(debts(x).length,10);
});
test('two people who owe each other pay the difference',()=>{
  a.deepEqual(list([E('a',100,{b:100}),E('b',30,{a:30})]),['b>a 70']);
  a.deepEqual(list([E('a',20,{b:20}),pay('b','a',40)]),['a>b 20']);
  a.deepEqual(list([E('a',20,{b:20}),pay('b','a',20)]),[]);
});
test('money going round in a circle is left out',()=>{
  a.deepEqual(list([E('a',50,{b:50}),E('b',50,{c:50}),E('c',70,{a:70})]),['a>c 20']);
});
test('the payments always clear every balance',()=>{
  for(let r=0;r<500;r++){
    const ids=[...'abcdefg'].slice(0,2+r%6),x=[],pick=()=>ids[Math.floor(Math.random()*ids.length)];
    for(let i=0;i<12;i++){const amt=1+Math.floor(Math.random()*1e6),p=pick(),q=pick();x.push(i%4===3&&p!==q?pay(p,q,amt):E(p,amt,equal(amt,[...new Set([...ids.filter(()=>Math.random()>.4),ids[0]])])))}
    const d=debts(x),after=x.concat(d.map(q=>pay(q.from,q.to,q.amount)));
    a.ok(d.every(q=>q.amount>0&&q.from!==q.to));
    a.ok(Object.values(balances(ids,after)).every(v=>v===0));a.deepEqual(debts(after),[]);
  }
});
test('report keeps both directions and their difference',()=>{
  const x=[E('d',7400,equal(7400,['d','a','k','l','c'])),E('a',3500,equal(3500,['d','a','k','l','t','n','c']))];
  let l=ledger(x);a.deepEqual([l.owed('a','d'),l.owed('d','a'),l.net('a','d'),l.net('d','a')],[1480,500,980,-980]);
  l=ledger([...x,pay('a','d',500)]);a.deepEqual([l.owed('a','d'),l.owed('d','a'),l.net('a','d')],[980,500,480]);
  l=ledger([...x,pay('a','d',980)]);a.deepEqual([l.owed('a','d'),l.owed('d','a'),l.net('a','d')],[0,0,0]);
  l=ledger([...x,pay('a','d',2000)]);a.deepEqual([l.owed('a','d'),l.owed('d','a'),l.net('a','d')],[0,1020,-1020]);
});
test('report always agrees with the balances',()=>{
  for(let r=0;r<300;r++){
    const ids=[...'abcdef'].slice(0,2+r%5),x=[],pick=()=>ids[Math.floor(Math.random()*ids.length)];
    for(let i=0;i<10;i++){const n=1+Math.floor(Math.random()*1e5),p=pick(),q=pick();x.push(i%3===2&&p!==q?pay(p,q,n):E(p,n,equal(n,ids)))}
    const l=ledger(x),b=balances(ids,x);
    for(const i of ids){a.equal(ids.reduce((s,j)=>s+(i===j?0:l.net(j,i)),0),b[i]);for(const j of ids)if(i!==j){a.ok(l.owed(i,j)>=0);a.equal(l.owed(i,j)-l.owed(j,i),l.net(i,j))}}
  }
});
