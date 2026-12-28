'use strict';
const partners = {
  cat:['橘子','juzi'], dog:['布丁','buding'], rabbit:['糯米','nuomi'],
  sprout:['芽芽','yaya'], cloud:['云朵','yunduo']
};
function page(name) {
  document.body.dataset.screen=name;
  window.testRecorder?.event('page',name);
  $('#welcome').hidden=name!=='welcome';
  $('#skipWelcome').hidden=name!=='welcome';
  $('#landing').hidden=!['home','profile'].includes(name);
  $('main').hidden=!['preview','training','result'].includes(name);
  $('#title').hidden=$('main').hidden;
  $('#backHome').hidden=name!=='preview';
  $('#records').hidden=!['home','result'].includes(name);
  $('#groupArt').innerHTML=name==='welcome'
    ? ['sprout','cloud','dog','cat','rabbit'].map(id=>friend(id,'')).join('') : '';
}
const profileKey='movemate.partner.v1';
let saved=null, draft='cat';
try {
  const data=JSON.parse(localStorage.getItem(profileKey));
  if (data?.partnerId==='star') data.partnerId='cloud';
  if (data && Object.keys(partners).includes(data.partnerId) && typeof data.nickname==='string') saved=data;
} catch { /* Settings are optional on first launch. */ }

