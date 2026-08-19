import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toCsv, toMarkdown, escapeCsv, buildChecklist } from '../src/select.js';

test('escapeCsv leaves plain values untouched', () => {
  assert.equal(escapeCsv('hello'), 'hello');
  assert.equal(escapeCsv('1.1.1'), '1.1.1');
});

test('escapeCsv quotes and doubles embedded quotes', () => {
  assert.equal(escapeCsv('say "hi"'), '"say ""hi"""');
});

test('escapeCsv quotes values containing commas', () => {
  assert.equal(escapeCsv('a, b, c'), '"a, b, c"');
});

test('escapeCsv quotes values containing newlines', () => {
  assert.equal(escapeCsv('line1\nline2'), '"line1\nline2"');
});

test('escapeCsv handles null / undefined as empty', () => {
  assert.equal(escapeCsv(null), '');
  assert.equal(escapeCsv(undefined), '');
});

test('CSV has a header row and one row per criterion', () => {
  const profile = { siteType: 'blog', level: 'A', components: [] };
  const csv = toCsv(profile);
  const lines = csv.split('\r\n');
  const items = buildChecklist(profile);
  assert.equal(lines.length, items.length + 1);
  assert.match(lines[0], /^SC,Name,Level,Principle,New in 2\.2,Description,How to test,Common failure$/);
});

test('CSV uses CRLF line endings', () => {
  const csv = toCsv({ siteType: 'blog', level: 'A', components: [] });
  assert.ok(csv.includes('\r\n'));
});

test('CSV strips the -modal/-table suffix from the SC column', () => {
  const csv = toCsv({ siteType: 'saas', level: 'AA', components: ['modals', 'tables'] });
  const lines = csv.split('\r\n');
  // no cell in the SC column should contain a hyphen suffix
  for (const line of lines.slice(1)) {
    const firstCell = line.split(',')[0];
    assert.ok(!firstCell.includes('-'), `SC cell has suffix: ${firstCell}`);
  }
});

test('CSV rows with commas in the description stay well-formed', () => {
  const csv = toCsv({ siteType: 'ecommerce', level: 'AA', components: ['forms'] });
  // every quoted field must have balanced quotes; smoke-check no bare newline splits a row
  const lines = csv.split('\r\n');
  const items = buildChecklist({ siteType: 'ecommerce', level: 'AA', components: ['forms'] });
  assert.equal(lines.length, items.length + 1);
});

test('markdown export produces a titled task list', () => {
  const md = toMarkdown({ siteType: 'ecommerce', level: 'AA', components: ['forms'] });
  assert.match(md, /^# WCAG 2\.2 Checklist — E-commerce \/ checkout \(Level AA\)/);
  assert.ok(md.includes('- [ ]'));
});

test('markdown groups by principle heading', () => {
  const md = toMarkdown({ siteType: 'saas', level: 'AA', components: ['forms', 'video'] });
  assert.ok(md.includes('## Perceivable'));
  assert.ok(md.includes('## Operable'));
});

test('markdown has one checkbox per checklist item', () => {
  const profile = { siteType: 'blog', level: 'A', components: ['images'] };
  const md = toMarkdown(profile);
  const boxes = (md.match(/- \[ \]/g) || []).length;
  assert.equal(boxes, buildChecklist(profile).length);
});

test('markdown ends with a single trailing newline', () => {
  const md = toMarkdown({ siteType: 'blog', level: 'A', components: [] });
  assert.ok(md.endsWith('\n'));
  assert.ok(!md.endsWith('\n\n'));
});
