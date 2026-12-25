'use strict';
// Local, opt-in, anonymous interaction logging. No free text or identifiers from the profile.
(() => {
  const key='movemate.usability.v1', cap=8000;
  const panel=document.querySelector('#testPanel'), brand=document.querySelector('.brand');
  const status=document.querySelector('#testStatus'), startButton=document.querySelector('#testStart');
  const endButton=document.querySelector('#testEnd'), exportButton=document.querySelector('#testExport');
  const prefix='session_id,seq,elapsed_ms,event,page,target,duration_s,active_ms,reps';
  const controlIds=new Set(['backHome','skipWelcome','records','meet','editPartner','saveProfile','skip','watchToday','startToday','replay','preview','slow','primary','secondary','retry','license','close','clear','end','cancel']);
  let run=null, taps=0, firstTap=0, phase='', exporting=false, storageError=false, lastScroll=0;
  try {
    const value=JSON.parse(localStorage.getItem(key));
    if(value && Array.isArray(value.rows) && typeof value.id==='string') run=value;
  } catch {}
  function persist() {
    try { localStorage.setItem(key,JSON.stringify(run)); }
    catch { storageError=true; }
  }
  function event(type,target='',detail={}) {
    if(!run?.active) return;
    if(type==='training_start') phase='';
    if(run.rows.length>=cap-1 && type!=='test_end') {
      if(!run.truncated){run.truncated=true;persist();}
      return;
    }
    const elapsed=Math.max(run.rows.at(-1)?.[2]||0,Date.now()-run.start,0);
    run.rows.push([run.id,run.rows.length+1,elapsed,type,document.body.dataset.screen||'',target,detail.duration_s??'',detail.active_ms??'',detail.reps??'']);
    persist();
  }
  function training(preparing,paused,active,reps) {
    if(!run?.active) return;
    const state=(preparing?'preparing':'following')+(paused?'_paused':'');
    if(state!==phase){phase=state;event('training_state',state,{active_ms:active,reps});}
  }
  function render(message='') {
    startButton.hidden=!!run?.active || !!(run && !run.exported);
    endButton.hidden=!run?.active;
    exportButton.hidden=!run || run.active;
    exportButton.disabled=exporting;
    status.textContent=message || (run?.active ? '测试记录中 · '+run.rows.length+' 条事件。关闭面板后正常体验。' : run&&!run.exported ? '上次测试已结束，请先导出。' : '开始前请取得体验者同意。仅记录匿名操作事件，不采集昵称、录屏或个人信息。');
    if(storageError) status.textContent+=' 本机保存失败，请勿关闭应用并尽快导出。';
    if(run?.truncated) status.textContent+=' 已达记录上限，后续事件可能缺失。';
  }
  function openPanel() {
    render();
    if(!panel.open) panel.showModal();
  }
  function closePanel() {
    if(!panel.open) return false;
    panel.close();
    return true;
  }
  function tapLogo() {
    const now=Date.now();
    if(!taps || now-firstTap>4000){taps=0;firstTap=now;}
    if(++taps===5){taps=0;openPanel();}
  }
  brand.addEventListener('click',tapLogo);
  brand.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();tapLogo();}});
  document.querySelector('#testClose').onclick=closePanel;
  panel.addEventListener('cancel',e=>{e.preventDefault();closePanel();});
  startButton.onclick=()=>{
    if(run?.active || (run&&!run.exported))return;
    storageError=false;phase='';
    run={id:crypto.randomUUID?.()||'S-'+Date.now()+'-'+Math.random().toString(36).slice(2),start:Date.now(),active:true,exported:false,rows:[]};
    event('test_start');closePanel();
  };
  function csv() {
    return [prefix,...run.rows.map(row=>row.map(value=>'"'+String(value).replaceAll('"','""')+'"').join(','))].join('\r\n')+'\r\n';
  }
  function exportResult(result) {
    exporting=false;
    if(result==='TEST_EXPORT_OK'){run.exported=true;persist();render('CSV 已保存，可以开始下一场测试。');}
    else render('CSV 未保存。记录仍在本机，请重新导出。');
  }
  function exportCsv() {
    if(!run||run.active||exporting)return;
    if(window.bridge?.postMessage) {
      exporting=true;render('请选择 CSV 保存位置。');
      try{ window.bridge.postMessage('TEST_CSV:'+csv()); }catch{exportResult('TEST_EXPORT_ERROR');}
    } else {
      const url=URL.createObjectURL(new Blob(['\ufeff',csv()],{type:'text/csv;charset=utf-8'}));
      const a=document.createElement('a');a.href=url;a.download='MoveMate-test-'+run.id+'.csv';a.click();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
      render('已请求浏览器下载。确认下载完成后，再开始下一场。');
      run.exported=true;persist();render('已请求浏览器下载，请检查文件。');
    }
  }
  endButton.onclick=()=>{
    if(!run?.active)return;
    event('test_end',run.truncated?'truncated':'');
    run.active=false;persist();render();exportCsv();
  };
  exportButton.onclick=exportCsv;
  document.addEventListener('click',e=>{
    if(!run?.active || panel.contains(e.target) || brand.contains(e.target))return;
    const b=e.target.closest?.('button');
    if(!b){ if(!e.target.closest?.('input,select,label'))event('tap_other'); return; }
    const d=b.dataset;
    let target='';
    if(controlIds.has(b.id))target=b.id;
    else if(['row','calf','side'].includes(d.task))target='task:'+d.task;
    else if(['cat','dog','rabbit','sprout','cloud'].includes(d.id))target='partner:'+d.id;
    else if(['30','60','120'].includes(d.seconds))target='duration:'+d.seconds;
    else if(['30','60','120'].includes(d.today))target='today_duration:'+d.today;
    else if(['0','1','2'].includes(d.view))target='view:'+d.view;
    if(target)event('click',target);
  },true);
  document.addEventListener('change',e=>{
    if(e.target.id==='nickname')event('nickname_changed');
    if(e.target.id==='filter' && ['','row','calf','side'].includes(e.target.value))event('filter',e.target.value||'all');
  },true);
  document.addEventListener('scroll',()=>{const now=Date.now();if(run?.active&&now-lastScroll>1000&&!panel.open){lastScroll=now;event('scroll');}},true);
  document.addEventListener('visibilitychange',()=>event(document.hidden?'page_hidden':'page_visible'));
  window.testRecorder={event,training,closePanel,exportResult};
  if(run?.active)event('test_reopened');
})();
