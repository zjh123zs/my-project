'use strict';
const $ = s => document.querySelector(s);
const modal = $('#modal'), primary = $('#primary'), secondary = $('#secondary');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const exercises = {
  row: {
    name:'后拉划船', area:'肩背训练', beat:2000, how:$('.how').textContent,
    ready:'站稳，双臂抬到肩高。', first:'肩膀放松，跟我一起数拍。',
    tips:['双肘向后拉，别耸肩。','身子保持直立，别后仰。','双臂慢慢向前还原。']
  },
  calf: {
    name:'站姿提踵', area:'小腿训练', beat:3000, orientation:'侧面示范',
    how:'双脚平行站稳，前脚掌贴地。同时抬起两侧脚跟，稍停后缓缓落下。需要支撑时可扶稳固的椅背。',
    ready:'双脚平行，站稳再开始。', first:'两边脚跟一起抬起。',
    tips:['前脚掌保持贴地。','慢慢落下，不要弹跳。','按舒服的幅度抬起脚跟。']
  },
  side: {
    name:'站姿侧抬腿', area:'臀腿训练', beat:3000, orientation:'正面镜像',
    how:'两侧留空，可扶稳固椅背。上身直立，脚尖朝前。向侧面抬腿，慢慢放回再换边。单侧抬放算一次。',
    ready:'两侧留空，先从左腿开始。', first:'跟着画面，左右交替。',
    tips:['上身保持直立，不侧倾。','脚尖朝前，慢慢收回。','站稳后再换另一侧。']
  }
};
let motion = 'row', exercise = exercises.row;
let seconds = 30, view = 0, rendered = -1, session = null, record = null;
let playing = !reduced, previewRate = 1, previewTime = 0, last = performance.now(), promptType = '', wasRunning = false;
// Only suppress the trailing click of a start gesture; ordinary pause/resume
// and the separate End control remain available.
const START_CLICK_GUARD_MS = 350;
let startedAt = -Infinity;
let recordSaved = false;
let trainingId, nextCheckpoint;
function checkpoint() {
  // Keep elapsed time only. A new WebView has a different performance.now() origin.
  nextCheckpoint = session.elapsed + 5000;
  writeProgress({id:trainingId, motion, seconds, elapsed:session.elapsed});
}
let pendingDeparture = null;
const set = (selector, value) => {
  const node = $(selector);
  if (node.textContent !== value) node.textContent = value;
};
const asClock = n => [Math.floor(n/60),n%60].map(v=>String(v).padStart(2,'0')).join(':');
const buddy = $('.buddy');
let guideKey = '', completedSets = 0, restTimer;

function coach(mood, line) {
  if (buddy.dataset.mood !== mood) { buddy.dataset.mood = mood; showMood(mood); }
  set('#message',line);
}
function encourage({preparing,paused,active,target,goal,reps}) {
  const {tips,ready,first} = exercise;
  if (paused) return coach('pause','已暂停，准备好再继续。');
  if (preparing) return coach('ready',ready);
  const left = goal-reps;
  if (left <= 2) return coach('finish',left===2?'最后两拍，我陪你！':'最后一拍，慢慢还原。');
  if (active < 5000) return coach('row',first);
  if (active >= target/2 && active < target/2+5000) return coach('row','过半啦！保持自己的节奏。');
  if (target-active <= 10000) return coach('row','快到啦，慢慢还原。');
  coach('row',tips[(Math.floor(active/5000)-1)%tips.length]);
}

// Draw the guide just below the moving joints, in the figure's own projection.
function drawGuide(pulling) {
  const key = view+'-'+pulling;
  if (key===guideKey) return;
  guideKey=key;
  $('#guide').innerHTML=guides[view].map(([start,end])=>{
    const [[x,y],[u,v]]=pulling?[start,end]:[end,start];
    const sign=Math.sign(u-x);
    const line='M'+x+' '+(y+17)+' Q'+(x+u)/2+' '+((y+v)/2+24)+' '+u+' '+(v+17);
    return '<path class="route" d="'+line+'"/>'+
      '<circle cx="'+x+'" cy="'+(y+17)+'" r="2.25"/>'+
      '<path class="tip" transform="translate('+u+' '+(v+17)+') scale('+sign+' 1) rotate(-15)" d="M-5 -4L0 0L-5 4"/>';
  }).join('');
}

