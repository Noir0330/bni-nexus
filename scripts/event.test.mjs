import { test } from 'node:test';
import assert from 'node:assert/strict';
import { event, countdownParts, calendarFile, foldCalendarLine } from '../assets/js/event.js';

test('countdown uses the Ulaanbaatar offset regardless of browser timezone', () => {
  assert.equal(new Date(event.start).toISOString(), '2026-12-14T23:30:00.000Z');
  assert.deepEqual(countdownParts(event.start, Date.parse('2026-12-13T22:28:57Z')),
    { days: 1, hours: 1, minutes: 1, seconds: 3, ended: false });
});
test('countdown clamps to zero at and after the start', () => {
  for (const now of [Date.parse(event.start), Date.parse('2026-12-16T00:00:00Z')]) {
    assert.deepEqual(countdownParts(event.start, now), { days: 0, hours: 0, minutes: 0, seconds: 0, ended: true });
  }
});
test('calendar preserves the exact event time and valid Cyrillic folding', () => {
  const result = calendarFile(new Date('2026-11-27T00:00:00Z'));
  const unfolded = result.replaceAll('\r\n ', '');
  assert.ok(unfolded.includes('DTSTART:20261214T233000Z\r\n'));
  assert.ok(unfolded.includes('DTEND:20261215T023000Z\r\n'));
  assert.ok(unfolded.includes(`SUMMARY:${event.title}\r\n`));
  assert.ok(unfolded.includes('Galaxy Ballroom\\, Хан-уул дүүрэг\\, 11-р хороо\\, Гантиг Виллагийн баруун тал Galaxy Complex\\, 8 давхар'));
  assert.ok(result.endsWith('END:VCALENDAR\r\n'));
  for (const line of result.split('\r\n')) assert.ok(Buffer.byteLength(line) <= 75);
});
test('folding does not split multibyte characters', () => {
  const original = 'DESCRIPTION:' + 'Өглөөний уулзалт. '.repeat(10);
  assert.equal(foldCalendarLine(original).replaceAll('\r\n ', ''), original);
});
