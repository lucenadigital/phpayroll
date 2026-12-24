import Decimal from 'decimal.js';
import { ClientSoaSummary } from '@/modules/payroll/engine/billing';
import { SoaHeaderInfo } from '../billing/billing-format';

function esc(val: string | number): string {
  const s = String(val ?? '');
  return s.includes(',') || s.includes('"') || s.includes('\n')
    ? `"${s.replace(/"/g, '""')}"`
    : s;
}

export function downloadSoaCsv(header: SoaHeaderInfo, summary: ClientSoaSummary) {
  const lines: string[] = [
    ['SOA Number', header.soaNumber, 'Client', header.clientName].map(esc).join(','),
    ['Cutoff Period', `${header.cutoffStart} to ${header.cutoffEnd}`, 'Billing Date', header.billingDate].map(esc).join(','),
    '',
    [
      'Employee Code',
      'Personnel Name',
      'Sites',
      'Shifts',
      'Reg Hrs',
      'OT Hrs',
      'Basic + ECOLA',
      'OT + ND',
      'ER Gov Shares',
      '13th / SIL / Retirement',
      'Reimbursable Subtotal',
    ].map(esc).join(','),
  ];

  for (const l of summary.lines) {
    const basicEcola = new Decimal(l.basicPay).plus(l.ecolaPay).toFixed(2);
    const otNd = new Decimal(l.overtimePay).plus(l.nightDiffPay).toFixed(2);
    const erGov = new Decimal(l.sssEr).plus(l.ecEr).plus(l.philhealthEr).plus(l.pagibigEr).toFixed(2);
    const accruals = new Decimal(l.thirteenthMonthAccrual).plus(l.silAccrual).plus(l.retirementAccrual).toFixed(2);

    lines.push(
      [
        l.employeeCode,
        l.employeeName,
        l.siteNames.join(' | '),
        l.shiftsCount,
        l.regularHours,
        l.overtimeHours,
        basicEcola,
        otNd,
        erGov,
        accruals,
        l.totalGuardCost,
      ].map(esc).join(',')
    );
  }

  lines.push('');
  lines.push(['Total Reimbursable Cost', summary.totalReimbursableCost].map(esc).join(','));
  lines.push(['Agency Admin Fee', summary.adminFeeAmount].map(esc).join(','));
  lines.push(['VAT', summary.vatAmount].map(esc).join(','));
  lines.push(['TOTAL AMOUNT DUE', summary.totalAmountDue].map(esc).join(','));

  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${header.soaNumber}_${header.cutoffStart}_to_${header.cutoffEnd}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
