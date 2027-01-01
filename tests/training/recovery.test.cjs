'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {boot} = require('./fixture.cjs');

const key = 'movemate.progress.v1';
const reopen = app => boot({store:app.store, skipWelcome:false});
function watchFocus(app) {
  const button = app.node('#primary');
  button.focus = () => { app.document.activeElement = button; };
  button.blur = () => { app.document.activeElement = null; };
  return button;
}

test('touch return releases the continue button even if WebView restores focus',()=>{
  const app=boot();
  const button=watchFocus(app);
  app.openExercise('row',60);
  app.dispatch('pointerdown',{pointerType:'touch'});
  button.focus();
  app.click('primary');
  assert.equal(app.document.activeElement,null);
  app.advance(13000);
  button.focus();
  app.native('PAUSE');
  assert.equal(app.document.activeElement,null);
  button.focus();
  app.native('FOREGROUND');
  assert.equal(app.document.activeElement,null);
  assert.equal(app.run('session.paused'),true);
  assert.equal(app.run('session.active'),10000);
});

test('keyboard focus survives background until the next pointer interaction',()=>{
  const app=boot();
  const button=watchFocus(app);
  app.openExercise('row',60);
  app.dispatch('keydown',{key:'Enter'});
  app.click('primary');
  app.advance(8000);
  app.native('PAUSE');
  app.native('FOREGROUND');
  assert.equal(app.document.activeElement,button);
  app.dispatch('pointerdown',{pointerType:'touch'});
  app.click('primary');
  app.native('PAUSE');
  assert.equal(app.document.activeElement,null);
});

function begin(motion='row',seconds=60) {
  const app = boot();
  app.openExercise(motion, seconds);
  app.click('primary');
  return app;
}

for (const motion of ['row','calf','side']) {
  for (const seconds of [30,60,120]) {
    test(`process restart: ${motion} ${seconds}s restores paused and finishes once`, () => {
      const first = begin(motion,seconds);
      first.advance(15345);
      first.native('PAUSE');
      const id = first.run('trainingId');
      const app = reopen(first);
      assert.equal(app.screen(),'training');
      assert.equal(app.node('#modal').open,false);
      assert.equal(app.node('#status').textContent,'已暂停');
      assert.equal(app.node('#primary span').textContent,'继续训练');
      assert.equal(app.node('#primary use').getAttribute('href'),'#play');
      assert.equal(app.run('motion'),motion);
      assert.equal(app.run('session.paused'),true);
      app.advance(90000);
      assert.equal(app.run('session.active'),12345);
      assert.equal(app.run('session.reps'),motion==='row'?6:4);
      assert.equal(app.history().length,0);
      app.click('primary');
      app.advance(seconds*1000-12345);
      assert.equal(app.screen(),'result');
      assert.equal(app.history().length,1);
      assert.equal(app.history()[0].id,id);
      assert.equal(app.history()[0].ms,seconds*1000);
      assert.equal(app.history()[0].result,'完成');
      assert.equal(app.store.has(key),false);
      assert.equal(reopen(app).screen(),'home');
    });
  }
}

test('recover preparation: count from three, cancel without history',()=>{
  const first=begin();
  first.advance(2100);
  first.native('PAUSE');
  const app=reopen(first);
  assert.equal(app.node('#modal').open,false);
  app.click('primary');
  assert.equal(app.node('#countdown').textContent,'3');
  app.advance(2900);
  app.click('secondary');
  app.click('end');
  assert.equal(app.screen(),'preview');
  assert.equal(reopen(app).screen(),'home');
  assert.deepEqual(app.history(),[]);
});

test('normal return and process recreation show the same paused controls',()=>{
  const app=begin('side',120);
  app.advance(23000);
  app.native('PAUSE');
  app.advance(30000);
  app.native('FOREGROUND');
  const restored=reopen(app);
  for (const view of [app,restored]) {
    assert.equal(view.screen(),'training');
    assert.equal(view.node('#modal').open,false);
    assert.equal(view.node('#time').textContent,'01:40');
    assert.equal(view.node('#primary span').textContent,'继续训练');
    assert.equal(view.run('session.reps'),6);
    assert.equal(view.run('session.paused'),true);
  }
});

test('lost pause callback falls back to last checkpoint; back keeps paused',()=>{
  const first=begin();
  first.advance(11000);
  first.advance(1500);
  const app=reopen(first);
  app.native('BACK');
  assert.equal(app.node('#modal').open,true);
  app.click('cancel');
  app.advance(60000);
  assert.equal(app.run('session.active'),8000);
  app.click('primary');
  app.advance(1000);
  app.native('PAUSE');
  const next=reopen(app);
  assert.equal(next.run('session.active'),9000);
  assert.equal(next.node('#modal').open,false);
  next.click('secondary');
  next.click('end');
  assert.equal(next.history()[0].result,'中断');
  assert.equal(next.history()[0].ms,9000);
  assert.equal(reopen(next).screen(),'home');
});

test('invalid or already committed checkpoints never replay',()=>{
  const app=begin();
  const progress=app.store.get(key);
  app.advance(63000);
  for (const value of [progress, '{', 'null',JSON.stringify({...JSON.parse(progress),motion:'constructor'})]) {
    app.store.set(key,value);
    assert.equal(reopen(app).screen(),'home');
    assert.equal(app.history().length,1);
  }
});
