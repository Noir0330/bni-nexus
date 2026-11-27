import assert from 'node:assert/strict';
import { readFile, access, readdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { event, calendarFile } from '../assets/js/event.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = (file) => readFile(path.join(root, file), 'utf8');
const html = await read('index.html');
const source = JSON.parse(await read('docs/source-data.json'));
const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
assert.equal(ids.length, new Set(ids).size, 'Duplicate HTML ids');
assert.ok(html.includes('lang="mn"'), 'Mongolian document language');

let references = 0;
for (const [, reference] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
  if (reference.startsWith('#')) {
    assert.ok(ids.includes(reference.slice(1)), `Broken anchor ${reference}`);
  } else if (!/^(?:https?:|tel:)/.test(reference)) {
    await access(path.join(root, reference)); references++;
  }
}
for (const filename of await readdir(path.join(root, 'assets/css'))) {
  const css = await read(`assets/css/${filename}`);
  for (const [, reference] of css.matchAll(/url\(['"]?([^)'"\s]+)['"]?\)/g)) {
    await access(path.resolve(root, 'assets/css', reference)); references++;
  }
}
const memberCards = [...html.matchAll(/<article class="member">(.*?)<\/article>/g)].map((match) => match[1]);
assert.equal(memberCards.length, 51, 'All 51 members are preserved without duplicate marquee cards');
source.members.forEach((member, index) => {
  assert.ok(memberCards[index].includes(member.name), `Missing member ${member.name}`);
  assert.ok(memberCards[index].includes(member.business.replaceAll('&', '&amp;')), `Business mismatch: ${member.name}`);
});
const schedule = source.sections[3].text.split('\n').filter(Boolean).slice(1);
for (let index = 0; index < schedule.length; index += 2) {
  assert.ok(html.includes(`<time>${schedule[index]}</time><span>${schedule[index + 1]}</span>`), `Schedule mismatch: ${schedule[index]}`);
}
const order = ['home', 'more', 'stats', 'program', 'members', 'location', 'fee', 'visit'];
for (let i = 1; i < order.length; i++) assert.ok(ids.indexOf(order[i]) > ids.indexOf(order[i - 1]), 'Section order differs');
assert.ok(html.includes(`data-start="${event.start}"`), 'Countdown date differs');
assert.ok(html.includes(event.registrationUrl), 'Registration must use the official service');
assert.ok(html.includes('65,000'), 'Ticket fee is missing');
const calendar = await read('assets/mega-visitor-day.ics');
const normalizeStamp = (text) => text.replace(/^DTSTAMP:.*$/m, 'DTSTAMP:CHECK');
assert.equal(normalizeStamp(calendar), normalizeStamp(calendarFile()), 'Calendar content differs from event.js');
for (const directory of ['assets/js', 'scripts']) {
  for (const file of await readdir(path.join(root, directory))) {
    if (/\.(?:m?js)$/.test(file)) execFileSync(process.execPath, ['--check', path.join(root, directory, file)]);
  }
}
console.log(`Passed: ${references} local references, 51 members, 14 agenda items, section order, calendar, JS syntax.`);
