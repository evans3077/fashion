export const DEFAULT_THEME_PRESET_ID = 'quiet-luxury';

export const THEME_PRESETS = [
  {
    id: 'quiet-luxury',
    label: 'Quiet Luxury',
    brandName: 'Maison Atelier',
    description: 'Warm porcelain ground, espresso ink & bronze accents',
    bundleDiscountRate: 0.1,
    defaultGender: 'women',
    defaultLookIdx: 0,
    defaultGrade: 'studio',
    announcements: [
      'Complimentary express shipping on orders over $250',
      'Season 26 Edit · Women’s & Men’s Archive Live',
      'Select any complete runway look to save 10%',
    ],
    tokens: {
      '--sf-paper': '#FAF8F5',
      '--sf-card': '#F3EFEA',
      '--sf-surface': '#FFFFFF',
      '--sf-ink': '#181615',
      '--sf-muted': '#6F6962',
      '--sf-line': '#E5DFD7',
      '--sf-accent': '#8C6D53',
      '--sf-on-accent': '#FAF8F5',
      '--sf-ann-bg': '#181615',
      '--sf-ann-fg': '#FAF8F5',
      '--sf-footer-bg': '#181615',
      '--sf-footer-fg': '#FAF8F5',
      '--color-primary-button-background': '#181615',
      '--color-primary-button-text': '#FAF8F5',
      '--font-heading--family': "'Cormorant Garamond', Georgia, serif",
      '--font-body--family': "'Plus Jakarta Sans', 'Helvetica Neue', Arial, sans-serif",
      '--rw-c-stage': '#FFFFFF',
      '--rw-c-panel': '#FAF8F5',
      '--rw-c-text': '#181615',
      '--rw-c-muted': '#6F6962',
      '--rw-c-accent': '#181615',
      '--rw-c-on-accent': '#FAF8F5',
      '--rw-c-line': '#E5DFD7',
      '--rw-card': '#F3EFEA',
      '--rw-hf': "'Cormorant Garamond', Georgia, serif",
      '--rw-hw': '500',
    },
  },
  {
    id: 'soft-minimal',
    label: 'Soft Minimal',
    brandName: 'Maison Atelier',
    description: 'Cool limestone neutrals, slate ink & editorial sage accents',
    bundleDiscountRate: 0.12,
    defaultGender: 'women',
    defaultLookIdx: 1,
    defaultGrade: 'cool',
    announcements: [
      'Soft Minimal Capsule · Save 12% on complete runway looks',
      'Architectural tailoring & Japanese selvedge — Season 26',
      'Complimentary express courier on edits over $250',
    ],
    tokens: {
      '--sf-paper': '#F4F3EF',
      '--sf-card': '#EAE8E2',
      '--sf-surface': '#FAF9F6',
      '--sf-ink': '#222423',
      '--sf-muted': '#656965',
      '--sf-line': '#D8D6CF',
      '--sf-accent': '#58665E',
      '--sf-on-accent': '#F7F6F3',
      '--sf-ann-bg': '#2A2D2B',
      '--sf-ann-fg': '#F4F3EF',
      '--sf-footer-bg': '#222423',
      '--sf-footer-fg': '#F4F3EF',
      '--color-primary-button-background': '#222423',
      '--color-primary-button-text': '#F4F3EF',
      '--font-heading--family': "'Plus Jakarta Sans', 'Helvetica Neue', Arial, sans-serif",
      '--font-body--family': "'Plus Jakarta Sans', 'Helvetica Neue', Arial, sans-serif",
      '--rw-c-stage': '#F9F8F6',
      '--rw-c-panel': '#F4F3EF',
      '--rw-c-text': '#222423',
      '--rw-c-muted': '#656965',
      '--rw-c-accent': '#3F4B44',
      '--rw-c-on-accent': '#F7F6F3',
      '--rw-c-line': '#D8D6CF',
      '--rw-card': '#EAE8E2',
      '--rw-hf': "'Plus Jakarta Sans', 'Helvetica Neue', Arial, sans-serif",
      '--rw-hw': '500',
    },
  },
  {
    id: 'noir-architectural',
    label: 'Noir Architectural',
    brandName: 'Maison Atelier',
    description: 'Deep gallery obsidian, warm bone type & monochrome contrast',
    bundleDiscountRate: 0.15,
    defaultGender: 'men',
    defaultLookIdx: 5,
    defaultGrade: 'noir',
    announcements: [
      'Noir Architectural Edit · Save 15% on complete runway looks',
      'Monochrome wool tailoring & calfskin archive live now',
      'Complimentary express delivery on orders over $250',
    ],
    tokens: {
      '--sf-paper': '#161514',
      '--sf-card': '#22201E',
      '--sf-surface': '#1D1B19',
      '--sf-ink': '#F3EFE9',
      '--sf-muted': '#B5AEA3',
      '--sf-line': '#34302B',
      '--sf-accent': '#C9B396',
      '--sf-on-accent': '#161514',
      '--sf-ann-bg': '#0E0D0C',
      '--sf-ann-fg': '#F3EFE9',
      '--sf-footer-bg': '#0E0D0C',
      '--sf-footer-fg': '#F3EFE9',
      '--color-primary-button-background': '#F3EFE9',
      '--color-primary-button-text': '#161514',
      '--font-heading--family': "'Cormorant Garamond', Georgia, serif",
      '--font-body--family': "'Plus Jakarta Sans', 'Helvetica Neue', Arial, sans-serif",
      '--rw-c-stage': '#FFFFFF',
      '--rw-c-panel': '#1C1B19',
      '--rw-c-text': '#F3EFE9',
      '--rw-c-muted': '#B5AEA3',
      '--rw-c-accent': '#C9B396',
      '--rw-c-on-accent': '#161514',
      '--rw-c-line': '#34302B',
      '--rw-card': '#252320',
      '--rw-hf': "'Cormorant Garamond', Georgia, serif",
      '--rw-hw': '500',
    },
  },
];

const PRESET_BY_ID = new Map(THEME_PRESETS.map((preset) => [preset.id, preset]));

export function resolveThemePreset(value) {
  if (typeof value !== 'string') return DEFAULT_THEME_PRESET_ID;
  const normalized = value.trim().toLowerCase();
  return PRESET_BY_ID.has(normalized) ? normalized : DEFAULT_THEME_PRESET_ID;
}

export function getThemePreset(presetId) {
  const id = resolveThemePreset(presetId);
  return PRESET_BY_ID.get(id) || THEME_PRESETS[0];
}

export function getPresetCssVariables(presetOrId) {
  const preset =
    presetOrId && typeof presetOrId === 'object' && presetOrId.tokens
      ? presetOrId
      : getThemePreset(presetOrId);
  return { ...preset.tokens };
}

export function getAnnouncementMessages(presetOrId) {
  const preset =
    presetOrId && typeof presetOrId === 'object' && Array.isArray(presetOrId.announcements)
      ? presetOrId
      : getThemePreset(presetOrId);
  return preset.announcements.slice();
}

export function formatDiscountPercent(rate) {
  const safe = Number.isFinite(rate) && rate > 0 && rate < 1 ? rate : 0.1;
  return `${Math.round(safe * 100)}%`;
}
