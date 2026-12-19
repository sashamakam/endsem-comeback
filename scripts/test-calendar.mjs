import assert from 'node:assert/strict';
import test from 'node:test';
import { focusDayBuckets, isStudyDay, studyDay } from '../app/lib/study-calendar.ts';

test('calendar validation accounts for leap years and rejects malformed dates', () => {
  assert.equal(isStudyDay('2024-02-29'), true);
  for (const value of ['2023-02-29', '2026-13-01', '2026-1-02', '2026-04-31', null]) {
    assert.equal(isStudyDay(value), false);
  }
});

test('focus time splits at midnight in the student’s timezone', () => {
  const start = Date.parse('2026-12-31T18:29:42Z') / 1000;
  const zone = 'Asia/Kolkata';
  assert.equal(studyDay(start, zone), '2026-12-31');
  assert.deepEqual(focusDayBuckets(start, 45, zone), { '2026-12-31': 18, '2027-01-01': 27 });
  assert.deepEqual(focusDayBuckets(start, 45, 'UTC'), { '2026-12-31': 45 });
  assert.deepEqual(focusDayBuckets(start, 18, zone), { '2026-12-31': 18 });
  assert.deepEqual(focusDayBuckets(start, 0, zone), {});
});

test('a daylight saving clock change still credits the elapsed seconds once', () => {
  const start = Date.parse('2026-03-08T06:59:50Z') / 1000;
  assert.deepEqual(focusDayBuckets(start, 30, 'America/New_York'), { '2026-03-08': 30 });
});
