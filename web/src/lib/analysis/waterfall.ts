// "Where the money goes" (Addendum 4, chart 7): year-one costs of buying against renting, from
// the Rent vs buy model and its defaults. ILLUSTRATIVE: it uses placeholder rates, not market data,
// and the page labels it so. Principal repaid is left out (it comes back as equity) and so is any
// change in the home's value (no forecast).
import { formatAud } from '../format';
import { sanitiseInputs, simulateRentVsBuy, type RvbInputs } from '../rentVsBuy';

export interface CostStep {
  key: 'opportunity' | 'interest' | 'duty' | 'ownership' | 'rent';
  label: string;
  amount: number;
}

export interface Waterfall {
  buy: CostStep[];
  rent: CostStep[];
  buyTotal: number;
  rentTotal: number;
}

export function yearOneCosts(raw: RvbInputs): Waterfall {
  const i = sanitiseInputs(raw);
  const y1 = simulateRentVsBuy({ ...i, horizonYears: Math.max(1, i.horizonYears) }).years[1]!;
  const deposit = (i.price * i.depositPct) / 100;
  const purchase = (i.price * i.purchaseCostPct) / 100;
  const buy: CostStep[] = [
    { key: 'opportunity', label: 'Return given up on the deposit and fees', amount: (deposit + purchase) * (i.returnPct / 100) },
    { key: 'interest', label: 'Loan interest', amount: y1.interestPaid },
    { key: 'duty', label: `Stamp duty and fees, spread over ${i.horizonYears} years`, amount: purchase / Math.max(1, i.horizonYears) },
    { key: 'ownership', label: 'Rates, insurance, strata and maintenance', amount: y1.ownershipPaid },
  ];
  const rent: CostStep[] = [{ key: 'rent', label: 'Rent', amount: y1.rentPaid }];
  const sum = (s: CostStep[]) => s.reduce((a, c) => a + c.amount, 0);
  return { buy, rent, buyTotal: sum(buy), rentTotal: sum(rent) };
}

export function waterfallTakeaway(w: Waterfall): string {
  const gap = w.buyTotal - w.rentTotal;
  const biggest = [...w.buy].sort((a, b) => b.amount - a.amount)[0]!;
  const lead =
    Math.abs(gap) < 0.05 * w.rentTotal
      ? `In year one, buying and renting cost about the same (${formatAud(w.buyTotal)} against ${formatAud(w.rentTotal)}).`
      : `In year one, buying costs ${formatAud(Math.abs(gap))} ${gap > 0 ? 'more' : 'less'} than renting (${formatAud(w.buyTotal)} against ${formatAud(w.rentTotal)}).`;
  return `${lead} ${biggest.label} is the largest part. Illustrative: placeholder rates, before any change in the home's value.`;
}
