/* All text, including imported data, is rendered as text nodes. */
'use strict';
function showAriadne(pack, {main,el,heading,nav}) {
  const A=Ariadne, key='ariadne:2:'+A.identity(pack);
  let s=A.initial(pack), saved=false, usable=true, snapshot=null, warning='', session;
  try { snapshot=localStorage.getItem(key); }
  catch { usable=false; warning='Device storage is unavailable. Play in this tab and export a code before leaving.'; }
  if (snapshot!==null) {
    try { s=AriadneSave.check(pack,JSON.parse(snapshot)); saved=true; }
    catch { usable=false; warning='The saved game could not be read. It has not been changed. You can play in this tab instead.'; }
  }
  function persist() {
    if (!saved) return;
    try {
      if (localStorage.getItem(key)!==snapshot) throw new Error('Changed elsewhere');
      const json=JSON.stringify(s); localStorage.setItem(key,json); snapshot=json;
    } catch { saved=false; usable=false; warning='Progress was not saved on this device. Export this tab’s code before leaving. Any other saved copy has been left alone.'; }
  }
  function page(title) { heading(title); nav(); if(warning) el('p',warning,main).setAttribute('role','alert'); }
  function button(label,fn,parent=main,kind='') {const b=el('button',label,parent); b.type='button'; b.className=kind; b.onclick=fn; return b;}
  const name=id=>s.concepts.find(c=>c.id===id).name;
  function roadmap() {
    page(pack.title); el('p','ARIADNE  /  YOUR ROADMAP',main).className='eyebrow';
    const probe=s.progress.phase==='probe', n=s.progress.turns.length;
    el('p',probe && !n ? 'Let’s find your starting point. Six to eight questions explore the map; then play five at a time.' :
      `${s.game.xp} XP · ${s.game.streak.days}-day streak${n ? ` · Partial ${probe?'placement':'round'}: ${n} answered` : ''}`,main);
    el('p', saved ? 'Progress is saved in this browser, for this pack. No account or name.' : 'On a shared phone? Play without saving, or keep progress in this browser. No name needed.',main);
    const title=n?'Resume '+(probe?'placement':'round'):probe?'Start placement':'Start five questions';
    function begin(save) { saved=save; session=Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,7); persist(); question(); }
    if(saved) button(title,()=>begin(true));
    else {
      if(usable) button(title+' · save here',()=>begin(true));
      button(title+' · without saving',()=>begin(false),main,'secondary');
    }
    if(s.card) button(s.card.probe?'Placement summary':'Last round card',card,main,'secondary');
    for (const tier of [...new Set(s.concepts.map(c=>c.tier))].sort()) {
      const section=el('section',null,main); section.className='tier'; el('h2','Tier '+tier+(s.game.badges.includes(tier)?' · Badge earned':''),section);
      const ul=el('ul',null,section);
      for(const c of s.concepts.filter(c=>c.tier===tier)) {
        const li=el('li',null,ul); el('strong',c.name,li);
        el('span',' · '+(c.probable?'Probably known · not yet tested':A.marks[c.mastery]+(c.fragile?' · fragile':'')),li);
        if(c.requires.length) el('small',(A.open(s,c)?'Open':'Needs practice')+' · Requires '+c.requires.map(name).join(' + '),li);
        if(c.next_review) el('small','Review '+c.next_review+(c.next_review<=A.localDay()?' · due':''),li);
      }
    }
    if(pack.offquiz) el('p','Away from the quiz: '+pack.offquiz,main);
    transfer();
  }
  function transfer() {
    const box=el('details',null,main); el('summary','Move progress to another device',box);
    el('p','Export and copy the code, then paste it on the same pack on your other device. The code includes progress, not typed answers.',box);
    const label=el('label','Progress code',box), input=el('textarea',null,label); input.spellcheck=false; input.autocapitalize='none';
    const msg=el('p',null,box); msg.setAttribute('role','status');
    button('Export code',async()=>{try { input.value=await AriadneSave.encode(pack,s); input.focus(); input.select(); msg.textContent='Code ready to copy.'; }
      catch {msg.textContent='Could not export. Try a current browser with compression support.';}},box);
    button('Import code',async()=>{
      try {const incoming=await AriadneSave.decode(pack,input.value);
        if (!main.contains(box)) return;
        if (!window.confirm(`Use progress with ${incoming.game.xp} XP instead of this ${saved?'saved game':'tab’s progress'}?`)) {msg.textContent='Import canceled. Progress unchanged.';return;}
        s=incoming; persist(); roadmap();
      } catch {msg.textContent='Could not import that code. Check the code and pack. Progress unchanged.';}
    },box,'secondary');
  }
  function question() {
    const q=A.next(pack,s,A.localDay()), p=s.progress, probe=p.phase==='probe';
    page(q.prompt);
    el('p',`${probe?'Placement':'Round'} · ${p.turns.length+1} of ${probe?'6–8':'5'} · ${name(q.concept)}${q.boss?' · Tier boss':''}`,main).className='eyebrow';
    const field=el('fieldset',null,main); field.className='confidence'; el('legend','How certain are you?',field);
    let sure=true;
    for(const text of ['Sure','Hunch']) {const label=el('label',null,field), radio=el('input',null,label); radio.type='radio'; radio.name='confidence'; radio.checked=text==='Sure'; radio.onchange=()=>{sure=text==='Sure';}; el('span',text,label);}
    function submit(response,pass) {
      const result=QuizScore.createAttempt({questions:[q]}).check(q,response);
      const key=q.type==='fill-blank'?q.answers.join(' / '):q.options[q.answer];
      function finish(correct) {
        const e=A.answer(pack,s,q,{correct,sure,pass,option:q.type==='multiple-choice' ? response : null},A.localDay(),session);
        persist(); page(pass?'Not sure yet':correct?(sure?'Correct':'Correct hunch'):'Not quite');
        if(pass) el('p','Thanks for flagging this. Here’s the distinction to take with you.',main);
        if(!pass && !correct && q.type==='multiple-choice') el('p',q.feedback[response],main);
        el('p','Answer: '+key,main); el('p',q.explanation,main);
        if(correct && !sure) el('p','Marked fragile. You’ll get another direct check.',main);
        if(e.misses>=2) {
          const example=pack.concepts.find(c=>c.id===q.concept).example || (q.prompt+' → '+key+'. '+q.explanation);
          el('p','Worked example: '+example,main).className='example';
        }
        el('p','Source: '+q.sources.join('; '),main).className='source';
        el('p',`+${e.xp} XP${e.found?' · Gap found':''}${e.patched.length?' · Gap patched':''}${e.quick?' · Quick patch bonus':''}${e.badge?' · Tier '+e.badge+' badge':''}`,main);
        if(e.unlocked.length) el('p','Now open: '+e.unlocked.map(t=>'Tier '+t).join(', ')+'.',main);
        button(e.finished?(probe?'See placement summary':'See round card'):'Next question',e.finished?card:question);
        if(!e.finished) button('Pause at roadmap',roadmap,main,'secondary');
      }
      if(!result.canSelfMark || pass) return finish(!pass && result.correct);
      page('Check your wording'); el('p','You entered: '+response,main); el('p','Accepted: '+key,main); el('p',q.explanation,main);
      el('p','If your wording means the same thing, count it as correct. Otherwise, record a gap for practice.',main);
      button('Record a miss',()=>finish(false)); button('Count mine as correct',()=>finish(true),main,'secondary');
    }
    if(q.type==='multiple-choice') {
      const choices=el('div',null,main); choices.className='answers';
      q.options.forEach((text,i)=>button(text,()=>submit(i,false),choices));
    } else {
      const form=el('form',null,main),label=el('label','Your answer',form),input=el('input',null,label); input.type='text';input.autocomplete='off';input.required=true;
      const go=el('button','Check answer',form);go.type='submit'; form.onsubmit=e=>{e.preventDefault();if(input.value.trim()) submit(input.value,false);};
    }
    button('Not sure yet',()=>submit(null,true),main,'secondary');
    button('Pause at roadmap',roadmap,main,'quiet');
  }
  function card() {
    const r=s.card;if(!r) return roadmap();
    page(r.probe?'Your starting point':'Round complete');
    el('p',`${r.n} questions · +${r.xp} XP / ${s.game.xp} total · ${s.game.streak.days}-day streak`,main);
    for(const [title,values] of [['Level gains',r.gains],['Gaps found',r.found],['Gaps patched',r.patched]]) {
      el('h2',title,main);el('p',values.length?values.map(v=>v.replaceAll('-',' ')).join('; '):'None this time.',main);
    }
    el('h2','What the answers show',main);
    for(const [label,test] of [['Demonstrated recall or beyond',c=>c.mastery>=2&&!c.fragile],['Seen, not yet recalled',c=>c.mastery===1&&!c.fragile],['Fragile',c=>c.fragile],['Probable, not tested',c=>c.probable],['Untested',c=>!c.mastery&&!c.probable]]) {
      const names=s.concepts.filter(test).map(c=>c.name); if(names.length) el('p',label+': '+names.join(', '),main);
    }
    const due=s.concepts.map(c=>c.next_review).filter(Boolean).sort()[0];
    el('h2','Next step',main); el('p',`Next review: ${due || 'after your first direct check'}. ${pack.offquiz || 'Try explaining one connection from memory.'}`,main);
    button('Back to roadmap',roadmap);
  }
  roadmap();
}
