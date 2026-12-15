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
  unitTests: null,
  e2eTests: null,
  devices: null,
  firstLoadKb: null,
};
