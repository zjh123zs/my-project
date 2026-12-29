'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { boot } = require('./fixture.cjs');

function start(app, motion = 'row', seconds = 60) {
  app.openExercise(motion, seconds);
  app.click('primary');
}

function finish(app, seconds = 60) {
  app.advance(3000 + seconds * 1000);
  assert.equal(app.screen(), 'result');
}

test('N2: consecutive start clicks do not pause preparation; deliberate pause still works', () => {
  const app = boot();
  start(app);
  app.click('primary');
  app.advance(100);
  app.click('primary');
  assert.equal(app.run('session.paused'), false);
  assert.equal(app.events.filter(event => event.type === 'training_start').length, 1);
  app.advance(400);
  app.click('primary');
  assert.equal(app.run('session.paused'), true);
  app.click('primary');
  assert.equal(app.run('session.paused'), false);
});

test('I-03: preparation cancellation keeps the selected motion and duration, with no record', () => {
  const app = boot();
  start(app, 'row', 60);
  app.advance(1000);
  app.native('BACK');
  assert.equal(app.messages.at(-1), 'BACK_HANDLED');
  app.click('end');
  assert.equal(app.screen(), 'preview');
  assert.equal(app.run('motion'), 'row');
  assert.equal(app.run('seconds'), 60);
  assert.equal(app.run('session'), null);
  assert.equal(app.run('playing'), false);
  assert.deepEqual(app.history(), []);
  assert.equal(app.writeCount(), 0);
});

test('60-second row: a 30-second pause still yields one record, one celebration and one home event', () => {
  const app = boot();
  start(app);
  app.advance(13000);
  app.click('primary');
  app.advance(30000);
  assert.equal(app.run('session.active'), 10000);
  assert.equal(app.run('session.reps'), 5);
  app.click('primary');
  app.advance(50000);
  assert.equal(app.screen(), 'result');
  assert.equal(app.history().length, 1);
  assert.equal(app.writeCount(), 1);
  const [result] = app.history();
  assert.equal(result.ms, 60000);
  assert.equal(result.reps, 30);
  assert.equal(result.beat, 2000);
  assert.equal(result.result, '完成');
  assert.equal(app.run('completedSets'), 1);
  app.advance(5000);
  assert.equal(app.run('completedSets'), 1);
  const eventCount = app.events.length;
  app.click('secondary');
  assert.deepEqual(app.events.slice(eventCount).filter(event => event.type === 'page').map(event => event.value), ['home']);
  assert.equal(app.screen(), 'home');
});

test('exit confirmation preserves the prior pause state and excludes confirmation waiting', () => {
  const app = boot();
  start(app);
  app.advance(14400);
  app.click('secondary');
  app.advance(5000);
  app.click('cancel');
  assert.equal(app.run('session.paused'), false);
  assert.equal(app.run('session.active'), 11400);
  app.click('primary');
  app.click('secondary');
  app.native('BACK');
  assert.equal(app.run('session.paused'), true);
  app.click('secondary');
  app.click('end');
  const [result] = app.history();
  assert.equal(result.ms, 11400);
  assert.equal(result.reps, 5);
  assert.equal(result.result, '中断');
  assert.equal(app.run('completedSets'), 0);
});

test('background during exit dialog prevents automatic resume', () => {
  const app = boot();
  start(app);
  app.advance(8000);
  app.click('secondary');
  app.native('PAUSE');
  app.advance(20000);
  app.native('FOREGROUND');
  app.click('cancel');
  assert.equal(app.run('session.paused'), true);
  assert.equal(app.run('session.active'), 5000);
  assert.equal(app.messages.at(-1), 'IDLE');
  app.click('primary');
  app.advance(1000);
  assert.equal(app.run('session.active'), 6000);
});

test('completion boundary does not open a stale exit confirmation', () => {
  const app = boot();
  start(app);
  app.advance(63000, false);
  app.click('secondary');
  assert.equal(app.screen(), 'result');
  assert.equal(app.node('#modal').open, false);
  assert.equal(app.run('promptType'), '');
  assert.equal(app.history()[0].result, '完成');
});

test('H4/H3: all result exits protect failed saves; retry retains ID and saves once', () => {
  const app = boot();
  app.failWrites(true);
  start(app);
  finish(app);
  const id = app.run('record.id');
  assert.equal(app.node('#warning').hidden, false);
  for (const leave of [() => app.click('secondary'), () => app.native('BACK'), () => app.click('primary')]) {
    leave();
    assert.equal(app.run('promptType'), 'discard');
    assert.equal(app.screen(), 'result');
    app.click('cancel');
    assert.equal(app.run('record.id'), id);
    assert.equal(app.node('#warning').hidden, false);
  }
  app.click('retry');
  assert.equal(app.run('record.id'), id);
  assert.deepEqual(app.history(), []);
  app.failWrites(false);
  app.click('retry');
  app.click('retry');
  assert.equal(app.node('#warning').hidden, true);
  assert.equal(app.history().length, 1);
  assert.equal(app.history()[0].id, id);
  assert.equal(app.writeCount(), 3); // two failed attempts, one successful write
  assert.equal(app.run('completedSets'), 1);
  app.click('primary');
  finish(app);
  assert.equal(app.history().length, 2);
  assert.notEqual(app.history()[0].id, id);
});

test('explicit discard permits navigation without silently claiming a save', () => {
  for (const action of ['secondary', 'primary']) {
    const app = boot();
    app.failWrites(true);
    start(app);
    finish(app);
    app.click(action);
    app.click('end');
    assert.equal(app.screen(), action === 'secondary' ? 'home' : 'training');
    assert.equal(app.run('record'), null);
    assert.deepEqual(app.history(), []);
  }
});

for (const [motion, beat] of [['row', 2000], ['calf', 3000], ['side', 3000]]) {
  for (const seconds of [30, 60, 120]) {
    test(`${motion} ${seconds}s saves exact duration and full guide beats`, () => {
      const app = boot();
      start(app, motion, seconds);
      finish(app, seconds);
      const [result] = app.history();
      assert.equal(result.motion, motion);
      assert.equal(result.ms, seconds * 1000);
      assert.equal(result.beat, beat);
      assert.equal(result.reps, seconds * 1000 / beat);
      assert.equal(result.result, '完成');
      assert.equal(app.writeCount(), 1);
    });
  }
}