function paintLegs(ms,p) {
  const calf = motion==='calf';
  const left = !calf && Math.floor(ms/exercise.beat)%2===0;
  const raising = p<.5;
  const frames = lowerPoses[motion];
  const i = Math.round((frames.length-1)*Math.min(1,p/.45,(1-p)/.45));
  const key = motion+'-'+left+'-'+i;
  if (rendered!==key) {
    const {translate,ids}=frames[i];
    const flip = left?'translate(360 0) scale(-1 1)':'';
    $('#figure').setAttribute('transform',flip+' translate('+translate+')');
    $('#figure').innerHTML=ids.map(id=>lowerPaths[id]).join('');
    rendered=key;
  }
  const guide = motion+'-'+left+'-'+raising;
  if (guideKey!==guide) {
    guideKey=guide;
    // Keep arrows clear of the heel and the entire arc of the moving shoe.
    const [start,control,end] = calf ? [[211,315],[211,301],[211,287]] :
      [[211,321],[238,319],[258,300]];
    const [a,b] = raising?[start,end]:[end,start];
    const angle=Math.atan2(b[1]-control[1],b[0]-control[0])*180/Math.PI;
    $('#guide').setAttribute('transform',left?'translate(360 0) scale(-1 1)':'');
    $('#guide').innerHTML='<path class="route" d="M'+a+' Q'+control+' '+b+'"/>'+
      '<circle cx="'+a[0]+'" cy="'+a[1]+'" r="2.25"/>'+
      '<path class="tip" transform="translate('+b+') rotate('+angle+')" d="M-5 -4L0 0L-5 4"/>';
  }
  if (calf) return raising?'抬起脚跟':'缓缓落下';
  return (left?'左腿':'右腿')+(raising?'向侧抬起':'慢慢收回');
}
function paint(ms) {
  const p = ms%exercise.beat/exercise.beat;
  if (motion!=='row') return paintLegs(ms,p);
  // One continuous pull, a short squeeze and a slightly longer return.
  const x = Math.min(1,p/.43,(1-p)/.47);
  const ease = x*x*(3-2*x);
  const frame = Math.round((views[view].length-1)*ease);
  if (rendered !== frame) {
    $('#figure').innerHTML = views[view][frame].map(i=>paths[i]).join('');
    rendered = frame;
  }
  // One prompt per half beat, including the hold at peak pull.
  const pulling = p < .5;
  drawGuide(pulling);
  return pulling ? '双肘向后拉' : '缓慢前伸';
}
function showPreview() {
  $('#preview use').setAttribute('href',playing?'#bars':'#play');
  $('#preview').setAttribute('aria-label',playing?'暂停动作预览':'播放动作预览');
  set('#preview span',playing?(previewRate===1?'动作预览':'半速预览'):'继续预览');
  const count = seconds*1000/exercise.beat;
  const total = motion==='side'?'左右各 '+count/2+' 次':'共引导 '+count+' 次';
  set('#plan','每次 '+exercise.beat/1000+' 秒 · '+total+' · 准备 3 秒');
  set('#cue',paint(previewTime));
}
function save() {
  if (!record || recordSaved) return recordSaved;
  const outcome = saveRecord(record);
  recordSaved = outcome === 'saved';
  $('#warning').hidden = recordSaved;
  let summary = '';
  if (recordSaved) {
    if (record.result === '完成') {
      const date = new Date(record.at);
      const day = date.toDateString() === new Date().toDateString() ? '今日'
        : (date.getMonth()+1)+'月'+date.getDate()+'日';
      summary = day+'已打卡 · ';
    } else {
      summary = '中断已保存，不计打卡 · ';
    }
  }
  set('#note', summary+'按完整节拍计次');
  if (!recordSaved) {
    const errors = {
      corrupt:'历史格式异常，本组未保存。可在历史记录中确认清空后重试。',
      unavailable:'暂时无法读取历史，本组未保存。',
      conflict:'记录编号冲突，已保留旧记录，本组未保存。',
      failed:'本组未保存，请检查设备存储空间后重试。'
    };
    set('#saveError',errors[outcome]);
  }
  return recordSaved;
}

