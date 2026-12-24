import Decimal from 'decimal.js';

export interface SoaHeaderInfo {
  soaNumber: string;
  billingDate: string;
  dueDate: string;
  cutoffStart: string;
  cutoffEnd: string;
  agencyName: string;
  agencyAddress: string;
  agencyTin?: string;
  clientName: string;
  clientAddress?: string;
  clientTin?: string;
  siteFilterLabel: string;
}

export function fmtPhp(val: string | number): string {
  return new Decimal(val || 0).toNumber().toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function fmtPct(rateDecimal: string): string {
  return `${new Decimal(rateDecimal || 0).mul(100).toFixed(2).replace(/\.00$/, '')}%`;
}
