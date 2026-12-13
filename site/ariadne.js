/* The learning record and the reward table are deliberately separate. No I/O. */
const Ariadne = (() => {
  'use strict';
  const levels = ['recognize', 'recall', 'apply', 'connect'];
  const marks = ['Unseen', 'Seen', 'Recalls', 'Applies', 'Mastered'];
  const pad = n => String(n).padStart(2, '0');
  function localDay(d = new Date()) { return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`; }
  // The input is already a LOCAL calendar label. Do date arithmetic without DST.
  function plus(day, n) {
    const d = new Date(day + 'T12:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0,10);
  }
  function week(day) {
    const d = new Date(day + 'T12:00Z'); d.setUTCDate(d.getUTCDate() + 3 - (d.getUTCDay()+6)%7);
    const year = d.getUTCFullYear();
    return `${year}-W${pad(1 + Math.floor((d - new Date(year+'-01-01T12:00Z'))/604800000))}`;
  }
  const rules = [
    ['Answer', () => true, g => { g.xp += 10; }],
    ['Gap found', e => e.found, g => { g.xp += 5; }],
    ['Quick patch', e => e.quick, g => { g.xp += 5; }],
    ['Boss', e => e.badge, (g,e) => { if (!g.badges.includes(e.badge)) g.badges.push(e.badge); }],
    ['Streak', (e,g) => e.day !== g.streak.last, (g,e) => {
      const s = g.streak, yesterday = plus(e.day,-1);
      if (s.last === yesterday) s.days++;
      else if (s.last === plus(e.day,-2) && s.freeze_week !== week(yesterday)) {
        s.days++; s.freeze_week = week(yesterday);
      } else s.days = 1;
      s.last = e.day;
    }]
  ];
  const identity = p => [p.subject.id,p.exam.id,p.id].join('/');
  function initial(pack) {
    return {schema:2, pack:identity(pack), topic:pack.title, goal:'Practice · no deadline', level:'School biology',
      sources:[...new Set(pack.questions.flatMap(q => q.sources))], offquiz:pack.offquiz ? [pack.offquiz] : [],
      game:{xp:0, badges:[], streak:{days:0,last:null,freeze_week:null}},
      concepts:pack.concepts.map(({id,name,tier,requires}) => ({id,name,tier,requires:[...requires], mastery:0, evidence:[], misconceptions_seen:[], gaps:[],
        review_box:1, next_review:null})), progress:{phase:'probe',turns:[]}, last_turn:null,
      recent:[], previous:null};
  }
  const byID = (s,id) => s.concepts.find(c => c.id === id);
  const open = (s,c) => c.requires.every(id => { const p = byID(s,id); return p.mastery >= 2 || p.probable; });
  const openTiers = s => new Set(s.concepts.filter(c => open(s,c)).map(c => c.tier));
  const byMastery = (a,b) => a.mastery-b.mastery || a.tier-b.tier;
  const skill = q => q.skill || q.concept;
  function testsGap(q,gap) {
    return gap === 'unknown-'+skill(q) || gap === 'missed-'+skill(q) ||
      [...(q.checks || []), ...(q.misconception || [])].includes(gap);
  }
  // Prefer an alternative at the requested difficulty, least recently used first.
  function pick(pack,s,c,level,filter=()=>true) {
    const qs = pack.questions.filter(q => q.concept === c.id && !q.boss && filter(q));
    return qs.sort((a,b) => Number(a.id === s.previous?.id)-Number(b.id === s.previous?.id) ||
      Math.abs(levels.indexOf(a.level)-level)-Math.abs(levels.indexOf(b.level)-level) ||
      s.recent.indexOf(a.id)-s.recent.indexOf(b.id))[0];
  }
  function focus(s) { return s.concepts.filter(c => open(s,c)).sort(byMastery)[0]; }
  function startBlock(s,day) {
    const p = s.progress;
    if (p.baseline) return;
    p.baseline = s.concepts.map(c => c.mastery); p.startXP = s.game.xp;
    p.found=[]; p.patched=[]; p.due = s.concepts.filter(c => c.next_review && c.next_review <= day)
      .sort((a,b) => a.next_review.localeCompare(b.next_review)).slice(0,2).map(c=>c.id);
  }
  function next(pack,s,day) {
    startBlock(s,day);
    const p = s.progress, prev = s.previous, last = prev && byID(s,prev.concept);
    if (prev?.misses >= 2) {
      // Even at a root with a single recognition item, don't increase difficulty
      // just to avoid repeating its key. Try a neighboring foundation instead.
      const easier = [...last.requires.map(id=>byID(s,id)),last,...s.concepts.filter(c=>c.tier===1)];
      for (const c of easier) {
        if (p.phase==='run' && !open(s,c)) continue;
        const item=pick(pack,s,c,0,q=>q.level==='recognize' && q.id!==prev.id);
        if (item) return item;
      }
      return pick(pack,s,focus(s),0);
    }
    if (p.phase === 'probe') {
      let c, level=0;
      if (!prev) c = s.concepts.find(c => c.tier === 2);
      else if (p.turns.length === 4) {
        c = s.concepts.find(c => c.tier === 2 && !c.mastery && !c.requires.some(id => last.requires.includes(id)));
      }
      if (!c && last) {
        if (prev.misses) c = last.requires.map(id => byID(s,id)).sort(byMastery)[0] || last;
        else if (!prev.sure) { c=last; }
        else { c=s.concepts.filter(c => c.requires.includes(last.id)).sort(byMastery)[0]; level=2; }
      }
      return pick(pack,s,c || s.concepts.slice().sort(byMastery)[0],level);
    }
    if (prev?.misses && open(s,last)) {
      const patch = pick(pack,s,last,Math.max(0,levels.indexOf(prev.level)-1),q => q.id !== prev.id && testsGap(q,prev.gap));
      if (patch) return patch;
    }
    if (p.due.length) {
      const c=byID(s,p.due[0]); return pick(pack,s,c,c.probable ? 1 : Math.min(3,c.mastery));
    }
    const boss = pack.questions.find(q => {
      const c=byID(s,q.concept);
      return q.boss && !s.game.badges.includes(c.tier) && s.concepts.filter(x=>x.tier===c.tier).every(x=>x.mastery>=2) &&
        // A Hunch can't earn a badge. Require intervening practice before retry.
        prev?.id !== q.id;
    });
    if (boss) return boss;
    let c=byID(s,p.focus);
    if (!c || !open(s,c)) { c=focus(s); p.focus=c.id; }
    const desired = c.mastery===0 ? 0 : c.mastery===1 ? 1 : c.evidence.includes('apply') ? 3 : 2;
    return pick(pack,s,c,desired);
  }
  function infer(s,c,day) {
    for (const id of c.requires) {
      const pre=byID(s,id);
      if (pre.mastery || pre.probable) continue;
      pre.probable=true; pre.next_review=day; infer(s,pre,day);
    }
  }
  // outcome is computed by the quiz scorer; no free-response text enters the record.
  function answer(pack,s,q,{correct,sure=true,pass=false,option=null},day,session) {
    startBlock(s,day);
    const c=byID(s,q.concept), p=s.progress, before=c.mastery, oldXP=s.game.xp, tiers=openTiers(s);
    const prev=s.previous, wasDue=before>0 && c.next_review && c.next_review<=day;
    const tag=option == null ? null : q.misconception?.[option];
    const gap=correct ? null : pass ? 'unknown-'+skill(q) : tag || 'missed-'+skill(q);
    const found=gap && !c.gaps.includes(gap);
    let patched=[];
    delete c.probable;
    if (!correct) {
      if (found) { c.gaps.push(gap); p.found.push(`${c.name}: ${gap}`); }
      (c.gap_items ||= {})[gap]=q.id;
      if (!pass && sure && tag && !c.misconceptions_seen.includes(tag)) c.misconceptions_seen.push(tag);
      c.mastery=1; c.evidence=[];
    } else if (!sure) {
      c.mastery=Math.max(1,Math.min(2,before)); c.fragile=true;
    } else {
      delete c.fragile;
      if (!c.evidence.includes(q.level)) c.evidence.push(q.level);
      const higher=c.evidence.some(x=>x!=='recognize');
      const applies=c.evidence.length>=2 && c.evidence.some(x=>x==='apply'||x==='connect');
      c.mastery=applies ? 3 : higher ? 2 : 1;
      if (c.mastery===3) {
        if (before<3) { c.applies_on=day; c.applies_session=session; c.applies_items=[q.id]; }
        else if (before===4 || (q.level!=='recognize' && day>c.applies_on && session!==c.applies_session && !c.applies_items.includes(q.id))) c.mastery=4;
        // Keep the level-3 item as the comparison, not every item ever visited.
      }
      patched=c.gaps.filter(g=>c.gap_items[g]!==q.id && testsGap(q,g));
      c.gaps=c.gaps.filter(g=>!patched.includes(g));
      for (const g of patched) { delete c.gap_items[g]; p.patched.push(`${c.name}: ${g}`); }
      if (p.phase==='probe') infer(s,c,day);
    }
    if (c.mastery<3) { delete c.applies_on; delete c.applies_session; delete c.applies_items; }
    c.review_box=correct && sure ? Math.min(4,c.review_box+(wasDue ? 1 : 0)) : 1;
    c.next_review=plus(day,[1,2,4,8][c.review_box-1]);
    const quick=prev && prev.concept===c.id && patched.includes(prev.gap);
    const badge=q.boss && correct && sure ? c.tier : null;
    const e={day,found,quick,badge}; rules.forEach(([,when,reward])=>{if(when(e,s.game)) reward(s.game,e);});
    const xp=s.game.xp-oldXP, misses=correct ? 0 : (prev?.misses || 0)+1;
    const unlocked=[...openTiers(s)].filter(t=>!tiers.has(t));
    s.previous={id:q.id,concept:c.id,level:q.level,sure,gap,misses};
    s.last_turn=`${q.id} ${q.level}: ${pass?'pass':sure?'Sure':'Hunch'} ${correct?'correct':'miss'} +${xp} XP · ${before}→${c.mastery}${gap?' · '+gap:''}${patched.length?' · patched '+patched.join(', '):''} · consecutive misses ${misses}`;
    p.turns.push(s.last_turn); p.due=p.due.filter(id=>id!==c.id);
    s.recent=s.recent.filter(id=>id!==q.id).concat(q.id);
    const n=p.turns.length, probe=p.phase==='probe';
    const finished=probe ? n>=8 || n>=6 && s.concepts.some(c=>c.gaps.length||c.fragile) : n===5;
    if (finished) {
      s.card={probe,n,xp:s.game.xp-p.startXP,gains:s.concepts.filter((c,i)=>c.mastery>p.baseline[i]).map(c=>`${c.name}: ${marks[c.mastery]}`),found:p.found,patched:p.patched};
      s.progress={phase:'run',turns:[]};
    } else delete s.card;
    return {xp,found,patched,quick,badge,unlocked,misses,finished};
  }
  return {levels,marks,localDay,plus,week,initial,identity,open,focus,next,answer};
})();
if (typeof module !== 'undefined') module.exports=Ariadne;
