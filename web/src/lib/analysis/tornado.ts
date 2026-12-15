// "What would flip it?" (Addendum 1 §5): a sensitivity tornado for the Rent vs buy result.
// Each assumption is moved one step down and one step up with everything else held, and the
// model is run again. The bar is how far the result at the horizon moves; an assumption whose
// step changes which choice comes out ahead is called out. Pure; uses the model unchanged.
import { formatAud } from '../format';
import { simulateRentVsBuy, type RvbInputs } from '../rentVsBuy';

/** Buying ahead by this much (rent net cost minus buy net cost) at the horizon. Negative: renting ahead. */
export const advantage = (inputs: RvbInputs): number => {
  const f = simulateRentVsBuy(inputs).final;
  return f.rentNetCost - f.buyNetCost;
};

export interface Step {
  key: keyof RvbInputs;
  label: string;
  /** One step either way: a relative share for money, points for rates. */
  step: number;
  relative?: boolean;
  /** How the step reads in a sentence. */
  unit: (v: number) => string;
}

const pts = (v: number) => (v === 1 ? '1 point' : `${v} points`);
const pct = (v: number) => `${Math.round(v * 100)}%`;

export const STEPS: Step[] = [
  { key: 'price', label: 'Purchase price', step: 0.1, relative: true, unit: pct },
  { key: 'weeklyRent', label: 'Weekly rent', step: 0.1, relative: true, unit: pct },
  { key: 'ratePct', label: 'Mortgage rate', step: 0.5, unit: pts },
  { key: 'priceGrowthPct', label: 'Price growth', step: 1, unit: pts },
  { key: 'rentGrowthPct', label: 'Rent growth', step: 1, unit: pts },
  { key: 'returnPct', label: 'Return on invested money', step: 1, unit: pts },
  { key: 'depositPct', label: 'Deposit', step: 5, unit: pts },
  { key: 'ownershipPct', label: 'Ownership costs', step: 0.25, unit: pts },
  { key: 'purchaseCostPct', label: 'Purchase costs', step: 1, unit: pts },
];

export interface Bar {
  key: keyof RvbInputs;
  label: string;
  /** The step in words, e.g. "1 points" or "10%". */
  stepText: string;
  low: number;
  high: number;
  /** Largest move either way from the base result. */
  swing: number;
  /** One of the two steps changes which choice comes out ahead. */
  flips: boolean;
  /** Which step flips it, when one does. */
  flipSide: 'low' | 'high' | null;
}

export interface Tornado {
  base: number;
  bars: Bar[];
}

const moved = (inputs: RvbInputs, s: Step, dir: -1 | 1): RvbInputs => ({
  ...inputs,
  [s.key]: s.relative ? inputs[s.key] * (1 + dir * s.step) : inputs[s.key] + dir * s.step,
});

// Below a dollar the two choices are a tie, so a "flip" there is noise.
const side = (v: number) => (Math.abs(v) < 1 ? 0 : Math.sign(v));

export function tornado(inputs: RvbInputs): Tornado {
  const base = advantage(inputs);
  const bars = STEPS.map((s): Bar => {
    const low = advantage(moved(inputs, s, -1));
    const high = advantage(moved(inputs, s, 1));
    const b = side(base);
    const flipLow = b !== 0 && side(low) === -b;
    const flipHigh = b !== 0 && side(high) === -b;
    return {
      key: s.key,
      label: s.label,
      stepText: s.unit(s.step),
      low,
      high,
      swing: Math.max(Math.abs(low - base), Math.abs(high - base)),
      flips: flipLow || flipHigh,
      flipSide: flipLow ? 'low' : flipHigh ? 'high' : null,
    };
  });
  bars.sort((a, b) => b.swing - a.swing || a.label.localeCompare(b.label));
  return { base, bars };
}

/** The tornado's takeaway, phrased with the price and rent the user is looking at. */
export function tornadoSentence(t: Tornado, inputs: RvbInputs, place: string | null): string {
  const where = place ? `${place} at ${formatAud(inputs.price)} and ${formatAud(inputs.weeklyRent)} a week` : `${formatAud(inputs.price)} and ${formatAud(inputs.weeklyRent)} a week`;
  const winner = side(t.base) > 0 ? 'buying' : side(t.base) < 0 ? 'renting' : null;
  const top = t.bars[0];
  if (!winner || !top) return `For ${where}, the two choices tie, so any change in the assumptions decides it.`;
  const flips = t.bars.filter((b) => b.flips);
  if (flips.length === 0) {
    return `For ${where}, ${winner} stays ahead whichever single assumption moves one step; ${top.label.toLowerCase()} moves the result most.`;
  }
  const f = flips[0]!;
  const dir = f.flipSide === 'low' ? 'lower' : 'higher';
  const more = flips.length > 1 ? `, and ${flips.length - 1} other assumption${flips.length > 2 ? 's' : ''} would too` : '';
  return `For ${where}, ${winner} comes out ahead, but ${f.label.toLowerCase()} ${f.stepText} ${dir} would flip it${more}.`;
}
