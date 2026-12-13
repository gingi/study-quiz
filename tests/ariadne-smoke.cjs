'use strict';
// Optional owner-authorized check. Pass an already-installed playwright-core path.
// This does not install dependencies, use a real profile, or visit remote sites.
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const path=require('node:path');
const {chromium}=require(process.argv[2]);
const site=path.resolve(__dirname,'../site');
const pack=require('../site/quizzes/english/literature/romeo-and-juliet.json');
const key='ariadne:2:english/literature/romeo-and-juliet';
async function smoke() {
  const server=spawn('python3',['-u','-m','http.server','0','--bind','127.0.0.1','--directory',site],{stdio:['ignore','pipe','ignore']});
  let browser;
  try {
    const [line]=await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('Local server exited');})]);
    const port=Number(String(line).match(/port (\d+)/)?.[1]);assert.ok(port && port!==8000);
    const origin=`http://127.0.0.1:${port}`;
    browser=await chromium.launch({headless:true,args:['--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
    const faults=[];
    async function phone() {
      const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
      await ctx.route('**/*',route=>{
        const url=new URL(route.request().url());
        if(url.origin!==origin) {faults.push('External request '+url.origin);return route.abort();}
        return route.continue();
      });
      const page=await ctx.newPage();page.setDefaultTimeout(5000);page.on('pageerror',e=>faults.push(e.message));
      await page.goto(origin);await page.getByRole('link',{name:'English',exact:true}).click();
      await page.getByRole('link',{name:'Literature',exact:true}).click();await page.getByRole('link',{name:pack.title}).click();
      await page.getByRole('heading',{name:pack.title}).waitFor();return page;
    }
    const page=await phone();
    const btn=(p,name)=>p.getByRole('button',{name,exact:true});
    const record=p=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
    const advance=(p,name)=>btn(p,name).click();
    async function answer(p,i) {
      const prompt=await p.locator('h1').innerText();const q=pack.questions.find(x=>x.prompt===prompt);assert.ok(q,prompt);
      assert.equal(await p.getByRole('radio',{name:'Sure',exact:true}).isChecked(),true);
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow');
      if(i===0) {
        assert.equal(q.type,'multiple-choice');const wrong=(q.answer+1)%q.options.length;await advance(p,q.options[wrong]);
        await p.getByText(q.feedback[wrong],{exact:true}).waitFor();
      } else if (i===1) {await advance(p,'Not sure yet');}
      else {
        if(i===2) await p.getByRole('radio',{name:'Hunch',exact:true}).check();
        if(q.type==='multiple-choice') await advance(p,q.options[q.answer]);
        else {await p.getByLabel('Your answer').fill(q.answers[0].toUpperCase());await advance(p,'Check answer');}
      }
    }
    await advance(page,'Start placement · save here');
    let placement=0;
    for(;placement<8;) {
      await answer(page,placement++);
      if(await btn(page,'See placement summary').count()) break;
      await advance(page,'Next question');
    }
    assert.ok(placement>=6);await advance(page,'See placement summary');await advance(page,'Back to roadmap');
    await advance(page,'Start five questions');await answer(page,3);
    const partial=await record(page);assert.equal(partial.progress.turns.length,1);
    await page.reload();await advance(page,'Resume round');assert.equal((await record(page)).game.xp,partial.game.xp);
    for(let i=1;i<5;i++){await answer(page,3+i);await advance(page,i===4?'See round card':'Next question');}
    await page.getByRole('heading',{name:'Round complete'}).waitFor();await advance(page,'Back to roadmap');
    await page.getByText('Move progress to another device').click();await advance(page,'Export code');
    await page.getByText('Code ready to copy.').waitFor();const code=await page.getByLabel('Progress code').inputValue();assert.match(code,/^A2\./);
    const old=await record(page);const fresh=await phone();await fresh.getByText('Move progress to another device').click();
    await fresh.getByLabel('Progress code').fill('bad');await advance(fresh,'Import code');await fresh.getByText('Could not import that code.',{exact:false}).waitFor();assert.equal(await record(fresh),null);
    await fresh.getByLabel('Progress code').fill(code);fresh.once('dialog',d=>d.accept());await advance(fresh,'Import code');
    await advance(fresh,'Start five questions · save here');const imported=await record(fresh);assert.deepEqual(imported,old);
    assert.deepEqual(faults,[]);console.log(`390×844: ${placement} placement + 5 round answers; reload resumed at slot 2; code (${code.length} chars) restored identical progress in a fresh browser context; no external app requests or page errors.`);
  } finally {try {if(browser) await browser.close();} finally {server.kill();}}
}
smoke().catch(e=>{console.error(e);process.exitCode=1;});
