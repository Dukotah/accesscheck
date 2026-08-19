// app.js — the DOM layer. The ONLY file that touches the browser.
// All checklist logic lives in the pure modules it imports.

import { COMPONENTS, SITE_TYPES, LEVELS } from './criteria.js';
import {
  buildGroupedChecklist,
  summarize,
  toCsv,
  toMarkdown,
  ALWAYS_COMPONENTS,
} from './select.js';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const state = {
  siteType: SITE_TYPES[0].id,
  components: [...ALWAYS_COMPONENTS],
  level: 'AA',
  query: '',
  levelFilter: 'all',
};

// ── build the Step 1 site-type chips ────────────────────────────────────────
function renderSiteTypes() {
  const box = $('#site-types');
  box.innerHTML = '';
  for (const s of SITE_TYPES) {
    const label = document.createElement('label');
    label.className = 'chip';
    label.innerHTML =
      `<input type="radio" name="siteType" value="${s.id}"` +
      `${s.id === state.siteType ? ' checked' : ''}> ${s.label}`;
    label.querySelector('input').addEventListener('change', () => {
      state.siteType = s.id;
      render();
    });
    box.appendChild(label);
  }
}

// ── build the Step 2 component checkboxes ───────────────────────────────────
function renderComponents() {
  const box = $('#components');
  box.innerHTML = '';
  for (const c of COMPONENTS) {
    const locked = !!c.always;
    const checked = state.components.includes(c.id) || locked;
    const label = document.createElement('label');
    label.className = 'chip' + (locked ? ' locked' : '');
    label.innerHTML =
      `<input type="checkbox" value="${c.id}"` +
      `${checked ? ' checked' : ''}${locked ? ' disabled' : ''}> ${c.label}`;
    if (!locked) {
      label.querySelector('input').addEventListener('change', (e) => {
        if (e.target.checked) {
          if (!state.components.includes(c.id)) state.components.push(c.id);
        } else {
          state.components = state.components.filter((x) => x !== c.id);
        }
        render();
      });
    }
    box.appendChild(label);
  }
}

// ── build the Step 3 level options ──────────────────────────────────────────
function renderLevels() {
  const box = $('#levels');
  box.innerHTML = '';
  const meta = {
    A: 'The minimum. Core barriers only.',
    AA: 'The legal target for ADA & EAA. Recommended.',
  };
  for (const lv of LEVELS) {
    const label = document.createElement('label');
    label.className = 'level-opt';
    label.innerHTML =
      `<input type="radio" name="level" value="${lv}"` +
      `${lv === state.level ? ' checked' : ''}>` +
      `<strong>Level ${lv}</strong><span>${meta[lv]}</span>`;
    label.querySelector('input').addEventListener('change', () => {
      state.level = lv;
      render();
    });
    box.appendChild(label);
  }
}

function currentProfile() {
  return {
    siteType: state.siteType,
    components: state.components,
    level: state.level,
  };
}

function matchesFilters(item) {
  if (state.levelFilter !== 'all' && item.level !== state.levelFilter) {
    return false;
  }
  const q = state.query.trim().toLowerCase();
  if (!q) return true;
  const hay = `${item.id} ${item.name} ${item.plain} ${item.test} ${item.failure}`.toLowerCase();
  return hay.includes(q);
}

// ── render the summary + grouped checklist ──────────────────────────────────
function renderChecklist() {
  const profile = currentProfile();
  const groups = buildGroupedChecklist(profile);
  const s = summarize(profile);

  $('#summary').innerHTML =
    `<span class="stat"><b>${s.total}</b> criteria for your project</span>` +
    `<span class="stat">Level A: <b>${s.byLevel.A}</b></span>` +
    `<span class="stat">Level AA: <b>${s.byLevel.AA}</b></span>` +
    `<span class="stat">New in 2.2: <b>${s.new22}</b></span>`;

  const out = $('#results');
  out.innerHTML = '';
  let shown = 0;

  for (const g of groups) {
    const visible = g.items.filter(matchesFilters);
    if (!visible.length) continue;
    shown += visible.length;

    const section = document.createElement('section');
    section.className = 'group';
    const h = document.createElement('h3');
    h.textContent = g.label;
    section.appendChild(h);

    for (const i of visible) {
      const sc = i.id.split('-')[0];
      const card = document.createElement('article');
      card.className = 'card';
      card.innerHTML =
        `<div class="top">` +
        `<span class="sc">${sc}</span>` +
        `<span class="name">${escapeHtml(i.name)}</span>` +
        `<span class="badge ${i.level}">Level ${i.level}</span>` +
        (i.new22 ? `<span class="badge new">New in 2.2</span>` : '') +
        `</div>` +
        `<p class="plain">${escapeHtml(i.plain)}</p>` +
        `<details><summary>How to test &amp; common failure</summary>` +
        `<div class="body">` +
        `<span class="label">How to test</span>${escapeHtml(i.test)}` +
        `<span class="label">Common failure</span>` +
        `<span class="fail">${escapeHtml(i.failure)}</span>` +
        `</div></details>`;
      section.appendChild(card);
    }
    out.appendChild(section);
  }

  if (shown === 0) {
    out.innerHTML = `<p class="empty">No criteria match your current filter. Clear the search or level filter.</p>`;
  }
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[ch]));
}

function download(filename, text, mime) {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function slug() {
  return `wcag-${state.siteType}-level-${state.level}`;
}

function render() {
  renderChecklist();
}

function wireToolbar() {
  $('#search').addEventListener('input', (e) => {
    state.query = e.target.value;
    renderChecklist();
  });
  $('#level-filter').addEventListener('change', (e) => {
    state.levelFilter = e.target.value;
    renderChecklist();
  });
  $('#download-csv').addEventListener('click', () => {
    download(`${slug()}.csv`, toCsv(currentProfile()), 'text/csv;charset=utf-8');
  });
  $('#download-md').addEventListener('click', () => {
    download(`${slug()}.md`, toMarkdown(currentProfile()), 'text/markdown;charset=utf-8');
  });
  $('#copy-md').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    try {
      await navigator.clipboard.writeText(toMarkdown(currentProfile()));
      const old = btn.textContent;
      btn.textContent = 'Copied!';
      setTimeout(() => { btn.textContent = old; }, 1400);
    } catch {
      btn.textContent = 'Copy failed';
    }
  });
}

export function init() {
  renderSiteTypes();
  renderComponents();
  renderLevels();
  wireToolbar();
  render();
}

// Only auto-init in a browser; keeps this module importable under node.
if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
}
