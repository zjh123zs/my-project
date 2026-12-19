'use strict';
const $ = s => document.querySelector(s);
const modal = $('#modal'), primary = $('#primary'), secondary = $('#secondary');
const storageKey = 'movemate.row.v1';
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
let seconds = 20, view = 0, rendered = -1, session = null, record = null;
let playing = !reduced, previewRate = 1, previewTime = 0, last = performance.now(), promptType = '', wasRunning = false;
const set = (selector, value) => {
  const node = $(selector);
  if (node.textContent !== value) node.textContent = value;
};
const asClock = n => [Math.floor(n/60),n%60].map(v=>String(v).padStart(2,'0')).join(':');
const buddy = $('.buddy');
let guideKey = '', completedSets = 0, restTimer;

function coach(mood, line) {
  if (buddy.dataset.mood !== mood) buddy.dataset.mood = mood;
  set('#message',line);
}
const tips = ['双肘向后拉，别耸肩。','身子保持直立，别后仰。','双臂慢慢向前还原。'];
function encourage({preparing,paused,active,target,goal,reps}) {
  if (paused) return coach('pause','已暂停，准备好再继续。');
  if (preparing) return coach('ready','站稳，双臂抬到肩高。');
  const left = goal-reps;
  if (left <= 2) return coach('finish',left===2?'最后两拍，我陪你！':'最后一拍，慢慢还原。');
  if (active < 5000) return coach('row','肩膀放松，跟我一起数拍。');
  if (active >= target/2 && (goal===10 || active < target/2+5000)) return coach('row','过半啦！保持自己的节奏。');
  if (target-active <= 10000) return coach('row','快到啦，前伸时慢一点。');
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

function paint(ms) {
  // One continuous pull, a short squeeze and a slightly longer return.
  const p = ms%BEAT/BEAT;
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
  set('#plan','每轮 2 秒 · 共引导 '+seconds/2+' 次 · 准备 3 秒');
  set('#cue',paint(previewTime));
}
function historyList() {
  const data = JSON.parse(localStorage.getItem(storageKey) || '[]');
  if (!Array.isArray(data) || data.some(r=>!r || typeof r.id!=='string' || !Number.isFinite(r.ms) ||
    !Number.isFinite(r.at) || !['完成','中断'].includes(r.result))) throw Error('记录格式异常');
  return data;
}
function save() {
  try {
    const rows = historyList().filter(r=>r.id!==record.id);
    localStorage.setItem(storageKey,JSON.stringify([record,...rows].slice(0,10)));
    $('#warning').hidden = true;
    set('#note','已保存至本机 · 次数按引导节拍计算');
  } catch {
    $('#warning').hidden = false;
    set('#note','次数按引导节拍计算');
  }
}
function settle() {
  if (record) return;
  if (session.result==='取消') return home();
  record = {id:crypto.randomUUID?.() || Date.now()+'-'+Math.random(),at:Date.now(),ms:session.active,result:session.result};
  const done = record.result==='完成';
  set('#title',done?'训练完成':'提前结束');
  set('#status','后拉划船');
  set('#cue',done?'完成本组':'本组已停止');
  if (done) {
    completedSets++;
    coach('happy',completedSets===1?'这一组完成啦，真棒！':'第 '+completedSets+' 组完成啦，击掌！');
    restTimer=setTimeout(()=>coach('happy',completedSets%2?'放松肩膀，歇一会儿吧。':'喝口水，按自己的节奏来。'),4500);
  } else {
    coach('stop','先休息，想练时我还在。');
  }
  set('#timeLabel','跟练时长');
  set('#countLabel','引导次数');
  set('#primary span','再练一组');
  set('#secondary','返回');
  $('#primary use').setAttribute('href','#play');
  $('#records').hidden = false;
  save();
}
function update(now) {
  if (!session || record) return;
  session.tick(now);
  const {preparing,elapsed,active,target,paused,reps,goal,result} = session;
  const pose = paint(active);
  set('#status',paused?'已暂停':preparing?'准备中':'跟练中');
  if (!result) set('#cue',paused?'已暂停':preparing?'准备 · '+Math.ceil((PREP-elapsed)/1000):pose);
  set('#timeLabel',preparing?'准备倒计时':'剩余时间');
  set('#time',result?asClock(Math.floor(active/1000)):asClock(Math.ceil((preparing?PREP-elapsed:target-active)/1000)));
  if ($('#count').dataset.reps !== String(reps)) {
    $('#count').dataset.reps = String(reps);
    $('#count').innerHTML = reps+'<span> / '+goal+' 次</span>';
  }
  $('progress').value = active/target;
  set('#note','剩余 '+(goal-reps)+' 次引导 · 每轮 2 秒');
  if (!result) encourage(session);
  set('#primary span',paused?'继续训练':'暂停训练');
  const icon = paused?'#play':'#bars';
  if ($('#primary use').getAttribute('href')!==icon) $('#primary use').setAttribute('href',icon);
  if (result) settle();
}
function start() {
  clearTimeout(restTimer);
  $('#choose').hidden = $('#slow').hidden = true;
  primary.focus({preventScroll:true});
  session = new Session(seconds,performance.now());
  record = null;
  $('#count').dataset.reps = '';
  set('#title','后拉划船');
  set('#countLabel','已引导');
  set('#secondary','结束');
  $('#setup').hidden = $('#records').hidden = $('#preview').hidden = $('#warning').hidden = true;
  $('#status').hidden = $('#stats').hidden = secondary.hidden = false;
  update(performance.now());
}
function home() {
  clearTimeout(restTimer);
  $('#choose').hidden = $('#slow').hidden = false;
  session = record = null;
  last = performance.now();
  previewTime = 0;
  $('#setup').hidden = $('#records').hidden = $('#preview').hidden = false;
  $('#status').hidden = $('#stats').hidden = secondary.hidden = $('#warning').hidden = true;
  coach('idle','准备好了吗？我来帮你数拍！');
  set('#title','后拉划船');
  set('#primary span','开始训练');
  $('#primary use').setAttribute('href','#play');
  showPreview();
}
function pause() {
  if (!session || record) return;
  session.pause(performance.now());
  update(performance.now());
}
function promptFor(type) {
  promptType = type;
  $('#confirm').hidden = type==='history';
  if (type==='history') {
    set('#modalTitle','训练记录');
    const details = $('#details');
    details.replaceChildren();
    try {
      const rows = historyList();
      details.textContent = rows.length?'仅保留本机最近 10 条，次数按引导节拍计算。':'暂无记录，完成一组后就能在这里看到。';
      for (const r of rows) {
        const row = document.createElement('div'), label = document.createElement('div'), info = document.createElement('b');
        row.className='entry';
        label.textContent = '后拉划船 · '+r.result;
        const date = document.createElement('small');
        date.textContent = new Date(r.at).toLocaleString('zh-CN',{hour12:false});
        label.append(date);
        info.textContent = asClock(Math.floor(r.ms/1000))+' · '+Math.floor(r.ms/BEAT)+' 次';
        row.append(label,info);
        details.append(row);
      }
    } catch { details.textContent = '无法读取本机记录，请检查浏览器存储设置。'; }
  } else {
    wasRunning = !session.paused;
    pause();
    if (record) return;
    set('#modalTitle','结束本次训练？');
    set('#details',session.preparing?'还在准备中，退出不会生成训练记录。':'当前进度已暂停。现在结束将记为中断，只保留有效跟练时间与完整引导次数。');
    set('#cancel',wasRunning?'继续训练':'返回暂停页');
  }
  modal.showModal();
}
function closeDialog(quit=false) {
  modal.close();
  if (promptType==='exit') {
    if (quit) session.stop(performance.now());
    else if (wasRunning && !document.hidden) session.resume(performance.now());
    update(performance.now());
  }
  promptType = '';
}
$('#records').onclick = ()=>promptFor('history');
$('#close').onclick = $('#cancel').onclick = ()=>closeDialog();
$('#end').onclick = ()=>closeDialog(true);
modal.oncancel = e=>{ e.preventDefault(); closeDialog(); };
$('#retry').onclick = save;
$('#choose').onclick = start;
primary.onclick = ()=>{
  if (!session || record) return start();
  if (session.paused) { session.resume(performance.now()); update(performance.now()); }
  else pause();
};
secondary.onclick = ()=>record?home():promptFor('exit');
$('#preview').onclick = ()=>{ playing=!playing; showPreview(); };
$('#slow').onclick = ()=>{
  previewRate = previewRate === 1 ? 0.5 : 1;
  $('#slow').setAttribute('aria-pressed',previewRate===.5);
  set('#slow',previewRate===.5?'1× 原速':'0.5× 慢看');
  showPreview();
};
const angles = document.querySelectorAll('[data-view]');
angles.forEach(btn=>btn.onclick=()=>{
  view=Number(btn.dataset.view);
  angles.forEach(b=>b.setAttribute('aria-pressed',b===btn));
  $('#actor').setAttribute('viewBox',view===2?'60 66 240 268':'49 66 240 268');
  $('.shadow').classList.toggle('front',view===2);
  rendered=-1;
  paint(session?session.active:previewTime);
});
document.querySelectorAll('[data-seconds]').forEach(btn=>btn.onclick=()=>{
  seconds=Number(btn.dataset.seconds);
  document.querySelectorAll('[data-seconds]').forEach(b=>b.setAttribute('aria-pressed',b===btn));
  showPreview();
});
function interrupt() {
  wasRunning=false;
  if (promptType==='exit') set('#cancel','返回暂停页');
  pause();
}
document.addEventListener('visibilitychange',()=>{ if(document.hidden) interrupt(); last=performance.now(); });
window.addEventListener('pagehide',interrupt);
function animate(now) {
  if (!document.hidden && !modal.open) {
    if (session) update(now);
    else if (playing) {
      previewTime += Math.max(0,now-last)*previewRate;
      set('#cue',paint(previewTime));
    }
  }
  last=now;
  requestAnimationFrame(animate);
}
try {
  showPreview();
  $('#choose').disabled=primary.disabled=false;
  requestAnimationFrame(animate);
} catch {
  set('#cue','示范加载失败');
  set('#message','请确认 frames.js 在同一目录，重新打开页面。');
  $('#preview').hidden=$('#angle').hidden=$('#slow').hidden=true;
}
