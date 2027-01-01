'use strict';

// Personal data is separate from the nickname the user gives their companion.
// Never pass field values, filenames, image data or selected dates to the recorder.
const userKey = 'movemate.user.v1';
const genders = ['private','female','male'];
const nameLength = text => Array.from(text).length;
function readUser() {
  const blank = {name:'',address:'',gender:'private',avatar:''};
  try {
    const data = JSON.parse(localStorage.getItem(userKey));
    if (data?.version !== 1) return blank;
    for (const key of ['name','address']) {
      if (typeof data[key] === 'string' && nameLength(data[key]) <= 12)
        blank[key] = data[key].trim();
    }
    if (genders.includes(data.gender)) blank.gender = data.gender;
    if (typeof data.avatar === 'string' && data.avatar.length <= 160000 &&
        /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(data.avatar))
      blank.avatar = data.avatar;
  } catch { /* No profile is required to train. */ }
  return blank;
}
let userInfo = readUser();
let userDraft = null;
let imageGeneration = 0;
let calendarDay = '';

function addressUser(text) {
  const name = userInfo.address || userInfo.name;
  return name ? name + '，' + text : text;
}

function showAvatar(node, name, avatar) {
  const fallback = () => { node.textContent = Array.from(name.trim()).pop() || '我'; };
  if (!avatar) return fallback();
  const img = document.createElement('img');
  img.alt = '';
  img.onerror = () => { if (node.firstChild === img) fallback(); };
  img.src = avatar;
  node.replaceChildren(img);
}

// Render counts from saved sessions, never from taps, previews or unsaved results.
function renderCalendar(now = new Date()) {
  const {state, rows} = readHistory();
  const available = state !== 'corrupt' && state !== 'unavailable';
  const {count, total, days} = weekSummary(rows,now);
  const monthDay = d => (d.getMonth()+1) + '/' + d.getDate();
  calendarDay = now.toDateString();
  set('#totalDays', available ? String(total) : '—');
  set('#countRule', !available ? '训练记录暂不可读，请查看详情' : state==='partial'
    ? '只统计可读取的完成记录' : '完成一组就打卡，同一天只计一次');
  set('#weekCount', available ? '本周已运动 ' + count + ' 天' : '暂时无法读取运动记录');
  set('#weekRange', monthDay(days[0].date) + ' – ' + monthDay(days[6].date));
  const grid = $('#weekGrid');
  grid.replaceChildren();
  days.forEach(({date, today, future, completed, rows:entries}, i) => {
    const day = document.createElement('button');
    const full = (date.getMonth()+1)+'月'+date.getDate()+'日';
    const weekday = '一二三四五六日'[i];
    const status = !available ? '暂不可读' : future ? '尚未到来' : completed ? '已打卡'
      : entries.length ? '有中断记录，未打卡' : '未打卡';
    day.disabled = future || !available;
    day.setAttribute('aria-label', full+' 周'+weekday+(today?' 今天':'')+' '+status);
    day.classList.toggle('done', completed);
    if (today) day.setAttribute('aria-current','date');
    const value = completed ?
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4.5 4.5L19 7"/></svg>' : date.getDate();
    day.innerHTML = '<span>'+(today?'今':weekday)+'</span><b>'+value+'</b>';
    day.onclick = () => {
      if (day.disabled || modal.open) return;
      const done = entries.filter(item => item.result === '完成').length;
      const message = entries.length
        ? '已完成 ' + done + ' 组 · 已中断 ' + (entries.length - done) + ' 组'
        : '当天还没有训练记录。';
      openJournal({title:full+'训练记录', entries, message});
    };
    grid.append(day);
  });
}

function openAccount() {
  imageGeneration++;
  userDraft = null;
  $('#avatarFile').value = '';
  $('#draftAvatar').replaceChildren();
  page('account');
  set('#myName',userInfo.name || '未设置昵称');
  set('#myPartner','运动伙伴 · '+(saved?.nickname || partners[saved?.partnerId || 'cat'][0]));
  showAvatar($('#userAvatar'),userInfo.name,userInfo.avatar);
  renderCalendar();
  window.scrollTo(0,0);
}

function chooseGender(value) {
  userDraft.gender=value;
  document.querySelectorAll('[data-gender]').forEach(b=>
    b.setAttribute('aria-pressed',String(b.dataset.gender===value)));
}
function editMessage(text='') {
  set('#personalWarning',text);
  $('#personalWarning').hidden=!text;
}
function previewAvatar() {
  showAvatar($('#draftAvatar'),$('#userName').value,userDraft.avatar);
  $('#removeAvatar').hidden=!userDraft.avatar;
}
function openAccountEdit() {
  userDraft = {...userInfo};
  page('accountEdit');
  $('#userName').value=userDraft.name;
  $('#callName').value=userDraft.address;
  $('#saveAccount').disabled=false;
  chooseGender(userDraft.gender);
  previewAvatar();
  editMessage();
  window.scrollTo(0,0);
}
function saveAccount() {
  if (!userDraft || $('#saveAccount').disabled) return;
  const name=$('#userName').value.trim();
  const address=$('#callName').value.trim();
  if (nameLength(name)>12 || nameLength(address)>12) {
    editMessage('昵称和称呼各限 12 个字符，请缩短后再保存。');
    (nameLength(name)>12 ? $('#userName') : $('#callName')).focus();
    return;
  }
  const next={...userDraft,name,address};
  try {
    localStorage.setItem(userKey,JSON.stringify({version:1,...next}));
  } catch {
    editMessage('资料未保存，原资料仍保留。请检查存储空间或恢复默认头像后重试。');
    return;
  }
  userInfo=next;
  userDraft=null;
  $('#draftAvatar').replaceChildren();
  $('#avatarFile').value='';
  openLanding();
}

