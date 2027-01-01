'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const {boot} = require('./fixture.cjs');

// Synthetic local times. Date.now() stamps each result, while new Date() drives the UI.
function scenario() {
  let stamp = new Date(2027, 0, 1, 12).getTime(); // Friday
  class Clock extends Date {
    static now() { return stamp; }
    constructor(...args) { super(...(args.length ? args : [stamp])); }
  }
  const store = new Map();
  return {
    app: boot({store, date: Clock}),
    restart: () => boot({store, date: Clock, skipWelcome: false}),
    at: (day, hour = 12) => { stamp = new Date(2027, 0, day, hour).getTime(); }
  };
}

function start(app) {
  app.openExercise('row', 30);
  app.click('primary');
  assert.equal(app.screen(), 'training');
}

function finish(app) {
  start(app);
  app.advance(33000);
  assert.equal(app.screen(), 'result');
}

function checkWeek(app, count) {
  assert.equal(app.screen(), 'home');
  assert.equal(app.node('#weekCount').textContent, '本周已运动 ' + count + ' 天');
  assert.equal(app.node('#weekGrid').children.length, 7);
}

function checkTotal(app, total) {
  assert.equal(app.screen(), 'account');
  assert.equal(String(app.node('#totalDays').textContent), String(total));
}

function edit(app, userName, callName) {
  app.click('accountEntry');
  app.click('editAccount');
  assert.equal(app.screen(), 'accountEdit');
  app.node('#userName').value = userName;
  app.node('#callName').value = callName;
  app.click('saveAccount');
}

test('C1: new user can open personal center, empty history and return to the week', () => {
  const {app} = scenario();
  checkWeek(app, 0);
  const days = app.node('#weekGrid').children;
  assert.ok(!days[4].disabled && days[5].disabled && days[6].disabled);
  app.click('accountEntry');
  checkTotal(app, 0);
  app.click('allRecords');
  assert.ok(app.screen()==='journal' && app.node('#clear').hidden);
  app.native('BACK');
  assert.equal(app.screen(), 'account');
  checkTotal(app, 0);
  app.click('accountBack');
  checkWeek(app, 0);
});

test('C2: cancelled preparation adds nothing and an interruption remains visible without a check-in', () => {
  const {app} = scenario();
  start(app);
  app.advance(1000);
  app.click('secondary');
  app.click('end');
  app.click('backHome');
  checkWeek(app, 0);
  assert.equal(app.history().length, 0);
  start(app);
  app.advance(13000);
  app.click('secondary');
  app.click('end');
  assert.match(app.node('#note').textContent, /中断已保存，不计打卡/);
  app.click('secondary');
  checkWeek(app, 0);
  assert.equal(app.history()[0].result, '中断');
  app.node('#weekGrid').children[4].onclick();
  assert.equal(app.screen(), 'journal');
  assert.equal(app.node('#entries').children.length, 1);
  app.click('journalBack');
  app.click('accountEntry');
  checkTotal(app, 0);
});

test('C3: multiple sets on Friday count once and the selected date filters saved sets', () => {
  const {app, at, restart} = scenario();
  for (const [day, hour] of [[0, 20], [1, 9], [1, 16]]) {
    at(day, hour);
    finish(app);
    assert.match(app.node('#note').textContent, /今日已打卡/);
    app.click('secondary');
  }
  checkWeek(app, 2);
  for (const [index, expected] of [[3, 1], [4, 2]]) {
    app.node('#weekGrid').children[index].onclick();
    assert.equal(app.screen(), 'journal');
    assert.equal(app.node('#entries').children.length, expected);
    app.click('journalBack');
    checkWeek(app, 2);
  }
  app.click('accountEntry');
  checkTotal(app, 2);
  app.click('allRecords');
  assert.equal(app.node('#entries').children.length, 3);
  at(4); // Next Monday
  const next = restart();
  checkWeek(next, 0);
  next.click('accountEntry');
  checkTotal(next, 2);
});

test('C4: an unsaved set cannot light today, successful retry counts once on its original date', () => {
  const {app, restart, at} = scenario();
  app.failWrites(true);
  finish(app);
  assert.equal(app.node('#warning').hidden, false);
  assert.doesNotMatch(app.node('#note').textContent, /已打卡/);
  checkWeek(restart(), 0);
  at(2);
  app.failWrites(false);
  app.click('retry');
  app.click('retry');
  assert.match(app.node('#note').textContent, /1月1日已打卡/);
  app.click('secondary');
  checkWeek(app, 1);
  assert.equal(app.history().length, 1);
  app.node('#weekGrid').children[4].onclick();
  assert.equal(app.node('#entries').children.length, 1);
  app.click('journalBack');
  app.click('accountEntry');
  checkTotal(app, 1);
});

test('C5: user nickname, preferred form of address and partner name persist independently', () => {
  const {app, restart} = scenario();
  app.click('editPartner');
  app.node('#nickname').value = '豆包';
  app.click('saveProfile');
  edit(app, '小林', '阿林');
  for (const current of [app, restart()]) {
    assert.equal(current.screen(), 'home');
    assert.equal(current.node('#greeting').textContent, '豆包');
    assert.match(current.node('#subtitle').textContent, /阿林/);
    current.click('accountEntry');
    current.click('editAccount');
    assert.equal(current.node('#userName').value, '小林');
    assert.equal(current.node('#callName').value, '阿林');
    assert.doesNotMatch(JSON.stringify(current.events), /阿林|小林|豆包/);
  }
});

test('C6: native back discards unsaved edits and goes up exactly one screen', () => {
  const {app} = scenario();
  edit(app, '小林', '阿林');
  app.click('accountEntry');
  app.click('editAccount');
  app.node('#userName').value = '另一位';
  app.node('#callName').value = '临时称呼';
  app.native('BACK');
  checkTotal(app, 0);
  app.click('editAccount');
  assert.equal(app.node('#userName').value, '小林');
  assert.equal(app.node('#callName').value, '阿林');
  app.native('BACK');
  app.native('BACK');
  checkWeek(app, 0);
  assert.match(app.node('#subtitle').textContent, /阿林/);
});

test('C7: reject either overlong field without overwriting the last valid profile', () => {
  const limit = '甲'.repeat(12);
  for (const values of [[limit + '甲', '小名'], ['姓名', limit + '甲']]) {
    const {app, restart} = scenario();
    edit(app, limit, '阿林');
    assert.equal(app.screen(), 'home');
    edit(app, ...values);
    assert.equal(app.screen(), 'accountEdit');
    const next = restart();
    next.click('accountEntry');
    next.click('editAccount');
    assert.equal(next.node('#userName').value, limit);
    assert.equal(next.node('#callName').value, '阿林');
  }
});

test('C8: cancelling clear preserves counts, confirming clear updates both views and retains profile', () => {
  const {app, restart} = scenario();
  edit(app, '小林', '阿林');
  finish(app);
  app.click('secondary');
  checkWeek(app, 1);
  app.click('accountEntry');
  checkTotal(app, 1);
  for (const id of ['allRecords', 'clear', 'cancel', 'journalBack']) app.click(id);
  checkTotal(app, 1);
  assert.equal(app.history().length, 1);
  for (const id of ['allRecords', 'clear', 'end', 'journalBack']) app.click(id);
  checkTotal(app, 0);
  app.click('accountBack');
  checkWeek(app, 0);
  const next = restart();
  checkWeek(next, 0);
  assert.match(next.node('#subtitle').textContent, /阿林/);
  next.click('accountEntry');
  checkTotal(next, 0);
});
