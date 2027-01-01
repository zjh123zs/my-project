'use strict';
const partners = {
  cat:['橘子','juzi'], dog:['布丁','buding'], rabbit:['糯米','nuomi'],
  sprout:['芽芽','yaya'], cloud:['云朵','yunduo']
};
function page(name) {
  document.body.dataset.screen=name;
  $('#phaseBack').hidden = !['profile','training'].includes(name);
  $('#profileTitle').hidden = name !== 'profile';
  if (name !== 'training') delete document.body.dataset.preparing;
  window.testRecorder?.event('page',name);
  $('#preferences').hidden=name!=='preferences';
  $('#welcome').hidden=name!=='welcome';
  $('#skipWelcome').hidden=name!=='welcome';
  $('#landing').hidden=!['home','profile'].includes(name);
  $('main').hidden=!['preview','training','result'].includes(name);
  $('#title').hidden=$('main').hidden;
  $('#backHome').hidden=name!=='preview';
  $('#accountEntry').hidden=name!=='home';
  $('#journal').hidden=name!=='journal';
  $('#account').hidden=name!=='account';
  $('#accountEdit').hidden=name!=='accountEdit';
  $('#records').hidden=name!=='result';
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
  nick.placeholder = partners[draft][0] + '  ✎';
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
let preferences = readPreferences();
let prefDraft = {};
let onboarding = false;
let skipNickname = false;
let manualMotion = null;
let profilePending = false;
let pendingPreferenceStatus = null;

function defaultSeconds() {
  return typeof preferences.duration === 'number' ? preferences.duration : 30;
}

function saveSettings() {
  // A partial failure must not roll back a successful write to a different key.
  if (profilePending) {
    try {
      localStorage.setItem(profileKey,JSON.stringify(saved));
      profilePending = false;
    } catch { /* Keep the selection in memory. */ }
  }
  if (pendingPreferenceStatus && persistPreferences(preferences,pendingPreferenceStatus)) {
    pendingPreferenceStatus = null;
  }
  const pending = profilePending && pendingPreferenceStatus ? '伙伴和偏好' :
    profilePending ? '伙伴' : pendingPreferenceStatus ? '偏好' : '';
  $('#notice').hidden = !pending;
  set('#noticeText', pending ? '本次选择已生效，' + pending + '未能保存到本机。' : '');
}
$('#retrySettings').onclick = saveSettings;
$('#keepSettings').onclick = () => { $('#notice').hidden = true; };

function commitPartner(skip) {
  saved = {partnerId:draft, nickname:skip ? '' : nick.value.trim(), setup:skip?'skipped':'selected'};
  profilePending = true;
}

const preferenceButtons = {
  duration:document.querySelectorAll('[data-duration]'),
  environment:document.querySelectorAll('[data-environment]')
};
function renderPreferences() {
  for (const [key,buttons] of Object.entries(preferenceButtons)) {
    buttons.forEach(button => button.setAttribute('aria-pressed',
      String(button.dataset[key] === String(prefDraft[key]))));
  }
  $('#savePreferences').disabled = !prefDraft.duration && !prefDraft.environment;
}
for (const [key,buttons] of Object.entries(preferenceButtons)) {
  buttons.forEach(button => {
    button.onclick = () => {
      const value = button.dataset[key];
      prefDraft[key] = key === 'duration' && value !== 'any' ? Number(value) : value;
      renderPreferences();
    };
  });
}

function editPreferences(first) {
  onboarding = first;
  if (!first) prefDraft = {...preferences};
  page('preferences');
  set('#prefTitle', first ? '平时怎么练更方便？' : '调整偏好');
  set('#skipPreferences',first ? '先跳过' : '取消');
  set('#savePreferences',first ? '保存并进入首页' : '保存');
  $('#resetPreferences').hidden = first;
  renderPreferences();
  window.scrollTo(0,0);
}
function applyPreferences(value,status) {
  if (onboarding) commitPartner(skipNickname);
  onboarding = false;
  preferences = {...value};
  pendingPreferenceStatus = status;
  manualMotion = null;
  seconds = defaultSeconds();
  saveSettings();
  openLanding();
}
function finishProfile(skip) {
  if (!saved) {
    skipNickname = skip;
    editPreferences(true);
    return;
  }
  if (!skip) {
    commitPartner(false);
    saveSettings();
  }
  openLanding();
}
function backFromPreferences() {
  if (!onboarding) return openLanding();
  // Only the screen changed. Avatar, name and both answers are still drafts.
  page('profile');
  renderPartner();
  window.scrollTo(0,0);
}
$('#savePreferences').onclick = () => {
  if (!$('#savePreferences').disabled) applyPreferences(prefDraft,'selected');
};
$('#skipPreferences').onclick = () => onboarding ? applyPreferences({},'skipped') : openLanding();
$('#editPreferences').onclick = () => editPreferences(false);
$('#resetPreferences').onclick = () => promptFor('resetPreferences');

function openLanding() {
  leaveResult(showLanding);
}
function showLanding() {
  const result=record?.result;
  if (result) {
    manualMotion = null;
    seconds = defaultSeconds();
  }
  // Reset the training view without emitting a transitional preview page.
  if(session) resetTrainingView();
  page('home');
  $('#editPartner').disabled=false;
  renderToday();
  $('main').hidden=$('#profile').hidden=$('#backHome').hidden=true;
  $('#landing').hidden=$('#catalog').hidden=$('#editPartner').hidden=false;
  document.title='动小伴';
  const id=saved?.partnerId||'cat';
  $('#portrait').dataset.id='';
  $('#portrait').innerHTML=friend(id);
  showMood('idle');
  if (result) set('#subtitle',addressUser(result==='完成'?'刚完成一组，休息一下吧。':'下次再练也可以。'));
  set('#greeting',saved?.nickname||partners[id][0]);
  window.scrollTo(0,0);
}
function openExercise(id) {
  if (session || primary.disabled) return;
  set('#conditions',conditionText(id));
  page('preview');
  set('#safety', {row:'保持身体稳定，避免耸肩。', calf:'缓慢落跟，注意保持平衡。', side:'保持躯干直立，单侧抬放算一次。'}[id]);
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
  if ($('#areas').open) $('#areas').close();
  else if (modal.open) closeDialog();
  else if (document.body.dataset.screen==='journal') closeJournal();
  else if (document.body.dataset.screen==='accountEdit') openAccount();
  else if (document.body.dataset.screen==='account') openLanding();
  else if (document.body.dataset.screen==='preferences') backFromPreferences();
  else if (document.body.dataset.screen==='profile') { if(saved) openLanding(); else page('welcome'); }
  else if (session && !record) promptFor('exit');
  else if (!$('main').hidden) openLanding();
  else return false;
  return true;
}
for (const [id,[name]] of Object.entries(partners)) {
  const b=document.createElement('button');
  b.dataset.id=id;
  b.setAttribute('aria-label', name);
  b.innerHTML=friend(id,'')+name;
  b.onclick=()=>{draft=id;renderPartner()};
  $('#avatars').append(b);
}
const cues={
  row:['肩背','安静，前后留出伸臂空间'],
  calf:['小腿','原地站立，脚跟轻轻落地'],
  side:['髋腿','两侧留空，交替轻落脚']
};
function conditionText(id) {
  return '站姿 · ' + cues[id][1];
}
// Use the same joint frames as the full preview. Homepage playback is decorative.
let recommended, lastDemo = -Infinity, nextDayCheck = 0;
function demoArt(id,ms=750) {
  if (primary.disabled) return "";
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
  // animateToday runs only on the idle home screen, never over a session.
  if (now >= nextDayCheck) {
    nextDayCheck = now + 1000;
    const date = new Date();
    if (date.toDateString() !== calendarDay) renderToday();
  }
  if (reduced || !recommended || now-lastDemo<65) return;
  lastDemo=now;
  $('#todayDemo').innerHTML=demoArt(recommended,now);
}
// Local calendar day, not 24 elapsed hours since first launch.
const rotations = {
  quiet:['row','calf','row','side','row','calf'],
  desk:['calf','row','calf','side','calf','row'],
  any:['row','calf','side','row','calf','side']
};
function dailyExercise(date, environment = preferences.environment) {
  const day = Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86400000;
  const sequence = rotations[environment] || rotations.any;
  return sequence[((day % 6) + 6) % 6];
}
function durationLabel(value) {
  return value === 30 ? '30 秒' : value / 60 + ' 分钟';
}
function updateTodayTime(value) {
  seconds = value;
  document.querySelectorAll('[data-seconds]').forEach(button=>{
    button.setAttribute('aria-pressed',Number(button.dataset.seconds)===seconds);
  });
  document.querySelectorAll('[data-today]').forEach(button=>{
    button.setAttribute('aria-pressed',Number(button.dataset.today)===seconds);
  });
  const common = typeof preferences.duration === 'number';
  const caption = seconds !== defaultSeconds() ? '本次 ' + durationLabel(seconds)
    : common ? '常用 ' + durationLabel(seconds) : '跟练时长';
  set('#timeHint',caption + ' · 可改');
  $('#startToday').setAttribute('aria-label','开始运动，'+seconds+' 秒');
}
document.querySelectorAll('[data-today]').forEach(button=>{
  button.onclick=()=>updateTodayTime(Number(button.dataset.today));
});
function renderToday() {
  updateTodayTime(seconds);
  const date = new Date();
  renderCalendar(date);
  const id = recommended = manualMotion || dailyExercise(date);
  set('#todayLabel',manualMotion ? '本次选择' : '今日推荐');
  $('#restoreToday').hidden = !manualMotion;
  $('#startToday').disabled = $('#watchToday').disabled = primary.disabled;
  $('#assetError').hidden = !primary.disabled;
  set('#todayName',exercises[id].name);
  set('#todayHint',cues[id][0]+' · 站姿 · 低强度');
  set('#todayTags',cues[id][1]);
  $('#todayDemo').className=id;
  $('#todayDemo').innerHTML=demoArt(id);
  set('#subtitle',addressUser('坐久了吧？\n'+({row:'一起舒展肩背吧。',calf:'一起动动小腿吧。',side:'一起活动髋腿吧。'})[id]));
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
  if (!document.hidden && document.body.dataset.screen==='home') renderToday();
  if (!document.hidden && document.body.dataset.screen==='account') renderCalendar();
});
for (const [id,item] of Object.entries(exercises)) {
  const b=document.createElement('button');
  b.dataset.task=id;
  b.disabled=primary.disabled;
  b.innerHTML=`${demoArt(id)}<span class="summary">${item.name}<small>${cues[id][0]} · 站姿 · 低强度</small>
    <small class="conditions">${cues[id][1]}</small><small>30 / 60 / 120 秒</small></span><b>›</b>`;
  b.onclick=()=>{
    if (document.body.dataset.screen !== 'home' || primary.disabled) return;
    manualMotion = id;
    openExercise(id);
  };
  $('#cards').append(b);
}
$('#meet').onclick=editPartner;
$('#reloadAssets').onclick=()=>location.reload();
$('#restoreToday').onclick=()=>{manualMotion=null;renderToday()};
$('#skipWelcome').onclick=()=>{
  draft='cat';
  onboarding=true;
  skipNickname=true;
  applyPreferences({},'skipped');
};
const areaLabels = { '':'全部部位', row:'肩背', calf:'小腿', side:'髋腿' };
const areaPicker = $('#areas');
const areaButton = $('#filter');
areaButton.value = '';
areaButton.onchange = () => {
  const value = areaButton.value;
  areaButton.textContent = areaLabels[value] + ' ⌄';
  areaButton.setAttribute('aria-label', '按活动部位筛选，当前' + areaLabels[value]);
  document.querySelectorAll('[data-task]').forEach(card => {
    card.hidden = !!value && card.dataset.task !== value;
  });
};
areaButton.onclick = () => {
  const choices = $('#areaChoices');
  choices.replaceChildren();
  for (const [value, label] of Object.entries(areaLabels)) {
    const option = document.createElement('button');
    option.textContent = label;
    option.setAttribute('aria-pressed', String(value === areaButton.value));
    option.onclick = () => {
      areaButton.value = value;
      areaButton.onchange();
      areaPicker.close();
    };
    choices.append(option);
  }
  areaPicker.showModal();
};
$('#areaCancel').onclick = () => areaPicker.close();
nick.oninput=renderPartner;
$('#editPartner').onclick=editPartner;
$('#saveProfile').onclick=()=>finishProfile(false);
$('#skip').onclick=()=>finishProfile(true);
$('#backHome').onclick=openLanding;
$('#phaseBack').onclick = () => handleBack();
$('#replay').onclick=()=>{playing=true;previewTime=0;last=performance.now();showPreview()};
$('#license').onclick=async()=>{
  promptType='license';
  modal.dataset.kind='license';
  $('#confirm').hidden=true;
  set('#modalTitle','动作绘制与授权');
  set('#details','FebruarySea Workout Motion · PolyForm Noncommercial 1.0.0 · 详见随包 ATTRIBUTION.txt');
  modal.showModal();
  try {
    const body=await (await fetch('ATTRIBUTION.txt')).text();
    if (promptType==='license' && body) set('#details',body);
  } catch {}
};
// An older installation may only have training history, without a partner key.
if (!saved && readHistory().rows.length) saved = {partnerId:'cat',nickname:'',setup:'skipped'};
seconds = defaultSeconds();
if (saved) openLanding(); else page('welcome');
const unfinished = !primary.disabled && readProgress();
if (unfinished) {
  updateTodayTime(unfinished.seconds);
  openExercise(unfinished.motion);
  if (!primary.disabled) start(unfinished);
}
