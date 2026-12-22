'use strict';
const PREP = 3000;
class Session {
  constructor(seconds, now, beat = 2000) {
    this.beat = beat;
    this.target = seconds*1000;
    this.origin = now;
    this.elapsed = 0;
    this.paused = false;
    this.result = null;
  }
  get active() { return Math.max(0,this.elapsed-PREP); }
  get preparing() { return this.elapsed < PREP; }
  get reps() { return Math.floor(this.active/this.beat); }
  get goal() { return this.target/this.beat; }
  tick(now) {
    if (this.result || this.paused) return;
    this.elapsed = Math.min(PREP+this.target,Math.max(this.elapsed,now-this.origin));
    if (this.active >= this.target) this.result = '完成';
  }
  pause(now) {
    this.tick(now);
    if (!this.result) this.paused = true;
  }
  resume(now) {
    if (!this.paused || this.result) return;
    this.origin = now-this.elapsed;
    this.paused = false;
  }
  stop(now) {
    this.tick(now);
    if (!this.result) this.result = this.preparing ? '取消' : '中断';
  }
}
if (typeof module !== 'undefined') module.exports = Session;
