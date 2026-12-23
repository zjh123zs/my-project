'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync(__dirname+'/usability-test.js','utf8');
let clock=10000, store=new Map(), posted=[];
function boot(){
  const elements=new Map(),handlers={};
  const el=id=>{
    if(!elements.has(id))elements.set(id,{
      id,hidden:false,open:false,dataset:{},listeners:{},
      contains(x){return x===this},addEventListener(k,v){this.listeners[k]=v},
      showModal(){this.open=true},close(){this.open=false}
    });
    return elements.get(id);
  };
  const document={body:{dataset:{screen:'welcome'}},querySelector:el,addEventListener(k,v){handlers[k]=v}};
  const window={bridge:{postMessage:s=>posted.push(s)}};
  const ctx=vm.createContext({document,window,Date:{now:()=>clock},crypto:{randomUUID:()=> 'anonymous-session'},
    localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)}});
  vm.runInContext(source,ctx);
  const logo=()=>el('.brand').listeners.click();
  const record=()=>JSON.parse(store.get('movemate.usability.v1'));
  const click=(id,dataset={})=>handlers.click({target:{closest:s=>s==='button'?{id,dataset}:null}});
  return {el,handlers,document,window,logo,record,click};
}
let t=boot();
t.click('meet');assert.equal(store.size,0);
for(let i=0;i<4;i++)t.logo();assert.equal(t.el('#testPanel').open,false);
clock+=5000;t.logo();assert.equal(t.el('#testPanel').open,false);
for(let i=0;i<4;i++)t.logo();assert.equal(t.el('#testPanel').open,true);
t.el('#testStart').onclick();assert.equal(t.el('#testPanel').open,false);
assert.equal(t.record().rows.length,1);
clock+=100;t.click('meet');t.document.body.dataset.screen='profile';t.window.testRecorder.event('page','profile');
t.handlers.change({target:{id:'nickname',value:'THIS-MUST-NOT-APPEAR'}});
t.click('',{id:'dog'});t.click('',{task:'calf'});
t.window.testRecorder.event('training_start','calf',{duration_s:60});
t.window.testRecorder.training(true,false,0,0);t.window.testRecorder.training(true,false,0,0);
t.window.testRecorder.training(false,true,3000,1);
t.window.testRecorder.event('training_result','中断',{active_ms:3000,reps:1});
assert.equal(t.record().rows.filter(x=>x[3]==='training_state').length,2);
t=boot();assert.equal(t.record().rows.at(-1)[3],'test_reopened');
for(let i=0;i<5;i++)t.logo();t.el('#testEnd').onclick();
assert.equal(t.record().active,false);assert.equal(posted.length,1);
const csv=posted[0];assert.match(csv,/^TEST_CSV:session_id,seq,elapsed_ms/);
assert.match(csv,/training_result.*中断/);assert.match(csv,/test_end/);
assert.doesNotMatch(csv,/THIS-MUST-NOT-APPEAR/);
t.window.testRecorder.exportResult('TEST_EXPORT_CANCEL');assert.equal(t.record().exported,false);
assert.equal(t.el('#testStart').hidden,true);
t.el('#testExport').onclick();assert.equal(posted[1],csv);
t.window.testRecorder.exportResult('TEST_EXPORT_OK');assert.equal(t.record().exported,true);
assert.equal(t.el('#testStart').hidden,false);
t.click('clear');assert.equal(t.record().rows.at(-1)[3],'test_end');
console.log('PASS: five-tap entry, opt-in, anonymized events, training states, reload recovery, CSV, cancel/retry, stop');
