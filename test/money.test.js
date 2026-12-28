const test=require('node:test'),a=require('node:assert/strict');
const {parse,equal,byShares,balances,settle}=require('../money.js');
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
test('settling up always clears every debt in under n payments',()=>{
  for(let r=0;r<500;r++){
    const ids=[...'abcdefg'].slice(0,2+r%6),x=[];
    for(let i=0;i<12;i++){const amt=1+Math.floor(Math.random()*1e6);x.push(E(ids[i%ids.length],amt,equal(amt,ids.filter(()=>Math.random()>.4).concat(ids[0]).filter((v,i,s)=>s.indexOf(v)===i))))}
    const p=settle(balances(ids,x));a.ok(p.length<ids.length);
    const after=balances(ids,x.concat(p.map(q=>E(q.from,q.amount,{[q.to]:q.amount},'payment'))));
    a.ok(Object.values(after).every(v=>v===0));
  }
});
