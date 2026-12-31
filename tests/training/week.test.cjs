'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const weekSummary = require('../../prototype/rowing-demo/week.js');

// Synthetic records, each stamped at the local end of training.
const result = (id, date, state = '完成') => Object.freeze({
  id, at: date.getTime(), ms: 30000, result: state, motion: 'row'
});

test('Monday starts an empty week, even after the previous Sunday had a completion', () => {
  const monday = new Date(2027, 0, 4);
  const empty = weekSummary([], monday);
  assert.equal(empty.total, 0);
  assert.equal(empty.count, 0);
  assert.equal(empty.days.length, 7);
  assert.ok(empty.days[0].today);
  assert.equal(empty.days.filter(d => d.future).length, 6);
  assert.ok(empty.days.every(d => !d.completed && !d.rows.length));
  const old = weekSummary([result('previous', new Date(monday.getTime() - 1))], monday);
  assert.equal(old.count, 0);
  assert.equal(old.total, 1);
});

test('Sunday ends a local week spanning December and January', () => {
  const sunday = new Date(2027, 0, 3, 22);
  const w = weekSummary([
    result('old', new Date(2026, 0, 3)),
    result('dec', new Date(2026, 11, 31, 23, 59)),
    result('jan', new Date(2027, 0, 1)),
    result('sun', sunday)
  ], sunday);
  assert.deepEqual(w.days.map(d => d.date.getDate()), [28, 29, 30, 31, 1, 2, 3]);
  assert.equal(w.days[0].date.getFullYear(), 2026);
  assert.deepEqual(w.days.map(d => d.date.getDay()), [1, 2, 3, 4, 5, 6, 0]);
  assert.equal(w.days.filter(d => d.today).length, 1);
  assert.ok(w.days[6].today && w.days.every(d => !d.future));
  assert.equal(w.count, 3);
  assert.equal(w.total, 4);
});

test('Same-day completions count once, interrupted sets stay visible, input order is untouched', () => {
  const now = new Date(2024, 2, 1, 15);
  const rows = Object.freeze([
    result('first', new Date(2024, 1, 29, 9)),
    result('today', now, '中断'),
    result('second', new Date(2024, 1, 29, 17)),
    result('early-stop', new Date(2024, 1, 29, 11), '中断')
  ]);
  const w = weekSummary(rows, now);
  assert.equal(w.total, 1);
  assert.equal(w.count, 1);
  assert.ok(w.days[3].completed);
  assert.deepEqual(w.days[3].rows.map(r => r.id), ['second', 'early-stop', 'first']);
  assert.equal(w.days[4].completed, false);
  assert.deepEqual(w.days[4].rows, [rows[1]]);
  assert.equal(now.getHours(), 15);
  assert.deepEqual(weekSummary(rows, now), w);
  assert.equal(weekSummary([rows[0], rows[0]], now).total, 1);
});

test('Future dates do not light up or add to lifetime totals until the date arrives', () => {
  const rows = [result('later', new Date(2027, 0, 2)), result('next-week', new Date(2027, 0, 6))];
  const w = weekSummary(rows, new Date(2027, 0, 1, 23, 59));
  assert.equal(w.count, 0);
  assert.equal(w.total, 0);
  assert.ok(w.days[5].future && !w.days[5].completed);
  assert.deepEqual(w.days[5].rows, []);
  const next = weekSummary(rows, new Date(2027, 0, 2));
  assert.equal(next.total, 1);
  assert.ok(next.days[5].completed);
});

test('US spring and autumn clock changes keep local late-night and repeated-hour rows on Sunday', () => {
  const tz = process.env.TZ;
  try {
    process.env.TZ = 'America/New_York';
    for (const dates of [
      ['2026-03-08T01:58:00-05:00', '2026-03-08T23:45:00-04:00'],
      ['2026-11-01T01:30:00-04:00', '2026-11-01T01:30:00-05:00']
    ]) {
      const first = new Date(dates[0]);
      const last = new Date(dates[1]);
      assert.notEqual(first.getTimezoneOffset(), last.getTimezoneOffset());
      const w = weekSummary([result('one', first), result('two', last)], last);
      assert.equal(w.total, 1);
      assert.deepEqual(w.days.map(d => d.date.getDay()), [1, 2, 3, 4, 5, 6, 0]);
      assert.deepEqual(w.days[6].rows.map(r => r.id), ['two', 'one']);
      assert.ok(w.days.every(d => d.date.getHours() === 0));
    }
  } finally {
    if (tz === undefined) delete process.env.TZ;
    else process.env.TZ = tz;
  }
});
