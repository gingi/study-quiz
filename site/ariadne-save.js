/* Transfers omit unchanged pack data. A code is progress, not a password. */
const AriadneSave = (() => {
  'use strict';
  const fail=()=>{throw new Error('Invalid progress or a different pack version.');};
  const list=(a,test)=>Array.isArray(a) && a.every(test);
  const text=x=>typeof x==='string';
  const nat=x=>Number.isSafeInteger(x) && x>=0;
  const day=x=>text(x) && /^\d{4}-\d\d-\d\d$/.test(x) && Number.isFinite(Date.parse(x+'T12:00Z')) && Ariadne.plus(x,0)===x;
  const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  function check(pack,s) {
    const base=Ariadne.initial(pack), ids=pack.questions.map(q=>q.id), nodes=pack.concepts.map(c=>c.id);
    if (!s || s.schema!==2 || s.pack!==base.pack || !list(s.sources,text) || !list(s.offquiz,text) ||
      ![s.topic,s.goal,s.level].every(text) || !list(s.recent,id=>ids.includes(id)) || !Array.isArray(s.concepts) || s.concepts.length!==nodes.length) fail();
    const g=s.game,p=s.progress;
    if (!g || !nat(g.xp) || !list(g.badges,t=>[1,2,3,4].includes(t)) || !g.streak || !nat(g.streak.days) ||
      !(g.streak.last===null || day(g.streak.last)) || !(g.streak.freeze_week===null || /^\d{4}-W\d\d$/.test(g.streak.freeze_week))) fail();
    if (!p || !['probe','run'].includes(p.phase) || !list(p.turns,text) || p.turns.length>=(p.phase==='probe'?8:5)) fail();
    if (p.turns.length || p.baseline!==undefined) {
      if (!list(p.baseline,n=>nat(n)&&n<=4) || p.baseline.length!==nodes.length || !nat(p.startXP) ||
        !list(p.due,id=>nodes.includes(id)) || !list(p.found,text) || !list(p.patched,text) || (p.focus && !nodes.includes(p.focus))) fail();
    }
    if (s.previous!==null) {
      const v=s.previous,q=pack.questions.find(q=>q.id===v?.id);
      if (!q || v.concept!==q.concept || v.level!==q.level || !nat(v.misses) || typeof v.sure!=='boolean' || !(v.gap===null || text(v.gap))) fail();
    }
    if (s.card && (typeof s.card.probe!=='boolean' || !nat(s.card.n) || !nat(s.card.xp) || ![s.card.gains,s.card.found,s.card.patched].every(a=>list(a,text)))) fail();
    for (const [i,c] of s.concepts.entries()) {
      if (!c || !['id','name','tier','requires'].every(k=>equal(pack.concepts[i][k],c[k])) || !nat(c.mastery) || c.mastery>4 ||
        !list(c.evidence,x=>Ariadne.levels.includes(x)) || !list(c.misconceptions_seen,text) || !list(c.gaps,text) ||
        c.gaps.some(g=>!Object.hasOwn(c.gap_items || {},g) || !ids.includes(c.gap_items[g])) || ![1,2,3,4].includes(c.review_box) ||
        !(c.next_review===null || day(c.next_review)) || (c.mastery>=3 && !(day(c.applies_on) && text(c.applies_session) && list(c.applies_items,id=>ids.includes(id))))) fail();
    }
    return s;
  }
  function delta(obj,base) { return Object.fromEntries(Object.entries(obj).filter(([k,v])=>!equal(v,base[k]))); }
  async function encode(pack,s) {
    const base=Ariadne.initial(pack), d=delta(s,base); d.pack=base.pack;
    d.concepts=s.concepts.map((c,i)=>delta(c,base.concepts[i]));
    const stream=new Blob([JSON.stringify(d)]).stream().pipeThrough(new CompressionStream('gzip'));
    const bytes=new Uint8Array(await new Response(stream).arrayBuffer());
    return 'A2.'+btoa(Array.from(bytes,b=>String.fromCharCode(b)).join('')).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
  }
  async function decode(pack,code) {
    code=code.trim(); if (!/^A2\.[\w-]+$/.test(code) || code.length>65536) fail();
    const bytes=Uint8Array.from(atob(code.slice(3).replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
    const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
    let size=0; const chunks=[];
    for (;;) { const {value,done}=await reader.read(); if(done) break; size+=value.length;
      if(size>256000){ await reader.cancel(); fail(); } chunks.push(value); }
    const d=JSON.parse(await new Blob(chunks).text()), base=Ariadne.initial(pack);
    if (d.pack!==base.pack || !Array.isArray(d.concepts) || d.concepts.length!==base.concepts.length) fail();
    const s={...base,...d,concepts:base.concepts.map((c,i)=>({...c,...d.concepts[i]}))};
    return check(pack,s);
  }
  return {check,encode,decode};
})();
if (typeof module!=='undefined') module.exports=AriadneSave;
