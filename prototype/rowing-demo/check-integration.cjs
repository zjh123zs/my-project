'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm');
const nodes = new Map(), events={}, messages=[], bridgeListeners=[], docEvents={};
function element(dataset={}) {
  return {dataset,value:'',style:{setProperty(){}},classList:{add(){},remove(){},toggle(){}},
    getAttribute(k){return this[k]},setAttribute(k,v){this[k]=v},removeAttribute(k){delete this[k]},focus(){},replaceChildren(){},append(){},
    showModal(){this.open=true},close(){this.open=false},querySelector:node};
}
function node(s){ if(!nodes.has(s)) nodes.set(s,element()); return nodes.get(s); }
const cards=[];
node('#cards').append=button=>cards.push(button);
const times=[30,60,120], buttons=key=>times.map(v=>element({[key]:String(v)}));
const today=buttons('today'), preview=buttons('seconds');
const document={body:element(),querySelector:node,createElement:()=>element(),
 addEventListener:(k,v)=>{(docEvents[k]??=[]).push(v)},
 querySelectorAll:s=>s==='[data-task]'?cards:s==='[data-today]'?today:s==='[data-seconds]'?preview:[]};
const window={scrollTo(){},addEventListener:(k,v)=>events[k]=v,
 bridge:{postMessage:m=>messages.push(m),addEventListener:(k,v)=>{if(k==='message')bridgeListeners.push(v)}}};
window.top=window;
const ctx=vm.createContext({document,window,localStorage:{getItem(){},setItem(){}},
 crypto:require('node:crypto').webcrypto,performance,matchMedia:()=>({matches:false}),clearTimeout,setTimeout,requestAnimationFrame(){}});
const run=code=>vm.runInContext(code,ctx);
for(const name of ['storage','session','frames','lower-frames','app','week','personal','companion'])
  vm.runInContext(fs.readFileSync(__dirname+'/'+name+'.js','utf8'),ctx,{filename:name+'.js'});
