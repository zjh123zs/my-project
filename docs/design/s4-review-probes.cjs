'use strict';
// 070ed41 的行为快照。仅使用模拟存储，断言描述基线行为，不能作为修复后的通过条件。
const path = require('node:path');
const root = path.resolve(__dirname, '../../prototype/rowing-demo');
function probe(file, marker, code) {
  const fixture = require('node:fs').readFileSync(path.join(root,file),'utf8');
  const end = fixture.indexOf(marker);
  if (end < 0) throw Error('Fixture changed: '+file);
  require('node:vm').runInNewContext(fixture.slice(0,end)+code,
    {require, __dirname:root, performance, setTimeout, clearTimeout, console},
    {filename:file+'-review'});
}
probe('check-integration.cjs',"assert.deepEqual(messages",`
const pages=[];
window.testRecorder={event:(kind,page)=>{if(kind==='page')pages.push(page)},training(){}};
const valid={id:'a',at:1000,result:'完成',ms:60000,motion:'side'};
let raw=JSON.stringify([valid,{id:'b'}]), writes=0;
ctx.localStorage={getItem:()=>raw,setItem:(k,v)=>{writes++;raw=v}};
node('#details').replaceChildren=()=>{};
run("openLanding();openExercise('row');start();update(session.origin+session.target+3001)");
function report(name,observation){ console.log(name,JSON.stringify(observation)); }
run("promptFor('history')");
assert.equal(node('#warning').hidden,false);
assert.equal(node('#clear').hidden,true);
report('H1 mixed history',{warning:node('#warning').hidden===false,writes,clearHidden:node('#clear').hidden,details:node('#details').textContent});
run('closeDialog();save()'); assert.equal(writes,0); assert.equal(run('record.result'),'完成');
pages.length=0;
node('#secondary').onclick();
assert.deepEqual(pages,['preview','home']);
report('N1 result return',{pages,recordCleared:run('record===null')});
raw=JSON.stringify([valid]);
const spans=[];
document.createElement=tag=>{const e=element();if(tag==='b')spans.push(e);return e};
run("promptFor('history')");
assert.match(spans.at(-1).textContent,/30 次/);
assert.equal(run('60000/exercises.side.beat'),20);
report('H2 incomplete legacy side',{display:spans.at(-1).textContent,currentGoal:run('60000/exercises.side.beat')});
run("closeDialog();openExercise('row')");
node('#primary').onclick();node('#primary').onclick();
assert.equal(run('session.paused && session.preparing'),true);
report('N2 double primary',{paused:run('session.paused'),preparing:run('session.preparing')});
run("openLanding();openExercise('row');start();update(session.origin+session.target+3001);save();save()");
const rows=JSON.parse(raw), unique=new Set(rows.map(r=>r.id)).size;
assert.equal(writes,3);
assert.equal(rows.length,2);
assert.equal(unique,2);
report('H3 repeated save',{writes,count:rows.length,unique});
run('openLanding()');
ctx.localStorage.setItem=()=>{throw Error('simulated quota')};
run("openExercise('calf');start();update(session.origin+session.target+3001)");
const failedId=run("record.id"), warned=!node('#warning').hidden;
node('#secondary').onclick();
assert.equal(warned,true);
assert.equal(run('record'),null);
assert.ok(!JSON.parse(raw).some(r=>r.id===failedId));
report('H4 write failure then leave',{warned,inMemory:run('record!==null'),stored:JSON.parse(raw).some(r=>r.id===failedId)});
`);
probe('check-usability.cjs','t.click(\'meet\')',`
t.el('#testStart').onclick();
clock+=64*3600000;
t=boot();
t.click('meet');
assert.equal(t.record().rows.at(-2)[3],'test_reopened');
assert.equal(t.record().rows.at(-1)[2],64*3600000);
console.log('L1 reopened',JSON.stringify(t.record().rows.map(r=>[r[3],r[2]])));
`);
