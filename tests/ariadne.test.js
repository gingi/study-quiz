'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const A=global.Ariadne=require('../site/ariadne.js');
const S=require('../site/ariadne-save.js');
const concepts=[['atp',1],['carrier',1],['split',2,'atp'],['oxygen',2,'carrier'],['compare',3,'split','oxygen']]
  .map(([id,tier,...requires])=>({id,name:id,tier,requires}));
const questions=concepts.flatMap(c=>A.levels.map(level=>({id:c.id+'-'+level,level,concept:c.id,sources:['Practice'],
  ...(level==='recognize'?{misconception:[null,'reversed']}:{}),...(level==='apply'?{checks:['reversed']}:{} )})));
const pack={id:'topic',subject:{id:'biology'},exam:{id:'energy'},title:'Practice',concepts,
  questions:questions.concat({...questions[3],id:'boss',boss:true})};
const day='2026-12-10', init=()=>A.initial(pack);
function q(c,l){return questions.find(q=>q.concept===c&&q.level===l);}
function act(s,question,result={},date=day,session='first') {
  return A.answer(pack,s,question,{correct:true,...result},date,session);
}
const select=(s,d=day)=>A.next(pack,s,d);

test('direct evidence, later session AND later date, fragile cap and reset',()=>{
  const s=init(),c=s.concepts[0], hit=(l,d=day,session='first')=>act(s,q('atp',l),{},d,session);
  hit('recognize'); assert.equal(c.mastery,1);
  hit('recall'); assert.equal(c.mastery,2);
  hit('apply'); assert.equal(c.mastery,3);
  hit('connect',day,'second'); assert.equal(c.mastery,3);
  hit('connect','2026-12-11'); assert.equal(c.mastery,3);
  hit('connect','2026-12-11','second'); assert.equal(c.mastery,4);
  act(s,q('atp','connect'),{sure:false}); assert.equal(c.mastery,2); assert.equal(c.fragile,true); assert.equal(c.applies_on,undefined);
  act(s,q('atp','recall'),{correct:false,pass:true}); assert.deepEqual(c.evidence,[]); assert.equal(c.mastery,1);
  assert.deepEqual(c.misconceptions_seen,[]); assert.deepEqual(c.gaps,['unknown-atp']);
});
test('Leitner advances only on a due direct success, with local calendar arithmetic',()=>{
  const s=init(),c=s.concepts[0]; const hit=d=>act(s,q('atp','recall'),{},d);
  act(s,q('split','apply'),{},'2028-02-28'); assert.equal(c.probable,true); assert.equal(c.next_review,'2028-02-28');
  hit('2028-02-28'); assert.equal(c.review_box,1); assert.equal(c.next_review,'2028-02-29');
  hit('2028-02-29'); assert.equal(c.review_box,2); assert.equal(c.next_review,'2028-03-02');
  hit('2028-03-02'); assert.equal(c.next_review,'2028-03-06'); hit('2028-03-06'); assert.equal(c.next_review,'2028-03-14');
  hit('2028-03-07');assert.equal(c.review_box,4); act(s,q('atp','recall'),{sure:false},'2028-03-07'); assert.equal(c.review_box,1);
});
test('new gaps pay once, only a fresh targeted repair earns the very-next bonus',()=>{
  const s=init(),c=s.concepts[0];s.progress.phase='run';
  const miss=()=>act(s,q('atp','recognize'),{correct:false,option:1});
  for(let i=0;i<4;i++) act(s,q('atp','recall'));
  assert.equal(miss().xp,15); assert.equal(s.card.n,5); assert.deepEqual(s.progress.turns,[]);
  assert.equal(select(s).id,'atp-apply'); assert.equal(act(s,select(s)).xp,15);assert.deepEqual(c.gaps,[]);
  assert.deepEqual(c.misconceptions_seen,['reversed']); miss(); assert.equal(miss().xp,10);
  assert.equal(select(s).level,'recognize');act(s,q('atp','recognize'));assert.deepEqual(c.gaps,['reversed']);
  act(s,q('atp','recall')); assert.deepEqual(c.gaps,['reversed']);assert.equal(act(s,q('atp','apply')).xp,10);
  assert.equal(c.gaps.length,0);
});
test('streak freezes use the ISO week of the missed day, including New Year',()=>{
  const s=init(),hit=d=>act(s,q('atp','recall'),{},d); const t=s.game.streak;
  hit('2026-12-31');hit('2026-12-31');assert.equal(t.days,1);hit('2027-01-02');assert.equal(t.days,2);assert.equal(t.freeze_week,'2026-W53');
  hit('2027-01-04');assert.equal(t.days,1);hit('2027-01-06');assert.equal(t.days,2);assert.equal(t.freeze_week,'2027-W01');
  hit('2027-01-07');assert.equal(t.days,3);hit('2027-01-11');assert.equal(t.days,1);
});
test('placement moves up, down, sideways; gaps are not inferred over',()=>{
  const s=init();let question=select(s);assert.equal(question.concept,'split');act(s,question);assert.equal(s.concepts[0].mastery,0);assert.equal(s.concepts[0].probable,true);
  question=select(s);assert.equal(question.concept,'compare');act(s,question,{correct:false,pass:true});
  question=select(s);assert.ok(concepts[4].requires.includes(question.concept));act(s,question,{sure:false});assert.equal(select(s).concept,question.concept);
  const gap=init();act(gap,q('atp','recall'),{correct:false});act(gap,q('split','recall'));assert.ok(!gap.concepts[0].probable);
  while(!s.card)act(s,select(s));assert.equal(s.card.n,6);assert.equal(s.progress.phase,'run');
  const all=init();while(!all.card)act(all,select(all));assert.equal(all.card.n,8);
});
test('oldest due first, then an unlocked focus; qualified bosses use one slot and credit one node',()=>{
  const s=init();s.progress.phase='run';assert.equal(A.open(s,s.concepts[2]),false);
  s.concepts[0].probable=true;s.concepts[0].next_review='2026-12-09';s.concepts[1].probable=true;s.concepts[1].next_review='2026-12-08';
  assert.equal(A.open(s,s.concepts[2]),true); for(const id of ['carrier','atp']){ const x=select(s);assert.equal(x.concept,id);act(s,x); }
  const boss=select(s);assert.equal(boss.id,'boss');const other=structuredClone(s.concepts[1]);act(s,boss,{sure:false});assert.deepEqual(s.game.badges,[]);
  act(s,select(s));const retry=select(s);assert.equal(retry.id,'boss');act(s,retry);assert.deepEqual(s.game.badges,[1]);assert.equal(s.card.n,5);
  assert.deepEqual(s.concepts[1],other);assert.notEqual(select(s).id,'boss');
});
test('compressed transfer resumes same slot, preserves unknown fields, rejects damage and other packs',async()=>{
  const s=init();act(s,select(s),{correct:false,pass:true});s.game.future=42;s.extension='preserved';
  const code=await S.encode(pack,s);const copy=await S.decode(pack,code);assert.deepEqual(copy,s);assert.equal(select(copy).id,select(s).id);
  await assert.rejects(S.decode({...pack,id:'other'},code));await assert.rejects(S.decode(pack,'broken'));const bad=structuredClone(s);bad.progress.due=['not-in-pack'];assert.throws(()=>S.check(pack,bad));
});