function friend(id,pose='_idle') {
  return `<img src="partner_${partners[id][1]}${pose}.png" alt="" draggable="false">`;
}
function showMood(mood) {
  const id=saved?.partnerId||'cat';
  const pose=mood==='happy'?'':id==='cat' && motion==='row' && ['row','finish'].includes(mood)?'_rowing':'_idle';
  const el=$('#smallPartner');
  if(el.dataset.image!==id+pose){
    el.innerHTML=friend(id,pose);
    el.dataset.image=id+pose;
  }
}
const nick=$('#nickname');
function renderPartner() {
  if ($('#portrait').dataset.id!==draft) { $('#portrait').innerHTML=friend(draft,''); $('#portrait').dataset.id=draft; }
  document.querySelectorAll('#avatars button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.id===draft)));
  if (!saved) set('#skip', '跳过昵称，使用「'+partners[draft][0]+'」');
  set('#greeting',nick.value.trim()||partners[draft][0]);
  const tooLong=Array.from(nick.value.trim()).length>12;
  $('#saveProfile').disabled=tooLong;
  set('#limit',tooLong?'昵称过长，请缩短至 12 个字符以内':'最多 12 个字符，仅保存在本机');
}
function editPartner() {
  page('profile');
  draft=saved?.partnerId||'cat';
  nick.value=saved?.nickname||'';
  $('#profile').hidden=false;
  $('#editPartner').hidden=false;
  $('#editPartner').disabled=true;
  $('#catalog').hidden=true;
  set('#subtitle',saved?'今天想和谁一起练？':'你好！我是你的运动伙伴。');
  set('#skip',saved?'取消':'跳过，直接开始');
  set('#saveProfile',saved?'保存设置':'一起出发');
  renderPartner();
  window.scrollTo(0,0);
}
function commitPartner(skip) {
  saved={partnerId:draft,nickname:skip?'':nick.value.trim(),setup:skip?'skipped':'selected'};
  try {
    localStorage.setItem(profileKey,JSON.stringify(saved));
    $('#notice').hidden=true;
  } catch {
    $('#notice').hidden=false;
    set('#notice','本次可用，设置未保存。可进入更换伙伴重试。');
  }
  openLanding();
}
function openLanding() {
  leaveResult(showLanding);
}
function showLanding() {
  const result=record?.result;
  // Reset the training view without emitting a transitional preview page.
  if(session) resetTrainingView();
  page('home');
  $('#editPartner').disabled=false;
  renderToday();
  $('main').hidden=$('#profile').hidden=$('#backHome').hidden=true;
  $('#landing').hidden=$('#catalog').hidden=$('#editPartner').hidden=$('#records').hidden=false;
  document.title='动小伴';
  const id=saved?.partnerId||'cat';
  $('#portrait').dataset.id='';
  $('#portrait').innerHTML=friend(id);
  showMood('idle');
  if (result) set('#subtitle',result==='完成'?'刚完成一组，休息一下吧':'下次再练也可以');
  set('#greeting',saved?.nickname||partners[id][0]);
  window.scrollTo(0,0);
}
function openExercise(id) {
  page('preview');
  set('#safety', {row:'保持身体稳定，避免耸肩。', calf:'缓慢落跟，注意保持平衡。', side:'两侧留空，左右交替，单侧算一次。'}[id]);
  playing=!reduced;
  previewRate=1;
  $('#slow').setAttribute('aria-pressed','false');
  set('#slow','1.0 ×');
  $('#landing').hidden=true;
  $('main').hidden=$('#backHome').hidden=false;
  try {
    selectExercise(id);
    coach('idle',(saved?.nickname||partners[saved?.partnerId||'cat'][0])+'陪你一起练！');
  } catch {
    primary.disabled=true;
    set('#message','示范加载失败，请重新打开应用。');
    $('#replay').onclick=()=>location.reload();
    set('#replay','重新加载');
  }
  window.scrollTo(0,0);
}
function handleBack() {
  if(window.testRecorder?.closePanel()) return true;
  window.testRecorder?.event('system_back');
  if (modal.open) closeDialog();
  else if (document.body.dataset.screen==='profile') { if(saved) openLanding(); else page('welcome'); }
  else if (session && !record) promptFor('exit');
  else if (!$('main').hidden) openLanding();
  else return false;
  return true;
}
for (const [id,[name]] of Object.entries(partners)) {
  const b=document.createElement('button');
  b.dataset.id=id;
  b.innerHTML=friend(id,'')+name;
  b.onclick=()=>{draft=id;renderPartner()};
  $('#avatars').append(b);
}
const cues={
  row:['肩背','前后留空','安静'],
  calf:['小腿','原地站立','轻落跟'],
  side:['髋腿','两侧留空','轻落脚']
};
function tags(id) {
  return ['room','sound'].map((icon,i)=>`<span><svg><use href="#${icon}"/></svg>${cues[id][i+1]}</span>`).join('');
}
// Use the same joint frames as the full preview. Homepage playback is decorative.
let recommended, lastDemo = -Infinity;
function demoArt(id,ms=750) {
  const beat=exercises[id].beat;
  const phase=ms%beat/beat;
  const row=id==='row';
  const x=Math.min(1,phase/(row ? .43 : .45),(1-phase)/(row ? .47 : .45));
  const frames=row?views[0]:lowerPoses[id];
  const frame=frames[Math.round((frames.length-1)*x*x*(3-2*x))];
  const pathsForFrame=row?frame.map(i=>paths[i]):frame.ids.map(i=>lowerPaths[i]);
  const flip=id==='side' && Math.floor(ms/beat)%2===0?'translate(360 0) scale(-1 1)':'';
  const transform=row?'':flip+' translate('+frame.translate+')';
  return `<svg aria-hidden="true" viewBox="${row?'49 66 240 268':'60 53 240 284'}" stroke-linecap="round" stroke-linejoin="round"><g transform="${transform}">${pathsForFrame.join('')}</g></svg>`;
}
function animateToday(now) {
  if (reduced || !recommended || now-lastDemo<65) return;
  lastDemo=now;
  $('#todayDemo').innerHTML=demoArt(recommended,now);
}
function dailyExercise(date) {
  const day = Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86400000;
  return ['row','calf','side'][day % 3];
}
function updateTodayTime(value) {
  seconds = value;
  document.querySelectorAll('[data-seconds]').forEach(button=>{
    button.setAttribute('aria-pressed',Number(button.dataset.seconds)===seconds);
  });
  document.querySelectorAll('[data-today]').forEach(button=>{
    button.setAttribute('aria-pressed',Number(button.dataset.today)===seconds);
  });
  $('#startToday').setAttribute('aria-label','开始运动，'+seconds+' 秒');
}
document.querySelectorAll('[data-today]').forEach(button=>{
  button.onclick=()=>updateTodayTime(Number(button.dataset.today));
});
function renderToday() {
  updateTodayTime(seconds);
  const id = recommended = dailyExercise(new Date());
  set('#todayName',exercises[id].name);
  set('#todayHint',cues[id][0]+' · 站姿 · 低强度');
  $('#todayTags').innerHTML=tags(id);
  $('#todayDemo').className=id;
  $('#todayDemo').innerHTML=demoArt(id);
  set('#subtitle','坐久了吧？\n'+({row:'一起舒展肩背吧～',calf:'一起动动小腿吧～',side:'一起活动髋腿吧～'})[id]);
  $('#watchToday').onclick = () => enterToday(id,false);
  $('#startToday').onclick = () => enterToday(id,true);
}
function enterToday(id,quick) {
  if (session || document.body.dataset.screen!=='home') return;
  openExercise(id);
  if (primary.disabled) return;
  if (quick) start();
}
document.addEventListener('visibilitychange',()=>{
  if (!document.hidden && !$('#catalog').hidden) renderToday();
});
for (const [id,item] of Object.entries(exercises)) {
  const b=document.createElement('button');
  b.dataset.task=id;
  b.innerHTML=`${demoArt(id)}<span class="summary">${item.name}<small>${cues[id][0]} · 站姿 · 低强度</small>
    <span class="tags">${tags(id)}</span><small>30 / 60 / 120 秒</small></span><b>›</b>`;
  b.onclick=()=>openExercise(id);
  $('#cards').append(b);
}
$('#meet').onclick=editPartner;
$('#skipWelcome').onclick=()=>{draft='cat';commitPartner(true)};
$('#filter').onchange=()=>{
  const filter=$('#filter').value;
  document.querySelectorAll('[data-task]').forEach(card=>card.hidden=!!filter && card.dataset.task!==filter);
};
nick.oninput=renderPartner;
$('#editPartner').onclick=editPartner;
$('#saveProfile').onclick=()=>commitPartner(false);
$('#skip').onclick=()=>saved?openLanding():commitPartner(true);
$('#backHome').onclick=openLanding;
$('#replay').onclick=()=>{playing=true;previewTime=0;last=performance.now();showPreview()};
$('#license').onclick=async()=>{
  promptType='license';
  $('#clear').hidden=$('#confirm').hidden=true;
  set('#modalTitle','动作绘制与授权');
  set('#details','FebruarySea Workout Motion · PolyForm Noncommercial 1.0.0 · 详见随包 ATTRIBUTION.txt');
  modal.showModal();
  try {
    const body=await (await fetch('ATTRIBUTION.txt')).text();
    if (promptType==='license' && body) set('#details',body);
  } catch {}
};
if (saved) openLanding(); else page('welcome');
