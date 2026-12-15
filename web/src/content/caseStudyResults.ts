// Measured results for the Case study, filled in from real runs only (P12: Lighthouse, test
// counts, bundle sizes). A null value is not shown.
export interface Results {
  lighthouse: { page: string; performance: number; accessibility: number; bestPractices: number; seo: number }[] | null;
  unitTests: number | null;
  e2eTests: number | null;
  devices: string[] | null;
  firstLoadKb: number | null;
}

export const RESULTS: Results = {
  lighthouse: null,
  // Final gate before release (P12): vitest, and Playwright across five device projects (tests that do not apply to
  // a device skip there).
  unitTests: 311,
  e2eTests: 245,
  devices: ['an Android phone', 'an iPhone (WebKit)', 'an iPad in both orientations', 'a desktop browser'],
  // First-load JavaScript on the Finder route, gzipped (scripts/check-build.mjs).
  firstLoadKb: 240,
};
