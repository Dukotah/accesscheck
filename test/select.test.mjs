import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildChecklist,
  buildGroupedChecklist,
  normalizeProfile,
  summarize,
  appliesToSiteType,
  appliesToComponents,
  withinLevel,
  scSortKey,
  ALWAYS_COMPONENTS,
} from '../src/select.js';

// ── normalizeProfile ────────────────────────────────────────────────────────
test('normalizeProfile fills defaults for an empty profile', () => {
  const p = normalizeProfile();
  assert.equal(p.siteType, 'ecommerce');
  assert.equal(p.level, 'AA');
  assert.ok(p.components.includes('text'));
});

test('normalizeProfile drops unknown components', () => {
  const p = normalizeProfile({ components: ['forms', 'nope', 'zzz'] });
  assert.ok(p.components.includes('forms'));
  assert.ok(!p.components.includes('nope'));
});

test('normalizeProfile always merges in always-on components', () => {
  const p = normalizeProfile({ components: ['forms'] });
  for (const a of ALWAYS_COMPONENTS) assert.ok(p.components.includes(a));
});

test('normalizeProfile dedupes components', () => {
  const p = normalizeProfile({ components: ['forms', 'forms', 'text'] });
  assert.equal(p.components.filter((c) => c === 'forms').length, 1);
});

test('normalizeProfile falls back on invalid siteType and level', () => {
  const p = normalizeProfile({ siteType: 'bogus', level: 'AAA' });
  assert.equal(p.siteType, 'ecommerce');
  assert.equal(p.level, 'AA');
});

// ── withinLevel ─────────────────────────────────────────────────────────────
test('level A profile excludes AA criteria', () => {
  assert.ok(withinLevel({ level: 'A' }, 'A'));
  assert.ok(!withinLevel({ level: 'AA' }, 'A'));
});

test('level AA profile includes both A and AA', () => {
  assert.ok(withinLevel({ level: 'A' }, 'AA'));
  assert.ok(withinLevel({ level: 'AA' }, 'AA'));
});

// ── appliesToSiteType ───────────────────────────────────────────────────────
test('a site-scoped criterion applies only to its site types', () => {
  const c = { siteTypes: ['ecommerce'] };
  assert.ok(appliesToSiteType(c, 'ecommerce'));
  assert.ok(!appliesToSiteType(c, 'blog'));
});

test('an "all" criterion applies to every site type', () => {
  const c = { siteTypes: 'all' };
  assert.ok(appliesToSiteType(c, 'blog'));
  assert.ok(appliesToSiteType(c, 'government'));
});

// ── appliesToComponents ─────────────────────────────────────────────────────
test('component-scoped criterion needs a matching selected component', () => {
  const c = { components: ['forms'] };
  assert.ok(appliesToComponents(c, ['forms']));
  assert.ok(!appliesToComponents(c, ['images']));
});

test('a criterion tied to an always-on component always applies', () => {
  const c = { components: ['text'] };
  assert.ok(appliesToComponents(c, []));
});

// ── buildChecklist ──────────────────────────────────────────────────────────
test('minimal profile still yields the always-on baseline', () => {
  const list = buildChecklist({ siteType: 'blog', level: 'AA', components: [] });
  assert.ok(list.length > 0);
  // 1.4.3 Contrast (color, always-on) must be present.
  assert.ok(list.some((c) => c.id === '1.4.3'));
});

test('adding forms surfaces form-specific criteria', () => {
  const without = buildChecklist({ siteType: 'blog', level: 'AA', components: [] });
  const withForms = buildChecklist({ siteType: 'blog', level: 'AA', components: ['forms'] });
  assert.ok(withForms.length > without.length);
  assert.ok(withForms.some((c) => c.id === '3.3.1')); // Error Identification
  assert.ok(!without.some((c) => c.id === '3.3.1'));
});

test('adding video surfaces caption/audio-description criteria', () => {
  const list = buildChecklist({ siteType: 'blog', level: 'AA', components: ['video'] });
  assert.ok(list.some((c) => c.id === '1.2.2'));
  assert.ok(list.some((c) => c.id === '1.2.5'));
});

