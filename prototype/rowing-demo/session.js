'use strict';
const PREP = 3000;
class Session {
  constructor(seconds, now, beat = 2000) {
    this.beat = beat;
    this.target = seconds * 1000;
    this.origin = now;
    this.elapsed = 0;
    this.paused = false;
    this.result = null;
  }
  get active() {
    return Math.max(0, this.elapsed - PREP);
  }

  get preparing() {
    return this.elapsed < PREP;
  }

  get reps() {
    return Math.floor(this.active / this.beat);
  }

  get goal() {
    return this.target / this.beat;
  }

  tick(now) {
    if (this.result || this.paused) return;
    this.elapsed = Math.min(PREP + this.target, Math.max(this.elapsed, now - this.origin));
    if (this.active >= this.target) this.result = '完成';
  }

  pause(now) {
    this.tick(now);
    if (!this.result) this.paused = true;
  }

  resume(now) {
    if (!this.paused || this.result) return;
    if (this.preparing) this.elapsed = 0;
    this.origin = now - this.elapsed;
    this.paused = false;
  }

  stop(now) {
    this.tick(now);
    if (!this.result) this.result = this.preparing ? '取消' : '中断';
  }

  // A cancelled preparation has no training outcome. The caller supplies a
  // stable identity once, so retrying persistence never creates another set.
  toRecord(motion, id, at) {
    if (!['完成', '中断'].includes(this.result)) {
      throw new Error('Only a completed or interrupted session can be recorded');
    }
    return Object.freeze({
      id,
      at,
      ms: this.active,
      result: this.result,
      motion,
      beat: this.beat,
      reps: this.reps
    });
  }
}
if (typeof module !== 'undefined') module.exports = Session;
