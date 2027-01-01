'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const { boot } = require('./fixture.cjs');

for (const [motion, beat] of [['row', 2000], ['calf', 3000], ['side', 3000]]) {
  for (const seconds of [30, 60, 120]) {
    test(`${motion} ${seconds}s excludes background time and counts one training day`, () => {
      const app = boot();
      const active = 4100;
      app.openExercise(motion, seconds);
      app.click('primary');
      app.advance(3000 + active);
      app.native('PAUSE');
      app.advance(30000);
      app.native('FOREGROUND');
      assert.equal(app.run('session.paused'), true);
      assert.equal(app.run('session.active'), active);

      app.click('primary');
      app.advance(seconds * 1000 - active);
      const history = app.history();
      assert.equal(history.length, 1);
      const [record] = history;
      assert.equal(record.motion, motion);
      assert.equal(record.result, '完成');
      assert.equal(record.ms, seconds * 1000);
      assert.equal(record.reps, record.ms / beat);
      app.click('secondary');
      assert.equal(app.node('#weekCount').textContent, '本周已运动 1 天');
    });
  }
}

test('retry after midnight preserves the completion date and saves only once', () => {
  const completedAt = new Date(2026, 11, 31, 23, 59, 50).getTime();
  let now = completedAt - 33000;
  class Clock extends Date {
    constructor(...args) { super(...(args.length ? args : [now])); }
    static now() { return now; }
  }

  const app = boot({ date: Clock });
  app.openExercise('row', 30);
  app.click('primary');
  app.failWrites(true);
  now = completedAt;
  app.advance(33000);
  assert.equal(app.history().length, 0);

  now += 20000;
  app.click('retry');
  assert.equal(app.history().length, 0);
  app.failWrites(false);
  app.click('retry');
  app.click('retry');
  const reopened = boot({ store: app.store, date: Clock, skipWelcome: false });
  assert.equal(reopened.history().length, 1);
  assert.equal(reopened.history()[0].at, completedAt);
  assert.equal(reopened.node('#weekCount').textContent, '本周已运动 1 天');
});