test('level A drops the AA-only caption/contrast items', () => {
  const aa = buildChecklist({ siteType: 'blog', level: 'AA', components: ['video'] });
  const a = buildChecklist({ siteType: 'blog', level: 'A', components: ['video'] });
  assert.ok(aa.some((c) => c.id === '1.4.3')); // AA contrast
  assert.ok(!a.some((c) => c.id === '1.4.3'));
  assert.ok(a.length < aa.length);
});

test('e-commerce surfaces error-prevention that a blog does not', () => {
  const shop = buildChecklist({ siteType: 'ecommerce', level: 'AA', components: ['forms'] });
  const blog = buildChecklist({ siteType: 'blog', level: 'AA', components: ['forms'] });
  assert.ok(shop.some((c) => c.id === '3.3.4')); // Error Prevention (legal/financial)
  assert.ok(!blog.some((c) => c.id === '3.3.4'));
});

test('checklist is sorted in canonical SC order', () => {
  const list = buildChecklist({ siteType: 'saas', level: 'AA', components: ['forms', 'tables', 'video'] });
  const keys = list.map((c) => scSortKey(c.id));
  const sorted = [...keys].sort((a, b) => a.localeCompare(b));
  assert.deepEqual(keys, sorted);
});

test('1.4.10 sorts after 1.4.4 (numeric, not lexical)', () => {
  assert.ok(scSortKey('1.4.10') > scSortKey('1.4.4'));
  assert.ok(scSortKey('1.4.4') > scSortKey('1.4.3'));
});

test('selecting every component yields a large but bounded list', () => {
  const all = [
    'images', 'forms', 'navigation', 'links', 'video', 'audio',
    'modals', 'tables', 'carousels', 'custom', 'pdf',
  ];
  const list = buildChecklist({ siteType: 'government', level: 'AA', components: all });
  assert.ok(list.length >= 40);
  assert.ok(list.length <= 60);
});

test('no duplicate SC ids appear in a built checklist', () => {
  const list = buildChecklist({ siteType: 'ecommerce', level: 'AA', components: ['forms', 'images'] });
  const ids = list.map((c) => c.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('buildChecklist returns copies, not shared references', () => {
  const list = buildChecklist({ siteType: 'blog', level: 'A', components: [] });
  list[0].plain = 'MUTATED';
  const again = buildChecklist({ siteType: 'blog', level: 'A', components: [] });
  assert.notEqual(again[0].plain, 'MUTATED');
});

// ── grouping ────────────────────────────────────────────────────────────────
test('grouped checklist orders principles canonically', () => {
  const groups = buildGroupedChecklist({ siteType: 'saas', level: 'AA', components: ['forms', 'video'] });
  const order = groups.map((g) => g.principle);
  const expected = ['perceivable', 'operable', 'understandable', 'robust'];
  // present principles appear in canonical relative order
  const filtered = expected.filter((p) => order.includes(p));
  assert.deepEqual(order, filtered);
});

test('grouped checklist omits empty principle groups', () => {
  const groups = buildGroupedChecklist({ siteType: 'blog', level: 'A', components: [] });
  for (const g of groups) assert.ok(g.items.length > 0);
});

test('grouped item count equals flat item count', () => {
  const profile = { siteType: 'ecommerce', level: 'AA', components: ['forms', 'images', 'tables'] };
  const flat = buildChecklist(profile).length;
  const grouped = buildGroupedChecklist(profile).reduce((n, g) => n + g.items.length, 0);
  assert.equal(flat, grouped);
});

// ── summarize ───────────────────────────────────────────────────────────────
test('summarize counts total, per-level, and new-2.2', () => {
  const s = summarize({ siteType: 'saas', level: 'AA', components: ['forms', 'custom'] });
  assert.equal(s.total, s.byLevel.A + s.byLevel.AA);
  assert.ok(s.new22 >= 1);
  assert.ok(s.total > 0);
});

test('level A summary has zero AA items', () => {
  const s = summarize({ siteType: 'saas', level: 'A', components: ['forms'] });
  assert.equal(s.byLevel.AA, 0);
});
