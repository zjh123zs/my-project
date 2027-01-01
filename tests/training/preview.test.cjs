'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { boot } = require('./fixture.cjs');

for (const interruption of ['pause', 'background', 'exit dialog']) {
  test('preparation restarts at three after ' + interruption, () => {
    const app = boot();
    app.openExercise('calf', 60);
    app.click('primary');
    app.advance(2400);
    assert.equal(app.node('#countdown').textContent, '1');
    if (interruption === 'background') app.native('PAUSE');
    else app.click(interruption === 'pause' ? 'primary' : 'secondary');
    app.advance(5000);
    if (interruption === 'background') app.native('FOREGROUND');
    app.click(interruption === 'exit dialog' ? 'cancel' : 'primary');
    for (const digit of ['3', '2', '1']) {
      assert.equal(app.node('#countdown').textContent, digit);
      assert.equal(app.run('session.active'), 0);
      app.advance(1000);
    }
    assert.equal(app.node('#countdown').hidden, true);
    app.advance(60000);
    assert.equal(app.node('#resultMotion').textContent, '站姿提踵');
    assert.equal(app.history()[0].ms, 60000);
    app.click('records');
    app.native('BACK');
    assert.equal(app.screen(), 'result');
  });
}

test('records group by local date and filter without changing check-ins', () => {
  const app = boot();
  const rows = [1, 2, 2].map((day, i) => ({
    id: String(i), at: new Date(2026, 11, day, 10 + i).getTime(),
    motion: 'row', ms: 30000, result: i === 1 ? '中断' : '完成'
  }));
  app.store.set('movemate.row.v1', JSON.stringify(rows));
  app.click('accountEntry');
  app.click('allRecords');
  const entries = () => app.node('#entries').children;
  assert.equal(entries().filter(row => row.dataset.day).length, 2);
  assert.equal(entries()[1].dataset.day, undefined);
  app.click('tabStop');
  assert.equal(entries().length, 1);
  assert.equal(entries()[0].dataset.result, '中断');
  assert.match(app.node('#recordSummary').textContent, /打卡 2 天/);
  app.click('tabDone');
  assert.equal(entries().length, 2);
  app.click('tabAll');
  assert.equal(entries().length, 3);
  app.native('BACK');
  assert.equal(app.screen(), 'account');
});

test('area filter preserves selection on cancel and system back', () => {
  const app = boot();
  app.click('filter');
  app.node('#areaChoices').children[2].onclick();
  for (const back of [false, true]) {
    app.click('filter');
    if (back) app.native('BACK');
    else app.click('areaCancel');
    assert.equal(app.screen(), 'home');
    assert.equal(app.node('#areas').open, false);
    const visible = app.node('#cards').children.filter(card => !card.hidden);
    assert.deepEqual(visible.map(card => card.dataset.task), ['calf']);
  }
});

test('preparation back freezes the count, restarts at three and exits without recording', () => {
  const app = boot();
  app.openExercise('side', 120);
  app.click('primary');
  assert.equal(app.node('#stats').hidden, true);
  assert.equal(app.node('#phaseBack').hidden, false);
  app.advance(2200);
  app.click('phaseBack');
  assert.equal(app.node('#modal').open, true);
  assert.equal(app.node('#cancel').textContent, '重新准备');
  app.advance(9000);
  assert.equal(app.run('session.elapsed'), 2200);
  app.click('cancel');
  assert.equal(app.node('#countdown').textContent, '3');
  app.advance(2900);
  app.click('secondary');
  app.click('end');
  assert.equal(app.screen(), 'preview');
  assert.equal(app.run('motion'), 'side');
  assert.equal(app.run('seconds'), 120);
  assert.equal(app.history().length, 0);
});

test('mixed day counts, clear cancellation and global reset preserve navigation', () => {
  const app = boot();
  const rows = ['完成', '中断'].map((result, i) => ({
    id:String(i), at:Date.now(), result, ms:30000, motion:'row', beat:2000
  }));
  app.store.set('movemate.row.v1', JSON.stringify(rows));
  app.run('renderCalendar()');
  app.node('#weekGrid').children.find(day => day['aria-current'] === 'date').onclick();
  assert.equal(app.node('#recordSummary').textContent, '已完成 1 组 · 已中断 1 组');
  app.click('journalBack');
  assert.equal(app.screen(), 'home');
  app.click('accountEntry');
  app.click('allRecords');
  assert.equal(app.node('#entries').children[0].dataset.day, '今天');
  app.click('tabStop');
  app.click('clear');
  app.click('cancel');
  assert.equal(app.node('#tabStop')['aria-pressed'], 'true');
  assert.equal(app.history().length, 2);
  app.click('clear');
  app.click('end');
  assert.equal(app.node('#tabAll')['aria-pressed'], 'true');
  assert.equal(app.history().length, 0);
  app.click('journalBack');
  assert.equal(app.screen(), 'account');
});