function renderEntries(rows, grouped, showState = true) {
  const details = $('#entries');
  details.replaceChildren();
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  let previousDay = '';
  for (const item of rows) {
    const row = document.createElement('div');
    const label = document.createElement('div');
    const info = document.createElement('b');
    const date = document.createElement('small');
    row.className = 'entry';
    row.dataset.result = item.result;
    const name = Object.prototype.hasOwnProperty.call(exercises,item.motion)
      ? exercises[item.motion].name : '未知动作';
    label.textContent = name;
    if (showState) {
      const badge = document.createElement('span');
      badge.className = 'statusTag';
      badge.textContent = '已' + item.result;
      label.append(badge);
    }
    const when = new Date(item.at);
    const day = when.toLocaleDateString('zh-CN', {year:'numeric', month:'long', day:'numeric'});
    if (grouped && previousDay !== day) {
      const key = when.toDateString();
      row.dataset.day = key === today.toDateString() ? '今天'
        : key === yesterday.toDateString() ? '昨天' : day;
    }
    previousDay = day;
    date.textContent = when.toLocaleTimeString('zh-CN', {hourCycle:'h23',hour:'2-digit',minute:'2-digit'});
    label.append(date);
    const count = recordedCount(item);
    const duration = document.createElement('span');
    duration.textContent = '跟练时长 ' + asClock(Math.floor(item.ms/1000));
    info.textContent = '本组引导 ' + (count === null ? '次数未知' : count + ' 次');
    row.append(label, info, duration);
    details.append(row);
  }
}

