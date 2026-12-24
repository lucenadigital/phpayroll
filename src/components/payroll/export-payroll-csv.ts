import Decimal from 'decimal.js';
import { BatchPayRow } from './BatchPayrollView';

function escapeCsv(value: string | number): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function splitEmployeeName(fullName: string): { lastName: string; firstName: string } {
  if (fullName.includes(',')) {
    const [last, ...rest] = fullName.split(',');
    return { lastName: last.trim(), firstName: rest.join(',').trim() };
  }
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 1) return { lastName: parts[0], firstName: '' };
  return {
    lastName: parts[parts.length - 1],
    firstName: parts.slice(0, -1).join(' '),
  };
}

export function downloadPayrollRegisterCsv(
  rows: BatchPayRow[],
  cutoffStart: string,
  cutoffEnd: string
) {
  const headers = [
    'Employee Code',
    'Last Name',
    'First Name',
    'Shifts',
    'Gross Pay',
    'SSS EE',
    'PhilHealth EE',
    'Pag-IBIG EE',
    'Allowances',
    'Custom Deductions',
    'Net Pay',
    'Client ER Share',
  ];

  const csvLines = [headers.map(escapeCsv).join(',')];

  for (const r of rows) {
    const { lastName, firstName } = splitEmployeeName(r.employeeName);
    const line = [
      r.employeeCode,
      lastName,
      firstName,
      r.shifts.length,
      new Decimal(r.grossPay).toFixed(2),
      new Decimal(r.sssEe).toFixed(2),
      new Decimal(r.philhealthEe).toFixed(2),
      new Decimal(r.pagibigEe).toFixed(2),
      new Decimal(r.totalAllowances ?? '0').toFixed(2),
      new Decimal(r.customDeductions).toFixed(2),
      new Decimal(r.netPay).toFixed(2),
      new Decimal(r.totalEmployerShare).toFixed(2),
    ];
    csvLines.push(line.map(escapeCsv).join(','));
  }

  // UTF-8 BOM (\uFEFF) ensures Excel opens Philippine peso/names cleanly
  const blob = new Blob(['\uFEFF' + csvLines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `PHPayroll_Register_${cutoffStart}_to_${cutoffEnd}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
