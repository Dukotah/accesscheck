// examples.js — sample project profiles (pure data). Handy for demos & docs.
// Each is a valid input to buildChecklist / buildGroupedChecklist / toCsv.

export const EXAMPLE_PROFILES = [
  {
    label: 'E-commerce checkout',
    profile: {
      siteType: 'ecommerce',
      level: 'AA',
      components: ['images', 'forms', 'navigation', 'links', 'modals', 'carousels'],
    },
  },
  {
    label: 'SaaS dashboard',
    profile: {
      siteType: 'saas',
      level: 'AA',
      components: ['forms', 'navigation', 'links', 'modals', 'tables', 'custom'],
    },
  },
  {
    label: 'Content blog',
    profile: {
      siteType: 'blog',
      level: 'AA',
      components: ['images', 'links', 'navigation', 'video'],
    },
  },
  {
    label: 'Government portal',
    profile: {
      siteType: 'government',
      level: 'AA',
      components: ['forms', 'navigation', 'links', 'tables', 'pdf'],
    },
  },
];
