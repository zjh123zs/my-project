'use strict';
const partners = {
  cat:['橘子','#ffb044','#b45319'], dog:['布丁','#dfa16b','#894b32'],
  rabbit:['糯米','#fffaf3','#bf726b'], sprout:['芽芽','#aeeb99','#277652'],
  star:['星仔','#ffd755','#b1671c']
};
const profileKey='movemate.partner.v1';
let saved=null, draft='cat';
try {
  const data=JSON.parse(localStorage.getItem(profileKey));
  if (data && Object.keys(partners).includes(data.partnerId) && typeof data.nickname==='string') saved=data;
} catch { /* Settings are optional on first launch. */ }

// Original illustrations share an expression layer and independent movable parts.
function friend(id) {
  const [name,fill,ink]=partners[id];
  const pair=shape=>shape+'<g transform="translate(160 0) scale(-1 1)">'+shape+'</g>';
  const ears={
    cat:'<path d="M29 75Q18 10 38 26L70 47"/><path fill="#ff9284" stroke="none" d="M36 52L34 35L51 47Z"/>',
    dog:'<path fill="#995332" d="M48 45Q21 22 11 72Q6 99 33 89L53 58Z"/>',
    rabbit:'<path d="M49 65C9 -1 61 -19 69 54"/><path stroke="#ffb9b3" stroke-width="9" d="M48 22L57 49"/>',
    sprout:'<path fill="#54bc67" d="M80 47Q34 48 36 14Q77 11 80 47Z"/><path fill="none" stroke-width="2" d="M56 28L80 47"/>',
    star:''
  };
  const face=id==='star'?'<path d="M70 28Q80 7 91 28L107 52L137 58Q157 62 142 80L121 101L125 132Q126 150 108 142L80 129L52 142Q34 150 35 132L39 101L18 80Q3 62 23 58L53 52Z"/>':
    '<path d="M28 80Q29 38 80 39Q131 38 132 80C146 136 14 136 28 80Z"/>';
  const marks={
    cat:'<path fill="none" stroke="#e58425" stroke-width="6" d="M68 47L70 54M80 45V56M92 47L90 54"/>'+pair('<path fill="none" d="M16 86L34 90M16 100L33 97"/>'),
    dog:'<path fill="#fff5d9" stroke="none" d="M71 43Q80 41 89 43L94 79Q123 111 80 113Q37 111 66 79Z"/>',
    rabbit:'<ellipse cx="80" cy="91" rx="6" ry="4" stroke="none" fill="#f38480"/>',
    sprout:'<path d="M57 51Q48 52 44 60" stroke="#f6ffda" stroke-width="6"/>',
    star:'<path d="M76 40L80 34" stroke="#fffada" stroke-width="6"/>'
  };
  return `<svg class="pal" role="img" aria-label="${name}" viewBox="0 0 160 164" style="fill:${fill};stroke:${ink}" stroke-width="3.6" stroke-linejoin="round" stroke-linecap="round">
    <ellipse cx="80" cy="151" rx="50" ry="7" stroke="none" fill="#226944" opacity=".14"/>
    <g class="bodyPal">
    <g class="ears">${pair(ears[id])}</g>
    ${id==='star'?'':'<rect x="43" y="91" width="74" height="59" rx="28"/><ellipse cx="80" cy="129" rx="23" ry="18" fill="#fff8df" stroke="none"/>'}
    ${pair('<ellipse cx="56" cy="144" rx="15" ry="9"/>')}
    ${face}${marks[id]}
    ${pair('<ellipse cx="46" cy="94" rx="10" ry="6" fill="#ff8c80" opacity=".73" stroke="none"/>')}
    <g class="eyes">${pair('<ellipse cx="58" cy="81" rx="6.3" ry="8.2" fill="#402d27" stroke="none"/><circle cx="60" cy="78" r="2.4" stroke="none" fill="white"/>')}</g>
    <path class="smile" d="M70 93Q75 101 80 94Q85 101 90 93" stroke="#623729" fill="none"/>
    <path class="laugh" d="M70 92Q80 111 90 92Z" fill="#f27b72"/>
    ${pair('<g class="paw"><ellipse cx="43" cy="121" rx="11" ry="14" transform="rotate(-32 43 121)"/></g>')}
    <path class="confetti" d="M19 25V43M10 34H28M141 19V37M132 28H150" stroke="#f49413" stroke-width="5"/>
    </g></svg>`;
}
const nick=$('#nickname');
function renderPartner() {
  $('#portrait').innerHTML=friend(draft);
  document.querySelectorAll('#avatars button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.id===draft)));
  set('#greeting',nick.value.trim()||partners[draft][0]);
  const tooLong=Array.from(nick.value.trim()).length>12;
  $('#saveProfile').disabled=tooLong;
  set('#limit',tooLong?'昵称过长，请缩短至 12 个字符以内':'最多 12 个字符，仅保存在本机');
}
function editPartner() {
  draft=saved?.partnerId||'cat';
  nick.value=saved?.nickname||'';
  $('#profile').hidden=false;
  $('#editPartner').hidden=$('#catalog').hidden=$('#records').hidden=true;
  set('#subtitle',saved?'今天想和谁一起练？':'你好，我是你的运动伙伴');
  set('#skip',saved?'取消':'跳过，直接开始');
  set('#saveProfile',saved?'保存设置':'一起出发');
  renderPartner();
  window.scrollTo(0,0);
}
function commitPartner(skip) {
  saved={partnerId:skip?'cat':draft,nickname:skip?'':nick.value.trim(),setup:skip?'skipped':'selected'};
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
  const result=record?.result;
  if(session) home();
  $('main').hidden=$('#profile').hidden=$('#backHome').hidden=true;
  $('#landing').hidden=$('#catalog').hidden=$('#editPartner').hidden=$('#records').hidden=false;
  document.title='动小伴';
  const id=saved?.partnerId||'cat';
  $('#portrait').innerHTML=$('#smallPartner').innerHTML=friend(id);
  set('#subtitle',result==='完成'?'刚完成一组，休息一下吧':result==='中断'?'下次再练也可以':'今天，一起动一动');
  set('#greeting',saved?.nickname||partners[id][0]);
  window.scrollTo(0,0);
}
function openExercise(id) {
  playing=!reduced;
  previewRate=1;
  $('#slow').setAttribute('aria-pressed','false');
  set('#slow','0.5× 慢看');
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
  if (modal.open) closeDialog();
  else if (!$('#profile').hidden && saved) openLanding();
  else if (session && !record) promptFor('exit');
  else if (!$('main').hidden) openLanding();
  else return false;
  return true;
}
for (const [id,[name]] of Object.entries(partners)) {
  const b=document.createElement('button');
  b.dataset.id=id;
  b.innerHTML=friend(id)+name;
  b.onclick=()=>{draft=id;renderPartner()};
  $('#avatars').append(b);
}
const spaces={row:'前后留出伸臂空间',calf:'桌边原地就能练',side:'两侧留出抬腿空间'};
for (const [id,item] of Object.entries(exercises)) {
  const b=document.createElement('button');
  b.dataset.task=id;
  let thumb='';
  try {
    thumb=id==='row'?views[0][25].map(i=>paths[i]).join(''):
      lowerPoses[id][48].ids.map(i=>lowerPaths[i]).join('');
  } catch { /* The preview provides a retry action if its frames are unavailable. */ }
  b.innerHTML=`<svg aria-hidden="true" viewBox="50 55 250 280" stroke-linecap="round" stroke-linejoin="round">${thumb}</svg>
    <span>${item.name}<small>${spaces[id]}<br>30 / 60 / 120 秒</small></span><b>›</b>`;
  b.onclick=()=>openExercise(id);
  $('#cards').append(b);
}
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
if (saved) openLanding(); else editPartner();
