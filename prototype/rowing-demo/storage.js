'use strict';
// Only the history key is ever removed. Never repair or truncate data on read.
const storageKey = 'movemate.row.v1';
const preferenceKey = 'movemate.preferences.v1';

function validHistoryRow(row) {
  return row && typeof row.id === 'string' && row.id.trim().length > 0 &&
    Number.isFinite(row.ms) && row.ms >= 0 && row.ms <= Number.MAX_SAFE_INTEGER &&
    Number.isFinite(row.at) && Number.isFinite(new Date(row.at).getTime()) &&
    ['完成', '中断'].includes(row.result);
}

function readHistory() {
  let raw;
  try { raw = localStorage.getItem(storageKey); }
  catch { return {state:'unavailable', rows:[]}; }
  if (raw == null) return {state:'empty', rows:[], all:[]};
  let all;
  try { all = JSON.parse(raw); } catch { /* Keep unreadable data untouched. */ }
  if (!Array.isArray(all)) return {state:'corrupt', rows:[]};
  const rows = all.filter(validHistoryRow);
  const invalid = all.length - rows.length;
  return {state:invalid ? 'partial' : all.length ? 'ok' : 'empty', rows, invalid, all, raw};
}

function recordedCount(row) {
  if (Number.isSafeInteger(row.reps) && row.reps >= 0) return row.reps;
  // No current motion or default beat can establish the cadence of a legacy set.
  return Number.isSafeInteger(row.beat) && row.beat > 0 ? Math.floor(row.ms / row.beat) : null;
}

function saveRecord(item) {
  const {state, all, raw} = readHistory();
  if (!all) return state;
  // A previous write might have completed even if confirmation failed.
  const prior = all.find(row => row?.id === item.id);
  if (prior) {
    return Object.keys(item).every(key => prior[key] === item[key]) ? 'saved' : 'conflict';
  }
  // Keep the original JSON of all previous entries, including unrecognized fields.
  const tail = all.length ? ',' + raw.slice(raw.indexOf('[') + 1) : ']';
  try { localStorage.setItem(storageKey, '[' + JSON.stringify(item) + tail); }
  catch { return 'failed'; }
  return 'saved';
}

function clearHistory() {
  if (readHistory().state === 'unavailable') return false;
  try {
    localStorage.removeItem(storageKey);
    return localStorage.getItem(storageKey) === null;
  } catch { return false; }
}

function readPreferences() {
  let data;
  try { data = JSON.parse(localStorage.getItem(preferenceKey)); }
  catch { /* Preferences are optional. */ }
  if (data?.version !== 1) return {};
  return {
    duration: [30,60,120,'any'].includes(data.duration) ? data.duration : undefined,
    environment: ['quiet','desk','open','any'].includes(data.environment) ? data.environment : undefined
  };
}

function persistPreferences(value, status) {
  try {
    localStorage.setItem(preferenceKey, JSON.stringify({version:1, status, ...value}));
    return true;
  } catch { return false; }
}
