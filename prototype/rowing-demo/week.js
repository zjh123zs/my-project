'use strict';

// Use the local date of the saved result, including when saving is retried later.
// The week and the all-time total come from the same readHistory().rows snapshot.
function weekSummary(rows, now = new Date()) {
  const key = date => date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
  const current = key(now);
  const mondayOffset = (now.getDay() + 6) % 7;
  const days = Array.from({length: 7}, (_, i) => {
    // Step by calendar dates. Across clock changes a day need not last 24 hours.
    const date = new Date(now.getTime());
    date.setDate(now.getDate() - mondayOffset + i);
    date.setHours(0, 0, 0, 0);
    return {date, today: i === mondayOffset, future: i > mondayOffset, completed: false, rows: []};
  });

  const byDate = new Map(days.map(day => [key(day.date), day]));
  const completedDates = new Set();
  for (const row of rows) {
    const dateKey = key(new Date(row.at));
    if (dateKey > current) continue;
    if (row.result === '完成') completedDates.add(dateKey);
    const day = byDate.get(dateKey);
    if (day) day.rows.push(row);
  }
  for (const day of days) {
    day.completed = completedDates.has(key(day.date));
    day.rows.sort((a, b) => b.at - a.at);
  }
  return {total: completedDates.size, count: days.filter(day => day.completed).length, days};
}

if (typeof module !== 'undefined') module.exports = weekSummary;
