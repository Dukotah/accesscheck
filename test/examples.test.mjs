import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EXAMPLE_PROFILES } from '../data/examples.js';
import { buildChecklist, toCsv, toMarkdown } from '../src/select.js';

test('every example profile produces a non-empty checklist', () => {
  for (const ex of EXAMPLE_PROFILES) {
    const list = buildChecklist(ex.profile);
    assert.ok(list.length > 0, `${ex.label} produced nothing`);
  }
});

test('every example exports valid CSV and Markdown', () => {
  for (const ex of EXAMPLE_PROFILES) {
    const csv = toCsv(ex.profile);
    const md = toMarkdown(ex.profile);
    assert.ok(csv.startsWith('SC,Name,Level'), `${ex.label} bad CSV`);
    assert.ok(md.startsWith('# WCAG 2.2 Checklist'), `${ex.label} bad MD`);
  }
});

test('the government example includes the PDF criterion', () => {
  const gov = EXAMPLE_PROFILES.find((e) => e.label.includes('Government'));
  const list = buildChecklist(gov.profile);
  assert.ok(list.some((c) => c.id.startsWith('1.1.1-pdf') || c.components?.includes?.('pdf')));
});

test('example profiles reference only valid shapes', () => {
  for (const ex of EXAMPLE_PROFILES) {
    assert.ok(typeof ex.label === 'string' && ex.label.length);
    assert.ok(['A', 'AA'].includes(ex.profile.level));
    assert.ok(Array.isArray(ex.profile.components));
  }
});