// Only persist a small re-encoded square thumbnail. Neither the file nor its
// name, original EXIF metadata or picker URI is serialized.
async function avatarThumbnail(file) {
  if (!/^image\/(jpeg|png|webp)$/i.test(file.type)) throw Error('请选择 JPG、PNG 或 WebP 图片。');
  if (file.size > 12*1024*1024) throw Error('图片太大，请选择 12 MB 以内的头像。');
  const image=new Image();
  const url=URL.createObjectURL(file);
  try {
    await new Promise((resolve,reject)=>{
      image.onload=resolve;
      image.onerror=()=>reject(Error('读不到这张图片，请换一张。'));
      image.src=url;
    });
    const w=image.naturalWidth,h=image.naturalHeight,size=Math.min(w,h);
    if (!size || w*h>40000000) throw Error('图片尺寸不合适，请选择小一些的图片。');
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=192;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='#d4f0e4';
    ctx.fillRect(0,0,192,192);
    ctx.drawImage(image,(w-size)/2,(h-size)/2,size,size,0,0,192,192);
    const data=canvas.toDataURL('image/jpeg',0.86);
    if (!data.startsWith('data:image/jpeg;base64,') || data.length>160000)
      throw Error('头像处理失败，请换一张。');
    return data;
  } finally {
    URL.revokeObjectURL(url);
  }
}
$('#avatarFile').onchange=async function() {
  const file=this.files?.[0];
  if (!userDraft || !file) return;
  this.value='';
  const generation=++imageGeneration;
  $('#saveAccount').disabled=true;
  editMessage('正在处理头像…');
  try {
    const thumbnail=await avatarThumbnail(file);
    if (generation!==imageGeneration || !userDraft) return;
    userDraft.avatar=thumbnail;
    previewAvatar();
    editMessage();
  } catch (error) {
    if (generation===imageGeneration) editMessage(error.message || '头像处理失败，请换一张。');
  } finally {
    if (generation===imageGeneration) $('#saveAccount').disabled=false;
  }
};
$('#pickAvatar').onclick=()=>$('#avatarFile').click();
$('#removeAvatar').onclick=()=>{
  imageGeneration++;
  userDraft.avatar='';
  $('#saveAccount').disabled=false;
  previewAvatar();
  editMessage();
};
$('#userName').oninput=()=>{ if (!userDraft.avatar) previewAvatar(); };
document.querySelectorAll('[data-gender]').forEach(b=>b.onclick=()=>chooseGender(b.dataset.gender));
$('#accountEntry').onclick=openAccount;
$('#accountBack').onclick=()=>openLanding();
$('#editAccount').onclick=openAccountEdit;
$('#editBack').onclick=openAccount;
$('#saveAccount').onclick=saveAccount;
const recordTabs = { tabAll:'', tabDone:'完成', tabStop:'中断' };
let journalSource;
let recordFilter = '';

function openJournal(day) {
  journalSource = { screen:document.body.dataset.screen, scroll:window.scrollY || 0 };
  page('journal');
  $('#recordTabs').hidden = !!day;
  $('#clear').hidden = true;
  recordFilter = '';
  if (day) {
    set('#journalTitle', day.title);
    set('#recordSummary', day.message);
    renderEntries(day.entries, false);
  } else {
    showHistory();
  }
  window.scrollTo(0, 0);
  $('#journalBack').focus({preventScroll:true});
}

function closeJournal() {
  page(journalSource.screen);
  window.scrollTo(0, journalSource.scroll);
  journalSource = null;
}

function showHistory() {
  const {state, rows, invalid} = readHistory();
  const messages = {
    empty:'暂无记录，完成一组后就能在这里看到。',
    partial:'有 ' + invalid + ' 条异常记录已保留，暂时无法显示。',
    corrupt:'历史格式异常，原记录已保留。可确认清空全部训练记录后重试。',
    unavailable:'无法读取本机记录，请检查存储权限后重新打开。'
  };
  set('#journalTitle', '历史记录');
  $('#clear').hidden = state === 'empty' || state === 'unavailable';
  for (const [id, value] of Object.entries(recordTabs)) {
    $('#' + id).setAttribute('aria-pressed', String(value === recordFilter));
  }
  const visible = rows.filter(row => !recordFilter || row.result === recordFilter);
  const stats = visible.length
    ? '共 ' + visible.length + ' 组 · 累计打卡 ' + weekSummary(rows, new Date()).total + ' 天'
    : '暂无' + recordFilter + '记录';
  const summary = ['ok','partial'].includes(state) ? stats : '';
  set('#recordSummary', [summary, messages[state]].filter(Boolean).join(' · '));
  renderEntries(visible.sort((a,b) => b.at - a.at), true, !recordFilter);
}

for (const [id, value] of Object.entries(recordTabs)) {
  $('#' + id).onclick = () => {
    recordFilter = value;
    showHistory();
  };
}
$('#journalBack').onclick = closeJournal;
$('#allRecords').onclick = () => openJournal();
