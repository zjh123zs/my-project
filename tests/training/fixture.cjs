'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { webcrypto } = require('node:crypto');

const sourceDir = path.resolve(__dirname, '../../prototype/rowing-demo');
const scripts = ['session', 'frames', 'lower-frames', 'app', 'companion'];
const HISTORY_KEY = 'movemate.row.v1';

function element(dataset = {}) {
  return {
    dataset,
    value: '',
    textContent: '',
    hidden: false,
    open: false,
    children: [],
    style: { setProperty() {} },
    classList: { add() {}, remove() {}, toggle() {} },
    getAttribute(key) { return this[key]; },
    setAttribute(key, value) { this[key] = value; },
    removeAttribute(key) { delete this[key]; },
    focus() {},
    append(...children) { this.children.push(...children); },
    replaceChildren() { this.children = []; },
    showModal() { this.open = true; },
    close() { this.open = false; }
  };
}

// A fresh VM, fake monotonic clock and isolated storage for every scenario.
// This is a JavaScript integration fixture, not a browser or Android device.
function boot() {
  let now = 0;
  let failWrites = false;
  let writeCount = 0;
  const nodes = new Map();
  const store = new Map();
  const messages = [];
  const events = [];
  const listeners = new Map();
  const bridgeListeners = [];
  const node = selector => {
    if (!nodes.has(selector)) nodes.set(selector, element());
    return nodes.get(selector);
  };
  const times = [30, 60, 120];
  const today = times.map(value => element({ today: String(value) }));
  const preview = times.map(value => element({ seconds: String(value) }));
  const document = {
    body: element(),
    hidden: false,
    readyState: 'complete',
    querySelector: node,
    createElement: () => element(),
    addEventListener(type, callback) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(callback);
    },
    querySelectorAll(selector) {
      if (selector === '[data-seconds]') return preview;
      if (selector === '[data-today]') return today;
      if (selector === '[data-task]') return node('#cards').children;
      return [];
    }
  };
  const window = {
    scrollTo() {},
    addEventListener() {},
    bridge: {
      postMessage: message => messages.push(message),
      addEventListener: (_, callback) => bridgeListeners.push(callback)
    },
    testRecorder: {
      event: (type, value, details) => events.push({ type, value, details }),
      training() {},
      closePanel: () => false
    }
  };
  window.top = window;
  const context = vm.createContext({
    document,
    window,
    performance: { now: () => now },
    crypto: webcrypto,
    matchMedia: () => ({ matches: false }),
    requestAnimationFrame() {},
    setTimeout: () => 1,
    clearTimeout() {},
    localStorage: {
      getItem: key => store.get(key) ?? null,
      setItem(key, value) {
        if (key === HISTORY_KEY) {
          writeCount++;
          if (failWrites) throw new Error('Simulated history write failure');
        }
        store.set(key, value);
      },
      removeItem: key => store.delete(key)
    }
  });
  const run = code => vm.runInContext(code, context);
  for (const script of scripts) {
    const filename = path.join(sourceDir, `${script}.js`);
    vm.runInContext(fs.readFileSync(filename, 'utf8'), context, { filename });
  }
  node('#skipWelcome').onclick();

  const advance = (ms, update = true) => {
    now += ms;
    if (update) run('update(performance.now()); syncScreen()');
  };
  const click = id => node(`#${id}`).onclick();
  return {
    node, document, run, events, messages, advance, click,
    screen: () => document.body.dataset.screen,
    native: data => bridgeListeners.forEach(callback => callback({ data })),
    openExercise(id, seconds = 60) {
      run(`openExercise(${JSON.stringify(id)})`);
      preview[times.indexOf(seconds)].onclick();
    },
    history: () => JSON.parse(store.get(HISTORY_KEY) ?? '[]'),
    failWrites: value => { failWrites = value; },
    writeCount: () => writeCount
  };
}

module.exports = { boot };
