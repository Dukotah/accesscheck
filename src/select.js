// select.js — the checklist builder (pure logic). No DOM access.
//
// Given a project profile (site type + selected components + compliance level)
// this filters the WCAG 2.2 criteria database down to exactly what applies,
// groups it by principle, and can serialize the result to CSV.

import {
  CRITERIA,
  COMPONENTS,
  SITE_TYPES,
  LEVELS,
} from './criteria.js';

const PRINCIPLE_ORDER = [
  'perceivable',
  'operable',
  'understandable',
  'robust',
];

const PRINCIPLE_LABELS = {
  perceivable: 'Perceivable',
  operable: 'Operable',
  understandable: 'Understandable',
  robust: 'Robust',
};

/** IDs of components that always apply regardless of user selection. */
export const ALWAYS_COMPONENTS = COMPONENTS.filter((c) => c.always).map(
  (c) => c.id,
);

const COMPONENT_IDS = new Set(COMPONENTS.map((c) => c.id));
const SITE_TYPE_IDS = new Set(SITE_TYPES.map((s) => s.id));

/** Sort key so "1.4.10" sorts after "1.4.4", and suffixed ids stay near base. */
export function scSortKey(id) {
  const base = id.split('-')[0];
  return base
    .split('.')
    .map((n) => String(Number(n)).padStart(3, '0'))
    .join('.') + (id.includes('-') ? 'z' + id : '');
}

/** Does a criterion apply to this site type? */
export function appliesToSiteType(criterion, siteType) {
  if (criterion.siteTypes === 'all') return true;
  if (!Array.isArray(criterion.siteTypes)) return true;
  return criterion.siteTypes.includes(siteType);
}

/** Does a criterion apply given the selected component set? */
export function appliesToComponents(criterion, selectedComponents) {
  const comps = Array.isArray(criterion?.components) ? criterion.components : [];
  const selected = Array.isArray(selectedComponents) ? selectedComponents : [];
  return comps.some(
    (c) => selected.includes(c) || ALWAYS_COMPONENTS.includes(c),
  );
}

/** Is this criterion's level within the requested compliance level? */
export function withinLevel(criterion, level) {
  // Unknown level → treat as the full A+AA target rather than excluding all.
  const idx = LEVELS.indexOf(level);
  const wanted = idx === -1 ? [...LEVELS] : LEVELS.slice(0, idx + 1);
  return wanted.includes(criterion?.level);
}

/**
 * Normalize + validate a raw profile object.
 * Unknown component / site-type ids are dropped; level defaults to "AA".
 * Always-on components are merged in automatically.
 */
export function normalizeProfile(profile = {}) {
  // Tolerate null / primitives / arrays — any non-plain-object collapses to
  // defaults rather than throwing on property access.
  if (profile == null || typeof profile !== 'object' || Array.isArray(profile)) {
    profile = {};
  }
  const siteType = SITE_TYPE_IDS.has(profile.siteType)
    ? profile.siteType
    : SITE_TYPES[0].id;

  const level = LEVELS.includes(profile.level) ? profile.level : 'AA';

  const chosen = Array.isArray(profile.components) ? profile.components : [];
  const components = [
    ...new Set(
      [...chosen, ...ALWAYS_COMPONENTS].filter((c) => COMPONENT_IDS.has(c)),
    ),
  ];

  return { siteType, level, components };
}

/**
 * Build the filtered, sorted checklist for a profile.
 * Returns an array of criterion objects (copies) in stable SC order.
 */
export function buildChecklist(profile) {
  const { siteType, level, components } = normalizeProfile(profile);

  return CRITERIA.filter(
    (c) =>
      withinLevel(c, level) &&
      appliesToSiteType(c, siteType) &&
      appliesToComponents(c, components),
  )
    .map((c) => ({ ...c }))
    .sort((a, b) => scSortKey(a.id).localeCompare(scSortKey(b.id)));
}

/**
 * Build the checklist grouped by WCAG principle, in canonical order.
 * Returns [{ principle, label, items: [...] }, ...] (empty groups omitted).
 */
export function buildGroupedChecklist(profile) {
  const items = buildChecklist(profile);
  return PRINCIPLE_ORDER.map((principle) => ({
    principle,
    label: PRINCIPLE_LABELS[principle],
    items: items.filter((i) => i.principle === principle),
  })).filter((g) => g.items.length > 0);
}

/** Summary counts for a built checklist. */
export function summarize(profile) {
  const items = buildChecklist(profile);
  const byLevel = { A: 0, AA: 0 };
  let new22 = 0;
  for (const i of items) {
    byLevel[i.level] = (byLevel[i.level] || 0) + 1;
    if (i.new22) new22 += 1;
  }
  return { total: items.length, byLevel, new22 };
}

/** RFC-4180-ish CSV field escaping. */
export function escapeCsv(value) {
  const s = value == null ? '' : String(value);
  if (/[",\r\n]/.test(s)) {
    return '"' + s.replace(/"/g, '""') + '"';
  }
  return s;
}

/**
 * Serialize a built checklist to a CSV string.
 * Columns: SC, Name, Level, Principle, New in 2.2, Description, How to test, Common failure.
 */
export function toCsv(profile) {
  const items = buildChecklist(profile);
  const header = [
    'SC',
    'Name',
    'Level',
    'Principle',
    'New in 2.2',
    'Description',
    'How to test',
    'Common failure',
  ];
  const rows = items.map((i) => [
    i.id.split('-')[0],
    i.name,
    i.level,
    PRINCIPLE_LABELS[i.principle],
    i.new22 ? 'yes' : '',
    i.plain,
    i.test,
    i.failure,
  ]);
  return [header, ...rows]
    .map((row) => row.map(escapeCsv).join(','))
    .join('\r\n');
}

/**
 * Serialize a built checklist to a GitHub-flavored Markdown task list,
 * grouped by principle. Useful for pasting into an issue or PR.
 */
export function toMarkdown(profile) {
  const { siteType, level } = normalizeProfile(profile);
  const siteLabel =
    SITE_TYPES.find((s) => s.id === siteType)?.label ?? siteType;
  const groups = buildGroupedChecklist(profile);
  const lines = [
    `# WCAG 2.2 Checklist — ${siteLabel} (Level ${level})`,
    '',
  ];
  for (const g of groups) {
    lines.push(`## ${g.label}`, '');
    for (const i of g.items) {
      const sc = i.id.split('-')[0];
      lines.push(`- [ ] **${sc} ${i.name}** (Level ${i.level}) — ${i.plain}`);
    }
    lines.push('');
  }
  return lines.join('\n').trimEnd() + '\n';
}
