import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CRITERIA,
  COMPONENTS,
  SITE_TYPES,
  LEVELS,
} from '../src/criteria.js';

test('database has a substantial number of criteria', () => {
  assert.ok(CRITERIA.length >= 45, `only ${CRITERIA.length} criteria`);
});

test('every criterion has all required fields', () => {
  for (const c of CRITERIA) {
    assert.ok(c.id, `missing id`);
    assert.ok(c.name, `${c.id} missing name`);
    assert.ok(['A', 'AA'].includes(c.level), `${c.id} bad level ${c.level}`);
    assert.ok(
      ['perceivable', 'operable', 'understandable', 'robust'].includes(
        c.principle,
      ),
      `${c.id} bad principle`,
    );
    assert.ok(c.plain && c.plain.length > 10, `${c.id} weak plain`);
    assert.ok(c.test && c.test.length > 10, `${c.id} weak test`);
    assert.ok(c.failure && c.failure.length > 10, `${c.id} weak failure`);
    assert.ok(Array.isArray(c.components) && c.components.length, `${c.id} components`);
    assert.ok(
      c.siteTypes === 'all' || Array.isArray(c.siteTypes),
      `${c.id} bad siteTypes`,
    );
  }
});

test('criterion ids are unique', () => {
  const ids = CRITERIA.map((c) => c.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('all component references point to real components', () => {
  const valid = new Set(COMPONENTS.map((c) => c.id));
  for (const c of CRITERIA) {
    for (const comp of c.components) {
      assert.ok(valid.has(comp), `${c.id} references unknown component ${comp}`);
    }
  }
});

test('all array siteType references point to real site types', () => {
  const valid = new Set(SITE_TYPES.map((s) => s.id));
  for (const c of CRITERIA) {
    if (Array.isArray(c.siteTypes)) {
      for (const st of c.siteTypes) {
        assert.ok(valid.has(st), `${c.id} references unknown siteType ${st}`);
      }
    }
  }
});

test('4.1.1 Parsing is intentionally absent (removed in WCAG 2.2)', () => {
  assert.ok(!CRITERIA.some((c) => c.id === '4.1.1'));
});

test('database includes the new WCAG 2.2 criteria', () => {
  const new22Ids = CRITERIA.filter((c) => c.new22).map((c) => c.id.split('-')[0]);
  for (const id of ['2.4.11', '2.5.7', '2.5.8', '3.2.6', '3.3.7', '3.3.8']) {
    assert.ok(new22Ids.includes(id), `missing new 2.2 SC ${id}`);
  }
});

test('database covers all four principles', () => {
  const principles = new Set(CRITERIA.map((c) => c.principle));
  assert.equal(principles.size, 4);
});

test('both compliance levels are represented', () => {
  assert.deepEqual([...LEVELS], ['A', 'AA']);
  assert.ok(CRITERIA.some((c) => c.level === 'A'));
  assert.ok(CRITERIA.some((c) => c.level === 'AA'));
});

test('canonical single-A keyboard/contrast criteria exist', () => {
  const ids = new Set(CRITERIA.map((c) => c.id));
  for (const id of ['1.1.1', '1.4.3', '2.1.1', '2.4.7', '4.1.2']) {
    assert.ok(ids.has(id), `missing core SC ${id}`);
  }
});

test('always-on components are flagged', () => {
  const always = COMPONENTS.filter((c) => c.always).map((c) => c.id);
  assert.ok(always.includes('text'));
  assert.ok(always.includes('keyboard'));
  assert.ok(always.includes('color'));
});
