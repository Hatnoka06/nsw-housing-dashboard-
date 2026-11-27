// Rent versus buy model (BUILD_SPEC 5.4). Pure; all percentages are in percent units.
//
// Buy:  cash paid = interest + principal + ownership costs + purchase costs
//       net cost  = cash paid - (equity - deposit)
//                 = interest + ownership costs + purchase costs - change in home value
//       Principal repaid is cash out that comes straight back as equity, so it must be
//       counted on both sides or it would be credited to the buyer twice.
// Rent: net cost  = cumulative rent - investment gain on (deposit + purchase costs)

export interface RvbInputs {
  price: number;
  weeklyRent: number;
  depositPct: number;
  ratePct: number;
  termYears: number;
  priceGrowthPct: number;
  rentGrowthPct: number;
  /** Rates, insurance and maintenance, as % of the home's value each year. */
  ownershipPct: number;
  /** Stamp duty and fees, as % of the purchase price. */
  purchaseCostPct: number;
  /** Return on the money a renter keeps invested. */
  returnPct: number;
  horizonYears: number;
}

export const RVB_LIMITS: Record<keyof RvbInputs, readonly [number, number]> = {
  price: [10_000, 100_000_000],
  weeklyRent: [0, 50_000],
  depositPct: [0, 100],
  ratePct: [0, 25],
  termYears: [1, 40],
  priceGrowthPct: [-20, 25],
  rentGrowthPct: [-20, 25],
  ownershipPct: [0, 15],
  purchaseCostPct: [0, 25],
  returnPct: [-20, 25],
  horizonYears: [1, 40],
};

export interface RvbYear {
  year: number;
  interestPaid: number;
  principalPaid: number;
  ownershipPaid: number;
  purchaseCosts: number;
  loanBalance: number;
  homeValue: number;
  equity: number;
  buyNetCost: number;
  rentPaid: number;
  investmentGain: number;
  rentNetCost: number;
}

export interface RvbResult {
  loan: number;
  deposit: number;
  monthlyRepayment: number;
  /** Year 0 (purchase day) to the horizon. */
  years: RvbYear[];
  final: RvbYear;
  /** First year in which buying has cost no more than renting, if any. */
  breakEvenYear: number | null;
  /** Renting becomes cheaper again after the break even year. */
  reversesLater: boolean;
}

export function sanitiseInputs(inputs: RvbInputs): RvbInputs {
  const out = { ...inputs };
  for (const key of Object.keys(RVB_LIMITS) as (keyof RvbInputs)[]) {
    const [lo, hi] = RVB_LIMITS[key];
    const v = Number.isFinite(out[key]) ? out[key] : lo;
    out[key] = Math.min(hi, Math.max(lo, v));
  }
  out.termYears = Math.round(out.termYears);
  out.horizonYears = Math.round(out.horizonYears);
  return out;
}

export function monthlyRepayment(loan: number, ratePct: number, termYears: number): number {
  const months = termYears * 12;
  if (loan <= 0 || months <= 0) return 0;
  const r = ratePct / 100 / 12;
  return r === 0 ? loan / months : (loan * r) / (1 - (1 + r) ** -months);
}

export function simulateRentVsBuy(raw: RvbInputs): RvbResult {
  const i = sanitiseInputs(raw);
  const deposit = (i.price * i.depositPct) / 100;
  const loan = i.price - deposit;
  const purchaseCosts = (i.price * i.purchaseCostPct) / 100;
  const payment = monthlyRepayment(loan, i.ratePct, i.termYears);
  const monthlyRate = i.ratePct / 100 / 12;
  const termMonths = i.termYears * 12;
  const invested = deposit + purchaseCosts;

  let balance = loan;
  let interestPaid = 0;
  let principalPaid = 0;
  let ownershipPaid = 0;
  let rentPaid = 0;
  const years: RvbYear[] = [];

  for (let year = 0; year <= i.horizonYears; year++) {
    if (year > 0) {
      for (let m = (year - 1) * 12 + 1; m <= year * 12; m++) {
        if (m > termMonths || balance <= 0) break;
        const interest = balance * monthlyRate;
        // The last payment clears whatever rounding left behind.
        const principal = m === termMonths ? balance : Math.min(balance, payment - interest);
        interestPaid += interest;
        principalPaid += principal;
        balance -= principal;
      }
      const valueAtStart = i.price * (1 + i.priceGrowthPct / 100) ** (year - 1);
      ownershipPaid += (valueAtStart * i.ownershipPct) / 100;
      rentPaid += i.weeklyRent * 52 * (1 + i.rentGrowthPct / 100) ** (year - 1);
    }
    const homeValue = i.price * (1 + i.priceGrowthPct / 100) ** year;
    const loanBalance = Math.max(0, balance);
    const equity = homeValue - loanBalance;
    const cashPaid = interestPaid + principalPaid + ownershipPaid + purchaseCosts;
    const investmentGain = invested * ((1 + i.returnPct / 100) ** year - 1);
    years.push({
      year,
      interestPaid,
      principalPaid,
      ownershipPaid,
      purchaseCosts,
      loanBalance,
      homeValue,
      equity,
      buyNetCost: cashPaid - (equity - deposit),
      rentPaid,
      investmentGain,
      rentNetCost: rentPaid - investmentGain,
    });
  }

  // Half a cent of tolerance so floating point noise cannot move the break even year.
  const buyWins = (y: RvbYear) => y.buyNetCost <= y.rentNetCost + 0.005;
  const first = years.find((y) => y.year > 0 && buyWins(y)) ?? null;
  return {
    loan,
    deposit,
    monthlyRepayment: payment,
    years,
    final: years[years.length - 1]!,
    breakEvenYear: first?.year ?? null,
    reversesLater: first !== null && years.some((y) => y.year > first.year && !buyWins(y)),
  };
}