// Every result-page navigation must pass this gate. Retain the exact same
// result until it is saved successfully or the user explicitly discards it.
function leaveResult(destination) {
  if (!record || recordSaved) {
    destination();
    return;
  }
  if (modal.open) return;
  pendingDeparture = destination;
  promptFor('discard');
}
function settle() {
  if (record) return;
  window.testRecorder?.event('training_result',session.result,{active_ms:session.active,reps:session.reps});
  if (session.result==='取消') {
    writeProgress(null);
    playing=false;
    returnToPreview();
    syncScreen();
    return;
  }
  record = session.toRecord(motion, trainingId, Date.now());
  recordSaved = false;
  window.scrollTo(0,0);
  page('result');
  const done = record.result==='完成';
  $('.stage').classList.add('settled');
  set('#title',done?'训练完成':'提前结束');
  set('#status',exercise.name);
  set('#resultMotion', exercise.name);
  set('#resultState', done ? '已完成' : '已中断');
  $('#resultState').dataset.result = record.result;
  if (done) {
    completedSets++;
    coach('happy',completedSets===1?'这一组完成啦，真棒！':'第 '+completedSets+' 组完成啦，击掌！');
    restTimer=setTimeout(()=>coach('happy',completedSets%2?'放松一下，歇一会儿吧。':'喝口水，按自己的节奏来。'),4500);
  } else {
    coach('stop','本组已中断，歇一会儿吧。');
  }
  set('#timeLabel','跟练时长');
  set('#countLabel','引导次数');
  set('#primary span','再练一组');
  set('#secondary','返回首页');
  $('#primary use').setAttribute('href','#play');
  $('#records').hidden = false;
  save();
  writeProgress(null);
}
function update(now) {
  if (!session || record) return;
  session.tick(now);
  const {preparing,elapsed,active,target,paused,reps,goal,result} = session;
  if (!result && !paused && elapsed >= nextCheckpoint) checkpoint();
  if (document.body.dataset.preparing !== String(preparing)) {
    document.body.dataset.preparing = String(preparing);
    $('#countdown').hidden = !preparing;
    $('#stats').hidden = preparing;
    set('#secondary', preparing ? '取消准备' : '结束跟练');
  }
  if (preparing) {
    $('#countdown').dataset.paused = String(paused);
    set('#countdown', paused ? '已暂停' : String(Math.ceil((PREP-elapsed)/1000)));
  }
  window.testRecorder?.training(preparing,paused,active,reps);
  const pose = paint(active);
  if (!reduced && !paused) buddy.style.setProperty('--beat',String((1-Math.cos(2*Math.PI*active/session.beat))/2));
  set('#status',paused?'已暂停':preparing?'准备中':'跟练中');
  if (!result) set('#cue',paused ? (preparing ? '继续后重新倒数 3 秒' : '已暂停') : preparing ? '准备好，跟我一起动' : pose);
  set('#timeLabel',preparing?'准备倒计时':'剩余时间');
  set('#time',result?asClock(Math.floor(active/1000)):asClock(Math.ceil((preparing?PREP-elapsed:target-active)/1000)));
  if ($('#count').dataset.reps !== String(reps)) {
    $('#count').dataset.reps = String(reps);
    $('#count').innerHTML = reps+'<span> / '+goal+' 次</span>';
  }
  $('progress').value = active/target;
  set('#note','剩余 '+(goal-reps)+' 次引导 · 每次 '+session.beat/1000+' 秒');
  if (!result) encourage(session);
  set('#primary span',paused?'继续训练':'暂停训练');
  const icon = paused?'#play':'#bars';
  if ($('#primary use').getAttribute('href')!==icon) $('#primary use').setAttribute('href',icon);
  if (result) settle();
}
// WebView can show a focus ring on return even after a touch-only interaction.
let keyboardNavigation = false;
document.addEventListener('pointerdown', () => { keyboardNavigation = false; }, true);
document.addEventListener('keydown', event => {
  if (['Tab','Enter',' ','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(event.key)) {
    keyboardNavigation = true;
  }
}, true);
function releaseTouchFocus() {
  if (!keyboardNavigation && document.activeElement === primary) primary.blur();
}
function start(progress = null) {
  if (modal.open || primary.disabled || (session && !record)) return;
  startedAt = performance.now();
  page('training');
  clearTimeout(restTimer);
  $('.stage').classList.remove('settled');
  $('#backHome').hidden = $('#slow').hidden = true;
  window.scrollTo(0,0);
  if (keyboardNavigation) primary.focus({preventScroll:true});
  else releaseTouchFocus();
  session = new Session(seconds,startedAt,exercise.beat);
  trainingId = progress?.id || crypto.randomUUID?.() || Date.now()+'-'+Math.random();
  if (progress) {
    session.elapsed = progress.elapsed;
    session.paused = true;
    startedAt = -Infinity;
  } else {
    window.testRecorder?.event('training_start',motion,{duration_s:seconds});
  }
  checkpoint();
  record = null;
  recordSaved = false;
  $('#count').dataset.reps = '';
  set('#title',exercise.name);
  set('#countLabel','已引导');
  set('#secondary','结束');
  $('#setup').hidden = $('#records').hidden = $('#preview').hidden = $('#warning').hidden = true;
  $('#status').hidden = $('#stats').hidden = secondary.hidden = false;
  update(performance.now());
}
function resetTrainingView() {
  $('#countdown').hidden = true;
  clearTimeout(restTimer);
  $('.stage').classList.remove('settled');
  $('#backHome').hidden = $('#slow').hidden = false;
  buddy.style.setProperty('--beat','0');
  session = record = null;
  recordSaved = false;
  pendingDeparture = null;
  startedAt = -Infinity;
  last = performance.now();
  previewTime = 0;
  $('#setup').hidden = $('#preview').hidden = false;
  $('#status').hidden = $('#stats').hidden = secondary.hidden = $('#warning').hidden = true;
  coach('idle','准备好了吗？我来帮你数拍！');
  set('#title',exercise.name);
  set('#primary span','开始跟练');
  $('#primary use').setAttribute('href','#play');
  showPreview();
}
function returnToPreview() {
  page('preview');
  resetTrainingView();
}
function pause() {
  if (!session || record) return;
  session.pause(performance.now());
  if (!session.result) checkpoint();
  update(performance.now());
}
function promptFor(type) {
  // Pausing can settle a session at the exact completion boundary. Do not
  // open an exit dialog over a finished result or log a nonexistent dialog.
  if (type === 'exit') {
    if (!session || record || modal.open) return;
    wasRunning = !session.paused;
    pause();
    if (record) return;
  }
  window.testRecorder?.event('dialog_open',type);
  promptType = type;
  modal.dataset.kind = type;
  $('#confirm').hidden=false;
  if (type==='clear') {
    set('#modalTitle','确定清空全部训练记录？');
    set('#details','已完成、已中断及异常记录都将删除，无法撤销。资料、伙伴和偏好会保留。');
    set('#cancel','取消');
    set('#end','确认清空');
  } else if (type==='resetPreferences') {
    set('#modalTitle','恢复默认偏好？');
    set('#details','时长将恢复为 30 秒，三个动作按原顺序轮换。伙伴、昵称和训练记录会保留。');
    set('#cancel','取消');
    set('#end','恢复默认');
  } else if (type === 'discard') {
    set('#modalTitle','训练记录尚未保存');
    set('#details','离开结算页后将无法恢复本组记录。你可以取消离开，重试保存，或确认放弃。');
    set('#cancel','返回结果，重试保存');
    set('#end','放弃记录并离开');
  } else {
    set('#end',session.preparing ? '确认退出' : '确认结束');
    set('#modalTitle',session.preparing ? '确定退出准备？' : '结束本次训练？');
    set('#details',session.preparing?'本次不会产生运动记录。':'当前进度已暂停。现在结束将记为中断，只保留有效跟练时间与完整引导次数。');
    set('#cancel',wasRunning ? (session.preparing ? '重新准备' : '继续训练') : '返回暂停页');
  }
  if (!modal.open) modal.showModal();
  modal.scrollTop=0;
  syncScreen();
}
function closeDialog(quit=false) {
  if (!modal.open) return;
  window.testRecorder?.event('dialog_close',promptType+':'+(quit?'confirm':'cancel'));
  if (promptType==='clear') {
    if (quit) {
      if (!clearHistory()) { set('#details','清空失败，请检查存储权限后重试。'); return; }
      renderCalendar();
      if (recordSaved) set('#note','训练记录已清空');
      recordFilter = '';
      showHistory();
    }
  }
  modal.close();
  const type = promptType;
  promptType = '';
  if (type === 'resetPreferences') {
    if (quit) applyPreferences({},'reset');
  } else if (type === 'discard') {
    const destination = pendingDeparture;
    pendingDeparture = null;
    if (quit) destination?.();
  } else if (type==='exit') {
    if (quit) session.stop(performance.now());
    else if (wasRunning && !document.hidden) session.resume(performance.now());
    update(performance.now());
  }
  syncScreen();
}
$('#records').onclick = () => openJournal();
$('#close').onclick = $('#cancel').onclick = ()=>closeDialog();
$('#end').onclick = ()=>closeDialog(true);
modal.oncancel = e=>{ e.preventDefault(); closeDialog(); };
$('#retry').onclick = save;
$('#clear').onclick = ()=>promptFor('clear');
primary.onclick = ()=>{
  if (modal.open || primary.disabled) return;
  if (record) return leaveResult(start);
  if (!session) return start();
  if (performance.now() - startedAt < START_CLICK_GUARD_MS) return;
  if (session.paused) { session.resume(performance.now()); update(performance.now()); }
  else pause();
};
secondary.onclick = ()=>record?openLanding():promptFor('exit');
$('#preview').onclick = ()=>{ playing=!playing; showPreview(); };
$('#slow').onclick = ()=>{
  previewRate = previewRate === 1 ? 0.5 : 1;
  $('#slow').setAttribute('aria-pressed',previewRate===.5);
  set('#slow',previewRate===.5?'0.5 ×':'1.0 ×');
  showPreview();
};
const angles = document.querySelectorAll('[data-view]');
function selectExercise(id) {
  if (session) return;
  motion=id;
  exercise=exercises[id];
  $('.stage').dataset.motion=id;
  $('#orientation').hidden=id==='row';
  $('#angle').hidden=id!=='row';
  set('#orientation',exercise.orientation || '');
  set('#title',exercise.name);
  set('#area',exercise.area);
  set('.how',exercise.how);
  document.title=exercise.name+' · 动小伴';
  $('#actor').setAttribute('aria-label',exercise.name+'，'+exercise.how);
  $('#actor').setAttribute('viewBox',id==='row'?(view===2?'60 66 240 268':'49 66 240 268'):'60 53 240 284');
  $('.shadow').classList.toggle('front',id==='row' && view===2);
  $('#figure').removeAttribute('transform');
  $('#guide').removeAttribute('transform');
  guideKey='';
  rendered=-1;
  previewTime=0;
  last=performance.now();
  showPreview();
}
angles.forEach(btn=>btn.onclick=()=>{
  view=Number(btn.dataset.view);
  angles.forEach(b=>b.setAttribute('aria-pressed',b===btn));
  $('#actor').setAttribute('viewBox',view===2?'60 66 240 268':'49 66 240 268');
  $('.shadow').classList.toggle('front',view===2);
  rendered=-1;
  paint(session?session.active:previewTime);
});
document.querySelectorAll('[data-seconds]').forEach(btn=>btn.onclick=()=>{
  updateTodayTime(Number(btn.dataset.seconds));
  showPreview();
});
// Android exposes this control bridge only to the bundled top-level page.
const screenBridge = window === window.top && window.bridge
  && typeof window.bridge.postMessage === 'function' ? window.bridge : null;
let lastScreenState;
function syncScreen() {
  if (!screenBridge) return;
  const visible = !document.hidden && !modal.open && !$('main').hidden && !primary.disabled;
  const active = visible && (session ? !record && !session.paused && !session.result : playing);
  const state = active ? 'ACTIVE' : 'IDLE';
  if (lastScreenState !== state) {
    screenBridge.postMessage(state);
    lastScreenState = state;
  }
}
if (screenBridge) {
  screenBridge.addEventListener('message', event => {
    const data = event && event.data;
    if (data === 'PAUSE') { window.testRecorder?.event('app_background'); interrupt(); }
    else if (data === 'FOREGROUND') {
      if (session?.paused && !record) releaseTouchFocus();
      window.testRecorder?.event('app_foreground');
      lastScreenState = null;
      syncScreen();
    } else if (typeof data === 'string' && data.startsWith('TEST_EXPORT_')) {
      window.testRecorder?.exportResult(data);
    } else if (data === 'BACK') {
      const handled = typeof handleBack === 'function' && handleBack();
      screenBridge.postMessage(handled ? 'BACK_HANDLED' : 'BACK_UNHANDLED');
    }
  });
  const startScreenBridge = () => {
    lastScreenState = null;
    screenBridge.postMessage('READY');
    syncScreen();
  };
  if (document.readyState === 'complete') startScreenBridge();
  else document.addEventListener('DOMContentLoaded', startScreenBridge, {once:true});
}
function interrupt() {
  if (session && !record) releaseTouchFocus();
  if (!session && playing && !$('main').hidden && !primary.disabled) {
    playing=false;
    showPreview();
  }
  wasRunning=false;
  if (promptType==='exit') set('#cancel','返回暂停页');
  pause();
  syncScreen();
}
document.addEventListener('visibilitychange',()=>{ if(document.hidden) interrupt(); last=performance.now(); });
window.addEventListener('pagehide',interrupt);
function animate(now) {
  if (!document.hidden && !modal.open && document.body.dataset.screen==='home') animateToday(now);
  if (!document.hidden && !modal.open && !$('main').hidden) {
    if (session) update(now);
    else if (playing) {
      previewTime += Math.max(0,now-last)*previewRate;
      set('#cue',paint(previewTime));
    }
  }
  last=now;
  syncScreen();
  requestAnimationFrame(animate);
}
try {
  if (typeof lowerPoses==='undefined' || typeof lowerPaths==='undefined') throw Error('Missing lower frames');
  selectExercise('row');
  primary.disabled=false;
  requestAnimationFrame(animate);
} catch {
  set('#cue','示范加载失败');
  set('#message','请确认 frames.js 和 lower-frames.js 在同一目录，重新打开页面。');
  $('#replay').onclick=()=>location.reload();
  set('#replay','重新加载');
  $('#preview').hidden=$('#angle').hidden=$('#slow').hidden=true;
}
