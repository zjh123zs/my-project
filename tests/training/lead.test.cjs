'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const {boot} = require('./fixture.cjs');

const historyKey = 'movemate.row.v1';
const prefsKey = 'movemate.preferences.v1';
const partnerKey = 'movemate.partner.v1';
const old = {id:'a',at:1000,result:'完成',ms:60000,motion:'side'};
const startNew = () => boot({skipWelcome:false});
const again = app => boot({store:app.store,skipWelcome:false});
function choose(app,field,value) {
  const button=app.document.querySelectorAll('[data-'+field+']')
    .find(b=>b.dataset[field]===String(value));
  assert.ok(button);
  button.onclick();
}
function finish(app) {
  app.openExercise('row',60);
  app.click('primary');
  app.advance(63000);
  assert.equal(app.screen(),'result');
}
function withDay(remainder) {
  let day = remainder;
  class FakeDate extends Date {
    constructor(...args) { super(...(args.length ? args : [1970,0,1+day,12])); }
  }
  return {app:boot({date:FakeDate}), next:()=>day++};
}
function edit(app,duration,environment) {
  app.click('editPreferences');
  if (duration) choose(app,'duration',duration);
  if (environment) choose(app,'environment',environment);
  app.click('savePreferences');
}

test('H1: partial history stays readable and retains original entries on append',()=>{
  const app=boot();
  const raw=JSON.stringify([old,null,{id:'bad'},0, {...old,ms:-1}, {...old,at:1e30}]);
  app.store.set(historyKey,raw);
  app.click('accountEntry');
  app.click('allRecords');
  assert.match(app.node('#recordSummary').textContent,/5 条异常/);
  assert.equal(app.node('#entries').children.length,1);
  assert.equal(app.store.get(historyKey),raw);
  app.click('journalBack');
  app.click('accountBack');
  finish(app);
  assert.ok(app.store.get(historyKey).endsWith(raw.slice(1)));
  assert.equal(again(app).history().length,7);
});

test('H1/H4: invalid JSON and non-array are preserved until explicit reset, then retry',()=>{
  for(const raw of ['{','null','{}','']) {
    const app=boot();
    app.store.set(historyKey,raw);
    finish(app);
    assert.ok(!app.node('#warning').hidden);
    for(const id of ['retry','records','clear','cancel']) app.click(id);
    assert.equal(app.store.get(historyKey),raw);
    for(const id of ['clear','end','journalBack','retry','retry']) app.click(id);
    assert.equal(app.history().length,1);
    assert.equal(app.history()[0].id,app.run('record.id'));
  }
});

test('H1: read failures forbid clearing and overwriting',()=>{
  const app=boot();
  app.store.set(historyKey,'['+JSON.stringify(old)+']');
  app.run("localStorage.getItem=()=>{throw Error('blocked')}");
  app.click('accountEntry');
  app.click('allRecords');
  assert.ok(app.node('#clear').hidden);
  assert.equal(app.run('clearHistory()'),false);
  app.click('journalBack');
  app.click('accountBack');
  finish(app);
  assert.equal(app.writeCount(),0);
  assert.deepEqual(app.history(),[old]);
});

test('H2: prefer recorded counts, use stored beat only, never assume rowing',()=>{
  const app=boot();
  app.store.set(historyKey,JSON.stringify([old,{...old,id:'b',motion:'unknown',reps:0},
    {...old,id:'c',reps:-2,beat:3000},{...old,id:'d',reps:4,beat:2000}]));
  app.click('accountEntry');
  app.click('allRecords');
  const rows=app.node('#entries').children;
  assert.match(rows[0].children[1].textContent,/次数未知/);
  assert.match(rows[1].children[0].textContent,/未知动作/);
  for(const [i,n] of [[1,0],[2,20],[3,4]])
    assert.ok(rows[i].children[1].textContent.endsWith('本组引导 '+n+' 次'));
});

test('H3: write succeeded but acknowledgement failed, same ID retries only once',()=>{
  const app=boot();
  app.run("const write=localStorage.setItem;localStorage.setItem=(k,v)=>{write(k,v);throw Error('ack')}");
  finish(app);
  assert.equal(app.run('recordSaved'),false);
  app.click('retry');
  assert.equal(app.run('recordSaved'),true);
  assert.equal(app.history().length,1);
  assert.equal(app.writeCount(),1);
});

test('R1: welcome skip survives cold start, keeps original rotation and 30s',()=>{
  const first=startNew();
  first.click('skipWelcome');
  const app=again(first);
  assert.equal(app.screen(),'home');
  assert.equal(app.run('seconds'),30);
  assert.equal(app.run("dailyExercise(new Date(1970,0,3))"),'side');
  assert.equal(app.run('saved.partnerId'),'cat');
});

test('R2: back preserves drafts, nickname and time persist only on confirmation',()=>{
  const app=startNew();
  app.click('meet');
  app.node('#avatars').children[2].onclick();
  app.node('#nickname').value='豆包';
  app.click('saveProfile');
  assert.ok(app.node('#savePreferences').disabled);
  choose(app,'duration',60);
  app.native('BACK');
  assert.equal(app.screen(),'profile');
  assert.equal(app.store.size,0);
  app.click('saveProfile');
  assert.equal(app.run('prefDraft.duration'),60);
  app.click('savePreferences');
  const next=again(app);
  assert.equal(next.run('seconds'),60);
  assert.equal(next.run('saved.nickname'),'豆包');
  assert.equal(next.run('saved.partnerId'),'rabbit');
});