for(const fn of docEvents.DOMContentLoaded || []) fn();
const native=data=>bridgeListeners.forEach(fn=>fn({data}));
assert.deepEqual(messages,['READY','IDLE']);
native('BACK');
assert.equal(messages.at(-1),'BACK_UNHANDLED');
assert.equal(document.body.dataset.screen,'welcome');
assert.match(node('#groupArt').innerHTML,/partner_yunduo.png/);
node('#meet').onclick();
assert.equal(document.body.dataset.screen,'profile');
run("draft='rabbit'");
node('#skip').onclick();
assert.equal(document.body.dataset.screen,'preferences');
node('#skipPreferences').onclick();
assert.equal(run('saved.partnerId'),'rabbit');
assert.equal(new Set([21,22,23].map(d=>run('dailyExercise(new Date(2026,11,'+d+'))'))).size,3);
for (const [i,v] of times.entries()) {
  today[i].onclick();
  node('#watchToday').onclick();
  assert.equal(preview[i]['aria-pressed'],true);
  assert.equal(run('session'),null);
  run('syncScreen()');
  assert.equal(messages.at(-1),'ACTIVE');
  run('openLanding()');
  node('#startToday').onclick();
  assert.equal(run('session.target'),v*1000);
  run('interrupt()');
  assert.equal(messages.at(-1),'IDLE');
  run('openLanding()');
  assert.equal(document.body.dataset.screen,'home');
  assert.equal(node('#title').hidden,true);
}
for(const id of ['row','calf','side']) {
  run("openExercise('"+id+"')");
  node('#slow').onclick(); node('#preview').onclick(); node('#replay').onclick();
  assert.equal(run('motion'),id);
  assert.equal(run('previewTime'),0);
  run('openLanding()');
  assert.equal(document.body.dataset.screen,'home');
  assert.equal(node('#title').hidden,true);
}
run("openExercise('row'); syncScreen()");
assert.equal(messages.at(-1),'ACTIVE');
run('start(); syncScreen()');
native('BACK');
assert.equal(messages.at(-1),'BACK_HANDLED');
assert.equal(run('modal.open'),true);
// Opening the exit confirmation now releases keep-awake immediately.
assert.equal(messages.filter(m=>m==='ACTIVE' || m==='IDLE').at(-1),'IDLE');
node('#end').onclick();
assert.equal(document.body.dataset.screen,'preview');
assert.equal(run('playing'),false);
assert.equal(run('session'),null);
assert.equal(run('record'),null);
assert.equal(messages.filter(m=>m==='ACTIVE' || m==='IDLE').at(-1),'IDLE');
native('FOREGROUND');
assert.equal(messages.at(-1),'IDLE');
node('#preview').onclick();
run('syncScreen()');
assert.equal(messages.at(-1),'ACTIVE');
native('PAUSE');
assert.equal(run('playing'),false);
assert.equal(messages.at(-1),'IDLE');
const pausedMessages=messages.length;
native('PAUSE');
assert.equal(messages.length,pausedMessages);
native('FOREGROUND');
assert.equal(run('playing'),false);
assert.equal(messages.at(-1),'IDLE');
native('BACK');
assert.equal(document.body.dataset.screen,'home');
assert.equal(messages.at(-1),'BACK_HANDLED');
run("openExercise('row'); start(); update(session.origin+5000); syncScreen()");
assert.equal(messages.at(-1),'ACTIVE');
native('PAUSE');
assert.equal(run('session.paused'),true);
assert.equal(messages.at(-1),'IDLE');
const elapsed=run('session.elapsed'), afterPause=messages.length;
native('PAUSE');
assert.equal(run('session.elapsed'),elapsed);
assert.equal(messages.length,afterPause);
native('FOREGROUND');
assert.equal(run('session.paused'),true);
assert.equal(messages.at(-1),'IDLE');
run('openLanding()');
node('#skipWelcome').onclick();
run("openExercise('row'); start(); update(session.origin+5000)");
assert.match(node('#smallPartner').innerHTML,/juzi_rowing/);
run('pause()');
assert.match(node('#smallPartner').innerHTML,/juzi_idle/);
run('session.resume(performance.now()); update(session.origin+session.target+3001)');
assert.equal(document.body.dataset.screen,'result');
assert.match(node('#smallPartner').innerHTML,/partner_juzi.png/);
run('openLanding()');
assert.equal(document.body.dataset.screen,'home');
assert.deepEqual(cards.map(b=>b.dataset.task),['row','calf','side']);
for(const id of ['side','row','calf','']) {
  node('#filter').value=id;
  node('#filter').onchange();
  assert.equal(cards.filter(b=>!b.hidden).length,id?1:3);
  if(id) assert.equal(cards.find(b=>!b.hidden).dataset.task,id);
}
for(const id of ['row','calf','side']) {
  for(const time of [0,750,1499,3000,4500,5999]) {
    const svg=run("demoArt('"+id+"',"+time+")");
    assert.match(svg,/<path/);
    assert.doesNotMatch(svg,/undefined|NaN/);
  }
}
const upgrade=vm.createContext({...ctx,document,localStorage:{getItem:k=>k==='movemate.partner.v1'?
  JSON.stringify({partnerId:'star',nickname:'小伙伴'}):null}});
for(const name of ['storage','session','frames','lower-frames','app','week','personal','companion'])
  vm.runInContext(fs.readFileSync(__dirname+'/'+name+'.js','utf8'),upgrade);
assert.equal(vm.runInContext('saved.partnerId',upgrade),'cloud');
assert.equal(node('#greeting').textContent,'小伙伴');
assert.match(node('#portrait').innerHTML,/yunduo_idle/);
console.log('PASS: filter, motion frames, saved partner upgrade');
console.log('PASS: daily rotation, profile skip, durations, bridge handshake/pause/foreground/back and preview controls (mock DOM)');
