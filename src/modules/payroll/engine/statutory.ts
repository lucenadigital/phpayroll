import Decimal from 'decimal.js';

export interface StatutoryShares {
  sssEe: string;
  sssEr: string;
  ecEr: string;
  philhealthEe: string;
  philhealthEr: string;
  pagibigEe: string;
  pagibigEr: string;
}

export function calculateStatutoryShares(
  monthlyGross: Decimal,
  monthlyBasic: Decimal,
  mode: 'SPLIT_50_50' | 'SECOND_CUTOFF'
): StatutoryShares {
  const factor = mode === 'SPLIT_50_50' ? new Decimal('0.5') : new Decimal('1');

  // 1. SSS (2026: 5% EE + 10% ER on MSC capped at ₱35,000, floor ₱5,000, ₱500 steps)
  const rawMsc = Decimal.min(Decimal.max(monthlyGross, 5000), 35000);
  const msc = rawMsc.div(500).round().mul(500);
  const sssEe = msc.mul('0.05').mul(factor).toDecimalPlaces(2);
  const sssEr = msc.mul('0.10').mul(factor).toDecimalPlaces(2);
  const ecEr = (msc.gte(15000) ? new Decimal(30) : new Decimal(10)).mul(factor).toDecimalPlaces(2);

  // 2. PhilHealth (2026: 5% of Basic Salary split 2.5% EE / 2.5% ER, floor ₱10k, cap ₱100k)
  const phBase = Decimal.min(Decimal.max(monthlyBasic, 10000), 100000);
  const philhealthEe = phBase.mul('0.025').mul(factor).toDecimalPlaces(2);
  const philhealthEr = phBase.mul('0.025').mul(factor).toDecimalPlaces(2);

  // 3. Pag-IBIG (2026: 2% EE / 2% ER capped at ₱10,000 salary = ₱200/mo)
  const piBase = Decimal.min(monthlyBasic, 10000);
  const pagibigEe = piBase.mul('0.02').mul(factor).toDecimalPlaces(2);
  const pagibigEr = piBase.mul('0.02').mul(factor).toDecimalPlaces(2);

  return {
    sssEe: sssEe.toFixed(2),
    sssEr: sssEr.toFixed(2),
    ecEr: ecEr.toFixed(2),
    philhealthEe: philhealthEe.toFixed(2),
    philhealthEr: philhealthEr.toFixed(2),
    pagibigEe: pagibigEe.toFixed(2),
    pagibigEr: pagibigEr.toFixed(2),
  };
}