test('R2: skipping questions keeps the selected partner, environment alone uses 30s',()=>{
  const app=startNew();
  app.click('meet');
  app.node('#avatars').children[4].onclick();
  app.click('skip');
  app.click('skipPreferences');
  assert.equal(again(app).run('saved.partnerId'),'cloud');
  edit(app,null,'desk');
  assert.equal(again(app).run('seconds'),30);
});

test('R3: six-day cycles wrap, all actions remain available in fixed order',()=>{
  for(const [env,sequence] of Object.entries({desk:'crcscrc',quiet:'rcrsrcr',open:'rcsrcsr',any:'rcsrcsr'})) {
    const {app,next}=withDay(0);
    edit(app,120,env);
    for(const id of sequence) {
      assert.equal(app.run('recommended[0]'),id);
      assert.equal(app.run('seconds'),120);
      assert.deepEqual(app.node('#cards').children.map(b=>b.dataset.task),['row','calf','side']);
      next();
      app.run('renderToday()');
    }
  }
});

test('R4: day 3 quiet dorm, manual 30s rowing stays after preparation cancel',()=>{
  const {app}=withDay(3);
  edit(app,60,'quiet');
  assert.equal(app.run('recommended'),'side');
  choose(app,'task','row');
  choose(app,'seconds',30);
  for (const id of ['primary','secondary','end']) app.click(id);
  assert.equal(app.screen(),'preview');
  assert.equal(app.node('#records').hidden,true);
  app.click('backHome');
  assert.equal(app.node('#records').hidden,true);
  assert.equal(app.node('#accountEntry').hidden,false);
  assert.equal(app.run('recommended'),'row');
  assert.equal(app.run('seconds'),30);
  assert.deepEqual(app.history(),[]);
  assert.equal(again(app).run('seconds'),60);
});

test('R5: cancel, system back, save and confirmed reset are isolated from partner and history',()=>{
  const app=boot();
  app.store.set(historyKey,JSON.stringify([old]));
  const partner=app.store.get(partnerKey);
  edit(app,60,'quiet');
  for (const back of [false,true]) {
    app.click('editPreferences');
    choose(app,'duration',120);
    if (back) app.native('BACK'); else app.click('skipPreferences');
    assert.equal(app.run('seconds'),60);
  }
  app.click('editPreferences');
  app.click('resetPreferences');
  app.click('cancel');
  assert.equal(app.screen(),'preferences');
  assert.equal(again(app).run('seconds'),60);
  app.click('resetPreferences');
  app.click('end');
  const next=again(app);
  assert.equal(next.run('seconds'),30);
  assert.equal(next.store.get(partnerKey),partner);
  assert.deepEqual(next.history(),[old]);
});

test('R6: legacy history, damaged settings, quota and retry',()=>{
  const app=boot({skipWelcome:false,store:new Map([[historyKey,JSON.stringify([old])],
    [prefsKey,JSON.stringify({version:1,duration:60,environment:'constructor'})]])});
  assert.equal(app.screen(),'home');
  assert.equal(app.run('seconds'),60);
  assert.equal(app.run('preferences.environment'),undefined);
  app.run("const original=localStorage.setItem;localStorage.setItem=()=>{throw Error('quota')}");
  edit(app,120,'desk');
  assert.equal(app.node('#notice').hidden,false);
  assert.equal(app.run('seconds'),120);
  assert.equal(again(app).run('seconds'),60);
  app.run('localStorage.setItem=original');
  app.click('retrySettings');
  assert.equal(again(app).run('seconds'),120);
  assert.deepEqual(app.history(),[old]);
});

test('R6: date change while paused does not modify session or recommendation until home',()=>{
  const {app,next}=withDay(0);
  edit(app,60,'desk');
  app.click('startToday');
  app.advance(5000);
  app.click('primary');
  next();
  app.advance(30000);
  assert.equal(app.run('motion'),'calf');
  assert.equal(app.run('session.active'),2000);
  app.click('primary');
  app.advance(58000);
  app.click('secondary');
  assert.equal(app.run('recommended'),'row');
  assert.equal(app.history()[0].motion,'calf');
  assert.equal(app.history()[0].reps,20);
});

test('R7: both entries use manual selection, completion restores preferences, clear isolates 11 rows',()=>{
  const app=boot();
  edit(app,60,'desk');
  app.store.set(historyKey,JSON.stringify(Array.from({length:10},(_,i)=>({...old,id:String(i),result:i%2?'中断':'完成'}))));
  choose(app,'task','side');
  choose(app,'seconds',30);
  app.click('backHome');
  app.click('watchToday');
  assert.equal(app.run('motion'),'side');
  assert.equal(app.run('session'),null);
  app.click('backHome');
  app.click('startToday');
  assert.equal(app.run('session.target'),30000);
  app.advance(33000);
  assert.equal(app.history()[0].motion,'side');
  app.click('secondary');
  assert.equal(app.run('seconds'),60);
  const loaded=again(app);
  for (const id of ['accountEntry','allRecords','clear','cancel']) loaded.click(id);
  assert.equal(loaded.node('#entries').children.length,11);
  assert.equal(loaded.history().length,11);
  for (const id of ['clear','end','journalBack']) loaded.click(id);
  const clean=again(loaded);
  assert.equal(clean.screen(),'home');
  assert.equal(clean.run('seconds'),60);
  assert.equal(clean.run('preferences.environment'),'desk');
  assert.deepEqual(clean.history(),[]);
});
