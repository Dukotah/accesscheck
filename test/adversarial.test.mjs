// adversarial.test.mjs — hostile / malformed inputs must not crash and must
// degrade to sane defaults. Added by QA.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildChecklist,
  buildGroupedChecklist,
  normalizeProfile,
  summarize,
  toCsv,
  toMarkdown,
  withinLevel,
  appliesToComponents,
  scSortKey,
  ALWAYS_COMPONENTS,
} from '../src/select.js';

// ── null / non-object profiles must not throw ───────────────────────────────
for (const bad of [null, undefined, 42, 'hello', true, [], [1, 2, 3], NaN]) {
  test(`normalizeProfile tolerates ${JSON.stringify(bad)}`, () => {
    const p = normalizeProfile(bad);
    assert.equal(p.siteType, 'ecommerce');
    assert.equal(p.level, 'AA');
    for (const a of ALWAYS_COMPONENTS) assert.ok(p.components.includes(a));
  });

  test(`buildChecklist tolerates ${JSON.stringify(bad)} without throwing`, () => {
    const list = buildChecklist(bad);
    assert.ok(Array.isArray(list) && list.length > 0);
  });

  test(`exports tolerate ${JSON.stringify(bad)} without throwing`, () => {
    assert.ok(toCsv(bad).startsWith('SC,'));
    assert.ok(toMarkdown(bad).startsWith('# WCAG 2.2 Checklist'));
    assert.ok(summarize(bad).total > 0);
    assert.ok(buildGroupedChecklist(bad).length > 0);
  });
}

// ── components given as a non-array is treated as none, not a crash ──────────
test('components as a bare string does not throw and yields baseline only', () => {
  const p = normalizeProfile({ components: 'forms' });
  // "forms" string is not an array → dropped; only always-on baseline remains
  assert.deepEqual([...p.components].sort(), [...ALWAYS_COMPONENTS].sort());
});

test('components with non-string junk entries are filtered out', () => {
  const p = normalizeProfile({ components: ['forms', 42, null, {}, 'forms', undefined] });
  assert.ok(p.components.includes('forms'));
  assert.ok(!p.components.includes(42));
  assert.ok(!p.components.includes(null));
});

// ── withinLevel with an unknown target keeps the full A+AA set ───────────────
test('withinLevel with an unknown level includes A and AA (fails open)', () => {
  assert.ok(withinLevel({ level: 'A' }, 'AAA'));
  assert.ok(withinLevel({ level: 'AA' }, 'ZZZ'));
});

test('withinLevel on a criterion missing a level is false, not a throw', () => {
  assert.equal(withinLevel({}, 'AA'), false);
});

// ── appliesToComponents on a malformed criterion does not throw ──────────────
test('appliesToComponents survives a criterion with no components array', () => {
  assert.equal(appliesToComponents({}, ['forms']), false);
  assert.equal(appliesToComponents({ components: null }, ['forms']), false);
});

test('appliesToComponents survives a non-array selection', () => {
  // criterion tied to an always-on component still applies regardless
  assert.equal(appliesToComponents({ components: ['text'] }, 'garbage'), true);
  assert.equal(appliesToComponents({ components: ['forms'] }, null), false);
});

// ── scSortKey must never throw on odd ids ───────────────────────────────────
test('scSortKey never throws on empty / malformed ids', () => {
  for (const id of ['', 'abc.def', '1', '1.2', '...', '1.4.10-modal']) {
    assert.doesNotThrow(() => scSortKey(id));
  }
});

// ── huge / unicode / injection inputs are handled by CSV & MD safely ─────────
test('a profile with a huge bogus component list stays bounded and clean', () => {
  const junk = Array.from({ length: 5000 }, (_, i) => `bogus-${i}`);
  const profile = { siteType: 'ecommerce', level: 'AA', components: [...junk, 'forms'] };
  const list = buildChecklist(profile);
  assert.ok(list.length > 0 && list.length <= 60);
  // No bogus id leaked into the output
  assert.ok(!list.some((c) => c.id.startsWith('bogus')));
});

test('CSV output never contains a formula-injection lead char unquoted at cell start', () => {
  // sanity: all real cells are plain text; ensure no cell begins with = + - @ raw
  const csv = toCsv({ siteType: 'government', level: 'AA', components: ['forms', 'tables', 'pdf'] });
  const lines = csv.split('\r\n').slice(1);
  for (const line of lines) {
    // first cell is an SC id like 1.1.1 — must not start with a formula trigger
    assert.ok(!/^[=+\-@]/.test(line), `dangerous CSV lead: ${line.slice(0, 20)}`);
  }
});

// ── determinism: same input → identical output ──────────────────────────────
test('buildChecklist is deterministic across calls', () => {
  const profile = { siteType: 'saas', level: 'AA', components: ['forms', 'custom', 'video'] };
  const a = buildChecklist(profile).map((c) => c.id).join(',');
  const b = buildChecklist(profile).map((c) => c.id).join(',');
  assert.equal(a, b);
});
